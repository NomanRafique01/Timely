!include "nsDialogs.nsh"
!include "LogicLib.nsh"

!ifndef BUILD_UNINSTALLER
  !ifndef APP_BUILD_DIR
    !if /FileExists "$%INSTALLER_APP_BUILD_DIR%\*"
      !define APP_BUILD_DIR "$%INSTALLER_APP_BUILD_DIR%"
    !else
      !if /FileExists "${PROJECT_DIR}\dist\${VERSION}\win-unpacked\*"
        !define APP_BUILD_DIR "${PROJECT_DIR}\dist\${VERSION}\win-unpacked"
      !else
        !define APP_BUILD_DIR "${PROJECT_DIR}\dist\win-unpacked"
      !endif
    !endif
  !endif

  Var TaskStartMenuShortcut
  Var TaskDesktopShortcut
  ; Optional tasks (include only if enabled for this app)
  Var TaskQuickLaunch
  Var TaskFirewallRule

  Var TasksDialog
  Var CheckboxStartMenu
  Var CheckboxDesktop
  Var CheckboxQuickLaunch
  Var CheckboxFirewall
  Var ReadyDialog

  !macro customWelcomePage
    !define MUI_WELCOMEPAGE_TITLE "Welcome to the {{APP_NAME}} Setup Wizard"
    !define MUI_WELCOMEPAGE_TEXT "This will install {{APP_NAME}} on your computer.$\r$\n$\r$\n{{WELCOME_DESCRIPTION}}$\r$\n$\r$\nClick Next to continue, or Cancel to exit Setup."
    !define MUI_PAGE_CUSTOMFUNCTION_PRE SkipWelcomeIfInner
    !insertmacro MUI_PAGE_WELCOME

    Function SkipWelcomeIfInner
      ${If} ${UAC_IsInnerInstance}
        Abort
      ${EndIf}
    FunctionEnd
  !macroend

  !macro customPageAfterChangeDir
    Page custom TasksPageCreate TasksPageLeave
    Page custom ReadyPageCreate

    Function TasksPageCreate
      ${if} ${isUpdated}
        Abort
      ${endif}

      !insertmacro MUI_HEADER_TEXT "Select Additional Tasks" "Which additional tasks should be performed?"

      nsDialogs::Create 1018
      Pop $TasksDialog
      ${If} $TasksDialog == error
        Abort
      ${EndIf}

      ${NSD_CreateLabel} 0 0 100% 24u "Select the additional tasks you would like Setup to perform while installing {{APP_NAME}}, then click Next."
      Pop $0

      ${NSD_CreateLabel} 0 28u 100% 12u "Additional icons & integrations:"
      Pop $0

      ${NSD_CreateCheckbox} 12u 44u 100% 14u "Create a &Start Menu shortcut"
      Pop $CheckboxStartMenu
      ${If} $TaskStartMenuShortcut == "1"
        ${NSD_Check} $CheckboxStartMenu
      ${EndIf}

      ${NSD_CreateCheckbox} 12u 62u 100% 14u "Create a &desktop shortcut"
      Pop $CheckboxDesktop
      ${If} $TaskDesktopShortcut == "1"
        ${NSD_Check} $CheckboxDesktop
      ${EndIf}

      ; {{OPTIONAL_TASK_CHECKBOXES}}
      ${NSD_CreateCheckbox} 12u 80u 100% 14u "{{CONTEXT_MENU_CHECKBOX_LABEL}}"
      Pop $CheckboxQuickLaunch
      ${If} $TaskQuickLaunch == "1"
        ${NSD_Check} $CheckboxQuickLaunch
      ${EndIf}

      ${NSD_CreateCheckbox} 12u 98u 100% 14u "{{FIREWALL_CHECKBOX_LABEL}}"
      Pop $CheckboxFirewall
      ${If} $TaskFirewallRule == "1"
        ${NSD_Check} $CheckboxFirewall
      ${EndIf}

      nsDialogs::Show
    FunctionEnd

    Function TasksPageLeave
      ${NSD_GetState} $CheckboxStartMenu $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $TaskStartMenuShortcut "1"
      ${Else}
        StrCpy $TaskStartMenuShortcut "0"
      ${EndIf}

      ${NSD_GetState} $CheckboxDesktop $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $TaskDesktopShortcut "1"
      ${Else}
        StrCpy $TaskDesktopShortcut "0"
      ${EndIf}

      ${NSD_GetState} $CheckboxQuickLaunch $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $TaskQuickLaunch "1"
      ${Else}
        StrCpy $TaskQuickLaunch "0"
      ${EndIf}

      ${NSD_GetState} $CheckboxFirewall $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $TaskFirewallRule "1"
      ${Else}
        StrCpy $TaskFirewallRule "0"
      ${EndIf}
    FunctionEnd

    Function ReadyPageCreate
      ${if} ${isUpdated}
        Abort
      ${endif}

      !insertmacro MUI_HEADER_TEXT "Ready to Install" "Setup is now ready to begin installing {{APP_NAME}} on your computer."

      nsDialogs::Create 1018
      Pop $ReadyDialog
      ${If} $ReadyDialog == error
        Abort
      ${EndIf}

      ; Match Inno Setup's "Install" button label on the Ready to Install page
      GetDlgItem $0 $HWNDPARENT 1
      SendMessage $0 ${WM_SETTEXT} 0 "STR:&Install"

      ${NSD_CreateLabel} 0 0 100% 24u "Click Install to continue with the installation, or click Back if you want to review or change any settings."
      Pop $0

      StrCpy $1 "Destination location:$\r$\n      $INSTDIR$\r$\n$\r$\nAdditional tasks:"
      ${If} $TaskStartMenuShortcut == "1"
        StrCpy $1 "$1$\r$\n      - Create a Start Menu shortcut"
      ${EndIf}
      ${If} $TaskDesktopShortcut == "1"
        StrCpy $1 "$1$\r$\n      - Create a desktop shortcut"
      ${EndIf}
      ${If} $TaskQuickLaunch == "1"
        StrCpy $1 "$1$\r$\n      - {{CONTEXT_MENU_SUMMARY_LABEL}}"
      ${EndIf}
      ${If} $TaskFirewallRule == "1"
        StrCpy $1 "$1$\r$\n      - {{FIREWALL_SUMMARY_LABEL}}"
      ${EndIf}
      ${If} $TaskStartMenuShortcut != "1"
      ${AndIf} $TaskDesktopShortcut != "1"
      ${AndIf} $TaskQuickLaunch != "1"
      ${AndIf} $TaskFirewallRule != "1"
        StrCpy $1 "$1$\r$\n      - (None)"
      ${EndIf}

      nsDialogs::CreateControl EDIT "${DEFAULT_STYLES}|${WS_TABSTOP}|${ES_MULTILINE}|${ES_READONLY}" "${__NSD_Text_EXSTYLE}" 0 28u 100% 96u "$1"
      Pop $0

      nsDialogs::Show
    FunctionEnd
  !macroend
