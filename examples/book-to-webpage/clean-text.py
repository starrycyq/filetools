#!/usr/bin/env python3
"""
通用古籍文本清洗 + HTML后处理工具
用于清理从 Wikisource 等网站抓取的古籍文本，使其适配 filetools webpage/text_to_webpage。

用法:
  python clean-text.py <输入目录> <输出目录> [--html <HTML目录>]

功能:
  1. 清除抓取噪音（编辑标记、导航元素、版权声明等）
  2. 识别古文章节标题（卷、章、篇等）
  3. 智能段落分割（在句号处断句，避免过长段落）
  4. 后处理 filetools 生成的 HTML（修复字体、排版、目录显示）
"""
import os
import re
import sys
import argparse
import glob as glob_mod


# ============================================================
# 噪音模式 - 需要删除的行
# ============================================================

# 正则表达式匹配的噪音行
NOISE_PATTERNS = [
    # Wikisource UI elements
    r'\[编辑\]',
    r'\[編輯\]',
    r'^\s*←\s*$',
    r'^\s*►\s*$',
    r'^\s*↑返回[顶頂]部\s*$',
    r'^\s*下一卷[▶>]?\s*$',
    r'^\s*上一卷[◀<]?\s*$',
    r'^全書始\s*$',
    r'^目錄\s*$',
    r'^簡體English\s*$',
    r'^顯示全部\s*$',
    r'^\s*查看[全部正文歷史]\s*$',
    r'^\s*修改\s*$',

    # 元数据 / 来源信息
    r'^本作品收?錄?於《.*》',
    r'姊妹计划.*$',
    r'姊妹計畫.*$',
    r'版本信息.*$',
    r'^顯示資料來源.*$',
    r'^显示资料来源.*$',
    r'^電子圖書館底本.*$',
    r'^电子圖書館底本.*$',

    # 作者行（通过 filetools title 参数设置）
    r'^\s*作者：',
    r'^\s*\[明\]',
    r'^\s*\[清\]',

    # 版权声明
    r'^此清朝作品.*$',
    r'^Public domain.*$',
    r'^此作品.*公有[领域領域].*$',

    # Wikisource 导航
    r'←船山遺書',
]

# 精确匹配的噪音行
NOISE_EXACT = {
    '←', '►', ' ', '', '作者：',
}

# 包含这些字符串的行是噪音
NOISE_CONTAINS = [
    '[编辑]', '[編輯]', '姊妹计划', '姊妹計畫',
    '版本信息', '顯示資料來源', '显示资料来源',
    '電子圖書館底本', '电子圖書館底本',
    'Public domain', '公有领域', '公有領域',
    '↑返回頂部', '↑返回顶部',
    '下一卷▶', '下一卷>', '上一卷◀', '上一卷<',
]


def clean_noise(text):
    """清除文本中的噪音行。"""
    lines = text.split('\n')
    cleaned = []
    for line in lines:
        line_stripped = line.strip()
        if not line_stripped:
            continue
        if line_stripped in NOISE_EXACT:
            continue
        skip = False
        for noise in NOISE_CONTAINS:
            if noise in line_stripped:
                skip = True
                break
        if skip:
            continue
        for pattern in NOISE_PATTERNS:
            if re.search(pattern, line_stripped, re.IGNORECASE):
                skip = True
                break
        if skip:
            continue
        cleaned.append(line_stripped)
    return '\n\n'.join(cleaned)


def detect_sections(text):
    """
    检测章节标题，输出 # 格式（filetools 可识别）。

    识别模式：
    - "原極第一", "古儀第二" 等（X第N格式）
    - "卷一", "卷二" 等
    - "一章", "二章" 等
    - "自序", "序", "跋" 等
    - "內篇", "外篇"
    - 短标题+数字组合（如读通鉴论的朝代+条目格式）
    """
    lines = text.split('\n')
    result = []

    for i, line in enumerate(lines):
        line = line.strip()
        if not line:
            continue

        is_heading = False

        # "原極第一", "古儀第二" 等
        if re.match(r'^[\u4e00-\u9fff]{1,10}(第[一二三四五六七八九十百千]+)$', line):
            is_heading = True
        # "卷一", "卷二" 等
        elif re.match(r'^卷[一二三四五六七八九十百千]+$', line):
            is_heading = True
        # "一章", "二章" 等
        elif re.match(r'^[一二三四五六七八九十百千]+章$', line):
            is_heading = True
        # "自序", "序", "後序", "跋", "敘", "題詞" 等
        elif re.match(r'^(自序|序|序言|後序|序二|跋|附錄|凡例|總論|敘|敘論|題詞)$', line):
            is_heading = True
        # "內篇", "外篇"
        elif re.match(r'^[內外]篇$', line):
            is_heading = True
        # Combined: "船山思問錄內篇" etc.
        elif re.match(r'^[\u4e00-\u9fff]{2,6}[內外]篇$', line):
            is_heading = True
        # Zhuangzi chapter titles
        elif re.match(r'^(逍遙遊|齊物論|養生主|人間世|德充符|大宗師|應帝王|駢拇|馬蹄|胠篋|在宥|天地|天道|天運|刻意|繕性|秋水|至樂|達生|山木|田子方|知北遊|庚桑楚|徐無鬼|則陽|外物|寓言|讓王|盜跖|說劍|漁父|列禦寇|天下)$', line):
            is_heading = True
        # "序" combined with title (噩夢序, etc.)
        elif re.match(r'^[\u4e00-\u9fff]{1,6}序$', line) and len(line) <= 8:
            is_heading = True
        # "卷上", "卷中", "卷下" (薑齋詩話 style)
        elif re.match(r'^卷[上下中]$', line):
            is_heading = True
        # "題詞" combined with title
        elif re.match(r'^[\u4e00-\u9fff]{1,6}題詞$', line) and len(line) <= 10:
            is_heading = True
        # 短标题后跟数字（如读通鉴论的条目）
        elif re.match(r'^[\u4e00-\u9fff]{2,8}$', line) and len(line) <= 6:
            if i + 1 < len(lines):
                next_line = lines[i + 1].strip()
                if re.match(r'^[一二三四五六七八九十百千]+$', next_line) and len(next_line) <= 4:
                    is_heading = True
        # "卷一" 到 "卷三十" 等
        elif re.match(r'^卷[一二三四五六七八九十]+', line) and len(line) <= 8:
            is_heading = True

        if is_heading:
            result.append(f"\n# {line}\n")
        else:
            result.append(line)

    return '\n'.join(result)


