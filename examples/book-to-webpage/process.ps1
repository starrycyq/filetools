# 工作流：扫描PDF → OCR → 精美网页
# 使用公共领域文本演示，实际使用时替换为你的PDF

$exe = "E:\Projects\filetools\src-tauri\target\debug\filetools.exe"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sampleDir = Join-Path $dir "sample"
$outDir = Join-Path $dir "output"

New-Item -ItemType Directory -Path $outDir -Force | Out-Null

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "  FileTools 工作流演示" -ForegroundColor Yellow
Write-Host "  扫描PDF → OCR → 精美网页" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan

# 演示1: 用公共领域文本生成网页
Write-Host "`n[演示] 用《道德经》样本文本生成网页..." -ForegroundColor Green
$sampleText = Join-Path $sampleDir "道德经.txt"
$sampleHtml = Join-Path $outDir "道德经-sample.html"

$result = & $exe webpage/text_to_webpage `
    "input=$sampleText" `
    "output=$sampleHtml" `
    "title=道德经" `
    "author=老子" `
    "theme=academic" `
    "toc=true" 2>&1
Write-Host "  $result"

# 演示: 生成四种主题
Write-Host "`n[演示] 生成四种主题对比..." -ForegroundColor Green
foreach ($theme in @("light", "dark", "academic", "vintage")) {
    $out = Join-Path $outDir "demo-$theme.html"
    $r = & $exe webpage/text_to_webpage `
        "input=$sampleText" `
        "output=$out" `
        "title=FileTools 主题展示" `
        "author=FileTools" `
        "theme=$theme" `
        "toc=true" 2>&1
    Write-Host "  [$theme] $r"
}

# 提示: 如何处理你自己的PDF
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "  如何处理你自己的PDF?" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host @"

  1. 将你的扫描PDF放到任意目录

  2. 运行以下命令:

     # Step 1: OCR提取文字
     filetools.exe ocr/pdf_ocr `
         input="你的PDF路径" `
         output="输出文本.txt" `
         lang=chi_sim+eng

     # Step 2: 生成网页
     filetools.exe webpage/text_to_webpage `
         input="输出文本.txt" `
         output="输出网页.html" `
         title="书名" `
         author="作者" `
         theme=academic

  3. 用浏览器打开输出的HTML文件即可

"@ -ForegroundColor Gray

Write-Host "========================================" -ForegroundColor Green
Write-Host "  演示完成! 输出目录: $outDir" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
