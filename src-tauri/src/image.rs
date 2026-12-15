use ab_glyph::{Font, FontRef, Glyph, PxScale, ScaleFont};
use image::GenericImage;
use image::{DynamicImage, GenericImageView, ImageFormat, Rgba, RgbaImage};
use std::path::{Path, PathBuf};

// ============================================================================
// 工具函数
// ============================================================================

fn get_file_stem(path: &PathBuf) -> Result<String, String> {
    path.file_stem()
        .ok_or_else(|| "无法获取文件名".to_string())
        .map(|s| s.to_string_lossy().to_string())
}

fn get_file_extension(path: &PathBuf) -> Result<String, String> {
    path.extension()
        .ok_or_else(|| "无法获取文件扩展名".to_string())
        .map(|s| s.to_string_lossy().to_lowercase())
}

/// 根据扩展名推断图片格式，默认 JPEG
fn format_from_ext(ext: &str) -> ImageFormat {
    match ext {
        "jpg" | "jpeg" => ImageFormat::Jpeg,
        "png" => ImageFormat::Png,
        "webp" => ImageFormat::WebP,
        "gif" => ImageFormat::Gif,
        "bmp" => ImageFormat::Bmp,
        _ => ImageFormat::Jpeg,
    }
}

/// 通用批量图片处理框架
fn process_images_batch(
    files: &[String],
    output_dir: &str,
    processor: impl Fn(&Path, &PathBuf) -> Result<(), String>,
) -> Result<String, String> {
    if files.is_empty() {
        return Err("请至少选择一个图片文件".to_string());
    }

    std::fs::create_dir_all(output_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;

    let mut success = 0u32;
    let mut errors: Vec<String> = Vec::new();

    for file_path in files {
        let path = PathBuf::from(file_path);
        match processor(Path::new(output_dir), &path) {
            Ok(()) => success += 1,
            Err(e) => errors.push(format!("{}: {}", path.display(), e)),
        }
    }

    let mut msg = format!("成功处理 {}/{} 个文件", success, files.len());
    if !errors.is_empty() {
        msg.push_str(&format!("\n错误: {}", errors.join("; ")));
    }
    Ok(msg)
}

// ============================================================================
// 图片压缩
// ============================================================================

#[tauri::command]
pub fn compress_images(
    files: Vec<String>,
    output_dir: String,
    quality: u8,
) -> Result<String, String> {
    let quality = quality.clamp(1, 100);
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let output = output_dir.join(format!("{}_compressed.{}", name, ext));

        let format = format_from_ext(&ext);
        match format {
            ImageFormat::Jpeg => {
                use image::codecs::jpeg::JpegEncoder;
                let mut buf = std::io::Cursor::new(Vec::new());
                let encoder = JpegEncoder::new_with_quality(&mut buf, quality);
                img.write_with_encoder(encoder)
                    .map_err(|e| format!("压缩失败: {}", e))?;
                std::fs::write(&output, buf.into_inner())
                    .map_err(|e| format!("保存失败: {}", e))?;
            }
            _ => {
                img.save_with_format(&output, format)
                    .map_err(|e| format!("保存失败: {}", e))?;
            }
        }
        Ok(())
    })
}

// ============================================================================
// 格式转换
// ============================================================================

