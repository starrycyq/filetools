# 变更日志

本项目版本变更记录。格式遵循 [Keep a Changelog](https://keepachangelog.com/)。

## [Unreleased]

### 修复
- 用 Pandoc 替代 Calibre（Calibre frozen Python 不支持 relocation，Pandoc 30MB 便携版，BSD 许可证更宽松）
- 统一工具数量为 89 个（GUI 与 CLI 一致），修正文档中 97/98/100 的不一致
- `file/read_file` 注册为 Tauri 命令，GUI 与 CLI 功能对齐
- 收窄 asset 协议范围，移除 `$HOME/**`，保留 DOCUMENT/DOWNLOAD/DESKTOP/APPDATA
- 移除未实现的暗色模式配置（`darkMode`）
- 移除 Rust 端 `i18n.rs` 死代码
- `tools::check_external_tools` 增加 `pdftotext` 检测
- ErrorBoundary 增加 `componentDidCatch` 错误上报，并在路由页面级包裹
- 前端 i18n 全面接入，UI 文本通过 `useTranslation` 获取
- 修复 `any` 类型滥用，替换为具体类型
- 测试：移除占位测试 `test_tool_count_97`，改为真实工具数校验
- 测试：移除对 MV/ 素材目录的依赖，改用 test-files 内置数据
- 测试：外部工具缺失时跳过而非 `assert` 失败
- 修复 `list_archive` 根目录过滤在 Windows 下失效（`split('/')` 改为 `Path::file_name()`）
- 移除前端 ICO 转换选项（image crate 不支持 ICO 写入）
- `tauri.conf.json` resources 补齐 whisper/libreoffice/calibre/playwright，NSIS 包不再缺工具
- `download-tools.ps1` 补全 7-Zip/LibreOffice/Calibre/Playwright 下载逻辑
- 移除 `pdf.rs` 未使用的 `_padding` 变量
- `ConvertTools.tsx` 移除 `convert_ebook` 无效 `format` 参数
- `ErrorBoundary` 返回首页改用 `history.pushState` 避免整页刷新
- `installer.iss` 硬编码路径改为相对路径
- CLI `merge_videos`/`merge_audio` 参数名统一为 `inputPaths`（与 GUI 一致）
- `tools.rs` `find_tool` 移除未使用的 `_key` 参数
- `pdf.rs` `encrypt_pdf` 返回消息补充加密强度说明
- 删除 qian（钱学森文集）实验素材相关代码：webpage.rs 移除 5 处钱学森专用正则、integration_tests.rs 移除 qian 测试段、test-files/_output/ 删除 13 个 qian 产物文件
- 删除 MV/实验素材引用：.gitignore 移除 qian/ 和 MV/ 条目、examples 中 qian 路径替换为 test-files 路径
- `office::pdf_to_word` 改名为 `pdf_to_txt`，实现简化为直接提取文本（不再经过 LibreOffice 转 docx）
- 删除 `audio::extract_vocals`（center channel removal 近似效果差，非真正人声分离）
- 删除 `image::remove_watermark`（仅将近白像素设纯白，非真正水印去除）
- `format_word_document` 脚本已打包：`src-tauri/scripts/` 加入 tauri.conf.json resources，python-docx 加入 pip 依赖
- 删除 `ocr::get_ocr_languages`、`whisper::get_whisper_models`、`tools::get_tool_download_url`（纯元数据函数，前端硬编码）
- 合并 `batch_resize_by_percentage`/`resize_image_max` → `resize_images`（加 mode 参数）
- 合并 `get_file_stats` → `calculate_folder_size`（加类型统计）
- 删除 `file::list_archive_contents`（已被 `list_archive` 取代）
- 删除 `text::merge_text_files`（已被 `merge_documents` 取代）
- 合并 `whisper::transcribe_video` → `transcribe`（自动检测视频格式，先提取音频）
- 分类重组：15 张卡片 → 10 张（按用户任务而非技术实现分类）
  - 删除 convert（万能入口，零独有命令）
  - file 拆出压缩功能 → archive；archive 吸收批量 ZIP
  - word-format 并入 office；doc 并入 text；whisper 并入 audio
  - tools-check 从卡片网格降级为页脚入口
  - 旧路由 /convert /word-format /doc /whisper 重定向到新分类
- 修复相对路径解析：LibreOffice/Playwright 子进程自动转绝对路径
- 修复 identify CLI 命令缺失（添加 bare `identify` 入口）
- 修复 check_external_tools rapidocr 检测（改为只检查脚本存在，不依赖模型目录）
- 修复 webpage_to_pdf/html_to_image 误导性成功（相对路径下验证文件实际生成）
- 新增有音频流的测试视频 sample-video-audio.mp4

### 构建
- NSIS 安装模式改为 `currentUser`，减少 UAC 提示
- WebView2 安装方式明确为 `downloadBootstrapper`
- 新增 `BUILDING.md` 构建与代码签名指南

## [0.1.0] - 2026-07-26

### 新增
- 100 个文件处理工具（PDF/图片/文件/Office/文本/视频/音频/OCR/文档/网页/语音识别）
- GUI 图形界面 + CLI 命令行双模式
- 外部工具自动检测与安装引导
- 9 个外部工具预打包（FFmpeg、LibreOffice、Python、Poppler、RapidOCR、Whisper、7z、Calibre、Playwright）
- 流水线示例：扫描 PDF→OCR→网页、音乐视频制作

> AI生成
