use lopdf::{Dictionary, Document, Object, ObjectId};
use crate::tools::hide_console;
use std::collections::{HashMap, HashSet};
use std::panic::AssertUnwindSafe;
use std::path::Path;
use std::time::SystemTime;

use crate::tools::convert_pdf_to_images;

fn copy_page_with_resources(
    source_doc: &Document,
    source_page_id: ObjectId,
    target_doc: &mut Document,
    object_remap: &mut HashMap<ObjectId, ObjectId>,
    in_progress: &mut HashSet<ObjectId>,
) -> Result<ObjectId, String> {
    let page_obj = source_doc
        .get_object(source_page_id)
        .map_err(|e| format!("获取页面对象失败: {}", e))?;

    let page_dict = match page_obj {
        Object::Dictionary(dict) => dict.clone(),
        _ => return Err("页面对象不是字典类型".to_string()),
    };

    let mut new_page_dict = Dictionary::new();

    for (key, value) in page_dict.iter() {
        // 跳过 Parent 引用：我们会在目标文档中重新构建页面树结构
        // 否则 Parent 的 Kids 数组会导致源文档所有页面被递归复制
        if key == b"Parent" {
            continue;
        }
        let new_value =
            copy_object_recursive(source_doc, target_doc, value, object_remap, in_progress)?;
        new_page_dict.set(key.to_vec(), new_value);
    }

    let new_page_id = target_doc.add_object(Object::Dictionary(new_page_dict));
    Ok(new_page_id)
}

fn copy_object_recursive(
    source_doc: &Document,
    target_doc: &mut Document,
    obj: &Object,
    object_remap: &mut HashMap<ObjectId, ObjectId>,
    in_progress: &mut HashSet<ObjectId>,
) -> Result<Object, String> {
    match obj {
        Object::Reference(id) => {
            // 已映射过，直接返回新引用
            if let Some(&new_id) = object_remap.get(id) {
                return Ok(Object::Reference(new_id));
            }

            // 循环引用检测：如果对象正在处理中，说明存在循环引用。
            // 此时我们必须已经有预分配的映射（因为下面会先预分配再处理），
            // 如果映射不存在则是异常情况，跳过该引用避免死循环。
            if !in_progress.insert(*id) {
                if let Some(&new_id) = object_remap.get(id) {
                    return Ok(Object::Reference(new_id));
                }
                // 防御：遇到无法解析的循环引用，返回空对象避免崩溃
                let null_id = target_doc.add_object(Object::Null);
                object_remap.insert(*id, null_id);
                return Ok(Object::Reference(null_id));
            }

            // 先预分配占位对象，再处理内容，确保循环引用能正确映射
            let placeholder_id = target_doc.add_object(Object::Null);
            object_remap.insert(*id, placeholder_id);

            let source_obj = source_doc.get_object(*id).map_err(|e| {
                in_progress.remove(id);
                format!("获取对象失败: {}", e)
            })?;

            let new_obj = match source_obj {
                Object::Dictionary(dict) => {
                    let mut new_dict = Dictionary::new();
                    for (key, value) in dict.iter() {
                        let new_value = copy_object_recursive(
                            source_doc,
                            target_doc,
                            value,
                            object_remap,
                            in_progress,
                        )?;
                        new_dict.set(key.to_vec(), new_value);
                    }
                    Object::Dictionary(new_dict)
                }
                Object::Array(arr) => {
                    let mut new_arr = Vec::new();
                    for item in arr {
                        let new_item = copy_object_recursive(
                            source_doc,
                            target_doc,
                            item,
                            object_remap,
                            in_progress,
                        )?;
                        new_arr.push(new_item);
                    }
                    Object::Array(new_arr)
                }
                Object::Stream(stream) => {
                    let mut new_dict = Dictionary::new();
                    for (key, value) in stream.dict.iter() {
                        let new_value = copy_object_recursive(
                            source_doc,
                            target_doc,
                            value,
                            object_remap,
                            in_progress,
                        )?;
                        new_dict.set(key.to_vec(), new_value);
                    }
                    let mut new_stream = lopdf::Stream::new(new_dict, stream.content.clone());
                    new_stream.set_content(stream.content.clone());
                    Object::Stream(new_stream)
                }
                other => other.clone(),
            };

            // 用实际内容替换占位对象
            if let Ok(slot) = target_doc.get_object_mut(placeholder_id) {
                *slot = new_obj;
            } else {
                return Err("内部错误: 无法更新占位对象".to_string());
            }

            in_progress.remove(id);
            Ok(Object::Reference(placeholder_id))
        }
        Object::Array(arr) => {
            let mut new_arr = Vec::new();
            for item in arr {
                let new_item =
                    copy_object_recursive(source_doc, target_doc, item, object_remap, in_progress)?;
                new_arr.push(new_item);
            }
            Ok(Object::Array(new_arr))
        }
        Object::Dictionary(dict) => {
            let mut new_dict = Dictionary::new();
            for (key, value) in dict.iter() {
                let new_value = copy_object_recursive(
                    source_doc,
                    target_doc,
                    value,
                    object_remap,
                    in_progress,
                )?;
                new_dict.set(key.to_vec(), new_value);
            }
            Ok(Object::Dictionary(new_dict))
        }
        other => Ok(other.clone()),
    }
}

