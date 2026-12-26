mod db;

use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use tauri::{
    Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

static RUN_COUNTER: AtomicU64 = AtomicU64::new(1);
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
fn take_pending_agent_summon(app: tauri::AppHandle) -> Option<AgentSummonPayload> {
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.set_ignore_cursor_events(true);
    }
    PENDING_SUMMON.lock().ok().and_then(|mut g| g.take())
}

#[tauri::command]
async fn summon_agent_overlay(app: tauri::AppHandle, scale: f64, message: String) -> Result<u64, String> {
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
        &app,
        "agent-overlay",
        WebviewUrl::App("/?overlay=agent".into()),
    )
    .title("Timely Agent Overlay")
    .transparent(true)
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
    let _ = overlay.show();
    let _ = overlay.set_ignore_cursor_events(true);

    Ok(run_id)
}

#[tauri::command]
fn hide_agent_overlay(app: tauri::AppHandle) {
    if let Ok(mut guard) = PENDING_SUMMON.lock() {
        *guard = None;
    }
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.set_ignore_cursor_events(true);
        let _ = overlay.hide();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            take_pending_agent_summon,
            summon_agent_overlay,
            hide_agent_overlay,
            db::db_load_reminders,
            db::db_save_reminders,
            db::db_log_history,
            db::db_get_history,
            db::db_clear_history
        ])
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed = event {
                    if let Some(overlay) = window.app_handle().get_webview_window("agent-overlay") {
                        let _ = overlay.close();
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
