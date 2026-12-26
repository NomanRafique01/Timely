import { useEffect, useMemo, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Check, ListTodo, Plus, X } from "lucide-react";

export const TODO_STORAGE_KEY = "timely.todos.v1";

export function loadActiveTodoCount() {
  try {
    const saved = localStorage.getItem(TODO_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.filter((t) => !t.done).length;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return 0;
}

export function TodoSection({ onActiveCountChange }) {
  const [todos, setTodos] = useState(() => {
    try {
      const saved = localStorage.getItem(TODO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState("normal");
  const [filter, setFilter] = useState("all"); // "all" | "active" | "done"
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    let unlisten = null;
    listen("todos-updated", (event) => {
      if (Array.isArray(event.payload)) {
        setTodos(event.payload);
      } else {
        try {
          const saved = localStorage.getItem(TODO_STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) setTodos(parsed);
          }
        } catch {
          // Ignore storage errors
        }
      }
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(todos));
    } catch {
      // Ignore storage quota errors
    }
  }, [todos]);

  const counts = useMemo(() => {
    const done = todos.filter((t) => t.done).length;
    return {
      all: todos.length,
      active: todos.length - done,
      done,
    };
  }, [todos]);

  useEffect(() => {
    onActiveCountChange?.(counts.active);
  }, [counts.active, onActiveCountChange]);

  const visibleTodos = useMemo(() => {
    return todos.filter((t) => {
      if (filter === "active") return !t.done;
      if (filter === "done") return t.done;
      return true;
    });
  }, [todos, filter]);

  const handleAdd = (e) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const item = {
      id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      priority: newPriority,
      done: false,
      createdAt: Date.now(),
    };
    setTodos((prev) => [item, ...prev]);
    setNewTitle("");
    setNewPriority("normal");
  };

  const toggleTodo = (id) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  };

  const deleteTodo = (id) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <section className="archive-view" aria-label="To-Do List">
      <header className="archive-header">
        <div className="archive-header__copy">
          <div className="archive-header__title-row">
            <h1 className="archive-header__title">To-Do List</h1>
            <span className="archive-header__count tabular-nums">
              {counts.active} active
            </span>
          </div>
          <p className="archive-header__subtitle">
            Capture quick tasks, track priorities, and check items off as you go.
          </p>
        </div>

        <div className="todo-header-actions">
          <div className="filter-tabs" role="tablist" aria-label="Filter tasks">
            {[
              { id: "all", label: `All (${counts.all})` },
              { id: "active", label: `Active (${counts.active})` },
              { id: "done", label: `Done (${counts.done})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                className={`filter-tab ${filter === tab.id ? "is-active" : ""}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {pendingDelete && (
        <div
          className="delete-confirm-banner archive-banner"
          role="alertdialog"
          aria-label="Confirm delete task"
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
                deleteTodo(pendingDelete.id);
                setPendingDelete(null);
              }}
            >
              Delete
            </button>
          </div>
        </div>
      )}

      <div className="archive-body">
        <form className="todo-compose-bar" onSubmit={handleAdd}>
          <input
            type="text"
            className="field-input todo-compose-input"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a task to your to-do list..."
            aria-label="New task title"
          />
          <div
            className="segmented-control todo-prio-switch"
            role="group"
            aria-label="Task priority"
          >
            {[
              { id: "normal", label: "Normal" },
              { id: "high", label: "High" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-control__btn ${
                  newPriority === opt.id ? "is-active" : ""
                }`}
                onClick={() => setNewPriority(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="btn-primary todo-add-btn"
            disabled={!newTitle.trim()}
          >
            <Plus size={16} strokeWidth={2.2} />
            <span>Add Task</span>
          </button>
        </form>

        {visibleTodos.length === 0 ? (
          <div className="empty-state empty-state--card">
            <div className="empty-state__icon" aria-hidden="true">
              <ListTodo size={22} strokeWidth={1.75} />
            </div>
            <h2 className="empty-state__title">
              {todos.length === 0
                ? "Your to-do list is empty"
                : "No tasks in this filter"}
            </h2>
            <p className="empty-state__hint">
              {todos.length === 0
                ? "Type a task above and click Add Task to get started."
                : "Switch tabs above to view your other tasks."}
            </p>
          </div>
        ) : (
          <div className="archive-list" role="list">
            {visibleTodos.map((item) => (
              <div
                key={item.id}
                role="listitem"
                className={`archive-row ${
                  item.priority === "high" && !item.done ? "is-high-priority" : ""
                }`}
              >
                <div className="today-row__left">
                  <button
                    type="button"
                    className={`check-toggle ${item.done ? "is-checked" : ""}`}
                    onClick={() => toggleTodo(item.id)}
                    aria-label={
                      item.done
                        ? `Mark "${item.title}" as incomplete`
                        : `Mark "${item.title}" as complete`
                    }
                  >
                    {item.done && <Check size={12} strokeWidth={2.5} />}
                  </button>

                  <div className="archive-row__main">
                    <div className="archive-row__title-line">
                      <span
                        className={`archive-row__title ${
                          item.done ? "is-done" : ""
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="archive-row__actions">
                  <button
                    type="button"
                    className="row-icon-btn row-icon-btn--danger"
                    onClick={() => {
                      setPendingDelete({ id: item.id, title: item.title });
                    }}
                    title="Delete task"
                    aria-label={`Delete "${item.title}"`}
                  >
                    <X size={15} strokeWidth={2.1} />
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