#[tauri::command]
pub fn merge_pdfs(files: Vec<String>, output_path: String) -> Result<String, String> {
    let result =
        std::panic::catch_unwind(AssertUnwindSafe(|| merge_pdfs_impl(&files, &output_path)));

    match result {
        Ok(inner) => inner,
        Err(panic_info) => {
            let msg = if let Some(s) = panic_info.downcast_ref::<String>() {
                s.clone()
            } else if let Some(s) = panic_info.downcast_ref::<&str>() {
                s.to_string()
            } else {
                "PDF合并时发生内部错误，请检查PDF文件是否包含不兼容的元素（如加密、表单、注释等）"
                    .to_string()
            };
            Err(format!("PDF合并失败: {}", msg))
        }
    }
}

fn merge_pdfs_impl(files: &[String], output_path: &str) -> Result<String, String> {
    if files.len() < 2 {
        return Err("请至少选择两个PDF文件".to_string());
    }

    // 确保输出目录存在
    if let Some(parent) = Path::new(output_path).parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("无法创建输出目录: {}", e))?;
    }

    let mut merged_doc = Document::with_version("1.7");
    let mut all_page_ids = Vec::new();
    let mut total_pages = 0;

    for file in files {
        let doc = Document::load(file).map_err(|e| format!("加载PDF失败: {}", e))?;

        let pages = doc.get_pages();
        let mut object_remap = HashMap::new();
        let mut in_progress = HashSet::new();

        for (_page_num, page_id) in pages {
            match copy_page_with_resources(
                &doc,
                page_id,
                &mut merged_doc,
                &mut object_remap,
                &mut in_progress,
            ) {
                Ok(new_page_id) => {
                    all_page_ids.push(new_page_id);
                    total_pages += 1;
                }
                Err(e) => {
                    return Err(format!("复制页面失败: {}", e));
                }
            }
        }
    }

    let pages_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Pages".to_vec())),
        (
            "Kids",
            Object::Array(
                all_page_ids
                    .iter()
                    .map(|id| Object::Reference(*id))
                    .collect(),
            ),
        ),
        ("Count", Object::Integer(all_page_ids.len() as i64)),
    ]);
    let pages_id = merged_doc.add_object(Object::Dictionary(pages_dict));

    for page_id in &all_page_ids {
        if let Ok(Object::Dictionary(dict)) = merged_doc.get_object_mut(*page_id) {
            dict.set("Parent", Object::Reference(pages_id));
        }
    }

    let catalog_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Catalog".to_vec())),
        ("Pages", Object::Reference(pages_id)),
    ]);
    let catalog_id = merged_doc.add_object(Object::Dictionary(catalog_dict));
    merged_doc
        .trailer
        .set("Root", Object::Reference(catalog_id));

    merged_doc
        .save(output_path)
        .map_err(|e| format!("保存失败: {}", e))?;

    Ok(format!(
        "成功合并 {} 个文件，共 {} 页",
        files.len(),
        total_pages
    ))
}

