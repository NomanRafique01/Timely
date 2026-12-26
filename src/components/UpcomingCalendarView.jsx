import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
} from "lucide-react";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function buildMonthGrid(year, month) {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(day);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

import { formatClockTime, useTimeFormat } from "../utils/timeFormat";

function formatTime12h(date, timeFormat) {
  return formatClockTime(date, timeFormat);
}

export function UpcomingCalendarView({
  reminders,
  onOpenReminder,
  onToggleDone,
  onCreateOnDate,
}) {
  const [today, setToday] = useState(() => new Date());
  const [timeFormat] = useTimeFormat();
  const [cursor, setCursor] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDay, setSelectedDay] = useState(() => today.getDate());
  const [openMenu, setOpenMenu] = useState(null); // "month" | "year" | null
  const selectorRef = useRef(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setToday((prev) =>
        prev.getFullYear() === now.getFullYear() &&
        prev.getMonth() === now.getMonth() &&
        prev.getDate() === now.getDate()
          ? prev
          : now
      );
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    function handlePointerDown(event) {
      if (selectorRef.current && !selectorRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const isCurrentMonth =
    today.getFullYear() === year && today.getMonth() === month;

  const upcomingEvents = useMemo(() => {
    const nowMs = Date.now();
    return reminders
      .filter((r) => r.status === "scheduled" && r.dueAt)
      .map((r) => ({ reminder: r, dueDate: new Date(r.dueAt) }))
      .filter(
        ({ dueDate }) =>
          !Number.isNaN(dueDate.getTime()) && dueDate.getTime() >= nowMs - 60000
      )
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }, [reminders]);

  const eventsByDay = useMemo(() => {
    const map = new Map();
    for (const ev of upcomingEvents) {
      if (
        ev.dueDate.getFullYear() === year &&
        ev.dueDate.getMonth() === month
      ) {
        const day = ev.dueDate.getDate();
        const list = map.get(day) ?? [];
        list.push(ev);
        map.set(day, list);
      }
    }
    return map;
  }, [upcomingEvents, year, month]);

  const monthEvents = useMemo(() => {
    const list = [];
    for (const [day, dayEvents] of eventsByDay.entries()) {
      for (const event of dayEvents) {
        list.push({ day, ...event });
      }
    }
    list.sort(
      (a, b) => a.day - b.day || a.dueDate.getTime() - b.dueDate.getTime()
    );
    return list;
  }, [eventsByDay]);

  const highPriorityCount = useMemo(
    () =>
      monthEvents.filter((item) => item.reminder.priority === "high").length,
    [monthEvents]
  );

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const activeDay = Math.min(Math.max(1, selectedDay), daysInMonth);
  const selectedDayEvents = eventsByDay.get(activeDay) ?? [];

  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const weekRowCount = Math.max(4, Math.ceil(cells.length / 7));

  const yearOptions = useMemo(() => {
    const baseYear = today.getFullYear();
    const list = [];
    for (let y = baseYear - 1; y <= baseYear + 5; y++) {
      list.push(y);
    }
    return list;
  }, [today]);

  const monthLabel = cursor.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const selectedDateLabel = new Date(year, month, activeDay).toLocaleDateString(
    undefined,
    {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    }
  );

  function jumpToMonth(nextYear, nextMonth, nextDay) {
    const target = new Date(nextYear, nextMonth, 1);
    const tYear = target.getFullYear();
    const tMonth = target.getMonth();
    const clampedDays = new Date(tYear, tMonth + 1, 0).getDate();
    setCursor(target);
    if (nextDay !== undefined) {
      setSelectedDay(Math.min(Math.max(1, nextDay), clampedDays));
    } else {
      setSelectedDay((prev) => Math.min(prev, clampedDays));
    }
    setOpenMenu(null);
  }

  return (
    <div className="calendar-view-root" aria-label="Upcoming Calendar">
      <header className="calendar-toolbar">
        <div className="calendar-title-block">
          <h1 className="calendar-view-title">Upcoming Calendar</h1>
          <p className="calendar-view-subtitle">
            {monthEvents.length}{" "}
            {monthEvents.length === 1 ? "reminder" : "reminders"} scheduled in{" "}
            {monthLabel}
            {highPriorityCount > 0
              ? ` · ${highPriorityCount} high priority`
              : ""}
          </p>
        </div>

        <div className="calendar-controls" ref={selectorRef}>
          <button
            type="button"
            className="calendar-nav-btn"
            aria-label="Previous month"
            onClick={() => jumpToMonth(year, month - 1)}
          >
            <ChevronLeft size={16} strokeWidth={2} />
          </button>

          <div className="calendar-dropdown-wrap">
            <button
              type="button"
              className={`calendar-picker-btn ${
                openMenu === "month" ? "is-open" : ""
              }`}
              aria-haspopup="listbox"
              aria-expanded={openMenu === "month"}
              onClick={() =>
                setOpenMenu((prev) => (prev === "month" ? null : "month"))
              }
            >
              <span>{MONTH_NAMES[month]}</span>
              <ChevronDown size={14} strokeWidth={2} />
            </button>
            {openMenu === "month" && (
              <ul
                className="calendar-dropdown-menu"
                role="listbox"
                aria-label="Select month"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <li key={name}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={idx === month}
                      className={`calendar-dropdown-item ${
                        idx === month ? "is-selected" : ""
                      }`}
                      onClick={() => jumpToMonth(year, idx)}
                    >
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="calendar-dropdown-wrap">
            <button
              type="button"
              className={`calendar-picker-btn ${
                openMenu === "year" ? "is-open" : ""
              }`}
              aria-haspopup="listbox"
              aria-expanded={openMenu === "year"}
              onClick={() =>
                setOpenMenu((prev) => (prev === "year" ? null : "year"))
              }
            >
              <span>{year}</span>
              <ChevronDown size={14} strokeWidth={2} />
            </button>
            {openMenu === "year" && (
              <ul
                className="calendar-dropdown-menu is-year-menu"
                role="listbox"
                aria-label="Select year"
              >
                {yearOptions.map((y) => (
                  <li key={y}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={y === year}
                      className={`calendar-dropdown-item ${
                        y === year ? "is-selected" : ""
                      }`}
                      onClick={() => jumpToMonth(y, month)}
                    >
                      {y}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            className="btn-secondary calendar-today-btn"
            onClick={() =>
              jumpToMonth(today.getFullYear(), today.getMonth(), today.getDate())
            }
          >
            Today
          </button>

          <button
            type="button"
            className="calendar-nav-btn"
            aria-label="Next month"
            onClick={() => jumpToMonth(year, month + 1)}
          >
            <ChevronRight size={16} strokeWidth={2} />
          </button>
        </div>
      </header>

      <div className="calendar-layout">
        <section
          className="calendar-panel"
          aria-label={`Calendar for ${monthLabel}`}
        >
          <div className="calendar-weekdays">
            {WEEKDAYS.map((day) => (
              <div key={day} className="calendar-weekday">
                {day}
              </div>
            ))}
          </div>

          <div
            className="calendar-grid"
            style={{
              gridTemplateRows: `repeat(${weekRowCount}, minmax(96px, 1fr))`,
            }}
          >
            {cells.map((day, idx) => {
              if (day === null) {
                return (
                  <div key={`empty-${idx}`} className="calendar-cell is-empty" />
                );
              }
              const dayEvents = eventsByDay.get(day) ?? [];
              const isToday = isCurrentMonth && today.getDate() === day;
              const isSelected = activeDay === day;
              const hasHigh = dayEvents.some(
                (ev) => ev.reminder.priority === "high"
              );

              return (
                <div
                  key={day}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDay(day)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setSelectedDay(day);
                    onCreateOnDate?.(new Date(year, month, day));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedDay(day);
                    }
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${MONTH_NAMES[month]} ${day}, ${year}: ${dayEvents.length} reminders`}
                  className={`calendar-cell ${isToday ? "is-today" : ""} ${
                    isSelected ? "is-selected" : ""
                  } ${dayEvents.length > 0 ? "has-events" : ""}`}
                >
                  <div className="calendar-cell-top">
                    <span className="calendar-day-num">{day}</span>
                    {dayEvents.length > 0 && (
                      <span
                        className={`calendar-count-badge tabular-nums ${
                          hasHigh ? "is-high" : ""
                        }`}
                      >
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div
                    className={`calendar-cell-events ${
                      dayEvents.length > 2 ? "is-scrollable" : ""
                    }`}
                  >
                    {dayEvents.map(({ reminder, dueDate }) => (
                      <span
                        key={reminder.id}
                        className={`calendar-event ${
                          reminder.priority === "high" ? "is-high" : ""
                        }`}
                        title={`${formatTime12h(dueDate)} · ${reminder.title}`}
                      >
                        <Bell size={10} strokeWidth={2.2} />
                        <span className="calendar-event-text">
                          {formatTime12h(dueDate)} {reminder.title}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside
          className="calendar-inspector"
          aria-label="Selected day details"
        >
          <div className="calendar-inspector-header">
            <div>
              <h2>{selectedDateLabel}</h2>
              <p className="calendar-inspector-sub">
                {selectedDayEvents.length === 0
                  ? "No upcoming reminders on this date."
                  : `${selectedDayEvents.length} ${
                      selectedDayEvents.length === 1 ? "reminder" : "reminders"
                    } scheduled`}
              </p>
            </div>
          </div>

          {selectedDayEvents.length > 0 && (
            <ul className="calendar-detail-list">
              {selectedDayEvents.map(({ reminder, dueDate }) => (
                <li key={reminder.id} className="calendar-detail-card">
                  <div className="calendar-detail-top">
                    <div className="calendar-detail-identity">
                      <span className="calendar-detail-icon">
                        <Clock size={15} strokeWidth={2} />
                      </span>
                      <div className="calendar-detail-copy">
                        <div className="calendar-detail-title">
                          <strong>{reminder.title}</strong>
                          {reminder.priority === "high" && (
                            <span className="calendar-prio-pill">High</span>
                          )}
                        </div>
                        <div className="calendar-detail-meta tabular-nums">
                          {formatTime12h(dueDate)}
                          {reminder.tag ? ` · #${reminder.tag}` : ""}
                          {reminder.repeat && reminder.repeat !== "none"
                            ? ` · ${reminder.repeat}`
                            : ""}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="calendar-detail-actions">
                    <button
                      type="button"
                      className="btn-secondary calendar-detail-btn"
                      onClick={() => onOpenReminder?.(reminder.id)}
                    >
                      <Pencil size={12} strokeWidth={2} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary calendar-detail-btn"
                      onClick={() => onToggleDone?.(reminder.id)}
                    >
                      <CheckCircle2 size={12} strokeWidth={2} />
                      <span>Complete</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="calendar-month-agenda">
            <h3>
              All in {MONTH_NAMES[month]} ({monthEvents.length})
            </h3>
            {monthEvents.length === 0 ? (
              <p className="calendar-agenda-empty">
                No upcoming reminders scheduled in {monthLabel}.
              </p>
            ) : (
              <ul className="calendar-agenda-list">
                {monthEvents.map(({ day, reminder, dueDate }) => (
                  <li key={reminder.id}>
                    <button
                      type="button"
                      className={`calendar-agenda-row ${
                        day === activeDay ? "is-active" : ""
                      }`}
                      onClick={() => setSelectedDay(day)}
                    >
                      <span className="calendar-agenda-day tabular-nums">
                        {MONTH_NAMES[month].slice(0, 3)} {day}
                      </span>
                      <span className="calendar-agenda-time tabular-nums">
                        {formatTime12h(dueDate)}
                      </span>
                      <span className="calendar-agenda-label">
                        {reminder.title}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
