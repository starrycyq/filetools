use std::collections::HashMap;
use std::path::PathBuf;

fn get_file_stem(path: &PathBuf) -> String {
    path.file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "unknown".to_string())
}

fn get_file_name(path: &PathBuf) -> String {
    path.file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "unknown".to_string())
}

#[tauri::command]
pub fn read_file(path: String) -> Result<String, String> {
    let content = std::fs::read_to_string(&path).map_err(|e| format!("读取失败: {}", e))?;
    const MAX: usize = 10000;
    if content.len() > MAX {
        let boundary = (0..=MAX).rev().find(|&i| content.is_char_boundary(i)).unwrap_or(0);
        Ok(format!("(文件共{}字符，显示前{}字符)\n{}", content.len(), MAX, &content[..boundary]))
    } else {
        Ok(content)
    }
}

#[tauri::command]
pub fn batch_rename(
    files: Vec<String>,
    output_dir: String,
    pattern: String,
    start_number: u32,
) -> Result<String, String> {
    std::fs::create_dir_all(&output_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;
    let mut count = 0;

    for (i, file) in files.iter().enumerate() {
        let path = PathBuf::from(file);
        let ext = path.extension().unwrap_or_default().to_string_lossy();
        let new_name = pattern.replace("{n}", &(start_number + i as u32).to_string());
        let new_name = new_name.replace("{name}", &get_file_stem(&path));
        let output = PathBuf::from(&output_dir).join(format!("{}.{}", new_name, ext));

        std::fs::copy(file, &output).map_err(|e| format!("复制失败: {}", e))?;
        count += 1;
    }

    Ok(format!("成功重命名 {} 个文件", count))
}

#[tauri::command]
pub fn get_file_hash(file_path: String, algorithm: String) -> Result<String, String> {
    let mut file = std::fs::File::open(&file_path).map_err(|e| format!("打开失败: {}", e))?;

    let hash = match algorithm.as_str() {
        "md5" => {
            use std::io::Read;
            let mut ctx = md5::Context::new();
            let mut buf = [0u8; 8192];
            loop {
                let n = file.read(&mut buf).map_err(|e| format!("读取失败: {}", e))?;
                if n == 0 { break; }
                ctx.consume(&buf[..n]);
            }
            format!("{:x}", ctx.compute())
        }
        "sha256" => {
            use sha2::{Digest, Sha256};
            use std::io::Read;
            let mut hasher = Sha256::new();
            let mut buf = [0u8; 8192];
            loop {
                let n = file.read(&mut buf).map_err(|e| format!("读取失败: {}", e))?;
                if n == 0 { break; }
                hasher.update(&buf[..n]);
            }
            format!("{:x}", hasher.finalize())
        }
        _ => return Err("支持 md5 或 sha256".to_string()),
    };

    Ok(hash)
}

#[tauri::command]
pub fn find_duplicate_files(dir_path: String) -> Result<String, String> {
    // 先按文件大小分组，只对大小相同的文件计算哈希（避免读取所有文件）
    let mut size_map: HashMap<u64, Vec<String>> = HashMap::new();

    fn scan_dir(dir: &str, size_map: &mut HashMap<u64, Vec<String>>) -> Result<(), String> {
        let entries = std::fs::read_dir(dir).map_err(|e| format!("读取目录失败: {}", e))?;
        for entry in entries {
            let entry = entry.map_err(|e| format!("读取条目失败: {}", e))?;
            let path = entry.path();
            if path.is_dir() {
                scan_dir(&path.to_string_lossy(), size_map)?;
            } else if path.is_file() {
                let size = std::fs::metadata(&path).map_err(|e| format!("读取文件信息失败: {}", e))?.len();
                size_map.entry(size).or_insert_with(Vec::new).push(path.to_string_lossy().to_string());
            }
        }
        Ok(())
    }

    scan_dir(&dir_path, &mut size_map)?;

    // 只对大小相同（可能重复）的文件计算 MD5
    let mut file_hashes: HashMap<String, Vec<String>> = HashMap::new();
    for (_size, files) in size_map {
        if files.len() < 2 { continue; }
        for file_path in files {
            let hash = md5_file(&file_path)?;
            file_hashes.entry(hash).or_insert_with(Vec::new).push(file_path);
        }
    }

    let mut result = String::new();
    let mut duplicate_count = 0;
    for (hash, files) in &file_hashes {
        if files.len() > 1 {
            result.push_str(&format!("哈希: {}\n", hash));
            for file in files {
                result.push_str(&format!("  - {}\n", file));
            }
            result.push_str("\n");
            duplicate_count += 1;
        }
    }

    if duplicate_count == 0 {
        Ok("未找到重复文件".to_string())
    } else {
        Ok(format!("找到 {} 组重复文件:\n{}", duplicate_count, result))
    }
}

/// 计算文件 MD5 哈希（流式读取，避免大文件 OOM）
fn md5_file(file_path: &str) -> Result<String, String> {
    use std::io::Read;
    let mut file = std::fs::File::open(file_path).map_err(|e| format!("打开失败: {}", e))?;
    let mut ctx = md5::Context::new();
    let mut buf = [0u8; 8192];
    loop {
        let n = file.read(&mut buf).map_err(|e| format!("读取失败: {}", e))?;
        if n == 0 { break; }
        ctx.consume(&buf[..n]);
    }
    Ok(format!("{:x}", ctx.compute()))
}

#[tauri::command]
pub fn organize_files_by_type(dir_path: String, output_dir: String) -> Result<String, String> {
    let entries = std::fs::read_dir(&dir_path).map_err(|e| format!("读取目录失败: {}", e))?;
    let mut count = 0;

    for entry in entries {
        let entry = entry.map_err(|e| format!("读取条目失败: {}", e))?;
        let path = entry.path();

        if path.is_file() {
            let file_name = get_file_name(&path);
            let ext = path
                .extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_lowercase();

            let category = match ext.as_str() {
                "jpg" | "jpeg" | "png" | "gif" | "bmp" | "webp" => "图片",
                "pdf" | "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" => "文档",
                "mp3" | "wav" | "flac" | "aac" => "音频",
                "mp4" | "avi" | "mkv" | "mov" => "视频",
                "zip" | "rar" | "7z" | "tar" | "gz" => "压缩包",
                "exe" | "msi" => "程序",
                "txt" | "md" | "log" => "文本",
                _ => "其他",
            };

            let category_dir = PathBuf::from(&output_dir).join(category);
            if !category_dir.exists() {
                std::fs::create_dir_all(&category_dir)
                    .map_err(|e| format!("创建目录失败: {}", e))?;
            }

            let output_path = category_dir.join(&*file_name);
            std::fs::copy(&path, &output_path).map_err(|e| format!("复制失败: {}", e))?;
            count += 1;
        }
    }

    Ok(format!("成功整理 {} 个文件", count))
}

#[tauri::command]
pub fn get_file_list(dir_path: String) -> Result<String, String> {
    let entries = std::fs::read_dir(&dir_path).map_err(|e| format!("读取目录失败: {}", e))?;
    let mut result = String::new();

    for entry in entries {
        let entry = entry.map_err(|e| format!("读取条目失败: {}", e))?;
        let path = entry.path();
        let file_name = get_file_name(&path);

        if path.is_dir() {
            result.push_str(&format!("[目录] {}\n", file_name));
        } else {
            let size = std::fs::metadata(&path).map_err(|e| e.to_string())?.len();
            result.push_str(&format!("[文件] {} ({} 字节)\n", file_name, size));
        }
    }

    if result.is_empty() {
        Ok("目录为空".to_string())
    } else {
        Ok(result)
    }
}

#[tauri::command]
pub fn search_files(dir_path: String, pattern: String) -> Result<String, String> {
    let mut results = Vec::new();

    fn search_dir(dir: &str, pattern: &str, results: &mut Vec<String>) -> Result<(), String> {
        let entries = std::fs::read_dir(dir).map_err(|e| format!("读取目录失败: {}", e))?;

        for entry in entries {
            let entry = entry.map_err(|e| format!("读取条目失败: {}", e))?;
            let path = entry.path();

            if path.is_dir() {
                search_dir(&path.to_string_lossy(), pattern, results)?;
            } else if path.is_file() {
                let file_name = get_file_name(&path);
                if file_name.to_lowercase().contains(&pattern.to_lowercase()) {
                    results.push(path.to_string_lossy().to_string());
                }
            }
        }

        Ok(())
    }

    search_dir(&dir_path, &pattern, &mut results)?;

    if results.is_empty() {
        Ok(format!("未找到匹配 '{}' 的文件", pattern))
    } else {
        Ok(format!(
            "找到 {} 个文件:\n{}",
            results.len(),
            results.join("\n")
        ))
    }
}

#[tauri::command]
pub fn compress_file(
    input_path: String,
    output_path: String,
    format: String,
) -> Result<String, String> {
    let fmt = match format.as_str() {
        "7z" => "7z",
        "zip" => "zip",
        "tar" => "tar",
        "gzip" => "gzip",
        _ => return Err(format!("不支持的压缩格式: {}（支持 7z/zip/tar/gzip）", format)),
    };
    // 使用 -- 分隔符防止用户路径被 7z 误认为选项
    crate::tools::execute_7z(&["a", &format!("-t{}", fmt), &output_path, "--", &input_path])?;
    Ok(format!("压缩完成: {}", output_path))
}

#[tauri::command]
pub fn extract_archive(input_path: String, output_dir: String) -> Result<String, String> {
    // 使用 -- 分隔符防止用户路径被 7z 误认为选项
    crate::tools::execute_7z(&["x", &input_path, &format!("-o{}", &output_dir), "-y", "--"])?;
    Ok(format!("解压完成到: {}", output_dir))
}

#[tauri::command]
pub fn test_archive(input_path: String) -> Result<String, String> {
    crate::tools::execute_7z(&["t", &input_path])?;
    Ok(format!("校验通过: {}", input_path))
}

#[tauri::command]
pub fn compare_folders(dir1: String, dir2: String) -> Result<String, String> {
    fn get_dir_files(
        dir: &str,
    ) -> Result<std::collections::HashMap<String, std::time::SystemTime>, String> {
        let mut files = std::collections::HashMap::new();
        for entry in walkdir::WalkDir::new(dir)
            .into_iter()
            .filter_map(|e| e.ok())
        {
            if entry.file_type().is_file() {
                let path = entry.path();
                let rel_path = path
                    .strip_prefix(dir)
                    .map_err(|e| e.to_string())?
                    .to_string_lossy()
                    .to_string();
                let modified = path
                    .metadata()
                    .map_err(|e| e.to_string())?
                    .modified()
                    .map_err(|e| e.to_string())?;
                files.insert(rel_path, modified);
            }
        }
        Ok(files)
    }

    let files1 = get_dir_files(&dir1)?;
    let files2 = get_dir_files(&dir2)?;

    let mut result = String::new();
    let mut only_in_1 = Vec::new();
    let mut only_in_2 = Vec::new();
    let mut different = Vec::new();

    for (path, _) in &files1 {
        if !files2.contains_key(path) {
            only_in_1.push(path);
        }
    }

    for (path, _) in &files2 {
        if !files1.contains_key(path) {
            only_in_2.push(path);
        }
    }

    for (path, time1) in &files1 {
        if let Some(time2) = files2.get(path) {
            if time1 != time2 {
                different.push(path);
            }
        }
    }

    result.push_str(&format!("目录1: {}\n", dir1));
    result.push_str(&format!("目录2: {}\n\n", dir2));

    if !only_in_1.is_empty() {
        result.push_str(&format!("只在目录1中的文件 ({}):\n", only_in_1.len()));
        for path in only_in_1.iter().take(20) {
            result.push_str(&format!("  - {}\n", path));
        }
        if only_in_1.len() > 20 {
            result.push_str(&format!("  ... 还有 {} 个文件\n", only_in_1.len() - 20));
        }
        result.push_str("\n");
    }

    if !only_in_2.is_empty() {
        result.push_str(&format!("只在目录2中的文件 ({}):\n", only_in_2.len()));
        for path in only_in_2.iter().take(20) {
            result.push_str(&format!("  - {}\n", path));
        }
        if only_in_2.len() > 20 {
            result.push_str(&format!("  ... 还有 {} 个文件\n", only_in_2.len() - 20));
        }
        result.push_str("\n");
    }

    if !different.is_empty() {
        result.push_str(&format!("修改时间不同的文件 ({}):\n", different.len()));
        for path in different.iter().take(20) {
            result.push_str(&format!("  - {}\n", path));
        }
        if different.len() > 20 {
            result.push_str(&format!("  ... 还有 {} 个文件\n", different.len() - 20));
        }
    }

    if only_in_1.is_empty() && only_in_2.is_empty() && different.is_empty() {
        result.push_str("两个目录完全相同");
    }

    Ok(result)
}

#[tauri::command]
pub fn sync_folders(source: String, target: String, mode: String) -> Result<String, String> {
    let mut copied = 0;
    let mut updated = 0;
    let mut removed = 0;
    let is_mirror = mode == "mirror";

    for entry in walkdir::WalkDir::new(&source)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if entry.file_type().is_file() {
            let src_path = entry.path();
            let rel_path = src_path.strip_prefix(&source).map_err(|e| e.to_string())?;
            let dst_path = std::path::Path::new(&target).join(rel_path);

            if let Some(parent) = dst_path.parent() {
                std::fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {}", e))?;
            }

            if !dst_path.exists() {
                std::fs::copy(src_path, &dst_path).map_err(|e| format!("复制文件失败: {}", e))?;
                copied += 1;
            } else {
                let src_modified = src_path
                    .metadata()
                    .map_err(|e| e.to_string())?
                    .modified()
                    .map_err(|e| e.to_string())?;
                let dst_modified = dst_path
                    .metadata()
                    .map_err(|e| e.to_string())?
                    .modified()
                    .map_err(|e| e.to_string())?;

                if src_modified > dst_modified {
                    std::fs::copy(src_path, &dst_path)
                        .map_err(|e| format!("复制文件失败: {}", e))?;
                    updated += 1;
                }
            }
        }
    }

    if is_mirror {
        for entry in walkdir::WalkDir::new(&target)
            .into_iter()
            .filter_map(|e| e.ok())
        {
            if entry.file_type().is_file() {
                let dst_path = entry.path();
                let rel_path = dst_path.strip_prefix(&target).map_err(|e| e.to_string())?;
                let src_path = std::path::Path::new(&source).join(rel_path);
                if !src_path.exists() {
                    std::fs::remove_file(dst_path)
                        .map_err(|e| format!("删除文件失败: {}", e))?;
                    removed += 1;
                }
            }
        }
        Ok(format!(
            "镜像同步完成，复制 {} 个新文件，更新 {} 个文件，删除 {} 个多余文件",
            copied, updated, removed
        ))
    } else {
        Ok(format!(
            "同步完成，复制 {} 个新文件，更新 {} 个文件",
            copied, updated
        ))
    }
}