#[tauri::command]
pub fn split_pdf(input_path: String, output_dir: String) -> Result<String, String> {
    let doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;
    let pages = doc.get_pages();
    let total_pages = pages.len();

    std::fs::create_dir_all(&output_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;

    for (i, (_page_num, page_id)) in pages.iter().enumerate() {
        let mut new_doc = Document::with_version("1.7");
        let mut object_remap = HashMap::new();
        let mut in_progress = HashSet::new();

        let new_page_id = copy_page_with_resources(
            &doc,
            *page_id,
            &mut new_doc,
            &mut object_remap,
            &mut in_progress,
        )
        .map_err(|e| format!("复制页面失败: {}", e))?;

        let pages_dict = Dictionary::from_iter([
            ("Type", Object::Name(b"Pages".to_vec())),
            ("Kids", Object::Array(vec![Object::Reference(new_page_id)])),
            ("Count", Object::Integer(1)),
        ]);
        let pages_id = new_doc.add_object(Object::Dictionary(pages_dict));

        if let Ok(Object::Dictionary(dict)) = new_doc.get_object_mut(new_page_id) {
            dict.set("Parent", Object::Reference(pages_id));
        }

        let catalog_dict = Dictionary::from_iter([
            ("Type", Object::Name(b"Catalog".to_vec())),
            ("Pages", Object::Reference(pages_id)),
        ]);
        let catalog_id = new_doc.add_object(Object::Dictionary(catalog_dict));
        new_doc.trailer.set("Root", Object::Reference(catalog_id));

        let output_file = Path::new(&output_dir)
            .join(format!("page_{}.pdf", i + 1))
            .to_string_lossy()
            .to_string();
        new_doc
            .save(&output_file)
            .map_err(|e| format!("保存失败: {}", e))?;
    }

    Ok(format!("成功拆分为 {} 个文件", total_pages))
}

#[tauri::command]
pub fn compress_pdf(input_path: String, output_path: String) -> Result<String, String> {
    let mut doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;
    doc.compress();
    doc.save(&output_path)
        .map_err(|e| format!("保存失败: {}", e))?;

    let input_size = std::fs::metadata(&input_path)
        .map_err(|e| e.to_string())?
        .len();
    let output_size = std::fs::metadata(&output_path)
        .map_err(|e| e.to_string())?
        .len();
    let ratio = if input_size > 0 {
        (1.0 - output_size as f64 / input_size as f64) * 100.0
    } else {
        0.0
    };

    Ok(format!(
        "压缩完成，减少 {:.1}% ({} -> {} 字节)",
        ratio, input_size, output_size
    ))
}

#[tauri::command]
pub fn rotate_pdf_pages(
    input_path: String,
    output_path: String,
    rotation: i64,
) -> Result<String, String> {
    let mut doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;
    let pages = doc.get_pages();

    for (_page_num, page_id) in pages {
        if let Ok(Object::Dictionary(dict)) = doc.get_object_mut(page_id) {
            dict.set("Rotate", Object::Integer(rotation));
        }
    }

    doc.save(&output_path)
        .map_err(|e| format!("保存失败: {}", e))?;
    Ok(format!("旋转完成，角度: {}°", rotation))
}

#[tauri::command]
pub fn delete_pdf_pages(
    input_path: String,
    output_path: String,
    pages_to_delete: Vec<u32>,
) -> Result<String, String> {
    let doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;
    let pages = doc.get_pages();

    let mut new_doc = Document::with_version("1.7");
    let mut kept_page_ids = Vec::new();
    let mut deleted_count = 0;
    let mut object_remap = HashMap::new();
    let mut in_progress = HashSet::new();

    for (i, (_page_num, page_id)) in pages.iter().enumerate() {
        let page_number = (i + 1) as u32;
        if pages_to_delete.contains(&page_number) {
            deleted_count += 1;
            continue;
        }

        match copy_page_with_resources(
            &doc,
            *page_id,
            &mut new_doc,
            &mut object_remap,
            &mut in_progress,
        ) {
            Ok(new_page_id) => kept_page_ids.push(new_page_id),
            Err(e) => return Err(format!("复制页面失败: {}", e)),
        }
    }

    let pages_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Pages".to_vec())),
        (
            "Kids",
            Object::Array(
                kept_page_ids
                    .iter()
                    .map(|id| Object::Reference(*id))
                    .collect(),
            ),
        ),
        ("Count", Object::Integer(kept_page_ids.len() as i64)),
    ]);
    let pages_id = new_doc.add_object(Object::Dictionary(pages_dict));

    for page_id in &kept_page_ids {
        if let Ok(Object::Dictionary(dict)) = new_doc.get_object_mut(*page_id) {
            dict.set("Parent", Object::Reference(pages_id));
        }
    }

    let catalog_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Catalog".to_vec())),
        ("Pages", Object::Reference(pages_id)),
    ]);
    let catalog_id = new_doc.add_object(Object::Dictionary(catalog_dict));
    new_doc.trailer.set("Root", Object::Reference(catalog_id));

    new_doc
        .save(&output_path)
        .map_err(|e| format!("保存失败: {}", e))?;

    Ok(format!(
        "删除了 {} 页，剩余 {} 页",
        deleted_count,
        kept_page_ids.len()
    ))
}

