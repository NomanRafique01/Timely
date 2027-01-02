mod db;
mod hotkey;
mod scheduler;

use scheduler::SchedulerSignal;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, PhysicalPosition, PhysicalSize,
    Position, RunEvent, Size, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

static RUN_COUNTER: AtomicU64 = AtomicU64::new(1);
static ALLOW_EXIT: AtomicBool = AtomicBool::new(false);
static START_IN_BACKGROUND: AtomicBool = AtomicBool::new(false);
static OVERLAY_READY: AtomicBool = AtomicBool::new(false);
static PENDING_SUMMONS: Mutex<Vec<AgentSummonPayload>> = Mutex::new(Vec::new());

#[cfg(target_os = "windows")]
mod single_instance {
    use std::sync::OnceLock;
    use tauri::AppHandle;

    const ERROR_ALREADY_EXISTS: u32 = 183;
    const EVENT_MODIFY_STATE: u32 = 0x0002;
    const INFINITE: u32 = 0xFFFFFFFF;
    const WAIT_OBJECT_0: u32 = 0;
    const ASFW_ANY: u32 = u32::MAX;

    static WAKE_EVENT_ADDR: OnceLock<usize> = OnceLock::new();

    #[link(name = "kernel32")]
    extern "system" {
        fn CreateMutexW(
            lp_mutex_attributes: *mut core::ffi::c_void,
            b_initial_owner: i32,
            lp_name: *const u16,
        ) -> *mut core::ffi::c_void;
        fn GetLastError() -> u32;
        fn CreateEventW(
            lp_event_attributes: *mut core::ffi::c_void,
            b_manual_reset: i32,
            b_initial_state: i32,
            lp_name: *const u16,
        ) -> *mut core::ffi::c_void;
        fn OpenEventW(
            dw_desired_access: u32,
            b_inherit_handle: i32,
            lp_name: *const u16,
        ) -> *mut core::ffi::c_void;
        fn SetEvent(h_event: *mut core::ffi::c_void) -> i32;
        fn WaitForSingleObject(h_handle: *mut core::ffi::c_void, dw_milliseconds: u32) -> u32;
        fn CloseHandle(h_object: *mut core::ffi::c_void) -> i32;
    }

    #[link(name = "user32")]
    extern "system" {
        fn AllowSetForegroundWindow(dw_process_id: u32) -> i32;
    }

    fn to_wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn acquire_or_focus_existing(start_in_background: bool) -> bool {
        let mutex_name = to_wide("Local\\TimelyDesktopSingleInstanceMutex");
        let event_name = to_wide("Local\\TimelyShowMainWindowEvent");
        unsafe {
            let handle = CreateMutexW(core::ptr::null_mut(), 1, mutex_name.as_ptr());
            if !handle.is_null() && GetLastError() == ERROR_ALREADY_EXISTS {
                let _ = CloseHandle(handle);
                if !start_in_background {
                    let _ = AllowSetForegroundWindow(ASFW_ANY);
                    let wake_ev = OpenEventW(EVENT_MODIFY_STATE, 0, event_name.as_ptr());
                    if !wake_ev.is_null() {
                        let _ = SetEvent(wake_ev);
                        let _ = CloseHandle(wake_ev);
                    }
                }
                return false;
            }

            let wake_ev = CreateEventW(core::ptr::null_mut(), 0, 0, event_name.as_ptr());
            if !wake_ev.is_null() {
                let _ = WAKE_EVENT_ADDR.set(wake_ev as usize);
            }
            // Keep mutex & event handles leaked intentionally for the process lifetime
            let _ = handle;
        }
        true
    }

