import { useState } from "react";
import {
  Search,
  Check,
  Clock,
  AlertCircle,
  Plus,
  History,
  Trash2,
  Pencil,
  X,
} from "lucide-react";

function formatDueLabel(dueAt) {
  if (!dueAt) return "No schedule";
  const target = new Date(dueAt);
  if (Number.isNaN(target.getTime())) return "No schedule";
  const now = new Date();
  const isToday = target.toDateString() === now.toDateString();

  const timeStr = target.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (isToday) return `Today, ${timeStr}`;

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (target.toDateString() === tomorrow.toDateString()) {
    return `Tomorrow, ${timeStr}`;
  }

  return (
    target.toLocaleDateString([], { month: "short", day: "numeric" }) +
    `, ${timeStr}`
  );
}

function formatHistoryTime(epochMs) {
  if (!epochMs) return "";
  const d = new Date(epochMs);
  const now = new Date();
  const timeStr = d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (d.toDateString() === now.toDateString()) return `Today, ${timeStr}`;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${timeStr}`;
}

function isOverdue(dueAt, status) {
  if (status === "done" || !dueAt) return false;
  return new Date(dueAt).getTime() < Date.now();
}

const KIND_LABELS = {
  triggered: "Notified",
  completed: "Done",
  reopened: "Reopened",
  snoozed: "Snoozed",
  scheduled: "Scheduled",
  created: "Created",
  deleted: "Deleted",
};

export function ReminderList({
  reminders,
  selectedId,
  onSelect,
  onToggleDone,
  onQuickCreate,
  onDelete,
  searchQuery,
  onSearchChange,
  priorityFilter,
  onPriorityFilterChange,
  searchInputRef,
  viewTitle,
  history = [],
  onClearHistory,
}) {
  const [quickTitle, setQuickTitle] = useState("");
  const [paneMode, setPaneMode] = useState("queue"); // "queue" | "history"
  const [pendingDelete, setPendingDelete] = useState(null);

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    onQuickCreate(quickTitle);
    setQuickTitle("");
  };

  return (
    <section className="list-pane" aria-label="Reminder queue">
      <header className="list-pane__header">
        <div className="list-pane__title-row">
          <div className="list-pane__title-group">
            <h1 className="list-pane__title">
              {paneMode === "history" ? "Notification History" : viewTitle}
            </h1>
            <span className="list-pane__count tabular-nums">
              {paneMode === "history" ? history.length : reminders.length}
            </span>
          </div>

          <div className="list-pane__mode-switch" role="tablist" aria-label="Pane view">
            <button
              type="button"
              role="tab"
              aria-selected={paneMode === "queue"}
              className={`mode-switch__btn ${paneMode === "queue" ? "is-active" : ""}`}
              onClick={() => setPaneMode("queue")}
            >
              Queue
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={paneMode === "history"}
              className={`mode-switch__btn ${paneMode === "history" ? "is-active" : ""}`}
              onClick={() => setPaneMode("history")}
              title="Local SQLite notification & reminder history"
            >
              <History size={12} strokeWidth={2} />
              <span>History</span>
            </button>
          </div>
        </div>

        {paneMode === "queue" ? (
          <>
            <div className="search-box">
              <Search size={14} className="search-box__icon" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                className="search-box__input"
                placeholder="Search reminders..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search reminders"
              />
            </div>

            <div className="list-pane__controls-row">
              <div className="filter-tabs" role="group" aria-label="Priority filter">
                {[
                  { id: "all", label: "All" },
                  { id: "high", label: "High" },
                  { id: "overdue", label: "Overdue" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`filter-tab ${
                      priorityFilter === tab.id ? "is-active" : ""
                    }`}
                    onClick={() => onPriorityFilterChange(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <form className="quick-add" onSubmit={handleQuickSubmit}>
              <Plus size={14} className="quick-add__icon" aria-hidden="true" />
              <input
                type="text"
                className="quick-add__input"
                placeholder="Add reminder and press Enter..."
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                aria-label="Quick add reminder"
              />
            </form>
          </>
        ) : history.length > 0 ? (
          <div className="history-bar">
            <button
              type="button"
              className="history-bar__clear"
              onClick={onClearHistory}
            >
              <Trash2 size={12} strokeWidth={2} />
              <span>Clear history</span>
            </button>
          </div>
        ) : null}
      </header>

      {paneMode === "queue" && pendingDelete && (
        <div
          className="delete-confirm-banner"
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

      <div className="list-pane__scroll" role="list">
        {paneMode === "history" ? (
          history.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state__title">No history yet</p>
              <p className="empty-state__hint">
                Notifications, completions, snoozes, and new reminders are logged here automatically.
              </p>
            </div>
          ) : (
            history.map((entry) => (
              <div key={entry.id} role="listitem" className="history-row">
                <div className="history-row__top">
                  <span className="history-row__kind">
                    {KIND_LABELS[entry.kind] || entry.kind}
                  </span>
                  <span className="history-row__time tabular-nums">
                    {formatHistoryTime(entry.createdAt)}
                  </span>
                </div>
                <div className="history-row__title">{entry.title}</div>
                {entry.message && (
                  <div className="history-row__msg">{entry.message}</div>
                )}
              </div>
            ))
          )
        ) : reminders.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <p className="empty-state__title">No reminders yet</p>
            <p className="empty-state__hint">
              Add a reminder above or click below to schedule one.
            </p>
            <button
              type="button"
              className="btn-secondary empty-state__list-btn"
              onClick={() => onQuickCreate("Untitled reminder")}
            >
              <Plus size={14} strokeWidth={2.2} />
              <span>Add Reminder</span>
            </button>
          </div>
        ) : (
          reminders.map((item) => {
            const isSelected = item.id === selectedId;
            const overdue = isOverdue(item.dueAt, item.status);
            const done = item.status === "done";

            return (
              <div
                key={item.id}
                role="listitem"
                className={`reminder-row ${isSelected ? "is-selected" : ""} ${
                  done ? "is-done" : ""
                }`}
                onClick={() => onSelect(item.id)}
              >
                <button
                  type="button"
                  className={`check-toggle ${done ? "is-checked" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleDone(item.id);
                  }}
                  aria-label={
                    done
                      ? `Mark "${item.title}" as incomplete`
                      : `Mark "${item.title}" as complete`
                  }
                >
                  {done && <Check size={12} strokeWidth={2.5} />}
                </button>

                <div className="reminder-row__body">
                  <div className="reminder-row__top">
                    <span className="reminder-row__title">{item.title}</span>
                    {item.priority === "high" && !done && (
                      <span
                        className="priority-dot"
                        title="High priority"
                        aria-label="High priority"
                      />
                    )}
                  </div>

                  <div className="reminder-row__meta">
                    <span
                      className={`due-label tabular-nums ${
                        overdue ? "is-overdue" : ""
                      }`}
                    >
                      {overdue ? (
                        <AlertCircle size={12} strokeWidth={2} />
                      ) : (
                        <Clock size={12} strokeWidth={2} />
                      )}
                      {formatDueLabel(item.dueAt)}
                    </span>

                    {item.repeat !== "none" && (
                      <span className="meta-text">{item.repeat}</span>
                    )}

                    {item.tag && <span className="meta-text">#{item.tag}</span>}
                  </div>
                </div>

                <div className="reminder-row__actions">
                  <button
                    type="button"
                    className="row-icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(item.id);
                    }}
                    title="Edit reminder"
                    aria-label={`Edit "${item.title}"`}
                  >
                    <Pencil size={13} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="row-icon-btn row-icon-btn--danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDelete({ id: item.id, title: item.title });
                    }}
                    title="Delete reminder"
                    aria-label={`Delete "${item.title}"`}
                  >
                    <X size={14} strokeWidth={2.1} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
