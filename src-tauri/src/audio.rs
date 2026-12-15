use std::process::Command;
use crate::tools::hide_console;

use crate::tools;

#[tauri::command]
pub fn convert_audio_format(
    input_path: String,
    output_path: String,
    bitrate: String,
    sample_rate: String,
) -> Result<String, String> {
    let ext = output_path
        .rsplit('.')
        .next()
        .unwrap_or("mp3")
        .to_lowercase();
    let mut args = vec!["-i", &input_path];

    // Set codec and options based on output format
    match ext.as_str() {
        "mp3" => {
            args.extend(["-c:a", "libmp3lame"]);
            if !bitrate.is_empty() {
                args.extend(["-b:a", &bitrate]);
            }
        }
        "aac" => {
            args.extend(["-c:a", "aac"]);
            if !bitrate.is_empty() {
                args.extend(["-b:a", &bitrate]);
            }
        }
        "flac" => {
            args.extend(["-c:a", "flac"]);
        }
        "ogg" => {
            args.extend(["-c:a", "libvorbis"]);
            if !bitrate.is_empty() {
                args.extend(["-q:a", &bitrate]);
            }
        }
        "wav" => {
            args.extend(["-c:a", "pcm_s16le"]);
        }
        "opus" => {
            args.extend(["-c:a", "libopus"]);
            if !bitrate.is_empty() {
                args.extend(["-b:a", &bitrate]);
            }
        }
        _ => {
            args.extend(["-c:a", "libmp3lame"]);
            if !bitrate.is_empty() {
                args.extend(["-b:a", &bitrate]);
            }
        }
    }

    if !sample_rate.is_empty() {
        args.extend(["-ar", &sample_rate]);
    }

    args.extend(["-y", &output_path]);
    tools::execute_ffmpeg(&args)?;
    Ok(format!("音频转换完成: {}", output_path))
}

#[tauri::command]
pub fn compress_audio(
    input_path: String,
    output_path: String,
    bitrate: String,
) -> Result<String, String> {
    let args = vec![
        "-i",
        &input_path,
        "-c:a",
        "libmp3lame",
        "-b:a",
        &bitrate,
        "-y",
        &output_path,
    ];
    tools::execute_ffmpeg(&args)?;
    Ok(format!("音频压缩完成: {}", output_path))
}

#[tauri::command]
pub fn trim_audio(
    input_path: String,
    output_path: String,
    start: String,
    duration: String,
) -> Result<String, String> {
    let mut args = vec!["-i", &input_path];
    if !start.is_empty() {
        args.extend(["-ss", &start]);
    }
    if !duration.is_empty() {
        args.extend(["-t", &duration]);
    }
    args.extend(["-c", "copy", "-y", &output_path]);
    tools::execute_ffmpeg(&args)?;
    Ok(format!("音频裁剪完成: {}", output_path))
}

#[tauri::command]
pub fn merge_audio(input_paths: Vec<String>, output_path: String) -> Result<String, String> {
    if input_paths.len() < 2 {
        return Err("请选择至少两个音频文件".to_string());
    }

    // 检查文件名是否包含换行符（防止 concat 列表注入）
    for p in &input_paths {
        if p.contains('\n') || p.contains('\r') {
            return Err(format!("文件路径包含非法字符（换行符）: {}", p));
        }
    }

    // 使用 tempfile 创建临时列表文件（原子创建 + 自动清理）
    let temp_dir = tempfile::tempdir().map_err(|e| format!("创建临时目录失败: {}", e))?;
    let list_path = temp_dir.path().join("audio_list.txt");
    let list_content = input_paths
        .iter()
        .map(|p| format!("file '{}'", p.replace('\'', "'\\''")))
        .collect::<Vec<_>>()
        .join("\n");
    std::fs::write(&list_path, list_content).map_err(|e| format!("创建临时文件失败: {}", e))?;

    let list_str = list_path.to_string_lossy();

    // 根据输出格式选择编码（-c copy 仅适用于相同编解码器的拼接）
    let out_ext = output_path
        .rsplit('.')
        .next()
        .unwrap_or("mp3")
        .to_lowercase();
    let codec = match out_ext.as_str() {
        "mp3" => "libmp3lame",
        "aac" | "m4a" => "aac",
        "flac" => "flac",
        "ogg" => "libvorbis",
        "wav" => "pcm_s16le",
        "opus" => "libopus",
        _ => "libmp3lame",
    };

    let args = vec![
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        &list_str,
        "-c:a",
        codec,
        "-y",
        &output_path,
    ];
    tools::execute_ffmpeg(&args)?;
    // temp_dir 离开作用域时自动清理
    Ok(format!("音频合并完成: {}", output_path))
}

