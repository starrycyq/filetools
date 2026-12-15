# 变更日志

本项目版本变更记录，格式遵循 [Keep a Changelog](https://keepachangelog.com/)。

## [Unreleased]

### 新增
- 英文界面（中/英切换）与英文 README
- 帮助文档补充全部工具的使用教程
- CLI 支持 `--handshake` 握手与三层 `--help`（模块/工具/详情）

### 变更
- 工具分类按使用场景重组为 10 个分组
- 界面与文档文案去除营销性措辞

### 修复
- 修复图片型 PDF 提取文字无有效提示
- 修复 `video extract_audio` 输出 `.aac` 时报错
- 修复 CLI 模式下 OCR/语音识别找不到脚本
- 修复 CLI 调用时弹出控制台窗口
- 修复 `list_archive` 在 Windows 下根目录过滤失效
- `tauri.conf.json` 资源补齐 whisper/libreoffice/playwright

## [0.7.0] - 2026-12-15

### 修复
- LibreOffice 便携版打包缺 share/presets 目录，改为复制完整目录
- OCR 引擎脚本：PDF 临时文件被 Windows 锁定、关闭文档后访问页数报错、RapidOCR 初始化
- Whisper 模型文件名从 vocabulary.json 修正为 vocabulary.txt

## [0.6.0] - 2026-12-15

### 修复
- 改用 `npx tauri build --no-bundle` 构建，修复前端资源未嵌入导致的启动白屏

## [0.5.0] - 2026-12-14

### 修复
- 回退默认窗口创建方式，通过环境变量设置 `--no-proxy-server`

## [0.4.0] - 2026-12-14

### 修复
- 用 `WebviewWindowBuilder::new` 替代 `from_config`，修复代理环境下窗口加载失败

## [0.3.0] - 2026-12-14

### 变更
- 移除 draft Release，版本号升级到 0.2.0

## [0.2.0] - 2026-12-14

### 修复
- 代理设置导致启动白屏（改用 `additional_browser_args`）
- 补齐 OCR/语音识别 Python 脚本，内置 Whisper base 模型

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