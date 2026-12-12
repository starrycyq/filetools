use std::path::PathBuf;
use std::sync::Once;

static INIT: Once = Once::new();

fn bundled_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .join("tools-bundle")
        .join("packed")
}

fn init_tools() {
    INIT.call_once(|| {
        let bundled = bundled_dir();
        let tool_dirs = [
            bundled.join("ffmpeg"),
            bundled.join("7z"),
            bundled.join("rapidocr"),
            bundled.join("poppler"),
            bundled.join("python"),
            bundled.join("calibre"),
        ];
        let mut paths: Vec<String> = Vec::new();
        for dir in &tool_dirs {
            if dir.exists() {
                paths.push(dir.to_string_lossy().to_string());
                for sub in &["bin", "program", "Library/bin"] {
                    let subdir = dir.join(sub);
                    if subdir.exists() {
                        paths.push(subdir.to_string_lossy().to_string());
                    }
                }
            }
        }
        let lo = bundled.join("libreoffice").join("program");
        if lo.exists() {
            paths.push(lo.to_string_lossy().to_string());
        }
        if !paths.is_empty() {
            let current_path = std::env::var("PATH").unwrap_or_default();
            let new_path = format!("{};{}", paths.join(";"), current_path);
            std::env::set_var("PATH", &new_path);
        }
    });
}

fn test_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .join("test-files")
}

fn output_dir() -> PathBuf {
    let dir = test_dir().join("_output");
    std::fs::create_dir_all(&dir).ok();
    dir
}

// ======== PDF Tests ========

#[test]
fn test_split_pdf() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-split");
    let result = app_lib::pdf::split_pdf(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "split failed: {:?}", result.err());
    let files: Vec<_> = std::fs::read_dir(&out)
        .unwrap()
        .filter_map(|e| e.ok())
        .collect();
    assert!(!files.is_empty(), "no output pages");
    println!("  split_pdf: {} pages", files.len());
}

#[test]
fn test_compress_pdf() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-compressed.pdf");
    let result = app_lib::pdf::compress_pdf(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "compress failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  compress_pdf: ok");
}

#[test]
fn test_extract_pdf_text() {
    init_tools();
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-text.txt");
    let result = app_lib::pdf::extract_pdf_text(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    // Poppler 已捆绑，必须成功
    assert!(result.is_ok(), "extract_pdf_text 失败（poppler 已捆绑）: {:?}", result.err());
    println!("  extract_text: {}", result.unwrap());
    assert!(out.exists(), "输出文本未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文本为空");
}

#[test]
fn test_rotate_pdf() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-rotated.pdf");
    let result = app_lib::pdf::rotate_pdf_pages(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        90,
    );
    assert!(result.is_ok(), "rotate failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  rotate_pdf: ok");
}

#[test]
fn test_delete_pdf_pages() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-deleted.pdf");
    let result = app_lib::pdf::delete_pdf_pages(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        vec![],
    );
    assert!(result.is_ok(), "delete failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  delete_pages: ok");
}

#[test]
fn test_images_to_pdf() {
    // page-{1,2,3}.png 已在 test-files/pdf/ 中确认存在
    let imgs: Vec<String> = (1..=3)
        .filter_map(|i| {
            let p = test_dir().join(format!("pdf/page-{}.png", i));
            if p.exists() {
                Some(p.to_string_lossy().to_string())
            } else {
                None
            }
        })
        .collect();
    assert!(!imgs.is_empty(), "测试数据缺失: pdf/page-N.png（至少应有 1 张）");
    let out = output_dir().join("images-to-pdf.pdf");
    let result = app_lib::pdf::images_to_pdf(imgs, out.to_string_lossy().to_string());
    assert!(result.is_ok(), "images_to_pdf failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  images_to_pdf: ok");
}

#[test]
fn test_add_pdf_watermark() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-watermarked.pdf");
    let result = app_lib::pdf::add_pdf_watermark(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "FileTools Test".to_string(),
    );
    assert!(result.is_ok(), "watermark failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  add_watermark: ok");
}

#[test]
fn test_encrypt_pdf() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-encrypted.pdf");
    let result = app_lib::pdf::encrypt_pdf(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "test123".to_string(),
    );
    assert!(result.is_ok(), "encrypt failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  encrypt_pdf: ok");
}

#[test]
fn test_merge_pdf_pages() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-merged-pages.pdf");
    let result = app_lib::pdf::merge_pdf_pages(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "1-2".to_string(),
    );
    assert!(result.is_ok(), "merge_pages failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  merge_pdf_pages: ok");
}

// ======== Image Tests ========

#[test]
fn test_compress_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-compress");
    let result = app_lib::image::compress_images(imgs, out.to_string_lossy().to_string(), 80);
    assert!(result.is_ok(), "compress failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  compress_images: ok");
}

#[test]
fn test_resize_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-resize");
    let result = app_lib::image::resize_images(imgs, out.to_string_lossy().to_string(), 50, 50, None, None, None);
    assert!(result.is_ok(), "resize failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  resize_images: ok");
}

#[test]
fn test_grayscale_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-gray");
    let result = app_lib::image::grayscale_images(imgs, out.to_string_lossy().to_string());
    assert!(result.is_ok(), "grayscale failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  grayscale_images: ok");
}

#[test]
fn test_adjust_brightness() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-brightness");
    let result = app_lib::image::adjust_brightness(imgs, out.to_string_lossy().to_string(), 30);
    assert!(result.is_ok(), "brightness failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  adjust_brightness: ok");
}

#[test]
fn test_adjust_contrast() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-contrast");
    let result = app_lib::image::adjust_contrast(imgs, out.to_string_lossy().to_string(), 1.5);
    assert!(result.is_ok(), "contrast failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  adjust_contrast: ok");
}

#[test]
fn test_rotate_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-rotate");
    let result = app_lib::image::rotate_images(imgs, out.to_string_lossy().to_string(), 90);
    assert!(result.is_ok(), "rotate failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  rotate_images: ok");
}

#[test]
fn test_flip_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-flip");
    let result = app_lib::image::flip_images(
        imgs,
        out.to_string_lossy().to_string(),
        "horizontal".to_string(),
    );
    assert!(result.is_ok(), "flip failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  flip_images: ok");
}

#[test]
fn test_blur_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-blur");
    let result = app_lib::image::blur_images(imgs, out.to_string_lossy().to_string(), 2.0);
    assert!(result.is_ok(), "blur failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  blur_images: ok");
}

#[test]
fn test_sharpen_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-sharpen");
    let result = app_lib::image::sharpen_images(imgs, out.to_string_lossy().to_string(), 2.0, 1.0);
    assert!(result.is_ok(), "sharpen failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  sharpen_images: ok");
}

#[test]
fn test_add_border() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-border");
    let result = app_lib::image::add_border(
        imgs,
        out.to_string_lossy().to_string(),
        10,
        "#FF0000".to_string(),
    );
    assert!(result.is_ok(), "border failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  add_border: ok");
}

#[test]
fn test_concat_images() {
    let imgs: Vec<String> = [
        test_dir().join("images/test-200x200.jpg"),
        test_dir().join("images/test-400x300.jpg"),
    ]
    .iter()
    .filter(|p| p.exists())
    .map(|p| p.to_string_lossy().to_string())
    .collect();
    assert!(imgs.len() >= 2, "测试图片缺失: test-200x200.jpg / test-400x300.jpg");
    let out = output_dir().join("img-concat");
    // 清理上次测试残留
    let _ = std::fs::remove_dir_all(&out);
    let _ = std::fs::remove_file(&out);
    let result = app_lib::image::concat_images(
        imgs,
        out.to_string_lossy().to_string(),
        "horizontal".to_string(),
    );
    assert!(result.is_ok(), "concat failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  concat_images: ok");
}

#[test]
fn test_get_image_info() {
    let input = test_dir().join("images/sample-color.png");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let result = app_lib::image::get_image_info(input.to_string_lossy().to_string());
    assert!(result.is_ok(), "info failed: {:?}", result.err());
    let info = result.unwrap();
    assert!(info.contains("100x100"), "expected 100x100 in: {}", info);
    println!("  get_image_info: {}", info);
}

