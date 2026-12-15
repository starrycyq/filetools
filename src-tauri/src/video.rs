use crate::tools::execute_ffmpeg;
use crate::tools::hide_console;
use std::fs;
use std::path::Path;
use std::process::Command;

#[tauri::command]
pub fn compress_video(
    input_path: String,
    output_path: String,
    quality: String,
) -> Result<String, String> {
    let crf = match quality.as_str() {
        "high" => "18",
        "medium" => "23",
        "low" => "28",
        _ => "23",
    };

    let args = vec![
        "-i",
        &input_path,
        "-c:v",
        "libx264",
        "-crf",
        crf,
        "-preset",
        "medium",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        &output_path,
    ];

    execute_ffmpeg(&args)?;
    Ok(format!("视频压缩完成: {}", output_path))
}

#[tauri::command]
pub fn convert_video_format(
    input_path: String,
    output_path: String,
    _format: String,
) -> Result<String, String> {
    // 格式由输出文件扩展名决定，format 参数仅用于前端展示
    let args = vec!["-i", &input_path, "-c", "copy", &output_path];
    execute_ffmpeg(&args)?;
    Ok(format!("格式转换完成: {}", output_path))
}

#[tauri::command]
pub fn video_to_gif(
    input_path: String,
    output_path: String,
    fps: u32,
    width: u32,
) -> Result<String, String> {
    let filter = format!("fps={},scale={}:-1:flags=lanczos", fps, width);

    let args = vec!["-i", &input_path, "-vf", &filter, "-y", &output_path];

    execute_ffmpeg(&args)?;
    Ok(format!("GIF生成完成: {}", output_path))
}

#[tauri::command]
pub fn extract_video_segment(
    input_path: String,
    output_path: String,
    start: String,
    end: String,
) -> Result<String, String> {
    let args = vec![
        "-i",
        &input_path,
        "-ss",
        &start,
        "-to",
        &end,
        "-c",
        "copy",
        &output_path,
    ];

    execute_ffmpeg(&args)?;
    Ok(format!("视频片段提取完成: {}", output_path))
}

#[tauri::command]
pub fn extract_audio(input_path: String, output_path: String) -> Result<String, String> {
    let args = vec![
        "-i",
        &input_path,
        "-vn",
        "-acodec",
        "copy",
        &output_path,
    ];

    execute_ffmpeg(&args)?;
    Ok(format!("音频提取完成: {}", output_path))
}

#[tauri::command]
pub fn merge_videos(input_paths: Vec<String>, output_path: String) -> Result<String, String> {
    if input_paths.len() < 2 {
        return Err("请选择至少两个视频文件".to_string());
    }

    // 检查文件名是否包含换行符（防止 concat 列表注入）
    for p in &input_paths {
        if p.contains('\n') || p.contains('\r') {
            return Err(format!("文件路径包含非法字符（换行符）: {}", p));
        }
    }

    // 使用 tempfile 创建临时列表文件（原子创建 + 自动清理）
    let temp_dir = tempfile::tempdir().map_err(|e| format!("创建临时目录失败: {}", e))?;
    let list_path = temp_dir.path().join("video_list.txt");
    let list_content = input_paths
        .iter()
        .map(|p| format!("file '{}'", p.replace('\'', "'\\''")))
        .collect::<Vec<_>>()
        .join("\n");
    std::fs::write(&list_path, list_content).map_err(|e| format!("创建临时文件失败: {}", e))?;

    let list_str = list_path.to_string_lossy();
    let args = vec![
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        &list_str,
        "-c",
        "copy",
        &output_path,
    ];
    execute_ffmpeg(&args)?;
    // temp_dir 离开作用域时自动清理
    Ok(format!("视频合并完成: {}", output_path))
}

#[tauri::command]
pub fn get_video_info(input_path: String) -> Result<String, String> {
    if !crate::tools::check_command_available("ffprobe") {
        return Err(
            "未检测到ffprobe，请安装FFmpeg后使用: https://ffmpeg.org/download.html".to_string(),
        );
    }
    let ffprobe_cmd = crate::tools::resolve_command("ffprobe");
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
            if let Some(duration) = format.get("duration").and_then(|v| v.as_str()) {
                let secs: f64 = duration.parse().unwrap_or(0.0);
                let h = (secs / 3600.0) as u32;
                let m = ((secs % 3600.0) / 60.0) as u32;
                let s = (secs % 60.0) as u32;
                info.push_str(&format!("时长: {:02}:{:02}:{:02}\n", h, m, s));
            }
            if let Some(size) = format.get("size").and_then(|v| v.as_str()) {
                let bytes: u64 = size.parse().unwrap_or(0);
                let mb = bytes as f64 / 1_048_576.0;
                info.push_str(&format!("文件大小: {:.1} MB\n", mb));
            }
            if let Some(bitrate) = format.get("bit_rate").and_then(|v| v.as_str()) {
                let bps: u64 = bitrate.parse().unwrap_or(0);
                if bps > 1_000_000 {
                    info.push_str(&format!("比特率: {:.0} kbps\n", bps as f64 / 1000.0));
                } else {
                    info.push_str(&format!("比特率: {:.0} bps\n", bps));
                }
            }
        }
        if let Some(streams) = json.get("streams").and_then(|v| v.as_array()) {
            for stream in streams {
                let codec = stream
                    .get("codec_type")
                    .and_then(|v| v.as_str())
                    .unwrap_or("?");
                let codec_name = stream
                    .get("codec_name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("?");
                if codec == "video" {
                    let w = stream.get("width").and_then(|v| v.as_u64()).unwrap_or(0);
                    let h = stream.get("height").and_then(|v| v.as_u64()).unwrap_or(0);
                    let fps = stream
                        .get("r_frame_rate")
                        .and_then(|v| v.as_str())
                        .unwrap_or("?");
                    info.push_str(&format!(
                        "视频: {} | {}x{} | {} fps\n",
                        codec_name, w, h, fps
                    ));
                } else if codec == "audio" {
                    let sample_rate = stream
                        .get("sample_rate")
                        .and_then(|v| v.as_str())
                        .unwrap_or("?");
                    let channels = stream.get("channels").and_then(|v| v.as_u64()).unwrap_or(0);
                    info.push_str(&format!(
                        "音频: {} | {} Hz | {} 声道\n",
                        codec_name, sample_rate, channels
                    ));
                }
            }
        }
        if info.is_empty() {
            info = "未获取到视频信息".to_string();
        }
        Ok(info)
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("获取视频信息失败: {}", stderr))
    }
}