    pub fn spawn_wake_listener(app: AppHandle) {
        let Some(&ev_addr) = WAKE_EVENT_ADDR.get() else {
            return;
        };
        let _ = std::thread::Builder::new()
            .name("timely-single-instance-wake".into())
            .spawn(move || {
                let wake_ev = ev_addr as *mut core::ffi::c_void;
                loop {
                    let res = unsafe { WaitForSingleObject(wake_ev, INFINITE) };
                    if res != WAIT_OBJECT_0 {
                        break;
                    }
                    let app_handle = app.clone();
                    let _ = app.run_on_main_thread(move || {
                        crate::show_main_window_internal(&app_handle, true);
                    });
                }
            });
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub phase: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AgentSummonPayload {
    run_id: u64,
    scale: f64,
    message: String,
}

fn shutdown_and_exit(app: &AppHandle) {
    ALLOW_EXIT.store(true, Ordering::SeqCst);
    if let Some(signal) = app.try_state::<SchedulerSignal>() {
        signal.shutdown();
    }
    for label in ["agent-overlay", "quick-add", "quick-todo", "main"] {
        if let Some(win) = app.get_webview_window(label) {
            let _ = win.destroy();
        }
    }
    app.exit(0);
}

#[tauri::command]
fn get_app_info() -> AppInfo {
    AppInfo {
        name: "Timely".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        phase: "Phase 1 — Core Dashboard".to_string(),
    }
}

fn apply_compact_startup_size(win: &tauri::WebviewWindow) {
    let _ = win.set_fullscreen(false);
    let _ = win.unmaximize();
    if let Ok(Some(monitor)) = win
        .current_monitor()
        .or_else(|_| win.primary_monitor())
    {
        let scale = monitor.scale_factor();
        let safe_scale = if scale > 0.0 { scale } else { 1.0 };
        let work = monitor.work_area();
        let work_x = (work.position.x as f64) / safe_scale;
        let work_y = (work.position.y as f64) / safe_scale;
        let work_w = (work.size.width as f64) / safe_scale;
        let work_h = (work.size.height as f64) / safe_scale;

        let min_w = 760.0_f64.min(work_w * 0.92);
        let min_h = 540.0_f64.min(work_h * 0.92);
        let w = (work_w * 0.68).clamp(min_w, 1020.0);
        let h = (work_h * 0.72).clamp(min_h, 680.0);
        let x = work_x + (work_w - w) * 0.5;
        let y = work_y + (work_h - h) * 0.5;

        let _ = win.set_size(Size::Logical(LogicalSize::new(w, h)));
        let _ = win.set_position(Position::Logical(LogicalPosition::new(x, y)));
    }
}

fn show_main_window_internal(app: &AppHandle, apply_compact: bool) {
    START_IN_BACKGROUND.store(false, Ordering::SeqCst);
    let _ = app.emit_to("main", "reset-to-dashboard", ());
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        if apply_compact {
            apply_compact_startup_size(&main_win);
        }
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
}

#[tauri::command]
fn show_main_window(app: AppHandle) {
    if START_IN_BACKGROUND.swap(false, Ordering::SeqCst) {
        return;
    }
    show_main_window_internal(&app, true);
}

#[tauri::command]
fn take_pending_agent_summon(app: tauri::AppHandle) -> Vec<AgentSummonPayload> {
    OVERLAY_READY.store(true, Ordering::SeqCst);
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.set_ignore_cursor_events(true);
    }
    PENDING_SUMMONS
        .lock()
        .map(|mut g| std::mem::take(&mut *g))
        .unwrap_or_default()
}

fn summon_agent_overlay_inner(app: &AppHandle, scale: f64, message: String) -> Result<u64, String> {
    let run_id = RUN_COUNTER.fetch_add(1, Ordering::Relaxed);
    let payload = AgentSummonPayload {
        run_id,
        scale,
        message,
    };

    let target_monitor = app
        .get_webview_window("main")
        .and_then(|w| w.current_monitor().ok().flatten())
        .or_else(|| app.primary_monitor().ok().flatten());

    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        if let Some(monitor) = target_monitor {
            let area = monitor.work_area();
            let scale_factor = monitor.scale_factor().max(1.0);
            let overlay_h = ((area.size.height as f64) * 0.56)
                .round()
                .max(480.0 * scale_factor)
                .min(area.size.height as f64) as u32;
            let overlay_y = area.position.y + (area.size.height as i32 - overlay_h as i32);
            let _ = overlay.set_position(PhysicalPosition::new(area.position.x, overlay_y));
            let _ = overlay.set_size(PhysicalSize::new(area.size.width, overlay_h));
        }
        let _ = overlay.set_ignore_cursor_events(true);
        let _ = overlay.set_always_on_top(true);
        if OVERLAY_READY.load(Ordering::SeqCst) {
            overlay
                .emit("agent-summon", payload)
                .map_err(|e| e.to_string())?;
        } else if let Ok(mut guard) = PENDING_SUMMONS.lock() {
            guard.push(payload);
        }
        return Ok(run_id);
    }

    OVERLAY_READY.store(false, Ordering::SeqCst);
    if let Ok(mut guard) = PENDING_SUMMONS.lock() {
        guard.push(payload);
    }

