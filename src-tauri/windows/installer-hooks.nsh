; Timely — Tauri 2 NSIS Installer Hooks
; Implements skill-matched MUI2 header/sidebar alignment, zero default Tauri icons,
; pre-install Desktop Shortcut prompt, process cleanup, shortcut purging, and icon-cache busting.

!include "nsDialogs.nsh"
!include "LogicLib.nsh"

BrandingText "Timely v0.1.0"

!define MUI_ICON "${TAURIDIR}\icons\icon.ico"
!define MUI_UNICON "${TAURIDIR}\icons\icon.ico"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_HEADERIMAGE_UNBITMAP "${TAURIDIR}\windows\installer-header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP_STRETCH AspectFitHeight
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${TAURIDIR}\windows\installer-sidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_ABORTWARNING
!define MUI_UNABORTWARNING
!define MUI_WELCOMEPAGE_TITLE_3LINES
!define MUI_FINISHPAGE_TITLE_3LINES
!define MUI_WELCOMEPAGE_TITLE "Welcome to the Timely Setup Wizard"
!define MUI_WELCOMEPAGE_TEXT "This will install Timely on your computer.$\r$\n$\r$\nLocal-first desktop reminders, prayer schedule, hydration, and focus companion.$\r$\n$\r$\nClick Next to continue, or Cancel to exit Setup."
!define MUI_FINISHPAGE_TITLE "Completing the Timely Setup Wizard"
!define MUI_FINISHPAGE_TEXT "Setup has finished installing Timely on your computer. The application may be launched by selecting the installed shortcuts.$\r$\n$\r$\nClick Finish to exit Setup."
!define MUI_UNWELCOMEPAGE_TITLE "Uninstall Timely"
!define MUI_UNWELCOMEPAGE_TEXT "This wizard will remove Timely from your computer.$\r$\n$\r$\nYour local Timely application files and shortcuts will be removed."
!define MUI_UNFINISHPAGE_TITLE "Timely has been removed"
!define MUI_UNFINISHPAGE_TEXT "Timely was successfully removed from your computer."

ShowInstDetails nevershow
ShowUninstDetails nevershow

Var /GLOBAL TaskDesktopShortcut
Var /GLOBAL TaskStartMenuShortcut
Var /GLOBAL TimelyTasksDialog
Var /GLOBAL TimelyCheckboxDesktop
Var /GLOBAL TimelyCheckboxStartMenu
Var /GLOBAL TimelyIconTick

Function TimelyTasksPageCreate
  ${If} $TaskDesktopShortcut == ""
    StrCpy $TaskDesktopShortcut "1"
  ${EndIf}
  ${If} $TaskStartMenuShortcut == ""
    StrCpy $TaskStartMenuShortcut "1"
  ${EndIf}

  !insertmacro MUI_HEADER_TEXT "Select Additional Tasks" "Which additional tasks should be performed?"

  nsDialogs::Create 1018
  Pop $TimelyTasksDialog
  ${If} $TimelyTasksDialog == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 24u "Select the additional tasks you would like Setup to perform while installing Timely, then click Next."
  Pop $0

  ${NSD_CreateLabel} 0 28u 100% 12u "Additional icons:"
  Pop $0

  ${NSD_CreateCheckbox} 12u 44u 100% 14u "Create a &desktop shortcut"
  Pop $TimelyCheckboxDesktop
  ${If} $TaskDesktopShortcut == "1"
    ${NSD_Check} $TimelyCheckboxDesktop
  ${EndIf}

  ${NSD_CreateCheckbox} 12u 62u 100% 14u "Create a &Start Menu shortcut"
  Pop $TimelyCheckboxStartMenu
  ${If} $TaskStartMenuShortcut == "1"
    ${NSD_Check} $TimelyCheckboxStartMenu
  ${EndIf}

  nsDialogs::Show
FunctionEnd

Function TimelyTasksPageLeave
  ${NSD_GetState} $TimelyCheckboxDesktop $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $TaskDesktopShortcut "1"
  ${Else}
    StrCpy $TaskDesktopShortcut "0"
  ${EndIf}

  ${NSD_GetState} $TimelyCheckboxStartMenu $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $TaskStartMenuShortcut "1"
  ${Else}
    StrCpy $TaskStartMenuShortcut "0"
  ${EndIf}
FunctionEnd

!macro NSIS_HOOK_PREINSTFILES
  Page custom TimelyTasksPageCreate TimelyTasksPageLeave
!macroend

!macro NSIS_HOOK_PREFINISHPAGE
  !ifdef MUI_FINISHPAGE_SHOWREADME
    !undef MUI_FINISHPAGE_SHOWREADME
  !endif
!macroend

