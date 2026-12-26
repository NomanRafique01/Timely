import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { formatClockTime, useTimeFormat } from "../utils/timeFormat";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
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

function pad2(n) {
  return String(n).padStart(2, "0");
}

function parseDueAt(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function formatDisplayValue(value, timeFormat) {
  const d = parseDueAt(value);
  if (!d) return "Select date & time...";
  const month = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  const year = d.getFullYear();
  return `${month}/${day}/${year} ${formatClockTime(d, timeFormat, { padHour: true })}`;
}

function buildMonthCells(year, month) {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  return cells;
}

export function SmoothDateTimePicker({ id, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [timeFormat] = useTimeFormat();
  const wrapRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const selectedMonthRef = useRef(null);

  const selectedDate = useMemo(() => parseDueAt(value) || new Date(), [value]);

  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth();
  const selectedDay = selectedDate.getDate();
  const hours24 = selectedDate.getHours();
  const minutes = selectedDate.getMinutes();
  const isPM = hours24 >= 12;
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  // Build a continuous 18-month range (-3 months to +14 months around today)
  // so users can smoothly scroll up and down through months.
  const monthsList = useMemo(() => {
    const now = new Date();
    const baseYear = now.getFullYear();
    const baseMonth = now.getMonth();
    const list = [];
    for (let offset = -3; offset <= 14; offset++) {
      const d = new Date(baseYear, baseMonth + offset, 1);
      list.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        year: d.getFullYear(),
        month: d.getMonth(),
        label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`,
        cells: buildMonthCells(d.getFullYear(), d.getMonth()),
      });
    }
    return list;
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Scroll only the internal months container to the selected month when opening
  useEffect(() => {
    if (open && scrollContainerRef.current && selectedMonthRef.current) {
      const container = scrollContainerRef.current;
      const target = selectedMonthRef.current;
      container.scrollTo({
        top: target.offsetTop - container.offsetTop,
        behavior: "auto",
      });
    }
  }, [open]);

  const emitDate = (y, m, d, h24, min) => {
    const next = new Date(y, m, d, h24, min, 0, 0);
    onChange(
      `${next.getFullYear()}-${pad2(next.getMonth() + 1)}-${pad2(
        next.getDate()
      )}T${pad2(next.getHours())}:${pad2(next.getMinutes())}`
    );
  };

  const handleSelectDay = (y, m, d) => {
    emitDate(y, m, d, hours24, minutes);
  };

  const handleSelectHour12 = (nextH12) => {
    let nextH24 = nextH12 % 12;
    if (isPM) nextH24 += 12;
    emitDate(selectedYear, selectedMonth, selectedDay, nextH24, minutes);
  };

  const handleSelectMinute = (nextMin) => {
    emitDate(selectedYear, selectedMonth, selectedDay, hours24, nextMin);
  };

  const handleTogglePeriod = (pm) => {
    if (pm === isPM) return;
    const nextH24 = pm ? (hours24 % 12) + 12 : hours24 % 12;
    emitDate(selectedYear, selectedMonth, selectedDay, nextH24, minutes);
  };

  const handleJumpToday = () => {
    const now = new Date();
    emitDate(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hours24,
      minutes
    );
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const todayKey = `${now.getFullYear()}-${now.getMonth()}`;
      const el = container.querySelector(`[data-month-key="${todayKey}"]`);
      if (el) {
        container.scrollTo({
          top: el.offsetTop - container.offsetTop,
          behavior: "smooth",
        });
      }
    }
  };

  const today = new Date();
  const todayY = today.getFullYear();
  const todayM = today.getMonth();
  const todayD = today.getDate();

  return (
    <div className="smooth-dt-wrap" ref={wrapRef}>
      <button
        id={id}
        type="button"
        className={`field-input smooth-dt-trigger tabular-nums ${
          open ? "is-open" : ""
        }`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span>{formatDisplayValue(value, timeFormat)}</span>
        <CalendarIcon size={15} className="smooth-dt-trigger__icon" />
      </button>

      {open && (
        <div
          className="smooth-dt-popover"
          role="dialog"
          aria-label="Date and time picker"
        >
          <div className="smooth-dt-calendar-col">
            <div className="smooth-dt-header">
              <div className="smooth-dt-weekdays">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="smooth-dt-weekday">
                    {w}
                  </span>
                ))}
              </div>
              <button
                type="button"
                className="smooth-dt-today-btn"
                onClick={handleJumpToday}
              >
                Today
              </button>
            </div>

            <div
              className="smooth-dt-months-scroll"
              ref={scrollContainerRef}
            >
              {monthsList.map((mItem) => {
                const isSelectedMonth =
                  mItem.year === selectedYear && mItem.month === selectedMonth;
                return (
                  <div
                    key={mItem.key}
                    data-month-key={mItem.key}
                    ref={isSelectedMonth ? selectedMonthRef : null}
                    className="smooth-dt-month-block"
                  >
                    <div className="smooth-dt-month-title">{mItem.label}</div>
                    <div className="smooth-dt-days-grid">
                      {mItem.cells.map((day, idx) => {
                        if (day === null) {
                          return (
                            <span
                              key={`e-${idx}`}
                              className="smooth-dt-day is-empty"
                            />
                          );
                        }
                        const isSelected =
                          mItem.year === selectedYear &&
                          mItem.month === selectedMonth &&
                          day === selectedDay;
                        const isToday =
                          mItem.year === todayY &&
                          mItem.month === todayM &&
                          day === todayD;

                        return (
                          <button
                            key={day}
                            type="button"
                            className={`smooth-dt-day ${
                              isSelected ? "is-selected" : ""
                            } ${isToday ? "is-today" : ""}`}
                            onClick={() =>
                              handleSelectDay(mItem.year, mItem.month, day)
                            }
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="smooth-dt-time-col" aria-label="Time selection">
            <div className="smooth-dt-time-header">
              <Clock size={12} />
              <span>Time</span>
            </div>

            <div className="smooth-dt-time-columns">
              <div className="smooth-dt-time-list" aria-label="Hour">
                {timeFormat === "24h"
                  ? Array.from({ length: 24 }, (_, h) => h).map((h) => (
                      <button
                        key={h}
                        type="button"
                        className={`smooth-dt-time-opt tabular-nums ${
                          hours24 === h ? "is-selected" : ""
                        }`}
                        onClick={() =>
                          emitDate(selectedYear, selectedMonth, selectedDay, h, minutes)
                        }
                      >
                        {pad2(h)}
                      </button>
                    ))
                  : [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                      <button
                        key={h}
                        type="button"
                        className={`smooth-dt-time-opt tabular-nums ${
                          hour12 === h ? "is-selected" : ""
                        }`}
                        onClick={() => handleSelectHour12(h)}
                      >
                        {pad2(h)}
                      </button>
                    ))}
              </div>

              <div className="smooth-dt-time-list" aria-label="Minute">
                {Array.from({ length: 60 }, (_, m) => m).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`smooth-dt-time-opt tabular-nums ${
                      minutes === m ? "is-selected" : ""
                    }`}
                    onClick={() => handleSelectMinute(m)}
                  >
                    {pad2(m)}
                  </button>
                ))}
              </div>

              {timeFormat !== "24h" && (
                <div className="smooth-dt-period-col" aria-label="AM or PM">
                  <button
                    type="button"
                    className={`smooth-dt-time-opt ${!isPM ? "is-selected" : ""}`}
                    onClick={() => handleTogglePeriod(false)}
                  >
                    AM
                  </button>
                  <button
                    type="button"
                    className={`smooth-dt-time-opt ${isPM ? "is-selected" : ""}`}
                    onClick={() => handleTogglePeriod(true)}
                  >
                    PM
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
