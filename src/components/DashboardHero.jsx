import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Check,
  Play,
  Plus,
  Radio,
} from "lucide-react";
import { AgentSilo } from "./AgentSilo";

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
  onSelectView,
  onOpenReminder,
  onToggleDone,
  onTriggerAgent,
}) {
  const [now, setNow] = useState(() => new Date());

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

  const statusLine =
    summary.overdue > 0
      ? `${summary.overdue} overdue and ${summary.dueToday} due today — review priority items below.`
      : summary.dueToday > 0
      ? `${summary.dueToday} ${
          summary.dueToday === 1 ? "reminder" : "reminders"
        } scheduled for today. Systems nominal.`
      : "No urgent deadlines right now. Schedule is clear.";

  return (
    <div className="dashboard-layout" aria-label="Dashboard">
      {/* Full-Width Top Hero Banner (Starts at very top) */}
      <section className="hero-banner" aria-label="Command briefing">
        <div className="hero-banner__grid" aria-hidden="true" />

        {/* Thin Tactical / Military Schematic Wires on Right Side */}
        <svg
          className="hero-banner__schematic"
          viewBox="0 0 420 180"
          preserveAspectRatio="xMaxYMid slice"
          aria-hidden="true"
        >
          {/* Thin angled conduit traces */}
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

          {/* Junction nodes */}
          <circle cx="146" cy="46" r="2.2" className="hero-sch__node" />
          <circle cx="285" cy="46" r="2.2" className="hero-sch__node" />
          <circle cx="325" cy="86" r="2.5" className="hero-sch__node" />
          <circle cx="235" cy="135" r="2.2" className="hero-sch__node" />
          <circle cx="352" cy="148" r="2" className="hero-sch__node" />

          {/* Tactical reticle & inner ring */}
          <circle cx="364" cy="44" r="18" className="hero-sch__ring" />
          <circle cx="364" cy="44" r="7" className="hero-sch__line hero-sch__line--faint" />
          <line x1="364" y1="20" x2="364" y2="29" className="hero-sch__line" />
          <line x1="364" y1="59" x2="364" y2="68" className="hero-sch__line" />
          <line x1="340" y1="44" x2="349" y2="44" className="hero-sch__line" />
          <line x1="379" y1="44" x2="388" y2="44" className="hero-sch__line" />

          {/* Right edge rangefinder ticks */}
          <line x1="410" y1="20" x2="420" y2="20" className="hero-sch__line" />
          <line x1="414" y1="32" x2="420" y2="32" className="hero-sch__line hero-sch__line--faint" />
          <line x1="414" y1="44" x2="420" y2="44" className="hero-sch__line hero-sch__line--faint" />
          <line x1="410" y1="56" x2="420" y2="56" className="hero-sch__line" />
          <line x1="414" y1="100" x2="420" y2="100" className="hero-sch__line hero-sch__line--faint" />
          <line x1="410" y1="114" x2="420" y2="114" className="hero-sch__line" />
        </svg>

        <div className="hero-banner__inner">
          <div className="hero-banner__copy">
            <div className="hero-banner__eyebrow">
              <span className="hero-banner__dot" aria-hidden="true" />
              <span>TIMELY WORKSTATION</span>
              <span className="hero-banner__sep" aria-hidden="true">
                /
              </span>
              <span className="tabular-nums">
                {dateStamp} · {timeStamp}
              </span>
            </div>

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
                <span>All Reminders ({counts.all})</span>
                <ArrowRight size={13} strokeWidth={2} />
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

          <div className="hero-banner__tag" aria-hidden="true">
            <span>{phase}</span>
            <span className="hero-banner__tag-sep">·</span>
            <span>NOMINAL</span>
          </div>
        </div>

        {/* Flush 4-Cell Telemetry Strip */}
        <div className="hero-metrics" aria-label="Key metrics">
          <button
            type="button"
            className="hero-metric"
            onClick={() => onSelectView("today")}
          >
            <span className="hero-metric__label">Due today</span>
            <span className="hero-metric__value tabular-nums">
              {summary.dueToday}
            </span>
          </button>
          <button
            type="button"
            className="hero-metric"
            onClick={() => onSelectView("all")}
          >
            <span className="hero-metric__label">Overdue</span>
            <span
              className={`hero-metric__value tabular-nums ${
                summary.overdue > 0 ? "is-alert" : ""
              }`}
            >
              {summary.overdue}
            </span>
          </button>
          <button
            type="button"
            className="hero-metric"
            onClick={() => onSelectView("all")}
          >
            <span className="hero-metric__label">High priority</span>
            <span className="hero-metric__value tabular-nums">
              {summary.high}
            </span>
          </button>
          <div className="hero-metric hero-metric--static">
            <span className="hero-metric__label">Next reminder</span>
            <span className="hero-metric__value tabular-nums">
              {summary.nextLabel}
            </span>
          </div>
        </div>
      </section>

      {/* Lower Split: Silo Bay on Bottom-Left + Wrapped Queue & Briefing on Right */}
      <div className="dashboard-lower">
        <div className="dashboard-silo-bay">
          <AgentSilo />
        </div>

        <div className="dashboard-right">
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