#[tauri::command]
pub fn search_file_content(dir_path: String, pattern: String) -> Result<String, String> {
    let mut results = Vec::new();

    for entry in walkdir::WalkDir::new(&dir_path)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if entry.file_type().is_file() {
            let path = entry.path();
            // 流式逐行读取，避免大文件全量加载到内存
            let file = match std::fs::File::open(path) {
                Ok(f) => f,
                Err(_) => continue,
            };
            use std::io::BufRead;
            let reader = std::io::BufReader::new(file);
            for (i, line) in reader.lines().enumerate() {
                let line = match line {
                    Ok(l) => l,
                    Err(_) => continue, // 二进制文件或编码错误，跳过
                };
                if line.contains(&pattern) {
                    results.push(format!(
                        "{}:{}: {}",
                        path.display(),
                        i + 1,
                        line.chars().take(100).collect::<String>()
                    ));
                }
            }
        }
    }

    if results.is_empty() {
        Ok("未找到匹配内容".to_string())
    } else {
        let mut output = format!("找到 {} 处匹配:\n\n", results.len());
        for result in results.iter().take(100) {
            output.push_str(result);
            output.push_str("\n");
        }
        if results.len() > 100 {
            output.push_str(&format!("\n... 还有 {} 处匹配", results.len() - 100));
        }
        Ok(output)
    }
}

