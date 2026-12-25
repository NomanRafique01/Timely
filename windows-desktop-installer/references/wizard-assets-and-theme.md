# Wizard Assets, Theme Extraction & Icon Cache Busting

## 1. Required 24-Bit BMP Specifications

Windows NSIS (`Modern UI 2`) and Inno Setup require **uncompressed 24-bit Windows BMPs** (`BI_RGB`, bottom-up pixel rows, 4-byte row stride padding). 32-bit PNG-style BMPs or compressed BMPs will render blank or fail to compile.

| Asset | Dimensions | Purpose | Visual Style |
|---|---|---|---|
| `assets/installer-sidebar.bmp` | `164 x 314` | Welcome & Finish left panel | Vertical gradient (`bgPrimary` -> `bgSurface` -> `bgSidebar`), radial `accent` glow behind icon, 1px right-edge `accent` border, centered `108x108` app icon at `y=58` |
| `assets/installer-header.bmp` | `150 x 57` | Top-right banner on inner pages | Pure white (`#FFFFFF`) background with `42x42` app icon right-aligned (`x = w - 42 - 10`, vertically centered) |
| `assets/installer-small.bmp` | `110 x 110` | Inno Setup small wizard image | Dark gradient + radial `accent` glow + centered `84x84` app icon |

## 2. Extracting Theme Colors from Any Project

Before generating assets, inspect the target project's root CSS/theme file (e.g., `base.css`, `tokens.css`, `tailwind.config.*`, `theme.ts`) and map:
- `bgPrimary`: Main dark background (e.g., `#071413`)
- `bgSurface`: Mid-tone surface (e.g., `#0e2220`)
- `bgSidebar`: Sidebar/secondary dark background (e.g., `#0a1a18`)
- `accent`: Primary brand/CTA color (e.g., `#00c4a7`)

If the app is light-themed, keep a rich dark slate/brand gradient for the sidebar or invert to a clean light gradient while keeping `installer-header.bmp` on `#FFFFFF` so it blends with the standard NSIS header area.

## 3. Windows Icon Cache Busting

Windows Explorer and Windows Search aggressively cache shortcut icons by file path. To guarantee users always see the latest icon after an upgrade or reinstall:
1. Copy `assets/icon.ico` to `$INSTDIR\icon.ico` via `extraResources` (`"to": "../icon.ico"`).
2. In `customInstall`, delete old `$INSTDIR\app_icon_*.ico`, read `kernel32::GetTickCount()`, and copy `icon.ico` to `$INSTDIR\app_icon_${VERSION}_$1.ico`.
3. Point Start Menu, Desktop, Context Menu, and Uninstall `DisplayIcon` registry entries to that unique `$INSTDIR\app_icon_${VERSION}_$1.ico`.
4. Call `_RefreshShellIconCache`:
   - Delete matching `*<app_slug>*` files from `%LOCALAPPDATA%\Packages\Microsoft.Windows.Search_*\LocalState\AppIconCache` and `Cortana_*`.
   - Call `shell32.dll::SHChangeNotify(0x08000000, 0, 0, 0)` (`SHCNE_ASSOCCHANGED`).
   - Run `ie4uinit.exe -show`.

## 4. Full-Bleed Shortcut & Taskbar Icon Sizing

Windows desktop shortcuts and taskbar pins scale icons strictly by the outer canvas bounds. If the source PNG has 15–20% transparent padding around the artwork, the shortcut icon will appear noticeably smaller than native Windows apps.

1. **Full-Bleed `1024 x 1024` Source PNG**:
   - Scan the alpha channel (`alpha > 10`) to find the tight content bounding box.
   - Crop to the tight bounding box, center on a square canvas of `max(contentW, contentH)`, and resize to **`1024 x 1024`** (`100%` fill).
   - Regenerate all platform icons (`.ico`, `.icns`, PNGs, favicon) from this full-bleed `1024 x 1024` master before generating wizard BMPs.
2. **Multi-Resolution `.ico` Entries (`32bpp`)**:
   - Include **`16×16`, `24×24`, `32×32`, `48×48`, `64×64`, `128×128`, `256×256`** at `32bpp` so Explorer desktop views (Medium/Large/Extra-Large icons), Start Menu tiles, and the Windows taskbar all pick crisp, full-size bitmaps.

## 5. Tauri 2 NSIS Header & Uninstaller Overrides

In Tauri 2 (`bundle.windows.nsis.installerHooks`), include these MUI2 defines at the top of `installer-hooks.nsh` so neither the installer nor the uninstaller falls back to centered headers or default Tauri/NSIS icons:

```nsis
!define MUI_UNICON "${TAURIDIR}\icons\icon.ico"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_HEADERIMAGE_UNBITMAP "${TAURIDIR}\windows\installer-header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP_STRETCH AspectFitHeight
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${TAURIDIR}\windows\installer-sidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
ShowInstDetails nevershow
ShowUninstDetails nevershow
```