/// 将 RGB 图片编码为适合 PDF 嵌入的格式
/// 返回 (数据, PDF 滤镜名称)
fn encode_image_for_pdf(img_rgb: &image::RgbImage) -> (Vec<u8>, Vec<u8>) {
    use image::codecs::jpeg::JpegEncoder;
    let mut buf = std::io::Cursor::new(Vec::new());
    let mut encoder = JpegEncoder::new_with_quality(&mut buf, 85);
    if encoder.encode_image(img_rgb).is_ok() {
        (buf.into_inner(), b"DCTDecode".to_vec())
    } else {
        // fallback: 使用原始数据（无压缩）
        (img_rgb.as_raw().clone(), b"ASCIIHexDecode".to_vec())
    }
}

#[tauri::command]
pub fn images_to_pdf(files: Vec<String>, output_path: String) -> Result<String, String> {
    use image::GenericImageView;

    if files.is_empty() {
        return Err("请选择至少一个图片".to_string());
    }

    let mut doc = Document::with_version("1.7");
    let mut page_ids = Vec::new();

    for file in &files {
        let img = image::open(file).map_err(|e| format!("加载图片失败: {}", e))?;
        let (width, height) = img.dimensions();

        let img_rgb = img.to_rgb8();
        let (raw_data, filter) = encode_image_for_pdf(&img_rgb);

        let width_pt = (width as f64 * 72.0 / 96.0) as i64;
        let height_pt = (height as f64 * 72.0 / 96.0) as i64;

        let stream_dict = Dictionary::from_iter([
            ("Type", Object::Name(b"XObject".to_vec())),
            ("Subtype", Object::Name(b"Image".to_vec())),
            ("Width", Object::Integer(width as i64)),
            ("Height", Object::Integer(height as i64)),
            ("ColorSpace", Object::Name(b"DeviceRGB".to_vec())),
            ("BitsPerComponent", Object::Integer(8)),
        ]);

        let mut stream = lopdf::Stream::new(stream_dict, raw_data);
        stream.dict.set("Filter", Object::Name(filter));

        let image_id = doc.add_object(Object::Stream(stream));

        let content = format!("q {} 0 0 {} 0 0 cm /Im1 Do Q", width_pt, height_pt);
        let content_stream = lopdf::Stream::new(Dictionary::new(), content.into_bytes());
        let content_id = doc.add_object(Object::Stream(content_stream));

        let resources_dict = Dictionary::from_iter([(
            "XObject",
            Object::Dictionary(Dictionary::from_iter([(
                "Im1",
                Object::Reference(image_id),
            )])),
        )]);
        let resources_id = doc.add_object(Object::Dictionary(resources_dict));

        let page_dict = Dictionary::from_iter([
            ("Type", Object::Name(b"Page".to_vec())),
            (
                "MediaBox",
                Object::Array(vec![
                    Object::Integer(0),
                    Object::Integer(0),
                    Object::Integer(width_pt),
                    Object::Integer(height_pt),
                ]),
            ),
            ("Resources", Object::Reference(resources_id)),
            ("Contents", Object::Reference(content_id)),
        ]);
        let page_id = doc.add_object(Object::Dictionary(page_dict));
        page_ids.push(page_id);
    }

    let pages_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Pages".to_vec())),
        (
            "Kids",
            Object::Array(page_ids.iter().map(|id| Object::Reference(*id)).collect()),
        ),
        ("Count", Object::Integer(page_ids.len() as i64)),
    ]);
    let pages_id = doc.add_object(Object::Dictionary(pages_dict));

    for page_id in &page_ids {
        if let Ok(Object::Dictionary(dict)) = doc.get_object_mut(*page_id) {
            dict.set("Parent", Object::Reference(pages_id));
        }
    }

    let catalog_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Catalog".to_vec())),
        ("Pages", Object::Reference(pages_id)),
    ]);
    let catalog_id = doc.add_object(Object::Dictionary(catalog_dict));
    doc.trailer.set("Root", Object::Reference(catalog_id));

    doc.save(&output_path)
        .map_err(|e| format!("保存失败: {}", e))?;

    Ok(format!("成功将 {} 张图片转为PDF", files.len()))
}