def split_long_paragraphs(text, max_len=350):
    """
    在句子边界处分割过长的段落。
    古文句末用 。！？，保持引文 「」 完整。
    """
    paragraphs = text.split('\n\n')
    result = []

    for para in paragraphs:
        para = para.strip()
        if not para:
            continue
        if para.startswith('# '):
            result.append(para)
            continue
        if len(para) < max_len:
            result.append(para)
            continue

        sentences = []
        current = ""
        in_quote = False

        for char in para:
            current += char
            if char == '\u300c':
                in_quote = True
            elif char == '\u300d':
                in_quote = False
            elif char in '。！？' and not in_quote and len(current) > 15:
                sentences.append(current.strip())
                current = ""

        if current.strip():
            sentences.append(current.strip())

        if len(sentences) <= 1:
            result.append(para)
        else:
            current_para = ""
            for sent in sentences:
                if len(current_para) + len(sent) > max_len and current_para:
                    result.append(current_para.strip())
                    current_para = sent
                else:
                    current_para += sent
            if current_para.strip():
                result.append(current_para.strip())

    return '\n\n'.join(result)


def postprocess_html(html_dir):
    """
    Post-process HTML files to fix issues:
    1. Remove '# ' prefix from headings/TOC
    2. Replace Google Fonts CDN with local @font-face
    3. Improve typography and layout (reference qian style)
    4. Add content width constraint
    5. Add reading progress indicator
    """
    import glob as glob_mod

    # Local font-face declaration (replaces Google Fonts CDN)
    LOCAL_FONTS = """@font-face{font-family:'Noto Serif SC';src:local('Noto Serif SC'),local('Source Han Serif SC'),local('SimSun');font-display:swap;unicode-range:u+4e00-9fff}
@font-face{font-family:'Noto Sans SC';src:local('Noto Sans SC'),local('Source Han Sans SC'),local('Microsoft YaHei');font-display:swap;unicode-range:u+4e00-9fff}"""

    # Google Fonts import pattern
    GFONTS_PATTERN = r"@import url\('https://fonts\.googleapis\.com/css2\?[^']+'\);?\s*"

    html_files = glob_mod.glob(os.path.join(html_dir, '*.html'))
    fixed = 0
    for html_path in html_files:
        if os.path.basename(html_path) == 'index.html':
            continue
        with open(html_path, 'r', encoding='utf-8') as f:
            content = f.read()

        new_content = content

        # 1. Fix TOC links and headings: "# xxx" → "xxx"
        new_content = re.sub(r'># ([^<]+)</a>', r'>\1</a>', new_content)
        new_content = re.sub(r'<h2># ([^<]+)</h2>', r'<h2>\1</h2>', new_content)

        # 2. Replace Google Fonts with local font-face
        new_content = re.sub(GFONTS_PATTERN, LOCAL_FONTS + '\n', new_content)

        # 3. Improve body font-family fallback
        new_content = new_content.replace(
            "font-family:'Noto Serif SC','Source Han Serif SC','SimSun',serif",
            "font-family:'Noto Serif SC','Source Han Serif SC','SimSun','宋体','Microsoft YaHei',serif"
        )

        # 4. Add content wrapper CSS and improve typography
        # Insert after existing styles, before </style>
        extra_css = """
/* Post-processed layout improvements */
.content-wrapper{max-width:720px;width:100%;margin:0 auto}
.main{display:flex;justify-content:center}
.main .content-wrapper p{line-height:2;text-indent:2em;margin-bottom:18px}
.reading-progress{position:fixed;bottom:28px;left:50%;transform:translateX(-50%);z-index:20;font-size:.72em;color:#a0845c;background:rgba(255,255,255,.9);padding:6px 14px;border-radius:20px;opacity:0;transition:opacity .3s ease;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.06)}
.reading-progress.visible{opacity:.8}
@media(min-width:1400px){.main{padding:48px 80px 100px}}
"""
        new_content = new_content.replace('</style>', extra_css + '\n</style>')

        # 5. Add reading progress div and wrap main content
        # Add reading progress div after progress-bar
        new_content = new_content.replace(
            '<div class="progress-bar" id="progressBar"></div>',
            '<div class="progress-bar" id="progressBar"></div>\n<div class="reading-progress" id="readingProgress">0%</div>'
        )

        # Wrap main content in content-wrapper
        new_content = new_content.replace(
            '<main class="main" id="mainContent">',
            '<main class="main" id="mainContent">\n<div class="content-wrapper">'
        )
        new_content = new_content.replace(
            '</main>',
            '</div>\n</main>'
        )

        # 6. Add annotation CSS
        annotation_css = """
/* Annotation styling */
.ref-classical{color:#8b6914;font-style:italic;opacity:.85}
.ref-commentator{color:#6b4c1e;font-weight:600}
.ref-note{font-size:.88em;color:#7a5230;background:rgba(139,105,20,.04);padding:2px 6px;border-radius:3px}
"""
        new_content = new_content.replace('</style>', annotation_css + '\n</style>')

        # 7. Wrap annotation patterns in <span> tags
        # Classical references: 子曰, 詩曰, 易曰, 書曰, etc. (with or without 「」)
        classical_patterns = [
            r'「?子曰」?', r'「?詩曰」?', r'「?易曰」?', r'「?書曰」?',
            r'「?春秋曰」?', r'「?禮曰」?', r'「?樂曰」?',
            r'「?論語曰」?', r'「?孟子曰」?', r'「?荀子曰」?',
        ]
        for pat in classical_patterns:
            new_content = re.sub(
                f'({pat})',
                r'<span class="ref-classical">\1</span>',
                new_content
            )

        # Commentator attributions: 呂吉甫曰, 王介甫曰, etc.
        commentator_patterns = [
            r'「?呂吉甫曰」?', r'「?王介甫曰」?', r'「?司馬遷曰」?',
            r'「?張子」(?=[，。；])', r'「?周子」(?=[，。；])',
            r'「?程子」(?=[，。；])', r'「?朱子」(?=[，。；])',
            r'「?韓非曰」?', r'「?莊子曰」?', r'「?老子曰」?',
            r'「?王介甫曰」?', r'「?李息齋曰」?',
        ]
        for pat in commentator_patterns:
            new_content = re.sub(
                f'({pat})',
                r'<span class="ref-commentator">\1</span>',
                new_content
            )

        # 「...」 quoted passages (already in quotes, just style them)
        new_content = re.sub(
            r'「([^」]{2,30})」',
            r'<span class="ref-note">「\1」</span>',
            new_content
        )

        # 8. Add reading progress JS before closing </script>
        progress_js = """
  // Reading progress percentage
  var rp=document.getElementById("readingProgress");
  if(rp){main.addEventListener("scroll",function(){
    var h=main.scrollHeight-main.clientHeight;
    var pct=h>0?Math.round(main.scrollTop/h*100):0;
    rp.textContent=pct+"%";
    rp.classList.toggle("visible",main.scrollTop>200);
  });}
"""
        new_content = new_content.replace('\n})();\n', '\n' + progress_js + '})();\n')

        if new_content != content:
            with open(html_path, 'w', encoding='utf-8') as f:
                f.write(new_content)
            fixed += 1

    return fixed


