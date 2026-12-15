#!/usr/bin/env python3
"""
RapidOCR 引擎脚本
使用 rapidocr_onnxruntime 库进行图片/PDF 文字识别

用法:
  python ocr_engine.py image <输入图片> <输出文本> <语言>
  python ocr_engine.py pdf <输入PDF> <输出文本> <语言> <DPI>
  python ocr_engine.py searchable_pdf <输入图片/PDF> <输出PDF> <语言>
"""

import os
import sys
import tempfile
from pathlib import Path


def get_ocr_engine():
    """初始化 RapidOCR 引擎"""
    try:
        from rapidocr_onnxruntime import RapidOCR
        return RapidOCR()
    except ImportError:
        print("错误: 未安装 rapidocr_onnxruntime，请运行: pip install rapidocr_onnxruntime", file=sys.stderr)
        sys.exit(1)


def ocr_image(ocr, image_path: str) -> list:
    """对单张图片执行 OCR，返回识别结果列表"""
    result, elapse = ocr(image_path)
    if result is None:
        return []
    # result 是 [[box, text, score], ...]
    texts = []
    for item in result:
        box = item[0]      # [[x1,y1],[x2,y2],[x3,y3],[x4,y4]]
        text = item[1]     # 识别文字
        score = item[2]    # 置信度
        texts.append({
            "box": box,
            "text": text,
            "score": score,
        })
    return texts


def cmd_image(ocr, input_path: str, output_path: str, lang: str):
    """图片 OCR：识别单张图片，保存为文本文件"""
    texts = ocr_image(ocr, input_path)
    if not texts:
        print("警告: 未识别到文字", file=sys.stderr)
    
    lines = [t["text"] for t in texts]
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    
    print(f"成功: OCR 完成，共识别 {len(texts)} 个文本块", file=sys.stderr)
    print(f"输出文件: {output_path}", file=sys.stderr)


def cmd_pdf(ocr, input_path: str, output_path: str, lang: str, dpi: int):
    """PDF OCR：逐页渲染为图片并识别，保存为文本文件"""
    try:
        import fitz  # PyMuPDF
    except ImportError:
        print("错误: 未安装 PyMuPDF，请运行: pip install PyMuPDF", file=sys.stderr)
        sys.exit(1)
    
    doc = fitz.open(input_path)
    all_text = []
    
    for page_num in range(len(doc)):
        page = doc[page_num]
        # 渲染为图片
        pix = page.get_pixmap(dpi=dpi)
        
        # 保存临时图片（不用 NamedTemporaryFile，Windows 上会锁定文件）
        tmp_fd, tmp_path = tempfile.mkstemp(suffix=".png")
        os.close(tmp_fd)
        pix.save(tmp_path)
        
        try:
            texts = ocr_image(ocr, tmp_path)
            all_text.append(f"=== 第 {page_num + 1} 页 ===")
            for t in texts:
                all_text.append(t["text"])
            all_text.append("")
            print(f"  第 {page_num + 1}/{len(doc)} 页: 识别 {len(texts)} 个文本块", file=sys.stderr)
        finally:
            os.unlink(tmp_path)
    
    page_count = len(doc)
    doc.close()
    
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(all_text))
    
    print(f"成功: PDF OCR 完成，共 {page_count} 页", file=sys.stderr)
    print(f"输出文件: {output_path}", file=sys.stderr)


def cmd_searchable_pdf(ocr, input_path: str, output_path: str, lang: str):
    """生成可搜索 PDF：在原图上叠加不可见文字层"""
    try:
        import fitz  # PyMuPDF
    except ImportError:
        print("错误: 未安装 PyMuPDF，请运行: pip install PyMuPDF", file=sys.stderr)
        sys.exit(1)
    
    doc = fitz.open(input_path)
    new_doc = fitz.open()
    
    for page_num in range(len(doc)):
        page = doc[page_num]
        page_rect = page.rect
        
        # 渲染为图片
        pix = page.get_pixmap(dpi=200)
        
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            pix.save(tmp.name)
            tmp_path = tmp.name
        
        try:
            texts = ocr_image(ocr, tmp_path)
            
            # 创建新页面（与原页面尺寸一致）
            new_page = new_doc.new_page(width=page_rect.width, height=page_rect.height)
            
            # 插入原图作为背景
            new_page.insert_image(page_rect, filename=tmp_path)
            
            # 叠加不可见文字层（render_mode=3 表示不可见）
            if texts:
                img_width = pix.width
                img_height = pix.height
                scale_x = page_rect.width / img_width
                scale_y = page_rect.height / img_height
                
                for t in texts:
                    box = t["box"]
                    text = t["text"]
                    # 取 box 的左上角坐标
                    x = min(p[0] for p in box) * scale_x
                    y = min(p[1] for p in box) * scale_y
                    # 估算字体大小（根据 box 高度）
                    box_height = max(p[1] for p in box) - min(p[1] for p in box)
                    font_size = box_height * scale_y
                    
                    if font_size < 1:
                        font_size = 1
                    
                    new_page.insert_text(
                        (x, y + font_size),  # 基线位置
                        text,
                        fontsize=font_size,
                        render_mode=3,  # 3 = 不可见（仅用于搜索）
                    )
            
            print(f"  第 {page_num + 1}/{len(doc)} 页: 叠加 {len(texts)} 个文本块", file=sys.stderr)
        finally:
            os.unlink(tmp_path)
    
    doc.close()
    new_doc.save(output_path)
    new_doc.close()
    
    print(f"成功: 可搜索 PDF 已生成", file=sys.stderr)
    print(f"输出文件: {output_path}", file=sys.stderr)


def main():
    if len(sys.argv) < 5:
        print("用法:", file=sys.stderr)
        print("  python ocr_engine.py image <输入图片> <输出文本> <语言>", file=sys.stderr)
        print("  python ocr_engine.py pdf <输入PDF> <输出文本> <语言> <DPI>", file=sys.stderr)
        print("  python ocr_engine.py searchable_pdf <输入图片/PDF> <输出PDF> <语言>", file=sys.stderr)
        sys.exit(1)
    
    subcmd = sys.argv[1]
    input_path = sys.argv[2]
    output_path = sys.argv[3]
    lang = sys.argv[4]
    
    if not os.path.isfile(input_path):
        print(f"错误: 输入文件不存在 - {input_path}", file=sys.stderr)
        sys.exit(1)
    
    ocr = get_ocr_engine()
    
    if subcmd == "image":
        cmd_image(ocr, input_path, output_path, lang)
    elif subcmd == "pdf":
        if len(sys.argv) < 6:
            print("错误: pdf 子命令需要 DPI 参数", file=sys.stderr)
            sys.exit(1)
        dpi = int(sys.argv[5])
        cmd_pdf(ocr, input_path, output_path, lang, dpi)
    elif subcmd == "searchable_pdf":
        cmd_searchable_pdf(ocr, input_path, output_path, lang)
    else:
        print(f"未知子命令: {subcmd}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
