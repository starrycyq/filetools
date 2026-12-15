use std::collections::HashMap;

fn init_cli_path() {
    // Find bundled tools relative to the executable
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            // dev: src-tauri/target/debug/ → project root is ../../../
            // release: src-tauri/target/release/ → same
            // bundled: alongside exe
            let candidates = [
                parent.join("../../../tools-bundle/packed"),  // dev
                parent.join("../../tools-bundle/packed"),     // alternate dev
                parent.join("../tools-bundle/packed"),        // near project
                parent.join("tools-bundle/packed"),           // alongside exe
                parent.join("tools"),                         // Tauri bundle resource
            ];
            for candidate in &candidates {
                let dir = if candidate.is_dir() {
                    candidate.canonicalize().ok()
                } else {
                    None
                };
                if let Some(dir) = dir {
                    let mut paths = vec![dir.to_string_lossy().to_string()];
                    if let Ok(entries) = std::fs::read_dir(&dir) {
                        for entry in entries.flatten() {
                            let p = entry.path();
                            if p.is_dir() {
                                paths.push(p.to_string_lossy().to_string());
                                for sub in &["bin", "program", "Library/bin"] {
                                    let subdir = p.join(sub);
                                    if subdir.exists() {
                                        paths.push(subdir.to_string_lossy().to_string());
                                    }
                                }
                            }
                        }
                    }
                    let current = std::env::var("PATH").unwrap_or_default();
                    // PATH 优先级策略：
                    //   - bundled 工具（ffmpeg/7z/poppler 等）放前面：完整版优先于系统精简版
                    //   - bundled python 放后面：避免缺依赖的 bundled python 阻塞 Whisper/OCR
                    //     (whisper.rs/ocr.rs 内部会智能选择有依赖的 python)
                    let bundled_python = dir.join("python").to_string_lossy().to_string();
                    let mut front = Vec::new();
                    let mut back = Vec::new();
                    for p in &paths {
                        if *p == bundled_python
                            || p.starts_with(&format!("{}\\", bundled_python))
                        {
                            back.push(p.clone());
                        } else {
                            front.push(p.clone());
                        }
                    }
                    let mut new_path = front;
                    new_path.push(current);
                    new_path.extend(back);
                    std::env::set_var("PATH", new_path.join(";"));
                    break;
                }
            }
        }
    }
}

pub fn run(args: Vec<String>) {
    let raw: Vec<String> = args.into_iter().skip(1).collect();
    if raw.is_empty() {
        return;
    }

    // Init PATH for bundled tools
    init_cli_path();

    // Init bundled tools dir（OCR/Whisper 等依赖此路径查找脚本）
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            app_lib::tools::init_bundled_tools(parent);
        }
    }

    match raw[0].as_str() {
        "--handshake" | "--identify" | "identify" => cmd_identify(),
        "--help" | "-h" => {
            let module = raw.get(1).map(|s| s.as_str());
            let command = raw.get(2).map(|s| s.as_str());
            cmd_help(module, command);
        }
        first => {
            let has_slash = first.contains('/');
            if !has_slash && raw.len() < 2 {
                println!("[err]{{\"code\":400,\"message\":\"用法: filetools.exe <模块> <命令> [参数...]\"}}");
                return;
            }
            let (module, func) = if has_slash {
                let parts: Vec<&str> = first.splitn(2, '/').collect();
                (parts[0].to_string(), parts[1].to_string())
            } else {
                (first.to_string(), raw[1].clone())
            };
            let param_start = if has_slash { 1 } else { 2 };
            let params = Params::parse(&raw[param_start..]);
            dispatch(&module, &func, &params);
        }
    }
}

fn cmd_identify() {
    let json = r#"{"name":"FileTools","version":"0.1.0","protocol":"1.0","tools":89,"modules":["pdf","image","office","file","text","video","audio","ocr","doc","webpage","whisper","tools"],"help":"用法: --help查看模块列表, --help <模块>查看工具, --help <模块> <命令>查看详情"}"#;
    println!("[ok]{}", json);
}

fn cmd_help(module: Option<&str>, command: Option<&str>) {
    match (module, command) {
        // Layer 1: --help → compact module list
        (None, None) => {
            println!("[PROTOCOL]");
            println!("  格式: filetools.exe <模块> <命令> [key=value ...]");
            println!("  输出: 每行一条 [tag]内容");
            println!("    标签: [ok]  成功");
            println!("          [err] 错误");
            println!("          [progress] 进度");
            println!("  发现: --help          模块列表");
            println!("        --help <模块>   模块内工具");
            println!("        --help <模块> <命令>  工具详情");
            println!("[/PROTOCOL]");
            println!();
            println!("[TUTORIAL]");
            println!("  参数格式: key=value，路径含空格时用引号包裹整个参数");
            println!("    例: filetools.exe pdf extract_pdf_text input=\"C:\\my file.pdf\" output=\"C:\\out.txt\"");
            println!("  多文件参数: 逗号分隔或重复key");
            println!("    例: filetools.exe pdf merge_pdfs files=a.pdf,b.pdf output=merged.pdf");
            println!("    例: filetools.exe pdf merge_pdfs files=a.pdf files=b.pdf output=merged.pdf");
            println!("  斜杠简写: 模块/命令 合并为一个参数");
            println!("    例: filetools.exe pdf/merge_pdfs files=a.pdf,b.pdf output=merged.pdf");
            println!("  调用方式: 直接传参数即进CLI模式（无需 --cli）");
            println!("    例: filetools.exe --handshake");
            println!("[/TUTORIAL]");
            println!();
            println!("[MODULES]");
            println!("  pdf        11个工具  PDF处理(合并/拆分/压缩/旋转/水印/加密/OCR)");
            println!("  image      16个工具  图片处理(压缩/裁剪/旋转/水印/滤镜/拼接)");
            println!("  office      7个工具  Office转换(Word/Excel/PPT↔PDF)");
            println!("  file       17个工具  文件管理(重命名/搜索/压缩/同步/对比)");
            println!("  text        5个工具  文本处理(CSV/替换/去重/编码/统计)");
            println!("  video       9个工具  视频处理(压缩/转码/GIF/截取/合并/字幕/蒙版)");
            println!("  audio       6个工具  音频处理(转码/压缩/裁剪/拼接/变速)");
            println!("  ocr         5个工具  OCR识别(图片/PDF转文字/可搜索PDF)");
            println!("  doc         4个工具  文档转换(Markdown/HTML/电子书)");
            println!("  webpage     7个工具  网页生成(文本→HTML→PDF/截图/视频/压缩/美化)");
            println!("  whisper     1个工具  语音识别(音频/视频转SRT字幕)");
            println!("  tools       1个工具  工具检测(外部工具状态)");
            println!("[/MODULES]");
            println!();
            println!("  用法: filetools.exe --help <模块>   查看模块内工具");
        }
        // Layer 2: --help <module> → tools in module
        (Some(mod_name), None) => {
            match mod_name {
                "pdf" => help_pdf_list(),
                "image" => help_image_list(),
                "office" => help_office_list(),
                "file" | "archive" => help_file_list(),
                "text" => help_text_list(),
                "video" => help_video_list(),
                "audio" => help_audio_list(),
                "ocr" => help_ocr_list(),
                "doc" => help_doc_list(),
                "webpage" => help_webpage_list(),
                "whisper" => help_whisper_list(),
                "tools" => help_tools_list(),
                _ => err_s(&format!("未知模块: {}。模块列表: pdf image office file text video audio ocr doc webpage whisper tools", mod_name)),
            }
        }
        // Layer 3: --help <module> <command> → detailed help
        (Some(mod_name), Some(cmd_name)) => {
            match mod_name {
                "pdf" => help_pdf_detail(cmd_name),
                "image" => help_image_detail(cmd_name),
                "office" => help_office_detail(cmd_name),
                "file" | "archive" => help_file_detail(cmd_name),
                "text" => help_text_detail(cmd_name),
                "video" => help_video_detail(cmd_name),
                "audio" => help_audio_detail(cmd_name),
                "ocr" => help_ocr_detail(cmd_name),
                "doc" => help_doc_detail(cmd_name),
                "webpage" => help_webpage_detail(cmd_name),
                "whisper" => help_whisper_detail(cmd_name),
                "tools" => help_tools_detail(cmd_name),
                _ => err_s(&format!("未知模块: {}", mod_name)),
            }
        }
        // Invalid: --help <command> without module
        (None, Some(_)) => {
            err_s("用法: filetools.exe --help <模块> <命令>。模块列表: pdf image office file text video audio ocr doc webpage tools");
        }
    }
}

