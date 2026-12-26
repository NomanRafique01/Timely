import { useEffect, useMemo, useState } from "react";
import { Bell, BellOff, Droplets, Minus, Plus, RotateCcw } from "lucide-react";

export const WATER_STORAGE_KEY = "timely.water.v1";

const INTERVAL_OPTIONS = [
  { value: 30, label: "Every 30 min" },
  { value: 45, label: "Every 45 min" },
  { value: 60, label: "Every 1 hour" },
  { value: 90, label: "Every 90 min" },
  { value: 120, label: "Every 2 hours" },
];

const GOAL_OPTIONS = [6, 8, 10, 12];

function getTodayKey() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatWaterTime12h(date = new Date()) {
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function buildWaterAlertMessage(waterState) {
  const count = waterState?.count ?? 0;
  const goal = waterState?.goal ?? 8;

  if (count >= goal) {
    const goalMessages = [
      `Hydration goal complete (${count} of ${goal} glasses). Keep sipping steadily.`,
      `Target reached — ${count} of ${goal} glasses logged today. Great consistency.`,
      `Daily hydration goal hit. Stay refreshed with a light sip whenever you need it.`,
    ];
    return goalMessages[Math.floor(Math.random() * goalMessages.length)];
  }

  const remaining = goal - count;
  const variants = [
    `Hydration check — drink a glass of water to stay sharp and focused.`,
    `Water break — you're at ${count} of ${goal} glasses today, with ${remaining} left to go.`,
    `Time to hydrate — step back for a moment and finish a fresh glass of water.`,
    `Quick wellness check — grab a glass of water and reset your focus.`,
    `Stay hydrated — ${remaining} ${remaining === 1 ? "glass" : "glasses"} left to reach your daily goal.`,
    `Hydration reminder — take a brief pause and drink a full glass of water.`,
    `Refuel check — keep your energy steady with a glass of water right now.`,
    `Water alert — ${count} of ${goal} glasses complete. Take a sip and stay locked in.`,
    `Desk check — rest your eyes for a second and drink some water.`,
    `Hydration briefing — steady water intake keeps you sharp. Time for glass number ${count + 1}.`,
  ];
  return variants[Math.floor(Math.random() * variants.length)];
}

export function loadInitialWaterState() {
  const today = getTodayKey();
  const defaults = {
    date: today,
    count: 0,
    goal: 8,
    enabled: false,
    intervalMinutes: 60,
    startTime: "08:00",
    endTime: "22:00",
    lastTriggeredAt: 0,
    logs: [],
  };

  try {
    const saved = localStorage.getItem(WATER_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object") {
        const isSameDay = parsed.date === today;
        return {
          ...defaults,
          ...parsed,
          date: today,
          count: isSameDay ? parsed.count ?? 0 : 0,
          logs: isSameDay && Array.isArray(parsed.logs) ? parsed.logs : [],
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

function formatNextAlert(waterState) {
  if (!waterState.enabled) return "Reminders paused";
  const intervalMs = (waterState.intervalMinutes || 60) * 60 * 1000;
  const base = waterState.lastTriggeredAt || Date.now();
  const nextMs = base + intervalMs;
  const diffMins = Math.max(1, Math.round((nextMs - Date.now()) / 60000));
  if (diffMins < 60) return `Next alert in ${diffMins}m`;
  const hrs = Math.floor(diffMins / 60);
  const rem = diffMins % 60;
  return rem > 0 ? `Next alert in ${hrs}h ${rem}m` : `Next alert in ${hrs}h`;
}

export function WaterSection({ waterState, onUpdateWater }) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  const progressPct = Math.min(
    100,
    Math.round((waterState.count / Math.max(1, waterState.goal)) * 100)
  );
  const totalMl = waterState.count * 250;
  const goalMl = waterState.goal * 250;

  const addGlass = () => {
    const now = new Date();
    const entry = {
      id: `w-${Date.now()}`,
      time: formatWaterTime12h(now),
      amountMl: 250,
    };
    onUpdateWater({
      count: waterState.count + 1,
      logs: [entry, ...(waterState.logs || [])].slice(0, 24),
    });
  };

  const removeGlass = () => {
    if (waterState.count <= 0) return;
    onUpdateWater({
      count: waterState.count - 1,
      logs: (waterState.logs || []).slice(1),
    });
  };

  const resetDay = () => {
    onUpdateWater({
      count: 0,
      logs: [],
    });
  };

  const toggleEnabled = () => {
    const nextEnabled = !waterState.enabled;
    onUpdateWater({
      enabled: nextEnabled,
      lastTriggeredAt: nextEnabled ? Date.now() : waterState.lastTriggeredAt,
    });
  };

  const previewMessage = useMemo(
    () => buildWaterAlertMessage(waterState),
    [waterState.count, waterState.goal]
  );

  return (
    <section className="archive-view" aria-label="Water Reminder System">
      <header className="archive-header">
        <div className="archive-header__copy">
          <div className="archive-header__title-row">
            <h1 className="archive-header__title">Water Reminder</h1>
            <span className="archive-header__count tabular-nums">
              {waterState.count} / {waterState.goal} glasses
            </span>
          </div>
          <p className="archive-header__subtitle">
            Track daily hydration and schedule automated spoken agent water alerts.
          </p>
        </div>

        <button
          type="button"
          className={`prayer-toggle-btn ${waterState.enabled ? "is-active" : ""}`}
          onClick={toggleEnabled}
          aria-pressed={waterState.enabled}
        >
          {waterState.enabled ? (
            <>
              <Bell size={15} strokeWidth={2.2} />
              <span>Active</span>
            </>
          ) : (
            <>
              <BellOff size={15} strokeWidth={2} />
              <span>Paused</span>
            </>
          )}
        </button>
      </header>

      <div className="archive-body water-body">
        <div className="water-grid">
          {/* Daily Hydration Tracker Card */}
          <div className="water-card">
            <div className="water-card__top">
              <div className="water-card__heading">
                <Droplets size={18} strokeWidth={2} />
                <h2>Daily Hydration</h2>
              </div>
              <span className="water-card__ml tabular-nums">
                {totalMl} / {goalMl} ml ({progressPct}%)
              </span>
            </div>

            <div className="water-progress-track" aria-hidden="true">
              <div
                className="water-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="water-glasses-row" aria-label="Glasses today">
              {Array.from({ length: waterState.goal }).map((_, idx) => (
                <span
                  key={idx}
                  className={`water-glass-pip ${
                    idx < waterState.count ? "is-filled" : ""
                  }`}
                />
              ))}
            </div>

            <div className="water-controls-row">
              <div className="water-step-btns">
                <button
                  type="button"
                  className="btn-secondary water-step-btn"
                  onClick={removeGlass}
                  disabled={waterState.count <= 0}
                  aria-label="Remove one glass"
                >
                  <Minus size={15} strokeWidth={2.2} />
                  <span>1 Glass</span>
                </button>
                <button
                  type="button"
                  className="btn-primary water-step-btn"
                  onClick={addGlass}
                >
                  <Plus size={15} strokeWidth={2.2} />
                  <span>Log Glass (250 ml)</span>
                </button>
              </div>

              <button
                type="button"
                className="btn-secondary water-reset-btn"
                onClick={resetDay}
                disabled={waterState.count === 0}
              >
                <RotateCcw size={14} strokeWidth={2} />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Automated Reminder Schedule Card */}
          <div className="water-card">
            <div className="water-card__top">
              <div className="water-card__heading">
                <Bell size={18} strokeWidth={2} />
                <h2>Agent Alert Schedule</h2>
              </div>
              <span className="water-card__status tabular-nums">
                {formatNextAlert(waterState)}
              </span>
            </div>

            <div className="water-settings-grid">
              <label className="field-group">
                <span className="field-label">Reminder Interval</span>
                <select
                  className="field-input"
                  value={waterState.intervalMinutes}
                  onChange={(e) =>
                    onUpdateWater({ intervalMinutes: Number(e.target.value) })
                  }
                >
                  {INTERVAL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-group">
                <span className="field-label">Daily Goal</span>
                <select
                  className="field-input"
                  value={waterState.goal}
                  onChange={(e) =>
                    onUpdateWater({ goal: Number(e.target.value) })
                  }
                >
                  {GOAL_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g} glasses ({g * 250} ml)
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-group">
                <span className="field-label">Active From</span>
                <input
                  type="time"
                  className="field-input tabular-nums"
                  value={waterState.startTime}
                  onChange={(e) => onUpdateWater({ startTime: e.target.value })}
                />
              </label>

              <label className="field-group">
                <span className="field-label">Active Until</span>
                <input
                  type="time"
                  className="field-input tabular-nums"
                  value={waterState.endTime}
                  onChange={(e) => onUpdateWater({ endTime: e.target.value })}
                />
              </label>
            </div>

            <div className="setter-message-preview" aria-live="polite">
              <span className="setter-message-preview__tag">Agent Alert</span>
              <span className="setter-message-preview__text">
                “{previewMessage}”
              </span>
            </div>
          </div>
        </div>

        {/* Today's Hydration Log */}
        <div className="water-log-panel">
          <div className="water-log-header">
            <h3>Today's Log</h3>
            <span className="water-log-count tabular-nums">
              {waterState.logs?.length || 0} entries
            </span>
          </div>
          {!waterState.logs || waterState.logs.length === 0 ? (
            <p className="water-log-empty">
              No glasses logged today yet. Click “Log Glass” above whenever you drink water.
            </p>
          ) : (
            <ul className="water-log-list">
              {waterState.logs.map((entry) => (
                <li key={entry.id} className="water-log-item tabular-nums">
                  <Droplets size={14} strokeWidth={2} />
                  <span>{entry.time}</span>
                  <span className="water-log-amt">+{entry.amountMl} ml</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
