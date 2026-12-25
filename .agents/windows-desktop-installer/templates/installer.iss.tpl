; {{APP_NAME}} Inno Setup Script (v{{APP_VERSION}})

#define MyAppName "{{APP_NAME}}"
#define MyAppVersion "{{APP_VERSION}}"
#define MyAppPublisher "{{APP_PUBLISHER}}"
#define MyAppExeName "{{APP_EXE_NAME}}"
#define UnpackedDir "..\dist\{{OUTPUT_PREFIX}}v" + MyAppVersion + "\win-unpacked"
#define OutputDir "..\dist\{{OUTPUT_PREFIX}}v" + MyAppVersion

[Setup]
AppId={{{{APP_GUID}}}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
PrivilegesRequired=admin
OutputDir={#OutputDir}
OutputBaseFilename={{APP_SLUG}}-{#MyAppVersion}-Inno-Setup
SetupIconFile=..\assets\icon.ico
UninstallDisplayIcon={app}\app_icon_{#MyAppVersion}.ico
WizardImageFile=..\assets\installer-sidebar.bmp
WizardSmallImageFile=..\assets\installer-small.bmp
Compression=lzma2/normal
SolidCompression=no
InternalCompressLevel=none
WizardStyle=modern
ChangesAssociations=yes
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "startmenuicon"; Description: "Create a Start Menu shortcut"; GroupDescription: "{cm:AdditionalIcons}"
Name: "pintotaskbar"; Description: "Pin {#MyAppName} to Taskbar"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#UnpackedDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\assets\icon.ico"; DestDir: "{app}"; DestName: "app_icon_{#MyAppVersion}.ico"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app_icon_{#MyAppVersion}.ico"; Tasks: startmenuicon
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"; IconFilename: "{app}\app_icon_{#MyAppVersion}.ico"; Tasks: startmenuicon
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app_icon_{#MyAppVersion}.ico"; Tasks: desktopicon

[Run]
Filename: "ie4uinit.exe"; Parameters: "-ClearIconCache"; Flags: runhidden nowait
Filename: "ie4uinit.exe"; Parameters: "-show"; Flags: runhidden nowait
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "taskkill"; Parameters: "/F /IM ""{#MyAppExeName}"" /T"; Flags: runhidden waituntilterminated