#[tauri::command]
pub fn calculate_folder_size(dir_path: String) -> Result<String, String> {
    let mut total_size: u64 = 0;
    let mut file_count = 0u32;
    let mut dir_count = 0u32;
    let mut type_stats: std::collections::HashMap<String, u32> = std::collections::HashMap::new();

    for entry in walkdir::WalkDir::new(&dir_path)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if entry.file_type().is_file() {
            total_size += entry.metadata().map_err(|e| e.to_string())?.len();
            file_count += 1;
            let ext = entry
                .path()
                .extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_lowercase();
            *type_stats.entry(ext.to_string()).or_insert(0) += 1;
        } else if entry.file_type().is_dir() {
            dir_count += 1;
        }
    }

    let size_str = if total_size < 1024 {
        format!("{} B", total_size)
    } else if total_size < 1024 * 1024 {
        format!("{:.2} KB", total_size as f64 / 1024.0)
    } else if total_size < 1024 * 1024 * 1024 {
        format!("{:.2} MB", total_size as f64 / (1024.0 * 1024.0))
    } else {
        format!("{:.2} GB", total_size as f64 / (1024.0 * 1024.0 * 1024.0))
    };

    let mut result = format!(
        "目录: {}\n总大小: {}\n文件数: {}\n文件夹数: {}\n",
        dir_path, size_str, file_count, dir_count
    );

    result.push_str("文件类型统计:\n");
    let mut type_vec: Vec<_> = type_stats.into_iter().collect();
    type_vec.sort_by(|a, b| b.1.cmp(&a.1));
    for (ext, count) in type_vec {
        result.push_str(&format!(
            "  {}: {} 个\n",
            if ext.is_empty() { "无扩展名" } else { &ext },
            count
        ));
    }

    Ok(result)
}