!endif

!macro customHeader
  CRCCheck off
  ManifestDPIAware true
  ManifestSupportedOS all
  BrandingText "{{BRANDING_TEXT}}"
  ShowInstDetails nevershow
  ShowUninstDetails nevershow

  !define MUI_ABORTWARNING
  !define MUI_UNABORTWARNING
  !ifndef MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH
    !define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
  !endif
  !ifndef MUI_HEADERIMAGE_BITMAP_STRETCH
    !define MUI_HEADERIMAGE_BITMAP_STRETCH AspectFitHeight
  !endif
  !define MUI_WELCOMEPAGE_TITLE_3LINES
  !define MUI_FINISHPAGE_TITLE_3LINES
  !define MUI_FINISHPAGE_TITLE "Completing the {{APP_NAME}} Setup Wizard"
  !define MUI_FINISHPAGE_TEXT "Setup has finished installing {{APP_NAME}} on your computer. The application may be launched by selecting the installed shortcuts.$\r$\n$\r$\nClick Finish to exit Setup."
  !define MUI_UNWELCOMEPAGE_TITLE "Uninstall {{APP_NAME}}"
  !define MUI_UNWELCOMEPAGE_TEXT "This wizard will remove {{APP_NAME}} from your computer.$\r$\n$\r$\nYour local {{APP_NAME}} application files and shortcuts will be removed."
  !define MUI_UNFINISHPAGE_TITLE "{{APP_NAME}} has been removed"
  !define MUI_UNFINISHPAGE_TEXT "{{APP_NAME}} was successfully removed from your computer."
