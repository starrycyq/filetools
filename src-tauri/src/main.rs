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
        // CLI 模式：挂到父终端（cmd/powershell），挂不上就自己分配一个
        #[cfg(windows)]
        unsafe {
            if AttachConsole(ATTACH_PARENT_PROCESS) == 0 {
                AllocConsole();
            }
        }
        cli::run(args);
    } else {
        // GUI 模式：设置 WebView2 绕过系统代理加载本地页面（解决代理软件导致白屏问题）
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--proxy-bypass-list=<-loopback>");
        app_lib::run();
    }
}