#[tauri::command]
pub fn batch_compress_zip(files: Vec<String>, output_path: String) -> Result<String, String> {
    let file =
        std::fs::File::create(&output_path).map_err(|e| format!("创建ZIP文件失败: {}", e))?;
    let mut zip = zip::ZipWriter::new(file);
    let options = zip::write::FileOptions::<()>::default()
        .compression_method(zip::CompressionMethod::Deflated);

    for file_path in &files {
        let path = std::path::Path::new(file_path);
        if path.is_file() {
            let file_name = path.file_name().ok_or("无法获取文件名")?.to_string_lossy();

            zip.start_file(file_name.as_ref(), options)
                .map_err(|e| format!("添加文件失败: {}", e))?;

            // 流式写入，避免大文件全量读入内存
            let mut f = std::fs::File::open(file_path).map_err(|e| format!("读取文件失败: {}", e))?;
            std::io::copy(&mut f, &mut zip).map_err(|e| format!("写入文件失败: {}", e))?;
        } else if path.is_dir() {
            let base_name = path.file_name().ok_or("无法获取目录名")?.to_string_lossy();

            for entry in walkdir::WalkDir::new(path)
                .into_iter()
                .filter_map(|e| e.ok())
            {
                if entry.file_type().is_file() {
                    let entry_path = entry.path();
                    let rel_path = entry_path.strip_prefix(path).map_err(|e| e.to_string())?;
                    let zip_path = format!("{}/{}", base_name, rel_path.display());

                    zip.start_file(&zip_path, options)
                        .map_err(|e| format!("添加文件失败: {}", e))?;

                    // 流式写入
                    let mut f = std::fs::File::open(entry_path).map_err(|e| format!("读取文件失败: {}", e))?;
                    std::io::copy(&mut f, &mut zip).map_err(|e| format!("写入文件失败: {}", e))?;
                }
            }
        }
    }

    zip.finish().map_err(|e| format!("完成ZIP失败: {}", e))?;

    Ok(format!("成功压缩 {} 个文件/目录", files.len()))
}

