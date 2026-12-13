param(
    [switch]$Force
)

$ErrorActionPreference = "Stop"
$toolsDir = Join-Path $PSScriptRoot "packed"

Write-Host "=== FileTools 外部工具下载脚本 ===" -ForegroundColor Cyan
Write-Host "将下载便携版工具到: $toolsDir" -ForegroundColor Cyan
Write-Host ""

# 确保输出目录
New-Item -ItemType Directory -Path $toolsDir -Force | Out-Null

# ============================================================================
# 工具下载配置
# ============================================================================

# --- 7-Zip ---
$sevenZipUrl = "https://www.7-zip.org/a/7z2606-x64.exe"
$sevenZipExe = Join-Path $toolsDir "7z2606-x64.exe"

# --- LibreOffice ---
$loVersion = "26.8.3"
$loUrl = "https://download.documentfoundation.org/libreoffice/stable/$loVersion/win/x86_64/LibreOffice_${loVersion}_Win_x86-64.msi"
$loMsi = Join-Path $toolsDir "LibreOffice_${loVersion}_Win_x86-64.msi"

# --- Calibre (auto-detect latest version) ---
$calibreMsi = Join-Path $toolsDir "calibre-64bit.msi"

# --- Python ---
$pythonUrl = "https://www.python.org/ftp/python/3.12.3/python-3.12.3-embed-amd64.zip"
$pythonZip = Join-Path $toolsDir "python-3.12.3-embed-amd64.zip"
$getPipUrl = "https://bootstrap.pypa.io/get-pip.py"
$getPipPath = Join-Path $toolsDir "get-pip.py"

# ============================================================================
# 函数
# ============================================================================

function Get-LatestGitHubRelease {
    param($Repo, $Pattern)
    try {
        $apiUrl = "https://api.github.com/repos/$Repo/releases/latest"
        $headers = @{ "User-Agent" = "FileTools-Builder" }
        $ghToken = $env:GH_TOKEN
        if (-not $ghToken) { $ghToken = $env:GITHUB_TOKEN }
        if ($ghToken) { $headers["Authorization"] = "Bearer $ghToken" }
        $release = Invoke-RestMethod -Uri $apiUrl -Headers $headers -UseBasicParsing
        if ($Pattern) {
            $asset = $release.assets | Where-Object { $_.name -match $Pattern } | Select-Object -First 1
            if ($asset) { return @{ Tag = $release.tag_name; Url = $asset.browser_download_url } }
        }
        return @{ Tag = $release.tag_name; Url = $null }
    } catch {
        return $null
    }
}

function Download-File {
    param($Url, $OutPath)
    if ((Test-Path $OutPath) -and -not $Force) {
        Write-Host "  已存在，跳过: $(Split-Path $OutPath -Leaf)" -ForegroundColor DarkGray
        return $true
    }
    Write-Host "  下载中: $Url" -ForegroundColor Yellow
    try {
        Invoke-WebRequest -Uri $Url -OutFile $OutPath -UseBasicParsing
        Write-Host "  ✓ 下载完成" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "  ✗ 下载失败: $_" -ForegroundColor Red
        return $false
    }
}

function Expand-ZipFile {
    param($ZipPath, $Destination, $Filter)
    Write-Host "  解压中..." -ForegroundColor Yellow
    try {
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $zip = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
        foreach ($entry in $zip.Entries) {
            $match = $false
            foreach ($f in $Filter) {
                if ($entry.FullName -like $f) { $match = $true; break }
            }
            if ($match) {
                $outPath = Join-Path $Destination $entry.Name
                Write-Host "    解压: $($entry.Name)" -ForegroundColor DarkGray
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $outPath, $true)
            }
        }
        $zip.Dispose()
        Write-Host "  ✓ 解压完成" -ForegroundColor Green
    } catch {
        Write-Host "  ✗ 解压失败: $_" -ForegroundColor Red
    }
}

