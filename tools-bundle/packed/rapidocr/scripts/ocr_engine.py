#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""RapidOCR 引擎脚本：支持图片 OCR、PDF OCR、可搜索 PDF 生成

用法:
  python ocr_engine.py image <input> <output.txt> <lang>
  python ocr_engine.py pdf <input.pdf> <output.txt> <lang> <dpi>
  python ocr_engine.py searchable_pdf <input.img> <output.pdf> <lang>

特性:
  - GPU 自动降级：检测到 CUDA 则用 GPU，否则用 CPU
  - 断点续传：PDF OCR 支持 resume
  - 流式写入：避免大文档内存爆炸

依赖: rapidocr_onnxruntime, onnxruntime, PIL, numpy, fitz (PyMuPDF)
模型: 由 rapidocr_onnxruntime 库自带，无需额外下载
"""
import sys
import os
import io
import time

# 确保 UTF-8 输出
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8') if hasattr(sys.stdout, 'buffer') else sys.stdout
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8') if hasattr(sys.stderr, 'buffer') else sys.stderr


def setup_gpu_paths():
    """检测并加载 NVIDIA CUDA DLL 路径（GPU 自动降级核心）"""
    # 常见 NVIDIA CUDA 包安装位置
    candidates = [
        # TRAE AI Agent 的 Python 环境
        r'C:\Users\Administrator\AppData\Roaming\TRAE SOLO CN\ModularData\ai-agent\vm\tools\python\lib\site-packages\nvidia',
        # 系统 Python site-packages
        os.path.join(os.path.dirname(os.__file__), 'site-packages', 'nvidia'),
        # 用户 site-packages
        os.path.join(os.path.expanduser('~'), 'AppData', 'Roaming', 'Python', 'Python311', 'site-packages', 'nvidia'),
        os.path.join(os.path.expanduser('~'), 'AppData', 'Roaming', 'Python', 'Python312', 'site-packages', 'nvidia'),
        os.path.join(os.path.expanduser('~'), 'AppData', 'Roaming', 'Python', 'Python313', 'site-packages', 'nvidia'),
    ]

    nvidia_pkgs = ['cublas\\bin', 'cuda_runtime\\bin', 'cuda_nvrtc\\bin', 'cudnn\\bin',
                   'cufft\\bin', 'curand\\bin', 'cusolver\\bin', 'cusparse\\bin', 'nvjitlink\\bin']

    for nvidia_base in candidates:
        if not os.path.exists(nvidia_base):
            continue
        for pkg in nvidia_pkgs:
            path = os.path.join(nvidia_base, pkg)
            if os.path.exists(path):
                os.environ['PATH'] = path + os.pathsep + os.environ.get('PATH', '')
                if hasattr(os, 'add_dll_directory'):
                    os.add_dll_directory(path)
        return True
    return False


def create_engine(lang='ch'):
    """创建 RapidOCR 引擎（GPU 自动降级）"""
    # 必须在 import onnxruntime 之前设置 GPU 路径
    has_gpu = setup_gpu_paths()

    try:
        from rapidocr_onnxruntime import RapidOCR
    except ImportError:
        print("错误: 未安装 rapidocr_onnxruntime", file=sys.stderr)
        print("请运行: pip install rapidocr_onnxruntime onnxruntime Pillow numpy PyMuPDF", file=sys.stderr)
        sys.exit(2)

    # GPU 自动降级：尝试 GPU，失败则回退 CPU
    if has_gpu:
        try:
            engine = RapidOCR(det_use_cuda=True, cls_use_cuda=True, rec_use_cuda=True)
            print("[info] 使用 GPU 加速 (CUDA)", file=sys.stderr)
            return engine
        except Exception as e:
            print(f"[warn] GPU 初始化失败，回退 CPU: {e}", file=sys.stderr)

    engine = RapidOCR()
    print("[info] 使用 CPU 模式", file=sys.stderr)
    return engine


def ocr_image(engine, image_path, output_path, lang):
    """单图 OCR"""
    from PIL import Image
    import numpy as np

    try:
        img = np.array(Image.open(image_path))
    except Exception as e:
        msg = str(e)
        if 'WebP' in msg or 'could not create decoder' in msg:
            raise RuntimeError(
                '无法解码该图片（可能是动画 WebP 或特殊编码），'
                '请先用「图片格式转换」转成 JPG/PNG 再试'
            ) from e
        raise
    result, elapse = engine(img)

    with open(output_path, 'w', encoding='utf-8') as f:
        if result:
            for box, text, conf in result:
                if text.strip():
                    f.write(text + '\n')

    print(f"[ok] OCR完成: {output_path}")


def ocr_pdf(engine, pdf_path, output_path, lang, dpi=200):
    """PDF OCR（支持断点续传）"""
    import fitz

    doc = fitz.open(pdf_path)
    total_pages = len(doc)

    # 断点续传：检查已完成的页数
    done_pages = 0
    if os.path.exists(output_path):
        with open(output_path, 'r', encoding='utf-8') as f:
            done_pages = f.read().count('--- 第 ')
        if done_pages > 0:
            print(f"[info] 断点续传 {done_pages}/{total_pages}", file=sys.stderr)

    mode = 'a' if done_pages > 0 else 'w'
    zoom = dpi / 72
    mat = fitz.Matrix(zoom, zoom)

    from PIL import Image
    import numpy as np

    with open(output_path, mode, encoding='utf-8') as f:
        for page_idx in range(done_pages, total_pages):
            page_num = page_idx + 1
            t0 = time.time()

            page = doc[page_idx]
            pix = page.get_pixmap(matrix=mat)
            img_data = pix.tobytes('png')
            img = np.array(Image.open(io.BytesIO(img_data)))

            result, elapse = engine(img)

            f.write(f'--- 第 {page_num} 页 ---\n')
            if result:
                for box, text, conf in result:
                    if text.strip():
                        f.write(text + '\n')
            f.write('\n')
            f.flush()

            elapsed = time.time() - t0
            done = page_idx + 1
            pct = done / total_pages * 100
            print(f"[progress] {done}/{total_pages} ({pct:.1f}%) {elapsed:.1f}s/页", file=sys.stderr)

    doc.close()
    print(f"[ok] PDF OCR完成: {output_path}")


def ocr_to_searchable_pdf(engine, image_path, output_pdf, lang):
    """图片转可搜索 PDF（OCR 文字层叠加在原图上）"""
    import fitz
    from PIL import Image
    import numpy as np

    # OCR 识别
    img = np.array(Image.open(image_path))
    result, elapse = engine(img)

    # 用 PyMuPDF 创建 PDF：原图 + 隐藏文字层
    img_pil = Image.open(image_path)
    w, h = img_pil.size

    doc = fitz.open()
    page = doc.new_page(width=w, height=h)

    # 插入原图
    page.insert_image(fitz.Rect(0, 0, w, h), filename=image_path)

    # 叠加隐藏文字层（每个识别框的位置）
    if result:
        for box, text, conf in result:
            if not text.strip():
                continue
            # box 是 4 个点的坐标 [[x1,y1],[x2,y2],[x3,y3],[x4,y4]]
            xs = [p[0] for p in box]
            ys = [p[1] for p in box]
            rect = fitz.Rect(min(xs), min(ys), max(xs), max(ys))
            page.insert_text(
                rect.tl,
                text,
                fontsize=12,
                render_mode=3,  # 隐藏文字（不可见但可选可搜索）
            )

    doc.save(output_pdf)
    doc.close()
    print(f"[ok] 可搜索PDF已生成: {output_pdf}")


def main():
    if len(sys.argv) < 2:
        print("用法:", file=sys.stderr)
        print("  python ocr_engine.py image <input> <output.txt> <lang>", file=sys.stderr)
        print("  python ocr_engine.py pdf <input.pdf> <output.txt> <lang> <dpi>", file=sys.stderr)
        print("  python ocr_engine.py searchable_pdf <input.img> <output.pdf> <lang>", file=sys.stderr)
        sys.exit(1)

    mode = sys.argv[1]

    if mode == 'image':
        if len(sys.argv) < 5:
            print("错误: image 模式需要 <input> <output> <lang>", file=sys.stderr)
            sys.exit(1)
        input_path, output_path, lang = sys.argv[2], sys.argv[3], sys.argv[4]
        engine = create_engine(lang)
        ocr_image(engine, input_path, output_path, lang)

    elif mode == 'pdf':
        if len(sys.argv) < 6:
            print("错误: pdf 模式需要 <input> <output> <lang> <dpi>", file=sys.stderr)
            sys.exit(1)
        pdf_path, output_path, lang = sys.argv[2], sys.argv[3], sys.argv[4]
        dpi = int(sys.argv[5])
        engine = create_engine(lang)
        ocr_pdf(engine, pdf_path, output_path, lang, dpi)

    elif mode == 'searchable_pdf':
        if len(sys.argv) < 5:
            print("错误: searchable_pdf 模式需要 <input> <output> <lang>", file=sys.stderr)
            sys.exit(1)
        image_path, output_pdf, lang = sys.argv[2], sys.argv[3], sys.argv[4]
        engine = create_engine(lang)
        ocr_to_searchable_pdf(engine, image_path, output_pdf, lang)

    else:
        print(f"错误: 未知模式 {mode}", file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