#[tauri::command]
pub fn extract_zip(input_path: String, output_dir: String) -> Result<String, String> {
    const MAX_TOTAL_SIZE: u64 = 2 * 1024 * 1024 * 1024; // 2GB 解压上限，防止 ZIP 炸弹

    let file = std::fs::File::open(&input_path).map_err(|e| format!("打开ZIP文件失败: {}", e))?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("读取ZIP文件失败: {}", e))?;

    // 先确保输出目录存在，才能用 canonicalize 做路径安全检查
    std::fs::create_dir_all(&output_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;
    let canonical_base = std::fs::canonicalize(&output_dir)
        .map_err(|e| format!("无法解析输出目录路径: {}", e))?;

    let mut total_uncompressed: u64 = 0;
    for i in 0..archive.len() {
        let mut file = archive
            .by_index(i)
            .map_err(|e| format!("读取ZIP条目失败: {}", e))?;

        let outpath = canonical_base.join(file.name());

        // 防止路径穿越攻击：拒绝 ".." 和反斜杠（ZIP 规范要求正斜杠）
        let name = file.name();
        if name.contains("..") || name.contains('\\') {
            return Err(format!(
                "不安全的路径: 文件名包含非法字符: {}",
                name
            ));
        }
        if !outpath.starts_with(&canonical_base) {
            return Err(format!(
                "不安全的路径: 文件试图写入输出目录之外: {}",
                name
            ));
        }

        if name.ends_with('/') {
            std::fs::create_dir_all(&outpath).map_err(|e| format!("创建目录失败: {}", e))?;
        } else {
            if let Some(p) = outpath.parent() {
                std::fs::create_dir_all(p).map_err(|e| format!("创建目录失败: {}", e))?;
            }
            let mut outfile =
                std::fs::File::create(&outpath).map_err(|e| format!("创建文件失败: {}", e))?;
            // 统计实际写入字节数，而非依赖不可信的 file.size()
            let written = std::io::copy(&mut file, &mut outfile).map_err(|e| format!("解压文件失败: {}", e))?;
            total_uncompressed += written;
            if total_uncompressed > MAX_TOTAL_SIZE {
                // 超限时清理已解压文件
                let _ = std::fs::remove_file(&outpath);
                return Err(format!(
                    "解压内容过大（超过 {} GB），已拒绝以确保安全",
                    MAX_TOTAL_SIZE / (1024 * 1024 * 1024)
                ));
            }
        }
    }

    Ok(format!("成功解压 {} 个文件", archive.len()))
}

