import { useState } from "react";
import {
  AlarmClock,
  CheckCircle2,
  Clock,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { formatRepeatLabel } from "../utils/reminderMessageEngine";
import { formatClockTime, useTimeFormat } from "../utils/timeFormat";

function formatDueLabel(dueAt, timeFormat) {
  if (!dueAt) return "No schedule";
  const target = new Date(dueAt);
  if (Number.isNaN(target.getTime())) return "No schedule";
  const now = new Date();
  const isToday = target.toDateString() === now.toDateString();

  const timeStr = formatClockTime(target, timeFormat, { padHour: true });

  if (isToday) return `Today, ${timeStr}`;

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (target.toDateString() === tomorrow.toDateString()) {
    return `Tomorrow, ${timeStr}`;
  }

  return `${target.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  })}, ${timeStr}`;
}

function formatResumeCountdown(dueAt) {
  if (!dueAt) return "";
  const diffMs = new Date(dueAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return "";
  if (diffMs <= 0) return "Due now";
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) return `Resumes in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `Resumes in ${hrs}h ${rem}m` : `Resumes in ${hrs}h`;
}

export function StatusArchiveView({
  mode, // "snoozed" | "done"
  reminders,
  onResumeSnoozed,
  onToggleDone,
  onDelete,
  onClearCompleted,
}) {
  const [pendingDelete, setPendingDelete] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const isSnoozed = mode === "snoozed";
  const title = isSnoozed ? "Snoozed" : "Completed";
  const subtitle = isSnoozed
    ? "Deferred reminders waiting to resume at their scheduled time."
    : "Finished reminders archived for your records.";

  return (
    <section className="archive-view" aria-label={`${title} reminders`}>
      <header className="archive-header">
        <div className="archive-header__copy">
          <div className="archive-header__title-row">
            <h1 className="archive-header__title">{title}</h1>
            <span className="archive-header__count tabular-nums">
              {reminders.length}
            </span>
          </div>
          <p className="archive-header__subtitle">{subtitle}</p>
        </div>

        {!isSnoozed && reminders.length > 0 && (
          <button
            type="button"
            className="btn-secondary archive-clear-btn"
            onClick={() => {
              setPendingDelete(null);
              setConfirmClearAll(true);
            }}
          >
            <Trash2 size={13} strokeWidth={2} />
            <span>Clear Completed</span>
          </button>
        )}
      </header>

      {confirmClearAll && (
        <div
          className="delete-confirm-banner archive-banner"
          role="alertdialog"
          aria-label="Confirm clear completed reminders"
        >
          <span className="delete-confirm-banner__text">
            Clear all <strong>{reminders.length}</strong> completed reminders?
          </span>
          <div className="delete-confirm-banner__actions">
            <button
              type="button"
              className="delete-confirm-banner__cancel"
              onClick={() => setConfirmClearAll(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="delete-confirm-banner__confirm"
              onClick={() => {
                onClearCompleted?.();
                setConfirmClearAll(false);
              }}
            >
              Clear All
            </button>
          </div>
        </div>
      )}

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
              {isSnoozed ? (
                <AlarmClock size={22} strokeWidth={1.75} />
              ) : (
                <CheckCircle2 size={22} strokeWidth={1.75} />
              )}
            </div>
            <h2 className="empty-state__title">
              {isSnoozed ? "No snoozed reminders" : "No completed reminders"}
            </h2>
            <p className="empty-state__hint">
              {isSnoozed
                ? "Reminders you snooze will appear here until their next alert time."
                : "Completed reminders will appear here once you check them off."}
            </p>
          </div>
        ) : (
          <div className="archive-list" role="list">
            {reminders.map((item) => (
              <div
                key={item.id}
                role="listitem"
                className={`archive-row ${
                  item.priority === "high" && isSnoozed ? "is-high-priority" : ""
                }`}
              >
                <div className="archive-row__main">
                  <div className="archive-row__title-line">
                    <span
                      className={`archive-row__title ${
                        !isSnoozed ? "is-done" : ""
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>

                  <div className="archive-row__meta tabular-nums">
                    <span className="archive-row__time">
                      <Clock size={12} strokeWidth={2} />
                      <span>{formatDueLabel(item.dueAt)}</span>
                    </span>

                    {isSnoozed && item.dueAt && (
                      <span className="archive-row__countdown">
                        {formatResumeCountdown(item.dueAt)}
                      </span>
                    )}

                    {item.repeat && item.repeat !== "none" && (
                      <span className="meta-text">
                        {formatRepeatLabel(item.repeat)}
                      </span>
                    )}

                    {item.tag && <span className="meta-text">#{item.tag}</span>}
                  </div>

                  {item.notes && (
                    <p className="archive-row__notes">{item.notes}</p>
                  )}
                </div>

                <div className="archive-row__actions">
                  {isSnoozed ? (
                    <>
                      <button
                        type="button"
                        className="btn-secondary archive-action-btn"
                        onClick={() => onResumeSnoozed?.(item.id)}
                      >
                        <RotateCcw size={13} strokeWidth={2} />
                        <span>Resume</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary archive-action-btn"
                        onClick={() => onToggleDone?.(item.id)}
                      >
                        <CheckCircle2 size={13} strokeWidth={2} />
                        <span>Complete</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary archive-action-btn"
                      onClick={() => onToggleDone?.(item.id)}
                    >
                      <RotateCcw size={13} strokeWidth={2} />
                      <span>Reopen</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="row-icon-btn row-icon-btn--danger"
                    onClick={() => {
                      setConfirmClearAll(false);
                      setPendingDelete({ id: item.id, title: item.title });
                    }}
                    title="Delete reminder"
                    aria-label={`Delete "${item.title}"`}
                  >
                    <X size={14} strokeWidth={2.1} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