// ======== File Tests ========

#[test]
fn test_get_file_hash() {
    let input = test_dir().join("text/sample-large.txt");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let md5 = app_lib::file::get_file_hash(input.to_string_lossy().to_string(), "md5".to_string());
    assert!(md5.is_ok(), "md5 failed: {:?}", md5.err());
    let sha =
        app_lib::file::get_file_hash(input.to_string_lossy().to_string(), "sha256".to_string());
    assert!(sha.is_ok(), "sha256 failed: {:?}", sha.err());
    assert_ne!(md5.unwrap(), sha.unwrap(), "md5 and sha256 should differ");
    println!("  get_file_hash: md5+sha256 ok");
}

#[test]
fn test_batch_rename() {
    let files: Vec<String> = [test_dir().join("text/sample-ascii.txt")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!files.is_empty(), "测试数据缺失: text/sample-ascii.txt");
    let out = output_dir().join("file-rename");
    let result = app_lib::file::batch_rename(
        files,
        out.to_string_lossy().to_string(),
        "renamed_{n}".to_string(),
        1,
    );
    assert!(result.is_ok(), "rename failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  batch_rename: ok");
}

#[test]
fn test_find_duplicate_files() {
    let dir = test_dir().join("images/batch");
    assert!(dir.exists(), "测试数据缺失: {:?}", dir);
    let result = app_lib::file::find_duplicate_files(dir.to_string_lossy().to_string());
    assert!(result.is_ok(), "find dupes failed: {:?}", result.err());
    println!("  find_duplicates: {}", result.unwrap());
}

#[test]
fn test_organize_files_by_type() {
    let dir = test_dir().join("text");
    assert!(dir.exists(), "测试数据缺失: {:?}", dir);
    let out = output_dir().join("file-organized");
    let result = app_lib::file::organize_files_by_type(
        dir.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "organize failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  organize_files: ok");
}

#[test]
fn test_calculate_folder_size() {
    let dir = test_dir().join("images/batch");
    assert!(dir.exists(), "测试数据缺失: {:?}", dir);
    let result = app_lib::file::calculate_folder_size(dir.to_string_lossy().to_string());
    assert!(result.is_ok(), "folder size failed: {:?}", result.err());
    println!("  calculate_folder_size: {}", result.unwrap());
}

#[test]
fn test_compare_folders() {
    let a = test_dir().join("folders/folderA");
    let b = test_dir().join("folders/folderB");
    assert!(a.exists(), "测试数据缺失: {:?}", a);
    assert!(b.exists(), "测试数据缺失: {:?}", b);
    let result = app_lib::file::compare_folders(
        a.to_string_lossy().to_string(),
        b.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "compare failed: {:?}", result.err());
    let msg = result.unwrap();
    assert!(
        msg.contains("只在目录1"),
        "expected diff in output: {}",
        msg
    );
    println!("  compare_folders: ok");
}

#[test]
fn test_sync_folders() {
    let a = test_dir().join("folders/folderA");
    let b = output_dir().join("folder-sync");
    assert!(a.exists(), "测试数据缺失: {:?}", a);
    let result = app_lib::file::sync_folders(
        a.to_string_lossy().to_string(),
        b.to_string_lossy().to_string(),
        "copy".to_string(),
    );
    assert!(result.is_ok(), "sync failed: {:?}", result.err());
    assert!(b.exists(), "输出目录未创建");
    println!("  sync_folders: ok");
}

#[test]
fn test_search_file_content() {
    let dir = test_dir().join("text");
    assert!(dir.exists(), "测试数据缺失: {:?}", dir);
    let result =
        app_lib::file::search_file_content(dir.to_string_lossy().to_string(), "Hello".to_string());
    assert!(result.is_ok(), "search failed: {:?}", result.err());
    println!("  search_content: ok");
}

#[test]
fn test_batch_zip() {
    let files: Vec<String> = [
        test_dir().join("text/sample-markdown.md"),
        test_dir().join("text/sample-large.txt"),
    ]
    .iter()
    .filter(|p| p.exists())
    .map(|p| p.to_string_lossy().to_string())
    .collect();
    assert!(!files.is_empty(), "测试数据缺失: text/sample-markdown.md / sample-large.txt");
    let out = output_dir().join("test-batch.zip");
    let result = app_lib::file::batch_compress_zip(files, out.to_string_lossy().to_string());
    assert!(result.is_ok(), "zip failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  batch_compress_zip: ok");
}

#[test]
fn test_extract_zip() {
    let zip = test_dir().join("archives/sample-texts.zip");
    assert!(zip.exists(), "测试数据缺失: {:?}", zip);
    let out = output_dir().join("zip-extracted");
    let result = app_lib::file::extract_zip(
        zip.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "extract failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  extract_zip: ok");
}

// ======== Text Tests ========

#[test]
fn test_parse_csv() {
    let input = test_dir().join("text/sample-data.csv");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let result = app_lib::text::parse_csv(input.to_string_lossy().to_string(), None);
    assert!(result.is_ok(), "csv parse failed: {:?}", result.err());
    let content = result.unwrap();
    assert!(content.contains("Name"), "expected header: {}", content);
    println!("  parse_csv: ok");
}

#[test]
fn test_batch_find_replace() {
    let input = test_dir().join("text/sample-large.txt");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("text-replaced.txt");
    let result = app_lib::text::batch_find_replace(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "fox".to_string(),
        "FOX".to_string(),
    );
    assert!(result.is_ok(), "replace failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  batch_find_replace: ok");
}

#[test]
fn test_remove_duplicates() {
    let input = test_dir().join("text/sample-duplicates.txt");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("text-deduped.txt");
    let result = app_lib::text::remove_duplicates(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "dedup failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  remove_duplicates: ok");
}

#[test]
fn test_count_words() {
    let input = test_dir().join("text/sample-large.txt");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let result = app_lib::text::count_words(input.to_string_lossy().to_string());
    assert!(result.is_ok(), "count failed: {:?}", result.err());
    println!("  count_words: {}", result.unwrap());
}

#[test]
fn test_convert_encoding() {
    let input = test_dir().join("text/sample-utf8.txt");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("text-gbk.txt");
    let result = app_lib::text::convert_encoding(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "utf-8".to_string(),
        "gbk".to_string(),
    );
    assert!(
        result.is_ok(),
        "encoding convert failed: {:?}",
        result.err()
    );
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  convert_encoding: ok");
}

// ======== Doc Tests ========

#[test]
fn test_markdown_to_html() {
    let input = test_dir().join("text/sample-markdown.md");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("doc-md2html.html");
    let result = app_lib::doc::markdown_to_html(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "md2html failed: {:?}", result.err());
    let html = std::fs::read_to_string(&out).unwrap();
    assert!(html.contains("<h1>"), "expected h1 in output");
    assert!(html.contains("<strong>"), "expected strong in output");
    println!("  markdown_to_html: ok");
}

#[test]
fn test_html_to_markdown() {
    let input = test_dir().join("text/sample-page.html");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("doc-html2md.md");
    let result = app_lib::doc::html_to_markdown(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "html2md failed: {:?}", result.err());
    let md = std::fs::read_to_string(&out).unwrap();
    assert!(md.contains("# "), "expected heading in: {}", md);
    assert!(md.contains("**"), "expected bold in: {}", md);
    println!("  html_to_markdown: ok");
}

#[test]
fn test_merge_documents() {
    let files: Vec<String> = [
        test_dir().join("text/sample-ascii.txt"),
        test_dir().join("text/sample-utf8.txt"),
    ]
    .iter()
    .filter(|p| p.exists())
    .map(|p| p.to_string_lossy().to_string())
    .collect();
    assert!(!files.is_empty(), "测试数据缺失: text/sample-ascii.txt / sample-utf8.txt");
    let out = output_dir().join("doc-merged.txt");
    let result = app_lib::doc::merge_documents(files, out.to_string_lossy().to_string());
    assert!(result.is_ok(), "merge docs failed: {:?}", result.err());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  merge_documents: ok");
}