#[tauri::command]
pub fn convert_image_format(
    files: Vec<String>,
    output_dir: String,
    target_format: String,
) -> Result<String, String> {
    let fmt_lower = target_format.to_lowercase();
    let format = match fmt_lower.as_str() {
        "jpg" | "jpeg" => ImageFormat::Jpeg,
        "png" => ImageFormat::Png,
        "webp" => ImageFormat::WebP,
        "gif" => ImageFormat::Gif,
        "bmp" => ImageFormat::Bmp,
        _ => return Err(format!("不支持的格式: {}", target_format)),
    };

    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let output = output_dir.join(format!("{}.{}", name, fmt_lower));
        img.save_with_format(&output, format)
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

// ============================================================================
// 调整尺寸
// ============================================================================

#[tauri::command]
pub fn resize_images(
    files: Vec<String>,
    output_dir: String,
    width: u32,
    height: u32,
    mode: Option<String>,
    percentage: Option<u32>,
    max_size: Option<u32>,
) -> Result<String, String> {
    let mode = mode.unwrap_or_else(|| "exact".to_string());

    match mode.as_str() {
        "percentage" => {
            let pct = percentage.unwrap_or(50);
            if pct == 0 {
                return Err("百分比不能为0".to_string());
            }
            process_images_batch(&files, &output_dir, |output_dir, path| {
                let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
                let (w, h) = img.dimensions();
                let new_w = w * pct / 100;
                let new_h = h * pct / 100;
                let name = get_file_stem(path)?;
                let ext = get_file_extension(path)?;
                let resized = img.resize(new_w, new_h, image::imageops::FilterType::Lanczos3);
                let output = output_dir.join(format!("{}_{}%.{}", name, pct, ext));
                resized
                    .save_with_format(&output, format_from_ext(&ext))
                    .map_err(|e| format!("保存失败: {}", e))?;
                Ok(())
            })
        }
        "fit" => {
            let max = max_size.unwrap_or(1920);
            process_images_batch(&files, &output_dir, |output_dir, path| {
                let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
                let name = get_file_stem(path)?;
                let ext = get_file_extension(path)?;
                let (w, h) = img.dimensions();
                let max_dim = w.max(h);
                let img = if max_dim > max {
                    let ratio = max as f64 / max_dim as f64;
                    let new_w = (w as f64 * ratio) as u32;
                    let new_h = (h as f64 * ratio) as u32;
                    img.resize(new_w, new_h, image::imageops::FilterType::Lanczos3)
                } else {
                    img
                };
                let output = output_dir.join(format!("{}_max{}.{}", name, max, ext));
                img.save_with_format(&output, format_from_ext(&ext))
                    .map_err(|e| format!("保存失败: {}", e))?;
                Ok(())
            })
        }
        _ => {
            if width == 0 && height == 0 {
                return Err("宽度和高度不能同时为0".to_string());
            }
            process_images_batch(&files, &output_dir, |output_dir, path| {
                let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
                let name = get_file_stem(path)?;
                let ext = get_file_extension(path)?;
                let resized = img.resize(width, height, image::imageops::FilterType::Lanczos3);
                let output = output_dir.join(format!("{}_{}x{}.{}", name, width, height, ext));
                resized
                    .save_with_format(&output, format_from_ext(&ext))
                    .map_err(|e| format!("保存失败: {}", e))?;
                Ok(())
            })
        }
    }
}

// ============================================================================
// 裁剪
// ============================================================================

#[tauri::command]
pub fn crop_images(
    files: Vec<String>,
    output_dir: String,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let cropped = img.crop_imm(x, y, width, height);
        let output = output_dir.join(format!("{}_cropped.{}", name, ext));
        cropped
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

// ============================================================================
// 旋转/翻转/灰度
// ============================================================================

#[tauri::command]
pub fn rotate_images(
    files: Vec<String>,
    output_dir: String,
    degrees: i32,
) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let rotated = match degrees {
            90 => img.rotate90(),
            180 => img.rotate180(),
            270 => img.rotate270(),
            _ => return Err("只支持90/180/270度旋转".to_string()),
        };
        let output = output_dir.join(format!("{}_rotated{}.{}", name, degrees, ext));
        rotated
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

#[tauri::command]
pub fn flip_images(
    files: Vec<String>,
    output_dir: String,
    direction: String,
) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let flipped = match direction.as_str() {
            "horizontal" => img.fliph(),
            "vertical" => img.flipv(),
            _ => return Err("方向必须是 horizontal 或 vertical".to_string()),
        };
        let output = output_dir.join(format!("{}_flipped.{}", name, ext));
        flipped
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

#[tauri::command]
pub fn grayscale_images(files: Vec<String>, output_dir: String) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let gray = img.grayscale();
        let output = output_dir.join(format!("{}_gray.{}", name, ext));
        gray.save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

// ============================================================================
// 亮度/对比度调整
// ============================================================================

#[tauri::command]
pub fn adjust_brightness(
    files: Vec<String>,
    output_dir: String,
    value: i32,
) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let mut img_buffer = img.to_rgba8();

        for pixel in img_buffer.pixels_mut() {
            let r = pixel[0] as i32;
            let g = pixel[1] as i32;
            let b = pixel[2] as i32;
            let a = pixel[3];
            pixel[0] = (r + value).clamp(0, 255) as u8;
            pixel[1] = (g + value).clamp(0, 255) as u8;
            pixel[2] = (b + value).clamp(0, 255) as u8;
            pixel[3] = a;
        }

        let adjusted = DynamicImage::ImageRgba8(img_buffer);
        let output = output_dir.join(format!("{}_brightness{}.{}", name, value, ext));
        adjusted
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

#[tauri::command]
pub fn adjust_contrast(
    files: Vec<String>,
    output_dir: String,
    value: f32,
) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let mut img_buffer = img.to_rgba8();

        for pixel in img_buffer.pixels_mut() {
            let r = pixel[0] as f32;
            let g = pixel[1] as f32;
            let b = pixel[2] as f32;
            let a = pixel[3];
            pixel[0] = ((r - 128.0) * value + 128.0).clamp(0.0, 255.0) as u8;
            pixel[1] = ((g - 128.0) * value + 128.0).clamp(0.0, 255.0) as u8;
            pixel[2] = ((b - 128.0) * value + 128.0).clamp(0.0, 255.0) as u8;
            pixel[3] = a;
        }

        let adjusted = DynamicImage::ImageRgba8(img_buffer);
        let output = output_dir.join(format!("{}_contrast{}.{}", name, value, ext));
        adjusted
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

// ============================================================================
// 水印（复杂逻辑，保留独立实现）
// ============================================================================

#[tauri::command]
pub fn add_watermark(
    files: Vec<String>,
    output_dir: String,
    watermark_path: String,
    opacity: f32,
    position: String,
) -> Result<String, String> {
    let watermark_img = image::open(&watermark_path)
        .map_err(|e| format!("加载水印图片失败: {}", e))?
        .to_rgba8();

    let alpha = (opacity * 255.0).clamp(0.0, 255.0) as u8;

    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载图片失败: {}", e))?;
        let (img_w, img_h) = img.dimensions();
        let file_name = path.file_name().ok_or("无法获取文件名")?;

        let watermark_w = (img_w as f32 * 0.3) as u32;
        let watermark_h = (watermark_w as f64 * watermark_img.height() as f64
            / watermark_img.width() as f64) as u32;

        let watermark_resized = image::imageops::resize(
            &watermark_img,
            watermark_w.max(1),
            watermark_h.max(1),
            image::imageops::FilterType::Lanczos3,
        );

        let (wx, wy) = match position.as_str() {
            "top-left" => (10, 10),
            "top-right" => (img_w.saturating_sub(watermark_w + 10), 10),
            "bottom-left" => (10, img_h.saturating_sub(watermark_h + 10)),
            "bottom-right" => (
                img_w.saturating_sub(watermark_w + 10),
                img_h.saturating_sub(watermark_h + 10),
            ),
            _ => (
                img_w.saturating_sub(watermark_w) / 2,
                img_h.saturating_sub(watermark_h) / 2,
            ),
        };

        let mut rgba = img.to_rgba8();
        for y in 0..watermark_h {
            for x in 0..watermark_w {
                let dx = wx + x;
                let dy = wy + y;
                if dx < img_w && dy < img_h {
                    let wp = watermark_resized.get_pixel(x, y);
                    let dp = rgba.get_pixel_mut(dx, dy);
                    let wa = (wp[3] as u32 * alpha as u32) / 255;
                    let ia = 255u32.saturating_sub(wa);
                    dp[0] = ((wp[0] as u32 * wa + dp[0] as u32 * ia) / 255) as u8;
                    dp[1] = ((wp[1] as u32 * wa + dp[1] as u32 * ia) / 255) as u8;
                    dp[2] = ((wp[2] as u32 * wa + dp[2] as u32 * ia) / 255) as u8;
                    dp[3] = 255;
                }
            }
        }

        let output_path = output_dir.join(file_name);
        let ext = output_path
            .extension()
            .unwrap_or_default()
            .to_string_lossy()
            .to_lowercase();
        match ext.as_str() {
            "jpg" | "jpeg" => {
                DynamicImage::ImageRgba8(rgba)
                    .to_rgb8()
                    .save(&output_path)
                    .map_err(|e| format!("保存图片失败: {}", e))?;
            }
            _ => {
                rgba.save(&output_path)
                    .map_err(|e| format!("保存图片失败: {}", e))?;
            }
        }
        Ok(())
    })
}

