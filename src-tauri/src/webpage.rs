use std::fs;
use crate::tools::hide_console;
use std::path::PathBuf;
use std::process::Command;
use regex::Regex;

#[tauri::command]
pub fn text_to_webpage(
    input_path: String,
    output_path: String,
    title: String,
    author: String,
    theme: String,
    toc: bool,
    toc_file: Option<String>,
) -> Result<String, String> {
    let content = fs::read_to_string(&input_path)
        .map_err(|e| format!("Read failed: {}", e))?;
    // 若提供 TOC 文件则按 TOC 精确切分文章，否则回退到启发式
    let sections = if let Some(ref toc_path) = toc_file {
        if !toc_path.is_empty() {
            let toc_data = load_toc(toc_path)
                .map_err(|e| format!("Read TOC failed: {}", e))?;
            if !toc_data.is_empty() {
                parse_sections_with_toc(&content, &toc_data)
            } else {
                parse_sections(&content)
            }
        } else {
            parse_sections(&content)
        }
    } else {
        parse_sections(&content)
    };
    let html = build_html_from_sections(&sections, &title, &author, &theme, toc);
    fs::write(&output_path, html)
        .map_err(|e| format!("Write failed: {}", e))?;
    Ok(format!("Done: {}", output_path))
}

/// TOC 条目：(起始行号 1-indexed, 标题)
struct TocEntry {
    line_no: usize,
    title: String,
}

/// 加载 TOC 文件，格式参考 rebuild_all_v2.py：
/// `行号 | 标题 | LINE:行号`，# 或 - 开头为注释
fn load_toc(path: &str) -> Result<Vec<TocEntry>, String> {
    let content = fs::read_to_string(path)
        .map_err(|e| format!("{}: {}", path, e))?;
    let mut entries = Vec::new();
    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') || line.starts_with('-') {
            continue;
        }
        // 格式: 00684 | 标题 | LINE:684
        // 用 | 分割，至少 2 段
        let parts: Vec<&str> = line.split('|').map(|s| s.trim()).collect();
        if parts.len() < 2 {
            continue;
        }
        let title = parts[1].to_string();
        // 优先从第三段提取 LINE:行号
        let line_no = if parts.len() >= 3 {
            if let Some(rest) = parts[2].strip_prefix("LINE:") {
                rest.parse::<usize>().ok()
            } else if let Some(rest) = parts[2].strip_prefix("PDF:") {
                // PDF: 页号不支持，跳过
                let _ = rest;
                None
            } else {
                None
            }
        } else {
            // 无第三段，尝试用第一段作为行号
            parts[0].parse::<usize>().ok()
        };
        // 也尝试用第一段作为行号 fallback（当第三段没有 LINE: 时）
        let line_no = line_no.or_else(|| parts[0].parse::<usize>().ok());
        if let Some(ln) = line_no {
            if !title.is_empty() {
                entries.push(TocEntry { line_no: ln, title });
            }
        }
    }
    Ok(entries)
}

/// 反转义 HTML 实体（&quot; → " 等）
fn html_unescape(s: &str) -> String {
    s.replace("&quot;", "\"")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&#39;", "'")
}

/// 使用 TOC 精确切分文章：每篇文章从其起始行到下一篇起始行-1
/// 参考 rebuild_all_v2.py 的 process_article 思路
fn parse_sections_with_toc(content: &str, toc: &[TocEntry]) -> Vec<Section> {
    let lines: Vec<&str> = content.lines().collect();
    let n = lines.len();
    // 按 line_no 排序并去重
    let mut sorted: Vec<&TocEntry> = toc.iter().collect();
    sorted.sort_by_key(|e| e.line_no);
    sorted.dedup_by(|a, b| a.line_no == b.line_no);

    let mut sections = Vec::new();
    for (i, entry) in sorted.iter().enumerate() {
        let start = if entry.line_no > 0 { entry.line_no - 1 } else { 0 };
        if start >= n {
            continue;
        }
        let end = if i + 1 < sorted.len() {
            let next_start = sorted[i + 1].line_no;
            if next_start > 0 { next_start - 1 } else { 0 }
        } else {
            n
        };
        let end = end.min(n);
        if start >= end {
            continue;
        }
        // 清理标题（去 OCR 噪声）
        let raw_title = html_unescape(&entry.title);
        let cleaned_title = clean_title(&raw_title);
        let title = if cleaned_title.is_empty() { raw_title.clone() } else { cleaned_title };
        // 处理文章正文（行范围 [start, end)）
        let body = process_article_body(&lines[start..end]);
        sections.push(Section {
            title,
            body,
            level: 1,
        });
    }
    // 兜底：TOC 解析失败则回退到启发式
    if sections.is_empty() {
        return parse_sections(content);
    }
    sections
}

/// 处理单篇文章正文：噪音清理、段落合并、子标题嵌入
/// 提取自 parse_sections 的核心逻辑，用于 TOC 模式下处理每篇文章
fn process_article_body(lines: &[&str]) -> String {
    let mut body = String::new();
    let mut current_paragraph: Vec<String> = Vec::new();
    let mut in_references = false;
    let mut in_citation_note = false;

    let flush_paragraph = |paragraph: &mut Vec<String>, b: &mut String| {
        if !paragraph.is_empty() {
            let mut para = paragraph.join(" ");
            para = clean_text_line(&para);
            if !para.is_empty() {
                b.push_str(&format!("<p>{}</p>\n", esc(&para)));
            }
            paragraph.clear();
        }
    };

    for line in lines {
        let raw = line.trim();
        if is_noise_line(raw) {
            continue;
        }
        if is_reference_section_start(raw) {
            flush_paragraph(&mut current_paragraph, &mut body);
            in_references = true;
            continue;
        }
        if in_references {
            if is_reference_entry(raw) || is_noise_line(raw) {
                continue;
            }
            if raw.len() > 15 && count_chinese(raw) >= 5 {
                in_references = false;
            } else {
                continue;
            }
        }
        if in_citation_note {
            if raw.is_empty() {
                in_citation_note = false;
                continue;
            }
            if is_paragraph_end(raw) {
                in_citation_note = false;
                continue;
            }
            continue;
        }
        if is_citation_note(raw) {
            if !current_paragraph.is_empty() && is_paragraph_end(&current_paragraph[current_paragraph.len() - 1]) {
                flush_paragraph(&mut current_paragraph, &mut body);
            }
            in_citation_note = true;
            continue;
        }
        if raw.starts_with("刊载于") {
            continue;
        }
        if is_citation_note_continuation(raw) {
            continue;
        }
        if is_reference_entry(raw) {
            continue;
        }
        if is_footnote(raw) {
            continue;
        }
        if raw.is_empty() {
            if !current_paragraph.is_empty() {
                let para = current_paragraph.join(" ");
                let para = clean_text_line(&para);
                if !para.is_empty() {
                    if is_paragraph_end(&para) {
                        body.push_str(&format!("<p>{}</p>\n", esc(&para)));
                        current_paragraph.clear();
                    } else {
                        current_paragraph.clear();
                        current_paragraph.push(para);
                    }
                } else {
                    current_paragraph.clear();
                }
            }
            continue;
        }
        // h3 子标题：嵌入当前 section，不独立成 section
        if is_h3_title(raw) {
            flush_paragraph(&mut current_paragraph, &mut body);
            body.push_str(&format!("<h3>{}</h3>\n", esc(raw)));
            continue;
        }
        // 段落合并逻辑
        if !current_paragraph.is_empty() && !is_paragraph_end(&current_paragraph[current_paragraph.len() - 1]) {
            if !is_new_paragraph_start(raw) {
                current_paragraph.push(raw.to_string());
                continue;
            } else {
                let para = current_paragraph.join(" ");
                let para = clean_text_line(&para);
                if !para.is_empty() {
                    body.push_str(&format!("<p>{}</p>\n", esc(&para)));
                }
                current_paragraph.clear();
            }
        }
        current_paragraph.push(raw.to_string());
    }
    flush_paragraph(&mut current_paragraph, &mut body);
    body
}

// ===================== 正则缓存 =====================

thread_local! {
    static REGEX_CACHE: std::cell::RefCell<std::collections::HashMap<String, Regex>> =
        std::cell::RefCell::new(std::collections::HashMap::new());
}

