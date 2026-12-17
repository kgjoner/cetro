#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // WebKitGTK's accelerated DMABUF path can produce malformed borders and
    // other compositing artifacts under WSLg. Keep the normal renderer on
    // other Linux systems and let users override this setting explicitly.
    #[cfg(target_os = "linux")]
    if std::env::var_os("WSL_DISTRO_NAME").is_some()
        && std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none()
    {
        // Set before Tauri creates the WebKitGTK webview.
        unsafe {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }

    emperor_lib::run();
}
