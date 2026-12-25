import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  Clock,
  Play,
  Plus,
  Radio,
} from "lucide-react";
import { AgentSilo } from "./AgentSilo";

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

function formatDueShort(iso) {
  if (!iso) return "No due date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "No due date";
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const timeStr = d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (isToday) return `Today, ${timeStr}`;
  const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${dateStr}, ${timeStr}`;
}

export function DashboardHero({
  reminders,
  summary,
  counts,
  agentMessage,
  onCreate,
  onQuickPreset,
  onSelectView,
  onOpenReminder,
  onToggleDone,
  onTriggerAgent,
}) {
  const [now, setNow] = useState(() => new Date());
  const [armedId, setArmedId] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);

  const upNext = useMemo(() => {
    return reminders
      .filter((r) => r.status !== "done")
      .slice()
      .sort((a, b) => {
        const ta = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
        const tb = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
        return ta - tb;
      })
      .slice(0, 5);
  }, [reminders]);

  const dateStamp = now
    .toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
    })
    .toUpperCase();
  const timeStamp = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const { greeting, phase } = getTimePhase(now);

  const tickerItems = useMemo(() => {
    const items = [
      `WELCOME TO TIMELY COMMAND — ${greeting.toUpperCase()}`,
      `PHASE: ${phase} · ${dateStamp} ${timeStamp}`,
      `STATUS: ${summary.dueToday} DUE TODAY · ${summary.overdue} OVERDUE · ${summary.high} HIGH PRIO`,
    ];

    if (upNext.length > 0) {
      upNext.forEach((item, idx) => {
        const dueLabel = formatDueShort(item.dueAt).toUpperCase();
        const prefix =
          idx === 0
            ? `NEXT #1 [${summary.nextLabel.toUpperCase()}]`
            : `UPCOMING #${idx + 1}`;
        items.push(`${prefix}: "${item.title.toUpperCase()}" (${dueLabel})`);
      });
    } else {
      items.push("UPCOMING: NO ACTIVE TARGETS");
    }

    if (agentMessage?.trim()) {
      items.push(`AGENT BRIEFING: ${agentMessage.trim().toUpperCase()}`);
    }
    items.push("UNIT-01 ON STANDBY · PRESS [N] TO SCHEDULE");
    return items;
  }, [
    greeting,
    phase,
    dateStamp,
    timeStamp,
    upNext,
    summary.nextLabel,
    summary.dueToday,
    summary.overdue,
    summary.high,
    agentMessage,
  ]);

  const statusLine =
    summary.overdue > 0
      ? `${summary.overdue} overdue and ${summary.dueToday} due today. Review priority items below.`
      : summary.dueToday > 0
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
              <button type="button" className="btn-primary" onClick={onCreate}>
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
                className="btn-secondary hero-banner__btn"
                onClick={onTriggerAgent}
              >
                <Play size={12} strokeWidth={2.2} />
                <span>Deploy Agent</span>
              </button>
            </div>
          </div>

          <div className="hero-banner__chrono" aria-label="Current time and next deadline">
            <div className="hero-banner__clock tabular-nums">{timeStamp}</div>
            <div className="hero-banner__date">
              <span>{dateStamp}</span>
              <span className="hero-banner__chrono-sep" aria-hidden="true">
                /
              </span>
              <span>{phase}</span>
            </div>
            <div className="hero-banner__telemetry tabular-nums">
              <span>Next: {summary.nextLabel}</span>
              {summary.overdue > 0 && (
                <span className="hero-banner__overdue">
                  {summary.overdue} overdue
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tokyo-Style Tactical LED Ticker Screen (Left -> Right) */}
        <div className="hero-ticker" aria-label="Live tactical telemetry feed">
          <div className="hero-ticker__matrix" aria-hidden="true" />

          <div className="hero-ticker__cap hero-ticker__cap--left">
            <span className="hero-ticker__led" aria-hidden="true" />
            <span>CH-01 // LIVE</span>
          </div>

          <div className="hero-ticker__viewport">
            <div className="hero-ticker__track">
              {[0, 1].map((dup) => (
                <div
                  key={dup}
                  className="hero-ticker__group"
                  aria-hidden={dup === 1 ? "true" : undefined}
                >
                  {tickerItems.map((text, idx) => (
                    <span key={`${dup}-${idx}`} className="hero-ticker__item">
                      <span className="hero-ticker__sep" aria-hidden="true">
                        ///
                      </span>
                      <span>{text}</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="hero-ticker__cap hero-ticker__cap--right" aria-hidden="true">
            <span>SYNC · 60HZ</span>
          </div>
        </div>
      </section>

      {/* Lower Split: Silo Bay on Bottom-Left + Quick Protocols, Queue & Briefing on Right */}
      <div className="dashboard-lower">
        <div className="dashboard-silo-bay">
          <AgentSilo />
        </div>

        <div className="dashboard-right">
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

          <section className="hero-queue" aria-label="Up next">
            <div className="hero-queue__header">
              <div className="hero-queue__title-wrap">
                <CalendarClock size={14} strokeWidth={2} />
                <h2 className="hero-queue__title">Up Next</h2>
              </div>
              <button
                type="button"
                className="hero-queue__link"
                onClick={() => onSelectView("all")}
              >
                View all ({counts.all})
              </button>
            </div>

            {upNext.length === 0 ? (
              <div className="hero-queue__empty">
                No active reminders. Press <kbd>N</kbd> or click{" "}
                <strong>New Reminder</strong> to schedule one.
              </div>
            ) : (
              <ul className="hero-queue__list">
                {upNext.map((item) => {
                  const isOverdue =
                    item.dueAt && new Date(item.dueAt).getTime() < Date.now();
                  return (
                    <li key={item.id} className="hero-queue__item">
                      <button
                        type="button"
                        className="hero-queue__check"
                        onClick={() => onToggleDone(item.id)}
                        aria-label={`Mark "${item.title}" done`}
                        title="Mark done"
                      >
                        <Check size={11} strokeWidth={2.5} />
                      </button>

                      <button
                        type="button"
                        className="hero-queue__main"
                        onClick={() => onOpenReminder(item.id)}
                      >
                        <span className="hero-queue__name">
                          {item.priority === "high" && (
                            <span
                              className="hero-queue__prio"
                              aria-label="High priority"
                            />
                          )}
                          <span>{item.title}</span>
                        </span>
                        <span className="hero-queue__meta">
                          {item.tag && (
                            <span className="hero-queue__tag">#{item.tag}</span>
                          )}
                          <span
                            className={`hero-queue__due tabular-nums ${
                              isOverdue ? "is-overdue" : ""
                            }`}
                          >
                            {formatDueShort(item.dueAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="hero-briefing">
            <div className="hero-briefing__label">
              <Radio size={13} strokeWidth={2} />
              <span>ACTIVE BRIEFING</span>
            </div>
            <p className="hero-briefing__text">{agentMessage}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