#[tauri::command]
pub fn change_audio_speed(
    input_path: String,
    output_path: String,
    speed: f64,
    preserve_pitch: bool,
) -> Result<String, String> {
    let tempo = speed.max(0.1).min(100.0);
    let filter = if preserve_pitch {
        // atempo 单次支持 0.5~2.0，超出范围需要链式调用
        build_atempo_filter(tempo)
    } else {
        format!("asetrate=44100*{}", tempo)
    };

    let args = vec!["-i", &input_path, "-filter:a", &filter, "-y", &output_path];
    tools::execute_ffmpeg(&args)?;
    Ok(format!("变速完成: {}x -> {}", speed, output_path))
}

/// 构建 atempo 滤镜链，支持任意速度值
fn build_atempo_filter(speed: f64) -> String {
    if speed >= 0.5 && speed <= 2.0 {
        return format!("atempo={}", speed);
    }
    // 链式 atempo: atempo=2.0,atempo=2.0,atempo=1.25 实现 5x
    let mut remaining = speed;
    let mut parts = Vec::new();
    while remaining > 2.0 {
        parts.push("atempo=2.0".to_string());
        remaining /= 2.0;
    }
    while remaining < 0.5 {
        parts.push("atempo=0.5".to_string());
        remaining /= 0.5;
    }
    parts.push(format!("atempo={:.3}", remaining));
    parts.join(",")
}

#[tauri::command]
pub fn get_audio_info(input_path: String) -> Result<String, String> {
    if !tools::check_command_available("ffprobe") {
        return Err(
            "未检测到ffprobe，请安装FFmpeg后使用: https://ffmpeg.org/download.html".to_string(),
        );
    }
    let ffprobe_cmd = tools::resolve_command("ffprobe");
    let output = hide_console(Command::new(&ffprobe_cmd))
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            &input_path,
        ])
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .output()
        .map_err(|e| format!("执行 ffprobe 失败: {}", e))?;

    if output.status.success() {
        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        let json: serde_json::Value =
            serde_json::from_str(&stdout).map_err(|e| format!("解析信息失败: {}", e))?;

        let mut info = String::new();
        if let Some(format) = json.get("format") {
            if let Some(name) = format.get("format_name").and_then(|v| v.as_str()) {
                info.push_str(&format!("格式: {}\n", name));
            }
            if let Some(duration) = format.get("duration").and_then(|v| v.as_str()) {
                let secs: f64 = duration.parse().unwrap_or(0.0);
                let h = (secs / 3600.0) as u32;
                let m = ((secs % 3600.0) / 60.0) as u32;
                let s = (secs % 60.0) as u32;
                info.push_str(&format!("时长: {:02}:{:02}:{:02}\n", h, m, s));
            }
            if let Some(size) = format.get("size").and_then(|v| v.as_str()) {
                let bytes: u64 = size.parse().unwrap_or(0);
                info.push_str(&format!("文件大小: {:.1} MB\n", bytes as f64 / 1_048_576.0));
            }
            if let Some(bitrate) = format.get("bit_rate").and_then(|v| v.as_str()) {
                let bps: u64 = bitrate.parse().unwrap_or(0);
                info.push_str(&format!("比特率: {:.0} kbps\n", bps as f64 / 1000.0));
            }
        }
        if let Some(streams) = json.get("streams").and_then(|v| v.as_array()) {
            for stream in streams {
                let codec = stream
                    .get("codec_name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("?");
                let sample_rate = stream
                    .get("sample_rate")
                    .and_then(|v| v.as_str())
                    .unwrap_or("?");
                let channels = stream.get("channels").and_then(|v| v.as_u64()).unwrap_or(0);
                let ch_str = match channels {
                    1 => "单声道",
                    2 => "立体声",
                    6 => "5.1 声道",
                    8 => "7.1 声道",
                    _ => "",
                };
                info.push_str(&format!(
                    "编码: {} | {} Hz | {}{}\n",
                    codec, sample_rate, channels, ch_str
                ));
            }
        }
        if info.is_empty() {
            info = "未获取到音频信息".to_string();
        }
        Ok(info)
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("获取音频信息失败: {}", stderr))
    }
}