fn re_replace(text: &str, pattern: &str, replacement: &str) -> String {
    REGEX_CACHE.with(|c| {
        let mut cache = c.borrow_mut();
        let r = cache
            .entry(pattern.to_string())
            .or_insert_with(|| Regex::new(pattern).expect("invalid regex"));
        r.replace_all(text, replacement).to_string()
    })
}

fn re_is_match(text: &str, pattern: &str) -> bool {
    REGEX_CACHE.with(|c| {
        let mut cache = c.borrow_mut();
        let r = cache
            .entry(pattern.to_string())
            .or_insert_with(|| Regex::new(pattern).expect("invalid regex"));
        r.is_match(text)
    })
}

// ===================== OCR 噪音清理工具 =====================

/// 页码标记：-014-、一048一、—047—、-038一、一099- 等
fn clean_page_marks(text: &str) -> String {
    let mut s = text.to_string();
    s = re_replace(&s, r"^[-—一]\s*\d{1,4}\s*[-—一]$", "");
    s = re_replace(&s, r"[-—一]\s*\d{1,4}\s*[-—一]", "");
    s = re_replace(&s, r"^---\s*第\s*\d+\s*页\s*---$", "");
    s
}

/// 引用标记：[1]、[2,3]、[1-3]、［3，4］、［4」、[5」 等
fn clean_citation_marks(text: &str) -> String {
    let mut s = text.to_string();
    s = re_replace(&s, r"[【\[［｛]\s*\d+\s*(?:[,\-\.．，、]\s*\d+\s*)*[」\]】｝}]?", "");
    // Rust regex 不支持 look-ahead，改为捕获组：保留后随标点
    s = re_replace(&s, r"([「『［\[｝]\s*\d+\s*)([，。、；：！？\s与文和及])", "$2");
    s
}

/// e 噪声：连续 e 字符
fn clean_e_noise(text: &str) -> String {
    let mut s = text.to_string();
    s = re_replace(&s, r"(?i)e{2,}(?:\s+e{2,})+", "");
    s = re_replace(&s, r"(?i)[a-z]*e{3,}[a-z]*", "");
    s
}

/// 多余空格清理
fn clean_extra_spaces(text: &str) -> String {
    let mut s = text.to_string();
    s = re_replace(&s, r" {3,}", " ");
    s = re_replace(&s, r"\s+([，。；：！？、」』）])", "$1");
    s = re_replace(&s, r"([，。；：！？、」』）])\s+", "$1");
    s = re_replace(&s, r"([\u4e00-\u9fff])\s+([\u4e00-\u9fff])", "$1$2");
    s
}

/// 判断一行是否为噪音行
fn is_noise_line(line: &str) -> bool {
    let s = line.trim();
    if s.is_empty() {
        return false;
    }
    if re_is_match(s, r"^---\s*第\s*\d+\s*页\s*---$") {
        return true;
    }
    if re_is_match(s, r"^[-—一]\s*\d{1,4}\s*[-—一]$") {
        return true;
    }
    let cn_chars = count_chinese(s);
    if s.len() > 5 && cn_chars == 0 {
        return true;
    }
    if re_is_match(s, r"^[泰态]一$") {
        return true;
    }
    false
}

/// 是否为出处注
fn is_citation_note(line: &str) -> bool {
    let s = line.trim();
    if s.starts_with('*') && s.contains("刊载") {
        return true;
    }
    if s.starts_with("刊载于") {
        return true;
    }
    if s.starts_with('*') && (s.contains("讲话") || s.contains("发言") || s.contains("序")
        || s.contains("摘要") || s.contains("谈话") || s.contains("文章")
        || s.contains("信") || s.contains("报告") || s.contains("论文")
        || s.contains("著作") || s.contains("摘录") || s.contains("摘自")
        || s.contains("选自") || s.contains("节选") || s.contains("节录")) {
        return true;
    }
    false
}

/// 是否为出处注续行
fn is_citation_note_continuation(line: &str) -> bool {
    let s = line.trim();
    if s.is_empty() || s.chars().count() > 40 {
        return false;
    }
    if re_is_match(s, r"^[民日周月年刊报会志通讯]+\S{0,30}?》\d{4}年\d+月\d+日[。．\.]?$") {
        return true;
    }
    if re_is_match(s, r"^\S{0,20}?》\d{4}年第?\d+[期号][。．\.]?$") {
        return true;
    }
    if re_is_match(s, r"^\d{4}年\d+月第?\d+[期号][。．\.]?$") {
        return true;
    }
    if re_is_match(s, r"^于《\S{1,15}?》\d{4}年\d+月\d+日[。．\.]?$") {
        return true;
    }
    false
}

fn is_footnote(line: &str) -> bool {
    let s = line.trim();
    if s.is_empty() || s.chars().count() > 80 {
        return false;
    }
    re_is_match(s, r"^[①②③④⑤⑥⑦⑧⑨⑩]")
}

fn is_reference_entry(line: &str) -> bool {
    let s = line.trim();
    re_is_match(s, r"^\[\d+\]")
}

fn is_reference_section_start(line: &str) -> bool {
    line.trim() == "参考文献"
}

/// 是否为 h3 子标题（一、二、三、...）
fn is_h3_title(line: &str) -> bool {
    let s = line.trim();
    if s.chars().count() >= 40 {
        return false;
    }
    re_is_match(s, r"^[一二三四五六七八九十]、")
}

/// 判断段落是否已完整结束（以句末标点结尾）
fn is_paragraph_end(text: &str) -> bool {
    if text.is_empty() {
        return true;
    }
    let s = text.trim();
    if s.is_empty() {
        return true;
    }
    let last = s.chars().last().unwrap();
    matches!(last, '。' | '！' | '？' | '…' | '」' | '』' | '）' | ')' | '.' | '!' | '?')
}

/// 判断是否为新段落开头
fn is_new_paragraph_start(line: &str) -> bool {
    let s = line.trim();
    if s.is_empty() {
        return false;
    }
    if s.starts_with('（') || s.starts_with('"') || s.starts_with('"') {
        return true;
    }
    if re_is_match(s, r"^[（(]?\d+[）).、]") {
        return true;
    }
    if re_is_match(s, r"^第[一二三四五六七八九十]") {
        return true;
    }
    false
}

fn count_chinese(s: &str) -> usize {
    s.chars().filter(|c| ('\u{4e00}'..='\u{9fff}').contains(c)).count()
}

/// 清理正文行
fn clean_text_line(text: &str) -> String {
    let mut s = clean_page_marks(text);
    s = clean_citation_marks(&s);
    s = clean_e_noise(&s);
    s = re_replace(&s, r"\s*刊载于[^。]{0,150}?第\d+[期号版][^。]*?[。．\.]?\s*$", "");
    s = re_replace(&s, r"\s*刊载于[^。]{0,150}?年\d+月[^。]*?[。．\.]?\s*$", "");
    s = re_replace(&s, r"\s*刊载于[^。]{0,150}?[。．\.]\s*$", "");
    s = clean_extra_spaces(&s);
    s.trim().to_string()
}

/// 清理标题（去末尾点号、点+省略号、数字+字母混合噪声等）
fn clean_title(raw: &str) -> String {
    let mut t = raw.trim().to_string();
    t = t.replace('\u{201c}', "\"").replace('\u{201d}', "\"");
    t = t.replace('\u{2018}', "'").replace('\u{2019}', "'");
    t = re_replace(&t, r"\s+", "");
    // 注意：raw string 中 \" 不是转义，" 会结束字符串，故用 \u{22} 表示双引号
    // 用 \u{ff09} 代替全角 ） 避免 Rust confusables 检查报错
    // Rust regex 不支持 look-behind，改为捕获前缀字符并保留
    t = re_replace(&t, r"([\u4e00-\u9fff\u{22}\u{300d}\u{300f}\u{ff09}])\d*[a-zA-Z]*\d*[a-zA-Z]*\d*$", "$1");
    t = re_replace(&t, r"([\u4e00-\u9fff\u{22}\u{300d}\u{300f}\u{ff09}])\s*[a-zA-Z0-9]{2,}$", "$1");
    t = re_replace(&t, r"([\u4e00-\u9fff\u{22}\u{300d}\u{300f}\u{ff09}])\s*\d{1,5}$", "$1");
    t = re_replace(&t, r"[…·.]+\s*[a-zA-Z0-9.]*\s*$", "");
    t = re_replace(&t, r"[a-zA-Z]{2,}\d*$", "");
    t = re_replace(&t, r"[…·.]+$", "");
    t = re_replace(&t, r"[，,。]+$", "");
    t = re_replace(&t, r"[」\]…]+$", "");
    t = re_replace(&t, r"^目录", "");
    t = re_replace(&t, r"一一(项|个|篇|次|场|步|种|类|份|本|卷|册|章|节)", "一$1");
    t = re_replace(&t, r"\d+[刀人]\s*$", "");
    t = re_replace(&t, r"[…·.，,。e\d]+$", "");
    t.trim().to_string()
}