# ============================================================================
# 1. FFmpeg
# ============================================================================
Write-Host "ﾻ FFmpeg" -ForegroundColor Magenta
$ffmpegDir = Join-Path $toolsDir "ffmpeg"
New-Item -ItemType Directory -Path $ffmpegDir -Force | Out-Null
$ffmpegZip = Join-Path $toolsDir "ffmpeg-release-essentials.zip"
if (Download-File "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip" $ffmpegZip) {
    Expand-ZipFile -ZipPath $ffmpegZip -Destination $ffmpegDir -Filter "*/bin/ffmpeg.exe", "*/bin/ffprobe.exe"
}
Remove-Item $ffmpegZip -Force -ErrorAction SilentlyContinue
Write-Host ""

# ============================================================================
# 2. Poppler
# ============================================================================
Write-Host "ﾻ Poppler" -ForegroundColor Magenta
$popplerDir = Join-Path $toolsDir "poppler"
New-Item -ItemType Directory -Path $popplerDir -Force | Out-Null
# 自动检测最新 Poppler 版本
$popplerRelease = Get-LatestGitHubRelease "oschwartz10612/poppler-windows" ""
if ($popplerRelease -and $popplerRelease.Tag -match "^v(\d+\.\d+\.\d+)-(\d+)$") {
    $popplerVer = "$($Matches[1])-$($Matches[2])"
    $popplerZipName = "Release-$popplerVer.zip"
    $popplerZip = Join-Path $toolsDir "poppler-$popplerVer.zip"
    $popplerUrl = "https://github.com/oschwartz10612/poppler-windows/releases/download/$($popplerRelease.Tag)/$popplerZipName"
    $popplerInnerDir = "poppler-$($Matches[1])/Library/bin"
} else {
    # fallback (hardcoded known-good URL)
    $popplerVer = "26.09.0-0"
    $popplerZip = Join-Path $toolsDir "poppler-$popplerVer.zip"
    $popplerUrl = "https://github.com/oschwartz10612/poppler-windows/releases/download/v$popplerVer/Release-$popplerVer.zip"
    $popplerInnerDir = "poppler-26.09.0/Library/bin"
}
if (Download-File $popplerUrl $popplerZip) {
    # 提取整个 bin 目录（exe + 所有依赖 DLL）
    Expand-ZipFile -ZipPath $popplerZip -Destination $popplerDir -Filter "$popplerInnerDir/*"
}
Remove-Item $popplerZip -Force -ErrorAction SilentlyContinue
Write-Host ""

# ============================================================================
# 3. 7-Zip
# ============================================================================
Write-Host "ﾻ 7-Zip" -ForegroundColor Magenta
$sevenZipDir = Join-Path $toolsDir "7z"
New-Item -ItemType Directory -Path $sevenZipDir -Force | Out-Null
if (Download-File $sevenZipUrl $sevenZipExe) {
    Write-Host "  静默安装到临时目录..." -ForegroundColor Yellow
    $tempInstall = Join-Path $env:TEMP "7z-temp-install"
    New-Item -ItemType Directory -Path $tempInstall -Force | Out-Null
    # 7-Zip .exe 是 NSIS 安装器，/S 静默安装，/D 指定目录
    & $sevenZipExe /S /D=$tempInstall
    Start-Sleep -Seconds 3
    # 复制 7z.exe 和相关 DLL
    $sevenZipBin = Join-Path $tempInstall "7z.exe"
    if (Test-Path $sevenZipBin) {
        Copy-Item $sevenZipBin $sevenZipDir -Force
        # 复制所有 DLL
        Get-ChildItem $tempInstall -Filter "*.dll" | ForEach-Object {
            Copy-Item $_.FullName $sevenZipDir -Force
        }
        Write-Host "  ✓ 7z.exe 已复制" -ForegroundColor Green
    } else {
        Write-Host "  ✗ 7z.exe 未找到，请手动安装 7-Zip 并将 7z.exe 放入 $sevenZipDir" -ForegroundColor Red
    }
    Remove-Item $tempInstall -Recurse -Force -ErrorAction SilentlyContinue
}
Remove-Item $sevenZipExe -Force -ErrorAction SilentlyContinue
Write-Host ""