!macroend

!macro customInit
  SetDetailsPrint textonly
  SetDetailsView hide

  StrCpy $TaskStartMenuShortcut "1"
  StrCpy $TaskDesktopShortcut "1"
  StrCpy $TaskQuickLaunch "1"
  StrCpy $TaskFirewallRule "1"
!macroend

!macro customCheckAppRunning
  ; Stop app and any sidecar/backend executables so file extraction never locks
  {{TASKKILL_COMMANDS}}
  nsExec::Exec 'taskkill /F /IM "${APP_FILENAME}.exe" /T'

  ; Re-enable text-only status streaming after electron-builder's installSection.nsh
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Preparing to install {{APP_NAME}}..."
!macroend

!macro _PurgeAppShortcuts
  SetShellVarContext all
  WinShell::UninstShortcut "$SMPROGRAMS\${SHORTCUT_NAME}.lnk"
  WinShell::UninstShortcut "$SMPROGRAMS\${SHORTCUT_NAME}\${SHORTCUT_NAME}.lnk"
  WinShell::UninstShortcut "$DESKTOP\${SHORTCUT_NAME}.lnk"
  Delete "$SMPROGRAMS\${SHORTCUT_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${SHORTCUT_NAME}"
  Delete "$DESKTOP\${SHORTCUT_NAME}.lnk"
  Delete "$STARTMENU\${SHORTCUT_NAME}.lnk"
  SetShellVarContext current
  WinShell::UninstShortcut "$SMPROGRAMS\${SHORTCUT_NAME}.lnk"
  WinShell::UninstShortcut "$SMPROGRAMS\${SHORTCUT_NAME}\${SHORTCUT_NAME}.lnk"
  WinShell::UninstShortcut "$DESKTOP\${SHORTCUT_NAME}.lnk"
  WinShell::UninstShortcut "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\${SHORTCUT_NAME}.lnk"
  WinShell::UninstShortcut "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\StartMenu\${SHORTCUT_NAME}.lnk"
  Delete "$SMPROGRAMS\${SHORTCUT_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${SHORTCUT_NAME}"
  Delete "$DESKTOP\${SHORTCUT_NAME}.lnk"
  Delete "$STARTMENU\${SHORTCUT_NAME}.lnk"
  Delete "$QUICKLAUNCH\${SHORTCUT_NAME}.lnk"
  Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\${SHORTCUT_NAME}.lnk"
  Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\StartMenu\${SHORTCUT_NAME}.lnk"
  System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$SMPROGRAMS", p 0)'
  System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$DESKTOP", p 0)'
!macroend

!macro _RefreshShellIconCache
  nsExec::Exec 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Get-ChildItem \"$$env:LOCALAPPDATA\Packages\Microsoft.Windows.Search_*\LocalState\AppIconCache\",\"$$env:LOCALAPPDATA\Packages\Microsoft.Windows.Cortana_*\LocalState\AppIconCache\" -Recurse -ErrorAction SilentlyContinue | Where-Object { -not $$_.PSIsContainer -and ($$_.Name -like \"*{{APP_SLUG}}*\") } | Remove-Item -Force -ErrorAction SilentlyContinue"'
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  nsExec::Exec 'ie4uinit.exe -show'
!macroend