fn build_html_from_sections(sections: &[Section], title: &str, author: &str, theme: &str, _toc: bool) -> String {
    let css = theme_css(theme);
    let body = make_body(sections);
    let count = sections.iter().filter(|s| !s.title.is_empty()).count();
    // 统计实际段落数（<p> 数量），而非原始行数
    let para_count = body.matches("<p>").count();
    let t = esc(title);
    let a = esc(author);

    let mut h = String::new();
    h.push_str("<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n");
    h.push_str("<meta charset=\"UTF-8\">\n");
    h.push_str("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n");
    h.push_str(&format!("<title>{}</title>\n", t));
    h.push_str("<style>\n");
    h.push_str(&css);
    h.push_str("\n</style>\n</head>\n<body>\n");

    // Reading progress bar
    h.push_str("<div class=\"progress-bar\" id=\"progressBar\"></div>\n");

    // Sidebar toggle button
    h.push_str("<button class=\"sidebar-toggle\" id=\"sidebarToggle\" title=\"\u{5c55}\u{5f00}/\u{6536}\u{8d77}\u{76ee}\u{5f55}\">\n");
    h.push_str("  <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"><path d=\"M3 12h18M3 6h18M3 18h18\"/></svg>\n");
    h.push_str("</button>\n");

    // Sidebar with grouped TOC
    h.push_str("<nav class=\"sidebar\" id=\"sidebar\">\n");
    h.push_str(&format!("  <div class=\"sidebar-header\"><h1>{}</h1><p>{}</p></div>\n", t, a));
    h.push_str(&format!("  <p class=\"sidebar-meta\">{} \u{7bc7} \u{00b7} {} \u{6bb5}</p>\n", count, para_count));
    h.push_str("  <div class=\"sidebar-divider\"></div>\n");
    h.push_str("  <h2>\u{76ee}\u{5f55}</h2>\n");
    h.push_str("  <div class=\"toc-list\">\n");

    // Build grouped TOC: major items get their own group, sub-items are children
    let mut in_group = false;
    let mut idx = 0;
    for s in sections.iter() {
        if !s.title.is_empty() {
            if s.level >= 2 {
                // Sub-item
                if !in_group {
                    // Start a group even without explicit parent
                    h.push_str("    <div class=\"toc-group\">\n");
                    in_group = true;
                }
                h.push_str(&format!("      <a class=\"sub\" href=\"#s{}\">{}</a>\n", idx, esc(&s.title)));
            } else {
                // Major item: close previous group if open, then start new group
                if in_group {
                    h.push_str("    </div>\n");
                }
                h.push_str(&format!("    <div class=\"toc-group\">\n"));
                h.push_str(&format!("      <a class=\"major\" href=\"#s{}\">{}</a>\n", idx, esc(&s.title)));
                in_group = true;
            }
        }
        idx += 1;
    }
    if in_group {
        h.push_str("    </div>\n");
    }

    h.push_str("  </div>\n"); // toc-list
    h.push_str("  <div class=\"sidebar-footer\">Generated by FileTools</div>\n");
    h.push_str("</nav>\n");

    // Back to top button
    h.push_str("<button class=\"back-to-top\" id=\"backToTop\" title=\"\u{56de}\u{5230}\u{9876}\u{90e8}\">\n");
    h.push_str("  <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"><path d=\"M18 15l-6-6-6 6\"/></svg>\n");
    h.push_str("</button>\n");

    // Main content
    h.push_str("<main class=\"main\" id=\"mainContent\">\n");
    h.push_str(&body);
    h.push_str("</main>\n");

    // JavaScript for interactions
    h.push_str("<script>\n");
    h.push_str(&include_js());
    h.push_str("\n</script>\n");

    h.push_str("</body>\n</html>");
    h
}

struct Section { title: String, body: String, level: u8 }

/// 解析正文为多个 Section，参考 rebuild_all_v2.py 的 process_article 思路：
/// - 标题识别：一、二、X、第X章/节/卷、# Heading、Chapter N、已知关键词
/// - 子标题（一、X）作为 h3 嵌入当前 section，不独立成 section
/// - 段落分隔：基于句末标点 + 新段落标志的智能合并
/// - OCR 噪音过滤：页眉、页码、出处注、脚注、参考文献条目
fn parse_sections(content: &str) -> Vec<Section> {
    let mut sections: Vec<Section> = Vec::new();
    let mut current_title = String::new();
    let mut current_body = String::new();
    let mut current_level: u8 = 1;
    let mut current_paragraph: Vec<String> = Vec::new();
    let mut in_references = false;
    let mut in_citation_note = false;

    let flush_paragraph = |paragraph: &mut Vec<String>, body: &mut String| {
        if !paragraph.is_empty() {
            let mut para = paragraph.join(" ");
            para = clean_text_line(&para);
            if !para.is_empty() {
                body.push_str(&format!("<p>{}</p>\n", esc(&para)));
            }
            paragraph.clear();
        }
    };

    for line in content.lines() {
        let raw = line.trim();
        // 噪音行：跳过
        if is_noise_line(raw) {
            continue;
        }
        // 参考文献区域开始：跳过整个区域
        if is_reference_section_start(raw) {
            flush_paragraph(&mut current_paragraph, &mut current_body);
            in_references = true;
            continue;
        }
        if in_references {
            // 参考文献区域内：跳过条目和噪音行；遇到长正文则退出
            if is_reference_entry(raw) || is_noise_line(raw) {
                continue;
            }
            if raw.len() > 15 && count_chinese(raw) >= 5 {
                in_references = false;
            } else {
                continue;
            }
        }
        // 出处注续行模式：跳过被 OCR 拆分的出处注所有续行
        if in_citation_note {
            if raw.is_empty() {
                in_citation_note = false;
                continue;
            }
            if is_paragraph_end(raw) {
                in_citation_note = false;
                continue;
            }
            continue;
        }
        // 出处注：设置续行模式
        if is_citation_note(raw) {
            if !current_paragraph.is_empty() && is_paragraph_end(&current_paragraph[current_paragraph.len() - 1]) {
                flush_paragraph(&mut current_paragraph, &mut current_body);
            }
            in_citation_note = true;
            continue;
        }
        // 跨段出处注
        if raw.starts_with("刊载于") {
            continue;
        }
        // 出处注续行
        if is_citation_note_continuation(raw) {
            continue;
        }
        // 参考文献条目
        if is_reference_entry(raw) {
            continue;
        }
        // 脚注
        if is_footnote(raw) {
            continue;
        }
        // 空行：段落分隔
        if raw.is_empty() {
            if !current_paragraph.is_empty() {
                let para = current_paragraph.join(" ");
                let para = clean_text_line(&para);
                if !para.is_empty() {
                    if is_paragraph_end(&para) {
                        current_body.push_str(&format!("<p>{}</p>\n", esc(&para)));
                        current_paragraph.clear();
                    } else {
                        current_paragraph.clear();
                        current_paragraph.push(para);
                    }
                } else {
                    current_paragraph.clear();
                }
            }
            continue;
        }
        // 标题识别
        if is_heading(raw) {
            // 输出当前 section
            flush_paragraph(&mut current_paragraph, &mut current_body);
            if !current_body.is_empty() || !current_title.is_empty() {
                sections.push(Section {
                    title: current_title.clone(),
                    body: current_body.clone(),
                    level: current_level,
                });
                current_body.clear();
            }
            // 清理标题
            let cleaned = clean_title(raw);
            current_title = if cleaned.is_empty() { raw.to_string() } else { cleaned };
            current_level = if is_sub_heading(raw) { 2 } else { 1 };
            in_references = false;
            in_citation_note = false;
            continue;
        }
        // h3 子标题：嵌入当前 section，不独立成 section
        if is_h3_title(raw) {
            flush_paragraph(&mut current_paragraph, &mut current_body);
            current_body.push_str(&format!("<h3>{}</h3>\n", esc(raw)));
            continue;
        }
        // 段落合并逻辑
        // 如果当前段落未完成（不以句末标点结尾），且新行不是新段落开头，则合并
        if !current_paragraph.is_empty() && !is_paragraph_end(&current_paragraph[current_paragraph.len() - 1]) {
            if !is_new_paragraph_start(raw) {
                current_paragraph.push(raw.to_string());
                continue;
            } else {
                // 新段落开始，先输出未完成的暂存段落
                let para = current_paragraph.join(" ");
                let para = clean_text_line(&para);
                if !para.is_empty() {
                    current_body.push_str(&format!("<p>{}</p>\n", esc(&para)));
                }
                current_paragraph.clear();
            }
        }
        current_paragraph.push(raw.to_string());
    }
    // 收尾
    flush_paragraph(&mut current_paragraph, &mut current_body);
    if !current_body.is_empty() || !current_title.is_empty() {
        sections.push(Section {
            title: current_title,
            body: current_body,
            level: current_level,
        });
    }
    // 空内容兜底
    if sections.is_empty() && !content.is_empty() {
        let body: String = content
            .lines()
            .filter(|l| !l.trim().is_empty())
            .map(|l| format!("<p>{}</p>\n", esc(l.trim())))
            .collect();
        sections.push(Section { title: String::new(), body, level: 1 });
    }
    sections
}

