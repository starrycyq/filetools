use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::OnceLock;

static TOOL_CACHE: OnceLock<HashMap<String, String>> = OnceLock::new();

/// Windows 下隐藏控制台窗口：GUI 模式调用外部命令（Python/ffmpeg/7z 等）不弹窗
#[cfg(windows)]
pub fn hide_console(mut cmd: std::process::Command) -> std::process::Command {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    cmd
}

#[cfg(not(windows))]
pub fn hide_console(cmd: std::process::Command) -> std::process::Command {
    cmd
}

/// 将相对路径转为绝对路径（基于当前工作目录）
pub fn abs_path(path: &str) -> String {
    let p = Path::new(path);
    if p.is_absolute() {
        return path.to_string();
    }
    if let Ok(cwd) = std::env::current_dir() {
        let joined = cwd.join(path);
        return joined.to_string_lossy().to_string();
    }
    path.to_string()
}

/// Define tool search config: what to look for and where
struct ToolDef {
    /// Executable name(s) to check (e.g., ["soffice.exe", "libreoffice.exe"])
    exe_names: &'static [&'static str],
    /// Directory patterns to scan under Program Files (e.g., "LibreOffice")
    progfile_patterns: &'static [&'static str],
    /// Specific known install paths to check directly
    known_paths: &'static [&'static str],
}

const TOOL_DEFS: &[(&str, ToolDef)] = &[
    (
        "soffice",
        ToolDef {
            exe_names: &["soffice.exe", "libreoffice.exe"],
            progfile_patterns: &["LibreOffice"],
            known_paths: &[
                r"C:\Program Files\LibreOffice\program\soffice.exe",
                r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
            ],
        },
    ),
    (
        "ffmpeg",
        ToolDef {
            exe_names: &["ffmpeg.exe"],
            progfile_patterns: &["ffmpeg"],
            known_paths: &[
                r"C:\ffmpeg\bin\ffmpeg.exe",
                r"C:\Program Files\ffmpeg\bin\ffmpeg.exe",
                r"C:\Program Files (x86)\ffmpeg\bin\ffmpeg.exe",
            ],
        },
    ),
    (
        "ffprobe",
        ToolDef {
            exe_names: &["ffprobe.exe"],
            // ffprobe 与 ffmpeg 同目录，复用 progfile_patterns
            progfile_patterns: &["ffmpeg"],
            known_paths: &[
                r"C:\ffmpeg\bin\ffprobe.exe",
                r"C:\Program Files\ffmpeg\bin\ffprobe.exe",
                r"C:\Program Files (x86)\ffmpeg\bin\ffprobe.exe",
            ],
        },
    ),
    (
        "pdftoppm",
        ToolDef {
            exe_names: &["pdftoppm.exe"],
            progfile_patterns: &["poppler"],
            known_paths: &[
                r"C:\Program Files\poppler\Library\bin\pdftoppm.exe",
                r"C:\Program Files\poppler\bin\pdftoppm.exe",
            ],
        },
    ),
    (
        "python",
        ToolDef {
            exe_names: &["python.exe"],
            progfile_patterns: &["Python"],
            known_paths: &[
                r"C:\Program Files\Python313\python.exe",
                r"C:\Program Files\Python312\python.exe",
                r"C:\Program Files\Python311\python.exe",
            ],
        },
    ),
    (
        "pandoc",
        ToolDef {
            exe_names: &["pandoc.exe"],
            progfile_patterns: &["Pandoc"],
            known_paths: &[
                r"C:\Program Files\Pandoc\pandoc.exe",
                r"C:\Program Files (x86)\Pandoc\pandoc.exe",
            ],
        },
    ),
    (
        "7z",
        ToolDef {
            exe_names: &["7z.exe"],
            progfile_patterns: &["7-Zip"],
            known_paths: &[
                r"C:\Program Files\7-Zip\7z.exe",
                r"C:\Program Files (x86)\7-Zip\7z.exe",
            ],
        },
    ),
];

static BUNDLED_TOOLS_DIR: OnceLock<Option<PathBuf>> = OnceLock::new();

pub fn init_bundled_tools(resource_dir: &Path) {
    let tools_dir = resource_dir.join("tools");
    let _ = BUNDLED_TOOLS_DIR.set(if tools_dir.exists() { Some(tools_dir) } else { None });
}

