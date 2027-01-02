use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration as StdDuration;

use chrono::{DateTime, Datelike, Duration, Local, NaiveDateTime, TimeZone, Timelike};
use tauri::{AppHandle, Emitter};

use crate::db::{self, ReminderRecord};

const MAX_SLEEP_WINDOW: StdDuration = StdDuration::from_secs(24 * 60 * 60);

#[derive(Debug, Default)]
struct SignalState {
    revision: u64,
    shutdown: bool,
}

/// Event-driven wakeup handle shared between IPC commands and the single scheduler thread.
#[derive(Clone, Default)]
pub struct SchedulerSignal {
    inner: Arc<(Mutex<SignalState>, Condvar)>,
}

impl SchedulerSignal {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn notify(&self) {
        let (lock, cvar) = &*self.inner;
        if let Ok(mut state) = lock.lock() {
            state.revision = state.revision.wrapping_add(1);
            cvar.notify_one();
        }
    }

    pub fn shutdown(&self) {
        let (lock, cvar) = &*self.inner;
        if let Ok(mut state) = lock.lock() {
            state.shutdown = true;
            cvar.notify_all();
        }
    }

    fn wait_for_change(&self, seen_revision: u64, timeout: Option<StdDuration>) -> Option<u64> {
        let (lock, cvar) = &*self.inner;
        let guard = lock.lock().ok()?;
        let guard = match timeout {
            Some(dur) => {
                let (g, _) = cvar
                    .wait_timeout_while(guard, dur, |s| !s.shutdown && s.revision == seen_revision)
                    .ok()?;
                g
            }
            None => cvar
                .wait_while(guard, |s| !s.shutdown && s.revision == seen_revision)
                .ok()?,
        };
        if guard.shutdown {
            None
        } else {
            Some(guard.revision)
        }
    }
}

fn parse_local_due_at(due_at: &str) -> Option<DateTime<Local>> {
    let trimmed = due_at.trim();
    if trimmed.is_empty() {
        return None;
    }
    let naive = NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M")
        .or_else(|_| NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M:%S"))
        .ok()?;
    Local.from_local_datetime(&naive).earliest()
}

fn format_local_due_at(dt: DateTime<Local>) -> String {
    dt.format("%Y-%m-%dT%H:%M").to_string()
}

fn format_time_12h(dt: DateTime<Local>) -> String {
    let h = dt.hour();
    let m = dt.minute();
    let suffix = if h >= 12 { "PM" } else { "AM" };
    let h12 = if h % 12 == 0 { 12 } else { h % 12 };
    format!("{h12}:{m:02} {suffix}")
}

fn build_spoken_message(r: &ReminderRecord, due: DateTime<Local>) -> String {
    let time_label = format_time_12h(due);
    if let Some(custom) = r.spoken_message.as_ref() {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            return trimmed
                .replace("{time}", &time_label)
                .replace("{title}", r.title.trim())
                .replace("{tag}", r.tag.trim())
                .replace("{notes}", r.notes.lines().next().unwrap_or("").trim());
        }
    }
    let clean_title = r.title.trim().trim_end_matches(['.', '!', '?']);
    let title = if clean_title.is_empty() {
        "your scheduled reminder"
    } else {
        clean_title
    };
    if r.priority == "high" {
        format!("It's {time_label}, priority reminder: {title}.")
    } else {
        format!("It's {time_label}, time for {title}.")
    }
}

