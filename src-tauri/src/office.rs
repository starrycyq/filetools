use std::path::PathBuf;

use crate::tools::{convert_with_libreoffice, execute_python};

#[tauri::command]
pub fn word_to_pdf(input_path: String, output_path: String) -> Result<String, String> {
    convert_with_libreoffice(&input_path, &output_path, "pdf")
}

#[tauri::command]
pub fn excel_to_pdf(input_path: String, output_path: String) -> Result<String, String> {
    convert_with_libreoffice(&input_path, &output_path, "pdf")
}

#[tauri::command]
pub fn ppt_to_pdf(input_path: String, output_path: String) -> Result<String, String> {
    convert_with_libreoffice(&input_path, &output_path, "pdf")
}

#[tauri::command]
pub fn format_word_document(
    input_path: String,
    output_path: String,
    config: serde_json::Value,
) -> Result<String, String> {
    let script_path = std::env::current_exe()
        .map_err(|e| format!("获取可执行文件路径失败: {}", e))?
        .parent()
        .ok_or("无法获取父目录")?
        .join("scripts/format_word.py");

    let script_path = if script_path.exists() {
        script_path
    } else {
        let dev_path = PathBuf::from("scripts/format_word.py");
        if dev_path.exists() {
            dev_path
        } else {
            return Err("找不到Word格式化脚本".to_string());
        }
    };

    let config_str =
        serde_json::to_string(&config).map_err(|e| format!("配置序列化失败: {}", e))?;

    execute_python(
        script_path.to_string_lossy().as_ref(),
        &[&input_path, &output_path, &config_str],
    )?;
    Ok(format!("Word文档格式化完成: {}", output_path))
}

#[tauri::command]
pub fn pdf_to_txt(input_path: String, output_path: String) -> Result<String, String> {
    // 直接用 pdftotext 提取 PDF 文本（不经过 LibreOffice，纯文本提取）
    crate::pdf::extract_pdf_text(
        input_path.clone(),
        output_path.clone(),
    )?;

    if !std::path::Path::new(&output_path).exists() {
        return Err("PDF文本提取失败：输出文件未创建".to_string());
    }

    Ok(format!("PDF文本提取完成: {}", output_path))
}

#[tauri::command]
pub fn pdf_to_excel(input_path: String, output_path: String) -> Result<String, String> {
    // LibreOffice 不支持 PDF→csv 直接转换。
    // 实现：先用 pdftotext 提取文本，再用 text_to_csv 解析为 csv，直接保存为 csv 文件。
    // （不调用 LibreOffice 转 xlsx，因为 csv→xlsx 在某些情况下会失败）
    let temp_dir = tempfile::tempdir().map_err(|e| format!("创建临时目录失败: {}", e))?;
    let txt_path = temp_dir.path().join("pdf_extracted.txt");

    crate::pdf::extract_pdf_text(
        input_path.clone(),
        txt_path.to_string_lossy().to_string(),
    )?;

    if !txt_path.exists() {
        return Err("PDF文本提取失败：输出文件未创建".to_string());
    }

    let text = std::fs::read_to_string(&txt_path)
        .map_err(|e| format!("读取提取文本失败: {}", e))?;
    let csv_content = text_to_csv(&text);

    // 直接保存为 csv（output_path 可能是 .xlsx 后缀，但实际保存为 csv 内容）
    // 改为用 csv 后缀保存，让用户用 Excel 打开 csv
    let csv_path = {
        let p = std::path::Path::new(&output_path);
        let stem = p.file_stem().unwrap_or_default().to_string_lossy();
        let parent = p.parent().unwrap_or(std::path::Path::new("."));
        parent.join(format!("{}.csv", stem))
    };

    std::fs::write(&csv_path, csv_content)
        .map_err(|e| format!("保存CSV失败: {}", e))?;

    Ok(format!(
        "PDF转Excel完成（CSV格式）: {}\n用Excel打开CSV即可查看表格",
        csv_path.display()
    ))
}

fn text_to_csv(text: &str) -> String {
    let mut csv_lines = Vec::new();
    for line in text.lines() {
        if line.trim().is_empty() {
            csv_lines.push(String::new());
            continue;
        }
        // Try to split by 2+ spaces or tabs (table-like layout)
        let cols: Vec<&str> = if line.contains('\t') {
            line.split('\t').collect()
        } else {
            let mut parts: Vec<&str> = Vec::new();
            let mut last_end = 0;
            let bytes = line.as_bytes();
            for i in 0..bytes.len() {
                if bytes[i] == b' ' && i + 1 < bytes.len() && bytes[i + 1] == b' ' {
                    let col = (&line[last_end..i]).trim();
                    if !col.is_empty() {
                        parts.push(col);
                    }
                    last_end = i;
                    while last_end < bytes.len() && bytes[last_end] == b' ' {
                        last_end += 1;
                    }
                }
            }
            if last_end < line.len() {
                let col = (&line[last_end..]).trim();
                if !col.is_empty() {
                    parts.push(col);
                }
            }
            if parts.len() <= 1 {
                vec![line.trim()]
            } else {
                parts
            }
        };

        let csv_line: Vec<String> = cols
            .iter()
            .map(|c| {
                let s = c.trim().to_string();
                if s.contains(',') || s.contains('"') || s.contains('\n') {
                    format!("\"{}\"", s.replace('\"', "\"\""))
                } else {
                    s
                }
            })
            .collect();
        csv_lines.push(csv_line.join(","));
    }
    csv_lines.join("\n")
}

#[tauri::command]
pub fn image_to_excel(input_path: String, output_path: String) -> Result<String, String> {
    let (csv_path, txt_path) = {
        let p = std::path::Path::new(&output_path);
        let parent = p.parent().unwrap_or(std::path::Path::new("."));
        let stem = p
            .file_stem()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string();
        (
            parent.join(format!("{}.csv", stem)),
            parent.join(format!("{}.txt", stem)),
        )
    };

    // 使用 RapidOCR 进行文字识别（通过 ocr 模块）
    crate::ocr::image_to_text(
        input_path,
        txt_path.to_string_lossy().to_string(),
        "ch_en".to_string(),
    )?;

    let text = std::fs::read_to_string(&txt_path).map_err(|e| format!("读取OCR结果失败: {}", e))?;
    let _ = std::fs::remove_file(&txt_path);

    let csv_content = text_to_csv(&text);

    std::fs::write(&csv_path, &csv_content).map_err(|e| format!("保存CSV失败: {}", e))?;

    // 尝试用 LibreOffice 把 csv 转为 xlsx，失败时降级保留 csv（用户用 Excel 打开 csv 即可）
    if crate::tools::check_command_available("soffice") {
        match convert_with_libreoffice(
            csv_path.to_string_lossy().as_ref(),
            &output_path,
            "xlsx:MS Excel 2007 XML",
        ) {
            Ok(_) => {
                let _ = std::fs::remove_file(&csv_path);
                return Ok(format!("OCR完成，Excel已保存: {}", output_path));
            }
            Err(e) => {
                // LibreOffice 转换失败（可能是 csv 内容格式不兼容），降级保留 csv
                eprintln!("[warn] csv→xlsx 转换失败，保留 csv: {}", e);
            }
        }
    }

    Ok(format!(
        "OCR完成，CSV已保存: {}\n用Excel打开CSV即可查看表格",
        csv_path.display()
    ))
}