#[tauri::command]
pub fn add_pdf_watermark(
    input_path: String,
    output_path: String,
    watermark_text: String,
) -> Result<String, String> {
    let mut doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;
    let pages = doc.get_pages();

    let escaped_text = watermark_text
        .replace('\\', "\\\\")
        .replace(')', "\\)")
        .replace('(', "\\(");

    // 第一遍：收集所有页面信息（不可变借用）
    let page_infos: Vec<(ObjectId, f64, f64)> = pages.iter().filter_map(|(_page_num, page_id)| {
        if let Ok(Object::Dictionary(dict)) = doc.get_object(*page_id) {
            if let Ok(Object::Array(arr)) = dict.get(b"MediaBox") {
                if arr.len() >= 4 {
                    // MediaBox: [x1, y1, x2, y2] — 右上角 (x2, y2) 即为页面宽高
                    let get_num = |obj: &Object| -> f64 {
                        match obj {
                            Object::Integer(v) => *v as f64,
                            Object::Real(v) => *v as f64,
                            _ => 0.0,
                        }
                    };
                    let page_w = get_num(&arr[2]); // x2
                    let page_h = get_num(&arr[3]); // y2
                    if page_w > 0.0 && page_h > 0.0 {
                        return Some((*page_id, page_w, page_h));
                    }
                }
            }
            None
        } else {
            None
        }
    }).collect();

    // 第二遍：为每个页面添加水印
    for (page_id, page_w, page_h) in page_infos {
        let font_size = (page_w * 0.08).max(24.0).min(72.0);
        let x = page_w / 2.0;
        let y = page_h / 2.0;

        let watermark_content = format!(
            "q\n\
             0.7 0.7 0.7 rg\n\
             BT\n\
             /Helv {font_size:.1} Tf\n\
             {font_size:.1} 0 0 {font_size:.1} {x:.1} {y:.1} Tm\n\
             ({}) Tj\n\
             ET\n\
             Q",
            escaped_text,
        );

        let new_stream = lopdf::Stream::new(Dictionary::new(), watermark_content.into_bytes());
        let new_stream_id = doc.add_object(Object::Stream(new_stream));

        // 获取当前 Contents 并在前面插入水印流
        let mut contents_arr = if let Ok(Object::Dictionary(dict)) = doc.get_object(page_id) {
            if let Ok(contents) = dict.get(b"Contents") {
                match contents {
                    Object::Reference(id) => vec![Object::Reference(*id)],
                    Object::Array(arr) => arr.clone(),
                    _ => vec![],
                }
            } else {
                vec![]
            }
        } else {
            vec![]
        };

        contents_arr.insert(0, Object::Reference(new_stream_id));

        if let Ok(Object::Dictionary(dict)) = doc.get_object_mut(page_id) {
            dict.set("Contents", Object::Array(contents_arr));
        }
    }

    doc.save(&output_path)
        .map_err(|e| format!("保存失败: {}", e))?;

    Ok(format!("成功添加水印: {}", watermark_text))
}

/// RC4 encryption implementation
fn rc4(key: &[u8], data: &[u8]) -> Vec<u8> {
    let mut s: Vec<u8> = (0..=255).collect();
    let mut j: usize = 0;
    for i in 0..256 {
        j = (j + s[i] as usize + key[i % key.len()] as usize) % 256;
        s.swap(i, j);
    }
    let mut result = data.to_vec();
    let mut i: usize = 0;
    j = 0;
    for byte in result.iter_mut() {
        i = (i + 1) % 256;
        j = (j + s[i] as usize) % 256;
        s.swap(i, j);
        let k = s[(s[i] as usize + s[j] as usize) % 256];
        *byte ^= k;
    }
    result
}

/// Compute PDF Standard Encryption (R=2, 40-bit key)
fn compute_pdf_encryption_key(password: &str, o_value: &[u8], p_value: i32) -> Vec<u8> {
    let pwd_bytes: Vec<u8> = password
        .bytes()
        .chain(std::iter::repeat(0u8))
        .take(32)
        .collect();
    let mut md5_ctx = md5::Context::new();
    md5_ctx.consume(&pwd_bytes);
    md5_ctx.consume(o_value);
    let p_bytes = (p_value as u32).to_le_bytes();
    md5_ctx.consume(&p_bytes);
    let hash = md5_ctx.compute();
    hash.0[..5].to_vec() // 40-bit key for R=2
}

