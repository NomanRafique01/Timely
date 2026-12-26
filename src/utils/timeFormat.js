import { useEffect, useState } from "react";

export const TIME_FORMAT_STORAGE_KEY = "timely.timeFormat.v1";
const TIME_FORMAT_EVENT = "timely:time-format-change";

function pad2(n) {
  return String(n).padStart(2, "0");
}

export function getTimeFormat() {
  try {
    const saved = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
    if (saved === "24h" || saved === "12h") return saved;
  } catch {
    // Ignore storage errors
  }
  return "12h";
}

export function setTimeFormat(nextFormat) {
  const normalized = nextFormat === "24h" ? "24h" : "12h";
  try {
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(TIME_FORMAT_EVENT, { detail: normalized })
    );
  }
  return normalized;
}

export function useTimeFormat() {
  const [timeFormat, setFormatState] = useState(getTimeFormat);

  useEffect(() => {
    const onCustom = (e) => {
      const next = e?.detail === "24h" ? "24h" : "12h";
      setFormatState(next);
    };
    const onStorage = (e) => {
      if (e.key === TIME_FORMAT_STORAGE_KEY) {
        setFormatState(e.newValue === "24h" ? "24h" : "12h");
      }
    };
    window.addEventListener(TIME_FORMAT_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(TIME_FORMAT_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggleTimeFormat = () => {
    const next = timeFormat === "12h" ? "24h" : "12h";
    setTimeFormat(next);
    setFormatState(next);
  };

  const updateTimeFormat = (next) => {
    const normalized = setTimeFormat(next);
    setFormatState(normalized);
  };

  return [timeFormat, toggleTimeFormat, updateTimeFormat];
}

export function formatClockTime(
  date,
  format = getTimeFormat(),
  { showSeconds = false, padHour = false } = {}
) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const h = d.getHours();
  const m = pad2(d.getMinutes());
  const secPart = showSeconds ? `:${pad2(d.getSeconds())}` : "";

  if (format === "24h") {
    return `${pad2(h)}:${m}${secPart}`;
  }

  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const hourStr = padHour ? pad2(h12) : String(h12);
  return `${hourStr}:${m}${secPart} ${suffix}`;
}

export function formatTimeString(timeStr, format = getTimeFormat()) {
  const [rawH, rawM] = (timeStr || "06:00").split(":").map(Number);
  const h = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 6;
  const m = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;

  if (format === "24h") {
    return `${pad2(h)}:${pad2(m)}`;
  }

  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad2(m)} ${suffix}`;
}