!macro customInstall
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Configuring shortcuts and integrations..."

  ${If} $TaskFirewallRule == "1"
    {{FIREWALL_ADD_COMMANDS}}
  ${EndIf}

  !insertmacro _PurgeAppShortcuts

  ; Unique per-install icon filename so Windows IconCache never serves a stale icon
  Delete "$INSTDIR\app_icon_*.ico"
  System::Call 'kernel32::GetTickCount() i .r1'
  ${If} ${FileExists} "$INSTDIR\icon.ico"
    CopyFiles /SILENT "$INSTDIR\icon.ico" "$INSTDIR\app_icon_${VERSION}_$1.ico"
  ${EndIf}
  StrCpy $0 "$INSTDIR\${APP_FILENAME}.exe"
  ${If} ${FileExists} "$INSTDIR\app_icon_${VERSION}_$1.ico"
    StrCpy $0 "$INSTDIR\app_icon_${VERSION}_$1.ico"
  ${EndIf}

  SetOutPath "$INSTDIR"
  ${If} $TaskStartMenuShortcut == "1"
    CreateShortCut "$SMPROGRAMS\${SHORTCUT_NAME}.lnk" "$INSTDIR\${APP_FILENAME}.exe" "" "$0" 0 SW_SHOWNORMAL "" "${APP_DESCRIPTION}"
    ClearErrors
    !ifdef APP_ID
      WinShell::SetLnkAUMI "$SMPROGRAMS\${SHORTCUT_NAME}.lnk" "${APP_ID}"
    !else
      WinShell::SetLnkAUMI "$SMPROGRAMS\${SHORTCUT_NAME}.lnk" "{{APP_ID}}"
    !endif
    System::Call 'shell32.dll::SHChangeNotify(i 0x00000002, i 0x0005, w "$SMPROGRAMS\${SHORTCUT_NAME}.lnk", p 0)'
    System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$SMPROGRAMS", p 0)'
  ${EndIf}

  ${If} $TaskDesktopShortcut == "1"
    CreateShortCut "$DESKTOP\${SHORTCUT_NAME}.lnk" "$INSTDIR\${APP_FILENAME}.exe" "" "$0" 0 SW_SHOWNORMAL "" "${APP_DESCRIPTION}"
    ClearErrors
    !ifdef APP_ID
      WinShell::SetLnkAUMI "$DESKTOP\${SHORTCUT_NAME}.lnk" "${APP_ID}"
    !else
      WinShell::SetLnkAUMI "$DESKTOP\${SHORTCUT_NAME}.lnk" "{{APP_ID}}"
    !endif
    System::Call 'shell32.dll::SHChangeNotify(i 0x00000002, i 0x0005, w "$DESKTOP\${SHORTCUT_NAME}.lnk", p 0)'
    System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$DESKTOP", p 0)'
  ${EndIf}

  !ifdef UNINSTALL_REGISTRY_KEY
    WriteRegStr SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" "DisplayIcon" "$0,0"
  !endif

  ${If} $TaskQuickLaunch == "1"
    {{CONTEXT_MENU_REGISTER_COMMANDS}}
  ${EndIf}

  !insertmacro _RefreshShellIconCache
!macroend

!macro customUnInit
  SetDetailsPrint textonly
  SetDetailsView hide

  {{TASKKILL_COMMANDS}}
  nsExec::Exec 'taskkill /F /IM "${APP_FILENAME}.exe" /T'
!macroend

!macro customUnInstall
  SetDetailsPrint textonly
  SetDetailsView hide
  DetailPrint "Removing ${SHORTCUT_NAME}..."
  SetDetailsPrint none

  !insertmacro _PurgeAppShortcuts
  Delete "$INSTDIR\app_icon_*.ico"
  Delete "$INSTDIR\icon.ico"
  {{FIREWALL_DELETE_COMMANDS}}
  {{CONTEXT_MENU_DELETE_COMMANDS}}
  !insertmacro _RefreshShellIconCache
!macroend

