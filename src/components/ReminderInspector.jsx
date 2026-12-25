import { Trash2, CheckCircle2, AlarmClock, Repeat, Flag } from "lucide-react";

export function ReminderInspector({
  reminder,
  onUpdate,
  onToggleDone,
  onSnooze,
  onDelete,
  appInfo,
}) {
  if (!reminder) {
    return (
      <main className="inspector-pane is-empty">
        <div className="empty-state">
          <p className="empty-state__title">Select a reminder</p>
          <p className="empty-state__hint">
            Choose an item from the queue to edit its schedule, repeat cadence,
            or notes.
          </p>
        </div>
        <footer className="inspector-footer">
          <span>{appInfo.name} v{appInfo.version}</span>
          <span>{appInfo.phase}</span>
        </footer>
      </main>
    );
  }

  const isDone = reminder.status === "done";

  return (
    <main className="inspector-pane" aria-label="Reminder details">
      <div className="inspector-toolbar">
        <div className="inspector-toolbar__left">
          <span className={`status-pill status-pill--${reminder.status}`}>
            {reminder.status === "done"
              ? "Completed"
              : reminder.status === "snoozed"
              ? "Snoozed"
              : "Scheduled"}
          </span>
        </div>

        <div className="inspector-toolbar__actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onToggleDone(reminder.id)}
          >
            <CheckCircle2 size={15} />
            <span>{isDone ? "Reopen" : "Complete"}</span>
          </button>

          <button
            type="button"
            className="btn-danger-ghost"
            onClick={() => onDelete(reminder.id)}
            title="Delete reminder"
            aria-label="Delete reminder"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="inspector-scroll">
        <div className="inspector-form">
          <div className="field-group">
            <label htmlFor="rem-title" className="field-label">
              Title
            </label>
            <input
              id="rem-title"
              type="text"
              className="field-input field-input--title"
              value={reminder.title}
              onChange={(e) =>
                onUpdate(reminder.id, { title: e.target.value })
              }
              placeholder="Reminder title"
            />
          </div>

          <div className="field-grid">
            <div className="field-group">
              <label htmlFor="rem-due" className="field-label">
                Due Date &amp; Time
              </label>
              <input
                id="rem-due"
                type="datetime-local"
                className="field-input tabular-nums"
                value={reminder.dueAt}
                onChange={(e) =>
                  onUpdate(reminder.id, {
                    dueAt: e.target.value,
                    status: reminder.status === "done" ? "done" : "scheduled",
                  })
                }
              />
            </div>

            <div className="field-group">
              <label htmlFor="rem-repeat" className="field-label">
                <Repeat size={13} />
                <span>Repeat</span>
              </label>
              <select
                id="rem-repeat"
                className="field-input"
                value={reminder.repeat}
                onChange={(e) =>
                  onUpdate(reminder.id, { repeat: e.target.value })
                }
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="rem-priority" className="field-label">
                <Flag size={13} />
                <span>Priority</span>
              </label>
              <select
                id="rem-priority"
                className="field-input"
                value={reminder.priority}
                onChange={(e) =>
                  onUpdate(reminder.id, { priority: e.target.value })
                }
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="rem-tag" className="field-label">
                Category
              </label>
              <input
                id="rem-tag"
                type="text"
                className="field-input"
                value={reminder.tag}
                onChange={(e) =>
                  onUpdate(reminder.id, { tag: e.target.value })
                }
                placeholder="Work, Personal..."
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">
              <AlarmClock size={13} />
              <span>Quick Snooze</span>
            </label>
            <div className="snooze-bar">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onSnooze(reminder.id, 10)}
              >
                +10 min
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onSnooze(reminder.id, 30)}
              >
                +30 min
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onSnooze(reminder.id, 60)}
              >
                +1 hour
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onSnooze(reminder.id, 60 * 24)}
              >
                +1 day
              </button>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="rem-notes" className="field-label">
              Notes
            </label>
            <textarea
              id="rem-notes"
              className="field-textarea"
              rows={6}
              value={reminder.notes}
              onChange={(e) =>
                onUpdate(reminder.id, { notes: e.target.value })
              }
              placeholder="Add context, links, or checklist details..."
            />
          </div>
        </div>
      </div>

      <footer className="inspector-footer">
        <span>{appInfo.name} v{appInfo.version}</span>
        <span>{appInfo.phase}</span>
      </footer>
    </main>
  );
}