// ========== 字幕与蒙版（原子工具） ==========

/// 解析 SRT 字幕文件为 (start_seconds, end_seconds, text) 列表
fn parse_srt(srt_path: &Path) -> Result<Vec<(f64, f64, String)>, String> {
    let content = fs::read_to_string(srt_path)
        .map_err(|e| format!("读取字幕文件失败: {}", e))?;

    let mut subtitles = Vec::new();
    let blocks: Vec<&str> = content.split("\n\n").collect();

    for block in blocks {
        let block = block.trim();
        if block.is_empty() {
            continue;
        }
        let lines: Vec<&str> = block.lines().collect();
        if lines.len() < 3 {
            continue;
        }

        // 第二行是时间轴: 00:00:01,000 --> 00:00:03,000
        let time_line = lines[1];
        let parts: Vec<&str> = time_line.split("-->").collect();
        if parts.len() != 2 {
            continue;
        }

        let start = parse_srt_time(parts[0].trim())?;
        let end = parse_srt_time(parts[1].trim())?;

        // 第三行及以后是字幕文本
        let text = lines[2..].join(" ");
        let text = text.trim().to_string();
        if !text.is_empty() {
            subtitles.push((start, end, text));
        }
    }
    Ok(subtitles)
}

/// 解析 SRT 时间戳为秒数: 00:00:01,234 或 00:00:01.234 -> 1.234
fn parse_srt_time(time_str: &str) -> Result<f64, String> {
    let parts: Vec<&str> = time_str.split(|c| c == ':' || c == ',' || c == '.').collect();
    if parts.len() != 4 {
        return Err(format!("时间格式错误: {}", time_str));
    }
    let h: f64 = parts[0].parse().map_err(|e| format!("解析小时失败: {}", e))?;
    let m: f64 = parts[1].parse().map_err(|e| format!("解析分钟失败: {}", e))?;
    let s: f64 = parts[2].parse().map_err(|e| format!("解析秒失败: {}", e))?;
    let ms: f64 = parts[3].parse().map_err(|e| format!("解析毫秒失败: {}", e))?;
    Ok(h * 3600.0 + m * 60.0 + s + ms / 1000.0)
}

/// 生成 ffmpeg drawtext 滤镜字符串
fn build_drawtext_filter(
    subtitles: &[(f64, f64, String)],
    font_size: u32,
    bottom_mask: u32,
) -> String {
    // 跨平台字体路径（ffmpeg 滤镜需对冒号转义）
    #[cfg(target_os = "windows")]
    let font_path = "C\\:/Windows/Fonts/msyh.ttc";
    #[cfg(target_os = "macos")]
    let font_path = "/System/Library/Fonts/PingFang.ttc";
    #[cfg(target_os = "linux")]
    let font_path = "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc";
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    let font_path = "";
    let y_pos = format!("h-{}", bottom_mask.saturating_sub(60));

    let filters: Vec<String> = subtitles
        .iter()
        .map(|(start, end, text)| {
            let escaped = text
                .replace('\\', "\\\\")
                .replace(':', "\\:")
                .replace('\'', "'\\''")
                .replace('%', "\\%");
            format!(
                "drawtext=text='{}':fontfile='{}':fontsize={}:fontcolor=white:borderw=2:bordercolor=black:x=(w-tw)/2:y={}:enable='between(t,{},{})'",
                escaped, font_path, font_size, y_pos, start, end
            )
        })
        .collect();

    filters.join(",")
}

/// 烧录字幕到视频（原子工具）
#[tauri::command]
pub fn burn_subtitle(
    input_path: String,
    subtitle_path: String,
    output_path: String,
    font_size: u32,
    bottom_mask: u32,
) -> Result<String, String> {
    let subtitles = parse_srt(Path::new(&subtitle_path))?;
    let vf_filter = build_drawtext_filter(&subtitles, font_size, bottom_mask);

    execute_ffmpeg(&[
        "-y",
        "-i", &input_path,
        "-vf", &vf_filter,
        "-c:v", "libx264", "-preset", "fast",
        "-c:a", "copy",
        &output_path,
    ])?;
    Ok(format!("字幕烧录完成: {}", output_path))
}

/// 添加上下蒙版（原子工具）
#[tauri::command]
pub fn add_mask(
    input_path: String,
    output_path: String,
    top_mask: u32,
    bottom_mask: u32,
) -> Result<String, String> {
    let mask_filter = format!(
        "drawbox=x=0:y=0:w=iw:h={}:color=black:t=fill,drawbox=x=0:y=ih-{}:w=iw:h={}:color=black:t=fill",
        top_mask, bottom_mask, bottom_mask
    );
    execute_ffmpeg(&[
        "-y",
        "-i", &input_path,
        "-vf", &mask_filter,
        "-c:v", "libx264", "-preset", "fast",
        "-c:a", "copy",
        &output_path,
    ])?;
    Ok(format!("蒙版添加完成: {}", output_path))
}