fn is_heading(line: &str) -> bool {
    if line.is_empty() || line.len() > 60 { return false; }
    if line.starts_with("# ") { return true; }
    if line.starts_with("Chapter ") || line.starts_with("CHAPTER ") { return true; }
    if line.starts_with("\u{7b2c}") && (line.contains("\u{7ae0}") || line.contains("\u{8282}") || line.contains("\u{5377}")) { return true; }
    let cn_nums = ["\u{4e00}\u{3001}","\u{4e8c}\u{3001}","\u{4e09}\u{3001}","\u{56db}\u{3001}","\u{4e94}\u{3001}","\u{516d}\u{3001}","\u{4e03}\u{3001}","\u{516b}\u{3001}","\u{4e5d}\u{3001}","\u{5341}\u{3001}"];
    for p in &cn_nums { if line.starts_with(p) { return true; } }
    let known = ["\u{7f16}\u{8f91}\u{8bf4}\u{660e}","\u{5185}\u{5bb9}\u{7b80}\u{4ecb}","\u{5de5}\u{7a0b}\u{63a7}\u{5236}\u{8bba}","\u{8bba}\u{6280}\u{672f}\u{79d1}\u{5b66}","\u{6211}\u{56fd}\u{519c}\u{7528}\u{52a8}\u{529b}\u{95ee}\u{9898}","\u{56de}\u{56fd}\u{7684}\u{611f}\u{53d7}","\u{53c2}\u{8003}\u{6587}\u{732e}","\u{4e66}\u{4fe1}"];
    for title in &known { if line == *title || line.starts_with(title) { return true; } }
    false
}

/// Sub-headings: 一、, 二、, ... 十、 (these are children under a major article title)
fn is_sub_heading(line: &str) -> bool {
    let cn_nums = ["\u{4e00}\u{3001}","\u{4e8c}\u{3001}","\u{4e09}\u{3001}","\u{56db}\u{3001}","\u{4e94}\u{3001}","\u{516d}\u{3001}","\u{4e03}\u{3001}","\u{516b}\u{3001}","\u{4e5d}\u{3001}","\u{5341}\u{3001}"];
    for p in &cn_nums { if line.starts_with(p) { return true; } }
    false
}

fn make_body(sections: &[Section]) -> String {
    let mut h = String::new();
    let mut idx = 0;
    for s in sections.iter() {
        if !s.title.is_empty() {
            let tag = if s.level >= 2 { "h3" } else { "h2" };
            h.push_str(&format!("<section id=\"s{}\" class=\"level-{}\"><{}>{}</{}>\n", idx, s.level, tag, esc(&s.title), tag));
        } else {
            h.push_str("<section>\n");
        }
        h.push_str(&s.body);
        h.push_str("</section>\n");
        idx += 1;
    }
    h
}