!ifdef BUILD_UNINSTALLER
  Var /GLOBAL unTotalFiles
  Var /GLOBAL unDeletedFiles
  Var /GLOBAL unLastPrintTick
  Var /GLOBAL unProgressBar

  Function un.CountFiles
    Exch $0
    Push $1
    Push $2

    FindFirst $1 $2 "$0\*.*"
    loop:
      StrCmp $2 "" done
      StrCmp $2 "." next
      StrCmp $2 ".." next
      IfFileExists "$0\$2\*.*" isDir isFile
      isDir:
        Push "$0\$2"
        Call un.CountFiles
        Goto next
      isFile:
        IntOp $unTotalFiles $unTotalFiles + 1
      next:
        FindNext $1 $2
        Goto loop
    done:
      FindClose $1
      Pop $2
      Pop $1
      Pop $0
  FunctionEnd

  Function un.SmoothRemoveDir
    Exch $0
    Push $1
    Push $2
    Push $3
    Push $4

    FindFirst $1 $2 "$0\*.*"
    loop:
      StrCmp $2 "" done
      StrCmp $2 "." next
      StrCmp $2 ".." next
      IfFileExists "$0\$2\*.*" isDir isFile
      isDir:
        Push "$0\$2"
        Call un.SmoothRemoveDir
        SetDetailsPrint none
        RMDir "$0\$2"
        Goto next
      isFile:
        SetDetailsPrint none
        Delete "$0\$2"
        IntOp $unDeletedFiles $unDeletedFiles + 1

        System::Call 'kernel32::GetTickCount() i .r3'
        IntOp $4 $3 - $unLastPrintTick
        ${If} $4 >= 50
          StrCpy $unLastPrintTick $3
          SetDetailsPrint textonly
          DetailPrint "Removing: $2"
          SetDetailsPrint none

          ${If} $unProgressBar != 0
            IntOp $4 $unDeletedFiles * 90
            IntOp $4 $4 / $unTotalFiles
            IntOp $4 $4 + 5
            SendMessage $unProgressBar 1026 $4 0
          ${EndIf}
        ${EndIf}
      next:
        FindNext $1 $2
        Goto loop
    done:
      FindClose $1
      Pop $4
      Pop $3
      Pop $2
      Pop $1
      Pop $0
  FunctionEnd

  !macro customRemoveFiles
    ${if} ${isUpdated}
      CreateDirectory "$PLUGINSDIR\old-install"

      Push ""
      Call un.atomicRMDir
      Pop $R0

      ${if} $R0 != 0
        DetailPrint "File is busy, aborting: $R0"
        Push ""
        Call un.restoreFiles
        Pop $R0
        Abort `Can't rename "$INSTDIR" to "$PLUGINSDIR\old-install".`
      ${endif}

      SetOutPath $TEMP
      SetDetailsPrint none
      RMDir /r $INSTDIR
    ${else}
      SetOutPath $TEMP

      ; Locate the InstFiles progress bar (control 1004 inside inner #32770 dialog)
      FindWindow $R0 "#32770" "" $HWNDPARENT
      GetDlgItem $unProgressBar $R0 1004
      ${If} $unProgressBar != 0
        SendMessage $unProgressBar 1030 0 100
        SendMessage $unProgressBar 1026 3 0
      ${EndIf}

      StrCpy $unTotalFiles 0
      StrCpy $unDeletedFiles 0
      StrCpy $unLastPrintTick 0

      SetDetailsPrint textonly
      DetailPrint "Scanning installed files..."
      SetDetailsPrint none

      Push "$INSTDIR"
      Call un.CountFiles
      ${If} $unTotalFiles <= 0
        StrCpy $unTotalFiles 1
      ${EndIf}

      Push "$INSTDIR"
      Call un.SmoothRemoveDir

      SetDetailsPrint none
      RMDir /r $INSTDIR

      SetDetailsPrint textonly
      DetailPrint "Cleaning up application data..."
      ${If} $unProgressBar != 0
        SendMessage $unProgressBar 1026 98 0
      ${EndIf}
      SetDetailsPrint none
    ${endif}
  !macroend
!endif
