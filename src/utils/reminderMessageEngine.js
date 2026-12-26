/**
 * Intelligent Reminder Spoken-Message Engine & Recurrence Calculator.
 * Produces crisp, natural, time-aware spoken alerts for every reminder.
 */

export function formatTime12hFromDate(date) {
  const h = date.getHours();
  const m = date.getMinutes();
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatDueTime12h(dueAt) {
  if (!dueAt) return formatTime12hFromDate(new Date());
  const d = new Date(dueAt);
  if (Number.isNaN(d.getTime())) return formatTime12hFromDate(new Date());
  return formatTime12hFromDate(d);
}

function cleanTitleForSpeech(title) {
  const t = (title || "").trim().replace(/[.!?]+$/, "");
  return t || "your scheduled reminder";
}

function extractBriefCue(notes) {
  if (!notes || typeof notes !== "string") return "";
  const firstLine = notes
    .split(/\r?\n/)[0]
    .trim()
    .replace(/\s+/g, " ");
  if (!firstLine || firstLine.length > 72) return "";
  // Avoid repeating generic boilerplate
  if (/^scheduled daily prayer reminder\.?$/i.test(firstLine)) return "";
  return firstLine.replace(/[.!?]+$/, "");
}

function detectIntent(title, tag) {
  const text = `${title || ""} ${tag || ""}`.toLowerCase();

  if (
    /\b(standup|meeting|sync|call|zoom|teams|meet|interview|huddle|1:1|one-on-one|demo|presentation)\b/.test(
      text
    )
  ) {
    return "meeting";
  }
  if (
    /\b(hydrate|water|drink|stretch|walk|break|eyes?|posture|medicine|pill|vitamin|workout|gym|run|health|sleep|rest)\b/.test(
      text
    ) ||
    /^health$/i.test((tag || "").trim())
  ) {
    return "health";
  }
  if (
    /\b(submit|deadline|deploy|release|review|pr|pull request|pay|bill|invoice|renew|tax|rent|send|ship|publish|report)\b/.test(
      text
    ) ||
    /^(work|engineering|admin|finance)$/i.test((tag || "").trim())
  ) {
    return "deadline";
  }
  if (
    /\b(study|read|reading|class|lecture|exam|quiz|practice|learn|course|homework|assignment)\b/.test(
      text
    ) ||
    /^(study|learning|education)$/i.test((tag || "").trim())
  ) {
    return "study";
  }
  if (
    /\b(prayer|pray|salah|namaz|dua|worship|devotion|meditation|shabbat|puja|aarti|vespers|matins)\b/.test(
      text
    ) ||
    /^faith$/i.test((tag || "").trim())
  ) {
    return "faith";
  }
  return "general";
}

function applyTemplateTokens(template, reminder, timeLabel) {
  const cleanTitle = cleanTitleForSpeech(reminder.title);
  const tag = (reminder.tag || "General").trim();
  const cue = extractBriefCue(reminder.notes);

  return template
    .replace(/\{time\}/gi, timeLabel)
    .replace(/\{title\}/gi, cleanTitle)
    .replace(/\{tag\}/gi, tag)
    .replace(/\{notes\}/gi, cue)
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates the final spoken message for a reminder.
 * Uses custom `spokenMessage` if provided (with optional {time}/{title}/{tag}/{notes} tokens),
 * otherwise crafts a context-aware natural alert.
 */
export function buildReminderSpokenMessage(reminder, referenceDate = null) {
  if (!reminder) return "";

  const timeLabel = referenceDate
    ? formatTime12hFromDate(referenceDate)
    : formatDueTime12h(reminder.dueAt);

  if (reminder.spokenMessage && reminder.spokenMessage.trim()) {
    return applyTemplateTokens(reminder.spokenMessage.trim(), reminder, timeLabel);
  }

  const title = cleanTitleForSpeech(reminder.title);
  const intent = detectIntent(title, reminder.tag);
  const isHigh = reminder.priority === "high";
  const isSnoozed = reminder.status === "snoozed";
  const cue = extractBriefCue(reminder.notes);

  const prefix = isSnoozed ? `Snooze complete — it's ${timeLabel}.` : `It's ${timeLabel},`;

  let body = "";
  switch (intent) {
    case "meeting":
      body = isHigh
        ? `priority session starting: ${title}.`
        : `time to join ${title}.`;
      break;
    case "health":
      body = `take a moment to ${title.charAt(0).toLowerCase() + title.slice(1)}.`;
      break;
    case "deadline":
      body = isHigh
        ? `high-priority deadline: ${title}.`
        : `scheduled action: ${title}.`;
      break;
    case "study":
      body = `focus session ready: ${title}.`;
      break;
    case "faith":
      body = `time for ${title}.`;
      break;
    default:
      body = isHigh
        ? `priority reminder: ${title}.`
        : `time for ${title}.`;
      break;
  }

  let message = `${prefix} ${body}`.replace(/\s+/g, " ").trim();

  // Append short note cue if it adds useful context and keeps speech concise
  if (cue && !title.toLowerCase().includes(cue.toLowerCase()) && message.length + cue.length < 130) {
    message = `${message} ${cue}.`;
  }

  return message;
}

/**
 * Formats a repeat rule into a concise human-readable label.
 */
export function formatRepeatLabel(repeat) {
  if (!repeat || repeat === "none") return "";
  if (repeat === "daily") return "Daily";
  if (repeat === "weekdays") return "Weekdays";
  if (repeat === "weekly") return "Weekly";

  if (repeat.startsWith("every:")) {
    const [, rawCount, unit] = repeat.split(":");
    const count = Math.max(1, parseInt(rawCount, 10) || 1);
    const singular = {
      minutes: "min",
      hours: "hr",
      days: "day",
      weeks: "wk",
      months: "mo",
    }[unit] || unit;
    return count === 1 ? `Every ${singular}` : `Every ${count} ${singular}s`;
  }

  if (repeat.startsWith("days:")) {
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const days = repeat
      .slice(5)
      .split(",")
      .map((d) => parseInt(d, 10))
      .filter((d) => d >= 0 && d <= 6);
    if (days.length === 0) return "Custom";
    return days.map((d) => names[d]).join(", ");
  }

  return repeat;
}

/**
 * Computes the next `dueAt` string ("YYYY-MM-DDTHH:mm") for repeating reminders.
 * Returns null when `repeat === "none"`.
 */
export function computeNextDueAt(dueAt, repeat) {
  if (!repeat || repeat === "none") return null;

  const base = dueAt ? new Date(dueAt) : new Date();
  if (Number.isNaN(base.getTime())) return null;

  const next = new Date(base.getTime());
  const now = Date.now();

  let advanceOnce = (d) => {
    d.setDate(d.getDate() + 1);
  };

  if (repeat === "weekly") {
    advanceOnce = (d) => d.setDate(d.getDate() + 7);
  } else if (repeat === "weekdays") {
    advanceOnce = (d) => {
      do {
        d.setDate(d.getDate() + 1);
      } while (d.getDay() === 0 || d.getDay() === 6);
    };
  } else if (repeat.startsWith("every:")) {
    const [, rawCount, unit] = repeat.split(":");
    const count = Math.max(1, parseInt(rawCount, 10) || 1);
    advanceOnce = (d) => {
      if (unit === "minutes") d.setMinutes(d.getMinutes() + count);
      else if (unit === "hours") d.setHours(d.getHours() + count);
      else if (unit === "weeks") d.setDate(d.getDate() + count * 7);
      else if (unit === "months") d.setMonth(d.getMonth() + count);
      else d.setDate(d.getDate() + count);
    };
  } else if (repeat.startsWith("days:")) {
    const targetDays = new Set(
      repeat
        .slice(5)
        .split(",")
        .map((n) => parseInt(n, 10))
        .filter((n) => n >= 0 && n <= 6)
    );
    if (targetDays.size > 0) {
      advanceOnce = (d) => {
        let safety = 0;
        do {
          d.setDate(d.getDate() + 1);
          safety++;
        } while (!targetDays.has(d.getDay()) && safety < 8);
      };
    }
  }

  advanceOnce(next);
  // If the app was closed for multiple intervals, advance into the future
  let guard = 0;
  while (next.getTime() <= now && guard < 1000) {
    advanceOnce(next);
    guard++;
  }

  const pad = (n) => String(n).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(
    next.getDate()
  )}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
}
