# FileTools

A desktop file-processing toolkit that runs locally. It covers common formats across PDF, images, Office documents, audio/video, and OCR. All processing happens on your machine; no files are uploaded to any server.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-lightgrey.svg)]()

[中文说明](README.md) | English

## Overview

- Files are processed locally and never sent over the network
- No ads or bundled third-party software in the installer
- Two modes: graphical interface and command line
- Detects required external tools at runtime and shows install guidance

## Features (89 commands)

The 88 file-processing tools are grouped into 10 sections; one additional command (`check_external_tools`) checks the environment.

### PDF (11)
Merge, split, compress, rotate, delete pages, images to PDF, PDF to images, add watermark, encrypt, extract text, merge pages

### Images (16)
Compress, convert format, resize, scale by percentage, crop, rotate, grayscale, flip, brightness/contrast, add border, blur, sharpen, concat, image watermark, text watermark, image info

### Files & Folders (17)
Batch rename, MD5/SHA256 hash, find duplicates, organize by type, list files, search files, compress, extract, archive test, folder compare, folder sync, content search, folder size, batch ZIP, ZIP extract, list archive entries, read text file

### Compress & Extract (the 5 compression commands from Files & Folders)
7z/ZIP/TAR/GZip compress, extract all formats, batch ZIP, archive entry listing, integrity test

### Office & Word Layout (7)
Word/Excel/PPT to PDF, PDF to text, PDF to Excel, image to Excel (OCR), Word formatting

### Text & Documents (9)
CSV parsing, batch replace, remove duplicates, encoding conversion, word count, Markdown to HTML, HTML to Markdown, ebook conversion, document merge

### Video (9)
Compress, convert format, video to GIF, trim, extract audio, merge, burn subtitles, add mask, video info

### Audio & Speech (7)
Convert format, compress, trim, merge, change speed, audio info, speech to text (SRT)

### OCR (5)
Image to text, image to Word, batch OCR, PDF OCR, image to searchable PDF

### Webpage (7)
Text to webpage (4 themes), webpage to PDF, HTML to image, HTML to video (Playwright), slides to video, HTML minify, HTML beautify

### Pipeline examples
- `examples/book-to-webpage/` — scanned PDF → OCR → webpage
- `examples/music-video/` — video clips + music + subtitles → music video

## Third-party notices

FileTools bundles the following third-party tools, each with its original license text:

| Tool | License | Purpose |
|------|---------|---------|
| FFmpeg | GPL v2+ | Video/audio processing |
| Poppler | GPL v2+ | PDF to images / text extraction |
| 7-Zip | LGPL v2.1 | Compress/extract |
| LibreOffice | MPL v2 / LGPL v2.1 | Office document conversion |
| Pandoc | BSD 3-clause | Ebook conversion |
| Python | PSF License | Runtime for OCR / speech |
| Playwright | Apache 2.0 | HTML to video, slides to video |
| System browser (Chrome/Edge) | Webpage to PDF, screenshot |
| RapidOCR | Apache 2.0 | Image text recognition |
| faster-whisper | MIT | Speech to text |

See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for the full notice.

## Installation

### Download

