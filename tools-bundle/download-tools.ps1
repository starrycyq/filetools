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

# --- Pandoc ---
$pandocVer = "3.14"
$pandocZip = Join-Path $toolsDir "pandoc-$pandocVer-windows-x86_64.zip"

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
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
    $extracted = 0
    $failed = 0
    foreach ($entry in $zip.Entries) {
        # 跳过目录条目（Name 为空或以 / 结尾）
        if ([string]::IsNullOrEmpty($entry.Name) -or $entry.Name.EndsWith('/')) { continue }
        $match = $false
        foreach ($f in $Filter) {
            if ($entry.FullName -like $f) { $match = $true; break }
        }
        if ($match) {
            $outPath = Join-Path $Destination $entry.Name
            try {
                Write-Host "    解压: $($entry.Name)" -ForegroundColor DarkGray
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $outPath, $true)
                $extracted++
            } catch {
                Write-Host "    跳过: $($entry.Name) ($_)" -ForegroundColor DarkGray
                $failed++
            }
        }
    }
    $zip.Dispose()
    Write-Host "  ✓ 解压完成 ($extracted 成功, $failed 跳过)" -ForegroundColor Green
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
        # 复制整个 LibreOffice 安装目录（program + share + presets 等）
        if (Test-Path (Join-Path $loInstallDir "program\soffice.exe")) {
            # 复制除 help/readmes 外的所有目录（减小体积）
            $loDirs = @("program", "share", "presets")
            foreach ($d in $loDirs) {
                $src = Join-Path $loInstallDir $d
                if (Test-Path $src) {
                    Copy-Item $src (Join-Path $loDir $d) -Recurse -Force
                    Write-Host "  ✓ $d 目录已复制" -ForegroundColor Green
                }
            }
            Write-Host "  ✓ LibreOffice 便携版组装完成" -ForegroundColor Green
        } else {
            Write-Host "  ✗ soffice.exe 未找到，请手动安装 LibreOffice 并将 program 目录放入 $loDir" -ForegroundColor Red
        }
        Remove-Item $loTempInstall -Recurse -Force -ErrorAction SilentlyContinue
    }
}
Remove-Item $loMsi -Force -ErrorAction SilentlyContinue
Write-Host ""

