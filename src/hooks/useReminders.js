import { useState, useEffect, useCallback } from "react";
import { INITIAL_REMINDERS } from "../data/initialReminders";

const STORAGE_KEY = "timely.reminders.v1";

export function useReminders() {
  const [reminders, setReminders] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to initial seed
    }
    return INITIAL_REMINDERS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // Ignore storage quota errors
    }
  }, [reminders]);

  const createReminder = useCallback((initialTitle = "Untitled reminder") => {
    const defaultDue = new Date(Date.now() + 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16);
    const newItem = {
      id: `rem-${Date.now()}`,
      title: initialTitle.trim() || "Untitled reminder",
      notes: "",
      dueAt: defaultDue,
      repeat: "none",
      priority: "normal",
      status: "scheduled",
      tag: "General",
    };
    setReminders((prev) => [newItem, ...prev]);
    return newItem.id;
  }, []);

  const updateReminder = useCallback((id, patch) => {
    setReminders((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }, []);

  const toggleDone = useCallback((id) => {
    setReminders((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === "done" ? "scheduled" : "done",
            }
          : item
      )
    );
  }, []);

  const snoozeReminder = useCallback((id, minutes) => {
    const nextDue = new Date(Date.now() + minutes * 60 * 1000)
      .toISOString()
      .slice(0, 16);
    setReminders((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, dueAt: nextDue, status: "snoozed" } : item
      )
    );
  }, []);

  const deleteReminder = useCallback((id) => {
    setReminders((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return {
    reminders,
    createReminder,
    updateReminder,
    toggleDone,
    snoozeReminder,
    deleteReminder,
  };
}
