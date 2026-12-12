use std::collections::HashSet;

#[tauri::command]
pub fn parse_csv(input_path: String, delimiter: Option<String>) -> Result<String, String> {
    let content =
        std::fs::read_to_string(&input_path).map_err(|e| format!("读取文件失败: {}", e))?;

    let delim = delimiter.unwrap_or(",".to_string());
    let delim_char = delim.chars().next().unwrap_or(',');

    let mut rdr = csv::ReaderBuilder::new()
        .delimiter(delim_char as u8)
        .from_reader(content.as_bytes());

    let mut result = String::new();

    if let Ok(headers) = rdr.headers() {
        result.push_str(&format!(
            "表头: {}\n\n",
            headers.iter().collect::<Vec<_>>().join(", ")
        ));
    }

    let mut row_count = 0;
    for (i, record) in rdr.records().enumerate() {
        if let Ok(record) = record {
            result.push_str(&format!(
                "行 {}: {}\n",
                i + 1,
                record.iter().collect::<Vec<_>>().join(", ")
            ));
            row_count += 1;
        }
    }

    result.push_str(&format!("\n共 {} 行数据", row_count));
    Ok(result)
}

#[tauri::command]
pub fn batch_find_replace(
    input_path: String,
    output_path: String,
    find: String,
    replace: String,
) -> Result<String, String> {
    let content =
        std::fs::read_to_string(&input_path).map_err(|e| format!("读取文件失败: {}", e))?;

    let new_content = content.replace(&find, &replace);
    let count = content.matches(&find).count();

    std::fs::write(&output_path, new_content).map_err(|e| format!("保存文件失败: {}", e))?;

    Ok(format!("成功替换 {} 处", count))
}

#[tauri::command]
pub fn remove_duplicates(input_path: String, output_path: String) -> Result<String, String> {
    let content =
        std::fs::read_to_string(&input_path).map_err(|e| format!("读取文件失败: {}", e))?;

    let lines: Vec<&str> = content.lines().collect();
    let mut seen = HashSet::new();
    let mut unique_lines = Vec::new();
    let mut removed_count = 0;

    for line in lines {
        if seen.insert(line) {
            unique_lines.push(line);
        } else {
            removed_count += 1;
        }
    }

    let new_content = unique_lines.join("\n");
    std::fs::write(&output_path, new_content).map_err(|e| format!("保存文件失败: {}", e))?;

    Ok(format!("成功去除 {} 行重复内容", removed_count))
}

#[tauri::command]
pub fn convert_encoding(
    input_path: String,
    output_path: String,
    from_encoding: String,
    to_encoding: String,
) -> Result<String, String> {
    let bytes = std::fs::read(&input_path).map_err(|e| format!("读取文件失败: {}", e))?;

    let from = match from_encoding.to_lowercase().as_str() {
        "utf-8" | "utf8" => encoding_rs::UTF_8,
        "gbk" => encoding_rs::GBK,
        "gb2312" => encoding_rs::GB18030,
        "gb18030" => encoding_rs::GB18030,
        "big5" => encoding_rs::BIG5,
        "shift_jis" | "shiftjis" => encoding_rs::SHIFT_JIS,
        "euc-jp" => encoding_rs::EUC_JP,
        "euc-kr" => encoding_rs::EUC_KR,
        "iso-8859-1" | "latin1" => encoding_rs::WINDOWS_1252, // ISO-8859-1 maps 0x80-0x9F to control chars; Windows-1252 maps them to printable chars. Close enough for practical use.
        _ => encoding_rs::UTF_8,
    };

    let to = match to_encoding.to_lowercase().as_str() {
        "utf-8" | "utf8" => encoding_rs::UTF_8,
        "gbk" => encoding_rs::GBK,
        "gb2312" => encoding_rs::GB18030,
        "gb18030" => encoding_rs::GB18030,
        "big5" => encoding_rs::BIG5,
        "shift_jis" | "shiftjis" => encoding_rs::SHIFT_JIS,
        "euc-jp" => encoding_rs::EUC_JP,
        "euc-kr" => encoding_rs::EUC_KR,
        "iso-8859-1" | "latin1" => encoding_rs::WINDOWS_1252, // ISO-8859-1 maps 0x80-0x9F to control chars; Windows-1252 maps them to printable chars. Close enough for practical use.
        _ => encoding_rs::UTF_8,
    };

    let (decoded, _, had_errors) = from.decode(&bytes);
    if had_errors {
        return Err(format!("从 {} 解码失败", from_encoding));
    }

    let (encoded, _, _) = to.encode(&decoded);

    std::fs::write(&output_path, encoded.as_ref()).map_err(|e| format!("保存文件失败: {}", e))?;

    Ok(format!("成功从 {} 转换为 {}", from_encoding, to_encoding))
}

#[tauri::command]
pub fn count_words(input_path: String) -> Result<String, String> {
    let content =
        std::fs::read_to_string(&input_path).map_err(|e| format!("读取文件失败: {}", e))?;

    let char_count = content.chars().count();
    let word_count = content.split_whitespace().count();
    let line_count = content.lines().count();
    let byte_count = content.len();

    let chinese_char_count = content
        .chars()
        .filter(|c| {
            let cp = *c as u32;
            (cp >= 0x4E00 && cp <= 0x9FFF)
                || (cp >= 0x3400 && cp <= 0x4DBF)
                || (cp >= 0x20000 && cp <= 0x2A6DF)
        })
        .count();

    Ok(format!(
        "字符数: {}\n单词数: {}\n行数: {}\n中文字数: {}\n字节数: {}",
        char_count, word_count, line_count, chinese_char_count, byte_count
    ))
}