/// 压缩包条目结构，用于前端预览
#[derive(serde::Serialize)]
pub struct ArchiveEntry {
    pub name: String,
    pub is_dir: bool,
    pub size: u64,
}

/// 列出压缩包内容（结构化数据，用于前端预览）
#[tauri::command]
pub fn list_archive(archive_path: String) -> Result<Vec<ArchiveEntry>, String> {
    let output = crate::tools::execute_7z(&["l", "-slt", &archive_path])?;

    let mut entries: Vec<ArchiveEntry> = Vec::new();
    let lines: Vec<&str> = output.lines().collect();

    let mut current_name: Option<String> = None;
    let mut current_size: u64 = 0;
    let mut current_is_dir: bool = false;

    for line in lines {
        let line = line.trim();

        if line.starts_with("Path =") {
            // 开始新的条目
            if let Some(name) = current_name.take() {
                entries.push(ArchiveEntry {
                    name,
                    is_dir: current_is_dir,
                    size: current_size,
                });
            }
            current_name = Some(line.replace("Path = ", "").trim().to_string());
            current_size = 0;
            current_is_dir = false;
        } else if line.starts_with("Size =") {
            current_size = line
                .strip_prefix("Size = ")
                .unwrap_or("")
                .trim()
                .parse()
                .unwrap_or(0);
        } else if line.starts_with("Attributes =") {
            let attrs = line.strip_prefix("Attributes = ").unwrap_or("").trim();
            current_is_dir = attrs.contains('D');
        }
    }

    // 添加最后一个条目
    if let Some(name) = current_name {
        entries.push(ArchiveEntry {
            name,
            is_dir: current_is_dir,
            size: current_size,
        });
    }

    // 过滤掉根目录本身，只保留文件和子目录
    let archive_name = std::path::Path::new(&archive_path)
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    entries
        .retain(|e| !e.name.is_empty() && e.name != archive_name);

    Ok(entries)
}