pub fn bundled_tools_dir() -> Option<PathBuf> {
    BUNDLED_TOOLS_DIR.get_or_init(|| {
        // 开发/测试环境 fallback：CARGO_MANIFEST_DIR/../tools-bundle/packed
        // 生产环境此路径不存在，返回 None（由 init_bundled_tools 设置实际路径）
        let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .map(|p| p.join("tools-bundle").join("packed"));
        dev_path.filter(|p| p.exists())
    }).clone()
}

fn find_bundled_tool(cmd: &str) -> Option<String> {
    let dir = bundled_tools_dir()?;
    if let Ok(entries) = std::fs::read_dir(&dir) {
        // 收集所有子目录
        let mut subdirs: Vec<_> = entries.flatten().filter(|e| e.path().is_dir()).collect();

        // 优先级 1：工具目录名 == 命令名（如 packed/python/python.exe 优先于
        // packed/libreoffice/program/python.exe，后者是 LibreOffice 内部 Python，
        // 缺少 site-packages，不能跑外部脚本）
        let target_name = cmd.to_lowercase();
        subdirs.sort_by_key(|e| {
            let name = e.file_name().to_string_lossy().to_lowercase();
            name != target_name
        });

        for entry in &subdirs {
            let path = entry.path();
            // 直接在工具目录下查找
            let with_exe = path.join(format!("{}.exe", cmd));
            if with_exe.exists() {
                return Some(with_exe.to_string_lossy().to_string());
            }
            let without_exe = path.join(cmd);
            if without_exe.exists() {
                return Some(without_exe.to_string_lossy().to_string());
            }
            // 在常见子目录中查找 (bin, program, app/bin 等)
            for subdir in &["bin", "program", "app/bin", "Library/bin"] {
                let subpath = path.join(subdir).join(format!("{}.exe", cmd));
                if subpath.exists() {
                    return Some(subpath.to_string_lossy().to_string());
                }
                let subpath_no_exe = path.join(subdir).join(cmd);
                if subpath_no_exe.exists() {
                    return Some(subpath_no_exe.to_string_lossy().to_string());
                }
            }
        }
    }
    None
}

fn is_in_path(name: &str) -> bool {
    hide_console(Command::new(name))
        .arg("--version")
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .status()
        .is_ok()
}

/// 在 PATH 中查找可执行文件的完整路径
fn which_in_path(name: &str) -> Option<String> {
    let path_var = std::env::var("PATH").ok()?;
    let exe_name = if name.ends_with(".exe") {
        name.to_string()
    } else {
        format!("{}.exe", name)
    };
    for dir in path_var.split(';') {
        if dir.is_empty() {
            continue;
        }
        let candidate = std::path::Path::new(dir).join(&exe_name);
        if candidate.exists() {
            return Some(candidate.to_string_lossy().to_string());
        }
    }
    None
}

/// Get all Program Files directories across all drives
fn get_all_programfiles_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();

    // Known standard paths
    for pf in [r"C:\Program Files", r"C:\Program Files (x86)"] {
        if Path::new(pf).exists() {
            dirs.push(PathBuf::from(pf));
        }
    }

    // Also check from environment variables
    for var in &["PROGRAMFILES", "PROGRAMFILES(X86)", "ProgramFiles", "ProgramFiles(x86)"] {
        if let Ok(val) = std::env::var(var) {
            let p = PathBuf::from(&val);
            if p.exists() && !dirs.contains(&p) {
                dirs.push(p);
            }
        }
    }

    // Scan all available drives for Program Files directories
    // Try drive letters A-Z
    for letter in 'C'..='Z' {
        let drive = format!("{}:\\", letter);
        let drive_path = Path::new(&drive);
        if drive_path.exists() {
            for sub in &["Program Files", "Program Files (x86)"] {
                let candidate = drive_path.join(sub);
                if candidate.exists() && !dirs.contains(&candidate) {
                    dirs.push(candidate);
                }
            }
        }
    }

    dirs
}

/// Scan Program Files directories for a pattern match
fn scan_program_files(pattern: &str) -> Vec<PathBuf> {
    let mut results = Vec::new();
    let roots = get_all_programfiles_dirs();

    for root in &roots {
        if let Ok(entries) = std::fs::read_dir(root) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if name.contains(pattern) && entry.path().is_dir() {
                    results.push(entry.path());
                }
            }
        }
    }

    // Recursively search up to 2 levels deep for the executable
    // Common nesting: ProgramDir/bin/exe or ProgramDir/program/exe or ProgramDir/Library/bin/exe
    let mut deeper = Vec::new();
    for dir in &results {
        let subdirs_to_check = ["bin", "program", "Library/bin", ""];
        for sub in &subdirs_to_check {
            let candidate = if sub.is_empty() {
                dir.clone()
            } else {
                dir.join(sub)
            };
            if candidate.exists() {
                deeper.push(candidate);
            }
        }
    }
    results.extend(deeper);
    results
}

