use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{Emitter, Manager, PhysicalPosition, PhysicalSize, WindowEvent};

static RUN_COUNTER: AtomicU64 = AtomicU64::new(1);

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
fn summon_agent_overlay(app: tauri::AppHandle, scale: f64, message: String) -> Result<u64, String> {
    let overlay = app
        .get_webview_window("agent-overlay")
        .ok_or_else(|| "agent-overlay window not found".to_string())?;

    // Align the transparent overlay to the active monitor's work area (above taskbar)
    let target_monitor = app
        .get_webview_window("main")
        .and_then(|w| w.current_monitor().ok().flatten())
        .or_else(|| overlay.primary_monitor().ok().flatten());

    if let Some(monitor) = target_monitor {
        let area = monitor.work_area();
        let _ = overlay.set_position(PhysicalPosition::new(area.position.x, area.position.y));
        let _ = overlay.set_size(PhysicalSize::new(area.size.width, area.size.height));
    }

    let _ = overlay.set_ignore_cursor_events(true);
    let _ = overlay.set_always_on_top(true);
    let _ = overlay.show();

    let run_id = RUN_COUNTER.fetch_add(1, Ordering::Relaxed);
    overlay
        .emit(
            "agent-summon",
            AgentSummonPayload {
                run_id,
                scale,
                message,
            },
        )
        .map_err(|e| e.to_string())?;

    Ok(run_id)
}

#[tauri::command]
fn hide_agent_overlay(app: tauri::AppHandle) {
    if let Some(overlay) = app.get_webview_window("agent-overlay") {
        let _ = overlay.hide();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            summon_agent_overlay,
            hide_agent_overlay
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
