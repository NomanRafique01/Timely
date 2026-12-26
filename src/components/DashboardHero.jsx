import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  Clock,
  Compass,
  Droplets,
  ListTodo,
  Plus,
} from "lucide-react";
import { AgentSilo } from "./AgentSilo";
import { formatClockTime, useTimeFormat } from "../utils/timeFormat";

const QUICK_PROTOCOLS = [
  {
    id: "prayer",
    title: "Prayer Reminder",
    cadence: "Daily",
    offsetLabel: "+30m",
    offsetMinutes: 30,
    tag: "Faith",
    priority: "high",
    repeat: "daily",
    notes: "Scheduled daily prayer reminder.",
  },
  {
    id: "focus",
    title: "Focus Sprint",
    cadence: "Deep Work",
    offsetLabel: "+25m",
    offsetMinutes: 25,
    tag: "Work",
    priority: "high",
    repeat: "none",
    notes: "25-minute distraction-free work block.",
  },
  {
    id: "hydrate",
    title: "Hydration Check",
    cadence: "Health",
    offsetLabel: "+45m",
    offsetMinutes: 45,
    tag: "Health",
    priority: "normal",
    repeat: "daily",
    notes: "Drink water and reset posture.",
  },
  {
    id: "debrief",
    title: "Daily Debrief",
    cadence: "Review",
    offsetLabel: "+3h",
    offsetMinutes: 180,
    tag: "Admin",
    priority: "normal",
    repeat: "daily",
    notes: "Review completed tasks and tomorrow's priorities.",
  },
];

function getTimePhase(date) {
  const mins = date.getHours() * 60 + date.getMinutes();

  if (mins < 60) return { greeting: "Midnight", phase: "MIDNIGHT" };
  if (mins < 240) return { greeting: "Late night", phase: "LATE NIGHT" };
  if (mins < 360) return { greeting: "Dawn", phase: "DAWN" };
  if (mins < 690) return { greeting: "Good morning", phase: "MORNING" };
  if (mins < 780) return { greeting: "Noon", phase: "NOON" };
  if (mins < 1020) return { greeting: "Good afternoon", phase: "AFTERNOON" };
  if (mins < 1110) return { greeting: "Dusk", phase: "DUSK" };
  if (mins < 1260) return { greeting: "Good evening", phase: "EVENING" };
  return { greeting: "Good night", phase: "NIGHT" };
}