def main():
    parser = argparse.ArgumentParser(description='古籍文本清洗 + HTML后处理工具')
    parser.add_argument('input_dir', help='输入文本文件目录')
    parser.add_argument('output_dir', help='输出清洗后文本目录')
    parser.add_argument('--html', help='filetools 生成的 HTML 目录（进行后处理）')
    parser.add_argument('--max-len', type=int, default=350, help='段落最大长度（默认350）')
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)

    files = [f for f in os.listdir(args.input_dir) if f.endswith('.txt')]
    files.sort()

    print(f"输入: {args.input_dir}")
    print(f"输出: {args.output_dir}\n")

    for filename in files:
        input_path = os.path.join(args.input_dir, filename)
        work_name = filename.replace('.txt', '')

        with open(input_path, 'r', encoding='utf-8') as f:
            text = f.read()

        text = clean_noise(text)
        text = detect_sections(text)
        text = split_long_paragraphs(text, max_len=args.max_len)

        output_path = os.path.join(args.output_dir, filename)
        with open(output_path, 'w', encoding='utf-8') as f:
            f.write(text)

        heading_count = len(re.findall(r'^# ', text, re.MULTILINE))
        print(f"  {work_name}: {len(text):,} 字符, {heading_count} 个标题")

    if args.html and os.path.isdir(args.html):
        fixed = postprocess_html(args.html)
        print(f"\nHTML后处理: 修复了 {fixed} 个文件")

    print(f"\n完成! 共处理 {len(files)} 个文件")


if __name__ == "__main__":
    main()
