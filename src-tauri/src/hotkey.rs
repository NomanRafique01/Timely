use tauri::AppHandle;

#[cfg(target_os = "windows")]
mod win_hook {
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::OnceLock;
    use tauri::AppHandle;

    type HHOOK = *mut core::ffi::c_void;
    type WPARAM = usize;
    type LPARAM = isize;
    type LRESULT = isize;

    #[repr(C)]
    struct KBDLLHOOKSTRUCT {
        vk_code: u32,
        scan_code: u32,
        flags: u32,
        time: u32,
        dw_extra_info: usize,
    }

    #[repr(C)]
    struct POINT {
        x: i32,
        y: i32,
    }

    #[repr(C)]
    struct MSG {
        hwnd: *mut core::ffi::c_void,
        message: u32,
        w_param: WPARAM,
        l_param: LPARAM,
        time: u32,
        pt: POINT,
    }

    const WH_KEYBOARD_LL: i32 = 13;
    const WM_KEYDOWN: u32 = 0x0100;
    const WM_SYSKEYDOWN: u32 = 0x0104;
    const WM_KEYUP: u32 = 0x0101;
    const WM_SYSKEYUP: u32 = 0x0105;
    const VK_MENU: u32 = 0x12;
    const VK_LMENU: u32 = 0xA4;
    const VK_RMENU: u32 = 0xA5;
    const LLKHF_ALTDOWN: u32 = 0x20;
    const VK_L: u32 = 0x4C;
    const VK_R: u32 = 0x52;

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowsHookExW(
            id_hook: i32,
            lpfn: extern "system" fn(i32, WPARAM, LPARAM) -> LRESULT,
            hmod: *mut core::ffi::c_void,
            dw_thread_id: u32,
        ) -> HHOOK;
        fn CallNextHookEx(hhk: HHOOK, n_code: i32, w_param: WPARAM, l_param: LPARAM) -> LRESULT;
        fn GetMessageW(lp_msg: *mut MSG, h_wnd: *mut core::ffi::c_void, min: u32, max: u32) -> i32;
        fn TranslateMessage(lp_msg: *const MSG) -> i32;
        fn DispatchMessageW(lp_msg: *const MSG) -> isize;
        fn GetAsyncKeyState(v_key: i32) -> i16;
    }

    static APP_HANDLE: OnceLock<AppHandle> = OnceLock::new();
    static R_FIRED: AtomicBool = AtomicBool::new(false);
    static L_FIRED: AtomicBool = AtomicBool::new(false);

    extern "system" fn hook_proc(n_code: i32, w_param: WPARAM, l_param: LPARAM) -> LRESULT {
        if n_code >= 0 && l_param != 0 {
            let kb = unsafe { &*(l_param as *const KBDLLHOOKSTRUCT) };
            let msg = w_param as u32;
            let is_down = msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN;
            let is_up = msg == WM_KEYUP || msg == WM_SYSKEYUP;

            if kb.vk_code == VK_R {
                if is_down {
                    let alt_held = unsafe { (GetAsyncKeyState(VK_MENU as i32) as u16 & 0x8000) != 0 }
                        || (kb.flags & LLKHF_ALTDOWN) != 0;
                    if alt_held && !R_FIRED.swap(true, Ordering::SeqCst) {
                        if let Some(app) = APP_HANDLE.get() {
                            crate::toggle_quick_add_window(app);
                        }
                        return 1;
                    }
                } else if is_up {
                    R_FIRED.store(false, Ordering::SeqCst);
                }
            } else if kb.vk_code == VK_L {
                if is_down {
                    let alt_held = unsafe { (GetAsyncKeyState(VK_MENU as i32) as u16 & 0x8000) != 0 }
                        || (kb.flags & LLKHF_ALTDOWN) != 0;
                    if alt_held && !L_FIRED.swap(true, Ordering::SeqCst) {
                        if let Some(app) = APP_HANDLE.get() {
                            crate::toggle_quick_todo_window(app);
                        }
                        return 1;
                    }
                } else if is_up {
                    L_FIRED.store(false, Ordering::SeqCst);
                }
            } else if (kb.vk_code == VK_MENU || kb.vk_code == VK_LMENU || kb.vk_code == VK_RMENU)
                && is_up
            {
                R_FIRED.store(false, Ordering::SeqCst);
                L_FIRED.store(false, Ordering::SeqCst);
            }
        }
        unsafe { CallNextHookEx(core::ptr::null_mut(), n_code, w_param, l_param) }
    }

    pub fn spawn(app: AppHandle) {
        let _ = APP_HANDLE.set(app);
        let _ = std::thread::Builder::new()
            .name("timely-space-r-hook".into())
            .spawn(|| unsafe {
                let hook = SetWindowsHookExW(WH_KEYBOARD_LL, hook_proc, core::ptr::null_mut(), 0);
                if hook.is_null() {
                    return;
                }
                let mut msg: MSG = core::mem::zeroed();
                while GetMessageW(&mut msg, core::ptr::null_mut(), 0, 0) > 0 {
                    TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
            });
    }
}

pub fn spawn_space_r_listener(app: AppHandle) {
    #[cfg(target_os = "windows")]
    win_hook::spawn(app);
}
