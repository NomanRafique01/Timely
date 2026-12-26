import { useEffect, useRef, useState } from "react";
import {
  Trash2,
  CheckCircle2,
  AlarmClock,
  Repeat,
  Flag,
  CalendarClock,
  Tag,
  Plus,
  BellPlus,
  MessageSquare,
  X,
  AlertCircle,
} from "lucide-react";
import {
  buildReminderSpokenMessage,
  formatRepeatLabel,
} from "../utils/reminderMessageEngine";
import { SmoothDateTimePicker } from "./SmoothDateTimePicker";

const QUICK_CATEGORIES = ["General", "Work", "Faith", "Health", "Admin"];
const PRESET_REPEATS = new Set(["none", "daily", "weekdays", "weekly"]);
const WEEKDAY_PILLS = [
  { idx: 0, label: "Sun" },
  { idx: 1, label: "Mon" },
  { idx: 2, label: "Tue" },
  { idx: 3, label: "Wed" },
  { idx: 4, label: "Thu" },
  { idx: 5, label: "Fri" },
  { idx: 6, label: "Sat" },
];

function parseCustomRepeat(repeat) {
  if (repeat && repeat.startsWith("days:")) {
    const days = repeat
      .slice(5)
      .split(",")
      .map((n) => parseInt(n, 10))
      .filter((n) => n >= 0 && n <= 6);
    return {
      mode: "days",
      count: 2,
      unit: "days",
      days: days.length > 0 ? days : [1, 3, 5],
    };
  }
  if (repeat && repeat.startsWith("every:")) {
    const [, rawCount, unit] = repeat.split(":");
    return {
      mode: "interval",
      count: Math.max(1, parseInt(rawCount, 10) || 1),
      unit: unit || "days",
      days: [1, 3, 5],
    };
  }
  return { mode: "interval", count: 2, unit: "days", days: [1, 3, 5] };
}

function toLocalDateTimeValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function buildDraft(reminder) {
  if (!reminder) return null;
  const custom = reminder.spokenMessage || "";
  return {
    title: reminder.title || "",
    dueAt: reminder.dueAt || "",
    repeat: reminder.repeat || "none",
    priority: reminder.priority || "normal",
    tag: reminder.tag || "General",
    notes: reminder.notes || "",
    status: reminder.status || "scheduled",
    messageMode: custom.trim() ? "custom" : "auto",
    spokenMessage: custom,
  };
}

