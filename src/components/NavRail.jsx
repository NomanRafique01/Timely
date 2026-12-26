import {
  LayoutDashboard,
  Compass,
  Inbox,
  CalendarClock,
  CalendarDays,
  AlarmClock,
  CheckCircle2,
  Plus,
  Tag,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "prayers", label: "Prayers", icon: Compass },
  { id: "all", label: "All Reminders", icon: Inbox },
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
  activeTag,
  onSelectTag,
  onCreate,
}) {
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

        {tags.length > 0 && (
          <div className="nav-rail__section">
            <div className="nav-rail__section-title">Categories</div>
            {tags.map(({ name, count }) => {
              const isActive = activeTag === name;
              return (
                <button
                  key={name}
                  type="button"
                  className={`nav-rail__item ${isActive ? "is-active" : ""}`}
                  onClick={() => onSelectTag(isActive ? null : name)}
                  title={name}
                >
                  <Tag size={15} strokeWidth={1.75} className="nav-rail__icon" />
                  <span className="nav-rail__label">{name}</span>
                  <span className="nav-rail__count tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      <div className="nav-rail__footer">
        <div className="shortcut-hint">
          <kbd>N</kbd>
          <span>New</span>
        </div>
        <div className="shortcut-hint">
          <kbd>Ctrl K</kbd>
          <span>Search</span>
        </div>
        <div className="shortcut-hint">
          <kbd>J</kbd>/<kbd>K</kbd>
          <span>Navigate</span>
        </div>
      </div>
    </aside>
  );
}