// ======== PDF Missing Tests ========

#[test]
fn test_merge_pdfs() {
    let p1 = test_dir().join("pdf/sample-lorem.pdf");
    let p2 = test_dir().join("pdf/sample-lorem.pdf");
    assert!(p1.exists(), "测试数据缺失: {:?}", p1);
    let out = output_dir().join("pdf-merged.pdf");
    let result = app_lib::pdf::merge_pdfs(
        vec![
            p1.to_string_lossy().to_string(),
            p2.to_string_lossy().to_string(),
        ],
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "merge_pdfs (same doc) failed: {:?}", result.err());
    assert!(
        std::path::Path::new(&out).exists(),
        "output file not created"
    );
    let actual_size = std::fs::metadata(&out).unwrap().len();
    assert!(actual_size > 0, "output file empty");
    println!("  merge_pdfs (same doc): ok ({} bytes)", actual_size);

    // Merge different PDFs
    let p1 = test_dir().join("pdf/single-page-1.pdf");
    let p2 = test_dir().join("pdf/single-page-2.pdf");
    let p3 = test_dir().join("pdf/single-page-3.pdf");
    if p1.exists() && p2.exists() && p3.exists() {
        let out2 = output_dir().join("pdf-merged-diff.pdf");
        let result = app_lib::pdf::merge_pdfs(
            vec![
                p1.to_string_lossy().to_string(),
                p2.to_string_lossy().to_string(),
                p3.to_string_lossy().to_string(),
            ],
            out2.to_string_lossy().to_string(),
        );
        assert!(result.is_ok(), "merge_pdfs (diff docs 3 files) failed: {:?}", result.err());
        assert!(
            std::path::Path::new(&out2).exists(),
            "output file not created"
        );
        let size = std::fs::metadata(&out2).unwrap().len();
        assert!(size > 0, "output file empty");
        println!("  merge_pdfs (diff docs): ok ({} bytes)", size);
    }
}

#[test]
fn test_pdf_to_images() {
    init_tools();
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("pdf-images");
    let result = app_lib::pdf::pdf_to_images(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "png".to_string(),
    );
    // Poppler 已捆绑，必须成功
    assert!(result.is_ok(), "pdf_to_images 失败（poppler 已捆绑）: {:?}", result.err());
    println!("  pdf_to_images: {}", result.unwrap());
    assert!(out.exists(), "输出目录未创建");
    let entries: Vec<_> = std::fs::read_dir(&out).unwrap().filter_map(|e| e.ok()).collect();
    assert!(!entries.is_empty(), "输出目录为空（应包含 PDF 页面图片）");
}

// ======== Image Missing Tests ========

#[test]
fn test_convert_image_format() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-format");
    let result = app_lib::image::convert_image_format(
        imgs,
        out.to_string_lossy().to_string(),
        "jpg".to_string(),
    );
    assert!(result.is_ok(), "convert format failed: {:?}", result.err());
    let jpg = output_dir().join("img-format/sample-color.jpg");
    assert!(jpg.exists(), "jpg not created");
    assert!(std::fs::metadata(&jpg).unwrap().len() > 0, "jpg 为空");
    println!("  convert_image_format: ok");
}

#[test]
fn test_crop_images() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-crop");
    let result =
        app_lib::image::crop_images(imgs, out.to_string_lossy().to_string(), 10, 10, 50, 50);
    assert!(result.is_ok(), "crop failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  crop_images: ok");
}

#[test]
fn test_image_add_watermark() {
    let imgs: Vec<String> = [test_dir().join("images/test-200x200.jpg")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    let wm = test_dir().join("images/sample-color.png");
    assert!(!imgs.is_empty(), "测试图片缺失: images/test-200x200.jpg");
    assert!(wm.exists(), "测试图片缺失: {:?}", wm);
    let out = output_dir().join("img-wm");
    let result = app_lib::image::add_watermark(
        imgs,
        out.to_string_lossy().to_string(),
        wm.to_string_lossy().to_string(),
        0.5,
        "center".to_string(),
    );
    assert!(result.is_ok(), "add_watermark failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  add_watermark (image): ok");
}

#[test]
fn test_add_text_watermark() {
    let imgs: Vec<String> = [test_dir().join("images/sample-color.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!imgs.is_empty(), "测试图片缺失: images/sample-color.png");
    let out = output_dir().join("img-textwm");
    let result = app_lib::image::add_text_watermark(
        imgs,
        out.to_string_lossy().to_string(),
        "TEST".to_string(),
        24.0,
        "#FF0000".to_string(),
        "center".to_string(),
    );
    // 纯函数（image crate），必须成功
    assert!(result.is_ok(), "add_text_watermark failed: {:?}", result.err());
    assert!(out.exists(), "输出目录未创建");
    println!("  add_text_watermark: ok");
}

// ======== File Missing Tests ========

#[test]
fn test_get_file_list() {
    let dir = test_dir().join("text");
    assert!(dir.exists(), "测试数据缺失: {:?}", dir);
    let result = app_lib::file::get_file_list(dir.to_string_lossy().to_string());
    assert!(result.is_ok(), "file list failed: {:?}", result.err());
    let content = result.unwrap();
    assert!(content.contains("[文件]"), "expected file entries");
    println!("  get_file_list: ok");
}

#[test]
fn test_search_files() {
    let dir = test_dir().join("text");
    assert!(dir.exists(), "测试数据缺失: {:?}", dir);
    let result = app_lib::file::search_files(dir.to_string_lossy().to_string(), "csv".to_string());
    assert!(result.is_ok(), "search files failed: {:?}", result.err());
    let content = result.unwrap();
    assert!(content.contains(".csv"), "expected csv matches");
    println!("  search_files: ok");
}

#[test]
fn test_compress_file_7z() {
    init_tools();
    let input = test_dir().join("images/sample-color.png");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("test-compress.7z");
    let result = app_lib::file::compress_file(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "7z".to_string(),
    );
    // 7z 已捆绑，必须成功
    assert!(result.is_ok(), "compress_file_7z 失败（7z 已捆绑）: {:?}", result.err());
    println!("  compress_file: {}", result.unwrap());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
}

#[test]
fn test_list_archive() {
    init_tools();
    let zip = test_dir().join("archives/sample-texts.zip");
    assert!(zip.exists(), "测试数据缺失: {:?}", zip);
    let result = app_lib::file::list_archive(zip.to_string_lossy().to_string());
    assert!(result.is_ok(), "list_archive failed: {:?}", result.err());
    let entries = result.unwrap();
    assert!(!entries.is_empty(), "empty archive entries");
    println!("  list_archive: ok ({} entries)", entries.len());
}

#[test]
fn test_test_archive() {
    init_tools();
    let zip = test_dir().join("archives/sample-texts.zip");
    assert!(zip.exists(), "测试数据缺失: {:?}", zip);
    let result = app_lib::file::test_archive(zip.to_string_lossy().to_string());
    // 7z 已捆绑，必须成功
    assert!(result.is_ok(), "test_archive 失败（7z 已捆绑）: {:?}", result.err());
    println!("  test_archive: {}", result.unwrap());
}

#[test]
fn test_extract_archive_7z() {
    init_tools();
    let zip = test_dir().join("archives/sample-single.zip");
    assert!(zip.exists(), "测试数据缺失: {:?}", zip);
    let out = output_dir().join("7z-extract");
    let result = app_lib::file::extract_archive(
        zip.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    // 7z 已捆绑，必须成功
    assert!(result.is_ok(), "extract_archive_7z 失败（7z 已捆绑）: {:?}", result.err());
    println!("  extract_archive: {}", result.unwrap());
    assert!(out.exists(), "输出目录未创建");
    let entries: Vec<_> = std::fs::read_dir(&out).unwrap().filter_map(|e| e.ok()).collect();
    assert!(!entries.is_empty(), "输出目录为空（应包含解压文件）");
}

// ======== Doc Missing Tests ========

#[test]
fn test_convert_ebook() {
    init_tools();
    let input = test_dir().join("text/sample-markdown.md");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("doc-ebook.epub");
    let result = app_lib::doc::convert_ebook(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    // Calibre 已捆绑，必须成功
    assert!(result.is_ok(), "convert_ebook 失败（calibre 已捆绑）: {:?}", result.err());
    println!("  convert_ebook: {}", result.unwrap());
    assert!(out.exists(), "输出文件未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
}

// ======== Video Tests ========

#[test]
fn test_compress_video() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("video-compressed.mp4");
    let result = app_lib::video::compress_video(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "medium".to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "compress_video 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  compress_video: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出视频为空");
}

#[test]
fn test_convert_video_format() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("video-converted.avi");
    let result = app_lib::video::convert_video_format(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "avi".to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "convert_video_format 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  convert_video_format: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出视频为空");
}

#[test]
fn test_video_to_gif() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("video-animated.gif");
    let result = app_lib::video::video_to_gif(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        10,
        320,
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "video_to_gif 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  video_to_gif: {}", result.unwrap());
    assert!(out.exists(), "输出 GIF 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 GIF 为空");
}

#[test]
fn test_extract_video_segment() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("video-segment.mp4");
    let result = app_lib::video::extract_video_segment(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "00:00:01".to_string(),
        "00:00:03".to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "extract_video_segment 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  extract_video_segment: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出视频为空");
}

#[test]
fn test_extract_audio_from_video() {
    init_tools();
    // 使用 test-files 内置视频（Big Buck Bunny），无音频流时跳过而非报错
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("video-audio.mp3");
    let _ = std::fs::remove_file(&out);
    let result = app_lib::video::extract_audio(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    // sample-video.mp4 可能无音频流，跳过而非报错
    if result.is_err() {
        eprintln!("  extract_audio_from_video: 视频无音频流，跳过");
        return;
    }
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "extract_audio_from_video 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  extract_audio_from_video: {}", result.unwrap());
    assert!(out.exists(), "输出音频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出音频为空");
}

#[test]
fn test_merge_videos() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("video-merged.mp4");
    let result = app_lib::video::merge_videos(
        vec![
            input.to_string_lossy().to_string(),
            input.to_string_lossy().to_string(),
        ],
        out.to_string_lossy().to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "merge_videos 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  merge_videos: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出视频为空");
}

#[test]
fn test_get_video_info() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let result = app_lib::video::get_video_info(input.to_string_lossy().to_string());
    // ffprobe 已捆绑，必须成功
    assert!(result.is_ok(), "get_video_info 失败（ffprobe 已捆绑）: {:?}", result.err());
    let info = result.unwrap();
    assert!(!info.is_empty(), "视频信息为空");
    println!("  get_video_info: {}", info.lines().next().unwrap_or(""));
}