function formatDueShort(iso, timeFormat) {
  if (!iso) return "No due date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "No due date";
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const timeStr = formatClockTime(d, timeFormat, { padHour: true });
  if (isToday) return `Today, ${timeStr}`;
  const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${dateStr}, ${timeStr}`;
}

function LiveClock({ timeFormat }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timerId = null;

    const start = () => {
      if (timerId !== null) return;
      setNow(new Date());
      timerId = window.setInterval(() => setNow(new Date()), 1000);
    };

    const stop = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const timeStamp = formatClockTime(now, timeFormat, {
    showSeconds: true,
    padHour: true,
  });

  return <div className="hero-banner__clock tabular-nums">{timeStamp}</div>;
}

export function DashboardHero({
  summary,
  counts,
  waterState,
  onCreate,
  onQuickPreset,
  onSelectView,
  onTriggerAgent,
}) {
  const [now, setNow] = useState(() => new Date());
  const [armedId, setArmedId] = useState(null);
  const [timeFormat, toggleTimeFormat] = useTimeFormat();

  useEffect(() => {
    let id = null;
    const start = () => {
      if (id !== null) return;
      setNow(new Date());
      id = window.setInterval(() => setNow(new Date()), 60000);
    };
    const stop = () => {
      if (id !== null) {
        window.clearInterval(id);
        id = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const dateStamp = now
    .toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
    })
    .toUpperCase();

  const { greeting, phase } = getTimePhase(now);

  const todoStats = useMemo(() => {
    try {
      const raw = localStorage.getItem("timely.todos.v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const active = parsed.filter((t) => !t.done).length;
          return { active, total: parsed.length };
        }
      }
    } catch {
      // Ignore storage errors
    }
    return { active: 0, total: 0 };
  }, [counts.all]);

  const statusLine =
    summary.dueToday > 0
      ? `${summary.dueToday} ${
          summary.dueToday === 1 ? "reminder" : "reminders"
        } scheduled for today. Systems nominal.`
      : "No urgent deadlines right now. Schedule is clear.";

  return (
    <div className="dashboard-layout" aria-label="Dashboard">
      {/* Full-Width Top Hero Header */}
      <section className="hero-banner" aria-label="Command briefing">
        <svg
          className="hero-banner__schematic"
          viewBox="0 0 420 180"
          preserveAspectRatio="xMaxYMid slice"
          aria-hidden="true"
        >
          <path
            d="M 100 0 L 146 46 L 285 46 L 325 86 L 420 86"
            className="hero-sch__line"
          />
          <path
            d="M 140 0 L 178 38 L 292 38 L 334 80 L 420 80"
            className="hero-sch__line hero-sch__line--faint"
          />
          <path
            d="M 190 180 L 235 135 L 348 135 L 420 135"
            className="hero-sch__line hero-sch__line--faint"
          />
          <path
            d="M 264 0 L 264 26 L 306 68 L 420 68"
            className="hero-sch__line hero-sch__line--dashed"
          />
          <path
            d="M 320 180 L 352 148 L 420 148"
            className="hero-sch__line hero-sch__line--dashed"
          />
          <circle cx="146" cy="46" r="2.2" className="hero-sch__node" />
          <circle cx="285" cy="46" r="2.2" className="hero-sch__node" />
          <circle cx="325" cy="86" r="2.5" className="hero-sch__node" />
          <circle cx="235" cy="135" r="2.2" className="hero-sch__node" />
          <circle cx="352" cy="148" r="2" className="hero-sch__node" />
        </svg>

        <div className="hero-banner__inner">
          <div className="hero-banner__copy">
            <h1 className="hero-banner__title">
              {greeting}. Stay ahead of every deadline.
            </h1>
            <p className="hero-banner__subtitle">{statusLine}</p>

            <div className="hero-banner__actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => onCreate?.()}
              >
                <Plus size={15} strokeWidth={2.2} />
                <span>New Reminder</span>
              </button>
              <button
                type="button"
                className="btn-secondary hero-banner__btn"
                onClick={() => onSelectView("all")}
              >
                <span>View All ({counts.all})</span>
              </button>
              <button
                type="button"
                className="btn-secondary hero-banner__btn hero-time-toggle tabular-nums"
                onClick={toggleTimeFormat}
                aria-pressed={timeFormat === "24h"}
                aria-label={
                  timeFormat === "12h"
                    ? "Switch to 24-hour time format"
                    : "Switch to 12-hour time format"
                }
                title={
                  timeFormat === "12h"
                    ? "Switch app to 24-hour time"
                    : "Switch app to 12-hour time"
                }
              >
                <Clock size={14} strokeWidth={2.1} />
                <span>{timeFormat === "12h" ? "24H" : "12H"}</span>
              </button>
            </div>
          </div>

          <div className="hero-banner__chrono" aria-label="Current time and next deadline">
            <LiveClock timeFormat={timeFormat} />
            <div className="hero-banner__date">
              <span>{dateStamp}</span>
              <span className="hero-banner__chrono-sep" aria-hidden="true">
                /
              </span>
              <span>{phase}</span>
            </div>
            <div className="hero-banner__telemetry tabular-nums">
              <span>Next: {summary.nextLabel}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Lower Split: Silo Bay on Left + Dynamic Section Cards & Quick Protocols on Right */}
      <div className="dashboard-lower">
        <div className="dashboard-silo-bay">
          <AgentSilo />
        </div>

        <div className="dashboard-right">
          {/* Dynamic Section Overview Cards */}
          <section className="hero-sections-grid" aria-label="Sections overview">
            <button
              type="button"
              className="section-card"
              onClick={() => onSelectView("todo")}
            >
              <div className="section-card__top">
                <ListTodo size={16} strokeWidth={2} />
                <span className="section-card__value tabular-nums">
                  {todoStats.active}
                </span>
              </div>
              <div className="section-card__title">To-Do List</div>
              <div className="section-card__meta">
                {todoStats.total === 0
                  ? "No tasks yet"
                  : `${todoStats.active} active · ${todoStats.total} total`}
              </div>
            </button>

            <button
              type="button"
              className="section-card"
              onClick={() => onSelectView("water")}
            >
              <div className="section-card__top">
                <Droplets size={16} strokeWidth={2} />
                <span className="section-card__value tabular-nums">
                  {waterState?.count ?? 0}/{waterState?.goal ?? 8}
                </span>
              </div>
              <div className="section-card__title">Water</div>
              <div className="section-card__meta">
                {waterState?.enabled ? "Alerts active" : "Glasses today"}
              </div>
            </button>

            <button
              type="button"
              className="section-card"
              onClick={() => onSelectView("prayers")}
            >
              <div className="section-card__top">
                <Compass size={16} strokeWidth={2} />
                <span className="section-card__value tabular-nums">
                  {counts.prayers ?? 0}
                </span>
              </div>
              <div className="section-card__title">Prayers</div>
              <div className="section-card__meta">
                {(counts.prayers ?? 0) > 0
                  ? "Schedules active"
                  : "Configure times"}
              </div>
            </button>

            <button
              type="button"
              className="section-card"
              onClick={() => onSelectView("upcoming")}
            >
              <div className="section-card__top">
                <CalendarDays size={16} strokeWidth={2} />
                <span className="section-card__value tabular-nums">
                  {counts.upcoming}
                </span>
              </div>
              <div className="section-card__title">Upcoming</div>
              <div className="section-card__meta">
                {counts.upcoming === 1 ? "1 scheduled" : `${counts.upcoming} scheduled`}
              </div>
            </button>
          </section>

          {/* Quick Schedule Cards */}
          <section className="hero-protocols" aria-label="Quick protocols">
            <div className="hero-protocols__header">
              <div className="hero-queue__title-wrap">
                <Clock size={14} strokeWidth={2} />
                <h2 className="hero-queue__title">Quick Protocols</h2>
              </div>
              <span className="hero-protocols__hint">One-click schedule</span>
            </div>

            <div className="hero-protocols__grid">
              {QUICK_PROTOCOLS.map((preset) => {
                const isArmed = armedId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`protocol-card ${isArmed ? "is-armed" : ""}`}
                    aria-pressed={isArmed}
                    onClick={() => {
                      onQuickPreset?.(preset);
                      setArmedId(preset.id);
                      setTimeout(() => {
                        setArmedId((cur) => (cur === preset.id ? null : cur));
                      }, 1600);
                    }}
                  >
                    <div className="protocol-card__row">
                      <span className="protocol-card__title">{preset.title}</span>
                      <span className="protocol-card__offset tabular-nums">
                        {isArmed ? (
                          <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                        ) : (
                          preset.offsetLabel
                        )}
                      </span>
                    </div>

                    <div className="protocol-card__meta">
                      <span className="protocol-card__cadence">
                        {isArmed ? "Scheduled" : preset.cadence}
                      </span>
                      <span className="protocol-card__tag">
                        {isArmed ? `In ${preset.offsetLabel.slice(1)}` : preset.tag}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Lightweight Architectural Schematic Pad filling remaining space */}
          <div className="hero-schematic-pad" aria-hidden="true">
            <svg
              className="hero-schematic-pad__svg"
              viewBox="0 0 800 180"
              preserveAspectRatio="xMidYMid slice"
            >
              <path
                d="M 0 130 L 140 130 L 185 85 L 360 85 L 405 130 L 800 130"
                className="hero-sch__line"
              />
              <path
                d="M 40 155 L 155 155 L 200 110 L 345 110 L 390 155 L 660 155 L 705 110 L 800 110"
                className="hero-sch__line hero-sch__line--faint"
              />
              <path
                d="M 240 0 L 240 48 L 275 85"
                className="hero-sch__line hero-sch__line--dashed"
              />
              <path
                d="M 540 180 L 540 148 L 570 130"
                className="hero-sch__line hero-sch__line--dashed"
              />
              <circle cx="185" cy="85" r="2.5" className="hero-sch__node" />
              <circle cx="360" cy="85" r="2.5" className="hero-sch__node" />
              <circle cx="275" cy="85" r="2" className="hero-sch__node" />
              <circle cx="570" cy="130" r="2.5" className="hero-sch__node" />
              <circle cx="705" cy="110" r="2" className="hero-sch__node" />
            </svg>

            <div className="hero-schematic-pad__meta tabular-nums">
              <span>{phase}</span>
              <span className="hero-schematic-pad__dot" />
              <span>{counts.all} ACTIVE</span>
              <span className="hero-schematic-pad__dot" />
              <span>{counts.done} COMPLETED</span>
            </div>
          </div>

          <footer className="hero-hotkeys-footer" aria-label="Keyboard shortcuts">
            <span className="hero-hotkeys-footer__label">Shortcuts</span>
            <div className="hero-hotkeys-footer__list">
              <span className="hero-hotkey-item">
                <kbd>Alt + R</kbd>
                <span>Quick Reminder</span>
              </span>
              <span className="hero-hotkey-item">
                <kbd>Alt + L</kbd>
                <span>Quick To-Do</span>
              </span>
              <span className="hero-hotkey-item">
                <kbd>N</kbd>
                <span>New Reminder</span>
              </span>
              <span className="hero-hotkey-item">
                <kbd>Ctrl + K</kbd>
                <span>Search</span>
              </span>
              <span className="hero-hotkey-item">
                <kbd>J / K</kbd>
                <span>Navigate</span>
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
