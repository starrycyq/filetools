#!/usr/bin/env python3
"""
Word文档格式化脚本
使用python-docx库格式化Word文档
"""

import sys
import json
from docx import Document
from docx.shared import Pt, Cm, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

def get_font_size(size_name):
    """将字号名称转换为磅值"""
    size_map = {
        '初号': 42, '小初': 36, '一号': 26, '小一': 24,
        '二号': 22, '小二': 18, '三号': 16, '小三': 15,
        '四号': 14, '小四': 12, '五号': 10.5, '小五': 9,
        '六号': 7.5, '小六': 6.5,
    }
    return size_map.get(size_name, 12)

def format_document(input_path, output_path, config):
    """格式化Word文档"""
    try:
        doc = Document(input_path)
    except Exception as e:
        print(f"错误: 无法打开文档 - {e}", file=sys.stderr)
        sys.exit(1)
    
    # 获取配置参数
    font_name = config.get('font', '宋体')
    font_size = get_font_size(config.get('fontSize', '小四'))
    line_spacing = config.get('lineSpacing', 1.5)
    first_line_indent = config.get('firstLineIndent', 2)
    paragraph_spacing = config.get('paragraphSpacing', 0.5)
    
    # 遍历所有段落并应用格式
    for paragraph in doc.paragraphs:
        # 设置段落格式
        paragraph_format = paragraph.paragraph_format
        paragraph_format.line_spacing = line_spacing
        paragraph_format.space_after = Pt(paragraph_spacing * 12)
        
        # 设置首行缩进
        if first_line_indent > 0:
            paragraph_format.first_line_indent = Cm(first_line_indent * 0.74)  # 1字符约0.74cm
        
        # 设置字体
        for run in paragraph.runs:
            run.font.name = font_name
            run.font.size = Pt(font_size)
            # 设置中文字体（rPr/rFonts 可能不存在，需先创建）
            rpr = run._element.get_or_add_rPr()
            rfonts = rpr.find(qn('w:rFonts'))
            if rfonts is None:
                rfonts = rpr.makeelement(qn('w:rFonts'), {})
                rpr.insert(0, rfonts)
            rfonts.set(qn('w:eastAsia'), font_name)

    # 处理标题
    heading_style = config.get('headingStyle', 'H1')
    for i, paragraph in enumerate(doc.paragraphs):
        if paragraph.style.name.startswith('Heading'):
            for run in paragraph.runs:
                run.font.name = font_name
                rpr = run._element.get_or_add_rPr()
                rfonts = rpr.find(qn('w:rFonts'))
                if rfonts is None:
                    rfonts = rpr.makeelement(qn('w:rFonts'), {})
                    rpr.insert(0, rfonts)
                rfonts.set(qn('w:eastAsia'), font_name)
    
    # 设置页边距
    if 'marginTop' in config:
        for section in doc.sections:
            section.top_margin = Cm(config['marginTop'])
            section.bottom_margin = Cm(config.get('marginBottom', 2.54))
            section.left_margin = Cm(config.get('marginLeft', 3.17))
            section.right_margin = Cm(config.get('marginRight', 3.17))
    
    # 保存文档
    try:
        doc.save(output_path)
        print(f"成功: 文档已格式化并保存到 {output_path}")
    except Exception as e:
        print(f"错误: 无法保存文档 - {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == '__main__':
    if len(sys.argv) < 4:
        print("用法: python format_word.py <输入文件> <输出文件> <配置JSON>", file=sys.stderr)
        sys.exit(1)
    
    input_path = sys.argv[1]
    output_path = sys.argv[2]
    config_json = sys.argv[3]
    
    try:
        config = json.loads(config_json)
    except json.JSONDecodeError as e:
        print(f"错误: 配置JSON解析失败 - {e}", file=sys.stderr)
        sys.exit(1)
    
    format_document(input_path, output_path, config)
