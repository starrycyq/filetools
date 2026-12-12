# Whisper 语音识别引擎

> FileTools 语音识别引擎，基于 faster-whisper (CTranslate2)

## 目录结构

```
whisper/
├── scripts/
│   └── transcribe.py      # 语音识别入口脚本
└── README.md
```

> 模型文件在首次运行时自动下载到 `~/.cache/huggingface/`，无需预先打包。

## 安装

### 方式 1：使用 download-tools.ps1（推荐）

```powershell
cd tools-bundle
.\download-tools.ps1
```

### 方式 2：手动安装

```bash
pip install faster-whisper
```

## GPU 加速

### 自动检测

脚本会自动检测系统是否安装了 NVIDIA CUDA，存在则启用 GPU 加速，否则使用 CPU。

### GPU 模式性能

| 模型 | CPU 速度 | GPU 速度 | 适用场景 |
|------|----------|----------|----------|
| tiny | 5-10x 实时 | 20-30x 实时 | 快速预览 |
| base | 3-5x 实时 | 15-20x 实时 | 一般使用 |
| small | 1-2x 实时 | 8-12x 实时 | 平衡 |
| medium | 0.5x 实时 | 4-6x 实时 | 高精度 |
| large-v3 | 0.2x 实时 | 2-3x 实时 | 最高精度 |

## 用法

### 命令行

```bash
# 音频转字幕
python transcribe.py transcribe input.mp3 output.srt small zh

# 视频转字幕（先提取音频）
python transcribe.py transcribe input.mp4 output.srt small zh
```

### 通过 FileTools 调用

- `whisper/transcribe` — 音频/视频转 SRT 字幕（自动检测视频格式）

## 模型选择建议

| 场景 | 推荐模型 | 理由 |
|------|----------|------|
| 会议记录 | small | 平衡速度和精度 |
| 视频字幕 | medium | 高精度，适合正式发布 |
| 快速预览 | tiny | 最快，可接受低精度 |
| 多语言混合 | large-v3 | 最高精度，支持 99 种语言 |

## 与 openai-whisper 的区别

| 特性 | openai-whisper | faster-whisper |
|------|----------------|----------------|
| 后端 | PyTorch | CTranslate2 |
| 速度 | 1x | 4x |
| 内存 | 高 | 低 |
| GPU | 支持 | 支持 |
| 量化 | 不支持 | 支持（int8/float16） |

> AI生成
