// Release 模式下无控制台窗口（GUI 不弹黑窗）
// CLI 模式通过 AttachConsole 挂到父终端输出
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cli;

#[cfg(windows)]
extern "system" {
    fn AttachConsole(dwProcessId: u32) -> i32;
    fn AllocConsole() -> i32;
}

/// Windows API constant: attach to the parent process's console
#[cfg(windows)]
const ATTACH_PARENT_PROCESS: u32 = 0xFFFFFFFF;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() > 1 {
        // CLI 模式：尝试挂到父终端（cmd/powershell），挂不上就静默（不弹新窗口）
        #[cfg(windows)]
        unsafe {
            AttachConsole(ATTACH_PARENT_PROCESS);
            // 不再 AllocConsole：自动化调用时无父控制台，弹窗会干扰用户
        }
        cli::run(args);
    } else {
        // GUI 模式：禁用 WebView2 代理（应用加载本地内容，不需要代理，避免代理软件导致白屏）
        let mut browser_args = "--no-proxy-server".to_string();
        // 可选：设置 FILETOOLS_DEBUG_PORT 环境变量开启远程调试（用于自动化测试）
        if let Ok(port) = std::env::var("FILETOOLS_DEBUG_PORT") {
            browser_args.push_str(&format!(" --remote-debugging-port={}", port));
        }
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", &browser_args);
        app_lib::run();
    }
}
