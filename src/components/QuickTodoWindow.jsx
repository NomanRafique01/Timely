import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Flag, X } from "lucide-react";
import { TODO_STORAGE_KEY } from "./TodoSection";

export function QuickTodoWindow() {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("normal");
  const titleRef = useRef(null);

  const resetForm = () => {
    setTitle("");
    setPriority("normal");
    requestAnimationFrame(() => titleRef.current?.focus());
  };

  const closeWindow = () => {
    resetForm();
    invoke("hide_quick_todo_window").catch(() => {});
  };

  useEffect(() => {
    document.documentElement.classList.add("is-agent-overlay");
    invoke("show_quick_todo_window").catch(() => {});
    requestAnimationFrame(() => titleRef.current?.focus());

    let unlisten = null;
    listen("quick-todo-reset", () => {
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

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const newItem = {
      id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      priority,
      done: false,
      createdAt: Date.now(),
    };

    try {
      const saved = localStorage.getItem(TODO_STORAGE_KEY);
      const existing = saved ? JSON.parse(saved) : [];
      const next = Array.isArray(existing) ? [newItem, ...existing] : [newItem];
      localStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(next));
      await emit("todos-updated", next);
    } catch {
      // Ignore storage errors
    }

    closeWindow();
  };

  const handleHeaderPointerDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest("button, input, select, textarea, a")) return;
    getCurrentWindow().startDragging().catch(() => {});
  };

  return (
    <div className="quick-add-window">
      <form
        id="quick-todo-form"
        className="quick-add-card"
        onSubmit={handleSave}
      >
        <header
          className="quick-add-card__header quick-add-card__header--draggable"
          onPointerDown={handleHeaderPointerDown}
        >
          <div className="quick-add-card__brand">
            <img src="/icon.png" alt="" className="quick-add-card__logo" />
            <span className="quick-add-card__title">Quick To-Do</span>
          </div>
          <div className="quick-add-card__right">
            <button
              type="submit"
              form="quick-todo-form"
              className="btn-primary quick-add-card__header-save"
              disabled={!title.trim()}
            >
              Save
            </button>
            <button
              type="button"
              className="row-icon-btn"
              onClick={closeWindow}
              aria-label="Close quick to-do"
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          </div>
        </header>

        <div className="quick-add-card__body">
          <input
            ref={titleRef}
            type="text"
            className="field-input quick-add-card__title-input"
            placeholder="Add a task to your To-Do List..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Task title"
          />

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
      </form>
    </div>
  );
}
