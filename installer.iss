#define MyAppName "FileTools"
#define MyAppVersion "0.2.2"
#define MyAppExeName "filetools.exe"
#define AppExe "src-tauri\target\release\filetools.exe"
#define ToolsDir "tools-bundle\packed"

[Setup]
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher=FileTools
AppPublisherURL=https://github.com/your-username/filetools
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
Compression=lzma2/normal
SolidCompression=no
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
OutputDir=dist-installer
OutputBaseFilename=FileTools_{#MyAppVersion}_x64_setup
UninstallDisplayIcon={app}\{#MyAppExeName}
WizardStyle=modern
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog

[Types]
Name: "full"; Description: "完整安装（全部工具，约 3GB）"
Name: "compact"; Description: "最小安装（仅核心工具，约 50MB）"
Name: "custom"; Description: "自定义安装"; Flags: iscustom

[Components]
Name: "core"; Description: "核心工具（PDF/图片/文件/文本/解压缩）"; Types: full compact; Flags: fixed
Name: "video"; Description: "视频/音频工具（FFmpeg 193MB）"; Types: full
Name: "ocr"; Description: "OCR 文字识别（Python + RapidOCR 213MB）"; Types: full
Name: "whisper"; Description: "语音识别（Whisper 605MB）"; Types: full
Name: "office"; Description: "Office 文档转换（LibreOffice 684MB）"; Types: full
Name: "webpage"; Description: "网页/HTML转视频（Playwright Chromium 688MB）"; Types: full
Name: "pandoc"; Description: "电子书转换（Pandoc 30MB）"; Types: full

[Files]
Source: "{#AppExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#ToolsDir}\7z\*"; DestDir: "{app}\tools\7z"; Components: core; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\poppler\*"; DestDir: "{app}\tools\poppler"; Components: core; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\fonts\*"; DestDir: "{app}\tools\fonts"; Components: core; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\ffmpeg\*"; DestDir: "{app}\tools\ffmpeg"; Components: video; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\python\*"; DestDir: "{app}\tools\python"; Components: ocr whisper; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\rapidocr\*"; DestDir: "{app}\tools\rapidocr"; Components: ocr; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\whisper\*"; DestDir: "{app}\tools\whisper"; Components: whisper; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\libreoffice\*"; DestDir: "{app}\tools\libreoffice"; Components: office; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\playwright\*"; DestDir: "{app}\tools\playwright"; Components: webpage; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ToolsDir}\pandoc\*"; DestDir: "{app}\tools\pandoc"; Components: pandoc; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "src-tauri\scripts\*"; DestDir: "{app}\scripts"; Components: core; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{commondesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加选项:"; Flags: unchecked

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "立即启动 FileTools"; Flags: nowait postinstall skipifsilent