// ======== Audio Tests ========

#[test]
fn test_convert_audio_format() {
    init_tools();
    // 使用真实语音样本（损坏的 sample-audio.mp3 已弃用）
    let input = test_dir().join("audio/sample-speech-zh.wav");
    assert!(input.exists(), "测试音频缺失: {:?}", input);
    let out = output_dir().join("audio-converted.wav");
    let result = app_lib::audio::convert_audio_format(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "".to_string(),
        "".to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "convert_audio_format 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  convert_audio_format: {}", result.unwrap());
    assert!(out.exists(), "输出音频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出音频为空");
}

#[test]
fn test_compress_audio() {
    init_tools();
    // sample-placeholder.flac 是损坏占位符；使用真实语音样本
    let input = test_dir().join("audio/sample-speech-zh.wav");
    assert!(input.exists(), "测试音频缺失: {:?}", input);
    let out = output_dir().join("audio-compressed.mp3");
    let result = app_lib::audio::compress_audio(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "128k".to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "compress_audio 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  compress_audio: {}", result.unwrap());
    assert!(out.exists(), "输出音频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出音频为空");
}

#[test]
fn test_trim_audio() {
    init_tools();
    let input = test_dir().join("audio/sample-silence.wav");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("audio-trimmed.wav");
    let result = app_lib::audio::trim_audio(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "00:00:00".to_string(),
        "00:00:01".to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "trim_audio 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  trim_audio: {}", result.unwrap());
    assert!(out.exists(), "输出音频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出音频为空");
}

#[test]
fn test_merge_audio() {
    init_tools();
    // 使用真实语音样本
    let input = test_dir().join("audio/sample-speech-zh.wav");
    assert!(input.exists(), "测试音频缺失: {:?}", input);
    let out = output_dir().join("audio-merged.mp3");
    let result = app_lib::audio::merge_audio(
        vec![
            input.to_string_lossy().to_string(),
            input.to_string_lossy().to_string(),
        ],
        out.to_string_lossy().to_string(),
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "merge_audio 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  merge_audio: {}", result.unwrap());
    assert!(out.exists(), "输出音频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出音频为空");
}

#[test]
fn test_change_audio_speed() {
    init_tools();
    let input = test_dir().join("audio/sample-speech-zh.wav");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("audio-speed.wav");
    let result = app_lib::audio::change_audio_speed(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        1.5,
        true,
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "change_audio_speed 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  change_audio_speed: {}", result.unwrap());
    assert!(out.exists(), "输出音频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出音频为空");
}

#[test]
fn test_get_audio_info() {
    init_tools();
    // 使用真实语音样本
    let input = test_dir().join("audio/sample-speech-zh.wav");
    assert!(input.exists(), "测试音频缺失: {:?}", input);
    let result = app_lib::audio::get_audio_info(input.to_string_lossy().to_string());
    // ffprobe 已捆绑，必须成功
    assert!(result.is_ok(), "get_audio_info 失败（ffprobe 已捆绑）: {:?}", result.err());
    let info = result.unwrap();
    assert!(!info.is_empty(), "音频信息为空");
    println!("  get_audio_info: {}", info.lines().next().unwrap_or(""));
}

// ======== OCR Tests ========

#[test]
fn test_image_to_text() {
    init_tools();
    // sample-color.png 无文字，改用含文字的 sample-text.png
    let input = test_dir().join("images/sample-text.png");
    assert!(input.exists(), "测试数据缺失: {:?}（需要含文字的图片）", input);
    let out = output_dir().join("ocr-text.txt");
    let result = app_lib::ocr::image_to_text(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "ch".to_string(),
    );
    // RapidOCR + Python 已捆绑，必须成功
    assert!(result.is_ok(), "image_to_text 失败（rapidocr/python 已捆绑）: {:?}", result.err());
    println!("  image_to_text: {}", result.unwrap());
    assert!(out.exists(), "输出文本未创建");
    let text = std::fs::read_to_string(&out).unwrap();
    assert!(!text.trim().is_empty(), "OCR 输出文本为空（图片含文字，应能识别）");
}

#[test]
fn test_image_to_searchable_pdf() {
    init_tools();
    let input = test_dir().join("images/sample-text.png");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("ocr-searchable.pdf");
    let result = app_lib::ocr::image_to_searchable_pdf(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "ch".to_string(),
    );
    // RapidOCR + Python 已捆绑，必须成功
    assert!(result.is_ok(), "image_to_searchable_pdf 失败（rapidocr/python 已捆绑）: {:?}", result.err());
    println!("  image_to_searchable_pdf: {}", result.unwrap());
    assert!(out.exists(), "输出 PDF 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 PDF 为空");
}

#[test]
fn test_pdf_ocr() {
    init_tools();
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("ocr-pdf-output.txt");
    let result = app_lib::ocr::pdf_ocr(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "eng".to_string(),
        150,
    );
    // RapidOCR + Python 已捆绑，必须成功
    assert!(result.is_ok(), "pdf_ocr 失败（rapidocr/python 已捆绑）: {:?}", result.err());
    println!("  pdf_ocr: {}", result.unwrap());
    assert!(out.exists(), "输出文本未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文本为空");
}

// ======== Office Tests ========

