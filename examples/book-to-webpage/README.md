# 工作流：扫描PDF → OCR → 精美网页

将扫描版 PDF 书籍自动转换为带侧边栏、目录、滚动高亮的精美 HTML 网页。

## 效果展示

打开 `showcase.html` 查看最终效果（学术风、深色、复古、简洁四种主题）。

## 处理流程

```
扫描PDF ──→ pdf_to_images ──→ OCR识别 ──→ 文本清洗 ──→ 生成HTML
                                    │
                                    └──→ 可选: GPU加速 (PaddleOCR/RapidOCR)
```

## 使用方法

### 1. 准备 PDF 文件
将你的扫描版 PDF 放到任意目录。

### 2. 运行处理脚本

**Windows:**
```powershell
powershell -ExecutionPolicy Bypass -File process.ps1 -PdfDir "你的PDF目录" -OutputDir "输出目录"
```

**Linux/macOS:**
```bash
# 使用 CLI 工具
filetools ocr/pdf_ocr input=your-book.pdf output=text.txt lang=chi_sim+eng
filetools webpage/text_to_webpage input=text.txt output=book.html title="书名" author="作者" theme=academic
```

### 3. 批量处理多卷本

修改 `process.ps1` 中的 `$volumes` 数组，填入你的书籍信息。

## 可选：GPU 加速 OCR

默认使用 RapidOCR（已内置，CPU 即可运行），如需更快的处理速度，可集成：

- **PaddleOCR** — 完整 GPU 加速，速度快 10-50 倍
- **EasyOCR** — PyTorch 后端，多语言支持好

欢迎社区贡献 GPU OCR 集成！

## 主题

内置 4 套主题：
- `light` — 简洁白净
- `dark` — 深色学术
- `academic` — 学术论文（推荐）
- `vintage` — 复古书卷

## 文本清洗（可选）

如果文本从网上抓取（如 Wikisource），可能包含噪音（编辑标记、导航元素等）。
使用 `clean-text.py` 清洗后再转换：

```bash
# 清洗文本
python clean-text.py <输入目录> <输出目录>

# 清洗文本 + 后处理 HTML
python clean-text.py <输入目录> <输出目录> --html <HTML目录>
```

支持自动识别古文章节标题（卷、章、篇等），智能分割过长段落。

## 目录结构

```
examples/book-to-webpage/
├── README.md          ← 本文件
├── clean-text.py      ← 古籍文本清洗 + HTML后处理工具
├── process.ps1        ← 批量处理脚本
├── showcase.html      ← 效果展示页
└── sample/            ← 公共领域样本文本
```

## 贡献

欢迎提交 PR！可以贡献：
- 新主题模板
- GPU OCR 集成
- 更好的文本清洗算法
- 其他格式的输入支持（epub、djvu 等）