fn esc(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

/// Find a headless browser executable (Chrome preferred for screenshots)
fn find_browser() -> Result<PathBuf, String> {
    let candidates = [
        // Chrome (more reliable for headless screenshots)
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        // Edge
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        // Brave
        "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
    ];
    for c in &candidates {
        if std::path::Path::new(c).exists() {
            return Ok(PathBuf::from(c));
        }
    }
    // Try PATH
    for name in &["msedge", "edge", "chrome", "chromium", "brave"] {
        if let Ok(output) = hide_console(Command::new("where")).arg(name).output() {
            if output.status.success() {
                let path = String::from_utf8_lossy(&output.stdout).trim().lines().next().unwrap_or("").to_string();
                if !path.is_empty() {
                    return Ok(PathBuf::from(path));
                }
            }
        }
    }
    Err("未找到浏览器(Edge/Chrome/Brave)，请安装后重试".into())
}

/// URL-encode a file path for use in file:// URLs（完整百分号编码，处理中文和特殊字符）
fn file_url(path: &std::path::Path) -> String {
    let abs = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let s = abs.to_string_lossy().to_string();
    // 去除 Windows UNC 前缀（\\?\ 或 \\?\UNC\）
    let clean = if s.starts_with("\\\\?\\UNC\\") {
        s[8..].replacen(':', "", 1)
    } else if s.starts_with("\\\\?\\") {
        s[4..].to_string()
    } else {
        s
    };
    let forward = clean.replace('\\', "/");
    // 对除安全字符 [A-Za-z0-9-._~/] 外的所有字节做百分号编码
    let mut encoded = String::new();
    for ch in forward.chars() {
        if ch.is_ascii_alphanumeric() || ch == '-' || ch == '.' || ch == '_' || ch == '~' || ch == '/' {
            encoded.push(ch);
        } else {
            for b in ch.to_string().as_bytes() {
                encoded.push_str(&format!("%{:02X}", b));
            }
        }
    }
    format!("file:///{}", encoded)
}

#[tauri::command]
pub fn webpage_to_pdf(
    input_path: String,
    output_path: String,
) -> Result<String, String> {
    let browser = find_browser()?;
    let input = std::fs::canonicalize(&input_path)
        .map_err(|e| format!("Input not found: {}", e))?;
    let abs_output = crate::tools::abs_path(&output_path);
    let output_dir = std::path::Path::new(&abs_output).parent()
        .ok_or("Invalid output path")?;
    std::fs::create_dir_all(output_dir).map_err(|e| format!("Create dir failed: {}", e))?;

    let url = file_url(&input);
    let status = hide_console(Command::new(&browser))
        .args([
            "--headless=new", "--disable-gpu", "--no-sandbox",
            "--disable-software-rasterizer",
            "--disable-javascript",
            &format!("--print-to-pdf={}", abs_output.replace('\\', "/")),
            &url,
        ])
        .status()
        .map_err(|e| format!("Browser launch failed: {}", e))?;
    if status.success() && std::path::Path::new(&abs_output).exists() {
        Ok(format!("Done: {}", abs_output))
    } else if !std::path::Path::new(&abs_output).exists() {
        Err("PDF conversion failed: output file not created".into())
    } else {
        Err("PDF conversion failed".into())
    }
}

#[tauri::command]
pub fn html_to_image(
    input_path: String,
    output_path: String,
    width: Option<u32>,
    height: Option<u32>,
) -> Result<String, String> {
    let browser = find_browser()?;
    let input = std::fs::canonicalize(&input_path)
        .map_err(|e| format!("Input not found: {}", e))?;
    let abs_output = crate::tools::abs_path(&output_path);
    let output_dir = std::path::Path::new(&abs_output).parent()
        .ok_or("Invalid output path")?;
    std::fs::create_dir_all(output_dir).map_err(|e| format!("Create dir failed: {}", e))?;

    let w = width.unwrap_or(1200);
    let h = height.unwrap_or(800);
    let url = file_url(&input);

    let status = hide_console(Command::new(&browser))
        .args([
            "--headless=new", "--disable-gpu", "--no-sandbox",
            "--disable-software-rasterizer",
            "--disable-javascript",
            &format!("--window-size={},{}", w, h),
            &format!("--screenshot={}", abs_output.replace('\\', "/")),
            &url,
        ])
        .status()
        .map_err(|e| format!("Browser launch failed: {}", e))?;
    if status.success() && std::path::Path::new(&abs_output).exists() {
        Ok(format!("Done: {}", abs_output))
    } else if !std::path::Path::new(&abs_output).exists() {
        Err("Screenshot failed: output file not created".into())
    } else {
        Err("Screenshot failed".into())
    }
}

/// HTML 转视频（Chrome 截图序列 + ffmpeg 合成）
///
/// 参数：
/// - input_path: HTML 文件路径
/// - output_path: 输出视频路径（mp4）
/// - duration_sec: 每页停留秒数
/// - width: 视频宽度
/// - height: 视频高度
/// - audio_path: 可选背景音频路径（空字符串表示无音频）
#[tauri::command]
pub fn html_to_video(
    input_path: String,
    output_path: String,
    duration_sec: f64,
    width: Option<u32>,
    height: Option<u32>,
    audio_path: String,
) -> Result<String, String> {
    // 用 Playwright 录制 HTML 渲染过程为视频（动态模式，支持 CSS 动画、JS 交互）
    let script_path = find_python_script("html_to_video.py")
        .ok_or_else(|| "找不到 html_to_video.py 脚本".to_string())?;

    let w = width.unwrap_or(1920).to_string();
    let h = height.unwrap_or(1080).to_string();
    let dur = duration_sec.to_string();

    let mut args = vec![
        input_path.as_str(),
        output_path.as_str(),
        dur.as_str(),
        w.as_str(),
        h.as_str(),
    ];
    if !audio_path.is_empty() {
        args.push(audio_path.as_str());
    }

    crate::tools::execute_python(script_path.as_str(), &args)?;
    Ok(format!("Video generated: {}", output_path))
}

/// 查找 Python 脚本（在 bundled scripts 目录或开发环境）
fn find_python_script(name: &str) -> Option<String> {
    // 1. 生产环境：可执行文件同级 scripts/ 目录
    if let Ok(exe) = std::env::current_exe() {
        let p = exe.parent()?.join("scripts").join(name);
        if p.exists() {
            return Some(p.to_string_lossy().to_string());
        }
    }
    // 2. 开发环境：tools-bundle/packed/python/scripts/
    let dev = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("tools-bundle")
        .join("packed")
        .join("python")
        .join("scripts")
        .join(name);
    if dev.exists() {
        return Some(dev.to_string_lossy().to_string());
    }
    None
}

/// 多个 HTML/图片合成视频幻灯片
///
/// 参数：
/// - input_paths: HTML/图片文件路径列表
/// - output_path: 输出视频路径
/// - duration_sec: 每页停留秒数
/// - width: 视频宽度
/// - height: 视频高度
/// - audio_path: 可选背景音频
#[tauri::command]
pub fn slides_to_video(
    input_paths: Vec<String>,
    output_path: String,
    duration_sec: f64,
    width: Option<u32>,
    height: Option<u32>,
    audio_path: String,
) -> Result<String, String> {
    if input_paths.is_empty() {
        return Err("No input files".into());
    }

    let w = width.unwrap_or(1920);
    let h = height.unwrap_or(1080);
    let browser = find_browser().ok();

    let temp_dir = tempfile::tempdir().map_err(|e| format!("Create temp dir failed: {}", e))?;

    // 为每个输入生成 PNG 帧
    let mut frame_paths: Vec<String> = Vec::new();
    for (i, input) in input_paths.iter().enumerate() {
        let frame_path = temp_dir.path().join(format!("frame_{:04}.png", i));
        let ext = std::path::Path::new(input)
            .extension()
            .map(|e| e.to_string_lossy().to_lowercase())
            .unwrap_or_default();

        if ext == "html" || ext == "htm" {
            // HTML 文件：用 Chrome 截图
            if let Some(ref browser) = browser {
                let input_canonical = std::fs::canonicalize(input)
                    .map_err(|e| format!("Input not found: {}", e))?;
                let url = file_url(&input_canonical);
                let status = hide_console(Command::new(browser))
                    .args([
                        "--headless=new", "--disable-gpu", "--no-sandbox",
                        "--disable-software-rasterizer",
                        "--disable-javascript",
                        &format!("--window-size={},{}", w, h),
                        &format!("--screenshot={}", frame_path.to_string_lossy().replace('\\', "/")),
                        &url,
                    ])
                    .status()
                    .map_err(|e| format!("Browser launch failed: {}", e))?;
                if !status.success() {
                    return Err(format!("Screenshot failed for: {}", input));
                }
                frame_paths.push(frame_path.to_string_lossy().replace('\\', "/"));
            } else {
                return Err("No browser found for HTML screenshot".into());
            }
        } else {
            // 图片文件：直接复制（ffmpeg 会缩放）
            std::fs::copy(input, &frame_path)
                .map_err(|e| format!("Copy image failed: {}", e))?;
            frame_paths.push(frame_path.to_string_lossy().replace('\\', "/"));
        }
    }

    // 创建 ffmpeg concat 输入列表
    let list_path = temp_dir.path().join("frames.txt");
    let list_content: String = frame_paths.iter()
        .map(|p| format!("file '{}'", p.replace('\'', "'\\''")))
        .collect::<Vec<_>>()
        .join("\n");
    std::fs::write(&list_path, &list_content)
        .map_err(|e| format!("Write list failed: {}", e))?;

    let output_dir = std::path::Path::new(&output_path).parent()
        .ok_or("Invalid output path")?;
    std::fs::create_dir_all(output_dir).map_err(|e| format!("Create dir failed: {}", e))?;

    // 用 ffmpeg 合成视频
    let fps_str = format!("{:.2}", 1.0 / duration_sec);
    let scale_filter = format!("scale={}:{},pad={}:{}:(ow-iw)/2:(oh-ih)/2:black", w, h, w, h);

    if audio_path.is_empty() {
        crate::tools::execute_ffmpeg(&[
            "-y", "-safe", "0",
            "-f", "concat", "-i", list_path.to_string_lossy().as_ref(),
            "-vf", &scale_filter,
            "-r", &fps_str,
            "-c:v", "libx264", "-preset", "fast",
            "-pix_fmt", "yuv420p",
            &output_path,
        ])?;
    } else {
        crate::tools::execute_ffmpeg(&[
            "-y", "-safe", "0",
            "-f", "concat", "-i", list_path.to_string_lossy().as_ref(),
            "-i", &audio_path,
            "-vf", &scale_filter,
            "-r", &fps_str,
            "-c:v", "libx264", "-preset", "fast",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k",
            "-shortest",
            &output_path,
        ])?;
    }

    Ok(format!("Slides video generated: {} ({} frames)", output_path, frame_paths.len()))
}

/// HTML 压缩：移除注释、空白、可选闭合标签等，减小文件体积
///
/// 参数：
/// - input_path: 输入 HTML 文件路径
/// - output_path: 输出 HTML 文件路径
/// - preserve_comments: 是否保留注释（默认 false 移除所有注释）
#[tauri::command]
pub fn html_minify(
    input_path: String,
    output_path: String,
    preserve_comments: bool,
) -> Result<String, String> {
    let content = fs::read_to_string(&input_path)
        .map_err(|e| format!("Read failed: {}", e))?;

    let mut out = content;

    if !preserve_comments {
        // 移除 HTML 注释（条件注释 <!--[if IE]>...<![endif]--> 现代浏览器已不需要，一并移除）
        out = re_replace(&out, r"<!--[\s\S]*?-->", "");
    }

    // 移除 <script> 和 <style> 标签内的注释
    out = re_replace(&out, r"(?s)(<script[^>]*>)//[\s\S]*?$", "$1");
    out = re_replace(&out, r"(?s)/\*[\s\S]*?\*/", "");

    // 折叠连续空白为单个空格（不在 <pre>、<textarea>、<script>、<style> 内）
    // 简化：先按行处理
    let mut in_pre = false;
    let mut in_script = false;
    let mut in_style = false;
    let mut result = Vec::with_capacity(out.len());
    for line in out.lines() {
        let trimmed = line.trim();
        if re_is_match(trimmed, r"(?i)<pre[^>]*>") { in_pre = true; }
        if re_is_match(trimmed, r"(?i)<script[^>]*>") { in_script = true; }
        if re_is_match(trimmed, r"(?i)<style[^>]*>") { in_style = true; }

        if in_pre || in_script || in_style {
            result.push(line.to_string());
        } else {
            if !trimmed.is_empty() {
                result.push(trimmed.to_string());
            }
        }

        if re_is_match(trimmed, r"(?i)</pre>") { in_pre = false; }
        if re_is_match(trimmed, r"(?i)</script>") { in_script = false; }
        if re_is_match(trimmed, r"(?i)</style>") { in_style = false; }
    }
    let mut out = result.join("\n");

    // 移除标签间的空白（> < 之间）
    out = re_replace(&out, r">\s+<", "><");
    // 移除行尾空白
    out = re_replace(&out, r"[ \t]+$", "");
    // 多个空行折叠为单个换行
    out = re_replace(&out, r"\n{2,}", "\n");

    fs::write(&output_path, out)
        .map_err(|e| format!("Write failed: {}", e))?;
    Ok(format!("Done: {}", output_path))
}

/// HTML 美化：规范化缩进、换行，提升可读性
///
/// 参数：
/// - input_path: 输入 HTML 文件路径
/// - output_path: 输出 HTML 文件路径
/// - indent_size: 缩进空格数（默认 2）
#[tauri::command]
pub fn html_beautify(
    input_path: String,
    output_path: String,
    indent_size: u32,
) -> Result<String, String> {
    let content = fs::read_to_string(&input_path)
        .map_err(|e| format!("Read failed: {}", e))?;
    let indent_size = if indent_size == 0 { 2 } else { indent_size.min(8) } as usize;
    let indent_str = " ".repeat(indent_size);

    let mut out = String::with_capacity(content.len());
    let mut depth: usize = 0;

    // 简单 HTML 美化器：基于标签匹配做缩进
    // 不处理 <pre>、<textarea> 内容
    let mut in_pre = false;
    let mut in_script = false;
    let mut in_style = false;

    // 先把 < 和 > 之间的内容拆分成 token 序列
    // 简化处理：按 < > 切分
    let tokens = tokenize_html(&content);

    for token in &tokens {
        match token {
            HtmlToken::OpenTag(name) => {
                if name.eq_ignore_ascii_case("pre") { in_pre = true; }
                if name.eq_ignore_ascii_case("script") { in_script = true; }
                if name.eq_ignore_ascii_case("style") { in_style = true; }
                if in_pre || in_script || in_style {
                    out.push_str(&format!("<{}>", name));
                } else {
                    if !out.is_empty() && !out.ends_with('\n') { out.push('\n'); }
                    for _ in 0..depth { out.push_str(&indent_str); }
                    out.push_str(&format!("<{}>", name));
                    depth += 1;
                }
            }
            HtmlToken::CloseTag(name) => {
                if depth > 0 { depth -= 1; }
                if !out.is_empty() && !out.ends_with('\n') { out.push('\n'); }
                for _ in 0..depth { out.push_str(&indent_str); }
                out.push_str(&format!("</{}>", name));
                if name.eq_ignore_ascii_case("pre") { in_pre = false; }
                if name.eq_ignore_ascii_case("script") { in_script = false; }
                if name.eq_ignore_ascii_case("style") { in_style = false; }
            }
            HtmlToken::SelfCloseTag(name) => {
                if !out.is_empty() && !out.ends_with('\n') { out.push('\n'); }
                for _ in 0..depth { out.push_str(&indent_str); }
                out.push_str(&format!("<{} />", name));
            }
            HtmlToken::Text(text) => {
                let trimmed = text.trim();
                if !trimmed.is_empty() {
                    if in_pre || in_script || in_style {
                        out.push_str(text);
                    } else {
                        if !out.is_empty() && !out.ends_with('\n') { out.push('\n'); }
                        for _ in 0..depth { out.push_str(&indent_str); }
                        out.push_str(trimmed);
                    }
                }
            }
            HtmlToken::Doctype => {
                out.push_str("<!DOCTYPE html>");
            }
            HtmlToken::Comment(text) => {
                if !out.is_empty() && !out.ends_with('\n') { out.push('\n'); }
                for _ in 0..depth { out.push_str(&indent_str); }
                out.push_str(&format!("<!--{}-->", text));
            }
        }
    }

    // 清理多余空行
    out = re_replace(&out, r"\n{3,}", "\n\n");

    fs::write(&output_path, out)
        .map_err(|e| format!("Write failed: {}", e))?;
    Ok(format!("Done: {}", output_path))
}

enum HtmlToken {
    OpenTag(String),
    CloseTag(String),
    SelfCloseTag(String),
    Text(String),
    Doctype,
    Comment(String),
}

/// 简单 HTML 词法分析：把 HTML 切分为标签和文本 token
fn tokenize_html(html: &str) -> Vec<HtmlToken> {
    let mut tokens = Vec::new();
    let bytes = html.as_bytes();
    let mut i = 0;
    let n = bytes.len();

    while i < n {
        if bytes[i] == b'<' {
            // 检查类型：注释、doctype、闭合标签、自闭合标签、开始标签
            if html[i..].starts_with("<!--") {
                if let Some(end) = html[i + 4..].find("-->") {
                    let comment = &html[i + 4..i + 4 + end];
                    tokens.push(HtmlToken::Comment(comment.to_string()));
                    i = i + 4 + end + 3;
                    continue;
                }
            }
            if html[i..].to_lowercase().starts_with("<!doctype") {
                if let Some(end) = html[i..].find('>') {
                    tokens.push(HtmlToken::Doctype);
                    i = i + end + 1;
                    continue;
                }
            }
            if let Some(end) = html[i..].find('>') {
                let tag_content = &html[i + 1..i + end];
                let tag_trim = tag_content.trim();
                if tag_trim.starts_with('/') {
                    // 闭合标签 </name>
                    let name = tag_trim[1..].split_whitespace().next().unwrap_or("").to_string();
                    if !name.is_empty() {
                        tokens.push(HtmlToken::CloseTag(name));
                    }
                } else {
                    // 开始标签或自闭合标签
                    let self_closed = tag_trim.ends_with('/');
                    let inner = if self_closed {
                        tag_trim.trim_end_matches('/')
                    } else {
                        tag_trim
                    };
                    let name = inner.split_whitespace().next().unwrap_or("").to_string();
                    if !name.is_empty() {
                        if self_closed {
                            tokens.push(HtmlToken::SelfCloseTag(name));
                        } else {
                            tokens.push(HtmlToken::OpenTag(name));
                        }
                    }
                }
                i = i + end + 1;
                continue;
            }
        }
        // 文本：从当前位置到下一个 < 或末尾
        let next_lt = html[i..].find('<').map(|p| i + p).unwrap_or(n);
        let text = &html[i..next_lt];
        if !text.trim().is_empty() {
            tokens.push(HtmlToken::Text(text.to_string()));
        }
        i = next_lt;
    }
    tokens
}

fn include_js() -> String {
    let mut js = String::new();
    js.push_str("(function(){\n");
    js.push_str("  var sb = document.getElementById(\"sidebar\");\n");
    js.push_str("  var tg = document.getElementById(\"sidebarToggle\");\n");
    js.push_str("  var main = document.getElementById(\"mainContent\");\n");
    // Sidebar toggle
    js.push_str("  tg.addEventListener(\"click\", function(){\n");
    js.push_str("    sb.classList.toggle(\"collapsed\");\n");
    js.push_str("    main.classList.toggle(\"sidebar-collapsed\");\n");
    js.push_str("    tg.classList.toggle(\"shifted\");\n");
    js.push_str("  });\n");
    // Reading progress bar
    js.push_str("  var bar = document.getElementById(\"progressBar\");\n");
    js.push_str("  main.addEventListener(\"scroll\", function(){\n");
    js.push_str("    var h = main.scrollHeight - main.clientHeight;\n");
    js.push_str("    var pct = h > 0 ? (main.scrollTop / h) * 100 : 0;\n");
    js.push_str("    bar.style.width = pct + \"%\";\n");
    js.push_str("  });\n");
    // Back to top
    js.push_str("  var btt = document.getElementById(\"backToTop\");\n");
    js.push_str("  main.addEventListener(\"scroll\", function(){\n");
    js.push_str("    if (main.scrollTop > 400) { btt.classList.add(\"visible\"); }\n");
    js.push_str("    else { btt.classList.remove(\"visible\"); }\n");
    js.push_str("  });\n");
    js.push_str("  btt.addEventListener(\"click\", function(){\n");
    js.push_str("    main.scrollTo({top:0, behavior:\"smooth\"});\n");
    js.push_str("  });\n");
    // Scroll spy
    js.push_str("  var allTocLinks = sb.querySelectorAll(\"a.major, a.sub\");\n");
    js.push_str("  var sections = main.querySelectorAll(\"section[id]\");\n");
    js.push_str("  var observer = new IntersectionObserver(function(entries){\n");
    js.push_str("    entries.forEach(function(e){\n");
    js.push_str("      if (e.isIntersecting) {\n");
    js.push_str("        var id = e.target.getAttribute(\"id\");\n");
    js.push_str("        allTocLinks.forEach(function(l){ l.classList.remove(\"active\"); });\n");
    js.push_str("        var active = sb.querySelector(\"a[href=\\\"\" + id + \"\\\"]\");\n");
    js.push_str("        if (active) {\n");
    js.push_str("          active.classList.add(\"active\");\n");
    js.push_str("          var linkTop = active.offsetTop - sb.offsetTop;\n");
    js.push_str("          var linkH = active.offsetHeight;\n");
    js.push_str("          var sbScroll = sb.scrollTop;\n");
    js.push_str("          var sbH = sb.clientHeight;\n");
    js.push_str("          if (linkTop < sbScroll + 80) { sb.scrollTop = linkTop - 40; }\n");
    js.push_str("          else if (linkTop + linkH > sbScroll + sbH - 40) { sb.scrollTop = linkTop - sbH + linkH + 40; }\n");
    js.push_str("        }\n");
    js.push_str("      }\n");
    js.push_str("    });\n");
    js.push_str("  }, { root: main, rootMargin: \"-10% 0px -80% 0px\", threshold: 0 });\n");
    js.push_str("  sections.forEach(function(s){ observer.observe(s); });\n");
    // TOC group toggle: click on a.major toggles its children visibility
    js.push_str("  sb.querySelectorAll(\".toc-group\").forEach(function(g){\n");
    js.push_str("    var major = g.querySelector(\"a.major\");\n");
    js.push_str("    var subs = g.querySelectorAll(\"a.sub\");\n");
    js.push_str("    if (major && subs.length > 0) {\n");
    js.push_str("      major.style.cursor = \"pointer\";\n");
    js.push_str("      major.addEventListener(\"click\", function(ev){\n");
    js.push_str("        var hidden = subs[0].style.display === \"none\";\n");
    js.push_str("        subs.forEach(function(s){ s.style.display = hidden ? \"\" : \"none\"; });\n");
    js.push_str("        g.classList.toggle(\"collapsed\");\n");
    js.push_str("      });\n");
    js.push_str("    }\n");
    js.push_str("  });\n");
    js.push_str("})();\n");
    js
}

fn theme_css(theme: &str) -> String {
    let base = "\
@import url('https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700;900&family=Noto+Sans+SC:wght@300;400;500;700&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
body{display:flex;min-height:100vh;font-size:15px;overflow:hidden;position:relative}

/* Progress bar */
.progress-bar{position:fixed;top:0;left:0;height:3px;width:0;z-index:100;transition:width .15s linear;border-radius:0 2px 2px 0}

/* Sidebar toggle button */
.sidebar-toggle{position:fixed;top:14px;left:10px;z-index:20;width:34px;height:34px;border:none;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .3s ease;opacity:.4}
.sidebar-toggle:hover{opacity:.9;transform:scale(1.08)}
.sidebar-toggle.shifted{left:10px}

/* Sidebar */
.sidebar{width:320px;padding:28px 0 24px;position:fixed;top:0;left:0;height:100vh;overflow-y:auto;flex-shrink:0;z-index:10;transition:transform .35s cubic-bezier(.4,0,.2,1)}
.sidebar::-webkit-scrollbar{width:3px}
.sidebar::-webkit-scrollbar-thumb{border-radius:3px}
.sidebar.collapsed{transform:translateX(-100%)}
.sidebar-header{padding:0 24px 16px}
.sidebar-header h1{font-size:1.15em;font-weight:700;margin-bottom:4px;line-height:1.4}
.sidebar-header p{font-size:.8em;opacity:.5;letter-spacing:.06em}
.sidebar-meta{padding:0 24px 12px;font-size:.72em;opacity:.35}
.sidebar-divider{height:1px;margin:0 24px 14px;opacity:.1}

/* TOC */
.toc-list{padding:0 12px}
.toc-group{margin-bottom:2px}
.toc-group a.major{display:block;padding:10px 14px;text-decoration:none;font-size:.9em;font-weight:600;border-radius:6px;border-left:3px solid transparent;transition:all .15s ease;line-height:1.4;letter-spacing:.02em}
.toc-group a.major:hover{padding-left:18px}
.toc-group a.major.active{padding-left:18px}
.toc-group a.major::after{content:'\\25B8';float:right;transition:transform .2s ease;font-size:.7em;margin-top:3px;opacity:.4}
.toc-group.collapsed a.major::after{transform:rotate(-90deg)}
.toc-group a.sub{display:block;padding:5px 14px 5px 32px;text-decoration:none;font-size:.8em;border-radius:5px;border-left:2px solid transparent;transition:all .15s ease;line-height:1.5}
.toc-group a.sub:hover{padding-left:36px}
.toc-group a.sub.active{padding-left:36px}
.toc-group a.sub::before{content:'';display:inline-block;width:4px;height:4px;border-radius:50%;margin-right:8px;vertical-align:middle;opacity:.4}

.sidebar-footer{padding:16px 24px;margin-top:auto;font-size:.65em;opacity:.2}

/* Main content */
.main{flex:1;margin-left:320px;padding:44px 72px 80px;height:100vh;overflow-y:auto;transition:margin-left .35s cubic-bezier(.4,0,.2,1)}
.main.sidebar-collapsed{margin-left:0}

/* Sections */
section{margin-bottom:40px;padding-bottom:28px;border-bottom:1px solid rgba(0,0,0,.06)}
section:last-child{border-bottom:none}
h2{font-size:1.4em;font-weight:700;margin:0 0 18px;letter-spacing:.06em;position:relative;padding-bottom:10px}
h2::after{content:'';position:absolute;bottom:0;left:0;width:40px;height:3px;border-radius:2px}
h3{font-size:1.05em;font-weight:600;margin:0 0 14px;letter-spacing:.03em}
p{margin-bottom:14px;text-indent:2em;text-align:justify;hyphens:auto;line-height:1.9;font-size:1em}
strong{font-weight:700}
blockquote{margin:18px 0;padding:14px 18px;border-left:4px solid;font-style:italic;opacity:.85;font-size:.92em;border-radius:0 6px 6px 0}

/* Back to top */
.back-to-top{position:fixed;bottom:28px;right:28px;z-index:20;width:40px;height:40px;border:none;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:0;transform:translateY(10px);transition:all .3s ease;pointer-events:none}
.back-to-top.visible{opacity:.65;pointer-events:auto}
.back-to-top:hover{opacity:1;transform:translateY(0) scale(1.08)}

/* Responsive */
@media(max-width:900px){
  .sidebar{display:none}
  .main{margin-left:0;padding:28px 20px 60px;height:100vh}
  .sidebar-toggle{display:none}
}
";

    match theme {
        "dark" => format!("{}{}", base, "\
.progress-bar{background:linear-gradient(90deg,#818cf8,#c084fc)}
.sidebar-toggle{color:#94a3b8;background:rgba(255,255,255,.06)}
.sidebar-toggle:hover{background:rgba(255,255,255,.1)}
body{background:#0c0f1a;color:#c8d2e0;font-family:'Noto Sans SC',system-ui,sans-serif}
.sidebar{background:#0f1629;border-right:1px solid rgba(255,255,255,.06)}
.sidebar::-webkit-scrollbar-thumb{background:rgba(129,140,248,.15)}
.sidebar-header h1{color:#e2e8f0}
.sidebar-header p{color:#64748b}
.sidebar-meta{color:#475569}
.sidebar-divider{background:rgba(129,140,248,.12)}
.toc-group a.major{color:#c8d6e5}
.toc-group a.major:hover{background:rgba(129,140,248,.08)}
.toc-group a.major.active{background:rgba(129,140,248,.12);color:#fff;border-left-color:#818cf8}
.toc-group a.sub{color:#64748b}
.toc-group a.sub::before{background:#818cf8}
.toc-group a.sub:hover{background:rgba(129,140,248,.06);color:#94a3b8}
.toc-group a.sub.active{background:rgba(129,140,248,.1);color:#c8d2e0;border-left-color:#818cf8}
.sidebar-footer{color:#334155}
.main{background:#0c0f1a}
.back-to-top{background:rgba(129,140,248,.12);color:#a5b4fc}
.back-to-top:hover{background:rgba(129,140,248,.22)}
section{border-bottom-color:rgba(255,255,255,.04)}
h2{color:#e2e8f0}h2::after{background:linear-gradient(90deg,#818cf8,#c084fc)}
h3{color:#cbd5e1}
p{color:#b0bec5}
blockquote{border-color:#818cf8;color:#94a3b8;background:rgba(129,140,248,.04)}
"),

        "academic" => format!("{}{}", base, "\
.progress-bar{background:linear-gradient(90deg,#8b6914,#b8960a)}
.sidebar-toggle{color:#7a5230;background:rgba(139,105,20,.06)}
.sidebar-toggle:hover{background:rgba(139,105,20,.1)}
body{background:linear-gradient(135deg,#fdf8ef 0%,#f5edd6 50%,#f0e8d0 100%);color:#2c1810;font-family:'Noto Serif SC','Source Han Serif SC','SimSun',serif}
.sidebar{background:rgba(139,105,20,.03);border-right:1px solid rgba(139,105,20,.1)}
.sidebar::-webkit-scrollbar-thumb{background:rgba(139,105,20,.12)}
.sidebar-header h1{color:#5c3310}
.sidebar-header p{color:#8b6914}
.sidebar-meta{color:#a0845c}
.sidebar-divider{background:rgba(139,105,20,.12)}
.toc-group a.major{color:#5c3310}
.toc-group a.major:hover{background:rgba(139,105,20,.06)}
.toc-group a.major.active{background:rgba(139,105,20,.1);border-left-color:#8b6914}
.toc-group a.sub{color:#7a5230}
.toc-group a.sub::before{background:#8b6914}
.toc-group a.sub:hover{background:rgba(139,105,20,.05);color:#5c3310}
.toc-group a.sub.active{background:rgba(139,105,20,.08);border-left-color:#8b6914}
.sidebar-footer{color:#a0845c}
.main{background:transparent}
.back-to-top{background:rgba(139,105,20,.08);color:#8b6914}
.back-to-top:hover{background:rgba(139,105,20,.15)}
section{border-bottom-color:rgba(139,105,20,.06)}
h2{color:#5c3310}h2::after{background:linear-gradient(90deg,#8b6914,rgba(139,105,20,.3),transparent)}
h3{color:#7a5230}p{color:#3d2b1f;text-indent:2.4em;line-height:2.1}
blockquote{border-color:#8b6914;color:#5c3310;background:rgba(139,105,20,.03)}
"),

        "vintage" => format!("{}{}", base, "\
.progress-bar{background:linear-gradient(90deg,#b4783c,#d4a060)}
.sidebar-toggle{color:#7a5a30;background:rgba(180,120,60,.06)}
.sidebar-toggle:hover{background:rgba(180,120,60,.1)}
body{background:linear-gradient(135deg,#f5ede4 0%,#efe4d6 50%,#e8dbc8 100%);color:#2d2418;font-family:'Noto Serif SC','STSong','FangSong',serif;line-height:2.1}
.sidebar{background:rgba(180,120,60,.03);border-right:1px solid rgba(180,120,60,.1)}
.sidebar::-webkit-scrollbar-thumb{background:rgba(180,120,60,.12)}
.sidebar-header h1{color:#5a3e1b}
.sidebar-header p{color:#8b6914}
.sidebar-meta{color:#a08060}
.sidebar-divider{background:rgba(180,120,60,.12)}
.toc-group a.major{color:#5a3e1b}
.toc-group a.major:hover{background:rgba(180,120,60,.06)}
.toc-group a.major.active{background:rgba(180,120,60,.1);border-left-color:#b4783c}
.toc-group a.sub{color:#7a5a30}
.toc-group a.sub::before{background:#b4783c}
.toc-group a.sub:hover{background:rgba(180,120,60,.05);color:#5a3e1b}
.toc-group a.sub.active{background:rgba(180,120,60,.08);border-left-color:#b4783c}
.sidebar-footer{color:#a08060}
.main{background:transparent}
.back-to-top{background:rgba(180,120,60,.08);color:#7a5a30}
.back-to-top:hover{background:rgba(180,120,60,.15)}
section{border-bottom-color:rgba(180,120,60,.06)}
h2{color:#5a3e1b}h2::after{background:linear-gradient(90deg,#b4783c,rgba(180,120,60,.3),transparent)}
h3{color:#7a5a30}p{color:#3d2e1e;text-indent:2.6em;line-height:2.2}
blockquote{border-color:#b4783c;color:#5a3e1b;background:rgba(180,120,60,.03)}
"),

        _ => format!("{}{}", base, "\
.progress-bar{background:linear-gradient(90deg,#6366f1,#818cf8)}
.sidebar-toggle{color:#64748b;background:rgba(99,102,241,.06)}
.sidebar-toggle:hover{background:rgba(99,102,241,.1)}
body{background:linear-gradient(135deg,#fafbfc 0%,#f5f7fa 50%,#f0f2f5 100%);color:#1a1a2e;font-family:'Noto Sans SC',-apple-system,BlinkMacSystemFont,sans-serif}
.sidebar{background:#fff;border-right:1px solid #e8ecf1}
.sidebar::-webkit-scrollbar-thumb{background:rgba(99,102,241,.12)}
.sidebar-header h1{color:#0f172a}
.sidebar-header p{color:#64748b}
.sidebar-meta{color:#94a3b8}
.sidebar-divider{background:rgba(99,102,241,.15)}
.toc-group a.major{color:#1e293b}
.toc-group a.major:hover{background:rgba(99,102,241,.06)}
.toc-group a.major.active{background:rgba(99,102,241,.08);border-left-color:#6366f1}
.toc-group a.sub{color:#64748b}
.toc-group a.sub::before{background:#6366f1}
.toc-group a.sub:hover{background:rgba(99,102,241,.05);color:#334155}
.toc-group a.sub.active{background:rgba(99,102,241,.08);border-left-color:#6366f1}
.sidebar-footer{color:#94a3b8}
.main{background:transparent}
.back-to-top{background:rgba(99,102,241,.08);color:#6366f1}
.back-to-top:hover{background:rgba(99,102,241,.15)}
section{border-bottom-color:rgba(0,0,0,.05)}
h2{color:#0f172a}h2::after{background:linear-gradient(90deg,#6366f1,rgba(99,102,241,.3),transparent)}
h3{color:#334155}p{color:#475569}
blockquote{border-color:#94a3b8;color:#475569;background:#f8fafc}
"),
    }
}
