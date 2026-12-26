import { useEffect, useMemo, useState } from "react";
import { Bell, BellOff, Check, RotateCcw } from "lucide-react";
import { useTimeFormat } from "../utils/timeFormat";
import {
  PRAYER_TRADITIONS,
  TRADITION_MAP,
  buildPrayerAlertMessage,
} from "../data/prayerTraditions";

const TRADITION_STORAGE_KEY = "timely.prayerTradition.v1";
const SCHEDULE_STORAGE_KEY = "timely.prayerSchedule.v1";

const LEAD_OPTIONS = [
  { value: 0, label: "At time" },
  { value: 5, label: "5m early" },
  { value: 10, label: "10m early" },
  { value: 15, label: "15m early" },
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toLocalDateTimeValue(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function computeNextPrayerDate(timeStr, leadMinutes = 0, dayOfWeek = null) {
  const [hh, mm] = (timeStr || "06:00").split(":").map(Number);
  const target = new Date();
  target.setSeconds(0, 0);
  target.setHours(Number.isFinite(hh) ? hh : 6, Number.isFinite(mm) ? mm : 0, 0, 0);

  if (leadMinutes > 0) {
    target.setMinutes(target.getMinutes() - leadMinutes);
  }

  const now = new Date();
  if (typeof dayOfWeek === "number") {
    const diff = (dayOfWeek - target.getDay() + 7) % 7;
    target.setDate(target.getDate() + diff);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 7);
    }
    return target;
  }

  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

function formatCountdown(targetDate) {
  const diffMs = targetDate.getTime() - Date.now();
  if (diffMs <= 0) return "Now";
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) return `In ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `In ${hrs}h ${rem}m` : `In ${hrs}h`;
}

function buildInitialSchedule() {
  const defaults = {};
  for (const tradition of PRAYER_TRADITIONS) {
    defaults[tradition.id] = {};
    for (const prayer of tradition.prayers) {
      defaults[tradition.id][prayer.id] = {
        time: prayer.defaultTime,
        leadMinutes: 0,
      };
    }
  }
  return defaults;
}

export function PrayerSection({
  reminders,
  onUpsertPrayerReminder,
  onRemovePrayerReminder,
  onScheduleAllPrayers,
}) {
  const [activeTraditionId, setActiveTraditionId] = useState(() => {
    try {
      const saved = localStorage.getItem(TRADITION_STORAGE_KEY);
      if (saved && TRADITION_MAP[saved]) return saved;
    } catch {
      // Ignore storage errors
    }
    return "islam";
  });

  const [schedule, setSchedule] = useState(() => {
    const base = buildInitialSchedule();
    try {
      const saved = localStorage.getItem(SCHEDULE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          for (const tid of Object.keys(base)) {
            if (parsed[tid] && typeof parsed[tid] === "object") {
              for (const pid of Object.keys(base[tid])) {
                if (parsed[tid][pid]) {
                  base[tid][pid] = {
                    ...base[tid][pid],
                    ...parsed[tid][pid],
                  };
                }
              }
            }
          }
        }
      }
    } catch {
      // Fallback to defaults
    }
    return base;
  });

  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(TRADITION_STORAGE_KEY, activeTraditionId);
    } catch {
      // Ignore storage errors
    }
  }, [activeTraditionId]);

  useEffect(() => {
    try {
      localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(schedule));
    } catch {
      // Ignore storage errors
    }
  }, [schedule]);

  const tradition = TRADITION_MAP[activeTraditionId] || PRAYER_TRADITIONS[0];
  const traditionSettings = schedule[tradition.id] || {};

  const activeReminderMap = useMemo(() => {
    const map = new Map();
    for (const r of reminders) {
      if (r.prayerKey && r.status !== "done") {
        map.set(r.prayerKey, r);
      }
    }
    return map;
  }, [reminders]);

  const nextPrayerInfo = useMemo(() => {
    let best = null;
    for (const prayer of tradition.prayers) {
      const cfg = traditionSettings[prayer.id] || {
        time: prayer.defaultTime,
        leadMinutes: 0,
      };
      const nextDate = computeNextPrayerDate(cfg.time, 0, prayer.dayOfWeek ?? null);
      if (!best || nextDate.getTime() < best.date.getTime()) {
        best = { prayer, date: nextDate, time: cfg.time };
      }
    }
    return best;
  }, [tradition, traditionSettings]);

  const armedCount = tradition.prayers.filter((p) =>
    activeReminderMap.has(`${tradition.id}:${p.id}`)
  ).length;

  const updatePrayerField = (prayer, patch) => {
    const current = traditionSettings[prayer.id] || {
      time: prayer.defaultTime,
      leadMinutes: 0,
    };
    const nextCfg = { ...current, ...patch };

    setSchedule((prev) => ({
      ...prev,
      [tradition.id]: {
        ...prev[tradition.id],
        [prayer.id]: nextCfg,
      },
    }));

    const prayerKey = `${tradition.id}:${prayer.id}`;
    if (activeReminderMap.has(prayerKey)) {
      const nextDate = computeNextPrayerDate(
        nextCfg.time,
        nextCfg.leadMinutes,
        prayer.dayOfWeek ?? null
      );
      onUpsertPrayerReminder({
        prayerKey,
        title: `${prayer.name} (${tradition.name})`,
        notes: `${prayer.windowNote}${
          nextCfg.leadMinutes > 0
            ? ` · Reminder ${nextCfg.leadMinutes}m before ${nextCfg.time}`
            : ` · Scheduled for ${nextCfg.time}`
        }`,
        spokenMessage: buildPrayerAlertMessage(
          prayer,
          nextCfg.time,
          nextCfg.leadMinutes
        ),
        dueAt: toLocalDateTimeValue(nextDate),
        repeat: prayer.repeat,
        priority: prayer.priority,
      });
    }
  };

  const togglePrayerReminder = (prayer) => {
    const prayerKey = `${tradition.id}:${prayer.id}`;
    if (activeReminderMap.has(prayerKey)) {
      onRemovePrayerReminder(prayerKey);
      return;
    }
    const cfg = traditionSettings[prayer.id] || {
      time: prayer.defaultTime,
      leadMinutes: 0,
    };
    const nextDate = computeNextPrayerDate(
      cfg.time,
      cfg.leadMinutes,
      prayer.dayOfWeek ?? null
    );
    onUpsertPrayerReminder({
      prayerKey,
      title: `${prayer.name} (${tradition.name})`,
      notes: `${prayer.windowNote}${
        cfg.leadMinutes > 0
          ? ` · Reminder ${cfg.leadMinutes}m before ${cfg.time}`
          : ` · Scheduled for ${cfg.time}`
      }`,
      spokenMessage: buildPrayerAlertMessage(prayer, cfg.time, cfg.leadMinutes),
      dueAt: toLocalDateTimeValue(nextDate),
      repeat: prayer.repeat,
      priority: prayer.priority,
    });
  };

  const handleScheduleAll = () => {
    const items = tradition.prayers.map((prayer) => {
      const cfg = traditionSettings[prayer.id] || {
        time: prayer.defaultTime,
        leadMinutes: 0,
      };
      const nextDate = computeNextPrayerDate(
        cfg.time,
        cfg.leadMinutes,
        prayer.dayOfWeek ?? null
      );
      return {
        prayerKey: `${tradition.id}:${prayer.id}`,
        title: `${prayer.name} (${tradition.name})`,
        notes: `${prayer.windowNote}${
          cfg.leadMinutes > 0
            ? ` · Reminder ${cfg.leadMinutes}m before ${cfg.time}`
            : ` · Scheduled for ${cfg.time}`
        }`,
        spokenMessage: buildPrayerAlertMessage(prayer, cfg.time, cfg.leadMinutes),
        dueAt: toLocalDateTimeValue(nextDate),
        repeat: prayer.repeat,
        priority: prayer.priority,
      };
    });
    onScheduleAllPrayers(items);
  };

  const allEnabled =
    armedCount === tradition.prayers.length && tradition.prayers.length > 0;

  const handleDisableAll = () => {
    for (const prayer of tradition.prayers) {
      const prayerKey = `${tradition.id}:${prayer.id}`;
      if (activeReminderMap.has(prayerKey)) {
        onRemovePrayerReminder(prayerKey);
      }
    }
  };

  const handleResetDefaults = () => {
    const resetTradition = {};
    for (const prayer of tradition.prayers) {
      resetTradition[prayer.id] = {
        time: prayer.defaultTime,
        leadMinutes: 0,
      };
    }
    setSchedule((prev) => ({
      ...prev,
      [tradition.id]: resetTradition,
    }));

    for (const prayer of tradition.prayers) {
      const prayerKey = `${tradition.id}:${prayer.id}`;
      if (activeReminderMap.has(prayerKey)) {
        const nextDate = computeNextPrayerDate(
          prayer.defaultTime,
          0,
          prayer.dayOfWeek ?? null
        );
        onUpsertPrayerReminder({
          prayerKey,
          title: `${prayer.name} (${tradition.name})`,
          notes: `${prayer.windowNote} · Scheduled for ${prayer.defaultTime}`,
          spokenMessage: buildPrayerAlertMessage(prayer, prayer.defaultTime, 0),
          dueAt: toLocalDateTimeValue(nextDate),
          repeat: prayer.repeat,
          priority: prayer.priority,
        });
      }
    }
  };

  return (
    <div className="prayer-view" aria-label="Prayer schedule">
      <header className="prayer-header">
        <div className="prayer-header__top">
          <div>
            <h1 className="prayer-header__title">Prayer Schedule</h1>
            <p className="prayer-header__subtitle">
              Configure daily prayer times according to your faith and sync them directly with Timely reminders.
            </p>
          </div>

          {nextPrayerInfo && (
            <div className="prayer-next-readout" aria-label="Next prayer">
              <div className="prayer-next-readout__value tabular-nums">
                <strong>{nextPrayerInfo.prayer.name}</strong>
                <span>{nextPrayerInfo.time}</span>
                <span className="prayer-next-readout__countdown">
                  {formatCountdown(nextPrayerInfo.date)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div
          className="prayer-tabs"
          role="tablist"
          aria-label="Religious traditions"
        >
          {PRAYER_TRADITIONS.map((item) => {
            const isActive = item.id === tradition.id;
            const itemArmed = item.prayers.filter((p) =>
              activeReminderMap.has(`${item.id}:${p.id}`)
            ).length;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`prayer-tab ${isActive ? "is-active" : ""}`}
                onClick={() => setActiveTraditionId(item.id)}
              >
                <span className="prayer-tab__name">{item.name}</span>
                <span className="prayer-tab__meta">
                  {item.audience}
                  {itemArmed > 0 ? ` · ${itemArmed} active` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <section className="prayer-panel" aria-label={`${tradition.name} prayer timetable`}>
        <div className="prayer-panel__bar">
          <div className="prayer-panel__info">
            <div className="prayer-panel__heading">
              <h2>{tradition.practiceLabel}</h2>
              <span className="prayer-panel__count tabular-nums">
                {armedCount} of {tradition.prayers.length} active
              </span>
            </div>
            <p className="prayer-panel__desc">{tradition.rhythmSummary}</p>
          </div>

          <div className="prayer-panel__actions">
            <button
              type="button"
              className="btn-secondary prayer-action-btn"
              onClick={handleResetDefaults}
              title="Restore default prayer times for this tradition"
            >
              <RotateCcw size={13} strokeWidth={2} />
              <span>Reset Times</span>
            </button>
            <button
              type="button"
              className={`${
                allEnabled ? "btn-secondary" : "btn-primary"
              } prayer-action-btn`}
              onClick={allEnabled ? handleDisableAll : handleScheduleAll}
            >
              {allEnabled ? (
                <>
                  <BellOff size={14} strokeWidth={2.2} />
                  <span>Disable All ({tradition.prayers.length})</span>
                </>
              ) : (
                <>
                  <Check size={14} strokeWidth={2.2} />
                  <span>Enable All ({tradition.prayers.length})</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="prayer-table" role="list">
          {tradition.prayers.map((prayer) => {
            const cfg = traditionSettings[prayer.id] || {
              time: prayer.defaultTime,
              leadMinutes: 0,
            };
            const prayerKey = `${tradition.id}:${prayer.id}`;
            const isArmed = activeReminderMap.has(prayerKey);
            const isNext = nextPrayerInfo?.prayer.id === prayer.id;

            return (
              <div
                key={prayer.id}
                role="listitem"
                className={`prayer-row ${isArmed ? "is-armed" : ""} ${
                  isNext ? "is-next" : ""
                }`}
              >
                <div className="prayer-row__identity">
                  <div className="prayer-row__title-line">
                    <span className="prayer-row__name">{prayer.name}</span>
                    <span className="prayer-row__native">{prayer.nativeLabel}</span>
                    {isNext && <span className="prayer-row__next-tag">Next</span>}
                  </div>
                  <p className="prayer-row__window">
                    <span>{prayer.windowNote}</span>
                    {prayer.observanceDetail && (
                      <>
                        <span className="prayer-row__sep" aria-hidden="true">·</span>
                        <span className="prayer-row__detail">{prayer.observanceDetail}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="prayer-row__controls">
                  <label className="prayer-control">
                    <span className="prayer-control__label">Time</span>
                    <input
                      type="time"
                      className="prayer-time-input tabular-nums"
                      value={cfg.time}
                      onChange={(e) =>
                        updatePrayerField(prayer, { time: e.target.value })
                      }
                      aria-label={`${prayer.name} time`}
                    />
                  </label>

                  <label className="prayer-control">
                    <span className="prayer-control__label">Notify</span>
                    <select
                      className="prayer-lead-select"
                      value={cfg.leadMinutes}
                      onChange={(e) =>
                        updatePrayerField(prayer, {
                          leadMinutes: Number(e.target.value),
                        })
                      }
                      aria-label={`${prayer.name} notification lead time`}
                    >
                      {LEAD_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <span className="prayer-cadence">
                    {prayer.repeat === "weekly" ? "Weekly · Fri" : "Daily"}
                  </span>

                  <button
                    type="button"
                    className={`prayer-toggle-btn ${
                      isArmed ? "is-active" : ""
                    }`}
                    onClick={() => togglePrayerReminder(prayer)}
                    aria-pressed={isArmed}
                  >
                    {isArmed ? (
                      <>
                        <Bell size={13} strokeWidth={2.2} />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <BellOff size={13} strokeWidth={2} />
                        <span>Schedule</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
