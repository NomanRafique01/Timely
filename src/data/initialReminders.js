const now = new Date();

function toLocalDateTime(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function offsetMinutes(mins) {
  return toLocalDateTime(new Date(now.getTime() + mins * 60 * 1000));
}

function offsetDaysAt(days, hour, minute) {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return toLocalDateTime(d);
}

export const INITIAL_REMINDERS = [
  {
    id: "rem-1",
    title: "Standup sync with design team",
    notes: "Review gray-white token contrast and 14-frame character walk cycle specs.",
    dueAt: offsetMinutes(25),
    repeat: "weekdays",
    priority: "high",
    status: "scheduled",
    tag: "Work",
  },
  {
    id: "rem-2",
    title: "Hydrate & step away from desk",
    notes: "20-20-20 eye break and stretch.",
    dueAt: offsetMinutes(55),
    repeat: "daily",
    priority: "normal",
    status: "scheduled",
    tag: "Health",
  },
  {
    id: "rem-3",
    title: "Submit Rust backend PR for review",
    notes: "Include unit tests for the scheduler ticker and app-data persistence.",
    dueAt: offsetDaysAt(0, 17, 30),
    repeat: "none",
    priority: "high",
    status: "scheduled",
    tag: "Engineering",
  },
  {
    id: "rem-4",
    title: "Renew domain & SSL certificate",
    notes: "Check auto-renewal settings in registrar console.",
    dueAt: offsetDaysAt(1, 10, 0),
    repeat: "none",
    priority: "normal",
    status: "snoozed",
    tag: "Admin",
  },
  {
    id: "rem-5",
    title: "Weekly desktop build & smoke test",
    notes: "Verify 768px, 1024px, 1440px, and 2560px layouts before tagging release.",
    dueAt: offsetDaysAt(3, 14, 0),
    repeat: "weekly",
    priority: "normal",
    status: "scheduled",
    tag: "Release",
  },
  {
    id: "rem-6",
    title: "Export final sprite sheet dimensions",
    notes: "Confirm 14 frames at 128x128px with transparent padding.",
    dueAt: offsetDaysAt(-1, 16, 0),
    repeat: "none",
    priority: "normal",
    status: "done",
    tag: "Design",
  },
];