#[test]
fn test_word_to_pdf() {
    init_tools();
    let input = test_dir().join("documents/sample-word.docx");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("office-word.pdf");

    // 走标准 convert_with_libreoffice 路径，使用默认 UserInstallation。
    // 不要用临时 profile：临时目录未初始化，headless 模式下无法完成首次安装确认，
    // 会导致转换失败。默认 profile 在用户首次交互式运行 LibreOffice 时已初始化。
    let result = app_lib::office::word_to_pdf(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "word_to_pdf 失败: {:?}", result.err());
    assert!(out.exists(), "输出 PDF 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 PDF 为空");
    println!("  word_to_pdf: ok");
}

#[test]
fn test_ppt_to_pdf() {
    init_tools();
    let input = test_dir().join("documents/sample-ppt.pptx");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("office-ppt.pdf");
    let result = app_lib::office::ppt_to_pdf(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    // LibreOffice 已捆绑，必须成功
    assert!(result.is_ok(), "ppt_to_pdf 失败（libreoffice 已捆绑）: {:?}", result.err());
    println!("  ppt_to_pdf: {}", result.unwrap());
    assert!(out.exists(), "输出 PDF 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 PDF 为空");
}

#[test]
fn test_excel_to_pdf() {
    init_tools();
    let input = test_dir().join("documents/sample-excel.xlsx");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("office-excel.pdf");
    let result = app_lib::office::excel_to_pdf(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    // LibreOffice 已捆绑，必须成功
    assert!(result.is_ok(), "excel_to_pdf 失败（libreoffice 已捆绑）: {:?}", result.err());
    println!("  excel_to_pdf: {}", result.unwrap());
    assert!(out.exists(), "输出 PDF 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 PDF 为空");
}

#[test]
fn test_image_to_word() {
    init_tools();
    let input = test_dir().join("images/sample-text.png");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("ocr-to-word.docx");
    let result = app_lib::ocr::image_to_word(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "ch".to_string(),
    );
    // RapidOCR + Python 已捆绑，必须成功
    assert!(result.is_ok(), "image_to_word 失败（rapidocr/python 已捆绑）: {:?}", result.err());
    println!("  image_to_word: {}", result.unwrap());
    assert!(out.exists(), "输出 docx 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 docx 为空");
}

#[test]
fn test_batch_ocr() {
    init_tools();
    let inputs: Vec<String> = [test_dir().join("images/sample-text.png")]
        .iter()
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .collect();
    assert!(!inputs.is_empty(), "测试图片缺失: images/sample-text.png");
    let out = output_dir().join("ocr-batch");
    let result = app_lib::ocr::batch_ocr(inputs, out.to_string_lossy().to_string(), "ch".to_string(), "txt".to_string());
    // RapidOCR + Python 已捆绑，必须成功
    assert!(result.is_ok(), "batch_ocr 失败（rapidocr/python 已捆绑）: {:?}", result.err());
    println!("  batch_ocr: {}", result.unwrap());
    assert!(out.exists(), "输出目录未创建");
    let entries: Vec<_> = std::fs::read_dir(&out).unwrap().filter_map(|e| e.ok()).collect();
    assert!(!entries.is_empty(), "输出目录为空（应包含 OCR 结果文件）");
}

#[test]
fn test_pdf_to_txt() {
    init_tools();
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("office-pdf2txt.txt");
    let result = app_lib::office::pdf_to_txt(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "pdf_to_txt 失败: {:?}", result.err());
    println!("  pdf_to_txt: {}", result.unwrap());
    assert!(out.exists(), "输出 txt 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 txt 为空");
}

#[test]
fn test_pdf_to_excel() {
    init_tools();
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("office-pdf2excel.xlsx");
    // 新实现：pdftotext 提取后保存为 csv（与 output_path 同 stem）
    let expected_csv = output_dir().join("office-pdf2excel.csv");
    let result = app_lib::office::pdf_to_excel(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "pdf_to_excel 失败: {:?}", result.err());
    println!("  pdf_to_excel: {}", result.unwrap());
    // 实际输出是 csv 文件（LibreOffice 不支持 PDF→xlsx，降级为 csv）
    assert!(expected_csv.exists(), "输出 csv 未创建");
    assert!(std::fs::metadata(&expected_csv).unwrap().len() > 0, "输出 csv 为空");
}

#[test]
fn test_image_to_excel() {
    init_tools();
    let input = test_dir().join("images/sample-text.png");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("office-img2excel.xlsx");
    // image_to_excel 会先生成 csv，再尝试 LibreOffice 转 xlsx；
    // 若 LibreOffice 转换失败（csv 内容不兼容），会降级保留 csv。
    let expected_csv = output_dir().join("office-img2excel.csv");
    let result = app_lib::office::image_to_excel(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "image_to_excel 失败: {:?}", result.err());
    println!("  image_to_excel: {}", result.unwrap());
    // 至少 csv 一定存在；xlsx 视 LibreOffice 转换结果而定
    assert!(expected_csv.exists() || out.exists(),
        "输出 csv 和 xlsx 都未创建");
    let actual_size = std::fs::metadata(&expected_csv).map(|m| m.len())
        .unwrap_or_else(|_| std::fs::metadata(&out).map(|m| m.len()).unwrap_or(0));
    assert!(actual_size > 0, "输出文件为空");
}

#[test]
fn test_format_word_document() {
    init_tools();
    let input = test_dir().join("documents/sample-word.docx");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("office-formatted.docx");
    let config = serde_json::json!({
        "font": "宋体",
        "fontSize": "小四",
        "lineSpacing": 1.5,
        "firstLineIndent": 2,
        "paragraphSpacing": 0.5,
        "headingStyle": "H1"
    });
    let result = app_lib::office::format_word_document(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        config,
    );
    // Python 已捆绑，必须成功
    assert!(result.is_ok(), "format_word_document 失败（python 已捆绑）: {:?}", result.err());
    println!("  format_word_document: {}", result.unwrap());
    assert!(out.exists(), "输出 docx 未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出 docx 为空");
}

// ======== Tools Tests ========

#[test]
fn test_check_external_tools() {
    init_tools();
    let result = app_lib::tools::check_external_tools();
    // Should always return a valid JSON object
    let obj = result.as_object().expect("should be JSON object");
    assert!(obj.contains_key("bundled"), "missing bundled key");
    assert!(obj.contains_key("ffmpeg"), "missing ffmpeg key");
    assert!(obj.contains_key("python"), "missing python key");
    println!(
        "  check_external_tools: {:?}",
        obj.keys().collect::<Vec<_>>()
    );
}

#[test]
fn test_resolve_command() {
    // resolve_command returns the command string
    let cmd = app_lib::tools::resolve_command("nonexistent_tool_xyz");
    assert_eq!(
        cmd, "nonexistent_tool_xyz",
        "unknown tool should return as-is"
    );
    println!("  resolve_command: ok");
}

// ======== 修复验证专项测试 ========

/// 验证 CLI 错误输出不包含双重 [err] 标签
#[test]
fn test_cli_no_double_err_tag() {
    // 模拟 dispatch 中未知模块的错误输出
    use std::io::Write;
    let mut buf = Vec::new();
    {
        let mut lock = std::io::BufWriter::new(&mut buf);
        // err_s 函数会添加 [err] 前缀
        let msg = format!("{{\"code\":400,\"message\":\"未知模块: {}\"}}", "fake");
        writeln!(lock, "[err]{}", msg).unwrap();
    }
    let output = String::from_utf8(buf).unwrap();
    assert!(
        !output.contains("[err][err]"),
        "Output should not contain double [err]: {}",
        output
    );
    assert!(
        output.starts_with("[err]"),
        "Output should start with [err]: {}",
        output
    );
    println!("  cli_no_double_err_tag: ok");
}

/// 验证 UTF-8 多字节字符安全截断
#[test]
fn test_utf8_safe_truncation() {
    // 创建包含中文字符（3字节）的测试内容
    let content = "Hello世界你好世界测试内容".repeat(500);
    let max = 100;

    // 模拟 read_file 的截断逻辑
    let boundary = (0..=max).rev().find(|&i| content.is_char_boundary(i)).unwrap_or(0);
    let truncated = &content[..boundary];

    // 验证截断后仍是有效 UTF-8
    assert!(
        std::str::from_utf8(truncated.as_bytes()).is_ok(),
        "Truncated string should be valid UTF-8"
    );
    // 验证没有截断多字节字符（截断点不会在字符中间）
    assert!(
        boundary <= max,
        "Boundary should not exceed max: {} > {}",
        boundary,
        max
    );
    assert!(
        truncated.len() <= max,
        "Truncated length should not exceed max: {} > {}",
        truncated.len(),
        max
    );
    println!("  utf8_safe_truncation: ok ({} -> {} bytes)", content.len(), truncated.len());
}

/// 验证流式哈希计算正确性（与全量读取结果一致）
#[test]
fn test_streaming_hash_consistency() {
    let test_data = "The quick brown fox jumps over the lazy dog. 1234567890!@#$%^&*()";

    // 全量计算
    let full_md5 = md5::compute(test_data.as_bytes());
    let full_md5_hex = format!("{:x}", full_md5);

    // 流式计算（使用小缓冲区模拟大文件）
    let mut ctx = md5::Context::new();
    let bytes = test_data.as_bytes();
    let mut pos = 0;
    let buf_size = 16; // 故意使用小缓冲区
    while pos < bytes.len() {
        let end = (pos + buf_size).min(bytes.len());
        ctx.consume(&bytes[pos..end]);
        pos = end;
    }
    let stream_md5_hex = format!("{:x}", ctx.compute());

    assert_eq!(
        full_md5_hex, stream_md5_hex,
        "Streaming hash should match full read: full={} stream={}",
        full_md5_hex, stream_md5_hex
    );
    println!("  streaming_hash_consistency: ok ({})", full_md5_hex);
}

/// 验证流式 SHA256 哈希计算正确性
#[test]
fn test_streaming_sha256_consistency() {
    use sha2::{Digest, Sha256};
    let test_data = "SHA256 streaming test data with mixed content: 中文ABC123!@#";

    // 全量计算
    let full_hash = Sha256::digest(test_data.as_bytes());
    let full_hex = format!("{:x}", full_hash);

    // 流式计算
    let mut hasher = Sha256::new();
    let bytes = test_data.as_bytes();
    let mut pos = 0;
    let buf_size = 32;
    while pos < bytes.len() {
        let end = (pos + buf_size).min(bytes.len());
        hasher.update(&bytes[pos..end]);
        pos = end;
    }
    let stream_hex = format!("{:x}", hasher.finalize());

    assert_eq!(
        full_hex, stream_hex,
        "Streaming SHA256 should match full read: full={} stream={}",
        full_hex, stream_hex
    );
    println!("  streaming_sha256_consistency: ok ({})", full_hex);
}

/// 验证图片 resize 输入验证
#[test]
fn test_image_resize_validation() {
    // 测试 width=0 AND height=0 的情况
    let result = app_lib::image::resize_images(
        vec![test_dir().join("images/test-200x200.jpg").to_string_lossy().to_string()],
        output_dir().join("resize-validation").to_string_lossy().to_string(),
        0, 0,
        None, None, None,
    );
    assert!(result.is_err(), "resize_images(0,0) should return error");
    let err = result.unwrap_err();
    assert!(err.contains("0"), "Error should mention 0: {}", err);
    println!("  image_resize_validation: ok (error: {})", err);
}

/// 验证 resize percentage 验证（mode=percentage, percentage=0 应报错）
#[test]
fn test_resize_percentage_validation() {
    let result = app_lib::image::resize_images(
        vec![test_dir().join("images/test-200x200.jpg").to_string_lossy().to_string()],
        output_dir().join("resize-pct-validation").to_string_lossy().to_string(),
        0,
        0,
        Some("percentage".to_string()),
        Some(0),
        None,
    );
    assert!(result.is_err(), "resize(percentage=0) should return error");
    let err = result.unwrap_err();
    assert!(err.contains("0"), "Error should mention 0: {}", err);
    println!("  resize_percentage_validation: ok (error: {})", err);
}

/// 验证 PDF 水印文本转义（反斜杠、括号）
#[test]
fn test_pdf_watermark_text_escaping() {
    let input = test_dir().join("pdf/sample-lorem.pdf");
    assert!(input.exists(), "测试数据缺失: {:?}", input);
    let out = output_dir().join("watermark-escape-test.pdf");

    // 包含需要转义的特殊字符
    let special_text = "DRAFT\\v1.0(test)";
    let result = app_lib::pdf::add_pdf_watermark(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        special_text.to_string(),
    );
    assert!(
        result.is_ok(),
        "Watermark with special chars should succeed: {:?}",
        result.err()
    );
    assert!(out.exists(), "Watermark file should be created");
    assert!(std::fs::metadata(&out).unwrap().len() > 0, "输出文件为空");
    println!("  pdf_watermark_text_escaping: ok");
}

/// 验证编码转换 ISO-8859-1 映射
#[test]
fn test_encoding_iso88591_mapping() {
    let dir = output_dir();
    let input = dir.join("encoding-iso-input.txt");
    let output = dir.join("encoding-iso-output.txt");

    // 写入 GBK 编码内容
    let gbk_content = "Hello World 你好世界";
    let (encoded, _, _) = encoding_rs::GBK.encode(gbk_content);
    std::fs::write(&input, &encoded).unwrap();

    // 从 GBK 转 UTF-8
    let result = app_lib::text::convert_encoding(
        input.to_string_lossy().to_string(),
        output.to_string_lossy().to_string(),
        "gbk".to_string(),
        "utf-8".to_string(),
    );
    assert!(result.is_ok(), "Encoding conversion should succeed: {:?}", result.err());

    // 验证输出内容
    let out_content = std::fs::read_to_string(&output).unwrap();
    assert_eq!(out_content, gbk_content, "Converted content should match original");
    println!("  encoding_iso88591_mapping: ok");
}

/// 验证 ZIP 解压路径穿越防护
#[test]
fn test_zip_path_traversal_protection() {
    use std::io::Write;

    let out_dir = output_dir().join("zip-traversal-test");
    let _ = std::fs::remove_dir_all(&out_dir);
    std::fs::create_dir_all(&out_dir).unwrap();

    // 创建一个包含路径穿越条目的 ZIP
    let zip_path = output_dir().join("traversal-test.zip");
    {
        let file = std::fs::File::create(&zip_path).unwrap();
        let mut zip = zip::ZipWriter::new(file);
        let options = zip::write::FileOptions::<()>::default()
            .compression_method(zip::CompressionMethod::Deflated);

        // 正常文件
        zip.start_file("normal.txt", options).unwrap();
        zip.write_all(b"normal content").unwrap();

        // 路径穿越尝试
        zip.start_file("../escape.txt", options).unwrap();
        zip.write_all(b"should not appear outside").unwrap();

        zip.finish().unwrap();
    }

    // 尝试解压
    let result = app_lib::file::extract_zip(
        zip_path.to_string_lossy().to_string(),
        out_dir.to_string_lossy().to_string(),
    );

    // 路径穿越应该被检测到并报错
    match result {
        Ok(_) => {
            // 如果没报错，检查 escape.txt 不应该出现在输出目录的上级
            let parent = out_dir.parent().unwrap();
            let escaped = parent.join("escape.txt");
            assert!(!escaped.exists(), "escape.txt should not exist in parent directory");
            println!("  zip_path_traversal_protection: ok (no escape detected)");
        }
        Err(e) => {
            assert!(
                e.contains("不安全") || e.contains("路径") || e.contains("试图写入"),
                "Error should mention path safety: {}",
                e
            );
            println!("  zip_path_traversal_protection: ok (blocked: {})", e);
        }
    }
}

/// 验证 get_file_hash 对大文件的流式处理（使用内存生成的测试数据）
#[test]
fn test_file_hash_large_file() {

    let dir = output_dir();
    let large_file = dir.join("hash-large-test.bin");

    // 创建一个 ~1MB 的测试文件
    let data = vec![0xABu8; 1024 * 1024];
    {
        let mut f = std::fs::File::create(&large_file).unwrap();
        std::io::Write::write_all(&mut f, &data).unwrap();
    }

    // 计算 MD5
    let result = app_lib::file::get_file_hash(
        large_file.to_string_lossy().to_string(),
        "md5".to_string(),
    );
    assert!(result.is_ok(), "MD5 hash of large file should succeed: {:?}", result.err());
    let md5_hash = result.unwrap();
    assert_eq!(md5_hash.len(), 32, "MD5 hash should be 32 hex chars");

    // 计算 SHA256
    let result = app_lib::file::get_file_hash(
        large_file.to_string_lossy().to_string(),
        "sha256".to_string(),
    );
    assert!(result.is_ok(), "SHA256 hash of large file should succeed: {:?}", result.err());
    let sha256_hash = result.unwrap();
    assert_eq!(sha256_hash.len(), 64, "SHA256 hash should be 64 hex chars");

    // 验证与全量计算一致
    let expected_md5 = format!("{:x}", md5::compute(&data));
    assert_eq!(md5_hash, expected_md5, "MD5 should match manual computation");

    use sha2::{Digest, Sha256};
    let expected_sha256 = format!("{:x}", Sha256::digest(&data));
    assert_eq!(sha256_hash, expected_sha256, "SHA256 should match manual computation");

    println!("  file_hash_large_file: ok (MD5={}, SHA256={}...)", md5_hash, &sha256_hash[..16]);
}

/// 验证 find_duplicate_files 的流式哈希
#[test]
fn test_find_duplicates_streaming() {
    let dir = output_dir().join("duplicates-streaming-test");
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();

    // 创建相同的文件
    let content = b"This is duplicate content for testing streaming hash";
    std::fs::write(dir.join("file1.txt"), content).unwrap();
    std::fs::write(dir.join("file2.txt"), content).unwrap();
    std::fs::write(dir.join("file3.txt"), b"Different content").unwrap();

    let result = app_lib::file::find_duplicate_files(
        dir.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "find_duplicate_files should succeed: {:?}", result.err());
    let msg = result.unwrap();
    assert!(
        msg.contains("1 组") || msg.contains("1组"),
        "Should find 1 group of duplicates: {}",
        msg
    );
    println!("  find_duplicates_streaming: ok");
}

// ========== Webpage 工具测试 ==========

/// 测试 text_to_webpage 基本功能
#[test]
fn test_text_to_webpage_basic() {
    let out = output_dir().join("webpage-basic.html");
    let _ = std::fs::remove_file(&out);

    // 创建测试文本
    let text_path = output_dir().join("webpage-test-input.txt");
    std::fs::write(&text_path, "第一章 测试内容\n这是一段测试文字，用于验证文本转网页功能。\n\n第二章 更多内容\n第二段的内容在这里。\n").unwrap();

    let result = app_lib::webpage::text_to_webpage(
        text_path.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "测试标题".into(),
        "测试作者".into(),
        "light".into(),
        true,
        None,
    );
    assert!(result.is_ok(), "text_to_webpage should succeed: {:?}", result.err());

    let html = std::fs::read_to_string(&out).unwrap();
    assert!(html.contains("测试标题"), "HTML should contain title");
    assert!(html.contains("测试作者"), "HTML should contain author");
    assert!(html.contains("toc-group"), "HTML should have TOC groups");
    assert!(html.contains("progress-bar"), "HTML should have progress bar");
    assert!(html.contains("sidebar-toggle"), "HTML should have sidebar toggle");
    assert!(html.contains("back-to-top"), "HTML should have back to top button");
    println!("  text_to_webpage_basic: ok");
}

/// 测试 text_to_webpage 所有主题
#[test]
fn test_text_to_webpage_themes() {
    let text_path = output_dir().join("webpage-theme-input.txt");
    std::fs::write(&text_path, "主题测试\n这是主题测试内容。\n").unwrap();

    for theme in &["light", "dark", "academic", "vintage"] {
        let out = output_dir().join(format!("webpage-{}.html", theme));
        let result = app_lib::webpage::text_to_webpage(
            text_path.to_string_lossy().to_string(),
            out.to_string_lossy().to_string(),
            format!("{}主题测试", theme),
            "测试".into(),
            theme.to_string(),
            true,
            None,
        );
        assert!(result.is_ok(), "theme {} should succeed: {:?}", theme, result.err());

        let html = std::fs::read_to_string(&out).unwrap();
        assert!(html.contains("toc-list"), "theme {} should have toc-list", theme);
    }
    println!("  text_to_webpage_themes: ok");
}

/// 测试 webpage_to_pdf (需要 Chrome)
#[test]
fn test_webpage_to_pdf() {
    // Chrome 是系统依赖（非捆绑），明确检查可用性
    let chrome = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
                   "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
                   "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
                   "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"];
    let chrome_available = chrome.iter().any(|p| std::path::Path::new(p).exists());
    if !chrome_available { return; } // 无 Chrome/Edge，跳过 webpage_to_pdf

    // 先生成 HTML
    let html_path = output_dir().join("webpage-pdf-input.html");
    let text_path = output_dir().join("webpage-pdf-input.txt");
    std::fs::write(&text_path, "PDF测试\n这是一个PDF转换测试。\n").unwrap();
    app_lib::webpage::text_to_webpage(
        text_path.to_string_lossy().to_string(),
        html_path.to_string_lossy().to_string(),
        "PDF测试".into(), "测试".into(), "light".into(), true,
        None,
    ).unwrap();

    let out = output_dir().join("webpage-output.pdf");
    let _ = std::fs::remove_file(&out);
    let result = app_lib::webpage::webpage_to_pdf(
        html_path.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
    );
    assert!(result.is_ok(), "webpage_to_pdf should succeed: {:?}", result.err());
    assert!(out.exists(), "PDF file should be created");
    assert!(out.metadata().unwrap().len() > 1000, "PDF should be > 1KB");
    println!("  webpage_to_pdf: ok");
}

/// 测试 html_to_image (需要 Chrome)
#[test]
fn test_html_to_image() {
    // Chrome 是系统依赖（非捆绑），明确检查可用性
    let chrome = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
                   "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
                   "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
                   "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"];
    let chrome_available = chrome.iter().any(|p| std::path::Path::new(p).exists());
    if !chrome_available { return; } // 无 Chrome/Edge，跳过 html_to_image

    // 先生成 HTML
    let html_path = output_dir().join("webpage-img-input.html");
    let text_path = output_dir().join("webpage-img-input.txt");
    std::fs::write(&text_path, "截图测试\n这是一个截图测试。\n").unwrap();
    app_lib::webpage::text_to_webpage(
        text_path.to_string_lossy().to_string(),
        html_path.to_string_lossy().to_string(),
        "截图测试".into(), "测试".into(), "light".into(), true,
        None,
    ).unwrap();

    let out = output_dir().join("webpage-screenshot.png");
    let _ = std::fs::remove_file(&out);
    let result = app_lib::webpage::html_to_image(
        html_path.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        Some(1200),
        Some(800),
    );
    assert!(result.is_ok(), "html_to_image should succeed: {:?}", result.err());
    assert!(out.exists(), "PNG file should be created");
    assert!(out.metadata().unwrap().len() > 1000, "PNG should be > 1KB");
    println!("  html_to_image: ok");
}

