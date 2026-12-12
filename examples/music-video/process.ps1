# 工作流：视频素材 + 音乐 + 字幕 → 音乐视频（MV）
# 用 filetools 原子工具组合完成 MV 制作
#
# 用法:
#   powershell -ExecutionPolicy Bypass -File process.ps1 `
#       -VideoDir ".\video" -MusicPath ".\music\music.mp3" `
#       -SubtitlePath ".\subtitle\subtitle.srt" -OutputPath ".\output\MV_final.mp4"
#
# 路径适配:
#   - 默认调用 PATH 中的 filetools 和 ffmpeg
#   - 可用 $FileTools 变量指定 filetools.exe 路径（-FileTools "C:\path\filetools.exe"）
#   - 可用 $Ffmpeg 变量指定 ffmpeg 路径（-Ffmpeg "C:\path\ffmpeg.exe"）

param(
    [Parameter(Mandatory = $true)][string]$VideoDir,
    [Parameter(Mandatory = $true)][string]$MusicPath,
    [string]$SubtitlePath = "",
    [Parameter(Mandatory = $true)][string]$OutputPath,
    [int]$TopMask = 100,
    [int]$BottomMask = 200,
    [int]$FontSize = 44,
    [string]$FileTools = "filetools",
    [string]$Ffmpeg = "ffmpeg"
)

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$workDir = Join-Path $dir "work"
New-Item -ItemType Directory -Path $workDir -Force | Out-Null

# 中间产物路径
$mergedPath = Join-Path $workDir "combined.mp4"
$maskedPath = Join-Path $workDir "masked.mp4"
$subtitledPath = Join-Path $workDir "subtitled.mp4"

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "  FileTools 工作流演示" -ForegroundColor Yellow
Write-Host "  视频素材 + 音乐 + 字幕 → MV" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan

# 校验输入
if (-not (Test-Path $VideoDir)) {
    Write-Error "视频目录不存在: $VideoDir"; exit 1
}
if (-not (Test-Path $MusicPath)) {
    Write-Error "音乐文件不存在: $MusicPath"; exit 1
}

# 收集视频文件（按文件名排序，确保拼接顺序稳定）
$videoFiles = Get-ChildItem -Path $VideoDir -File |
    Where-Object { $_.Extension -in '.mp4', '.mov', '.mkv' } |
    Sort-Object Name
if ($videoFiles.Count -lt 2) {
    Write-Error "视频目录至少需要 2 个视频文件（mp4/mov/mkv）"; exit 1
}
Write-Host "`n  视频素材: $($videoFiles.Count) 个" -ForegroundColor Gray
Write-Host "  音乐: $MusicPath" -ForegroundColor Gray
if ($SubtitlePath -and (Test-Path $SubtitlePath)) {
    Write-Host "  字幕: $SubtitlePath" -ForegroundColor Gray
} else {
    Write-Host "  字幕: 无（跳过烧录）" -ForegroundColor DarkGray
}

# Step 1: 合并视频（filetools video/merge_videos）
Write-Host "`n[Step 1] 合并视频 (video/merge_videos)..." -ForegroundColor Green
$filesCsv = ($videoFiles.FullName -join ',')
& $FileTools video/merge_videos "files=$filesCsv" "output=$mergedPath"
if (-not (Test-Path $mergedPath)) {
    Write-Error "视频合并失败"; exit 1
}

# Step 2: 添加上下蒙版（filetools video/add_mask）
Write-Host "`n[Step 2] 添加蒙版 (video/add_mask)..." -ForegroundColor Green
& $FileTools video/add_mask `
    "input_path=$mergedPath" `
    "output_path=$maskedPath" `
    "top_mask=$TopMask" `
    "bottom_mask=$BottomMask"
if (-not (Test-Path $maskedPath)) {
    Write-Error "蒙版添加失败"; exit 1
}

# Step 3: 烧录字幕（filetools video/burn_subtitle，无字幕则跳过）
$videoForMusic = $maskedPath
if ($SubtitlePath -and (Test-Path $SubtitlePath)) {
    Write-Host "`n[Step 3] 烧录字幕 (video/burn_subtitle)..." -ForegroundColor Green
    & $FileTools video/burn_subtitle `
        "input_path=$maskedPath" `
        "subtitle_path=$SubtitlePath" `
        "output_path=$subtitledPath" `
        "font_size=$FontSize" `
        "bottom_mask=$BottomMask"
    if (-not (Test-Path $subtitledPath)) {
        Write-Error "字幕烧录失败"; exit 1
    }
    $videoForMusic = $subtitledPath
} else {
    Write-Host "`n[Step 3] 跳过字幕烧录（未提供 SRT）..." -ForegroundColor DarkGray
}

# Step 4: 合成音乐（ffmpeg 把音乐轨合并进视频）
# filetools 暂无独立的「视频+音频合成」原子工具，沿用 ffmpeg 直接完成
Write-Host "`n[Step 4] 合成音乐 (ffmpeg)..." -ForegroundColor Green
$outParent = Split-Path -Parent $OutputPath
if ($outParent -and -not (Test-Path $outParent)) {
    New-Item -ItemType Directory -Path $outParent -Force | Out-Null
}
& $Ffmpeg -y -i $videoForMusic -i $MusicPath `
    -map 0:v -map 1:a `
    -c:v copy -c:a aac -b:a 192k -shortest `
    $OutputPath 2>&1 | Out-Null

if (-not (Test-Path $OutputPath)) {
    Write-Error "音乐合成失败"; exit 1
}

Write-Host "`n========================================" -ForegroundColor Green
Write-Host "  MV 制作完成!" -ForegroundColor Green
Write-Host "  输出: $OutputPath" -ForegroundColor Green
Write-Host "  中间产物: $workDir" -ForegroundColor DarkGray
Write-Host "========================================" -ForegroundColor Green
