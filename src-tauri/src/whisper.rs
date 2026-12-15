use std::path::PathBuf;
use crate::tools::hide_console;
use std::process::Command;
use std::sync::OnceLock;

use crate::tools;

/// 缓存的可用 Python 路径（含 faster-whisper）
static PREFERRED_PYTHON: OnceLock<Option<String>> = OnceLock::new();

/// 解析 bundled whisper 脚本路径
fn whisper_script_path() -> Option<PathBuf> {
    // 优先查找 bundled 工具目录
    if let Some(dir) = crate::tools::bundled_tools_dir() {
        let script = dir.join("whisper").join("scripts").join("transcribe.py");
        if script.exists() {
            return Some(script);
        }
    }
    // 开发模式：从源码目录查找
    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("tools-bundle")
        .join("packed")
        .join("whisper")
        .join("scripts")
        .join("transcribe.py");
    if dev_path.exists() {
        return Some(dev_path);
    }
    None
}

/// 测试给定的 python 可执行文件能否 import faster_whisper
fn python_has_faster_whisper(python_path: &str) -> bool {
    let output = hide_console(Command::new(python_path))
        .args(["-c", "import faster_whisper"])
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .output();
    match output {
        Ok(out) => out.status.success(),
        Err(_) => false,
    }
}

/// 查找可用的 Python（含 faster-whisper 依赖）
/// 优先级：
///   1. tools::resolve_command("python") 若已装 faster-whisper
///   2. PATH 中所有 python.exe 逐个测试（包括 bundled python）
///   3. 都不行返回 None
fn find_python_with_whisper() -> Option<String> {
    PREFERRED_PYTHON
        .get_or_init(|| {
            // 1. 先试默认 resolve_command("python")
            if tools::check_command_available("python") {
                let candidate = tools::resolve_command("python");
                if python_has_faster_whisper(&candidate) {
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
                        if python_has_faster_whisper(&candidate_str) {
                            return Some(candidate_str);
                        }
                    }
                }
            }
            // 3. 也试试 python3
            if tools::check_command_available("python3") {
                let candidate = tools::resolve_command("python3");
                if python_has_faster_whisper(&candidate) {
                    return Some(candidate);
                }
            }
            None
        })
        .clone()
}

/// 检查 Whisper 是否可用（需要 Python + 脚本 + 模型）
fn check_whisper_available() -> Result<(String, PathBuf), String> {
    let python_cmd = find_python_with_whisper().ok_or_else(|| {
        "未找到安装了 faster-whisper 的 Python，请运行: pip install faster-whisper".to_string()
    })?;
    let script = whisper_script_path()
        .ok_or_else(|| "未找到 Whisper 脚本，请运行 download-tools.ps1 下载".to_string())?;
    Ok((python_cmd, script))
}

/// 调用 Python Whisper 脚本
fn run_whisper(args: &[&str]) -> Result<String, String> {
    let (python_cmd, script) = check_whisper_available()?;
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
        Err(format!("Whisper执行失败: {}", stderr))
    }
}

/// 音频/视频转文字（生成 SRT 字幕文件）
///
/// 自动检测输入类型：视频文件先提取音频再识别，音频文件直接识别。
///
/// 参数：
/// - input_path: 音频或视频文件路径
/// - output_path: 输出 SRT 文件路径
/// - model_size: 模型大小（tiny/base/small/medium/large-v3）
/// - language: 语言代码（zh/en/ja 等，空字符串表示自动检测）
#[tauri::command]
pub fn transcribe(
    input_path: String,
    output_path: String,
    model_size: String,
    language: String,
) -> Result<String, String> {
    // 检测是否为视频文件（按扩展名判断）
    let ext = std::path::Path::new(&input_path)
        .extension()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();
    let is_video = matches!(ext.as_str(), "mp4" | "mkv" | "avi" | "mov" | "webm" | "flv" | "wmv");

    if is_video {
        // 先提取音频到临时文件
        let temp_dir = tempfile::tempdir().map_err(|e| format!("创建临时目录失败: {}", e))?;
        let audio_path = temp_dir.path().join("extracted_audio.wav");

        tools::execute_ffmpeg(&[
            "-i",
            &input_path,
            "-vn",
            "-acodec",
            "pcm_s16le",
            "-ar",
            "16000",
            "-ac",
            "1",
            "-y",
            audio_path.to_string_lossy().as_ref(),
        ])?;

        run_whisper(&[
            "transcribe",
            audio_path.to_string_lossy().as_ref(),
            &output_path,
            &model_size,
            &language,
        ])?;
        Ok(format!("视频语音识别完成: {}", output_path))
    } else {
        run_whisper(&[
            "transcribe",
            &input_path,
            &output_path,
            &model_size,
            &language,
        ])?;
        Ok(format!("语音识别完成: {}", output_path))
    }
}

