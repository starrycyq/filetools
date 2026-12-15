use std::path::{Path, PathBuf};
use crate::tools::hide_console;
use std::process::Command;
use std::sync::OnceLock;

use crate::tools;

/// 缓存的可用 Python 路径（含 rapidocr_onnxruntime）
static PREFERRED_PYTHON: OnceLock<Option<String>> = OnceLock::new();

/// 解析 bundled rapidocr 脚本路径
fn rapidocr_script_path() -> Option<PathBuf> {
    // 优先查找 bundled 工具目录
    if let Some(dir) = crate::tools::bundled_tools_dir() {
        let script = dir.join("rapidocr").join("scripts").join("ocr_engine.py");
        if script.exists() {
            return Some(script);
        }
    }
    // 开发模式：从源码目录查找
    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("tools-bundle")
        .join("packed")
        .join("rapidocr")
        .join("scripts")
        .join("ocr_engine.py");
    if dev_path.exists() {
        return Some(dev_path);
    }
    None
}

/// 测试给定的 python 可执行文件能否 import rapidocr_onnxruntime
fn python_has_rapidocr(python_path: &str) -> bool {
    let output = hide_console(Command::new(python_path))
        .args(["-c", "import rapidocr_onnxruntime"])
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .output();
    match output {
        Ok(out) => out.status.success(),
        Err(_) => false,
    }
}

/// 查找可用的 Python（含 rapidocr_onnxruntime 依赖）
fn find_python_with_rapidocr() -> Option<String> {
    PREFERRED_PYTHON
        .get_or_init(|| {
            // 1. 先试默认 resolve_command("python")
            if tools::check_command_available("python") {
                let candidate = tools::resolve_command("python");
                if python_has_rapidocr(&candidate) {
                    return Some(candidate);
                }
            }
            // 2. 遍历 PATH 中所有 python.exe
            if let Ok(path_var) = std::env::var("PATH") {
                for dir in path_var.split(';') {
                    if dir.is_empty() {
                        continue;
                    }
                    let candidate_path = std::path::Path::new(dir).join("python.exe");
                    if candidate_path.exists() {
                        let candidate_str = candidate_path.to_string_lossy().to_string();
                        if python_has_rapidocr(&candidate_str) {
                            return Some(candidate_str);
                        }
                    }
                }
            }
            // 3. 也试试 python3
            if tools::check_command_available("python3") {
                let candidate = tools::resolve_command("python3");
                if python_has_rapidocr(&candidate) {
                    return Some(candidate);
                }
            }
            None
        })
        .clone()
}

/// 检查 RapidOCR 是否可用（需要 Python + 脚本 + 模型）
fn check_rapidocr_available() -> Result<(String, PathBuf), String> {
    let python_cmd = find_python_with_rapidocr().ok_or_else(|| {
        "未找到安装了 rapidocr_onnxruntime 的 Python，请运行: pip install rapidocr_onnxruntime".to_string()
    })?;
    let script = rapidocr_script_path()
        .ok_or_else(|| "未找到 RapidOCR 脚本，请运行 download-tools.ps1 下载".to_string())?;
    Ok((python_cmd, script))
}

/// 调用 Python OCR 脚本
fn run_rapidocr(args: &[&str]) -> Result<String, String> {
    let (python_cmd, script) = check_rapidocr_available()?;
    let mut cmd = hide_console(Command::new(&python_cmd));
    cmd.arg(&script);
    for a in args {
        cmd.arg(a);
    }
    let output = cmd
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .output()
        .map_err(|e| format!("执行Python失败: {}", e))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("RapidOCR执行失败: {}", stderr))
    }
}

/// 图片 OCR（单图）
#[tauri::command]
pub fn image_to_text(
    input_path: String,
    output_path: String,
    lang: String,
) -> Result<String, String> {
    run_rapidocr(&["image", &input_path, &output_path, &lang])?;
    Ok(format!("OCR完成: {}", output_path))
}

/// 图片 OCR 转 Word
#[tauri::command]
pub fn image_to_word(
    input_path: String,
    output_path: String,
    lang: String,
) -> Result<String, String> {
    // 先 OCR 到 txt
    let txt_path = {
        let p = Path::new(&output_path);
        let parent = p.parent().unwrap_or(Path::new("."));
        let stem = p.file_stem().unwrap_or_default().to_string_lossy().to_string();
        parent.join(format!("{}.txt", stem))
    };
    run_rapidocr(&["image", &input_path, txt_path.to_string_lossy().as_ref(), &lang])?;

    // 用 LibreOffice 转换为 docx
    if tools::check_command_available("soffice") {
        tools::convert_with_libreoffice(
            txt_path.to_string_lossy().as_ref(),
            &output_path,
            "docx",
        )?;
        let _ = std::fs::remove_file(&txt_path);
        Ok(format!("OCR完成并转换为Word: {}", output_path))
    } else {
        // 无 LibreOffice 则保留 txt
        Ok(format!(
            "OCR完成 (未检测到LibreOffice，已保存为txt): {}",
            txt_path.display()
        ))
    }
}

/// 批量 OCR
#[tauri::command]
pub fn batch_ocr(
    input_paths: Vec<String>,
    output_dir: String,
    lang: String,
    output_format: String,
) -> Result<String, String> {
    let out_dir = Path::new(&output_dir);
    if !out_dir.exists() {
        std::fs::create_dir_all(out_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;
    }

    let mut results = Vec::new();
    let soffice_ok = tools::check_command_available("soffice");
    for input in &input_paths {
        let input_path = Path::new(input);
        let stem = input_path.file_stem().unwrap_or_default().to_string_lossy();
        // 用户请求 docx 但无 LibreOffice 时，强制回退为 txt，避免输出错误后缀的文件
        let effective_ext = if output_format == "docx" && !soffice_ok {
            "txt"
        } else {
            match output_format.as_str() {
                "txt" => "txt",
                "docx" => "docx",
                _ => "txt",
            }
        };
        let output = out_dir.join(format!("{}.{}", stem, effective_ext));
        let output_str = output.to_string_lossy().to_string();

        if effective_ext == "docx" {
            image_to_word(input.clone(), output_str, lang.clone())?;
            results.push(format!("  ✓ {}", stem));
        } else {
            image_to_text(input.clone(), output_str, lang.clone())?;
            if output_format == "docx" && !soffice_ok {
                results.push(format!("  ✓ {} (无LibreOffice, 已保存为txt)", stem));
            } else {
                results.push(format!("  ✓ {}", stem));
            }
        }
    }

    Ok(format!(
        "批量OCR完成（{}个文件）:\n{}",
        results.len(),
        results.join("\n")
    ))
}

/// PDF OCR（支持断点续传、DPI、GPU 自动降级）
#[tauri::command]
pub fn pdf_ocr(
    input_path: String,
    output_path: String,
    lang: String,
    dpi: u32,
) -> Result<String, String> {
    let dpi_str = dpi.to_string();
    run_rapidocr(&["pdf", &input_path, &output_path, &lang, &dpi_str])?;
    Ok(format!("PDF OCR完成: {}", output_path))
}

/// 图片转可搜索 PDF（OCR 文字层叠加在原图上）
#[tauri::command]
pub fn image_to_searchable_pdf(
    input_path: String,
    output_path: String,
    lang: String,
) -> Result<String, String> {
    run_rapidocr(&["searchable_pdf", &input_path, &output_path, &lang])?;
    Ok(format!("可搜索PDF已生成: {}", output_path))
}