# ============================================================================
# 5. Pandoc
# ============================================================================
Write-Host "ﾻ Pandoc" -ForegroundColor Magenta
$pandocDir = Join-Path $toolsDir "pandoc"
New-Item -ItemType Directory -Path $pandocDir -Force | Out-Null
if ((Test-Path (Join-Path $pandocDir "pandoc.exe")) -and -not $Force) {
    Write-Host "  Pandoc 已存在，跳过" -ForegroundColor DarkGray
} else {
    $pandocVer = "3.14"
    $pandocZip = Join-Path $toolsDir "pandoc-$pandocVer-windows-x86_64.zip"
    $pandocUrl = "https://github.com/jgm/pandoc/releases/download/$pandocVer/pandoc-$pandocVer-windows-x86_64.zip"
    if (Download-File $pandocUrl $pandocZip) {
        # pandoc zip 里有子目录（pandoc-3.14/pandoc.exe），先解压整个 zip 再移动 exe
        Expand-ZipFile -ZipPath $pandocZip -Destination $pandocDir -Filter "*"
        $pandocExe = Get-ChildItem $pandocDir -Recurse -Filter "pandoc.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($pandocExe) {
            Move-Item $pandocExe.FullName (Join-Path $pandocDir "pandoc.exe") -Force
            Write-Host "  ✓ pandoc.exe 已复制" -ForegroundColor Green
        }
    }
}
Remove-Item (Join-Path $toolsDir "pandoc-*-windows-x86_64.zip") -Force -ErrorAction SilentlyContinue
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
# 脚本从源码复制（src-tauri/scripts/ocr_engine.py）
$srcScriptsDir = Join-Path $PSScriptRoot "..\src-tauri\scripts"
if (Test-Path (Join-Path $srcScriptsDir "ocr_engine.py")) {
    Copy-Item (Join-Path $srcScriptsDir "ocr_engine.py") (Join-Path $scriptsDir "ocr_engine.py") -Force
    Write-Host "  ✓ ocr_engine.py 已复制" -ForegroundColor Green
} else {
    Write-Host "  ! 警告: ocr_engine.py 源文件未找到" -ForegroundColor DarkYellow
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

# 脚本从源码复制（src-tauri/scripts/transcribe.py）
$srcScriptsDir = Join-Path $PSScriptRoot "..\src-tauri\scripts"
if (Test-Path (Join-Path $srcScriptsDir "transcribe.py")) {
    Copy-Item (Join-Path $srcScriptsDir "transcribe.py") (Join-Path $whisperScriptsDir "transcribe.py") -Force
    Write-Host "  ✓ transcribe.py 已复制" -ForegroundColor Green
} else {
    Write-Host "  ! 警告: transcribe.py 源文件未找到" -ForegroundColor DarkYellow
}

# 下载 Whisper base 模型（内置，不依赖运行时下载）
$whisperModelsDir = Join-Path $whisperDir "models\base"
if ((Test-Path (Join-Path $whisperModelsDir "model.bin")) -and -not $Force) {
    Write-Host "  Whisper base 模型已存在，跳过" -ForegroundColor DarkGray
} else {
    Write-Host "  下载 Whisper base 模型 (~145MB)..." -ForegroundColor Yellow
    New-Item -ItemType Directory -Path $whisperModelsDir -Force | Out-Null
    $modelUrl = "https://huggingface.co/Systran/faster-whisper-base/resolve/main"
    $modelFiles = @("config.json", "model.bin", "tokenizer.json", "vocabulary.txt")
    $optionalFiles = @("preprocessor_config.json")
    $modelOk = 0
    foreach ($file in $modelFiles) {
        $outFile = Join-Path $whisperModelsDir $file
        Write-Host "    下载 $file..." -ForegroundColor DarkGray
        try {
            Invoke-WebRequest -Uri "$modelUrl/$file" -OutFile $outFile -UseBasicParsing
            $modelOk++
            Write-Host "    ✓ $file" -ForegroundColor Green
        } catch {
            Write-Host "    ✗ $file 下载失败: $_" -ForegroundColor Red
        }
    }
    foreach ($file in $optionalFiles) {
        $outFile = Join-Path $whisperModelsDir $file
        Write-Host "    下载 $file (可选)..." -ForegroundColor DarkGray
        try {
            Invoke-WebRequest -Uri "$modelUrl/$file" -OutFile $outFile -UseBasicParsing
            Write-Host "    ✓ $file" -ForegroundColor Green
        } catch {
            Write-Host "    - $file 不存在，跳过" -ForegroundColor DarkGray
        }
    }
    if ($modelOk -eq $modelFiles.Count) {
        Write-Host "  ✓ Whisper base 模型下载完成" -ForegroundColor Green
    } else {
        Write-Host "  ! 部分模型文件下载失败 ($modelOk/$($modelFiles.Count))" -ForegroundColor DarkYellow
        Write-Host "    首次运行时会自动下载缺失文件" -ForegroundColor DarkYellow
    }
}

# 安装 Whisper Python 依赖（faster-whisper 首次运行会自动下载模型）
if (Test-Path $bundledPython) {
    Write-Host "  安装 Whisper Python 依赖..." -ForegroundColor Yellow
    $whisperPackages = @("faster-whisper", "av==18.1.1")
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
Write-Host "  Whisper base 模型已内置到 tools/whisper/models/base/" -ForegroundColor Green
Write-Host "  如需其他模型: tiny(39MB) | small(244MB) | medium(769MB) | large-v3(1.5GB)" -ForegroundColor DarkYellow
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
    @{ Dir = "pandoc"; Url = "https://raw.githubusercontent.com/jgm/pandoc/main/COPYING.md" },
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
$toolSubdirs = @("7z","poppler","ffmpeg","python","rapidocr","fonts","whisper","libreoffice","pandoc","playwright")
foreach ($d in $toolSubdirs) {
    $dir = Join-Path $toolsDir $d
    if ((Test-Path $dir) -and ((Get-ChildItem $dir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object).Count -eq 0)) {
        New-Item -ItemType File -Path (Join-Path $dir ".gitkeep") -Force | Out-Null
        Write-Host "  + .gitkeep: $d" -ForegroundColor DarkGray
    }
}
Write-Host "运行 'npx tauri build' 重新构建以打包工具" -ForegroundColor Cyan