Download the latest build from [Releases](https://github.com/starrycyq/filetools/releases).

### Build from source

```bash
git clone https://github.com/starrycyq/filetools.git
cd filetools

cd web && npm install && cd ..

# Development
npm run dev

# Build installer
npm run tauri build
```

### Build bundled tools (optional)

```bash
# Download bundled tools (FFmpeg, 7-Zip, LibreOffice, Poppler, Pandoc, Playwright, RapidOCR, Whisper, ...)
cd tools-bundle
pwsh download-tools.ps1
```

### Code signing

An unsigned exe may be quarantined by Windows Defender, which can cause the app to fail to start (white screen) after a few days. Sign the installer before release; see [BUILDING.md](BUILDING.md).

## External tool dependencies

Some features depend on external tools. The installer bundles them; when building from source you can also install them yourself:

| Tool | Purpose |
|------|---------|
| LibreOffice | Office document conversion |
| FFmpeg | Video/audio processing |
| Pandoc | Ebook conversion |
| Poppler | PDF to images, text extraction |
| 7-Zip | Compress/extract |
| RapidOCR (ONNX) | Image text recognition |
| faster-whisper | Speech recognition |
| Playwright (Chromium) | HTML to video, slides to video |
| System browser (Chrome/Edge) | Webpage to PDF, screenshot |

The app checks tool availability and shows guidance when something is missing. See the in-app Help for details.

## Tech stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + Phosphor Icons + Framer Motion + react-router-dom + i18next
- **Backend**: Rust + Tauri 2.x
- **PDF**: lopdf, poppler
- **Images**: image-rs, ab_glyph
- **OCR**: RapidOCR (ONNX Runtime)
- **Speech**: faster-whisper (CTranslate2)
- **HTML to video**: Playwright + FFmpeg
- **Subtitles & masks**: FFmpeg (drawbox + drawtext)
- **Office conversion**: LibreOffice (headless)
- **Compression**: zip-rs, 7-Zip
- **Markdown**: pulldown-cmark
- **CSV**: csv
- **Encoding**: encoding_rs

## Project structure

```
filetools/
├── src-tauri/                   # Rust backend
│   ├── src/
│   │   ├── main.rs              # Entry (CLI/GUI dispatch)
│   │   ├── lib.rs               # Tauri app build (89 commands)
│   │   ├── cli.rs               # CLI parsing and dispatch
│   │   ├── pdf.rs               # PDF tools (11)
│   │   ├── image.rs             # Image tools (16)
│   │   ├── file.rs              # File tools (17)
│   │   ├── video.rs             # Video tools (9)
│   │   ├── audio.rs             # Audio tools (6)
│   │   ├── ocr.rs               # OCR tools (5)
│   │   ├── office.rs            # Office tools (7)
│   │   ├── doc.rs               # Document tools (4)
│   │   ├── text.rs              # Text tools (5)
│   │   ├── webpage.rs           # Webpage tools (7)
│   │   ├── whisper.rs           # Speech recognition (1)
│   │   └── tools.rs             # External tool detection/execution (1)
│   ├── tests/
│   │   └── integration_tests.rs # Integration tests (103)
│   └── Cargo.toml
├── web/                         # React frontend
│   ├── src/
│   │   ├── App.tsx              # Main app (routing)
│   │   ├── pages/               # Tool pages + help
│   │   ├── components/          # Shared components
│   │   ├── i18n/                # i18n (zh.json / en.json)
│   │   └── styles/
│   └── package.json
├── tools-bundle/                # Bundled tools
│   ├── packed/                  # Pre-packaged tool binaries
│   └── download-tools.ps1       # Download script
├── test-files/                  # Test data
├── examples/                    # Pipeline examples
├── BUILDING.md                  # Build & signing guide
├── CHANGELOG.md                 # Changelog
├── CONTRIBUTING.md              # Contributing guide
├── LICENSE                      # MIT license
└── README.en.md                 # This file (Chinese: README.md)
```

## CLI mode

Passing arguments to the exe starts CLI mode (no `--cli` flag needed). Running without arguments opens the GUI.

### Basics

```bash
# Three-level help: modules → tools in a module → tool details
filetools.exe --help
filetools.exe --help pdf
filetools.exe --help pdf merge_pdfs

# Handshake (for agent tool discovery)
filetools.exe --handshake
```

### Command format

```bash
filetools.exe <module> <command> key=value ...
# or slash shorthand
filetools.exe <module>/<command> key=value ...
```

### Output protocol

One line per result, prefixed by a tag:

| Tag | Meaning |
|-----|---------|
| `[ok]` | Success, followed by result or JSON |
| `[err]` | Failure, followed by error message |
| `[progress]` | Progress update |

### Parameter rules

- **Paths with spaces**: quote the whole argument → `input="C:\my file.pdf"`
- **Multiple files**: comma-separated or repeated key → `files=a.pdf,b.pdf` or `files=a.pdf files=b.pdf`
- **Optional parameters**: defaults apply when omitted; see `--help <module> <command>`

### CLI-only commands

These 4 commands are currently available only through the CLI; the GUI does not expose them yet: `file read_file`, `file extract_zip`, `webpage html_minify`, `webpage html_beautify`.

### Examples

```bash
# Merge PDFs
filetools.exe pdf merge_pdfs files=a.pdf,b.pdf output=merged.pdf

# Extract PDF text (image-only PDFs report that text cannot be extracted)
filetools.exe pdf extract_pdf_text input=doc.pdf output=doc.txt

# Compress images
filetools.exe image compress_images files=photo.jpg output_dir=./out quality=80

# Word/Excel/PPT to PDF (uses bundled LibreOffice)
filetools.exe office word_to_pdf input=doc.docx output=doc.pdf

# OCR: image to text / whole-PDF OCR
filetools.exe ocr image_to_text input=scan.png output=result.txt lang=ch
filetools.exe ocr pdf_ocr input=book.pdf output=book.txt lang=ch dpi=150

# Speech to subtitles (uses bundled Whisper base model)
filetools.exe whisper transcribe input=audio.wav output=sub.srt model_size=base language=zh

# Extract audio from video (stream copy, no re-encode)
filetools.exe video extract_audio input=video.mp4 output=audio.aac

# Compress / extract (uses bundled 7-Zip)
filetools.exe file compress_file input=folder output=arc.7z format=7z
filetools.exe file extract_archive input=arc.7z output_dir=./out

# Encoding conversion (GBK → UTF-8)
filetools.exe text convert_encoding input=gbk.txt output=utf8.txt from=gbk to=utf-8

# Tool status check
filetools.exe tools check_external_tools
```

## Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) before filing issues or pull requests.

## License

MIT License, see [LICENSE](LICENSE).

## Acknowledgements

- [Tauri](https://tauri.app/) — desktop app framework
- [React](https://reactjs.org/) — frontend framework
- [Tailwind CSS](https://tailwindcss.com/) — CSS framework
- [Phosphor Icons](https://phosphoricons.com/) — icon set
- [lopdf](https://github.com/J-F-Liu/lopdf) — PDF processing
- [image-rs](https://github.com/image-rs/image) — image processing
- [pulldown-cmark](https://github.com/raphlinus/pulldown-cmark) — Markdown parsing

> AI生成