    let mut builder = WebviewWindowBuilder::new(
        app,
        "agent-overlay",
        WebviewUrl::App("/?overlay=agent".into()),
    )
    .title("Timely Agent Overlay")
    .transparent(true)
    .background_color(tauri::window::Color(0, 0, 0, 0))
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .shadow(false)
    .resizable(false)
    .focused(false)
    .visible(false);

    if let Some(monitor) = target_monitor {
        let area = monitor.work_area();
        let scale_factor = monitor.scale_factor().max(1.0);
        let logical_w = area.size.width as f64 / scale_factor;
        let full_logical_h = area.size.height as f64 / scale_factor;
        let overlay_h = (full_logical_h * 0.56).max(480.0).min(full_logical_h);
        let logical_x = area.position.x as f64 / scale_factor;
        let logical_y = (area.position.y as f64 / scale_factor) + (full_logical_h - overlay_h);
        builder = builder
            .position(logical_x, logical_y)
            .inner_size(logical_w, overlay_h);
    } else {
        builder = builder.inner_size(1280.0, 520.0);
    }

    let overlay = builder.build().map_err(|e| e.to_string())?;
    let _ = overlay.set_ignore_cursor_events(true);
    let _ = overlay.set_always_on_top(true);

    Ok(run_id)
}

#[tauri::command]
fn show_agent_overlay(app: AppHandle) {
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.set_ignore_cursor_events(true);
        let _ = overlay.set_always_on_top(true);
        let _ = overlay.show();
        let _ = overlay.set_ignore_cursor_events(true);
    }
}

pub fn summon_agent_overlay_from_scheduler(app: &AppHandle, scale: f64, message: String) {
    let app_handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let _ = summon_agent_overlay_inner(&app_handle, scale, message);
    });
}

#[tauri::command]
fn summon_agent_overlay(app: tauri::AppHandle, scale: f64, message: String) -> Result<u64, String> {
    summon_agent_overlay_inner(&app, scale, message)
}

#[tauri::command]
fn hide_agent_overlay(app: tauri::AppHandle) {
    if let Ok(mut guard) = PENDING_SUMMONS.lock() {
        guard.clear();
    }
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.set_ignore_cursor_events(true);
        let _ = overlay.set_always_on_top(false);
        let _ = overlay.hide();
    }
}

fn position_top_right(win: &tauri::WebviewWindow, win_w: f64) {
    if let Ok(Some(monitor)) = win
        .primary_monitor()
        .or_else(|_| win.current_monitor())
    {
        let scale = monitor.scale_factor();
        let safe_scale = if scale > 0.0 { scale } else { 1.0 };
        let work = monitor.work_area();
        let work_x = (work.position.x as f64) / safe_scale;
        let work_y = (work.position.y as f64) / safe_scale;
        let work_w = (work.size.width as f64) / safe_scale;
        let x = (work_x + work_w - win_w - 18.0).max(work_x + 8.0);
        let y = work_y + 18.0;
        let _ = win.set_position(tauri::Position::Logical(tauri::LogicalPosition::new(x, y)));
    }
}

fn position_random(win: &tauri::WebviewWindow, win_w: f64, win_h: f64) {
    if let Ok(Some(monitor)) = win
        .primary_monitor()
        .or_else(|_| win.current_monitor())
    {
        let scale = monitor.scale_factor();
        let safe_scale = if scale > 0.0 { scale } else { 1.0 };
        let work = monitor.work_area();
        let work_x = (work.position.x as f64) / safe_scale;
        let work_y = (work.position.y as f64) / safe_scale;
        let work_w = (work.size.width as f64) / safe_scale;
        let work_h = (work.size.height as f64) / safe_scale;

        let margin = 24.0;
        let max_dx = (work_w - win_w - margin * 2.0).max(0.0);
        let max_dy = (work_h - win_h - margin * 2.0).max(0.0);

        let seed = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos() as u64)
            .unwrap_or(0x5eed);
        let rx = ((seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407) >> 32) as f64)
            / (u32::MAX as f64);
        let ry = ((seed.rotate_left(17).wrapping_mul(2862933555777941757).wrapping_add(3037000493) >> 32) as f64)
            / (u32::MAX as f64);

        let x = work_x + margin + max_dx * rx;
        let y = work_y + margin + max_dy * ry;
        let _ = win.set_position(tauri::Position::Logical(tauri::LogicalPosition::new(x, y)));
    }
}

