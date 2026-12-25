---
name: windows-desktop-installer
description: Build a polished, branded Windows desktop installer (NSIS via electron-builder, plus optional Inno Setup) with custom dark/accent-themed 24-bit BMP wizard graphics, live filename extraction streaming above a smooth progress bar, custom Additional Tasks and Ready to Install wizard pages, smooth throttled uninstaller progress, icon-cache busting, running-process cleanup, and optional Windows Firewall and Explorer context-menu integration. Parameterized for any Electron or Windows desktop app with zero hardcoded app names, colors, or paths. Use whenever a user asks to create, upgrade, or brand a Windows installer, add live file-streaming progress to NSIS, generate installer wizard bitmaps, or replicate the ToolCEO-style installer in another desktop project.
---

# Windows Desktop Installer

Build a production-grade Windows installer for any desktop application using the exact wizard design, 24-bit BMP asset pipeline, live extraction text streaming, smooth progress bar behavior, and Windows shell polish — with **zero hardcoded project values**.

## Core Capabilities

1. **Full-Bleed Icon Normalization (`1024×1024`, 100% Fill) & Multi-Res `.ico`**: Trims excess transparent padding from the source PNG so the artwork fills `1024×1024` cleanly (preventing undersized desktop shortcut and taskbar icons) and targets full Windows `.ico` sizes (`16, 24, 32, 48, 64, 128, 256` @ 32bpp).
2. **Branded 24-Bit BMP Wizard Assets**: Dynamically samples or accepts the target app's color palette (`bgPrimary`, `bgSurface`, `bgSidebar`, `accent`) and app icon to generate standard uncompressed 24-bit Windows BMPs (`164x314` sidebar, `150x57` white-backed header, `110x110` small wizard image).
3. **Live Extraction Streaming & Smooth Progress**: Patches `electron-builder`'s `installSection.nsh` (`SetDetailsPrint textonly`, elevated `CHECK_APP_RUNNING`), hides the noisy log box (`SetDetailsView hide`), and streams each extracted filename cleanly above the left-to-right progress bar. For **Tauri 2** apps, configures `bundle.windows.nsis` (`sidebarImage`, `headerImage`, `installerHooks`) with `MUI_HEADERIMAGE_RIGHT`, `MUI_UNICON`, `MUI_HEADERIMAGE_UNBITMAP`, `MUI_UNWELCOMEFINISHPAGE_BITMAP`, `ShowInstDetails nevershow`, and `ShowUninstDetails nevershow`.
3. **Smooth Throttled Uninstaller**: Counts files before removal and updates the inner `#32770` progress bar (`1004`) + filename status every `>= 50ms` via `GetTickCount()`, keeping uninstall fast and visually smooth.
4. **Custom Wizard Pages**:
   - Branded Welcome & Finish pages (skipping Welcome on UAC inner re-launch).
   - **Select Additional Tasks** (`nsDialogs` checkboxes: Start Menu, Desktop, optional Explorer Quick-Launch/Context Menu, optional Windows Firewall rule).
   - **Ready to Install** summary page with an `&Install` button and read-only task/destination summary.
5. **Windows Shell Polish**: Kills lingering app/backend processes before install/uninstall, purges stale shortcuts/pins across user & machine contexts, stamps unique per-install icon filenames (`app_icon_${VERSION}_<tick>.ico`) + refreshes Windows Search/Shell icon caches, and sets `WinShell::SetLnkAUMI` for taskbar grouping.

## Parameterization Contract (No Hardcoding)

Never hardcode app names, bundle IDs, process names, colors, ports, or file extensions. Before generating files, collect or infer these parameters from the target project (e.g., `package.json`, CSS theme tokens, `electron/main.js`, or user prompt):

| Parameter | Source / Fallback | Example |
|---|---|---|
| `APP_NAME` | `package.json` `build.productName` or `name` | `MyDesktopApp` |
| `APP_ID` | `package.json` `build.appId` | `com.acme.mydesktopapp` |
| `APP_DESCRIPTION` | `package.json` `description` | `Offline Desktop Utility` |
| `APP_EXE_NAME` | `${APP_NAME}.exe` | `MyDesktopApp.exe` |
| `SIDE_PROCESSES` | Any spawned backend/helper `.exe` names (or `[]`) | `["api_server.exe"]` |
| `ICON_PNG` | High-res PNG icon path | `assets/icon.png` |
| `ICON_ICO` | Multi-res ICO path | `assets/icon.ico` |
| `THEME_COLORS` | `{ bgPrimary, bgSurface, bgSidebar, accent }` from app CSS | `#071413`, `#0e2220`, `#0a1a18`, `#00c4a7` |
| `FIREWALL_RULES` | Optional `{ name, programRelPath, port }` list | `[]` |
| `CONTEXT_MENU` | Optional `{ enabled, label, flag, extensions }` | `{ enabled: false }` |
| `OUTPUT_DIR_PATTERN` | Output folder under `dist/` | `dist/v${version}` |

