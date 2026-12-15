# FileTools 文档工具箱

> 一个功能强大的本地文件处理工具箱，100% 本地处理，隐私安全

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-lightgrey.svg)]()

## 特性

- **100% 本地处理** - 文件不上传服务器，隐私安全
- **无广告无捆绑** - 纯净安装，无任何广告
- **高性能** - 基于 Rust + Tauri，极速处理
- **现代 UI** - React + Tailwind CSS 简洁美观界面
- **智能检测** - 自动检测外部工具并提供安装引导
- **双模式** - GUI 图形界面 + CLI 命令行，支持 AI Agent 调用
- **URL 路由** - 支持浏览器前进后退、深度链接
- **国际化** - 内置中文，支持多语言扩展

## 功能列表（89 个工具）

### PDF 工具箱（11 个）
PDF 合并、拆分、压缩、旋转、删除页面、图片转 PDF、PDF 转图片、添加水印、PDF 加密、提取文字、页面合并

### 图片工具箱（16 个）
图片压缩、格式转换、调整尺寸、按比例缩放、裁剪、旋转、灰度、翻转、亮度/对比度调整、添加边框、模糊、锐化、图片拼接、添加图片水印、添加文字水印、获取图片信息

### 文件与文件夹管理（11 个）
批量重命名、MD5/SHA256 哈希校验（流式计算）、重复文件查找、文件分类、文件列表、文件搜索、文件夹对比、文件夹同步、内容搜索、计算文件夹大小与统计、读取文件内容

### 压缩与解压（6 个）
7z/ZIP/TAR/GZip 压缩、全格式解压、批量 ZIP 打包、ZIP 解压、结构化压缩包列表、完整性校验

### Office 与 Word 排版（7 个）
Word/Excel/PPT 转 PDF、PDF 转文本、PDF 转 Excel、图片转 Excel（OCR）、Word 一键格式化排版

### 文本与文档工具（9 个）
CSV 处理、批量替换、文本去重、编码转换、字数统计、Markdown 转 HTML、HTML 转 Markdown、电子书格式转换、文档合并

### 视频工具箱（9 个）
视频压缩、格式转换、视频转 GIF、截取片段、提取音频、视频合并、字幕烧录、添加蒙版、视频信息

### 音频与语音工具（7 个）
格式转换、压缩、裁剪、拼接、变速、音频信息、语音转文字（SRT 字幕）

### OCR 工具箱（5 个）
图片转文字、图片转 Word、批量 OCR、PDF 文字提取、图片转可搜索 PDF

### 网页工具箱（7 个）
文本转网页（4 主题）、网页转 PDF、HTML 转图片、HTML 转视频（Playwright 动态录制）、多页幻灯片转视频、HTML 压缩、HTML 美化

### 流水线示例
- `examples/book-to-webpage/` — 扫描 PDF → OCR → 精美网页
- `examples/music-video/` — 视频素材 + 音乐 + 字幕 → 音乐视频（MV）

### 第三方声明

FileTools 捆绑了以下第三方工具，各工具随附其原始许可证文本：

| 工具 | 许可证 | 用途 |
|------|--------|------|
| FFmpeg | GPL v2+ | 视频/音频处理 |
| Poppler | GPL v2+ | PDF 转图片/提取文字 |
| 7-Zip | LGPL v2.1 | 压缩解压 |
| LibreOffice | MPL v2 / LGPL v2.1 | Office 文档转换 |
| Pandoc | BSD 3-clause | 电子书格式转换 |
| Python | PSF License | OCR/语音识别运行时 |
| Playwright | Apache 2.0 | 网页截图/视频 |
| RapidOCR | Apache 2.0 | 图片文字识别 |
| faster-whisper | MIT | 语音转文字 |

完整声明见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

## 安装

### 下载安装包