# ============================================================================
# 4. LibreOffice
# ============================================================================
Write-Host "ﾻ LibreOffice" -ForegroundColor Magenta
$loDir = Join-Path $toolsDir "libreoffice"
New-Item -ItemType Directory -Path $loDir -Force | Out-Null
if ((Test-Path (Join-Path $loDir "program\soffice.exe")) -and -not $Force) {
    Write-Host "  LibreOffice 已存在，跳过" -ForegroundColor DarkGray
} else {
    if (Download-File $loUrl $loMsi) {
        Write-Host "  静默安装 LibreOffice..." -ForegroundColor Yellow
        $loTempInstall = Join-Path $env:TEMP "lo-temp-install"
        New-Item -ItemType Directory -Path $loTempInstall -Force | Out-Null
        # MSI 静默安装到指定目录
        $loInstallDir = Join-Path $loTempInstall "LibreOffice"
        $msiArgs = "/i `"$loMsi`" /qn INSTALLLOCATION=`"$loInstallDir`" /l*v `"$env:TEMP\lo_install.log`""
        Write-Host "  msiexec $msiArgs" -ForegroundColor DarkGray
        Start-Process msiexec -ArgumentList $msiArgs -Wait -NoNewWindow
        Start-Sleep -Seconds 5
        # 复制 program 目录
        $loProgram = Join-Path $loInstallDir "program"
        if (Test-Path (Join-Path $loProgram "soffice.exe")) {
            Copy-Item $loProgram $loDir -Recurse -Force
            Write-Host "  ✓ LibreOffice program 目录已复制" -ForegroundColor Green
        } else {
            Write-Host "  ✗ soffice.exe 未找到，请手动安装 LibreOffice 并将 program 目录放入 $loDir" -ForegroundColor Red
        }
        Remove-Item $loTempInstall -Recurse -Force -ErrorAction SilentlyContinue
    }
}
Remove-Item $loMsi -Force -ErrorAction SilentlyContinue
Write-Host ""