## Step-by-Step Workflow

### Step 1: Audit the Target Project
1. Read `package.json` to inspect `name`, `version`, `description`, `build`, `scripts`, and dependencies (`jimp`, `electron-builder`).
2. Locate the app's primary icon (`.png` and `.ico`) and primary UI stylesheet (to extract `bgPrimary`, `bgSurface`, `bgSidebar`, `accent` hex colors).
3. Identify any background/helper executables (e.g. Python/Go/Rust sidecars) that must be killed before install/uninstall or allowed through Windows Firewall.
4. Determine whether the app supports CLI flags for Explorer context menus (e.g. `--quick-convert "%1"`). If not, omit or disable the context-menu task.

### Step 2: Normalize App Icon & Generate Wizard Assets
1. Read [references/wizard-assets-and-theme.md](references/wizard-assets-and-theme.md).
2. Ensure the source `ICON_PNG` is trimmed of transparent padding and scaled to a full-bleed `1024×1024` square (`100%` content fill) before generating `ICON_ICO` (`16, 24, 32, 48, 64, 128, 256` @ 32bpp) and wizard BMPs, so desktop shortcuts and taskbar icons match native Windows icon sizing.
3. Create `scripts/generate_installer_assets.js` from [templates/generate_installer_assets.js.tpl](templates/generate_installer_assets.js.tpl), substituting the project's icon path and extracted hex colors.
4. Ensure `jimp` is available in `devDependencies` (or install it), then run the script to generate:
   - `assets/installer-sidebar.bmp` (`164x314`, 24-bit)
   - `assets/installer-header.bmp` (`150x57`, 24-bit)
   - `assets/installer-small.bmp` (`110x110`, 24-bit)

### Step 3: Wire NSIS Script (`assets/installer.nsh`)
1. Read [references/nsis-progress-and-streaming.md](references/nsis-progress-and-streaming.md).
2. Create `assets/installer.nsh` from [templates/installer.nsh.tpl](templates/installer.nsh.tpl), replacing every `{{PLACEHOLDER}}`:
   - Include only the optional tasks (`TaskQuickLaunch`, `TaskFirewallRule`) that apply to this project.
   - Populate `customCheckAppRunning` and `customUnInit` with `taskkill` commands for `${APP_FILENAME}.exe` and any `SIDE_PROCESSES`.
   - Keep `SetDetailsView hide` and `SetDetailsPrint textonly` intact in `customInit`, `customCheckAppRunning`, `customInstall`, and `customUnInit`.
   - Keep `!ifdef BUILD_UNINSTALLER` (`un.CountFiles`, `un.SmoothRemoveDir`, `customRemoveFiles`) intact for smooth uninstall progress.

### Step 4: Wire Build Wrapper (`scripts/build.js`) & `package.json`
1. Create `scripts/build.js` from [templates/build-wrapper.js.tpl](templates/build-wrapper.js.tpl) so every build:
   - Forces `TEMP` and `TMP` to `%LOCALAPPDATA%\Temp` on Windows (prevents `makensis` `C:\Windows\TEMP\nstXXXX.tmp` errors).
   - Writes to a clean versioned output directory under `dist/`.
   - Patches `node_modules/app-builder-lib/templates/nsis/installSection.nsh` to enable `SetDetailsPrint textonly` and elevated `CHECK_APP_RUNNING`.
2. Update `package.json`:
   - Point `build.nsis.include` to `assets/installer.nsh`.
   - Point `build.nsis.installerSidebar` to `assets/installer-sidebar.bmp`, `installerHeader` to `assets/installer-header.bmp`, and icons to `assets/icon.ico`.
   - Ensure `build.extraResources` copies `assets/icon.ico` to `../icon.ico` (used by the per-install icon cache-buster in `installer.nsh`).
   - Set `"build": "node scripts/build.js --win --x64"` (and run asset generation in `prebuild`).
3. *(Optional)* If the user also wants an Inno Setup installer, generate `scripts/installer.iss` from [templates/installer.iss.tpl](templates/installer.iss.tpl).

### Step 5: Verify Before Shipping
1. Run `node scripts/generate_installer_assets.js` and verify all three `.bmp` files exist and are non-empty 24-bit BMPs.
2. Run the build (`npm run build`) and verify:
   - `installSection.nsh` patching log appears.
   - Output `.exe` installer is created in `dist/<version_folder>/`.
3. Verify no leftover hardcoded strings from other apps exist in `assets/installer.nsh`, `scripts/build.js`, or `scripts/generate_installer_assets.js`.
