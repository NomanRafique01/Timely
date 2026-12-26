import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { INITIAL_REMINDERS } from "../data/initialReminders";

const STORAGE_KEY = "timely.reminders.v1";
const HISTORY_STORAGE_KEY = "timely.history.v1";

function toLocalDateTimeString(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function useReminders() {
  const [reminders, setReminders] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to empty list
    }
    return INITIAL_REMINDERS;
  });

  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const dbHydratedRef = useRef(false);
  const skipNextDbSaveRef = useRef(false);

  // Hydrate from local SQLite database on mount
  useEffect(() => {
    let active = true;

    async function hydrateFromSqlite() {
      try {
        const rows = await invoke("db_load_reminders");
        if (!active) return;
        if (Array.isArray(rows) && rows.length > 0) {
          skipNextDbSaveRef.current = true;
          setReminders(rows);
        } else if (reminders.length > 0) {
          // Persist existing local reminders if SQLite is empty
          await invoke("db_save_reminders", { reminders }).catch(() => {});
        }
      } catch {
        // Running outside Tauri (plain Vite preview): keep localStorage
      } finally {
        if (active) dbHydratedRef.current = true;
      }

      try {
        const logs = await invoke("db_get_history", { limit: 120 });
        if (active && Array.isArray(logs)) {
          setHistory(logs);
        }
      } catch {
        // Ignore outside Tauri
      }
    }

    hydrateFromSqlite();

    let unlisten = null;
    listen("reminders-updated", () => {
      invoke("db_load_reminders")
        .then((rows) => {
          if (active && Array.isArray(rows)) {
            skipNextDbSaveRef.current = true;
            setReminders(rows);
          }
        })
        .catch(() => {});
      invoke("db_get_history", { limit: 120 })
        .then((logs) => {
          if (active && Array.isArray(logs)) {
            setHistory(logs);
          }
        })
        .catch(() => {});
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      active = false;
      if (unlisten) unlisten();
    };
  }, []);

  // Persist reminders to localStorage + SQLite
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // Ignore storage quota errors
    }
    if (skipNextDbSaveRef.current) {
      skipNextDbSaveRef.current = false;
      return;
    }
    if (dbHydratedRef.current) {
      invoke("db_save_reminders", { reminders }).catch(() => {});
    }
  }, [reminders]);

  // Persist history fallback to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const logHistory = useCallback(({ reminderId = "", title, message = "", kind = "triggered" }) => {
    const optimistic = {
      id: Date.now() + Math.random(),
      reminderId,
      title,
      message,
      kind,
      createdAt: Date.now(),
    };
    setHistory((prev) => [optimistic, ...prev].slice(0, 120));

    invoke("db_log_history", {
      entry: { reminderId, title, message, kind },
    })
      .then((saved) => {
        if (saved && typeof saved.id === "number") {
          setHistory((prev) =>
            prev.map((item) => (item.id === optimistic.id ? saved : item))
          );
        }
      })
      .catch(() => {});
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    invoke("db_clear_history").catch(() => {});
  }, []);

  const clearCompleted = useCallback(() => {
    setReminders((prev) => prev.filter((item) => item.status !== "done"));
  }, []);

  const createReminder = useCallback(
    (initial = "Untitled reminder") => {
      const data =
        initial && typeof initial === "object"
          ? initial
          : { title: typeof initial === "string" ? initial : "" };
      const cleanTitle = (data.title || "").trim() || "Untitled reminder";
      const defaultDue = toLocalDateTimeString(
        new Date(Date.now() + 15 * 60 * 1000)
      );
      const newItem = {
        id: `rem-${Date.now()}`,
        title: cleanTitle,
        notes: data.notes || "",
        spokenMessage: data.spokenMessage || "",
        dueAt: data.dueAt || defaultDue,
        repeat: data.repeat || "none",
        priority: data.priority || "normal",
        status: data.status || "scheduled",
        tag: (data.tag || "").trim() || "General",
      };
      setReminders((prev) => [newItem, ...prev]);
      logHistory({
        reminderId: newItem.id,
        title: cleanTitle,
        message: "Reminder created",
        kind: "created",
      });
      return newItem.id;
    },
    [logHistory]
  );

  const updateReminder = useCallback((id, patch) => {
    setReminders((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }, []);

  const toggleDone = useCallback(
    (id) => {
      setReminders((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextStatus = item.status === "done" ? "scheduled" : "done";
          logHistory({
            reminderId: item.id,
            title: item.title,
            message:
              nextStatus === "done" ? "Marked completed" : "Reopened reminder",
            kind: nextStatus === "done" ? "completed" : "reopened",
          });
          return { ...item, status: nextStatus };
        })
      );
    },
    [logHistory]
  );

  const snoozeReminder = useCallback(
    (id, minutes) => {
      const nextDue = toLocalDateTimeString(
        new Date(Date.now() + minutes * 60 * 1000)
      );
      setReminders((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          logHistory({
            reminderId: item.id,
            title: item.title,
            message: `Snoozed by ${minutes}m`,
            kind: "snoozed",
          });
          return { ...item, dueAt: nextDue, status: "snoozed" };
        })
      );
    },
    [logHistory]
  );

  const deleteReminder = useCallback(
    (id) => {
      setReminders((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) {
          logHistory({
            reminderId: target.id,
            title: target.title,
            message: "Reminder deleted",
            kind: "deleted",
          });
        }
        return prev.filter((item) => item.id !== id);
      });
    },
    [logHistory]
  );

  const upsertPrayerReminder = useCallback(
    (payload) => {
      setReminders((prev) => {
        const existingIdx = prev.findIndex(
          (item) => item.prayerKey === payload.prayerKey && item.status !== "done"
        );
        if (existingIdx !== -1) {
          return prev.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  title: payload.title,
                  notes: payload.notes,
                  spokenMessage: payload.spokenMessage || item.spokenMessage,
                  dueAt: payload.dueAt,
                  repeat: payload.repeat,
                  priority: payload.priority,
                  tag: "Faith",
                  status: "scheduled",
                }
              : item
          );
        }
        const newItem = {
          id: `rem-prayer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          prayerKey: payload.prayerKey,
          title: payload.title,
          notes: payload.notes,
          spokenMessage: payload.spokenMessage || "",
          dueAt: payload.dueAt,
          repeat: payload.repeat,
          priority: payload.priority,
          status: "scheduled",
          tag: "Faith",
        };
        logHistory({
          reminderId: newItem.id,
          title: payload.title,
          message: payload.notes || "Prayer reminder scheduled",
          kind: "scheduled",
        });
        return [newItem, ...prev];
      });
    },
    [logHistory]
  );

  const removePrayerReminder = useCallback((prayerKey) => {
    setReminders((prev) =>
      prev.filter((item) => item.prayerKey !== prayerKey)
    );
  }, []);

  const scheduleAllPrayers = useCallback((items) => {
    setReminders((prev) => {
      const incomingMap = new Map(items.map((it) => [it.prayerKey, it]));
      const updated = prev.map((existing) => {
        if (
          existing.prayerKey &&
          incomingMap.has(existing.prayerKey) &&
          existing.status !== "done"
        ) {
          const next = incomingMap.get(existing.prayerKey);
          incomingMap.delete(existing.prayerKey);
          return {
            ...existing,
            title: next.title,
            notes: next.notes,
            spokenMessage: next.spokenMessage || existing.spokenMessage,
            dueAt: next.dueAt,
            repeat: next.repeat,
            priority: next.priority,
            tag: "Faith",
            status: "scheduled",
          };
        }
        return existing;
      });
      const created = Array.from(incomingMap.values()).map((next, i) => ({
        id: `rem-prayer-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        prayerKey: next.prayerKey,
        title: next.title,
        notes: next.notes,
        spokenMessage: next.spokenMessage || "",
        dueAt: next.dueAt,
        repeat: next.repeat,
        priority: next.priority,
        status: "scheduled",
        tag: "Faith",
      }));
      return [...created, ...updated];
    });
  }, []);

  return {
    reminders,
    history,
    logHistory,
    clearHistory,
    clearCompleted,
    createReminder,
    updateReminder,
    toggleDone,
    snoozeReminder,
    deleteReminder,
    upsertPrayerReminder,
    removePrayerReminder,
    scheduleAllPrayers,
  };
}
