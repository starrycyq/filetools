# FileTools 文档工具箱

[English](README.en.md) | 简体中文

一个本地运行的桌面文件处理工具集，覆盖 PDF、图片、Office、音视频、OCR 等常见格式。所有处理在本机完成，不向服务器上传文件。

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-lightgrey.svg)]()

## 说明

- 文件只在本机处理，不经过网络
- 安装包不含广告或捆绑软件
- 提供图形界面和命令行两种使用方式
- 运行时自动检测所需外部工具，并给出安装指引

## 功能列表（89 个命令）

88 个文件处理工具按场景分为 10 组，另有 1 个环境自检命令（`check_external_tools`）。

### PDF 工具箱（11 个）
合并、拆分、压缩、旋转、删除页面、图片转 PDF、PDF 转图片、添加水印、加密、提取文字、页面合并

### 图片工具箱（16 个）
压缩、格式转换、调整尺寸、按比例缩放、裁剪、旋转、灰度、翻转、亮度/对比度调整、添加边框、模糊、锐化、拼接、图片水印、文字水印、获取图片信息

### 文件与文件夹管理（17 个）
批量重命名、MD5/SHA256 哈希校验、重复文件查找、文件分类、文件列表、文件搜索、压缩、解压、压缩包校验、文件夹对比、文件夹同步、按内容搜索、计算文件夹大小、批量 ZIP 打包、ZIP 解压、列出压缩包条目、读取文本文件

### 压缩与解压（文件与文件夹管理中的 5 个命令）
7z/ZIP/TAR/GZip 压缩、全格式解压、批量 ZIP 打包、压缩包条目列表、完整性校验

### Office 与 Word 排版（7 个）
Word/Excel/PPT 转 PDF、PDF 转文本、PDF 转 Excel、图片转 Excel（OCR）、Word 格式化排版

### 文本与文档工具（9 个）
CSV 解析、批量替换、文本去重、编码转换、字数统计、Markdown 转 HTML、HTML 转 Markdown、电子书格式转换、文档合并

### 视频工具箱（9 个）
视频压缩、格式转换、视频转 GIF、截取片段、提取音频、视频合并、字幕烧录、添加蒙版、视频信息

### 音频与语音工具（7 个）
格式转换、压缩、裁剪、拼接、变速、音频信息、语音转文字（SRT 字幕）

### OCR 工具箱（5 个）
图片转文字、图片转 Word、批量 OCR、PDF 文字识别、图片转可搜索 PDF

### 网页工具箱（7 个）
文本转网页（4 种主题）、网页转 PDF、HTML 转图片、HTML 转视频（Playwright 录制）、多页幻灯片转视频、HTML 压缩、HTML 美化

### 流水线示例
- `examples/book-to-webpage/` — 扫描 PDF → OCR → 网页
- `examples/music-video/` — 视频素材 + 音乐 + 字幕 → 音乐视频

## 第三方声明

FileTools 捆绑以下第三方工具，各工具随附其原始许可证文本：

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