# ============================================================================
# 5. Calibre
# ============================================================================
Write-Host "ﾻ Calibre" -ForegroundColor Magenta
$calibreDir = Join-Path $toolsDir "calibre"
New-Item -ItemType Directory -Path $calibreDir -Force | Out-Null
if ((Test-Path (Join-Path $calibreDir "ebook-convert.exe")) -and -not $Force) {
    Write-Host "  Calibre 已存在，跳过" -ForegroundColor DarkGray
} else {
    # 自动检测最新 Calibre 版本
    $calibreRelease = Get-LatestGitHubRelease "kovidgoyal/calibre" "calibre-64bit.*\.msi"
    if ($calibreRelease -and $calibreRelease.Url -and $calibreRelease.Url -match "v(\d+\.\d+\.\d+)") {
        $calibreVer = $Matches[1]
        $calibreUrl = $calibreRelease.Url
        Write-Host "  最新版本: v$calibreVer" -ForegroundColor DarkGray
    } elseif ($calibreRelease -and $calibreRelease.Tag -match "^v?(\d+\.\d+\.\d+)$") {
        $calibreVer = $Matches[1]
        $calibreUrl = "https://github.com/kovidgoyal/calibre/releases/download/v$calibreVer/calibre-64bit-$calibreVer.msi"
        Write-Host "  最新版本: v$calibreVer" -ForegroundColor DarkGray
    } else {
        # fallback
        $calibreVer = "9.20.0"
        $calibreUrl = "https://github.com/kovidgoyal/calibre/releases/download/v$calibreVer/calibre-64bit-$calibreVer.msi"
    }
    if (Download-File $calibreUrl $calibreMsi) {
        Write-Host "  静默安装 Calibre..." -ForegroundColor Yellow
        $calibreTempInstall = Join-Path $env:TEMP "calibre-temp-install"
        New-Item -ItemType Directory -Path $calibreTempInstall -Force | Out-Null
        # Calibre 用 APPLICATIONFOLDER 属性，不是 INSTALLLOCATION
        $msiArgs = "/i `"$calibreMsi`" /qn APPLICATIONFOLDER=`"$calibreTempInstall`" /l*v `"$env:TEMP\calibre_install.log`""
        Write-Host "  msiexec $msiArgs" -ForegroundColor DarkGray
        Start-Process msiexec -ArgumentList $msiArgs -Wait -NoNewWindow
        Start-Sleep -Seconds 5
        # 复制 ebook-convert.exe
        $calibreBin = Join-Path $calibreTempInstall "ebook-convert.exe"
        if (Test-Path $calibreBin) {
            Copy-Item $calibreBin $calibreDir -Force
            # Calibre 的 DLL 在 app\bin\ 子目录，不是 exe 同目录
            $appBinDir = Join-Path $calibreTempInstall "app\bin"
            if (Test-Path $appBinDir) {
                Get-ChildItem $appBinDir -Filter "*.dll" | ForEach-Object {
                    Copy-Item $_.FullName $calibreDir -Force
                }
                Write-Host "  ✓ ebook-convert.exe + DLLs 已复制" -ForegroundColor Green
            } else {
                # fallback: 递归搜索所有 DLL
                Get-ChildItem $calibreTempInstall -Recurse -Filter "*.dll" | ForEach-Object {
                    Copy-Item $_.FullName $calibreDir -Force
                }
                Write-Host "  ✓ ebook-convert.exe + DLLs (fallback) 已复制" -ForegroundColor Green
            }
        } else {
            Write-Host "  ✗ ebook-convert.exe 未找到，请手动安装 Calibre 并将可执行文件放入 $calibreDir" -ForegroundColor Red
        }
        Remove-Item $calibreTempInstall -Recurse -Force -ErrorAction SilentlyContinue
    }
}
Remove-Item $calibreMsi -Force -ErrorAction SilentlyContinue
Write-Host ""

# ============================================================================
# 6. Python (embed)
# ============================================================================
Write-Host "ﾻ Python" -ForegroundColor Magenta
$pythonDir = Join-Path $toolsDir "python"
New-Item -ItemType Directory -Path $pythonDir -Force | Out-Null
if (Download-File $pythonUrl $pythonZip) {
    # 解压整个 zip（embed 版自带 python312._pth 等所有文件）
    Expand-ZipFile -ZipPath $pythonZip -Destination $pythonDir -Filter "*"
    # 修复 python312._pth：取消注释 import site，否则 pip 无法工作
    $pthFile = Get-ChildItem $pythonDir -Filter "python*._pth" | Select-Object -First 1
    if ($pthFile) {
        $content = Get-Content $pthFile.FullName
        $content = $content -replace '^#import site', 'import site'
        Set-Content $pthFile.FullName $content
        Write-Host "  ✓ 已启用 import site" -ForegroundColor Green
    }
    # 下载 get-pip.py 并安装 pip
    Write-Host "  下载 get-pip.py..." -ForegroundColor Yellow
    if (Download-File $getPipUrl $getPipPath) {
        & (Join-Path $pythonDir "python.exe") $getPipPath 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "  ✓ Python + pip 已就绪" -ForegroundColor Green
        } else {
            Write-Host "  ✗ pip 安装失败" -ForegroundColor Red
        }
    }
    Remove-Item $getPipPath -Force -ErrorAction SilentlyContinue
}
Remove-Item $pythonZip -Force -ErrorAction SilentlyContinue
Write-Host ""