/// Build the full tool cache (runs once)
fn build_tool_cache() -> HashMap<String, String> {
    let mut cache = HashMap::new();

    // Check each tool definition
    for (key, def) in TOOL_DEFS {
        if let Some(path) = find_tool(def) {
            cache.insert(key.to_string(), path.clone());
            // Also store aliases
            for alias in def.exe_names {
                let alias_key = alias.trim_end_matches(".exe").to_string();
                if !cache.contains_key(&alias_key) {
                    cache.insert(alias_key, path.clone());
                }
            }
        }
    }

    cache
}

fn tool_cache() -> &'static HashMap<String, String> {
    TOOL_CACHE.get_or_init(build_tool_cache)
}

/// Find a tool by its definition
fn find_tool(def: &ToolDef) -> Option<String> {
    // 1. Check bundled tools
    for exe in def.exe_names {
        let name = exe.trim_end_matches(".exe");
        if let Some(path) = find_bundled_tool(name) {
            return Some(path);
        }
    }

    // 2. Try PATH lookup（返回完整路径，避免工作目录问题）
    for exe in def.exe_names {
        let name = exe.trim_end_matches(".exe");
        if let Some(full_path) = which_in_path(name) {
            return Some(full_path);
        }
    }

    // 3. Check known paths
    for path in def.known_paths {
        if Path::new(path).exists() {
            return Some(path.to_string());
        }
    }

    // 4. Scan Program Files
    for pattern in def.progfile_patterns {
        let dirs = scan_program_files(pattern);
        for exe in def.exe_names {
            for dir in &dirs {
                let candidate = dir.join(exe);
                if candidate.exists() {
                    return Some(candidate.to_string_lossy().to_string());
                }
            }
        }
    }

    // 5. Check user home / AppData paths
    if let Ok(home) = std::env::var("USERPROFILE") {
        let appdata_paths = [
            format!(r"{}\AppData\Local\Programs\Python", home),
            format!(r"{}\scoop\apps", home),
            format!(r"{}\AppData\Local\Microsoft\WinGet\Packages", home),
        ];
        for base in &appdata_paths {
            if let Ok(entries) = std::fs::read_dir(base) {
                for entry in entries.flatten() {
                    let name = entry.file_name().to_string_lossy().to_string();
                    for pattern in def.progfile_patterns {
                        if name.contains(pattern) && entry.path().is_dir() {
                            for exe in def.exe_names {
                                // Recursively search up to 2 levels
                                let candidates = [
                                    entry.path().join(exe),
                                    entry.path().join("bin").join(exe),
                                    entry.path().join("Scripts").join(exe),
                                ];
                                for c in &candidates {
                                    if c.exists() {
                                        return Some(c.to_string_lossy().to_string());
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    None
}

/// Resolve command path: full path if found, otherwise return cmd as-is
pub fn resolve_command(cmd: &str) -> String {
    let cache = tool_cache();

    // Check cache for exact match or with .exe suffix
    if let Some(path) = cache.get(cmd) {
        return path.clone();
    }
    let with_exe = format!("{}.exe", cmd);
    if let Some(path) = cache.get(&with_exe) {
        return path.clone();
    }

    // Fallback: try PATH
    cmd.to_string()
}

/// Check if a tool is available
pub fn check_command_available(cmd: &str) -> bool {
    let cache = tool_cache();

    if cache.contains_key(cmd) {
        return true;
    }

    let with_exe = format!("{}.exe", cmd);
    if cache.contains_key(&with_exe) {
        return true;
    }

    // Fallback to PATH
    is_in_path(cmd)
}

#[tauri::command]
pub fn check_external_tools() -> serde_json::Value {
    let bundled = bundled_tools_dir().is_some();
    // 检测 RapidOCR 是否就绪（需要 Python + 脚本 + 模型目录）
    let rapidocr_ready = {
        let python_ok = check_command_available("python") || check_command_available("python3");
        python_ok && rapidocr_script_exists()
    };
    // 检测 Whisper 是否就绪（需要 Python + 脚本）
    let whisper_ready = {
        let python_ok = check_command_available("python") || check_command_available("python3");
        python_ok && whisper_script_exists()
    };
    serde_json::json!({
        "bundled": bundled,
        "libreoffice": check_command_available("soffice") || check_command_available("libreoffice"),
        "ffmpeg": check_command_available("ffmpeg"),
        "python": check_command_available("python") || check_command_available("python3"),
        "rapidocr": rapidocr_ready,
        "whisper": whisper_ready,
        "poppler": check_command_available("pdftoppm"),
        "pdftotext": check_command_available("pdftotext"),
        "pandoc": check_command_available("pandoc"),
        "7z": check_command_available("7z"),
    })
}

/// 检测 RapidOCR 脚本是否存在（模型目录可选，首次使用时自动下载）
fn rapidocr_script_exists() -> bool {
    if let Some(dir) = bundled_tools_dir() {
        let script = dir.join("rapidocr").join("scripts").join("ocr_engine.py");
        return script.exists();
    }
    false
}

/// 检测 Whisper 脚本是否存在
fn whisper_script_exists() -> bool {
    if let Some(dir) = bundled_tools_dir() {
        let script = dir.join("whisper").join("scripts").join("transcribe.py");
        return script.exists();
    }
    false
}

#[tauri::command]

/// Execute an external command and return output
pub fn execute_command(program: &str, args: &[&str]) -> Result<String, String> {
    let mut cmd = hide_console(Command::new(program));
    for arg in args {
        cmd.arg(arg);
    }
    let output = cmd
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .output()
        .map_err(|e| format!("执行命令失败: {}", e))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("命令执行失败: {}", stderr))
    }
}

/// Find soffice executable (LibreOffice)
pub fn convert_with_libreoffice(
    input_path: &str,
    output_path: &str,
    format: &str,
) -> Result<String, String> {
    let program = if check_command_available("soffice") {
        resolve_command("soffice")
    } else if check_command_available("libreoffice") {
        resolve_command("libreoffice")
    } else {
        return Err(
            "未检测到LibreOffice，请安装后使用: https://www.libreoffice.org/download/".to_string(),
        );
    };

    let abs_input = abs_path(input_path);
    let abs_output = abs_path(output_path);
    let output_dir = Path::new(&abs_output)
        .parent()
        .ok_or("无法获取输出目录")?
        .to_string_lossy()
        .to_string();

    // 使用默认 UserInstallation（%APPDATA%\LibreOffice\4）。
    // 不要用临时目录：临时目录是全新的、未初始化的，LibreOffice 在 --headless 模式下
    // 无法完成首次初始化（首次运行需要弹终端让用户确认安装），导致转换失败。
    // 默认 profile 在用户首次运行 LibreOffice 时已交互式完成初始化，后续可正常使用。
    eprintln!("[debug] LO cmd: \"{}\" --headless --convert-to {} --outdir \"{}\" \"{}\"",
        program, format, output_dir, abs_input);

    // 直接启动 soffice.com（控制台版本，正确处理 stdout/stderr）
    // 如果存在 soffice.com 则优先使用，否则用原路径
    let program_path = std::path::Path::new(&program);
    let soffice_com = program_path.with_file_name("soffice.com");
    let actual_program = if soffice_com.exists() {
        soffice_com.to_string_lossy().to_string()
    } else {
        program.clone()
    };

    let mut cmd = hide_console(Command::new(&actual_program));
    cmd.arg("--headless")
        .arg("--convert-to")
        .arg(format)
        .arg("--outdir")
        .arg(&output_dir)
        .arg(&abs_input)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());

    // 设置干净的 PATH：只包含系统目录 + LibreOffice program 目录。
    // 不能继承父进程 PATH：父进程 PATH 已被 init_tools 注入 bundled Python/FFmpeg 等，
    // 会导致 LibreOffice 启动子进程 python.exe 时从 PATH 找到 bundled Python
    // （无 PYTHONHOME 配置），报 "Could not find platform independent libraries <prefix>"，
    // 进而 docx/xlsx/csv 等用 Python 实现的导出 filter 加载失败（no export filter）。
    // LibreOffice 自带 python.exe + python-core-3.x/lib 完整库，用干净 PATH 让它用自己那个。
    if let Some(program_dir) = std::path::Path::new(&actual_program).parent() {
        let clean_path = format!(
            "C:\\Windows\\System32;C:\\Windows;C:\\Windows\\System32\\Wbem;{}",
            program_dir.to_string_lossy()
        );
        cmd.env("PATH", &clean_path);
        cmd.current_dir(program_dir);
        // 给 LibreOffice 内置 Python 显式指定 PYTHONHOME，确保子进程能找到 lib
        if let Ok(entries) = std::fs::read_dir(program_dir) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if name.starts_with("python-core-") && entry.path().is_dir() {
                    cmd.env("PYTHONHOME", entry.path().to_string_lossy().to_string());
                    break;
                }
            }
        }
    }

    let output = cmd
        .output()
        .map_err(|e| format!("执行LibreOffice失败: {}", e))?;

    if output.status.success() {
        // LibreOffice --convert-to 只支持指定输出目录，不支持输出文件名。
        // 输出文件名固定为「输入文件 stem + 目标格式扩展名」。
        // 这里把实际生成的文件 rename 到调用方期望的 output_path。
        let input_p = Path::new(input_path);
        let stem = input_p
            .file_stem()
            .ok_or("无法获取输入文件名")?
            .to_string_lossy()
            .to_string();
        // format 可能是 "pdf" 或 "csv:MS Excel 2007 XML" 之类带过滤器的写法，只取冒号前的部分作为扩展名
        let ext = format.split(':').next().unwrap_or(format);
        let actual_out = Path::new(&output_dir).join(format!("{}.{}", stem, ext));

        if !Path::new(output_path).exists() && actual_out.exists() {
            // 实际输出文件存在但调用方期望路径不存在 → 需要 rename
            std::fs::rename(&actual_out, output_path)
                .map_err(|e| format!("重命名输出文件失败 {:?} -> {:?}: {}", actual_out, output_path, e))?;
        }
        Ok(format!("转换成功: {}", output_path))
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        Err(format!(
            "LibreOffice转换失败 (exit={}): stdout={} stderr={}",
            output.status, stdout, stderr
        ))
    }
}

/// Execute FFmpeg
pub fn execute_ffmpeg(args: &[&str]) -> Result<String, String> {
    if !check_command_available("ffmpeg") {
        return Err("未检测到FFmpeg，请安装后使用: https://ffmpeg.org/download.html".to_string());
    }
    let cmd = resolve_command("ffmpeg");
    execute_command(&cmd, args)
}

/// Execute Python
pub fn execute_python(script_path: &str, args: &[&str]) -> Result<String, String> {
    let python_cmd = if check_command_available("python") {
        resolve_command("python")
    } else if check_command_available("python3") {
        resolve_command("python3")
    } else {
        return Err("未检测到Python，请安装后使用: https://www.python.org/downloads/".to_string());
    };

    let mut cmd_args = vec![script_path];
    cmd_args.extend_from_slice(args);
    execute_command(&python_cmd, &cmd_args)
}

pub fn execute_7z(args: &[&str]) -> Result<String, String> {
    if !check_command_available("7z") {
        return Err("未检测到7z，请安装后使用: https://7-zip.org/download.html".to_string());
    }
    let cmd = resolve_command("7z");
    let output = hide_console(Command::new(&cmd))
        .args(args)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .output()
        .map_err(|e| format!("执行7z失败: {}", e))?;

    if output.status.success() {
        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        Ok(stdout)
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("7z执行失败: {}", stderr))
    }
}

/// Execute poppler pdftoppm
pub fn convert_pdf_to_images(
    input_path: &str,
    output_dir: &str,
    format: &str,
    dpi: u32,
) -> Result<String, String> {
    if !check_command_available("pdftoppm") {
        return Err("未检测到poppler-utils，请安装后使用: https://github.com/oschwartz10612/poppler-windows/releases".to_string());
    }

    let cmd = resolve_command("pdftoppm");
    let output_prefix = Path::new(output_dir).join("page");
    let format_arg = format!("-{}", format);
    let dpi_arg = dpi.to_string();
    let output_prefix_str = output_prefix.to_string_lossy();

    let args = vec![
        format_arg.as_str(),
        "-r",
        dpi_arg.as_str(),
        input_path,
        output_prefix_str.as_ref(),
    ];

    execute_command(&cmd, &args)?;
    Ok(format!("PDF转图片完成，输出目录: {}", output_dir))
}