pub fn toggle_quick_add_window(app: &AppHandle) {
    let app_handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = app_handle.get_webview_window("quick-add") {
            if win.is_visible().unwrap_or(false) {
                let _ = win.hide();
            } else {
                position_top_right(&win, 408.0);
                let _ = app_handle.emit_to("quick-add", "quick-add-reset", ());
                let _ = win.show();
                let _ = win.set_focus();
            }
            return;
        }

        let builder = WebviewWindowBuilder::new(
            &app_handle,
            "quick-add",
            WebviewUrl::App("/?window=quick-add".into()),
        )
        .title("Quick Reminder")
        .decorations(false)
        .transparent(true)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .resizable(false)
        .inner_size(408.0, 520.0)
        .visible(false);

        if let Ok(win) = builder.build() {
            position_top_right(&win, 408.0);
        }
    });
}

#[tauri::command]
fn open_quick_add_window(app: AppHandle) {
    toggle_quick_add_window(&app);
}

#[tauri::command]
fn show_quick_add_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quick-add") {
        position_top_right(&win, 408.0);
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[tauri::command]
fn hide_quick_add_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quick-add") {
        let _ = win.hide();
    }
}

pub fn toggle_quick_todo_window(app: &AppHandle) {
    let app_handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = app_handle.get_webview_window("quick-todo") {
            if win.is_visible().unwrap_or(false) {
                let _ = win.hide();
            } else {
                position_random(&win, 392.0, 290.0);
                let _ = app_handle.emit_to("quick-todo", "quick-todo-reset", ());
                let _ = win.show();
                let _ = win.set_focus();
            }
            return;
        }

        let builder = WebviewWindowBuilder::new(
            &app_handle,
            "quick-todo",
            WebviewUrl::App("/?window=quick-todo".into()),
        )
        .title("Quick To-Do")
        .decorations(false)
        .transparent(true)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .resizable(false)
        .inner_size(392.0, 290.0)
        .visible(false);

        if let Ok(win) = builder.build() {
            position_random(&win, 392.0, 290.0);
        }
    });
}

#[tauri::command]
fn open_quick_todo_window(app: AppHandle) {
    toggle_quick_todo_window(&app);
}

#[tauri::command]
fn show_quick_todo_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quick-todo") {
        position_random(&win, 392.0, 290.0);
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[tauri::command]
fn hide_quick_todo_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quick-todo") {
        let _ = win.hide();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let start_in_background = std::env::args().any(|arg| arg == "--background");
    if start_in_background {
        START_IN_BACKGROUND.store(true, Ordering::SeqCst);
    }

    #[cfg(target_os = "windows")]
    if !single_instance::acquire_or_focus_existing(start_in_background) {
        std::process::exit(0);
    }

    tauri::Builder::default()
        .setup(|app| {
            let signal = SchedulerSignal::new();
            app.manage(signal.clone());
            scheduler::spawn_scheduler(app.handle().clone(), signal.clone());
            hotkey::spawn_space_r_listener(app.handle().clone());
            #[cfg(target_os = "windows")]
            single_instance::spawn_wake_listener(app.handle().clone());

            let show_item = MenuItem::with_id(app, "show", "Open Timely", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let _tray = TrayIconBuilder::with_id("timely-tray")
                .icon(tauri::include_image!("icons/icon.png"))
                .tooltip("Timely")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => {
                        show_main_window_internal(app, false);
                    }
                    "quit" => {
                        shutdown_and_exit(app);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window_internal(tray.app_handle(), false);
                    }
                })
                .build(app)?;

            if let Some(main_win) = app.get_webview_window("main") {
                apply_compact_startup_size(&main_win);
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            show_main_window,
            take_pending_agent_summon,
            summon_agent_overlay,
            show_agent_overlay,
            hide_agent_overlay,
            open_quick_add_window,
            show_quick_add_window,
            hide_quick_add_window,
            open_quick_todo_window,
            show_quick_todo_window,
            hide_quick_todo_window,
            db::db_load_reminders,
            db::db_save_reminders,
            db::db_create_reminder,
            db::db_log_history,
            db::db_get_history,
            db::db_clear_history,
            db::db_save_water_config
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if ALLOW_EXIT.load(Ordering::SeqCst) {
                    return;
                }
                api.prevent_close();
                if window.label() == "agent-overlay" {
                    let _ = window.set_always_on_top(false);
                    let _ = window.set_ignore_cursor_events(true);
                }
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app_handle, event| {
            if let RunEvent::ExitRequested { api, .. } = event {
                if !ALLOW_EXIT.load(Ordering::SeqCst) {
                    api.prevent_exit();
                }
            }
        });
}