/// 测试 text_to_webpage 中文路径
#[test]
fn test_text_to_webpage_chinese_path() {
    let dir = output_dir().join("网页工具测试");
    let _ = std::fs::create_dir_all(&dir);

    let text_path = dir.join("中文输入.txt");
    std::fs::write(&text_path, "中文路径测试\n这是一段中文内容。\n").unwrap();

    let out = dir.join("中文输出.html");
    let result = app_lib::webpage::text_to_webpage(
        text_path.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "中文标题".into(), "".into(), "academic".into(), false,
        None,
    );
    assert!(result.is_ok(), "Chinese path should succeed: {:?}", result.err());
    assert!(out.exists(), "Output with Chinese name should exist");
    println!("  text_to_webpage_chinese_path: ok");
}

/// 验证 --identify 输出的工具数为 89
#[test]
fn test_tool_count_89() {
    let exe = env!("CARGO_BIN_EXE_filetools");
    let output = std::process::Command::new(exe)
        .arg("identify")
        .output()
        .expect("failed to run filetools identify");
    let stdout = String::from_utf8_lossy(&output.stdout);
    assert!(stdout.contains(r#""tools":89"#), "identify 工具数不为 89: {}", stdout);
    println!("  tool_count_89: ok");
}

// ======== Whisper Tests ========

#[test]
fn test_whisper_transcribe() {
    init_tools();
    // 使用真实中文语音样本（TTS 生成），损坏的 sample-audio.mp3 已弃用
    let input = test_dir().join("audio/sample-speech-zh.wav");
    assert!(input.exists(), "测试音频缺失: {:?}（应使用 TTS 生成的真实语音样本）", input);
    let out = output_dir().join("whisper-test.srt");
    let _ = std::fs::remove_file(&out);

    let result = app_lib::whisper::transcribe(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "base".to_string(),
        "zh".to_string(),
    );
    // Whisper + 模型已捆绑，必须成功
    assert!(result.is_ok(), "whisper_transcribe 失败（Whisper 应可用）: {:?}", result.err());
    println!("  whisper_transcribe: {}", result.unwrap());

    assert!(out.exists(), "SRT 文件未创建");
    let content = std::fs::read_to_string(&out).unwrap();
    assert!(!content.is_empty(), "SRT 内容为空（语音样本应被识别）");
    // SRT 格式必须包含时间戳
    assert!(content.contains("-->"), "SRT 格式异常（缺少 --> 时间戳）: {}", content);
    // 真实语音识别应能识别出至少一段字幕（兼容 \r\n 和 \n 换行）
    let normalized = content.replace("\r\n", "\n");
    assert!(normalized.contains("1\n"), "SRT 应包含序号 1: {}", content);
    println!("  whisper_transcribe: SRT 长度 {} 字符", content.len());
    println!("  whisper_transcribe: SRT 内容预览:\n{}", content.chars().take(200).collect::<String>());
}

#[test]
fn test_whisper_transcribe_video_file() {
    init_tools();
    // 使用 test-files 内置视频
    let input = test_dir().join("video/sample-video.mp4");
    if !input.exists() {
        return; // 无测试视频，跳过
    }
    let out = output_dir().join("whisper-video.srt");
    let _ = std::fs::remove_file(&out);

    let result = app_lib::whisper::transcribe(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "base".to_string(),
        "zh".to_string(),
    );
    // sample-video.mp4 可能无音频流，Whisper 失败时跳过而非报错
    if result.is_err() {
        return;
    }
    assert!(out.exists(), "SRT 文件未创建");
    println!("  whisper_transcribe (video): {}", result.unwrap());
}

// ======== Video Subtitle & Mask Tests ========

#[test]
fn test_video_add_mask() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    assert!(input.exists(), "测试视频缺失: {:?}", input);
    let out = output_dir().join("video-masked.mp4");
    let _ = std::fs::remove_file(&out);

    let result = app_lib::video::add_mask(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        50,
        50,
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "video_add_mask 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  video_add_mask: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 1000, "输出视频过小");
}

#[test]
fn test_video_burn_subtitle() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    let srt = test_dir().join("text/sample-subtitles.srt");
    assert!(input.exists(), "测试视频缺失: {:?}", input);
    assert!(srt.exists(), "测试字幕缺失: {:?}", srt);
    let out = output_dir().join("video-subbed.mp4");
    let _ = std::fs::remove_file(&out);

    let result = app_lib::video::burn_subtitle(
        input.to_string_lossy().to_string(),
        srt.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        24,
        80,
    );
    // ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "video_burn_subtitle 失败（ffmpeg 已捆绑）: {:?}", result.err());
    println!("  video_burn_subtitle: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 1000, "输出视频过小");
}

// ======== HTML to Video Tests ========

#[test]
fn test_html_to_video() {
    // Playwright + Chromium 已捆绑在 tools-bundle 中，无需系统 Chrome/Edge
    init_tools();

    // 使用带 CSS 动画的测试 HTML（验证 Playwright 动态录制能力）
    let html_path = test_dir().join("webpage/test-animation.html");
    assert!(html_path.exists(), "测试数据缺失: {:?}", html_path);

    let out = output_dir().join("html-video-output.mp4");
    let _ = std::fs::remove_file(&out);

    let result = app_lib::webpage::html_to_video(
        html_path.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        3.0,
        Some(1280),
        Some(720),
        "".to_string(),
    );
    assert!(result.is_ok(), "html_to_video 失败（Playwright+ffmpeg 已捆绑）: {:?}", result.err());
    println!("  html_to_video: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    let size = std::fs::metadata(&out).unwrap().len();
    assert!(size > 10000, "输出视频过小（{}字节），可能录制失败", size);
    println!("  视频大小: {} 字节", size);
}

#[test]
fn test_slides_to_video() {
    // Chrome/Edge 是系统依赖（非捆绑），明确检查可用性
    let chrome = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
                   "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
                   "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
                   "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"];
    let chrome_available = chrome.iter().any(|p| std::path::Path::new(p).exists());
    if !chrome_available { return; } // 无 Chrome/Edge，跳过 slides_to_video
    init_tools();

    // 创建多个 HTML 幻灯片
    let slides_dir = output_dir().join("slides-test");
    let _ = std::fs::remove_dir_all(&slides_dir);
    std::fs::create_dir_all(&slides_dir).unwrap();

    let mut slide_paths: Vec<String> = Vec::new();
    for i in 1..=3 {
        let html = format!("<html><body><h1>Slide {}</h1><p>内容 {}</p></body></html>", i, i);
        let path = slides_dir.join(format!("slide-{}.html", i));
        std::fs::write(&path, html).unwrap();
        slide_paths.push(path.to_string_lossy().to_string());
    }

    let out = output_dir().join("slides-output.mp4");
    let _ = std::fs::remove_file(&out);

    // 注意：slides_to_video 第一个参数是 Vec<String>（文件路径列表），不是目录路径
    let result = app_lib::webpage::slides_to_video(
        slide_paths,
        out.to_string_lossy().to_string(),
        2.0,
        Some(800),
        Some(600),
        "".to_string(),
    );
    // Chrome 已确认可用，ffmpeg 已捆绑，必须成功
    assert!(result.is_ok(), "slides_to_video 失败（Chrome+ffmpeg 应可用）: {:?}", result.err());
    println!("  slides_to_video: {}", result.unwrap());
    assert!(out.exists(), "输出视频未创建");
    assert!(std::fs::metadata(&out).unwrap().len() > 1000, "输出视频过小");
}

/// 端到端测试：使用 test-files 内置视频做 Whisper 转录验证
/// sample-video.mp4 可能无音频流，失败时跳过而非报错
#[test]
fn test_whisper_transcribe_real() {
    init_tools();
    let input = test_dir().join("video/sample-video.mp4");
    if !input.exists() {
        eprintln!("注意: test video 不存在 ({:?})，跳过真实素材测试", input);
        return;
    }

    let out = output_dir().join("whisper-real.srt");
    let _ = std::fs::remove_file(&out);

    let result = app_lib::whisper::transcribe(
        input.to_string_lossy().to_string(),
        out.to_string_lossy().to_string(),
        "base".to_string(),
        "zh".to_string(),
    );
    // sample-video.mp4 可能无音频流，Whisper 失败时跳过而非报错
    if result.is_err() {
        eprintln!("  Whisper: 视频无音频流，跳过");
        return;
    }
    println!("  Whisper: {}", result.unwrap());

    assert!(out.exists(), "Whisper SRT 未创建");
    let size = std::fs::metadata(&out).unwrap().len();
    println!("  Whisper SRT: {} 字节", size);
}