前往 [Releases](https://github.com/your-username/filetools/releases) 下载最新版本。

### 从源码构建

```bash
# 克隆仓库
git clone https://github.com/your-username/filetools.git
cd filetools

# 安装前端依赖
cd web && npm install && cd ..

# 开发模式
npm run dev

# 构建安装包
npm run tauri build
```

### 构建外部工具（可选）

```bash
# 下载捆绑的外部工具（FFmpeg、7-Zip、LibreOffice、Poppler、Calibre、Playwright、RapidOCR、Whisper 等）
cd tools-bundle
pwsh download-tools.ps1
```

### 代码签名（重要）

未签名的 exe 可能被 Windows Defender 误杀隔离，导致应用过几天后无法启动（白屏）。
发布前请对安装包进行代码签名，详见 [BUILDING.md](BUILDING.md)。

## 外部工具依赖

某些高级功能需要安装外部工具：

| 工具 | 用途 | 下载地址 |
|------|------|---------|
| LibreOffice | Office 文档转换 | [下载](https://www.libreoffice.org/download/) |
| FFmpeg | 视频/音频处理 | [下载](https://ffmpeg.org/download.html) |
| Python + python-docx | Word 格式化 | [下载](https://www.python.org/downloads/) |
| RapidOCR (ONNX) | 图片文字识别（GPU 加速） | [下载](https://github.com/RapidAI/RapidOCR) |
| faster-whisper | 语音识别（CTranslate2） | [下载](https://github.com/SYSTRAN/faster-whisper) |
| Poppler | PDF 转图片、PDF 提取文字 | [下载](https://github.com/oschwartz10612/poppler-windows/releases) |
| Calibre | 电子书转换 | [下载](https://calibre-ebook.com/) |
| 7-Zip | 压缩解压 | [下载](https://7-zip.org/download.html) |

> 应用会自动检测工具是否已安装，并提供下载引导。详见应用内「帮助文档」。

## 技术栈

- **前端**: React 18 + TypeScript + Vite + Tailwind CSS + Phosphor Icons + Framer Motion + react-router-dom + i18next
- **后端**: Rust + Tauri 2.x
- **PDF 处理**: lopdf + htmd (HTML→Markdown)
- **图片处理**: image-rs + ab_glyph
- **OCR**: RapidOCR (ONNX Runtime，GPU 加速)
- **语音识别**: faster-whisper (CTranslate2 后端，无需 PyTorch)
- **HTML→视频**: Playwright (Chromium 动态录制) + FFmpeg
- **字幕与蒙版**: FFmpeg (drawbox + drawtext)
- **Office 转换**: LibreOffice (headless)
- **压缩**: zip-rs
- **Markdown**: pulldown-cmark
- **CSV**: csv-rs
- **编码**: encoding_rs

## 项目结构

```
filetools/
├── src-tauri/                  # Rust 后端
│   ├── src/
│   │   ├── main.rs             # 入口点（CLI/GUI 分发）
│   │   ├── lib.rs              # Tauri 应用构建（88 个命令注册）
│   │   ├── cli.rs              # CLI 命令解析与分发（88 个 CLI 命令）
│   │   ├── pdf.rs              # PDF 工具（11 个）
│   │   ├── image.rs            # 图片工具（19 个）
│   │   ├── file.rs             # 文件工具（19 个）
│   │   ├── video.rs            # 视频工具（9 个，含字幕烧录与蒙版）
│   │   ├── audio.rs            # 音频工具（7 个）
│   │   ├── ocr.rs              # OCR 工具（6 个，RapidOCR）
│   │   ├── office.rs           # Office 工具（7 个）
│   │   ├── doc.rs              # 文档工具（4 个）
│   │   ├── text.rs             # 文本工具（6 个）
│   │   ├── webpage.rs          # 网页工具（7 个，含 Playwright HTML→视频）
│   │   ├── whisper.rs          # 语音识别（3 个，faster-whisper）
│   │   └── tools.rs            # 外部工具检测与执行（2 个命令）
│   ├── tests/
│   │   └── integration_tests.rs # 集成测试（116 项）
│   └── Cargo.toml
├── web/                        # React 前端
│   ├── src/
│   │   ├── App.tsx             # 主应用（react-router 路由）
│   │   ├── pages/              # 15 个工具页面 + 帮助文档
│   │   ├── components/         # 共享组件
│   │   ├── i18n/               # 国际化（zh.json）
│   │   └── styles/             # 样式文件
│   └── package.json
├── tools-bundle/               # 外部工具捆绑
│   ├── packed/                 # 预打包的工具二进制（9 个工具）
│   └── download-tools.ps1      # 工具下载脚本
├── test-files/                 # 测试数据
├── examples/                   # 流水线示例
├── demo/                       # 演示素材
├── BUILDING.md                 # 构建与签名指南
├── CHANGELOG.md                # 变更日志
├── CONTRIBUTING.md             # 贡献指南
├── LICENSE                     # MIT 许可证
└── README.md                   # 本文件
```

## CLI 模式

FileTools 同时支持命令行模式，可与 AI Agent 集成。带参数启动 exe 即进入 CLI 模式（无需 `--cli` 开关），无参数启动则是 GUI 图形界面。

### 基本用法

```bash
# 查看帮助（三层：模块列表 → 模块内工具 → 工具详情）
filetools.exe --help
filetools.exe --help pdf
filetools.exe --help pdf merge_pdfs

# 握手（AI Agent 发现工具）
filetools.exe --handshake
```

### 命令格式

```bash
filetools.exe <模块> <命令> key=value ...
# 或斜杠简写
filetools.exe <模块>/<命令> key=value ...
```

### 输出协议

每行输出一条，以标签开头：

| 标签 | 含义 |
|------|------|
| `[ok]` | 成功，后跟结果或 JSON |
| `[err]` | 失败，后跟错误信息 |
| `[progress]` | 进度更新 |

### 参数规则

- **路径含空格**：整个参数用引号包裹 → `input="C:\my file.pdf"`
- **多文件**：逗号分隔或重复 key → `files=a.pdf,b.pdf` 或 `files=a.pdf files=b.pdf`
- **可选参数**：省略时用默认值，详见 `--help <模块> <命令>`

### 常用示例

```bash
# PDF 合并
filetools.exe pdf merge_pdfs files=a.pdf,b.pdf output=merged.pdf

# PDF 提取文字（图片PDF自动失败提示）
filetools.exe pdf extract_pdf_text input=doc.pdf output=doc.txt

# 图片压缩
filetools.exe image compress_images files=photo.jpg output_dir=./out quality=80

# Word/Excel/PPT 转 PDF（内置 LibreOffice）
filetools.exe office word_to_pdf input=doc.docx output=doc.pdf

# OCR：图片转文字 / PDF 整本识别
filetools.exe ocr image_to_text input=scan.png output=result.txt lang=ch
filetools.exe ocr pdf_ocr input=book.pdf output=book.txt lang=ch dpi=150

# 语音转字幕（内置 Whisper base 模型）
filetools.exe whisper transcribe input=audio.wav output=sub.srt model_size=base language=zh

# 视频提取音频（流复制，无损快）
filetools.exe video extract_audio input=video.mp4 output=audio.aac

# 压缩解压（内置 7-Zip）
filetools.exe file compress_file input=folder output=arc.7z format=7z
filetools.exe file extract_archive input=arc.7z output_dir=./out

# 编码转换（GBK → UTF-8）
filetools.exe text convert_encoding input=gbk.txt output=utf8.txt from=gbk to=utf-8

# 工具状态自检
filetools.exe tools check_external_tools
```

## 贡献

欢迎提交 Issue 和 Pull Request！详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

MIT License - 详见 [LICENSE](LICENSE)

## 致谢

- [Tauri](https://tauri.app/) - 桌面应用框架
- [React](https://reactjs.org/) - 前端框架
- [Tailwind CSS](https://tailwindcss.com/) - CSS 框架
- [Phosphor Icons](https://phosphoricons.com/) - 图标库
- [lopdf](https://github.com/J-F-Liu/lopdf) - PDF 处理库
- [image-rs](https://github.com/image-rs/image) - 图片处理库
- [htmd](https://github.com/letmutex/htmd) - HTML→Markdown 转换库
- [pulldown-cmark](https://github.com/raphlinus/pulldown-cmark) - Markdown 解析库

> AI生成
