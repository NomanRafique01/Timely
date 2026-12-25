# NSIS Progress Bar, Extraction Streaming & UAC Handling

This reference explains why default `electron-builder` NSIS installers show a blank/stalled progress view and how to achieve smooth, left-to-right progress with live filename streaming.

## 1. Why Default `electron-builder` NSIS Looks Stuck

In `node_modules/app-builder-lib/templates/nsis/installSection.nsh`, `electron-builder` does two things that degrade UX:
1. It sets `SetDetailsPrint none` right before extracting files, hiding which file is currently being unpacked.
2. It wraps `!insertmacro CHECK_APP_RUNNING` inside `${ifNot} ${UAC_IsInnerInstance}`, which skips process termination when the installer elevates via UAC (`perMachine: false` with UAC prompt or `PrivilegesRequired`).

## 2. Build-Time Patching in `scripts/build.js`

Before invoking `electron-builder/cli.js`, patch `installSection.nsh`:

```js
const installSectionPath = path.join(
  rootDir,
  'node_modules',
  'app-builder-lib',
  'templates',
  'nsis',
  'installSection.nsh'
);
if (fs.existsSync(installSectionPath)) {
  const tpl = fs.readFileSync(installSectionPath, 'utf8');
  const updated = tpl
    .replace('SetDetailsPrint none', 'SetDetailsPrint textonly')
    .replace(
      /!else\r?\n\s*\$\{ifNot\}\s+\$\{UAC_IsInnerInstance\}\r?\n\s*!insertmacro CHECK_APP_RUNNING\r?\n\s*\$\{endif\}\r?\n!endif/,
      '!else\n  !insertmacro CHECK_APP_RUNNING\n!endif'
    );
  if (updated !== tpl) {
    fs.writeFileSync(installSectionPath, updated, 'utf8');
  }
}
```

### Why `SetDetailsView hide` + `SetDetailsPrint textonly`?
- `SetDetailsView hide` hides the noisy multi-line log box (`Show Details` listbox).
- `SetDetailsPrint textonly` keeps the single-line status label above the progress bar active, so every extracted file and `DetailPrint "..."` message streams cleanly in real time without visual clutter.

## 3. Smooth Uninstaller Progress (`!ifdef BUILD_UNINSTALLER`)

NSIS's built-in `RMDir /r` provides zero progress feedback. Instead, `customRemoveFiles` implements a two-pass uninstaller:

1. **Locate the Progress Bar**:
   ```nsis
   FindWindow $R0 "#32770" "" $HWNDPARENT
   GetDlgItem $unProgressBar $R0 1004
   SendMessage $unProgressBar 1030 0 100 ; PBM_SETRANGE32 (0..100)
   SendMessage $unProgressBar 1026 3 0   ; PBM_SETPOS = 3
   ```
2. **Count Files (`un.CountFiles`)**: Recursively counts all files in `$INSTDIR` so percentage math is exact.
3. **Throttled Deletion (`un.SmoothRemoveDir`)**:
   - Deletes each file with `SetDetailsPrint none` (prevents per-file UI redraw overhead).
   - Checks `kernel32::GetTickCount()` and only updates the UI when `elapsed >= 50` ms:
     - `SetDetailsPrint textonly` -> `DetailPrint "Removing: $2"` -> `SetDetailsPrint none`
     - Computes `progress = (deleted * 90 / total) + 5` (maps `5%..95%`) and sends `PBM_SETPOS` (`1026`).
4. **Final Cleanup**: Runs `RMDir /r $INSTDIR` for any remaining empty directories and sets progress to `98%`.

## 4. Windows `TEMP` / `TMP` Fix

When `npm run build` runs from certain shells or elevated contexts, `TEMP`/`TMP` can point to `C:\Windows\TEMP`, causing `makensis` to fail with:
`!include: could not find: "C:\Windows\TEMP\nstXXXX.tmp"`

Always override `process.env.TEMP` and `process.env.TMP` to `%LOCALAPPDATA%\Temp` at the top of `scripts/build.js`.
