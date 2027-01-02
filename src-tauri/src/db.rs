use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReminderRecord {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub due_at: String,
    #[serde(default = "default_repeat")]
    pub repeat: String,
    #[serde(default = "default_priority")]
    pub priority: String,
    #[serde(default = "default_status")]
    pub status: String,
    #[serde(default = "default_tag")]
    pub tag: String,
    #[serde(default)]
    pub prayer_key: Option<String>,
    #[serde(default)]
    pub spoken_message: Option<String>,
}

fn default_repeat() -> String {
    "none".to_string()
}
fn default_priority() -> String {
    "normal".to_string()
}
fn default_status() -> String {
    "scheduled".to_string()
}
fn default_tag() -> String {
    "General".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WaterConfigRecord {
    pub enabled: bool,
    pub interval_minutes: i64,
    pub start_time: String,
    pub end_time: String,
    pub count: i64,
    pub goal: i64,
    pub last_triggered_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryRecord {
    pub id: i64,
    pub reminder_id: String,
    pub title: String,
    pub message: String,
    pub kind: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewHistoryEntry {
    #[serde(default)]
    pub reminder_id: String,
    pub title: String,
    #[serde(default)]
    pub message: String,
    #[serde(default = "default_kind")]
    pub kind: String,
}

fn default_kind() -> String {
    "triggered".to_string()
}

fn now_epoch_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn db_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    }
    Ok(dir.join("timely.db"))
}

fn open_connection(app: &tauri::AppHandle) -> Result<Connection, String> {
    let path = db_path(app)?;
    let conn = Connection::open(path).map_err(|e| format!("Failed to open SQLite DB: {e}"))?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA busy_timeout = 3000;
        CREATE TABLE IF NOT EXISTS reminders (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            due_at TEXT NOT NULL DEFAULT '',
            repeat TEXT NOT NULL DEFAULT 'none',
            priority TEXT NOT NULL DEFAULT 'normal',
            status TEXT NOT NULL DEFAULT 'scheduled',
            tag TEXT NOT NULL DEFAULT 'General',
            prayer_key TEXT,
            spoken_message TEXT,
            sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS notification_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reminder_id TEXT NOT NULL DEFAULT '',
            title TEXT NOT NULL,
            message TEXT NOT NULL DEFAULT '',
            kind TEXT NOT NULL DEFAULT 'triggered',
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_history_created_at
            ON notification_history (created_at DESC, id DESC);
        CREATE TABLE IF NOT EXISTS water_config (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            enabled INTEGER NOT NULL DEFAULT 0,
            interval_minutes INTEGER NOT NULL DEFAULT 60,
            start_time TEXT NOT NULL DEFAULT '08:00',
            end_time TEXT NOT NULL DEFAULT '22:00',
            count INTEGER NOT NULL DEFAULT 0,
            goal INTEGER NOT NULL DEFAULT 8,
            last_triggered_at INTEGER NOT NULL DEFAULT 0
        );
        ",
    )
    .map_err(|e| format!("Failed to initialize SQLite schema: {e}"))?;
    Ok(conn)
}

#[tauri::command]
pub fn db_load_reminders(app: tauri::AppHandle) -> Result<Vec<ReminderRecord>, String> {
    let conn = open_connection(&app)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, title, notes, due_at, repeat, priority, status, tag, prayer_key, spoken_message
             FROM reminders
             ORDER BY sort_order ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(ReminderRecord {
                id: row.get(0)?,
                title: row.get(1)?,
                notes: row.get(2)?,
                due_at: row.get(3)?,
                repeat: row.get(4)?,
                priority: row.get(5)?,
                status: row.get(6)?,
                tag: row.get(7)?,
                prayer_key: row.get(8)?,
                spoken_message: row.get(9)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for item in rows {
        out.push(item.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
pub fn save_reminders_internal(
    app: &tauri::AppHandle,
    reminders: &[ReminderRecord],
) -> Result<(), String> {
    let mut conn = open_connection(app)?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM reminders", [])
        .map_err(|e| e.to_string())?;

    {
        let mut stmt = tx
            .prepare(
                "INSERT INTO reminders (
                    id, title, notes, due_at, repeat, priority, status, tag, prayer_key, spoken_message, sort_order
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            )
            .map_err(|e| e.to_string())?;

        for (idx, r) in reminders.iter().enumerate() {
            stmt.execute(params![
                r.id,
                r.title,
                r.notes,
                r.due_at,
                r.repeat,
                r.priority,
                r.status,
                r.tag,
                r.prayer_key,
                r.spoken_message,
                idx as i64,
            ])
            .map_err(|e| e.to_string())?;
        }
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

pub fn insert_history_internal(
    app: &tauri::AppHandle,
    reminder_id: &str,
    title: &str,
    message: &str,
    kind: &str,
) -> Result<(), String> {
    let conn = open_connection(app)?;
    let ts = now_epoch_ms();
    conn.execute(
        "INSERT INTO notification_history (reminder_id, title, message, kind, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![reminder_id, title, message, kind, ts],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn db_save_reminders(
    app: tauri::AppHandle,
    reminders: Vec<ReminderRecord>,
) -> Result<(), String> {
    save_reminders_internal(&app, &reminders)?;
    if let Some(signal) = app.try_state::<crate::scheduler::SchedulerSignal>() {
        signal.notify();
    }
    Ok(())
}

#[tauri::command]
pub fn db_create_reminder(
    app: tauri::AppHandle,
    reminder: ReminderRecord,
) -> Result<(), String> {
    let mut reminders = db_load_reminders(app.clone()).unwrap_or_default();
    reminders.insert(0, reminder.clone());
    save_reminders_internal(&app, &reminders)?;
    let _ = insert_history_internal(
        &app,
        &reminder.id,
        &reminder.title,
        "Reminder created",
        "created",
    );
    if let Some(signal) = app.try_state::<crate::scheduler::SchedulerSignal>() {
        signal.notify();
    }
    let _ = tauri::Emitter::emit(&app, "reminders-updated", ());
    Ok(())
}

#[tauri::command]
pub fn db_log_history(
    app: tauri::AppHandle,
    entry: NewHistoryEntry,
) -> Result<HistoryRecord, String> {
    let conn = open_connection(&app)?;
    let ts = now_epoch_ms();
    conn.execute(
        "INSERT INTO notification_history (reminder_id, title, message, kind, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![entry.reminder_id, entry.title, entry.message, entry.kind, ts],
    )
    .map_err(|e| e.to_string())?;

    let id = conn.last_insert_rowid();
    Ok(HistoryRecord {
        id,
        reminder_id: entry.reminder_id,
        title: entry.title,
        message: entry.message,
        kind: entry.kind,
        created_at: ts,
    })
}

#[tauri::command]
pub fn db_get_history(
    app: tauri::AppHandle,
    limit: Option<i64>,
) -> Result<Vec<HistoryRecord>, String> {
    let conn = open_connection(&app)?;
    let max_rows = limit.unwrap_or(100).clamp(1, 500);
    let mut stmt = conn
        .prepare(
            "SELECT id, reminder_id, title, message, kind, created_at
             FROM notification_history
             ORDER BY created_at DESC, id DESC
             LIMIT ?1",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![max_rows], |row| {
            Ok(HistoryRecord {
                id: row.get(0)?,
                reminder_id: row.get(1)?,
                title: row.get(2)?,
                message: row.get(3)?,
                kind: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for item in rows {
        out.push(item.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
pub fn db_clear_history(app: tauri::AppHandle) -> Result<(), String> {
    let conn = open_connection(&app)?;
    conn.execute("DELETE FROM notification_history", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn load_water_config_internal(app: &tauri::AppHandle) -> Option<WaterConfigRecord> {
    let conn = open_connection(app).ok()?;
    let mut stmt = conn
        .prepare(
            "SELECT enabled, interval_minutes, start_time, end_time, count, goal, last_triggered_at
             FROM water_config
             WHERE id = 1",
        )
        .ok()?;
    stmt.query_row([], |row| {
        Ok(WaterConfigRecord {
            enabled: row.get::<_, i64>(0)? != 0,
            interval_minutes: row.get(1)?,
            start_time: row.get(2)?,
            end_time: row.get(3)?,
            count: row.get(4)?,
            goal: row.get(5)?,
            last_triggered_at: row.get(6)?,
        })
    })
    .ok()
}

pub fn save_water_config_internal(
    app: &tauri::AppHandle,
    cfg: &WaterConfigRecord,
) -> Result<(), String> {
    let conn = open_connection(app)?;
    conn.execute(
        "INSERT INTO water_config (id, enabled, interval_minutes, start_time, end_time, count, goal, last_triggered_at)
         VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(id) DO UPDATE SET
            enabled = excluded.enabled,
            interval_minutes = excluded.interval_minutes,
            start_time = excluded.start_time,
            end_time = excluded.end_time,
            count = excluded.count,
            goal = excluded.goal,
            last_triggered_at = excluded.last_triggered_at",
        params![
            if cfg.enabled { 1 } else { 0 },
            cfg.interval_minutes,
            cfg.start_time,
            cfg.end_time,
            cfg.count,
            cfg.goal,
            cfg.last_triggered_at,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn db_save_water_config(
    app: tauri::AppHandle,
    config: WaterConfigRecord,
) -> Result<(), String> {
    save_water_config_internal(&app, &config)?;
    if let Some(signal) = app.try_state::<crate::scheduler::SchedulerSignal>() {
        signal.notify();
    }
    Ok(())
}
