import { useState } from "react";
import { Search, Check, Clock, AlertCircle, Plus } from "lucide-react";

function formatDueLabel(dueAt) {
  if (!dueAt) return "No schedule";
  const target = new Date(dueAt);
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

function isOverdue(dueAt, status) {
  if (status === "done" || !dueAt) return false;
  return new Date(dueAt).getTime() < Date.now();
}

export function ReminderList({
  reminders,
  selectedId,
  onSelect,
  onToggleDone,
  onQuickCreate,
  searchQuery,
  onSearchChange,
  priorityFilter,
  onPriorityFilterChange,
  searchInputRef,
  viewTitle,
}) {
  const [quickTitle, setQuickTitle] = useState("");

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
          <h1 className="list-pane__title">{viewTitle}</h1>
          <span className="list-pane__count tabular-nums">
            {reminders.length}
          </span>
        </div>

        <div className="search-box">
          <Search size={15} className="search-box__icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            className="search-box__input"
            placeholder="Filter reminders..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Filter reminders"
          />
        </div>

        <div className="filter-tabs" role="group" aria-label="Priority filter">
          {[
            { id: "all", label: "All" },
            { id: "high", label: "High priority" },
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

        <form className="quick-add" onSubmit={handleQuickSubmit}>
          <Plus size={14} className="quick-add__icon" aria-hidden="true" />
          <input
            type="text"
            className="quick-add__input"
            placeholder="Quick add reminder and press Enter..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            aria-label="Quick add reminder"
          />
        </form>
      </header>

      <div className="list-pane__scroll" role="list">
        {reminders.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state__title">No reminders in this view</p>
            <p className="empty-state__hint">
              Press <kbd>N</kbd> or use quick add above to schedule one.
            </p>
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
                      <span className="meta-tag">{item.repeat}</span>
                    )}

                    {item.tag && <span className="meta-tag">{item.tag}</span>}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