fn advance_once(dt: DateTime<Local>, repeat: &str) -> DateTime<Local> {
    if repeat == "weekly" {
        return dt + Duration::days(7);
    }
    if repeat == "weekdays" {
        let mut next = dt + Duration::days(1);
        while matches!(next.weekday().num_days_from_sunday(), 0 | 6) {
            next += Duration::days(1);
        }
        return next;
    }
    if let Some(rest) = repeat.strip_prefix("every:") {
        let mut parts = rest.split(':');
        let count: i64 = parts
            .next()
            .and_then(|s| s.parse().ok())
            .unwrap_or(1)
            .max(1);
        let unit = parts.next().unwrap_or("days");
        return match unit {
            "minutes" => dt + Duration::minutes(count),
            "hours" => dt + Duration::hours(count),
            "weeks" => dt + Duration::days(count * 7),
            "months" => dt + Duration::days(count * 30),
            _ => dt + Duration::days(count),
        };
    }
    if let Some(rest) = repeat.strip_prefix("days:") {
        let allowed: Vec<u32> = rest
            .split(',')
            .filter_map(|s| s.trim().parse::<u32>().ok())
            .filter(|d| *d <= 6)
            .collect();
        if !allowed.is_empty() {
            let mut next = dt + Duration::days(1);
            for _ in 0..8 {
                if allowed.contains(&next.weekday().num_days_from_sunday()) {
                    return next;
                }
                next += Duration::days(1);
            }
        }
    }
    dt + Duration::days(1)
}

fn compute_next_due_at(due_at: &str, repeat: &str, now: DateTime<Local>) -> Option<String> {
    if repeat.is_empty() || repeat == "none" {
        return None;
    }
    let base = parse_local_due_at(due_at)?;
    let mut next = advance_once(base, repeat);
    let mut guard = 0;
    while next <= now && guard < 1000 {
        next = advance_once(next, repeat);
        guard += 1;
    }
    Some(format_local_due_at(next))
}

fn parse_hhmm(s: &str, default_h: u32, default_m: u32) -> u32 {
    let mut parts = s.trim().split(':');
    let h = parts
        .next()
        .and_then(|p| p.parse::<u32>().ok())
        .filter(|&v| v < 24)
        .unwrap_or(default_h);
    let m = parts
        .next()
        .and_then(|p| p.parse::<u32>().ok())
        .filter(|&v| v < 60)
        .unwrap_or(default_m);
    h * 60 + m
}

fn build_water_spoken_message(cfg: &db::WaterConfigRecord, now: DateTime<Local>) -> String {
    let time_label = format_time_12h(now);
    if cfg.count >= cfg.goal {
        format!(
            "It's {time_label}, hydration goal complete ({} of {} glasses). Keep sipping steadily.",
            cfg.count, cfg.goal
        )
    } else {
        let remaining = (cfg.goal - cfg.count).max(1);
        format!(
            "It's {time_label}, hydration check — drink a glass of water. {} {} left to reach your daily goal.",
            remaining,
            if remaining == 1 { "glass" } else { "glasses" }
        )
    }
}

fn compute_sleep_duration(next_due: Option<DateTime<Local>>, now: DateTime<Local>) -> Option<StdDuration> {
    let due = next_due?;
    let delta = due.signed_duration_since(now);
    let std_dur = delta.to_std().unwrap_or(StdDuration::ZERO);
    Some(std_dur.min(MAX_SLEEP_WINDOW))
}