fn ok(msg: &str) {
    println!("[ok]{}", msg);
}

fn err_s(msg: &str) {
    println!("[err]{}", msg);
}

fn exec(result: Result<String, String>) {
    match result {
        Ok(m) => ok(&m),
        Err(e) => err_s(&e),
    }
}

fn exec_json(result: serde_json::Value) {
    ok(&result.to_string());
}

struct Params {
    map: HashMap<String, Vec<String>>,
}

impl Params {
    fn parse(args: &[String]) -> Self {
        let mut map: HashMap<String, Vec<String>> = HashMap::new();
        for arg in args {
            if let Some((k, v)) = arg.split_once('=') {
                map.entry(k.to_string()).or_default().push(v.to_string());
            }
        }
        Params { map }
    }

    fn get(&self, key: &str) -> Result<String, String> {
        self.map
            .get(key)
            .and_then(|v| v.first().cloned())
            .ok_or_else(|| format!("缺少参数: {}", key))
    }

    fn get_opt(&self, key: &str) -> Option<String> {
        self.map.get(key).and_then(|v| v.first().cloned())
    }

    fn get_opt_u32(&self, key: &str) -> Option<u32> {
        self.get_opt(key).and_then(|s| s.parse().ok())
    }

    fn get_vec(&self, key: &str) -> Vec<String> {
        self.map
            .get(key)
            .map(|v| {
                v.iter()
                    .flat_map(|s| s.split(',').map(|s| s.trim().to_string()))
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_default()
    }

    fn get_u32(&self, key: &str) -> Result<u32, String> {
        self.get(key)?
            .parse()
            .map_err(|_| format!("参数 {} 需要数字", key))
    }

    fn get_u8(&self, key: &str) -> Result<u8, String> {
        self.get(key)?
            .parse()
            .map_err(|_| format!("参数 {} 需要数字", key))
    }

    fn get_i32(&self, key: &str) -> Result<i32, String> {
        self.get(key)?
            .parse()
            .map_err(|_| format!("参数 {} 需要整数", key))
    }

    fn get_i64(&self, key: &str) -> Result<i64, String> {
        self.get(key)?
            .parse()
            .map_err(|_| format!("参数 {} 需要整数", key))
    }

    fn get_f32(&self, key: &str) -> Result<f32, String> {
        self.get(key)?
            .parse()
            .map_err(|_| format!("参数 {} 需要浮点数", key))
    }

    fn get_f64(&self, key: &str) -> Result<f64, String> {
        self.get(key)?
            .parse()
            .map_err(|_| format!("参数 {} 需要浮点数", key))
    }

    fn get_bool(&self, key: &str) -> Result<bool, String> {
        match self.get(key)?.to_lowercase().as_str() {
            "true" | "1" | "yes" => Ok(true),
            "false" | "0" | "no" => Ok(false),
            v => Err(format!("参数 {} 不是布尔值: {}", key, v)),
        }
    }

    fn get_u32_vec(&self, key: &str) -> Result<Vec<u32>, String> {
        let vals = self.get_vec(key);
        vals.iter()
            .map(|s| {
                s.parse::<u32>()
                    .map_err(|_| format!("参数 {} 需要数字列表, 得到: {}", key, s))
            })
            .collect()
    }

    fn get_json(&self, key: &str) -> Result<serde_json::Value, String> {
        let v = self.get(key)?;
        serde_json::from_str(&v).map_err(|_| format!("参数 {} 不是有效JSON", key))
    }
}

fn dispatch(module: &str, func: &str, params: &Params) {
    match module {
        "pdf" => pdf_dispatch(func, params),
        "image" => image_dispatch(func, params),
        "office" => office_dispatch(func, params),
        "file" | "archive" => file_dispatch(func, params),
        "text" => text_dispatch(func, params),
        "video" => video_dispatch(func, params),
        "audio" => audio_dispatch(func, params),
        "ocr" => ocr_dispatch(func, params),
        "doc" => doc_dispatch(func, params),
        "webpage" => webpage_dispatch(func, params),
        "whisper" => whisper_dispatch(func, params),
        "tools" => tools_dispatch(func, params),
        _ => err_s(&format!("{{\"code\":400,\"message\":\"未知模块: {}\"}}", module)),
    }
}

// ========== PDF (11) ==========

fn exec_delete_pdf_pages(p: &Params) {
    match p.get_u32_vec("pages") {
        Ok(pages) => exec(app_lib::pdf::delete_pdf_pages(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
            pages,
        )),
        Err(e) => err_s(&e),
    }
}

fn pdf_dispatch(func: &str, p: &Params) {
    match func {
        "merge_pdfs" => exec(app_lib::pdf::merge_pdfs(p.get_vec("files"), p.get("output").unwrap_or_default())),
        "split_pdf" => exec(app_lib::pdf::split_pdf(p.get("input").unwrap_or_default(), p.get("output_dir").unwrap_or_default())),
        "compress_pdf" => exec(app_lib::pdf::compress_pdf(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "rotate_pdf_pages" => exec(app_lib::pdf::rotate_pdf_pages(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_i64("rotation").unwrap_or(0))),
        "delete_pdf_pages" => exec_delete_pdf_pages(p),
        "images_to_pdf" => exec(app_lib::pdf::images_to_pdf(p.get_vec("files"), p.get("output").unwrap_or_default())),
        "add_pdf_watermark" => exec(app_lib::pdf::add_pdf_watermark(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get("text").unwrap_or_default())),
        "encrypt_pdf" => exec(app_lib::pdf::encrypt_pdf(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get("password").unwrap_or_default())),
        "pdf_to_images" => exec(app_lib::pdf::pdf_to_images(p.get("input").unwrap_or_default(), p.get("output_dir").unwrap_or_default(), p.get_opt("format").unwrap_or_else(|| "png".into()))),
        "extract_pdf_text" => exec(app_lib::pdf::extract_pdf_text(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "merge_pdf_pages" => exec(app_lib::pdf::merge_pdf_pages(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_opt("pages").unwrap_or_default())),
        _ => err_s(&format!("未知命令: pdf/{}", func)),
    }
}

// Layer 2: compact list
fn help_pdf_list() {
    println!("[pdf] 11个工具");
    println!("  merge_pdfs        合并多个PDF");
    println!("  split_pdf         拆分为单页");
    println!("  compress_pdf      压缩PDF");
    println!("  rotate_pdf_pages  旋转页面");
    println!("  delete_pdf_pages  删除页面");
    println!("  images_to_pdf     图片转PDF");
    println!("  add_pdf_watermark 添加水印");
    println!("  encrypt_pdf       加密PDF");
    println!("  pdf_to_images     PDF转图片");
    println!("  extract_pdf_text  提取文字");
    println!("  merge_pdf_pages   提取指定页");
    println!();
    println!("  用法: filetools.exe --help pdf <命令>   查看工具详情");
}

// Layer 3: detailed help for one command
fn help_pdf_detail(cmd: &str) {
    match cmd {
        "merge_pdfs" => {
            println!("[pdf/merge_pdfs] 合并多个PDF文件");
            println!("  files (string[], 必填)  输入文件路径(逗号分隔或重复key)");
            println!("  output (string, 必填)   输出文件路径");
        }
        "split_pdf" => {
            println!("[pdf/split_pdf] 拆分PDF为单页");
            println!("  input (string, 必填)     输入文件路径");
            println!("  output_dir (string, 必填) 输出目录");
        }
        "compress_pdf" => {
            println!("[pdf/compress_pdf] 压缩PDF");
            println!("  input (string, 必填)  输入文件路径");
            println!("  output (string, 必填) 输出文件路径");
        }
        "rotate_pdf_pages" => {
            println!("[pdf/rotate_pdf_pages] 旋转PDF页面");
            println!("  input (string, 必填)  输入文件路径");
            println!("  output (string, 必填) 输出文件路径");
            println!("  rotation (int, 必填)  旋转角度(90/180/270)");
        }
        "delete_pdf_pages" => {
            println!("[pdf/delete_pdf_pages] 删除PDF页面");
            println!("  input (string, 必填)  输入文件路径");
            println!("  output (string, 必填) 输出文件路径");
            println!("  pages (int[], 必填)   要删除的页码(逗号分隔)");
        }
        "images_to_pdf" => {
            println!("[pdf/images_to_pdf] 图片转PDF");
            println!("  files (string[], 必填)  图片文件路径");
            println!("  output (string, 必填)   输出PDF路径");
        }
        "add_pdf_watermark" => {
            println!("[pdf/add_pdf_watermark] 添加PDF水印");
            println!("  input (string, 必填)  输入文件路径");
            println!("  output (string, 必填) 输出文件路径");
            println!("  text (string, 必填)   水印文字");
        }
        "encrypt_pdf" => {
            println!("[pdf/encrypt_pdf] 加密PDF");
            println!("  input (string, 必填)    输入文件路径");
            println!("  output (string, 必填)   输出文件路径");
            println!("  password (string, 必填) 密码");
        }
        "pdf_to_images" => {
            println!("[pdf/pdf_to_images] PDF转图片");
            println!("  input (string, 必填)     输入文件路径");
            println!("  output_dir (string, 必填) 输出目录");
            println!("  format (string, 可选)    图片格式(png/jpeg, 默认png)");
        }
        "extract_pdf_text" => {
            println!("[pdf/extract_pdf_text] 提取PDF文字");
            println!("  input (string, 必填)  输入文件路径");
            println!("  output (string, 必填) 输出文本路径");
        }
        "merge_pdf_pages" => {
            println!("[pdf/merge_pdf_pages] 合并PDF页面(提取指定页)");
            println!("  input (string, 必填)  输入文件路径");
            println!("  output (string, 必填) 输出文件路径");
            println!("  pages (string, 可选)  页范围(如\"1-3,5,7-9\")");
        }
        _ => err_s(&format!("pdf/{} 不存在。可用命令: merge_pdfs split_pdf compress_pdf rotate_pdf_pages delete_pdf_pages images_to_pdf add_pdf_watermark encrypt_pdf pdf_to_images extract_pdf_text merge_pdf_pages", cmd)),
    }
}

// ========== Image (16) ==========

fn image_dispatch(func: &str, p: &Params) {
    match func {
        "compress_images" => exec(app_lib::image::compress_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_u8("quality").unwrap_or(80))),
        "convert_image_format" => exec(app_lib::image::convert_image_format(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get("format").unwrap_or_default())),
        "resize_images" => exec(app_lib::image::resize_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_u32("width").unwrap_or(0), p.get_u32("height").unwrap_or(0), p.get_opt("mode"), p.get_opt_u32("percentage"), p.get_opt_u32("max_size"))),
        "crop_images" => exec(app_lib::image::crop_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_u32("x").unwrap_or(0), p.get_u32("y").unwrap_or(0), p.get_u32("width").unwrap_or(0), p.get_u32("height").unwrap_or(0))),
        "rotate_images" => exec(app_lib::image::rotate_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_i32("degrees").unwrap_or(0))),
        "flip_images" => exec(app_lib::image::flip_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get("direction").unwrap_or_default())),
        "grayscale_images" => exec(app_lib::image::grayscale_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default())),
        "adjust_brightness" => exec(app_lib::image::adjust_brightness(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_i32("value").unwrap_or(0))),
        "adjust_contrast" => exec(app_lib::image::adjust_contrast(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_f32("value").unwrap_or(1.0))),
        "add_watermark" => exec(app_lib::image::add_watermark(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get("watermark").unwrap_or_default(), p.get_f32("opacity").unwrap_or(0.5), p.get_opt("position").unwrap_or_else(|| "center".into()))),
        "get_image_info" => exec(app_lib::image::get_image_info(p.get("input").unwrap_or_default())),
        "add_border" => exec(app_lib::image::add_border(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_u32("border_width").unwrap_or(1), p.get_opt("color").unwrap_or_else(|| "black".into()))),
        "blur_images" => exec(app_lib::image::blur_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_f32("sigma").unwrap_or(1.0))),
        "sharpen_images" => exec(app_lib::image::sharpen_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_f32("sigma").unwrap_or(1.0), p.get_f32("amount").unwrap_or(1.0))),
        "concat_images" => exec(app_lib::image::concat_images(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get_opt("direction").unwrap_or_else(|| "horizontal".into()))),
        "add_text_watermark" => exec(app_lib::image::add_text_watermark(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get("text").unwrap_or_default(), p.get_f32("font_size").unwrap_or(24.0), p.get_opt("color").unwrap_or_else(|| "white".into()), p.get_opt("position").unwrap_or_else(|| "center".into()))),
        _ => err_s(&format!("未知命令: image/{}", func)),
    }
}