# ============================================================================
# 7. Playwright (Chromium)
# ============================================================================
Write-Host "ﾻ Playwright Chromium" -ForegroundColor Magenta
$playwrightDir = Join-Path $toolsDir "playwright"
New-Item -ItemType Directory -Path $playwrightDir -Force | Out-Null
$bundledPython = Join-Path $toolsDir "python\python.exe"
if (Test-Path $bundledPython) {
    Write-Host "  安装 playwright Python 包..." -ForegroundColor Yellow
    & $bundledPython -m pip install playwright --quiet 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  ✓ playwright 已安装" -ForegroundColor Green
        Write-Host "  下载 Chromium 浏览器..." -ForegroundColor Yellow
        # 设置 PLAYWRIGHT_BROWSERS_PATH 指向打包目录
        $env:PLAYWRIGHT_BROWSERS_PATH = $playwrightDir
        & $bundledPython -m playwright install chromium 2>&1 | ForEach-Object {
            Write-Host "    $_" -ForegroundColor DarkGray
        }
        if ($LASTEXITCODE -eq 0) {
            Write-Host "  ✓ Chromium 已下载到 $playwrightDir" -ForegroundColor Green
        } else {
            Write-Host "  ✗ Chromium 下载失败，请手动运行: python -m playwright install chromium" -ForegroundColor Red
        }
    } else {
        Write-Host "  ✗ playwright 安装失败" -ForegroundColor Red
    }
} else {
    Write-Host "  ! 未找到 bundled Python，跳过 Playwright 安装" -ForegroundColor DarkYellow
    Write-Host "    请手动安装: pip install playwright && python -m playwright install chromium" -ForegroundColor DarkYellow
}
Write-Host ""

# ============================================================================
# 8. RapidOCR
# ============================================================================
Write-Host "ﾻ RapidOCR 引擎" -ForegroundColor Magenta
$rapidocrDir = Join-Path $toolsDir "rapidocr"
$scriptsDir = Join-Path $rapidocrDir "scripts"
New-Item -ItemType Directory -Path $scriptsDir -Force | Out-Null

# 模型由 rapidocr_onnxruntime 库自带，无需单独下载
# 脚本已存在于源码中（scripts/ocr_engine.py），无需下载
if (Test-Path (Join-Path $scriptsDir "ocr_engine.py")) {
    Write-Host "  ✓ OCR 脚本已存在" -ForegroundColor Green
} else {
    Write-Host "  ! 警告: ocr_engine.py 脚本未找到，请从源码仓库复制" -ForegroundColor DarkYellow
}

# 安装 Python 依赖到 bundled Python
if (Test-Path $bundledPython) {
    Write-Host "  安装 Python 依赖到 bundled Python..." -ForegroundColor Yellow
    $rapidocrPackages = @("rapidocr_onnxruntime", "onnxruntime", "Pillow", "numpy", "PyMuPDF", "python-docx")
    foreach ($pkg in $rapidocrPackages) {
        Write-Host "    安装 $pkg..." -ForegroundColor DarkGray
        & $bundledPython -m pip install $pkg --quiet 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "    ✓ $pkg" -ForegroundColor Green
        } else {
            Write-Host "    ✗ $pkg 安装失败" -ForegroundColor Red
        }
    }
} else {
    Write-Host "  ! 未找到 bundled Python，跳过依赖安装" -ForegroundColor DarkYellow
    Write-Host "    请手动安装: pip install rapidocr_onnxruntime onnxruntime Pillow numpy PyMuPDF python-docx" -ForegroundColor DarkYellow
}
Write-Host ""

# ============================================================================
# 9. Whisper
# ============================================================================
Write-Host "ﾻ Whisper 语音识别引擎" -ForegroundColor Magenta
$whisperDir = Join-Path $toolsDir "whisper"
$whisperScriptsDir = Join-Path $whisperDir "scripts"
New-Item -ItemType Directory -Path $whisperScriptsDir -Force | Out-Null

# 脚本已存在于源码中（scripts/transcribe.py），无需下载
if (Test-Path (Join-Path $whisperScriptsDir "transcribe.py")) {
    Write-Host "  ✓ Whisper 脚本已存在" -ForegroundColor Green
} else {
    Write-Host "  ! 警告: transcribe.py 脚本未找到，请从源码仓库复制" -ForegroundColor DarkYellow
}