pub fn spawn_scheduler(app: AppHandle, signal: SchedulerSignal) {
    let _ = std::thread::Builder::new()
        .name("timely-scheduler".into())
        .spawn(move || {
            let mut seen_revision = 0_u64;
            loop {
                let now = Local::now();
                let mut reminders = db::db_load_reminders(app.clone()).unwrap_or_default();
                let mut changed = false;
                let mut triggered_messages: Vec<String> = Vec::new();
                let mut earliest_future: Option<DateTime<Local>> = None;

                for r in reminders.iter_mut() {
                    if r.status == "done" || r.due_at.trim().is_empty() {
                        continue;
                    }
                    let Some(due) = parse_local_due_at(&r.due_at) else {
                        continue;
                    };
                    let elapsed = now.signed_duration_since(due);
                    if elapsed >= Duration::zero() && elapsed < Duration::seconds(120) {
                        let spoken = build_spoken_message(r, due);
                        triggered_messages.push(spoken.clone());
                        let _ = db::insert_history_internal(
                            &app,
                            &r.id,
                            &r.title,
                            &spoken,
                            "triggered",
                        );

                        if let Some(next_due) = compute_next_due_at(&r.due_at, &r.repeat, now) {
                            r.due_at = next_due.clone();
                            r.status = "scheduled".to_string();
                            if let Some(next_dt) = parse_local_due_at(&next_due) {
                                earliest_future = Some(match earliest_future {
                                    Some(prev) if prev <= next_dt => prev,
                                    _ => next_dt,
                                });
                            }
                        } else {
                            r.status = "done".to_string();
                        }
                        changed = true;
                    } else if elapsed >= Duration::seconds(120) {
                        if let Some(next_due) = compute_next_due_at(&r.due_at, &r.repeat, now) {
                            r.due_at = next_due.clone();
                            r.status = "scheduled".to_string();
                            if let Some(next_dt) = parse_local_due_at(&next_due) {
                                earliest_future = Some(match earliest_future {
                                    Some(prev) if prev <= next_dt => prev,
                                    _ => next_dt,
                                });
                            }
                            changed = true;
                        }
                    } else if due > now {
                        earliest_future = Some(match earliest_future {
                            Some(prev) if prev <= due => prev,
                            _ => due,
                        });
                    }
                }

                if changed {
                    let _ = db::save_reminders_internal(&app, &reminders);
                    let _ = app.emit("reminders-updated", ());
                }

                // Check background water reminder schedule
                if let Some(mut water_cfg) = db::load_water_config_internal(&app) {
                    if water_cfg.enabled {
                        let now_mins = now.hour() * 60 + now.minute();
                        let start_mins = parse_hhmm(&water_cfg.start_time, 8, 0);
                        let end_mins = parse_hhmm(&water_cfg.end_time, 22, 0);
                        let interval_ms = water_cfg.interval_minutes.max(5) * 60 * 1000;
                        let now_ms = now.timestamp_millis();

                        if now_mins >= start_mins && now_mins <= end_mins {
                            let elapsed_ms = now_ms - water_cfg.last_triggered_at;
                            if water_cfg.last_triggered_at <= 0 || elapsed_ms >= interval_ms {
                                let spoken = build_water_spoken_message(&water_cfg, now);
                                triggered_messages.push(spoken.clone());
                                water_cfg.last_triggered_at = now_ms;
                                let _ = db::save_water_config_internal(&app, &water_cfg);
                                let _ = db::insert_history_internal(
                                    &app,
                                    "water-reminder",
                                    "Water Reminder",
                                    &spoken,
                                    "triggered",
                                );
                                let _ = app.emit("water-triggered", now_ms);
                                let next_water = now + Duration::milliseconds(interval_ms);
                                earliest_future = Some(match earliest_future {
                                    Some(prev) if prev <= next_water => prev,
                                    _ => next_water,
                                });
                            } else {
                                let remaining_ms = interval_ms - elapsed_ms;
                                let next_water = now + Duration::milliseconds(remaining_ms);
                                earliest_future = Some(match earliest_future {
                                    Some(prev) if prev <= next_water => prev,
                                    _ => next_water,
                                });
                            }
                        } else {
                            // Wake up at next start_time
                            let start_h = start_mins / 60;
                            let start_m = start_mins % 60;
                            if let Some(today_start) = now
                                .date_naive()
                                .and_hms_opt(start_h, start_m, 0)
                                .and_then(|ndt| Local.from_local_datetime(&ndt).earliest())
                            {
                                let next_start = if now_mins < start_mins {
                                    today_start
                                } else {
                                    today_start + Duration::days(1)
                                };
                                earliest_future = Some(match earliest_future {
                                    Some(prev) if prev <= next_start => prev,
                                    _ => next_start,
                                });
                            }
                        }
                    }
                }

                for msg in triggered_messages {
                    crate::summon_agent_overlay_from_scheduler(&app, 1.25, msg);
                }

                let sleep_for = compute_sleep_duration(earliest_future, Local::now());
                match signal.wait_for_change(seen_revision, sleep_for) {
                    Some(next_rev) => seen_revision = next_rev,
                    None => break,
                }
            }
        });
}