前往 [Releases](https://github.com/starrycyq/filetools/releases) 下载最新版本。

### 从源码构建

```bash
git clone https://github.com/starrycyq/filetools.git
cd filetools

cd web && npm install && cd ..

# 开发模式
npm run dev

# 构建安装包
npm run tauri build
```

### 构建外部工具（可选）

```bash
# 下载捆绑的外部工具（FFmpeg、7-Zip、LibreOffice、Poppler、Pandoc、Playwright、RapidOCR、Whisper 等）
cd tools-bundle
pwsh download-tools.ps1
```

### 代码签名

未签名的 exe 可能被 Windows Defender 误判隔离，导致应用数日后无法启动或白屏。发布前应对安装包签名，详见 [BUILDING.md](BUILDING.md)。

## 外部工具依赖

部分功能依赖外部工具。安装包已内置以下工具；从源码构建或手动部署时也可自行安装：

| 工具 | 用途 |
|------|------|
| LibreOffice | Office 文档转换 |
| FFmpeg | 视频/音频处理 |
| Pandoc | 电子书转换 |
| Poppler | PDF 转图片、提取文字 |
| 7-Zip | 压缩解压 |
| RapidOCR (ONNX) | 图片文字识别 |
| faster-whisper | 语音识别 |
| Playwright (Chromium) | HTML 转视频、幻灯片转视频 |
| 系统浏览器（Chrome/Edge） | 网页转 PDF、网页截图 |

应用会检测工具是否可用，缺失时给出指引，详见应用内「帮助文档」。

## 技术栈

- **前端**：React 18 + TypeScript + Vite + Tailwind CSS + Phosphor Icons + Framer Motion + react-router-dom + i18next
- **后端**：Rust + Tauri 2.x
- **PDF**：lopdf、poppler
- **图片**：image-rs、ab_glyph
- **OCR**：RapidOCR（ONNX Runtime）
- **语音识别**：faster-whisper（CTranslate2）
- **HTML 转视频**：Playwright + FFmpeg
- **字幕与蒙版**：FFmpeg（drawbox + drawtext）
- **Office 转换**：LibreOffice（headless）
- **压缩**：zip-rs、7-Zip
- **Markdown**：pulldown-cmark
- **CSV**：csv
- **编码**：encoding_rs

## 项目结构

```
filetools/
├── src-tauri/                   # Rust 后端
│   ├── src/
│   │   ├── main.rs              # 入口（CLI/GUI 分发）
│   │   ├── lib.rs               # Tauri 应用构建（89 个命令注册）
│   │   ├── cli.rs               # CLI 命令解析与分发
│   │   ├── pdf.rs               # PDF 工具（11）
│   │   ├── image.rs             # 图片工具（16）
│   │   ├── file.rs              # 文件工具（17）
│   │   ├── video.rs             # 视频工具（9）
│   │   ├── audio.rs             # 音频工具（6）
│   │   ├── ocr.rs               # OCR 工具（5）
│   │   ├── office.rs            # Office 工具（7）
│   │   ├── doc.rs               # 文档工具（4）
│   │   ├── text.rs              # 文本工具（5）
│   │   ├── webpage.rs           # 网页工具（7）
│   │   ├── whisper.rs           # 语音识别（1）
│   │   └── tools.rs             # 外部工具检测与执行（1）
│   ├── tests/
│   │   └── integration_tests.rs # 集成测试（103 项）
│   └── Cargo.toml
├── web/                         # React 前端
│   ├── src/
│   │   ├── App.tsx              # 主应用（路由）
│   │   ├── pages/               # 工具页面 + 帮助文档
│   │   ├── components/          # 共享组件
│   │   ├── i18n/                # 国际化（zh.json / en.json）
│   │   └── styles/              # 样式
│   └── package.json
├── tools-bundle/                # 外部工具捆绑
│   ├── packed/                  # 预打包的工具二进制
│   └── download-tools.ps1       # 工具下载脚本
├── test-files/                  # 测试数据
├── examples/                    # 流水线示例
├── BUILDING.md                  # 构建与签名指南
├── CHANGELOG.md                 # 变更日志
├── CONTRIBUTING.md              # 贡献指南
├── LICENSE                      # MIT 许可证
└── README.md                    # 本文件（English: README.en.md）
```

## CLI 模式

带参数启动 exe 即进入 CLI 模式（无需 `--cli` 开关），无参数启动则是图形界面。

### 基本用法

```bash
# 三层帮助：模块列表 → 模块内工具 → 工具详情
filetools.exe --help
filetools.exe --help pdf
filetools.exe --help pdf merge_pdfs

# 握手（供 Agent 发现工具）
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

### 仅 CLI 提供的命令

以下 4 个命令目前只有命令行入口，图形界面暂未接入：`file read_file`、`file extract_zip`、`webpage html_minify`、`webpage html_beautify`。

### 常用示例

```bash
# PDF 合并
filetools.exe pdf merge_pdfs files=a.pdf,b.pdf output=merged.pdf

# PDF 提取文字（图片型 PDF 会提示无法提取）
filetools.exe pdf extract_pdf_text input=doc.pdf output=doc.txt

# 图片压缩
filetools.exe image compress_images files=photo.jpg output_dir=./out quality=80

# Word/Excel/PPT 转 PDF（使用内置 LibreOffice）
filetools.exe office word_to_pdf input=doc.docx output=doc.pdf

# OCR：图片转文字 / PDF 整本识别
filetools.exe ocr image_to_text input=scan.png output=result.txt lang=ch
filetools.exe ocr pdf_ocr input=book.pdf output=book.txt lang=ch dpi=150

# 语音转字幕（使用内置 Whisper base 模型）
filetools.exe whisper transcribe input=audio.wav output=sub.srt model_size=base language=zh

# 视频提取音频（流复制，不重新编码）
filetools.exe video extract_audio input=video.mp4 output=audio.aac

# 压缩解压（使用内置 7-Zip）
filetools.exe file compress_file input=folder output=arc.7z format=7z
filetools.exe file extract_archive input=arc.7z output_dir=./out

# 编码转换（GBK → UTF-8）
filetools.exe text convert_encoding input=gbk.txt output=utf8.txt from=gbk to=utf-8

# 工具状态自检
filetools.exe tools check_external_tools
```

## 贡献

提交 Issue 和 Pull Request 前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

MIT License，详见 [LICENSE](LICENSE)。

## 致谢

- [Tauri](https://tauri.app/) — 桌面应用框架
- [React](https://reactjs.org/) — 前端框架
- [Tailwind CSS](https://tailwindcss.com/) — CSS 框架
- [Phosphor Icons](https://phosphoricons.com/) — 图标库
- [lopdf](https://github.com/J-F-Liu/lopdf) — PDF 处理
- [image-rs](https://github.com/image-rs/image) — 图片处理
- [pulldown-cmark](https://github.com/raphlinus/pulldown-cmark) — Markdown 解析

> AI生成
