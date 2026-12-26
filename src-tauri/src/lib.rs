mod db;
mod hotkey;
mod scheduler;

use scheduler::SchedulerSignal;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, RunEvent, WebviewUrl,
    WebviewWindowBuilder, WindowEvent,
};

static RUN_COUNTER: AtomicU64 = AtomicU64::new(1);
static ALLOW_EXIT: AtomicBool = AtomicBool::new(false);
static PENDING_SUMMON: Mutex<Option<AgentSummonPayload>> = Mutex::new(None);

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

#[tauri::command]
fn get_app_info() -> AppInfo {
    AppInfo {
        name: "Timely".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        phase: "Phase 1 — Core Dashboard".to_string(),
    }
}

#[tauri::command]
fn show_main_window(app: AppHandle) {
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.center();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
}

#[tauri::command]
fn take_pending_agent_summon(app: tauri::AppHandle) -> Option<AgentSummonPayload> {
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.set_ignore_cursor_events(true);
    }
    PENDING_SUMMON.lock().ok().and_then(|mut g| g.take())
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
            let _ = overlay.set_position(PhysicalPosition::new(area.position.x, area.position.y));
            let _ = overlay.set_size(PhysicalSize::new(area.size.width, area.size.height));
        }
        let _ = overlay.set_ignore_cursor_events(true);
        let _ = overlay.set_always_on_top(true);
        let _ = overlay.show();
        overlay
            .emit("agent-summon", payload)
            .map_err(|e| e.to_string())?;
        return Ok(run_id);
    }

    if let Ok(mut guard) = PENDING_SUMMON.lock() {
        *guard = Some(payload);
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
        let scale_factor = monitor.scale_factor();
        let logical_w = area.size.width as f64 / scale_factor;
        let logical_h = area.size.height as f64 / scale_factor;
        let logical_x = area.position.x as f64 / scale_factor;
        let logical_y = area.position.y as f64 / scale_factor;
        builder = builder
            .position(logical_x, logical_y)
            .inner_size(logical_w, logical_h);
    } else {
        builder = builder.inner_size(1280.0, 720.0);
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
    }
}

pub fn summon_agent_overlay_from_scheduler(app: &AppHandle, scale: f64, message: String) {
    let app_handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let _ = summon_agent_overlay_inner(&app_handle, scale, message);
    });
}

#[tauri::command]
async fn summon_agent_overlay(app: tauri::AppHandle, scale: f64, message: String) -> Result<u64, String> {
    summon_agent_overlay_inner(&app, scale, message)
}

#[tauri::command]
fn hide_agent_overlay(app: tauri::AppHandle) {
    if let Ok(mut guard) = PENDING_SUMMON.lock() {
        *guard = None;
    }
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.set_ignore_cursor_events(true);
        let _ = overlay.hide();
        let _ = overlay.close();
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
    tauri::Builder::default()
        .setup(|app| {
            let signal = SchedulerSignal::new();
            app.manage(signal.clone());
            scheduler::spawn_scheduler(app.handle().clone(), signal.clone());
            hotkey::spawn_space_r_listener(app.handle().clone());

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
            db::db_clear_history
        ])
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed = event {
                    ALLOW_EXIT.store(true, Ordering::SeqCst);
                    if let Some(signal) = window.app_handle().try_state::<SchedulerSignal>() {
                        signal.shutdown();
                    }
                    if let Some(overlay) = window.app_handle().get_webview_window("agent-overlay") {
                        let _ = overlay.close();
                    }
                    if let Some(quick) = window.app_handle().get_webview_window("quick-add") {
                        let _ = quick.close();
                    }
                    if let Some(quick_todo) = window.app_handle().get_webview_window("quick-todo") {
                        let _ = quick_todo.close();
                    }
                }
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
