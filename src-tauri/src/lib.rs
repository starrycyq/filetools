use tauri::Manager;

pub mod audio;
pub mod doc;
pub mod file;

pub mod image;
pub mod ocr;
pub mod office;
pub mod pdf;
pub mod text;
pub mod tools;
pub mod video;
pub mod webpage;
pub mod whisper;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // 手动创建主窗口：设置 WebView2 绕过系统代理（解决代理软件导致白屏）
            let win_config = &app.config().app.windows[0];
            tauri::WebviewWindowBuilder::new(
                app.handle(),
                win_config.label.clone(),
                tauri::WebviewUrl::default(),
            )
            .title(win_config.title.clone())
            .inner_size(win_config.width as f64, win_config.height as f64)
            .min_inner_size(win_config.min_width as f64, win_config.min_height as f64)
            .resizable(win_config.resizable)
            .fullscreen(win_config.fullscreen)
            .additional_browser_args("--no-proxy-server")
            .build()?;

            // Initialize bundled tools directory
            if let Ok(resource_dir) = app.path().resource_dir() {
                tools::init_bundled_tools(&resource_dir);
            }

            // 生产环境也启用日志（写入文件）
            app.handle().plugin(
                tauri_plugin_log::Builder::default()
                    .level(log::LevelFilter::Info)
                    .build(),
            )?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // PDF
            pdf::merge_pdfs,
            pdf::split_pdf,
            pdf::compress_pdf,
            pdf::rotate_pdf_pages,
            pdf::delete_pdf_pages,
            pdf::images_to_pdf,
            pdf::add_pdf_watermark,
            pdf::encrypt_pdf,
            pdf::pdf_to_images,
            pdf::extract_pdf_text,
            pdf::merge_pdf_pages,
            // 图片
            image::compress_images,
            image::convert_image_format,
            image::resize_images,
            image::crop_images,
            image::rotate_images,
            image::grayscale_images,
            image::flip_images,
            image::get_image_info,
            image::adjust_brightness,
            image::adjust_contrast,
            image::add_watermark,
            image::add_border,
            image::blur_images,
            image::sharpen_images,
            image::concat_images,
            image::add_text_watermark,
            // Office
            office::word_to_pdf,
            office::excel_to_pdf,
            office::ppt_to_pdf,
            office::pdf_to_txt,
            office::pdf_to_excel,
            office::image_to_excel,
            office::format_word_document,
            // 文件
            file::batch_rename,
            file::get_file_hash,
            file::find_duplicate_files,
            file::organize_files_by_type,
            file::get_file_list,
            file::search_files,
            file::compress_file,
            file::extract_archive,
            file::test_archive,
            file::compare_folders,
            file::sync_folders,
            file::search_file_content,
            file::calculate_folder_size,
            file::batch_compress_zip,
            file::extract_zip,
            file::list_archive,
            file::read_file,
            // 文本
            text::parse_csv,
            text::batch_find_replace,
            text::remove_duplicates,
            text::convert_encoding,
            text::count_words,
            // 视频
            video::compress_video,
            video::convert_video_format,
            video::video_to_gif,
            video::extract_video_segment,
            video::extract_audio,
            video::merge_videos,
            video::get_video_info,
            // 音频
            audio::convert_audio_format,
            audio::compress_audio,
            audio::trim_audio,
            audio::merge_audio,
            audio::change_audio_speed,
            audio::get_audio_info,
            // OCR
            ocr::image_to_text,
            ocr::image_to_word,
            ocr::batch_ocr,
            ocr::pdf_ocr,
            ocr::image_to_searchable_pdf,
            // 文档
            doc::markdown_to_html,
            doc::html_to_markdown,
            doc::convert_ebook,
            doc::merge_documents,
            // 网页生成
            webpage::text_to_webpage,
            webpage::webpage_to_pdf,
            webpage::html_to_image,
            webpage::html_to_video,
            webpage::slides_to_video,
            webpage::html_minify,
            webpage::html_beautify,
            // 语音识别
            whisper::transcribe,
            // 视频字幕与蒙版（原子工具）
            video::burn_subtitle,
            video::add_mask,
            // 工具检测
            tools::check_external_tools,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