export function ReminderInspector({
  reminder,
  hasReminders = true,
  customCategories = [],
  onAddCategory,
  onDeleteCategory,
  onCreate,
  onSaveNew,
  onUpdate,
  onCloseEditor,
  onToggleDone,
  onSnooze,
  onDelete,
}) {
  const [draft, setDraft] = useState(() => buildDraft(reminder));
  const [justSaved, setJustSaved] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const [titleError, setTitleError] = useState(false);
  const titleInputRef = useRef(null);

  useEffect(() => {
    setDraft(buildDraft(reminder));
    setJustSaved(false);
    setTitleError(false);
  }, [reminder?.id, reminder?.status, reminder?.dueAt]);

  if (!reminder || !draft) {
    const isQueueEmpty = !hasReminders;
    return (
      <main className="inspector-pane is-empty">
        <div className="empty-state empty-state--card">
          <div className="empty-state__icon" aria-hidden="true">
            <BellPlus size={22} strokeWidth={1.75} />
          </div>
          <h2 className="empty-state__title">
            {isQueueEmpty ? "Add a reminder" : "Select a reminder"}
          </h2>
          <p className="empty-state__hint">
            {isQueueEmpty
              ? "Your queue is clear. Add a reminder to set its date, repeat cadence, priority, and notes."
              : "Choose an item from the queue on the left to edit its schedule, repeat cadence, or notes."}
          </p>
          {onCreate && (
            <div className="empty-state__actions">
              <button
                type="button"
                className="btn-primary empty-state__btn"
                onClick={() => onCreate()}
              >
                <Plus size={15} strokeWidth={2.2} />
                <span>Add Reminder</span>
              </button>
              <span className="empty-state__kbd">
                or press <kbd>N</kbd>
              </span>
            </div>
          )}
        </div>
      </main>
    );
  }

  const isDone = reminder.status === "done";
  const effectiveSpoken =
    draft.messageMode === "custom" ? draft.spokenMessage : "";

  const isDirty =
    draft.title !== (reminder.title || "") ||
    draft.dueAt !== (reminder.dueAt || "") ||
    draft.repeat !== (reminder.repeat || "none") ||
    draft.priority !== (reminder.priority || "normal") ||
    draft.tag !== (reminder.tag || "General") ||
    draft.notes !== (reminder.notes || "") ||
    draft.status !== (reminder.status || "scheduled") ||
    effectiveSpoken !== (reminder.spokenMessage || "");

  const resolvedSpokenMessage = buildReminderSpokenMessage({
    ...reminder,
    ...draft,
    spokenMessage: effectiveSpoken,
  });

  const patchDraft = (patch) => {
    setJustSaved(false);
    if ("title" in patch && patch.title.trim()) {
      setTitleError(false);
    }
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = (e) => {
    if (e) e.preventDefault();
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      setTitleError(true);
      titleInputRef.current?.focus();
      return;
    }
    setTitleError(false);
    const payload = {
      title: cleanTitle,
      dueAt: draft.dueAt,
      repeat: draft.repeat,
      priority: draft.priority,
      tag: draft.tag.trim() || "General",
      notes: draft.notes,
      status: draft.status,
      spokenMessage: effectiveSpoken.trim(),
    };
    if (reminder.isNew && onSaveNew) {
      onSaveNew(payload);
    } else {
      onUpdate(reminder.id, payload);
      setJustSaved(true);
      onCloseEditor?.();
    }
  };

  const applyQuickDue = (type) => {
    const d = new Date();
    if (type === "15m") {
      d.setMinutes(d.getMinutes() + 15);
    } else if (type === "1h") {
      d.setHours(d.getHours() + 1);
    } else if (type === "tonight") {
      d.setHours(20, 0, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    } else if (type === "tomorrow") {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    }
    patchDraft({
      dueAt: toLocalDateTimeValue(d),
      status: isDone ? "done" : "scheduled",
    });
  };

  return (
    <main className="inspector-pane" aria-label="Reminder setter">
      <div className="inspector-toolbar">
        <div className="inspector-toolbar__left">
          <span className={`status-pill status-pill--${reminder.status}`}>
            {reminder.isNew
              ? "New Draft"
              : reminder.status === "done"
              ? "Completed"
              : reminder.status === "snoozed"
              ? "Snoozed"
              : "Scheduled"}
          </span>
          {isDirty && <span className="unsaved-dot">Unsaved changes</span>}
        </div>

        <div className="inspector-toolbar__actions">
          <button
            type="button"
            className="btn-primary"
            disabled={!draft.dueAt}
            onClick={handleSave}
          >
            <span>{justSaved ? "Saved" : "Save Reminder"}</span>
          </button>

          {!reminder.isNew && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onToggleDone(reminder.id)}
            >
              <CheckCircle2 size={15} />
              <span>{isDone ? "Reopen" : "Complete"}</span>
            </button>
          )}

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

      <form
        id="reminder-inspector-form"
        className="inspector-scroll"
        onSubmit={handleSave}
      >
        <div className="inspector-form">
          <div className={`field-group title-field-frame ${titleError ? "is-required-error" : ""}`}>
            <input
              ref={titleInputRef}
              id="rem-title"
              type="text"
              className="setter-title-input"
              value={draft.title}
              onChange={(e) => patchDraft({ title: e.target.value })}
              placeholder="Reminder title..."
              aria-label="Reminder title"
              aria-invalid={titleError}
            />
            {titleError && (
              <div className="title-required-hint" role="alert">
                <AlertCircle size={13} strokeWidth={2.2} />
                <span>Please enter a reminder title to save.</span>
              </div>
            )}
          </div>

          <div className="setter-section">
            <div className="field-group">
              <label htmlFor="rem-due" className="field-label">
                <CalendarClock size={13} />
                <span>Date &amp; Time</span>
              </label>
              <SmoothDateTimePicker
                id="rem-due"
                value={draft.dueAt}
                onChange={(nextDue) =>
                  patchDraft({
                    dueAt: nextDue,
                    status: isDone ? "done" : "scheduled",
                  })
                }
              />
              <div className="quick-chips">
                <button
                  type="button"
                  className="quick-chip"
                  onClick={() => applyQuickDue("15m")}
                >
                  +15m
                </button>
                <button
                  type="button"
                  className="quick-chip"
                  onClick={() => applyQuickDue("1h")}
                >
                  +1h
                </button>
                <button
                  type="button"
                  className="quick-chip"
                  onClick={() => applyQuickDue("tonight")}
                >
                  Tonight 8 PM
                </button>
                <button
                  type="button"
                  className="quick-chip"
                  onClick={() => applyQuickDue("tomorrow")}
                >
                  Tomorrow 9 AM
                </button>
              </div>
            </div>

            <div className="field-grid">
              <div className="field-group">
                <label htmlFor="rem-repeat" className="field-label">
                  <Repeat size={13} />
                  <span>Repeat</span>
                </label>
                <select
                  id="rem-repeat"
                  className="field-input"
                  value={
                    PRESET_REPEATS.has(draft.repeat) ? draft.repeat : "custom"
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "custom") {
                      const parsed = parseCustomRepeat(draft.repeat);
                      patchDraft({
                        repeat: `every:${parsed.count}:${parsed.unit}`,
                      });
                    } else {
                      patchDraft({ repeat: val });
                    }
                  }}
                >
                  <option value="none">Once (No repeat)</option>
                  <option value="daily">Daily</option>
                  <option value="weekdays">Weekdays (Mon–Fri)</option>
                  <option value="weekly">Weekly</option>
                  <option value="custom">Custom Repeat...</option>
                </select>
              </div>

              <div className="field-group">
                <span className="field-label">
                  <Flag size={13} />
                  <span>Priority</span>
                </span>
                <div
                  className="segmented-control"
                  role="group"
                  aria-label="Priority"
                >
                  {[
                    { id: "normal", label: "Normal" },
                    { id: "high", label: "High" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`segmented-control__btn ${
                        draft.priority === opt.id ? "is-active" : ""
                      }`}
                      onClick={() => patchDraft({ priority: opt.id })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!PRESET_REPEATS.has(draft.repeat) &&
              (() => {
                const custom = parseCustomRepeat(draft.repeat);
                return (
                  <div className="custom-subpanel" aria-label="Custom repeat">
                    <div className="custom-subpanel__head">
                      <span className="custom-subpanel__title">
                        Custom Repeat
                      </span>
                      <div className="message-mode-toggle" role="group">
                        <button
                          type="button"
                          className={`message-mode-toggle__btn ${
                            custom.mode === "interval" ? "is-active" : ""
                          }`}
                          onClick={() =>
                            patchDraft({
                              repeat: `every:${custom.count}:${custom.unit}`,
                            })
                          }
                        >
                          Interval
                        </button>
                        <button
                          type="button"
                          className={`message-mode-toggle__btn ${
                            custom.mode === "days" ? "is-active" : ""
                          }`}
                          onClick={() =>
                            patchDraft({
                              repeat: `days:${custom.days.join(",")}`,
                            })
                          }
                        >
                          Days
                        </button>
                      </div>
                    </div>

                    {custom.mode === "interval" ? (
                      <div className="custom-repeat-row">
                        <span className="custom-repeat-row__label">Every</span>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          className="field-input custom-repeat-row__num tabular-nums"
                          value={custom.count}
                          onChange={(e) => {
                            const n = Math.max(
                              1,
                              parseInt(e.target.value, 10) || 1
                            );
                            patchDraft({ repeat: `every:${n}:${custom.unit}` });
                          }}
                          aria-label="Repeat interval number"
                        />
                        <select
                          className="field-input custom-repeat-row__unit"
                          value={custom.unit}
                          onChange={(e) =>
                            patchDraft({
                              repeat: `every:${custom.count}:${e.target.value}`,
                            })
                          }
                          aria-label="Repeat interval unit"
                        >
                          <option value="minutes">Minutes</option>
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                          <option value="weeks">Weeks</option>
                          <option value="months">Months</option>
                        </select>
                      </div>
                    ) : (
                      <div
                        className="custom-repeat-days"
                        role="group"
                        aria-label="Select days of week"
                      >
                        {WEEKDAY_PILLS.map((d) => {
                          const active = custom.days.includes(d.idx);
                          return (
                            <button
                              key={d.idx}
                              type="button"
                              className={`quick-chip ${
                                active ? "is-active" : ""
                              }`}
                              onClick={() => {
                                const nextDays = active
                                  ? custom.days.filter((x) => x !== d.idx)
                                  : [...custom.days, d.idx].sort(
                                      (a, b) => a - b
                                    );
                                if (nextDays.length === 0) return;
                                patchDraft({
                                  repeat: `days:${nextDays.join(",")}`,
                                });
                              }}
                            >
                              {d.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="custom-subpanel__summary">
                      Repeats: {formatRepeatLabel(draft.repeat)}
                    </div>
                  </div>
                );
              })()}

            <div className="field-group">
              <label htmlFor="rem-tag" className="field-label">
                <Tag size={13} />
                <span>Category</span>
              </label>
              <input
                id="rem-tag"
                type="text"
                className="field-input"
                value={draft.tag}
                onChange={(e) => patchDraft({ tag: e.target.value })}
                placeholder="General, Work, Faith..."
              />
              <div className="quick-chips">
                {[
                  ...QUICK_CATEGORIES,
                  ...customCategories.filter(
                    (c) =>
                      !QUICK_CATEGORIES.some(
                        (q) => q.toLowerCase() === c.toLowerCase()
                      )
                  ),
                ].map((cat) => {
                  const isCustom = !QUICK_CATEGORIES.some(
                    (q) => q.toLowerCase() === cat.toLowerCase()
                  );
                  return (
                    <span key={cat} className="category-chip-wrap">
                      <button
                        type="button"
                        className={`quick-chip ${
                          draft.tag === cat ? "is-active" : ""
                        }`}
                        onClick={() => patchDraft({ tag: cat })}
                      >
                        {cat}
                      </button>
                      {isCustom && onDeleteCategory && (
                        <button
                          type="button"
                          className="category-chip-remove"
                          onClick={() => onDeleteCategory(cat)}
                          title={`Remove "${cat}"`}
                          aria-label={`Remove "${cat}" category`}
                        >
                          <X size={10} strokeWidth={2.4} />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>

              <div className="custom-category-creator">
                <input
                  type="text"
                  className="field-input custom-category-creator__input"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const created = onAddCategory?.(newCategoryInput);
                      if (created) {
                        patchDraft({ tag: created });
                        setNewCategoryInput("");
                      }
                    }
                  }}
                  placeholder="Create custom category..."
                  aria-label="Create custom category"
                />
                <button
                  type="button"
                  className="btn-secondary custom-category-creator__btn"
                  disabled={!newCategoryInput.trim()}
                  onClick={() => {
                    const created = onAddCategory?.(newCategoryInput);
                    if (created) {
                      patchDraft({ tag: created });
                      setNewCategoryInput("");
                    }
                  }}
                >
                  <Plus size={13} strokeWidth={2.2} />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <label htmlFor="rem-spoken" className="field-label">
                <MessageSquare size={13} />
                <span>Agent Alert Message</span>
              </label>

              <div
                className="message-mode-toggle"
                role="group"
                aria-label="Alert message mode"
              >
                <button
                  type="button"
                  className={`message-mode-toggle__btn ${
                    draft.messageMode === "auto" ? "is-active" : ""
                  }`}
                  onClick={() => patchDraft({ messageMode: "auto" })}
                >
                  Auto
                </button>
                <button
                  type="button"
                  className={`message-mode-toggle__btn ${
                    draft.messageMode === "custom" ? "is-active" : ""
                  }`}
                  onClick={() => patchDraft({ messageMode: "custom" })}
                >
                  Custom
                </button>
              </div>
            </div>

            {draft.messageMode === "custom" && (
              <input
                id="rem-spoken"
                type="text"
                className="field-input"
                value={draft.spokenMessage}
                onChange={(e) => patchDraft({ spokenMessage: e.target.value })}
                placeholder="Enter custom alert message..."
              />
            )}

            <div className="setter-message-preview" aria-live="polite">
              <span className="setter-message-preview__tag">
                {draft.messageMode === "custom" ? "Custom" : "Auto"}
              </span>
              <span className="setter-message-preview__text">
                “{resolvedSpokenMessage}”
              </span>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">
              <AlarmClock size={13} />
              <span>Snooze</span>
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
              rows={3}
              value={draft.notes}
              onChange={(e) => patchDraft({ notes: e.target.value })}
              placeholder="Add details, links, or preparation notes..."
            />
          </div>
        </div>
      </form>
    </main>
  );
}