# 安装 Whisper Python 依赖（faster-whisper 首次运行会自动下载模型）
if (Test-Path $bundledPython) {
    Write-Host "  安装 Whisper Python 依赖..." -ForegroundColor Yellow
    $whisperPackages = @("faster-whisper")
    foreach ($pkg in $whisperPackages) {
        Write-Host "    安装 $pkg..." -ForegroundColor DarkGray
        & $bundledPython -m pip install $pkg --quiet 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "    ✓ $pkg" -ForegroundColor Green
        } else {
            Write-Host "    ✗ $pkg 安装失败" -ForegroundColor Red
        }
    }
} else {
    Write-Host "  ! 未找到 bundled Python，跳过依赖安装" -ForegroundColor DarkYellow
    Write-Host "    请手动安装: pip install faster-whisper" -ForegroundColor DarkYellow
}
Write-Host ""
Write-Host "  注意: Whisper 模型在首次运行时自动下载到 ~/.cache/huggingface/" -ForegroundColor DarkYellow
Write-Host "  模型大小: tiny(39MB) | base(74MB) | small(244MB) | medium(769MB) | large-v3(1.5GB)" -ForegroundColor DarkYellow
Write-Host ""

# ============================================================================
# 下载各工具的 LICENSE 文件（合规要求）
# ============================================================================
Write-Host "ﾻ 下载许可证文件" -ForegroundColor Magenta

$licenseUrls = @(
    @{ Dir = "ffmpeg"; Url = "https://raw.githubusercontent.com/FFmpeg/FFmpeg/master/LICENSE" },
    @{ Dir = "poppler"; Url = "https://raw.githubusercontent.com/oschwartz10612/poppler-windows/master/LICENSE" },
    @{ Dir = "7z"; Url = "https://www.7-zip.org/LICENSE" },
    @{ Dir = "libreoffice"; Url = "https://raw.githubusercontent.com/LibreOffice/core/master/LICENSE" },
    @{ Dir = "calibre"; Url = "https://raw.githubusercontent.com/kovidgoyal/calibre/master/LICENSE" },
    @{ Dir = "python"; Url = "https://raw.githubusercontent.com/python/cpython/main/LICENSE" },
    @{ Dir = "playwright"; Url = "https://raw.githubusercontent.com/microsoft/playwright/main/LICENSE" },
    @{ Dir = "rapidocr"; Url = "https://raw.githubusercontent.com/RapidAI/RapidOCR/master/LICENSE" },
    @{ Dir = "whisper"; Url = "https://raw.githubusercontent.com/SYSTRAN/faster-whisper/main/LICENSE" }
)

foreach ($lic in $licenseUrls) {
    $dir = Join-Path $toolsDir $lic.Dir
    $outFile = Join-Path $dir "LICENSE"
    if (Test-Path $dir) {
        try {
            Invoke-WebRequest -Uri $lic.Url -OutFile $outFile -UseBasicParsing
            Write-Host "  ✓ $($lic.Dir)/LICENSE" -ForegroundColor Green
        } catch {
            Write-Host "  ✗ $($lic.Dir) LICENSE 下载失败: $_" -ForegroundColor Red
        }
    }
}

Write-Host "=== 完成 ===" -ForegroundColor Cyan
Write-Host "工具已下载到: $toolsDir" -ForegroundColor Cyan

# 为空目录创建 .gitkeep 占位文件（Inno Setup 需要目录非空）
$toolSubdirs = @("7z","poppler","ffmpeg","python","rapidocr","fonts","whisper","libreoffice","calibre","playwright")
foreach ($d in $toolSubdirs) {
    $dir = Join-Path $toolsDir $d
    if ((Test-Path $dir) -and ((Get-ChildItem $dir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object).Count -eq 0)) {
        New-Item -ItemType File -Path (Join-Path $dir ".gitkeep") -Force | Out-Null
        Write-Host "  + .gitkeep: $d" -ForegroundColor DarkGray
    }
}
Write-Host "运行 'npx tauri build' 重新构建以打包工具" -ForegroundColor Cyan
