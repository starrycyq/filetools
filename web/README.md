# FileTools Web 前端

> FileTools 文档工具箱的 React 前端界面

---

## 🚀 快速开始

### 安装依赖

```bash
cd web
npm install
```

### 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:5173

### 生产构建

```bash
npm run build
```

构建产物输出到 `web/dist/`，由 Tauri 打包为桌面应用。

---

## 📁 项目结构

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
│   │   ├── WordFormatTools.tsx
│   │   ├── TextTools.tsx
│   │   ├── VideoTools.tsx
│   │   ├── AudioTools.tsx
│   │   ├── DocTools.tsx
│   │   ├── OCRTools.tsx
│   │   ├── WebpageTools.tsx
│   │   ├── ConvertTools.tsx
│   │   ├── ArchiveTools.tsx
│   │   └── HelpDocs.tsx
│   ├── i18n/                # 国际化
│   │   ├── index.ts
│   │   └── zh.json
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

---

## 🛠 技术栈

- **React 18** + **TypeScript**
- **Vite 6** - 构建工具
- **Tailwind CSS 3** - 样式
- **React Router 7** - 路由
- **framer-motion** - 动画
- **i18next** - 国际化
- **@phosphor-icons/react** - 图标
- **@tauri-apps/api** - Tauri 后端通信

---

## 📄 许可证

© 2026 FileTools 文档工具箱
