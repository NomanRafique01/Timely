import { useState } from "react";
import { CalendarClock, Check, Clock, Pencil, X } from "lucide-react";
import { formatRepeatLabel } from "../utils/reminderMessageEngine";
import { formatClockTime, useTimeFormat } from "../utils/timeFormat";

function formatTime12h(dueAt, timeFormat) {
  if (!dueAt) return "No time";
  const d = new Date(dueAt);
  if (Number.isNaN(d.getTime())) return "No time";
  return formatClockTime(d, timeFormat);
}

export function TodayView({
  reminders,
  onToggleDone,
  onOpenReminder,
  onDelete,
}) {
  const [pendingDelete, setPendingDelete] = useState(null);
  const [timeFormat] = useTimeFormat();

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <section className="archive-view" aria-label="Today's reminders">
      <header className="archive-header">
        <div className="archive-header__copy">
          <div className="archive-header__title-row">
            <h1 className="archive-header__title">Today</h1>
            <span className="archive-header__count tabular-nums">
              {reminders.length}
            </span>
          </div>
          <p className="archive-header__subtitle">{todayLabel}</p>
        </div>
      </header>

      {pendingDelete && (
        <div
          className="delete-confirm-banner archive-banner"
          role="alertdialog"
          aria-label="Confirm delete reminder"
        >
          <span className="delete-confirm-banner__text">
            Delete <strong>“{pendingDelete.title}”</strong>?
          </span>
          <div className="delete-confirm-banner__actions">
            <button
              type="button"
              className="delete-confirm-banner__cancel"
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="delete-confirm-banner__confirm"
              onClick={() => {
                onDelete?.(pendingDelete.id);
                setPendingDelete(null);
              }}
            >
              Delete
            </button>
          </div>
        </div>
      )}

      <div className="archive-body">
        {reminders.length === 0 ? (
          <div className="empty-state empty-state--card">
            <div className="empty-state__icon" aria-hidden="true">
              <CalendarClock size={22} strokeWidth={1.75} />
            </div>
            <h2 className="empty-state__title">No reminders for today</h2>
            <p className="empty-state__hint">
              Your schedule for today is clear.
            </p>
          </div>
        ) : (
          <div className="archive-list" role="list">
            {reminders.map((item) => {
              const done = item.status === "done";
              return (
                <div
                  key={item.id}
                  role="listitem"
                  className={`archive-row ${
                    item.priority === "high" && !done ? "is-high-priority" : ""
                  }`}
                >
                  <div className="today-row__left">
                    <button
                      type="button"
                      className={`check-toggle ${done ? "is-checked" : ""}`}
                      onClick={() => onToggleDone?.(item.id)}
                      aria-label={
                        done
                          ? `Mark "${item.title}" as incomplete`
                          : `Mark "${item.title}" as complete`
                      }
                    >
                      {done && <Check size={12} strokeWidth={2.5} />}
                    </button>

                    <div className="archive-row__main">
                      <div className="archive-row__title-line">
                        <span
                          className={`archive-row__title ${
                            done ? "is-done" : ""
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>

                      <div className="archive-row__meta tabular-nums">
                        <span className="archive-row__time">
                          <Clock size={12} strokeWidth={2} />
                          <span>{formatTime12h(item.dueAt)}</span>
                        </span>

                        {item.repeat && item.repeat !== "none" && (
                          <span className="meta-text">
                            {formatRepeatLabel(item.repeat)}
                          </span>
                        )}

                        {item.tag && (
                          <span className="meta-text">#{item.tag}</span>
                        )}
                      </div>

                      {item.notes && (
                        <p className="archive-row__notes">{item.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="archive-row__actions">
                    <button
                      type="button"
                      className="row-icon-btn"
                      onClick={() => onOpenReminder?.(item.id)}
                      title="Edit reminder"
                      aria-label={`Edit "${item.title}"`}
                    >
                      <Pencil size={14} strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      className="row-icon-btn row-icon-btn--danger"
                      onClick={() =>
                        setPendingDelete({ id: item.id, title: item.title })
                      }
                      title="Delete reminder"
                      aria-label={`Delete "${item.title}"`}
                    >
                      <X size={14} strokeWidth={2.1} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
