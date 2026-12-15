# FileTools Web 前端

FileTools 桌面应用的 React 前端，由 Tauri 打包。

## 快速开始

```bash
cd web
npm install
npm run dev      # 开发，访问 http://localhost:5173
npm run build    # 生产构建，输出到 web/dist/
```

构建产物 `web/dist/` 由 Tauri 打包进桌面应用。

## 项目结构

```
web/
├── src/
│   ├── components/          # 通用组件
│   │   ├── ErrorBoundary.tsx
│   │   ├── PreviewPanel.tsx # 文件预览面板
│   │   ├── PdfPreview.tsx
│   │   ├── ImagePreview.tsx
│   │   ├── MediaPreview.tsx
│   │   ├── TextPreview.tsx
│   │   ├── ArchivePreview.tsx
│   │   └── ToolChecker.tsx  # 工具依赖检测
│   ├── pages/               # 工具页面
│   │   ├── PdfTools.tsx
│   │   ├── ImageTools.tsx
│   │   ├── FileTools.tsx
│   │   ├── OfficeTools.tsx
│   │   ├── TextTools.tsx
│   │   ├── VideoTools.tsx
│   │   ├── AudioTools.tsx
│   │   ├── OCRTools.tsx
│   │   ├── WebpageTools.tsx
│   │   ├── ArchiveTools.tsx
│   │   ├── ToolsCheck.tsx
│   │   └── HelpDocs.tsx
│   ├── i18n/                # 国际化
│   │   ├── index.ts
│   │   ├── zh.json
│   │   └── en.json
│   ├── styles/              # 样式
│   │   ├── design-tokens.css
│   │   ├── global.css
│   │   └── pages.css
│   ├── App.tsx              # 主应用 + 路由
│   ├── main.tsx             # 入口
│   └── index.css
├── public/
│   └── logo.png
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
└── postcss.config.js
```

## 技术栈

- React 18 + TypeScript
- Vite 6
- Tailwind CSS 3
- React Router 7
- framer-motion
- i18next（中/英）
- @phosphor-icons/react
- @tauri-apps/api

## 许可证

MIT，详见仓库根目录 LICENSE。

> AI生成