!macro _TimelyPurgeShortcuts
  SetShellVarContext current
  Delete "$SMPROGRAMS\Timely.lnk"
  RMDir /r "$SMPROGRAMS\Timely"
  Delete "$DESKTOP\Timely.lnk"
  Delete "$STARTMENU\Timely.lnk"
  Delete "$QUICKLAUNCH\Timely.lnk"
  Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Timely.lnk"
  Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\StartMenu\Timely.lnk"

  System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$SMPROGRAMS", p 0)'
  System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$DESKTOP", p 0)'
!macroend

!macro _TimelyRefreshIconCache
  nsExec::Exec 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Get-ChildItem \"$$env:LOCALAPPDATA\Packages\Microsoft.Windows.Search_*\LocalState\AppIconCache\",\"$$env:LOCALAPPDATA\Packages\Microsoft.Windows.Cortana_*\LocalState\AppIconCache\" -Recurse -ErrorAction SilentlyContinue | Where-Object { -not $$_.PSIsContainer -and ($$_.Name -like \"*timely*\") } | Remove-Item -Force -ErrorAction SilentlyContinue"'
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  nsExec::Exec 'ie4uinit.exe -show'
!macroend

!macro _TimelyPurgeAppData
  SetShellVarContext current
  RMDir /r "$APPDATA\com.timely.desktop"
  RMDir /r "$LOCALAPPDATA\com.timely.desktop"
  RMDir /r "$APPDATA\Timely"
  RMDir /r "$LOCALAPPDATA\Timely"
!macroend

!macro NSIS_HOOK_PREINSTALL
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Stopping running Timely instances..."
  nsExec::Exec 'taskkill /F /IM "timely-desktop.exe" /T'
  nsExec::Exec 'taskkill /F /IM "Timely.exe" /T'
  !insertmacro _TimelyPurgeShortcuts
  !insertmacro _TimelyPurgeAppData
  DetailPrint "Installing Timely..."
!macroend

!macro NSIS_HOOK_POSTINSTALL
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Configuring shortcuts and refreshing shell icon cache..."

  ; Stamp a unique per-install icon filename to prevent stale Explorer icon caches
  Delete "$INSTDIR\app_icon_*.ico"
  System::Call 'kernel32::GetTickCount() i .r1'
  StrCpy $TimelyIconTick "$1"
  ${If} ${FileExists} "$INSTDIR\icons\icon.ico"
    CopyFiles /SILENT "$INSTDIR\icons\icon.ico" "$INSTDIR\app_icon_$TimelyIconTick.ico"
  ${EndIf}

  ${If} $TaskDesktopShortcut == ""
    StrCpy $TaskDesktopShortcut "1"
  ${EndIf}
  ${If} $TaskDesktopShortcut == "1"
    SetShellVarContext current
    ${If} ${FileExists} "$INSTDIR\app_icon_$TimelyIconTick.ico"
      CreateShortcut "$DESKTOP\Timely.lnk" "$INSTDIR\timely-desktop.exe" "" "$INSTDIR\app_icon_$TimelyIconTick.ico" 0
    ${Else}
      CreateShortcut "$DESKTOP\Timely.lnk" "$INSTDIR\timely-desktop.exe" "" "$INSTDIR\timely-desktop.exe" 0
    ${EndIf}
  ${EndIf}

  ${If} $TaskStartMenuShortcut == ""
    StrCpy $TaskStartMenuShortcut "1"
  ${EndIf}
  SetShellVarContext current
  ${If} $TaskStartMenuShortcut == "1"
    ${If} ${FileExists} "$INSTDIR\app_icon_$TimelyIconTick.ico"
      CreateShortcut "$SMPROGRAMS\Timely.lnk" "$INSTDIR\timely-desktop.exe" "" "$INSTDIR\app_icon_$TimelyIconTick.ico" 0
    ${Else}
      CreateShortcut "$SMPROGRAMS\Timely.lnk" "$INSTDIR\timely-desktop.exe" "" "$INSTDIR\timely-desktop.exe" 0
    ${EndIf}
  ${Else}
    Delete "$SMPROGRAMS\Timely.lnk"
  ${EndIf}

  ; Register background auto-start so Alt+R, Alt+L, and the zero-CPU reminder scheduler stay active
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Timely" '"$INSTDIR\timely-desktop.exe" --background'

  !insertmacro _TimelyRefreshIconCache
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Stopping running Timely instances..."
  nsExec::Exec 'taskkill /F /IM "timely-desktop.exe" /T'
  nsExec::Exec 'taskkill /F /IM "Timely.exe" /T'
  !insertmacro _TimelyPurgeShortcuts
  DetailPrint "Removing Timely..."
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Timely"
  Delete "$INSTDIR\app_icon_*.ico"
  !insertmacro _TimelyPurgeAppData
  !insertmacro _TimelyRefreshIconCache
!macroend