// ========== Office (7) ==========

fn office_dispatch(func: &str, p: &Params) {
    match func {
        "word_to_pdf" => exec(app_lib::office::word_to_pdf(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "excel_to_pdf" => exec(app_lib::office::excel_to_pdf(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "ppt_to_pdf" => exec(app_lib::office::ppt_to_pdf(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "pdf_to_txt" => exec(app_lib::office::pdf_to_txt(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "pdf_to_excel" => exec(app_lib::office::pdf_to_excel(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "image_to_excel" => exec(app_lib::office::image_to_excel(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "format_word_document" => exec(app_lib::office::format_word_document(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_json("config").unwrap_or(serde_json::Value::Null))),
        _ => err_s(&format!("未知命令: office/{}", func)),
    }
}

// ========== File (17) ==========

fn file_dispatch(func: &str, p: &Params) {
    match func {
        "batch_rename" => exec(app_lib::file::batch_rename(p.get_vec("files"), p.get("output_dir").unwrap_or_default(), p.get("pattern").unwrap_or_default(), p.get_u32("start_number").unwrap_or(1))),
        "get_file_hash" => exec(app_lib::file::get_file_hash(p.get("input").unwrap_or_default(), p.get_opt("algorithm").unwrap_or_else(|| "md5".into()))),
        "find_duplicate_files" => exec(app_lib::file::find_duplicate_files(p.get("dir").unwrap_or_default())),
        "organize_files_by_type" => exec(app_lib::file::organize_files_by_type(p.get("dir").unwrap_or_default(), p.get("output_dir").unwrap_or_default())),
        "get_file_list" => exec(app_lib::file::get_file_list(p.get("dir").unwrap_or_default())),
        "search_files" => exec(app_lib::file::search_files(p.get("dir").unwrap_or_default(), p.get("pattern").unwrap_or_default())),
        "compress_file" => exec(app_lib::file::compress_file(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_opt("format").unwrap_or_else(|| "7z".into()))),
        "extract_archive" => exec(app_lib::file::extract_archive(p.get("input").unwrap_or_default(), p.get("output_dir").unwrap_or_default())),
        "test_archive" => exec(app_lib::file::test_archive(p.get("input").unwrap_or_default())),
        "compare_folders" => exec(app_lib::file::compare_folders(p.get("dir1").unwrap_or_default(), p.get("dir2").unwrap_or_default())),
        "sync_folders" => exec(app_lib::file::sync_folders(p.get("source").unwrap_or_default(), p.get("target").unwrap_or_default(), p.get_opt("mode").unwrap_or_else(|| "mirror".into()))),
        "search_file_content" => exec(app_lib::file::search_file_content(p.get("dir").unwrap_or_default(), p.get("pattern").unwrap_or_default())),
        "calculate_folder_size" => exec(app_lib::file::calculate_folder_size(p.get("dir").unwrap_or_default())),
        "batch_compress_zip" => exec(app_lib::file::batch_compress_zip(p.get_vec("files"), p.get("output").unwrap_or_default())),
        "extract_zip" => exec(app_lib::file::extract_zip(p.get("input").unwrap_or_default(), p.get("output_dir").unwrap_or_default())),
        "list_archive" => {
            let input = p.get("input").unwrap_or_default();
            match app_lib::file::list_archive(input) {
                Ok(entries) => {
                    let json = serde_json::to_string(&entries).unwrap_or_default();
                    ok(&json);
                }
                Err(e) => err_s(&e),
            }
        }
        "read_file" => {
            let path = p.get("path").unwrap_or_default();
            match std::fs::read_to_string(&path) {
                Ok(content) => {
                    let max = 10000;
                    if content.len() > max {
                        // 安全截断：找到 max 位置之前最近的 char 边界
                        let boundary = (0..=max).rev().find(|&i| content.is_char_boundary(i)).unwrap_or(0);
                        ok(&format!("(文件共{}字符，显示前{max}字符)\n{}", content.len(), &content[..boundary]));
                    } else {
                        ok(&content);
                    }
                }
                Err(e) => err_s(&format!("读取失败: {}", e)),
            }
        }
        _ => err_s(&format!("未知命令: file/{}", func)),
    }
}

// ========== Text (5) ==========

fn text_dispatch(func: &str, p: &Params) {
    match func {
        "parse_csv" => exec(app_lib::text::parse_csv(p.get("input").unwrap_or_default(), p.get_opt("delimiter"))),
        "batch_find_replace" => exec(app_lib::text::batch_find_replace(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get("find").unwrap_or_default(), p.get("replace").unwrap_or_default())),
        "remove_duplicates" => exec(app_lib::text::remove_duplicates(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "convert_encoding" => exec(app_lib::text::convert_encoding(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_opt("from").unwrap_or_else(|| "utf-8".into()), p.get_opt("to").unwrap_or_else(|| "utf-8".into()))),
        "count_words" => exec(app_lib::text::count_words(p.get("input").unwrap_or_default())),
        _ => err_s(&format!("未知命令: text/{}", func)),
    }
}

// ========== Video (9) ==========

fn video_dispatch(func: &str, p: &Params) {
    match func {
        "compress_video" => exec(app_lib::video::compress_video(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_opt("quality").unwrap_or_else(|| "23".into()))),
        "convert_video_format" => exec(app_lib::video::convert_video_format(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_opt("format").unwrap_or_else(|| "mp4".into()))),
        "video_to_gif" => exec(app_lib::video::video_to_gif(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_u32("fps").unwrap_or(10), p.get_u32("width").unwrap_or(480))),
        "extract_video_segment" => exec(app_lib::video::extract_video_segment(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get("start").unwrap_or_default(), p.get("end").unwrap_or_default())),
        "extract_audio" => exec(app_lib::video::extract_audio(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "merge_videos" => exec(app_lib::video::merge_videos(p.get_vec("inputPaths"), p.get("output").unwrap_or_default())),
        "get_video_info" => exec(app_lib::video::get_video_info(p.get("input").unwrap_or_default())),
        "burn_subtitle" => exec(app_lib::video::burn_subtitle(
            p.get("input_path").unwrap_or_default(),
            p.get("subtitle_path").unwrap_or_default(),
            p.get("output_path").unwrap_or_default(),
            p.get("font_size").ok().and_then(|v| v.parse().ok()).unwrap_or(44),
            p.get("bottom_mask").ok().and_then(|v| v.parse().ok()).unwrap_or(200),
        )),
        "add_mask" => exec(app_lib::video::add_mask(
            p.get("input_path").unwrap_or_default(),
            p.get("output_path").unwrap_or_default(),
            p.get("top_mask").ok().and_then(|v| v.parse().ok()).unwrap_or(100),
            p.get("bottom_mask").ok().and_then(|v| v.parse().ok()).unwrap_or(200),
        )),
        _ => err_s(&format!("未知命令: video/{}", func)),
    }
}

// ========== Audio (6) ==========

fn audio_dispatch(func: &str, p: &Params) {
    match func {
        "convert_audio_format" => exec(app_lib::audio::convert_audio_format(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_opt("bitrate").unwrap_or_else(|| "192k".into()), p.get_opt("sample_rate").unwrap_or_else(|| "44100".into()))),
        "compress_audio" => exec(app_lib::audio::compress_audio(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_opt("bitrate").unwrap_or_else(|| "128k".into()))),
        "trim_audio" => exec(app_lib::audio::trim_audio(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get("start").unwrap_or_default(), p.get_opt("duration").unwrap_or_else(|| "10".into()))),
        "merge_audio" => exec(app_lib::audio::merge_audio(p.get_vec("inputPaths"), p.get("output").unwrap_or_default())),
        "change_audio_speed" => exec(app_lib::audio::change_audio_speed(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default(), p.get_f64("speed").unwrap_or(1.0), p.get_bool("preserve_pitch").unwrap_or(true))),
        "get_audio_info" => exec(app_lib::audio::get_audio_info(p.get("input").unwrap_or_default())),
        _ => err_s(&format!("未知命令: audio/{}", func)),
    }
}

// ========== OCR (5) ==========

fn ocr_dispatch(func: &str, p: &Params) {
    // 兼容 input/output 和 input_path/output_path 两种参数名
    let input = p.get_opt("input_path").or_else(|| p.get_opt("input")).unwrap_or_default();
    let output = p.get_opt("output_path").or_else(|| p.get_opt("output")).unwrap_or_default();
    // RapidOCR 默认语言: ch（支持 ch / en / ch_en）
    let lang = p.get_opt("lang").unwrap_or_else(|| "ch".to_string());
    match func {
        "image_to_text" => exec(app_lib::ocr::image_to_text(input, output, lang)),
        "image_to_word" => exec(app_lib::ocr::image_to_word(input, output, lang)),
        "batch_ocr" => exec(app_lib::ocr::batch_ocr(p.get_vec("files"), p.get_opt("output_dir").unwrap_or_default(), lang, p.get_opt("output_format").unwrap_or_else(|| "txt".into()))),
        "pdf_ocr" => exec(app_lib::ocr::pdf_ocr(input, output, lang, p.get_u32("dpi").unwrap_or(300))),
        "image_to_searchable_pdf" => exec(app_lib::ocr::image_to_searchable_pdf(input, output, lang)),
        _ => err_s(&format!("未知命令: ocr/{}", func)),
    }
}

// ========== Doc (4) ==========

fn doc_dispatch(func: &str, p: &Params) {
    match func {
        "markdown_to_html" => exec(app_lib::doc::markdown_to_html(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "html_to_markdown" => exec(app_lib::doc::html_to_markdown(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "convert_ebook" => exec(app_lib::doc::convert_ebook(p.get("input").unwrap_or_default(), p.get("output").unwrap_or_default())),
        "merge_documents" => exec(app_lib::doc::merge_documents(p.get_vec("files"), p.get("output").unwrap_or_default())),
        _ => err_s(&format!("未知命令: doc/{}", func)),
    }
}

// ========== Tools (1) ==========

fn tools_dispatch(func: &str, _p: &Params) {
    match func {
        "check_external_tools" => exec_json(app_lib::tools::check_external_tools()),
        _ => err_s(&format!("未知命令: tools/{}", func)),
    }
}

// ========== Webpage (7) ==========

fn webpage_dispatch(func: &str, p: &Params) {
    match func {
        "text_to_webpage" => exec(app_lib::webpage::text_to_webpage(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
            p.get("title").unwrap_or_default(),
            p.get_opt("author").unwrap_or_else(|| "未知作者".into()),
            p.get_opt("theme").unwrap_or_else(|| "light".into()),
            p.get_bool("toc").unwrap_or(true),
            p.get_opt("toc_file"),
        )),
        "webpage_to_pdf" => exec(app_lib::webpage::webpage_to_pdf(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
        )),
        "html_to_image" => exec(app_lib::webpage::html_to_image(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
            p.get("width").ok().and_then(|v| v.parse().ok()),
            p.get("height").ok().and_then(|v| v.parse().ok()),
        )),
        "html_to_video" => exec(app_lib::webpage::html_to_video(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
            p.get("duration_sec").ok().and_then(|v| v.parse().ok()).unwrap_or(5.0),
            p.get("width").ok().and_then(|v| v.parse().ok()),
            p.get("height").ok().and_then(|v| v.parse().ok()),
            p.get_opt("audio_path").unwrap_or_default(),
        )),
        "slides_to_video" => exec(app_lib::webpage::slides_to_video(
            p.get_vec("input_paths"),
            p.get("output").unwrap_or_default(),
            p.get("duration_sec").ok().and_then(|v| v.parse().ok()).unwrap_or(5.0),
            p.get("width").ok().and_then(|v| v.parse().ok()),
            p.get("height").ok().and_then(|v| v.parse().ok()),
            p.get_opt("audio_path").unwrap_or_default(),
        )),
        "html_minify" => exec(app_lib::webpage::html_minify(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
            p.get_bool("preserve_comments").unwrap_or(false),
        )),
        "html_beautify" => exec(app_lib::webpage::html_beautify(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
            p.get_u32("indent_size").unwrap_or(2),
        )),
        _ => err_s(&format!("未知命令: webpage/{}", func)),
    }
}

// ========== Whisper (1) ==========

fn whisper_dispatch(func: &str, p: &Params) {
    match func {
        "transcribe" => exec(app_lib::whisper::transcribe(
            p.get("input").unwrap_or_default(),
            p.get("output").unwrap_or_default(),
            p.get_opt("model_size").unwrap_or_else(|| "small".into()),
            p.get_opt("language").unwrap_or_default(),
        )),

        _ => err_s(&format!("未知命令: whisper/{}", func)),
    }
}

// ========== Layer 2 & 3: List and Detail for all modules ==========

fn help_image_list() {
    println!("[image] 16个工具");
    println!("  compress_images       压缩图片");
    println!("  convert_image_format  转换格式");
    println!("  resize_images         调整尺寸");
    println!("  crop_images           裁剪");
    println!("  rotate_images         旋转");
    println!("  flip_images           翻转");
    println!("  grayscale_images      灰度");
    println!("  adjust_brightness     调整亮度");
    println!("  adjust_contrast       调整对比度");
    println!("  add_watermark         添加图片水印");
    println!("  add_text_watermark    添加文字水印");
    println!("  get_image_info        获取图片信息");
    println!("  add_border            添加边框");
    println!("  blur_images           模糊");
    println!("  sharpen_images        锐化");
    println!("  concat_images         拼接");
    println!();
    println!("  用法: filetools.exe --help image <命令>");
}

fn help_image_detail(cmd: &str) {
    match cmd {
        "compress_images" => { println!("[image/compress_images] 压缩图片\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  quality (int, 可选) 质量1-100(默认80)"); }
        "convert_image_format" => { println!("[image/convert_image_format] 转换格式\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  format (string, 必填) 目标格式(jpg/png/webp/bmp/gif)"); }
        "resize_images" => { println!("[image/resize_images] 调整尺寸\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  width (int, 必填) 宽度（mode=exact 时）\n  height (int, 必填) 高度（mode=exact 时）\n  mode (string, 可选) exact|percentage|fit（默认exact）\n  percentage (int, 可选) 百分比（mode=percentage 时）\n  max_size (int, 可选) 最大边长（mode=fit 时）"); }
        "crop_images" => { println!("[image/crop_images] 裁剪\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  x/y/width/height (int, 必填)"); }
        "rotate_images" => { println!("[image/rotate_images] 旋转\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  degrees (int, 必填) 角度"); }
        "flip_images" => { println!("[image/flip_images] 翻转\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  direction (string, 必填) horizontal/vertical"); }
        "grayscale_images" => { println!("[image/grayscale_images] 灰度\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录"); }
        "adjust_brightness" => { println!("[image/adjust_brightness] 亮度\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  value (int, 必填) -255~255"); }
        "adjust_contrast" => { println!("[image/adjust_contrast] 对比度\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  value (float, 必填) 0.0~3.0"); }
        "add_watermark" => { println!("[image/add_watermark] 图片水印\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  watermark (string, 必填) 水印图片路径\n  opacity (float, 可选) 透明度(默认0.5)\n  position (string, 可选) 位置(默认center)"); }
        "add_text_watermark" => { println!("[image/add_text_watermark] 文字水印\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  text (string, 必填) 水印文字\n  font_size (float, 可选) 字号(默认24)\n  color (string, 可选) 颜色(默认white)\n  position (string, 可选) 位置(默认center)"); }
        "get_image_info" => { println!("[image/get_image_info] 图片信息\n  input (string, 必填) 图片路径"); }
        "add_border" => { println!("[image/add_border] 边框\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  border_width (int, 可选) 宽度(默认1)\n  color (string, 可选) 颜色(默认black)"); }
        "blur_images" => { println!("[image/blur_images] 模糊\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  sigma (float, 可选) 模糊度(默认1.0)"); }
        "sharpen_images" => { println!("[image/sharpen_images] 锐化\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  sigma (float, 可选) 锐化参数(默认1.0)\n  amount (float, 可选) 锐化强度(默认1.0)"); }
        "concat_images" => { println!("[image/concat_images] 拼接\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  direction (string, 可选) horizontal/vertical(默认horizontal)"); }
        _ => err_s(&format!("image/{} 不存在", cmd)),
    }
}

fn help_office_list() {
    println!("[office] 7个工具");
    println!("  word_to_pdf        Word转PDF");
    println!("  excel_to_pdf       Excel转PDF");
    println!("  ppt_to_pdf         PPT转PDF");
    println!("  pdf_to_txt         PDF提取文本");
    println!("  pdf_to_excel       PDF转Excel");
    println!("  image_to_excel     图片转Excel(OCR)");
    println!("  format_word_document  Word格式化排版");
    println!();
    println!("  用法: filetools.exe --help office <命令>");
}

fn help_office_detail(cmd: &str) {
    match cmd {
        "word_to_pdf" => { println!("[office/word_to_pdf] Word转PDF\n  input (string, 必填) 输入Word路径\n  output (string, 必填) 输出PDF路径"); }
        "excel_to_pdf" => { println!("[office/excel_to_pdf] Excel转PDF\n  input (string, 必填) 输入Excel路径\n  output (string, 必填) 输出PDF路径"); }
        "ppt_to_pdf" => { println!("[office/ppt_to_pdf] PPT转PDF\n  input (string, 必填) 输入PPT路径\n  output (string, 必填) 输出PDF路径"); }
        "pdf_to_txt" => { println!("[office/pdf_to_txt] PDF提取文本\n  input (string, 必填) 输入PDF路径\n  output (string, 必填) 输出txt路径"); }
        "pdf_to_excel" => { println!("[office/pdf_to_excel] PDF转Excel\n  input (string, 必填) 输入PDF路径\n  output (string, 必填) 输出Excel路径"); }
        "image_to_excel" => { println!("[office/image_to_excel] 图片转Excel(OCR)\n  input (string, 必填) 输入图片路径\n  output (string, 必填) 输出Excel/CSV路径"); }
        "format_word_document" => { println!("[office/format_word_document] Word格式化\n  input (string, 必填) 输入Word路径\n  output (string, 必填) 输出Word路径\n  config (json, 必填) 配置JSON"); }
        _ => err_s(&format!("office/{} 不存在", cmd)),
    }
}

fn help_file_list() {
    println!("[file] 17个工具");
    println!("  batch_rename           批量重命名");
    println!("  get_file_hash          计算哈希");
    println!("  find_duplicate_files   查找重复文件");
    println!("  organize_files_by_type 按类型归类");
    println!("  get_file_list          获取文件列表");
    println!("  search_files           搜索文件");
    println!("  compress_file          压缩文件(7z/zip/tar)");
    println!("  extract_archive        解压文件");
    println!("  test_archive           校验压缩包");
    println!("  compare_folders        文件夹对比");
    println!("  sync_folders           文件夹同步");
    println!("  search_file_content    搜索文件内容");
    println!("  calculate_folder_size  计算文件夹大小");
    println!("  batch_compress_zip     批量ZIP压缩");
    println!("  extract_zip            ZIP解压");
    println!("  list_archive           列出压缩包条目");
    println!("  read_file              读取文本文件");
    println!();
    println!("  用法: filetools.exe --help file <命令>");
}

fn help_file_detail(cmd: &str) {
    match cmd {
        "batch_rename" => { println!("[file/batch_rename] 批量重命名\n  files (string[], 必填) 文件路径\n  output_dir (string, 必填) 输出目录\n  pattern (string, 必填) 模式(如photo_{{n}})\n  start_number (int, 可选) 起始编号(默认1)"); }
        "get_file_hash" => { println!("[file/get_file_hash] 计算哈希\n  input (string, 必填) 文件路径\n  algorithm (string, 可选) md5/sha256(默认md5)"); }
        "find_duplicate_files" => { println!("[file/find_duplicate_files] 查找重复\n  dir (string, 必填) 目录路径"); }
        "organize_files_by_type" => { println!("[file/organize_files_by_type] 按类型归类\n  dir (string, 必填) 源目录\n  output_dir (string, 必填) 目标目录"); }
        "get_file_list" => { println!("[file/get_file_list] 文件列表\n  dir (string, 必填) 目录路径"); }
        "search_files" => { println!("[file/search_files] 搜索文件\n  dir (string, 必填) 目录\n  pattern (string, 必填) 文件名模式(通配符)"); }
        "compress_file" => { println!("[file/compress_file] 压缩\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  format (string, 可选) 7z/zip/tar/gzip(默认7z)"); }
        "extract_archive" => { println!("[file/extract_archive] 解压\n  input (string, 必填) 压缩包路径\n  output_dir (string, 必填) 输出目录"); }
        "test_archive" => { println!("[file/test_archive] 校验压缩包\n  input (string, 必填) 压缩包路径"); }
        "compare_folders" => { println!("[file/compare_folders] 文件夹对比\n  dir1/dir2 (string, 必填)"); }
        "sync_folders" => { println!("[file/sync_folders] 文件夹同步\n  source (string, 必填) 源目录\n  target (string, 必填) 目标目录\n  mode (string, 可选) mirror/sync(默认mirror)"); }
        "search_file_content" => { println!("[file/search_file_content] 搜索内容\n  dir (string, 必填) 目录\n  pattern (string, 必填) 搜索内容"); }
        "calculate_folder_size" => { println!("[file/calculate_folder_size] 文件夹大小\n  dir (string, 必填) 目录路径"); }
        "batch_compress_zip" => { println!("[file/batch_compress_zip] 批量ZIP\n  files (string[], 必填) 文件路径\n  output (string, 必填) 输出ZIP路径"); }
        "extract_zip" => { println!("[file/extract_zip] ZIP解压\n  input (string, 必填) ZIP路径\n  output_dir (string, 必填) 输出目录"); }
        "list_archive" => { println!("[file/list_archive] 列出压缩包条目\n  input (string, 必填) 压缩包路径"); }
        "read_file" => { println!("[file/read_file] 读取文本\n  path (string, 必填) 文件路径"); }
        _ => err_s(&format!("file/{} 不存在", cmd)),
    }
}

fn help_text_list() {
    println!("[text] 5个工具");
    println!("  parse_csv            解析CSV");
    println!("  batch_find_replace   批量查找替换");
    println!("  remove_duplicates    文本去重");
    println!("  convert_encoding     编码转换");
    println!("  count_words          字数统计");
    println!();
    println!("  用法: filetools.exe --help text <命令>");
}

fn help_text_detail(cmd: &str) {
    match cmd {
        "parse_csv" => { println!("[text/parse_csv] 解析CSV\n  input (string, 必填) CSV路径\n  delimiter (string, 可选) 分隔符(默认逗号)"); }
        "batch_find_replace" => { println!("[text/batch_find_replace] 查找替换\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  find (string, 必填) 查找内容\n  replace (string, 必填) 替换内容"); }
        "remove_duplicates" => { println!("[text/remove_duplicates] 去重\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径"); }
        "convert_encoding" => { println!("[text/convert_encoding] 编码转换\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  from (string, 可选) 源编码(默认utf-8)\n  to (string, 可选) 目标编码(默认utf-8)"); }
        "count_words" => { println!("[text/count_words] 字数统计\n  input (string, 必填) 文件路径"); }
        _ => err_s(&format!("text/{} 不存在", cmd)),
    }
}

fn help_video_list() {
    println!("[video] 9个工具");
    println!("  compress_video          压缩视频");
    println!("  convert_video_format    格式转换");
    println!("  video_to_gif            视频转GIF");
    println!("  extract_video_segment   截取片段");
    println!("  extract_audio           提取音频");
    println!("  merge_videos            合并视频");
    println!("  get_video_info          视频信息");
    println!("  burn_subtitle           烧录字幕");
    println!("  add_mask                添加上下蒙版");
    println!();
    println!("  用法: filetools.exe --help video <命令>");
}

fn help_video_detail(cmd: &str) {
    match cmd {
        "compress_video" => { println!("[video/compress_video] 压缩\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  quality (string, 可选) CRF(默认23)"); }
        "convert_video_format" => { println!("[video/convert_video_format] 格式转换\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  format (string, 可选) mp4/avi/mkv等"); }
        "video_to_gif" => { println!("[video/video_to_gif] 转GIF\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  fps (int, 可选) 帧率(默认10)\n  width (int, 可选) 宽度(默认480)"); }
        "extract_video_segment" => { println!("[video/extract_video_segment] 截取\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  start (string, 必填) 开始时间(如00:00:00)\n  end (string, 必填) 结束时间"); }
        "extract_audio" => { println!("[video/extract_audio] 提取音频\n  input (string, 必填) 视频路径\n  output (string, 必填) 音频路径"); }
        "merge_videos" => { println!("[video/merge_videos] 合并\n  inputPaths (string[], 必填) 视频路径\n  output (string, 必填) 输出路径"); }
        "get_video_info" => { println!("[video/get_video_info] 视频信息\n  input (string, 必填) 视频路径"); }
        "burn_subtitle" => { println!("[video/burn_subtitle] 字幕烧录\n  input_path (string, 必填) 输入视频路径\n  subtitle_path (string, 必填) SRT字幕路径\n  output_path (string, 必填) 输出视频路径\n  font_size (int, 可选) 字体大小(默认44)\n  bottom_mask (int, 可选) 底部蒙版高度(默认200，用于字幕定位)"); }
        "add_mask" => { println!("[video/add_mask] 添加蒙版\n  input_path (string, 必填) 输入视频路径\n  output_path (string, 必填) 输出视频路径\n  top_mask (int, 可选) 顶部蒙版高度(默认100)\n  bottom_mask (int, 可选) 底部蒙版高度(默认200)"); }
        _ => err_s(&format!("video/{} 不存在", cmd)),
    }
}

fn help_audio_list() {
    println!("[audio] 6个工具");
    println!("  convert_audio_format  格式转换");
    println!("  compress_audio        压缩");
    println!("  trim_audio            裁剪");
    println!("  merge_audio           拼接");
    println!("  change_audio_speed    变速");
    println!("  get_audio_info        音频信息");
    println!();
    println!("  用法: filetools.exe --help audio <命令>");
}

fn help_audio_detail(cmd: &str) {
    match cmd {
        "convert_audio_format" => { println!("[audio/convert_audio_format] 格式转换\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  bitrate (string, 可选) 比特率(默认192k)\n  sample_rate (string, 可选) 采样率(默认44100)"); }
        "compress_audio" => { println!("[audio/compress_audio] 压缩\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  bitrate (string, 可选) 比特率(默认128k)"); }
        "trim_audio" => { println!("[audio/trim_audio] 裁剪\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  start (string, 必填) 开始时间(如00:00:00)\n  duration (string, 可选) 时长(默认10秒)"); }
        "merge_audio" => { println!("[audio/merge_audio] 拼接\n  inputPaths (string[], 必填) 音频路径\n  output (string, 必填) 输出路径"); }
        "change_audio_speed" => { println!("[audio/change_audio_speed] 变速\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径\n  speed (float, 必填) 速度(如1.5=1.5倍)\n  preserve_pitch (bool, 可选) 保持音调(默认true)"); }
        "get_audio_info" => { println!("[audio/get_audio_info] 音频信息\n  input (string, 必填) 音频路径"); }
        _ => err_s(&format!("audio/{} 不存在", cmd)),
    }
}

fn help_ocr_list() {
    println!("[ocr] 5个工具");
    println!("  image_to_text             图片转文字");
    println!("  image_to_word             图片转Word");
    println!("  batch_ocr                 批量OCR");
    println!("  pdf_ocr                   PDF文字提取(OCR)");
    println!("  image_to_searchable_pdf   图片转可搜索PDF");
    println!();
    println!("  用法: filetools.exe --help ocr <命令>");
}

fn help_ocr_detail(cmd: &str) {
    match cmd {
        "image_to_text" => { println!("[ocr/image_to_text] 图片转文字\n  input (string, 必填) 图片路径\n  output (string, 必填) 输出文本路径\n  lang (string, 可选) 语言(默认ch，支持ch/en/ch_en)"); }
        "image_to_word" => { println!("[ocr/image_to_word] 图片转Word\n  input (string, 必填) 图片路径\n  output (string, 必填) 输出Word路径\n  lang (string, 可选) 语言(默认ch，支持ch/en/ch_en)"); }
        "batch_ocr" => { println!("[ocr/batch_ocr] 批量OCR\n  files (string[], 必填) 图片路径\n  output_dir (string, 必填) 输出目录\n  lang (string, 可选) 语言(默认ch，支持ch/en/ch_en)\n  output_format (string, 可选) txt/docx(默认txt)"); }
        "pdf_ocr" => { println!("[ocr/pdf_ocr] PDF OCR\n  input (string, 必填) PDF路径\n  output (string, 必填) 输出文本路径\n  lang (string, 可选) 语言(默认ch，支持ch/en/ch_en)\n  dpi (int, 可选) DPI(默认300)"); }
        "image_to_searchable_pdf" => { println!("[ocr/image_to_searchable_pdf] 图片转可搜索PDF\n  input (string, 必填) 图片路径\n  output (string, 必填) 输出PDF路径\n  lang (string, 可选) 语言(默认ch，支持ch/en/ch_en)"); }
        _ => err_s(&format!("ocr/{} 不存在", cmd)),
    }
}

fn help_doc_list() {
    println!("[doc] 4个工具");
    println!("  markdown_to_html   Markdown转HTML");
    println!("  html_to_markdown   HTML转Markdown");
    println!("  convert_ebook      电子书格式转换");
    println!("  merge_documents    合并文档");
    println!();
    println!("  用法: filetools.exe --help doc <命令>");
}

fn help_doc_detail(cmd: &str) {
    match cmd {
        "markdown_to_html" => { println!("[doc/markdown_to_html] Markdown转HTML\n  input (string, 必填) Markdown路径\n  output (string, 必填) HTML路径"); }
        "html_to_markdown" => { println!("[doc/html_to_markdown] HTML转Markdown\n  input (string, 必填) HTML路径\n  output (string, 必填) Markdown路径"); }
        "convert_ebook" => { println!("[doc/convert_ebook] 电子书转换\n  input (string, 必填) 输入路径\n  output (string, 必填) 输出路径"); }
        "merge_documents" => { println!("[doc/merge_documents] 合并文档\n  files (string[], 必填) 文档路径\n  output (string, 必填) 输出路径"); }
        _ => err_s(&format!("doc/{} 不存在", cmd)),
    }
}

fn help_webpage_list() {
    println!("[webpage] 7个工具");
    println!("  text_to_webpage  文本转网页(支持TOC精确切分)");
    println!("  webpage_to_pdf   网页转PDF");
    println!("  html_to_image    网页截图");
    println!("  html_to_video    HTML转视频(Playwright录制)");
    println!("  slides_to_video  多HTML/图片合成视频幻灯片");
    println!("  html_minify      HTML压缩(去注释/空白)");
    println!("  html_beautify    HTML美化(规范化缩进)");
    println!();
    println!("  用法: filetools.exe --help webpage <命令>");
}

fn help_webpage_detail(cmd: &str) {
    match cmd {
        "text_to_webpage" => { println!("[webpage/text_to_webpage] 文本转网页\n  input (string, 必填) 输入文本路径\n  output (string, 必填) 输出HTML路径\n  title (string, 必填) 页面标题\n  author (string, 可选) 作者名\n  theme (string, 可选) dark/light/academic/vintage(默认light)\n  toc (bool, 可选) 是否生成目录(默认true)\n  toc_file (string, 可选) TOC文件路径(提供则按TOC精确切分文章)"); }
        "webpage_to_pdf" => { println!("[webpage/webpage_to_pdf] 网页转PDF\n  input (string, 必填) HTML路径\n  output (string, 必填) PDF路径"); }
        "html_to_image" => { println!("[webpage/html_to_image] 网页截图\n  input (string, 必填) HTML路径\n  output (string, 必填) PNG路径\n  width (int, 可选) 宽度(默认1200)\n  height (int, 可选) 高度(默认800)"); }
        "html_to_video" => { println!("[webpage/html_to_video] HTML转视频(Playwright录制)\n  input (string, 必填) HTML路径\n  output (string, 必填) 输出视频路径(mp4)\n  duration_sec (float, 必填) 每页停留秒数\n  width (int, 可选) 视频宽度(默认1920)\n  height (int, 可选) 视频高度(默认1080)\n  audio_path (string, 可选) 背景音频路径(空字符串=无音频)"); }
        "slides_to_video" => { println!("[webpage/slides_to_video] 多HTML/图片合成视频\n  input_paths (array, 必填) HTML/图片路径列表\n  output (string, 必填) 输出视频路径\n  duration_sec (float, 必填) 每页停留秒数\n  width (int, 可选) 视频宽度(默认1920)\n  height (int, 可选) 视频高度(默认1080)\n  audio_path (string, 可选) 背景音频路径"); }
        "html_minify" => { println!("[webpage/html_minify] HTML压缩\n  input (string, 必填) HTML路径\n  output (string, 必填) 输出HTML路径\n  preserve_comments (bool, 可选) 保留注释(默认false)"); }
        "html_beautify" => { println!("[webpage/html_beautify] HTML美化\n  input (string, 必填) HTML路径\n  output (string, 必填) 输出HTML路径\n  indent_size (int, 可选) 缩进空格数(默认2)"); }
        _ => err_s(&format!("webpage/{} 不存在", cmd)),
    }
}

fn help_whisper_list() {
    println!("[whisper] 1个工具");
    println!("  transcribe        音频转SRT字幕");
    println!();
    println!("  用法: filetools.exe --help whisper <命令>");
}

fn help_whisper_detail(cmd: &str) {
    match cmd {
        "transcribe" => { println!("[whisper/transcribe] 音频转SRT字幕\n  input (string, 必填) 音频路径(mp3/wav/m4a等)\n  output (string, 必填) 输出SRT路径\n  model_size (string, 必填) 模型大小(tiny/base/small/medium/large-v3)\n  language (string, 必填) 语言代码(zh/en/ja,空字符串=自动检测)"); }
        _ => err_s(&format!("whisper/{} 不存在", cmd)),
    }
}

fn help_tools_list() {
    println!("[tools] 1个工具");
    println!("  check_external_tools  检测外部工具状态");
    println!();
    println!("  用法: filetools.exe --help tools <命令>");
}

fn help_tools_detail(cmd: &str) {
    match cmd {
        "check_external_tools" => { println!("[tools/check_external_tools] 检测外部工具\n  无参数"); }
        _ => err_s(&format!("tools/{} 不存在", cmd)),
    }
}