fn compute_pdf_u_value(enc_key: &[u8], document_id: &[u8]) -> Vec<u8> {
    let mut md5_ctx = md5::Context::new();
    let padding: Vec<u8> = std::iter::repeat(0x28u8).take(32).collect();
    md5_ctx.consume(&padding);
    md5_ctx.consume(document_id);
    let hash = md5_ctx.compute();
    rc4(enc_key, &hash.0)
}

fn compute_pdf_o_value(password: &str, owner_pwd: &str) -> Vec<u8> {
    let pwd_bytes: Vec<u8> = password
        .bytes()
        .chain(std::iter::repeat(0u8))
        .take(32)
        .collect();
    let mut md5_ctx = md5::Context::new();
    md5_ctx.consume(&pwd_bytes);
    let hash = md5_ctx.compute();
    let rc4_key = &hash.0[..5];

    let owner_bytes: Vec<u8> = owner_pwd
        .bytes()
        .chain(std::iter::repeat(0u8))
        .take(32)
        .collect();
    rc4(rc4_key, &owner_bytes)
}

#[tauri::command]
pub fn encrypt_pdf(
    input_path: String,
    output_path: String,
    password: String,
) -> Result<String, String> {
    let mut doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;

    let document_id = {
        if let Ok(Object::Array(arr)) = doc.trailer.get(b"ID") {
            if let Some(Object::String(s, _)) = arr.first() {
                s.clone()
            } else {
                let nano = SystemTime::now()
                    .duration_since(SystemTime::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_nanos();
                md5::compute(format!("FileTools-{}", nano).as_bytes())
                    .0
                    .to_vec()
            }
        } else {
            let nano = SystemTime::now()
                .duration_since(SystemTime::UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos();
            md5::compute(format!("FileTools-{}", nano).as_bytes())
                .0
                .to_vec()
        }
    };

    let o_value = compute_pdf_o_value(&password, &password);
    let p_value = -4i32; // allow printing only
    let enc_key = compute_pdf_encryption_key(&password, &o_value, p_value);
    let u_value = compute_pdf_u_value(&enc_key, &document_id);

    // Encrypt strings in the document
    let object_ids: Vec<ObjectId> = doc.objects.keys().copied().collect();
    for obj_id in object_ids {
        if let Some(obj) = doc.objects.get(&obj_id) {
            if let Object::String(bytes, fmt) = obj {
                if !bytes.is_empty() {
                    let encrypted = Object::String(rc4(&enc_key, bytes), *fmt);
                    doc.objects.insert(obj_id, encrypted);
                }
            }
        }
    }

    doc.trailer.set(
        "Encrypt",
        Object::Dictionary(Dictionary::from_iter([
            ("Filter", Object::Name(b"Standard".to_vec())),
            ("V", Object::Integer(1)),
            ("R", Object::Integer(2)),
            ("O", Object::String(o_value, lopdf::StringFormat::Literal)),
            ("U", Object::String(u_value, lopdf::StringFormat::Literal)),
            ("P", Object::Integer(p_value as i64)),
        ])),
    );

    // Ensure ID is set
    if doc.trailer.get(b"ID").is_err() {
        let nano = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let id_bytes = md5::compute(format!("FileTools-{}", nano).as_bytes());
        doc.trailer.set(
            "ID",
            Object::Array(vec![
                Object::String(id_bytes.0.to_vec(), lopdf::StringFormat::Literal),
                Object::String(id_bytes.0.to_vec(), lopdf::StringFormat::Literal),
            ]),
        );
    }

    doc.save(&output_path)
        .map_err(|e| format!("保存失败: {}", e))?;

    Ok("PDF加密完成（RC4 40-bit 加密，安全性较低，部分现代阅读器可能不支持）".to_string())
}

#[tauri::command]
pub fn pdf_to_images(
    input_path: String,
    output_dir: String,
    format: String,
) -> Result<String, String> {
    std::fs::create_dir_all(&output_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;
    convert_pdf_to_images(&input_path, &output_dir, &format, 150)
}

#[tauri::command]
pub fn extract_pdf_text(input_path: String, output_path: String) -> Result<String, String> {
    // 优先使用 poppler pdftotext（更可靠，支持更多 PDF 类型）
    if crate::tools::check_command_available("pdftotext") {
        let pdftotext = crate::tools::resolve_command("pdftotext");
        let output = hide_console(std::process::Command::new(&pdftotext))
            .arg(&input_path)
            .arg(&output_path)
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .output()
            .map_err(|e| format!("执行 pdftotext 失败: {}", e))?;

        if output.status.success() && std::path::Path::new(&output_path).exists() {
            let text = std::fs::read_to_string(&output_path).unwrap_or_default();
            if !text.trim().is_empty() {
                return Ok(format!("成功提取文字到 {}", output_path));
            }
        }
        // pdftotext 失败或输出为空，继续尝试 lopdf 兜底
    }

    // lopdf 兜底（纯 Rust，无外部依赖）
    let doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;

    let mut text = String::new();
    let pages = doc.get_pages();

    for (page_num, page_id) in pages {
        if let Ok(content) = doc.extract_text(&[page_id.0]) {
            text.push_str(&format!("--- 第 {} 页 ---\n", page_num));
            text.push_str(&content);
            text.push_str("\n\n");
        }
    }

    if text.trim().is_empty() {
        return Err("无法提取PDF文字，可能PDF是图片格式".to_string());
    }

    std::fs::write(&output_path, text).map_err(|e| format!("保存文件失败: {}", e))?;

    Ok(format!("成功提取文字到 {}", output_path))
}

#[tauri::command]
pub fn merge_pdf_pages(
    input_path: String,
    output_path: String,
    page_ranges: String,
) -> Result<String, String> {
    let doc = Document::load(&input_path).map_err(|e| format!("加载PDF失败: {}", e))?;

    let pages = doc.get_pages();
    let total_pages = pages.len() as u32;

    let mut selected_pages = Vec::new();
    for range in page_ranges.split(',') {
        let range = range.trim();
        if let Some((start, end)) = range.split_once('-') {
            let start: u32 = start.parse().map_err(|_| format!("无效页码: {}", start))?;
            let end: u32 = end.parse().map_err(|_| format!("无效页码: {}", end))?;
            for page in start..=end {
                if page > 0 && page <= total_pages {
                    selected_pages.push(page);
                }
            }
        } else {
            let page: u32 = range.parse().map_err(|_| format!("无效页码: {}", range))?;
            if page > 0 && page <= total_pages {
                selected_pages.push(page);
            }
        }
    }

    if selected_pages.is_empty() {
        return Err("没有选择任何页面".to_string());
    }

    let mut new_doc = Document::with_version("1.7");
    let mut page_ids = Vec::new();
    let mut object_remap = HashMap::new();
    let mut in_progress = HashSet::new();

    let pages_vec: Vec<(u32, ObjectId)> = pages.into_iter().collect();

    for page_num in &selected_pages {
        let idx = (*page_num as usize) - 1;
        if idx < pages_vec.len() {
            let (_, source_page_id) = pages_vec[idx];

            match copy_page_with_resources(
                &doc,
                source_page_id,
                &mut new_doc,
                &mut object_remap,
                &mut in_progress,
            ) {
                Ok(new_page_id) => page_ids.push(new_page_id),
                Err(e) => return Err(format!("复制页面失败: {}", e)),
            }
        }
    }

    let pages_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Pages".to_vec())),
        (
            "Kids",
            Object::Array(page_ids.iter().map(|id| Object::Reference(*id)).collect()),
        ),
        ("Count", Object::Integer(page_ids.len() as i64)),
    ]);
    let pages_id = new_doc.add_object(Object::Dictionary(pages_dict));

    for page_id in &page_ids {
        if let Ok(Object::Dictionary(dict)) = new_doc.get_object_mut(*page_id) {
            dict.set("Parent", Object::Reference(pages_id));
        }
    }

    let catalog_dict = Dictionary::from_iter([
        ("Type", Object::Name(b"Catalog".to_vec())),
        ("Pages", Object::Reference(pages_id)),
    ]);
    let catalog_id = new_doc.add_object(Object::Dictionary(catalog_dict));
    new_doc.trailer.set("Root", Object::Reference(catalog_id));

    new_doc
        .save(&output_path)
        .map_err(|e| format!("保存失败: {}", e))?;

    Ok(format!("成功提取 {} 页", selected_pages.len()))
}
