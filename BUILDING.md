# 构建与发布指南

## 前置要求

- Rust 1.77.2+
- Node.js 18+
- Tauri CLI 2.x（`npm install`）
- 外部工具已下载（`cd tools-bundle && pwsh download-tools.ps1`）

## 构建安装包

### 方式一：Inno Setup（推荐，支持组件选择，无 2GB 限制）

```bash
# 1. 先构建前端 + Rust（生成 filetools.exe）
npm run tauri build

# 2. 用 Inno Setup 编译安装包（含组件选择，用户可选装全量/最小/自定义）
# 路径按实际安装位置调整；CI 中为 C:\Program Files\Inno Setup 7\ISCC.exe
& "C:\Program Files\Inno Setup 7\ISCC.exe" installer.iss

# 产物位置
# dist-installer/FileTools_<版本>_x64_setup.exe（约 794MB，含全部工具）
```

安装类型：
- **完整安装**（约 3GB 解压后）：全部 89 个命令
- **最小安装**（约 50MB）：核心工具（PDF/图片/文件/文本/解压缩）
- **自定义**：按组件选择（视频/OCR/语音/Office/网页/电子书）

### 方式二：Tauri NSIS（仅核心工具，无组件选择）

```bash
npm run tauri build
# 产物：src-tauri/target/release/bundle/nsis/FileTools_<版本>_x64-setup.exe（约 114MB）
```

## 代码签名（重要）

未签名的 exe **会被 Windows Defender 误杀隔离**，导致应用过几天后无法启动（白屏）。
本项目捆绑了 Python + FFmpeg + Chromium(Playwright) + LibreOffice 等二进制，极易触发启发式扫描。

### 方案一：自签名（测试用）

```powershell
# 生成自签名证书
$cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=FileTools" -CertStoreLocation Cert:\CurrentUser\My

# 导出证书
$pwd = ConvertTo-SecureString -String "your-password" -Force -AsPlainText
Export-PfxCertificate -Cert $cert -FilePath filetools.pfx -Password $pwd

# 配置 Tauri 签名（设置环境变量）
$env:TAURI_SIGNING_PRIVATE_KEY = "filetools.pfx"
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "your-password"

# 重新构建
npm run tauri build
```

> 自签名证书仅用于测试，最终用户仍会看到"未知发布者"警告，但不会被 Defender 自动隔离。

### 方案二：正式代码签名证书（发布用）

1. 从 DigiCert / Sectigo / GlobalSign 购买 **OV 代码签名证书**（约 $200/年）或 **EV 证书**（约 $400/年，可过 SmartScreen）
2. EV 证书可直接过 SmartScreen，无需信誉积累
3. OV 证书需要积累信誉（用户下载安装达到一定数量后 SmartScreen 警告消失）
4. 签名时务必加 **时间戳**（`-tr http://timestamp.digicert.com -td sha256`）

### 方案三：sigstore（免费，实验性）

```bash
# 使用 sigstore 签名（需要 GitHub Actions 环境）
# 详见 https://github.com/sigstore/cosign
```

## Windows Defender 豁免

若无法立即签名，可指导用户添加 Defender 豁免：

```powershell
# 以管理员身份运行
Add-MpPreference -ExclusionPath "C:\Program Files\FileTools"
Add-MpPreference -ExclusionProcess "FileTools.exe"
```

或通过"Windows 安全中心 → 病毒和威胁防护 → 管理设置 → 排除项"手动添加。

## 诊断"白屏"问题

若用户反馈应用过几天无法启动：

```powershell
# 1. 检查 Defender 是否隔离了文件
Get-MpThreatDetection | Where-Object { $_.Resources -match 'FileTools' }

# 2. 检查 WebView2 运行时是否存在
Get-ItemProperty "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C1A7E7C1F8}" -ErrorAction SilentlyContinue

# 3. 命令行测试 CLI 是否正常（排除 WebView2 问题）
FileTools.exe --help

# 4. 查看应用日志
# %LOCALAPPDATA%\com.filetools.app\logs\
```

## WebView2 运行时

Tauri 2.x 依赖 WebView2 Runtime。当前配置为 `downloadBootstrapper`（安装时在线下载）。

若需离线分发，可改为 `embedBootstrapper`：

```json
"webviewInstallMode": {
  "type": "embedBootstrapper"
}
```

这会把 WebView2 Bootstrapper 嵌入安装包（增加约 2MB），实现离线安装。

> AI生成
