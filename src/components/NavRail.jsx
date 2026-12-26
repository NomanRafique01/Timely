import { useState } from "react";
import {
  LayoutDashboard,
  Compass,
  Inbox,
  CalendarClock,
  CalendarDays,
  AlarmClock,
  CheckCircle2,
  ListTodo,
  Droplets,
  Plus,
  Tag,
  X,
  Info,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "all", label: "All Reminders", icon: Inbox },
  { id: "todo", label: "To-Do List", icon: ListTodo },
  { id: "water", label: "Water", icon: Droplets },
  { id: "prayers", label: "Prayers", icon: Compass },
  { id: "today", label: "Today", icon: CalendarClock },
  { id: "upcoming", label: "Upcoming", icon: CalendarDays },
  { id: "snoozed", label: "Snoozed", icon: AlarmClock },
  { id: "done", label: "Completed", icon: CheckCircle2 },
];

export function NavRail({
  activeView,
  onSelectView,
  counts,
  tags,
  customCategories = [],
  activeTag,
  onSelectTag,
  onAddCategory,
  onDeleteCategory,
  onCreate,
}) {
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");

  const handleAddCatSubmit = (e) => {
    e.preventDefault();
    const added = onAddCategory?.(newCatName);
    if (added) {
      setNewCatName("");
      setAddingCat(false);
    }
  };

  return (
    <aside className="nav-rail" aria-label="Reminder views">
      <div className="nav-rail__header">
        <div className="nav-rail__brand">
          <img src="/icon.png" alt="" className="nav-rail__logo" aria-hidden="true" />
          <span className="nav-rail__title">Timely</span>
        </div>
        <button
          type="button"
          className="btn-primary nav-rail__new-btn"
          onClick={() => onCreate()}
          title="New reminder (N)"
        >
          <Plus size={16} strokeWidth={2} />
          <span className="nav-rail__btn-label">New Reminder</span>
        </button>
      </div>

      <nav className="nav-rail__list">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeView === id && !activeTag;
          return (
            <button
              key={id}
              type="button"
              className={`nav-rail__item ${isActive ? "is-active" : ""}`}
              onClick={() => {
                onSelectTag(null);
                onSelectView(id);
              }}
              title={label}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon size={17} strokeWidth={1.75} className="nav-rail__icon" />
              <span className="nav-rail__label">{label}</span>
              {counts[id] !== undefined && (
                <span className="nav-rail__count tabular-nums">
                  {counts[id]}
                </span>
              )}
            </button>
          );
        })}

        <div className="nav-rail__section">
          <div className="nav-rail__section-header">
            <span className="nav-rail__section-title">Categories</span>
            {onAddCategory && (
              <button
                type="button"
                className="nav-rail__section-add"
                onClick={() => setAddingCat((prev) => !prev)}
                title="Add custom category"
                aria-label="Add custom category"
              >
                <Plus size={13} strokeWidth={2.2} />
              </button>
            )}
          </div>

          {addingCat && (
            <form className="nav-rail__cat-form" onSubmit={handleAddCatSubmit}>
              <input
                type="text"
                className="nav-rail__cat-input"
                placeholder="Category name..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                autoFocus
                aria-label="New category name"
              />
              <button type="submit" className="nav-rail__cat-save">
                Add
              </button>
            </form>
          )}

          {tags.map(({ name, count }) => {
            const isActive = activeTag === name;
            const isCustom = customCategories.some(
              (c) => c.toLowerCase() === name.toLowerCase()
            );
            return (
              <div key={name} className="nav-rail__tag-row">
                <button
                  type="button"
                  className={`nav-rail__item ${isActive ? "is-active" : ""}`}
                  onClick={() => onSelectTag(isActive ? null : name)}
                  title={name}
                >
                  <Tag size={15} strokeWidth={1.75} className="nav-rail__icon" />
                  <span className="nav-rail__label">{name}</span>
                  <span className="nav-rail__count tabular-nums">{count}</span>
                </button>
                {isCustom && onDeleteCategory && (
                  <button
                    type="button"
                    className="nav-rail__tag-remove"
                    onClick={() => onDeleteCategory(name)}
                    title={`Remove "${name}" category`}
                    aria-label={`Remove "${name}" category`}
                  >
                    <X size={11} strokeWidth={2.2} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      <footer className="nav-rail__footer">
        <button
          type="button"
          className={`nav-rail__item ${
            activeView === "about" && !activeTag ? "is-active" : ""
          }`}
          onClick={() => {
            onSelectTag(null);
            onSelectView("about");
          }}
          title="About"
          aria-current={activeView === "about" && !activeTag ? "page" : undefined}
        >
          <Info size={17} strokeWidth={1.75} className="nav-rail__icon" />
          <span className="nav-rail__label">About</span>
        </button>
      </footer>
    </aside>
  );
}
