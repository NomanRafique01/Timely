import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { AlertCircle, CalendarClock, Flag, Repeat, Tag, X } from "lucide-react";
import { SmoothDateTimePicker } from "./SmoothDateTimePicker";

const QUICK_CATEGORIES = ["General", "Work", "Faith", "Health", "Admin"];

function toLocalDateTimeString(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultDueAt() {
  return toLocalDateTimeString(new Date(Date.now() + 15 * 60 * 1000));
}

function loadSavedCategories() {
  try {
    const saved = localStorage.getItem("timely.customCategories.v1");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function QuickAddWindow() {
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState(defaultDueAt);
  const [priority, setPriority] = useState("normal");
  const [repeat, setRepeat] = useState("none");
  const [tag, setTag] = useState("General");
  const [saving, setSaving] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const [customCategories, setCustomCategories] = useState(loadSavedCategories);
  const [resetKey, setResetKey] = useState(0);
  const titleRef = useRef(null);

  const resetForm = () => {
    setTitle("");
    setDueAt(defaultDueAt());
    setPriority("normal");
    setRepeat("none");
    setTag("General");
    setSaving(false);
    setTitleError(false);
    setCustomCategories(loadSavedCategories());
    setResetKey((k) => k + 1);
    requestAnimationFrame(() => titleRef.current?.focus());
  };

  const closeWindow = () => {
    resetForm();
    invoke("hide_quick_add_window").catch(() => {});
  };

  useEffect(() => {
    document.documentElement.classList.add("is-agent-overlay");
    invoke("show_quick_add_window").catch(() => {});
    requestAnimationFrame(() => titleRef.current?.focus());

    let unlisten = null;
    listen("quick-add-reset", () => {
      resetForm();
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        closeWindow();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.documentElement.classList.remove("is-agent-overlay");
      window.removeEventListener("keydown", onKeyDown);
      if (unlisten) unlisten();
    };
  }, []);

  const applyQuickDue = (type) => {
    const d = new Date();
    if (type === "15m") d.setMinutes(d.getMinutes() + 15);
    else if (type === "1h") d.setHours(d.getHours() + 1);
    else if (type === "tonight") {
      d.setHours(20, 0, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    } else if (type === "tomorrow") {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    }
    setDueAt(toLocalDateTimeString(d));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError(true);
      titleRef.current?.focus();
      return;
    }
    setTitleError(false);
    setSaving(true);
    const reminder = {
      id: `rem-${Date.now()}`,
      title: cleanTitle,
      notes: "",
      dueAt,
      repeat,
      priority,
      status: "scheduled",
      tag: tag.trim() || "General",
      prayerKey: null,
      spokenMessage: "",
    };

    try {
      await invoke("db_create_reminder", { reminder });
    } catch {
      // Ignore outside Tauri
    }
    setSaving(false);
    closeWindow();
  };

  const allCategories = [
    ...QUICK_CATEGORIES,
    ...customCategories.filter(
      (c) => !QUICK_CATEGORIES.some((q) => q.toLowerCase() === c.toLowerCase())
    ),
  ];

  return (
    <div className="quick-add-window">
      <form
        key={resetKey}
        id="quick-add-form"
        className="quick-add-card"
        onSubmit={handleSave}
      >
        <header className="quick-add-card__header">
          <div className="quick-add-card__brand">
            <img src="/icon.png" alt="" className="quick-add-card__logo" />
            <span className="quick-add-card__title">Quick Reminder</span>
          </div>
          <div className="quick-add-card__right">
            <button
              type="submit"
              form="quick-add-form"
              className="btn-primary quick-add-card__header-save"
              disabled={!dueAt || saving}
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              className="row-icon-btn"
              onClick={closeWindow}
              aria-label="Close quick reminder"
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          </div>
        </header>

        <div className="quick-add-card__body">
          <div className={`title-field-frame title-field-frame--compact ${titleError ? "is-required-error" : ""}`}>
            <input
              ref={titleRef}
              type="text"
              className="field-input quick-add-card__title-input"
              placeholder="What do you want to remember?"
              value={title}
              onChange={(e) => {
                const val = e.target.value;
                setTitle(val);
                if (val.trim()) setTitleError(false);
              }}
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

          <div className="field-group">
            <label htmlFor="qa-due" className="field-label">
              <CalendarClock size={12} />
              <span>Date &amp; Time</span>
            </label>
            <SmoothDateTimePicker id="qa-due" value={dueAt} onChange={setDueAt} />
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
              <label htmlFor="qa-repeat" className="field-label">
                <Repeat size={12} />
                <span>Repeat</span>
              </label>
              <select
                id="qa-repeat"
                className="field-input"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              >
                <option value="none">Once</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>

            <div className="field-group">
              <span className="field-label">
                <Flag size={12} />
                <span>Priority</span>
              </span>
              <div className="segmented-control" role="group" aria-label="Priority">
                {[
                  { id: "normal", label: "Normal" },
                  { id: "high", label: "High" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`segmented-control__btn ${
                      priority === opt.id ? "is-active" : ""
                    }`}
                    onClick={() => setPriority(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">
              <Tag size={12} />
              <span>Category</span>
            </span>
            <div className="quick-chips">
              {allCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`quick-chip ${tag === cat ? "is-active" : ""}`}
                  onClick={() => setTag(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
