# RapidOCR 引擎

> FileTools 高级 OCR 引擎，基于 PaddleOCR ONNX 版本

## 目录结构

```
rapidocr/
├── scripts/
│   └── ocr_engine.py      # OCR 引擎入口脚本
├── models/                # ONNX 模型文件（需下载）
│   ├── ch_PP-OCRv4_det_infer.onnx    # 文本检测模型
│   ├── ch_ppocr_mobile_v2.0_cls_infer.onnx  # 方向分类模型
│   ├── ch_PP-OCRv4_rec_infer.onnx    # 文本识别模型
│   └── ppocr_keys_v1.txt             # 中文字典
└── README.md
```

## 安装

### 方式 1：使用 download-tools.ps1（推荐）

```powershell
cd tools-bundle
.\download-tools.ps1
```

脚本会自动下载模型文件并安装 Python 依赖到 bundled Python。

### 方式 2：手动安装

1. **安装 Python 依赖**：

```bash
pip install rapidocr_onnxruntime onnxruntime Pillow numpy PyMuPDF
```

2. **下载模型文件**：

从 [RapidOCR Releases](https://github.com/RapidAI/RapidOCR/releases) 下载以下文件到 `models/` 目录：
- `ch_PP-OCRv4_det_infer.onnx`
- `ch_ppocr_mobile_v2.0_cls_infer.onnx`
- `ch_PP-OCRv4_rec_infer.onnx`
- `ppocr_keys_v1.txt`

## GPU 加速

### 自动检测

脚本会自动检测系统是否安装了 NVIDIA CUDA，存在则启用 GPU 加速，否则使用 CPU。

### 启用 GPU 加速

1. 安装 [NVIDIA 驱动](https://www.nvidia.com/download/index.aspx)
2. 安装 [CUDA Toolkit](https://developer.nvidia.com/cuda-downloads)
3. 安装 onnxruntime-gpu：

```bash
pip install onnxruntime-gpu
```

### 性能对比

| 模式 | 速度（A4 页面） | 适用场景 |
|------|----------------|----------|
| CPU  | 2-5 秒/页      | 偶尔使用 |
| GPU  | 0.3-0.8 秒/页  | 批量处理 |

## 用法

### 命令行

```bash
# 图片 OCR
python ocr_engine.py image input.jpg output.txt ch

# PDF OCR（支持断点续传）
python ocr_engine.py pdf input.pdf output.txt ch 200

# 图片转可搜索 PDF
python ocr_engine.py searchable_pdf input.jpg output.pdf ch
```

### 通过 FileTools 调用

- `ocr/image_to_text` — 单图 OCR
- `ocr/image_to_word` — 图片 OCR 转 Word
- `ocr/batch_ocr` — 批量 OCR
- `ocr/pdf_ocr` — PDF OCR
- `ocr/image_to_searchable_pdf` — 图片转可搜索 PDF

## 支持的语言

| 代码 | 语言 |
|------|------|
| ch   | 中文 |
| en   | 英文 |
| ch_en| 中英混合 |

## 与 Tesseract 的区别

| 特性 | Tesseract | RapidOCR |
|------|-----------|----------|
| 准确率 | 一般 | 高（基于 PaddleOCR） |
| 速度   | 慢 | 快（ONNX Runtime） |
| GPU    | 不支持 | 支持 |
| 模型大小 | 50MB+ | ~15MB |
| 中文识别 | 差 | 优秀 |
| 复杂版面 | 差 | 好 |
