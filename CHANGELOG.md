# 变更日志

本项目版本变更记录，格式遵循 [Keep a Changelog](https://keepachangelog.com/)。

## [0.2.1] - 2026-12-15

### 新增
- 全部 12 个工具页面与帮助文档完成中英双语（此前仅首页与 PDF/图片/压缩三个页面）

### 修复
- Cargo.lock 包版本号同步到 0.2.0

## [0.2.0] - 2026-12-15

### 新增
- 英文界面（中/英切换）与英文 README
- 帮助文档补充全部工具的使用教程（84 条）
- CLI 支持 `--handshake` 握手与三层 `--help`（模块/工具/详情）

### 变更
- 工具分类按使用场景重组为 10 个分组
- 界面与文档文案去除营销性措辞
- 工具检测项 calibre 改为 pandoc，与后端返回字段对齐
- cli.rs 分节注释计数与实际命令对齐

### 修复
- 修复图片型 PDF 提取文字无有效提示
- 修复 `video extract_audio` 输出 `.aac` 时报错
- 修复 CLI 模式下 OCR/语音识别找不到脚本
- 修复 CLI 调用时弹出控制台窗口
- 修复 `list_archive` 在 Windows 下根目录过滤失效
- `tauri.conf.json` 资源补齐 whisper/libreoffice/playwright

## [0.1.0] - 2026-12-14

### 新增
- 89 个文件处理命令，10 个分类
- GUI + CLI 双模式
- 外部工具检测与安装引导
- 预打包外部工具：FFmpeg、LibreOffice、Python、Poppler、RapidOCR、Whisper、7-Zip、Playwright、Pandoc
- 第三方许可证声明（THIRD-PARTY-NOTICES）
- 流水线示例：扫描 PDF → OCR → 网页、音乐视频制作
- GitHub Actions 自动构建与 Release

> AI生成