// ============================================================================
// 图片信息查询
// ============================================================================

#[tauri::command]
pub fn get_image_info(file_path: String) -> Result<String, String> {
    let path = PathBuf::from(&file_path);
    let img = image::open(&path).map_err(|e| format!("加载失败: {}", e))?;
    let (width, height) = img.dimensions();
    let size = std::fs::metadata(&path).map_err(|e| e.to_string())?.len();

    Ok(format!("尺寸: {}x{}, 大小: {} 字节", width, height, size))
}

// ============================================================================
// 添加边框
// ============================================================================

#[tauri::command]
pub fn add_border(
    files: Vec<String>,
    output_dir: String,
    border_width: u32,
    color: String,
) -> Result<String, String> {
    let border_color = parse_color(&color)?;
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;

        let (w, h) = img.dimensions();
        let new_w = w + border_width * 2;
        let new_h = h + border_width * 2;
        let mut canvas = RgbaImage::from_pixel(new_w, new_h, border_color);

        for y in 0..h {
            for x in 0..w {
                let pixel = img.get_pixel(x, y);
                canvas.put_pixel(x + border_width, y + border_width, pixel);
            }
        }

        let output = output_dir.join(format!("{}_border.{}", name, ext));
        DynamicImage::ImageRgba8(canvas)
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

// ============================================================================
// 模糊处理
// ============================================================================

#[tauri::command]
pub fn blur_images(files: Vec<String>, output_dir: String, sigma: f32) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let blurred = img.blur(sigma);
        let output = output_dir.join(format!("{}_blur.{}", name, ext));
        blurred
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

// ============================================================================
// 锐化处理
// ============================================================================

#[tauri::command]
pub fn sharpen_images(
    files: Vec<String>,
    output_dir: String,
    sigma: f32,
    amount: f32,
) -> Result<String, String> {
    process_images_batch(&files, &output_dir, |output_dir, path| {
        let img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;
        let blurred = img.blur(sigma);
        let (w, h) = img.dimensions();
        let mut sharp = DynamicImage::new_rgba8(w, h);
        for y in 0..h {
            for x in 0..w {
                let orig = img.get_pixel(x, y);
                let blur = blurred.get_pixel(x, y);
                let r = (orig[0] as f32 + (orig[0] as f32 - blur[0] as f32) * amount)
                    .clamp(0.0, 255.0) as u8;
                let g = (orig[1] as f32 + (orig[1] as f32 - blur[1] as f32) * amount)
                    .clamp(0.0, 255.0) as u8;
                let b = (orig[2] as f32 + (orig[2] as f32 - blur[2] as f32) * amount)
                    .clamp(0.0, 255.0) as u8;
                sharp.put_pixel(x, y, Rgba([r, g, b, orig[3]]));
            }
        }
        let output = output_dir.join(format!("{}_sharp.{}", name, ext));
        sharp
            .save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

// ============================================================================
// 图片拼接
// ============================================================================

#[tauri::command]
pub fn concat_images(
    files: Vec<String>,
    output_dir: String,
    direction: String,
) -> Result<String, String> {
    if files.len() < 2 {
        return Err("请至少选择两张图片".to_string());
    }

    let mut images: Vec<DynamicImage> = Vec::new();
    let mut names: Vec<String> = Vec::new();
    for file in &files {
        let path = PathBuf::from(file);
        let img = image::open(&path).map_err(|e| format!("加载失败: {}", e))?;
        let name = get_file_stem(&path)?;
        images.push(img);
        names.push(name);
    }

    let ext = get_file_extension(&PathBuf::from(&files[0]))?;
    let output_name = names.join("_");
    let output = PathBuf::from(&output_dir).join(format!("{}_concat.{}", output_name, ext));

    std::fs::create_dir_all(&output_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;

    let result = match direction.as_str() {
        "horizontal" => {
            let total_width: u32 = images.iter().map(|i| i.width()).sum();
            let max_height: u32 = images.iter().map(|i| i.height()).max().unwrap_or(0);
            let mut canvas = RgbaImage::new(total_width, max_height);
            let mut x_offset = 0u32;
            for img in &images {
                let (w, h) = img.dimensions();
                let y_offset = (max_height - h) / 2;
                for y in 0..h {
                    for x in 0..w {
                        canvas.put_pixel(x_offset + x, y_offset + y, img.get_pixel(x, y));
                    }
                }
                x_offset += w;
            }
            DynamicImage::ImageRgba8(canvas)
        }
        "vertical" => {
            let max_width: u32 = images.iter().map(|i| i.width()).max().unwrap_or(0);
            let total_height: u32 = images.iter().map(|i| i.height()).sum();
            let mut canvas = RgbaImage::new(max_width, total_height);
            let mut y_offset = 0u32;
            for img in &images {
                let (w, h) = img.dimensions();
                let x_offset = (max_width - w) / 2;
                for y in 0..h {
                    for x in 0..w {
                        canvas.put_pixel(x_offset + x, y_offset + y, img.get_pixel(x, y));
                    }
                }
                y_offset += h;
            }
            DynamicImage::ImageRgba8(canvas)
        }
        _ => return Err("方向必须是 horizontal 或 vertical".to_string()),
    };

    result
        .save_with_format(&output, format_from_ext(&ext))
        .map_err(|e| format!("保存失败: {}", e))?;

    Ok(format!("成功拼接 {} 张图片", images.len()))
}

// ============================================================================
// ============================================================================
// 文字水印
// ============================================================================

#[tauri::command]
pub fn add_text_watermark(
    files: Vec<String>,
    output_dir: String,
    text: String,
    font_size: f32,
    color: String,
    position: String,
) -> Result<String, String> {
    let color = parse_color(&color)?;

    process_images_batch(&files, &output_dir, |output_dir, path| {
        let mut img = image::open(path).map_err(|e| format!("加载失败: {}", e))?;
        let (img_w, img_h) = img.dimensions();
        let name = get_file_stem(path)?;
        let ext = get_file_extension(path)?;

        draw_text_on_image(&mut img, &text, font_size, color, &position, img_w, img_h)?;

        let output = output_dir.join(format!("{}_watermarked.{}", name, ext));
        img.save_with_format(&output, format_from_ext(&ext))
            .map_err(|e| format!("保存失败: {}", e))?;
        Ok(())
    })
}

fn parse_color(hex: &str) -> Result<Rgba<u8>, String> {
    // 常见颜色名映射（GUI 下拉框传的是颜色名）
    let named = match hex.trim().to_lowercase().as_str() {
        "white" | "#ffffff" => "ffffff",
        "black" | "#000000" => "000000",
        "red" | "#ff0000" => "ff0000",
        "green" | "#00ff00" => "00ff00",
        "blue" | "#0000ff" => "0000ff",
        "yellow" | "#ffff00" => "ffff00",
        "gray" | "grey" | "#808080" => "808080",
        _ => hex.trim_start_matches('#'),
    };
    let hex = named;
    if hex.len() != 6 {
        return Err("颜色格式无效，需要6位十六进制或常见颜色名".to_string());
    }
    let r = u8::from_str_radix(&hex[0..2], 16).map_err(|e| format!("颜色解析失败: {}", e))?;
    let g = u8::from_str_radix(&hex[2..4], 16).map_err(|e| format!("颜色解析失败: {}", e))?;
    let b = u8::from_str_radix(&hex[4..6], 16).map_err(|e| format!("颜色解析失败: {}", e))?;
    Ok(Rgba([r, g, b, 255]))
}

/// 自定义文字绘制函数（替代 imageproc）
fn draw_text_simple<F: Font>(
    img: &mut DynamicImage,
    color: Rgba<u8>,
    x: i32,
    y: i32,
    scale: PxScale,
    font: &F,
    text: &str,
) {
    let scaled_font = font.as_scaled(scale);

    let mut cursor_x = x as f32;
    let cursor_y = y as f32;

    for c in text.chars() {
        let glyph_id = font.glyph_id(c);
        let glyph = Glyph {
            id: glyph_id,
            scale,
            position: ab_glyph::Point {
                x: cursor_x,
                y: cursor_y,
            },
        };
        if let Some(outlined) = font.outline_glyph(glyph) {
            let bounds = outlined.px_bounds();
            outlined.draw(|gx, gy, gv| {
                let px = cursor_x + bounds.min.x + gx as f32;
                let py = cursor_y + bounds.min.y + gy as f32;
                if px >= 0.0 && py >= 0.0 {
                    let ix = px as u32;
                    let iy = py as u32;
                    if ix < img.width() && iy < img.height() {
                        let pixel = img.get_pixel(ix, iy);
                        let blended = [
                            (color[0] as f32 * gv + pixel[0] as f32 * (1.0 - gv)) as u8,
                            (color[1] as f32 * gv + pixel[1] as f32 * (1.0 - gv)) as u8,
                            (color[2] as f32 * gv + pixel[2] as f32 * (1.0 - gv)) as u8,
                            (gv * color[3] as f32).max(pixel[3] as f32) as u8,
                        ];
                        img.put_pixel(ix, iy, Rgba(blended));
                    }
                }
            });
        }
        cursor_x += scaled_font.h_advance(glyph_id);
    }
}

fn draw_text_on_image(
    img: &mut DynamicImage,
    text: &str,
    font_size: f32,
    color: Rgba<u8>,
    position: &str,
    img_w: u32,
    img_h: u32,
) -> Result<(), String> {
    let font_data = include_bytes!("../../tools-bundle/packed/fonts/pdf.ttf");
    let font = FontRef::try_from_slice(font_data).map_err(|e| format!("加载字体失败: {}", e))?;

    let scale = PxScale::from(font_size);
    let scaled_font = font.as_scaled(scale);

    // 估算文字尺寸
    let glyph_count = text.chars().count();
    let char_w = scaled_font.h_advance(scaled_font.glyph_id('测'));
    let text_width = (glyph_count as f32 * char_w) as u32;
    let text_height = scaled_font.ascent() as u32 + scaled_font.descent() as u32;

    let (x, y) = match position {
        "top-left" => (10, scaled_font.ascent() as i32 + 10),
        "top-right" => (
            img_w as i32 - text_width as i32 - 10,
            scaled_font.ascent() as i32 + 10,
        ),
        "bottom-left" => (10, img_h as i32 - 10),
        "bottom-right" => (img_w as i32 - text_width as i32 - 10, img_h as i32 - 10),
        _ => (
            (img_w - text_width) as i32 / 2,
            (img_h - text_height) as i32 / 2 + scaled_font.ascent() as i32,
        ),
    };

    draw_text_simple(img, color, x, y, scale, &font, text);
    Ok(())
}
