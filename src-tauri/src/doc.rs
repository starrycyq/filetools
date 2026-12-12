use crate::tools::check_command_available;
use htmd::convert;

#[tauri::command]
pub fn markdown_to_html(input_path: String, output_path: String) -> Result<String, String> {
    let content =
        std::fs::read_to_string(&input_path).map_err(|e| format!("读取文件失败: {}", e))?;

    let parser = pulldown_cmark::Parser::new(&content);
    let mut html_output = String::new();
    pulldown_cmark::html::push_html(&mut html_output, parser);

    std::fs::write(&output_path, html_output).map_err(|e| format!("保存文件失败: {}", e))?;

    Ok("Markdown转HTML成功".to_string())
}

#[tauri::command]
pub fn html_to_markdown(input_path: String, output_path: String) -> Result<String, String> {
    let content =
        std::fs::read_to_string(&input_path).map_err(|e| format!("读取文件失败: {}", e))?;

    // 使用 htmd 库进行高质量 HTML→Markdown 转换
    let markdown = convert(&content).map_err(|e| format!("转换失败: {}", e))?;

    std::fs::write(&output_path, markdown.trim()).map_err(|e| format!("保存文件失败: {}", e))?;

    Ok("HTML转Markdown成功".to_string())
}

#[tauri::command]
pub fn convert_ebook(input_path: String, output_path: String) -> Result<String, String> {
    if !check_command_available("ebook-convert") {
        return Err("未检测到Calibre，请安装后使用: https://calibre-ebook.com/".to_string());
    }

    let args: Vec<&str> = vec![&input_path, &output_path];

    let resolved = crate::tools::resolve_command("ebook-convert");
    crate::tools::execute_command(&resolved, &args)?;
    Ok(format!("电子书转换完成: {}", output_path))
}

#[tauri::command]
pub fn merge_documents(files: Vec<String>, output_path: String) -> Result<String, String> {
    let mut merged = String::new();

    for file in &files {
        let path = std::path::Path::new(file);
        let ext = path
            .extension()
            .unwrap_or_default()
            .to_string_lossy()
            .to_lowercase();

        match ext.as_str() {
            "txt" | "md" | "html" | "css" | "js" | "json" | "xml" | "csv" => {
                if let Ok(content) = std::fs::read_to_string(file) {
                    merged.push_str(&format!("--- {} ---\n", file));
                    merged.push_str(&content);
                    merged.push_str("\n\n");
                }
            }
            _ => {}
        }
    }

    if merged.is_empty() {
        return Err("没有找到可合并的文本文件".to_string());
    }

    std::fs::write(&output_path, merged).map_err(|e| format!("保存文件失败: {}", e))?;

    Ok(format!("成功合并 {} 个文件", files.len()))
}
