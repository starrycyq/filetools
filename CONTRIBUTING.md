# 贡献指南

感谢你对 FileTools 的关注！本文档将帮助你开始贡献。

## 开发环境

### 前置要求
- [Rust](https://rustup.rs/) 1.77.2+
- [Node.js](https://nodejs.org/) 18+
- [Tauri CLI](https://tauri.app/) 2.x

### 克隆并启动

```bash
# 克隆仓库
git clone https://github.com/your-username/filetools.git
cd filetools

# 安装前端依赖
cd web && npm install && cd ..

# 启动开发模式
npm run dev
```

### 构建外部工具

```bash
# 下载捆绑的外部工具（FFmpeg、7-Zip、LibreOffice、Python、Poppler、Calibre、Playwright、RapidOCR、Whisper 等）
cd tools-bundle
pwsh download-tools.ps1
```

## 项目结构

```
filetools/
├── src-tauri/           # Rust 后端
│   ├── src/
│   │   ├── main.rs      # 入口点（CLI/GUI 分发）
│   │   ├── lib.rs       # Tauri 应用构建（89 个命令注册）
│   │   ├── cli.rs       # CLI 命令解析和分发（89 个 CLI 命令）
│   │   ├── pdf.rs       # PDF 工具（11 个）
│   │   ├── image.rs     # 图像工具（19 个）
│   │   ├── file.rs      # 文件工具（19 个）
│   │   ├── video.rs     # 视频工具（9 个，含字幕烧录与蒙版）
│   │   ├── audio.rs     # 音频工具（7 个）
│   │   ├── ocr.rs       # OCR 工具（6 个，RapidOCR）
│   │   ├── office.rs    # Office 工具（7 个）
│   │   ├── doc.rs       # 文档工具（4 个）
│   │   ├── text.rs      # 文本工具（6 个）
│   │   ├── webpage.rs   # 网页工具（7 个，含 Playwright HTML→视频）
│   │   ├── whisper.rs   # 语音识别（3 个，faster-whisper）
│   │   └── tools.rs     # 外部工具检测和执行（2 个命令）
│   └── tests/
│       └── integration_tests.rs  # 集成测试（116 项）
├── web/                 # React 前端
│   ├── src/
│   │   ├── App.tsx      # 根组件
│   │   ├── pages/       # 工具页面组件
│   │   ├── components/  # 共享组件
│   │   ├── i18n/        # 国际化资源
│   │   └── styles/      # 样式文件
│   └── package.json
├── tools-bundle/        # 外部工具捆绑
│   ├── packed/          # 预打包的工具二进制
│   └── download-tools.ps1
└── test-files/          # 测试数据
```

## 添加新工具

### 后端（Rust）

1. 在相应的模块文件中添加函数：
```rust
#[tauri::command]
pub fn my_new_tool(input: String) -> Result<String, String> {
    // 实现逻辑
    Ok("成功".to_string())
}
```

2. 在 `lib.rs` 的 `invoke_handler` 中注册：
```rust
.invoke_handler(tauri::generate_handler![
    // ... 现有命令
    module::my_new_tool,
])
```

3. 在 `cli.rs` 中添加 CLI 分发：
```rust
"my_new_tool" => exec(app_lib::module::my_new_tool(/* params */)),
```

4. 在 `cli.rs` 的 `help_*` 函数中添加帮助文本。

5. 添加集成测试到 `tests/integration_tests.rs`。

### 前端（React）

1. 在相应的页面组件中添加工具 UI。
2. 使用 `invoke` 调用后端命令。

## 测试

```bash
# 运行所有 Rust 集成测试
cd src-tauri && cargo test

# 运行特定测试
cargo test -- --test-threads=1 watermark

# TypeScript 类型检查
cd web && npx tsc --noEmit

# 前端构建
cd web && npm run build
```

> 注意：部分测试依赖外部工具（FFmpeg、LibreOffice、Chrome 等），缺失时部分测试会跳过（`return`）而非失败；其余测试在外部工具缺失时会直接断言失败。运行测试前请先执行 `download-tools.ps1` 下载捆绑工具。

## 代码规范

### Rust
- 使用 `clippy` 检查代码质量
- 函数参数优先使用 `&Path` 而非 `&PathBuf`
- 错误信息使用中文
- 避免 `unwrap()`，使用 `map_err` 提供上下文

### TypeScript/React
- 使用 TypeScript 严格模式
- 组件使用函数式组件和 Hooks
- 样式使用 Tailwind CSS
- 避免 `any` 类型，使用具体类型或 `unknown`
- UI 文本通过 i18n（`useTranslation`）接入，不硬编码

## 提交规范

使用 [Conventional Commits](https://www.conventionalcommits.org/) 格式：

- `feat: 添加新功能`
- `fix: 修复 bug`
- `docs: 文档更新`
- `style: 代码格式调整`
- `refactor: 代码重构`
- `test: 添加/更新测试`
- `chore: 构建/工具变更`

## 报告问题

使用 GitHub Issues 报告问题，请包含：
- 操作系统和版本
- 复现步骤
- 期望行为和实际行为
- 错误日志（如有）

## 许可证

贡献的代码将采用与项目相同的 MIT 许可证。

> AI生成
