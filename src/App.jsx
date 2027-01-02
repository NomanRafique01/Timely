import { useState, useMemo, useRef, useEffect, lazy, Suspense } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Play } from "lucide-react";
import { useReminders } from "./hooks/useReminders";
import { NavRail } from "./components/NavRail";
import { ReminderList } from "./components/ReminderList";
import { ReminderInspector } from "./components/ReminderInspector";
const CharacterOverlay = lazy(() =>
  import("./components/CharacterOverlay").then((m) => ({
    default: m.CharacterOverlay,
  }))
);
import { DashboardHero } from "./components/DashboardHero";
import { AboutView } from "./components/AboutView";
import { QuickAddWindow } from "./components/QuickAddWindow";
import { QuickTodoWindow } from "./components/QuickTodoWindow";
import { PrayerSection } from "./components/PrayerSection";
import { StatusArchiveView } from "./components/StatusArchiveView";
import { UpcomingCalendarView } from "./components/UpcomingCalendarView";
import { TodayView } from "./components/TodayView";
import { TodoSection, loadActiveTodoCount } from "./components/TodoSection";
import {
  WaterSection,
  WATER_STORAGE_KEY,
  buildWaterAlertMessage,
  loadInitialWaterState,
} from "./components/WaterSection";
import {
  buildReminderSpokenMessage,
  computeNextDueAt,
} from "./utils/reminderMessageEngine";
import "./components/App.css";

const VIEW_TITLES = {
  prayers: "Prayer Schedule",
  all: "All Reminders",
  today: "Today",
  upcoming: "Upcoming",
  snoozed: "Snoozed",
  done: "Completed",
  about: "About",
};

function defaultFutureDueAt(offsetMinutes = 15) {
  const d = new Date(Date.now() + offsetMinutes * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatNextCountdown(reminders) {
  const upcoming = reminders
    .filter((r) => r.status !== "done" && r.dueAt)
    .map((r) => ({ ...r, ms: new Date(r.dueAt).getTime() }))
    .filter((r) => r.ms >= Date.now())
    .sort((a, b) => a.ms - b.ms)[0];

  if (!upcoming) return "No upcoming";
  const diffMins = Math.max(1, Math.round((upcoming.ms - Date.now()) / 60000));
  if (diffMins < 60) return `In ${diffMins}m`;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return mins > 0 ? `In ${hrs}h ${mins}m` : `In ${hrs}h`;
}

function AgentOverlayWindow() {
  const [state, setState] = useState({
    playing: false,
    runId: 0,
    scale: 1.25,
    message: "",
  });
  const queueRef = useRef([]);
  const playingRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.add("is-agent-overlay");
    let unlisten = null;

    const trigger = (payload) => {
      if (!payload) return;
      if (playingRef.current) {
        queueRef.current.push(payload);
        return;
      }
      playingRef.current = true;
      setState({
        playing: true,
        runId: payload.runId || Date.now(),
        scale: payload.scale || 1.25,
        message: payload.message || "",
      });
    };

    invoke("take_pending_agent_summon")
      .then((items) => {
        if (Array.isArray(items)) {
          items.forEach(trigger);
        } else if (items) {
          trigger(items);
        }
      })
      .catch(() => {});

    listen("agent-summon", (event) => {
      trigger(event.payload);
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      document.documentElement.classList.remove("is-agent-overlay");
      if (unlisten) unlisten();
    };
  }, []);

  const advanceOrHide = () => {
    const next = queueRef.current.shift();
    if (next) {
      playingRef.current = true;
      setState({
        playing: true,
        runId: next.runId || Date.now(),
        scale: next.scale || 1.25,
        message: next.message || "",
      });
      return;
    }
    playingRef.current = false;
    setState((prev) => ({ ...prev, playing: false }));
    invoke("hide_agent_overlay").catch(() => {});
  };

  useEffect(() => {
    if (!state.playing) return;
    const guardId = window.setTimeout(advanceOrHide, 25000);
    return () => window.clearTimeout(guardId);
  }, [state.playing, state.runId]);

  if (!state.playing) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <CharacterOverlay
        isPlaying={state.playing}
        runId={state.runId}
        characterScale={state.scale}
        message={state.message}
        onComplete={advanceOrHide}
      />
    </Suspense>
  );
}

export default function App() {
  const params =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;

  if (params?.get("overlay") === "agent") {
    return <AgentOverlayWindow />;
  }

  if (params?.get("window") === "quick-add") {
    return <QuickAddWindow />;
  }

  if (params?.get("window") === "quick-todo") {
    return <QuickTodoWindow />;
  }

  return <MainApp />;
}

function MainApp() {
  const {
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
  } = useReminders();

  const [activeView, setActiveView] = useState("dashboard");
  const [activeTag, setActiveTag] = useState(null);
  const [customCategories, setCustomCategories] = useState(() => {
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
  });
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState(() => reminders[0]?.id ?? null);
  const [draftReminder, setDraftReminder] = useState(null);
  const [recentlyCompletedIds, setRecentlyCompletedIds] = useState(() => new Set());
  const [todoCount, setTodoCount] = useState(loadActiveTodoCount);
  const [waterState, setWaterState] = useState(loadInitialWaterState);
  const [agentPlaying, setAgentPlaying] = useState(false);
  const [agentRunId, setAgentRunId] = useState(0);
  const [characterScale, setCharacterScale] = useState(1.25);
  const [agentMessage, setAgentMessage] = useState(() => {
    try {
      return (
        localStorage.getItem("timely.agentMessage") ||
        "Target confirmed. Briefing is on schedule — stand by for updates."
      );
    } catch {
      return "Target confirmed. Briefing is on schedule — stand by for updates.";
    }
  });
  const [appInfo, setAppInfo] = useState({
    name: "Timely",
    version: "0.1.0",
    phase: "Phase 1 — Core Dashboard",
  });

  const searchInputRef = useRef(null);

  useEffect(() => {
    invoke("show_main_window").catch(() => {});
    const syncVisibilityClass = () => {
      document.documentElement.classList.toggle("is-window-hidden", document.hidden);
    };
    const clearHiddenOnFocus = () => {
      document.documentElement.classList.remove("is-window-hidden");
    };
    syncVisibilityClass();
    document.addEventListener("visibilitychange", syncVisibilityClass);
    window.addEventListener("focus", clearHiddenOnFocus);

    let unlistenTodos = null;
    listen("todos-updated", () => {
      setTodoCount(loadActiveTodoCount());
    })
      .then((fn) => {
        unlistenTodos = fn;
      })
      .catch(() => {});

    let unlistenReset = null;
    listen("reset-to-dashboard", () => {
      setActiveView("dashboard");
      setActiveTag(null);
      setDraftReminder(null);
      setSearchQuery("");
      setPriorityFilter("all");
    })
      .then((fn) => {
        unlistenReset = fn;
      })
      .catch(() => {});

    let unlistenWater = null;
    listen("water-triggered", (event) => {
      const ts = typeof event.payload === "number" ? event.payload : Date.now();
      setWaterState((prev) => ({ ...prev, lastTriggeredAt: ts }));
    })
      .then((fn) => {
        unlistenWater = fn;
      })
      .catch(() => {});

    invoke("get_app_info")
      .then((info) => {
        if (info?.name) setAppInfo(info);
      })
      .catch(() => {
        // Running in browser Vite preview without Tauri shell
      });
    return () => {
      document.removeEventListener("visibilitychange", syncVisibilityClass);
      window.removeEventListener("focus", clearHiddenOnFocus);
      if (unlistenTodos) unlistenTodos();
      if (unlistenReset) unlistenReset();
      if (unlistenWater) unlistenWater();
    };
  }, []);

  const counts = useMemo(() => {
    const todayStr = new Date().toDateString();
    return {
      all: reminders.filter((r) => r.status !== "done").length,
      todo: todoCount,
      today: reminders.filter(
        (r) =>
          r.status !== "done" &&
          r.dueAt &&
          new Date(r.dueAt).toDateString() === todayStr
      ).length,
      upcoming: reminders.filter(
        (r) =>
          r.status === "scheduled" &&
          r.dueAt &&
          new Date(r.dueAt).getTime() > Date.now()
      ).length,
      snoozed: reminders.filter((r) => r.status === "snoozed").length,
      done: reminders.filter((r) => r.status === "done").length,
      prayers: reminders.filter((r) => r.prayerKey && r.status !== "done").length,
    };
  }, [reminders, todoCount]);

  const summary = useMemo(() => {
    const active = reminders.filter((r) => r.status !== "done");
    const overdue = active.filter(
      (r) => r.dueAt && new Date(r.dueAt).getTime() < Date.now()
    ).length;
    const high = active.filter((r) => r.priority === "high").length;
    return {
      dueToday: counts.today,
      overdue,
      high,
      nextLabel: formatNextCountdown(reminders),
    };
  }, [reminders, counts.today]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "timely.customCategories.v1",
        JSON.stringify(customCategories)
      );
    } catch {
      // Ignore storage errors
    }
  }, [customCategories]);

  const addCustomCategory = (name) => {
    const clean = (name || "").trim();
    if (!clean) return null;
    setCustomCategories((prev) => {
      if (prev.some((c) => c.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return [...prev, clean];
    });
    return clean;
  };

  const deleteCustomCategory = (name) => {
    setCustomCategories((prev) =>
      prev.filter((c) => c.toLowerCase() !== name.toLowerCase())
    );
    if (activeTag && activeTag.toLowerCase() === name.toLowerCase()) {
      setActiveTag(null);
    }
  };

  const tags = useMemo(() => {
    const map = new Map();
    for (const cat of customCategories) {
      map.set(cat, 0);
    }
    for (const r of reminders) {
      if (r.status === "done" || !r.tag) continue;
      map.set(r.tag, (map.get(r.tag) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [reminders, customCategories]);

  useEffect(() => {
    try {
      localStorage.setItem(WATER_STORAGE_KEY, JSON.stringify(waterState));
    } catch {
      // Ignore storage quota errors
    }
    invoke("db_save_water_config", {
      config: {
        enabled: !!waterState.enabled,
        intervalMinutes: waterState.intervalMinutes || 60,
        startTime: waterState.startTime || "08:00",
        endTime: waterState.endTime || "22:00",
        count: waterState.count || 0,
        goal: waterState.goal || 8,
        lastTriggeredAt: waterState.lastTriggeredAt || 0,
      },
    }).catch(() => {});
  }, [waterState]);

  const updateWaterState = (patch) => {
    setWaterState((prev) => ({ ...prev, ...patch }));
  };

  useEffect(() => {
    if (!waterState.enabled) return;
    // Inside Tauri, the Rust Condvar scheduler handles water alerts even when hidden to tray.
    if (typeof window !== "undefined" && window.__TAURI_INTERNALS__) {
      return undefined;
    }
    const checkWaterReminder = () => {
      const now = new Date();
      const [startH, startM] = (waterState.startTime || "08:00").split(":").map(Number);
      const [endH, endM] = (waterState.endTime || "22:00").split(":").map(Number);
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const startMins = (Number.isFinite(startH) ? startH : 8) * 60 + (Number.isFinite(startM) ? startM : 0);
      const endMins = (Number.isFinite(endH) ? endH : 22) * 60 + (Number.isFinite(endM) ? endM : 0);
      if (nowMins < startMins || nowMins > endMins) return;

      const intervalMs = Math.max(5, waterState.intervalMinutes || 60) * 60 * 1000;
      const last = waterState.lastTriggeredAt || 0;
      if (Date.now() - last >= intervalMs) {
        const spoken = buildWaterAlertMessage(waterState, now);
        setWaterState((prev) => ({ ...prev, lastTriggeredAt: Date.now() }));
        logHistory({
          reminderId: "water-reminder",
          title: "Water Reminder",
          message: spoken,
          kind: "triggered",
        });
        handleTriggerAgent(spoken);
      }
    };

    const timer = window.setInterval(checkWaterReminder, 15000);
    return () => window.clearInterval(timer);
  }, [waterState]);

  useEffect(() => {
    setRecentlyCompletedIds(new Set());
  }, [activeView, activeTag]);

  const handleToggleDone = (id) => {
    const target = reminders.find((r) => r.id === id);
    if (target) {
      setRecentlyCompletedIds((prev) => {
        const next = new Set(prev);
        if (target.status !== "done") {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
    }
    toggleDone(id);
  };

  const filteredReminders = useMemo(() => {
    const todayStr = new Date().toDateString();
    const q = searchQuery.trim().toLowerCase();

    return reminders
      .filter((r) => {
        const keepChecked =
          r.status === "done" && recentlyCompletedIds.has(r.id);

        if (activeTag) {
          return (r.status !== "done" || keepChecked) && r.tag === activeTag;
        }
        if (activeView === "all") return r.status !== "done" || keepChecked;
        if (activeView === "today") {
          return (
            (r.status !== "done" || keepChecked) &&
            r.dueAt &&
            new Date(r.dueAt).toDateString() === todayStr
          );
        }
        if (activeView === "upcoming") {
          return (
            (r.status === "scheduled" || keepChecked) &&
            r.dueAt &&
            new Date(r.dueAt).getTime() > Date.now()
          );
        }
        if (activeView === "snoozed") return r.status === "snoozed" || keepChecked;
        if (activeView === "done") return r.status === "done";
        return true;
      })
      .filter((r) => {
        if (priorityFilter === "high") return r.priority === "high";
        if (priorityFilter === "overdue") {
          return (
            r.status !== "done" &&
            r.dueAt &&
            new Date(r.dueAt).getTime() < Date.now()
          );
        }
        return true;
      })
      .filter((r) => {
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.tag.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.dueAt || "").localeCompare(b.dueAt || ""));
  }, [reminders, activeView, activeTag, priorityFilter, searchQuery, recentlyCompletedIds]);

  const selectedReminder = useMemo(
    () =>
      draftReminder ??
      (reminders.find((r) => r.id === selectedId) ?? null),
    [draftReminder, reminders, selectedId]
  );

  const handleCreate = (title) => {
    const cleanTitle = typeof title === "string" ? title.trim() : "";
    setDraftReminder({
      id: `draft-${Date.now()}`,
      isNew: true,
      title: cleanTitle,
      notes: "",
      spokenMessage: "",
      dueAt: defaultFutureDueAt(15),
      repeat: "none",
      priority: "normal",
      status: "scheduled",
      tag: activeTag || "General",
    });
    setActiveTag(null);
    setActiveView("all");
    setPriorityFilter("all");
    setSelectedId(null);
  };

  const handleCreateOnDate = (date) => {
    const target = new Date(date);
    const now = new Date();
    if (target.toDateString() === now.toDateString()) {
      target.setTime(now.getTime() + 15 * 60 * 1000);
    } else {
      target.setHours(9, 0, 0, 0);
    }
    const pad = (n) => String(n).padStart(2, "0");
    const dueAt = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(
      target.getDate()
    )}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
    setDraftReminder({
      id: `draft-${Date.now()}`,
      isNew: true,
      title: "",
      notes: "",
      spokenMessage: "",
      dueAt,
      repeat: "none",
      priority: "normal",
      status: "scheduled",
      tag: "General",
    });
    setActiveTag(null);
    setActiveView("all");
    setPriorityFilter("all");
    setSelectedId(null);
  };

  const handleQuickPreset = (preset) => {
    const d = new Date(Date.now() + (preset.offsetMinutes ?? 60) * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    const dueAt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
      d.getDate()
    )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const id = createReminder(preset.title);
    updateReminder(id, {
      tag: preset.tag || "General",
      priority: preset.priority || "normal",
      repeat: preset.repeat || "none",
      notes: preset.notes || "",
      dueAt,
    });
    setSelectedId(id);
  };

  const handleSaveNewReminder = (data) => {
    createReminder(data);
    setDraftReminder(null);
    setSelectedId(null);
  };

  const handleDelete = (id) => {
    if (draftReminder && draftReminder.id === id) {
      setDraftReminder(null);
      return;
    }
    deleteReminder(id);
    if (selectedId === id) {
      setSelectedId(null);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isEditing =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === "Escape" && isEditing) {
        document.activeElement?.blur();
        return;
      }

      if (isEditing) return;

      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleCreate();
      } else if (e.key.toLowerCase() === "j") {
        e.preventDefault();
        const idx = filteredReminders.findIndex((r) => r.id === selectedId);
        const next = filteredReminders[idx + 1] ?? filteredReminders[0];
        if (next) setSelectedId(next.id);
      } else if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        const idx = filteredReminders.findIndex((r) => r.id === selectedId);
        const prev =
          filteredReminders[idx - 1] ??
          filteredReminders[filteredReminders.length - 1];
        if (prev) setSelectedId(prev.id);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filteredReminders, selectedId]);

  const [activeAgentMessage, setActiveAgentMessage] = useState(null);
  const triggeredPrayersRef = useRef(new Set());

  const handleTriggerAgent = (overrideMessage) => {
    const msg =
      typeof overrideMessage === "string" && overrideMessage.trim()
        ? overrideMessage.trim()
        : agentMessage;
    invoke("summon_agent_overlay", {
      scale: characterScale,
      message: msg,
    }).catch(() => {
      // Fallback to in-app overlay when running in plain browser Vite preview
      setActiveAgentMessage(msg);
      setAgentPlaying(true);
      setAgentRunId((n) => n + 1);
    });
  };

  useEffect(() => {
    // Inside Tauri, the Rust Condvar scheduler handles due reminders even when closed to tray.
    if (typeof window !== "undefined" && window.__TAURI_INTERNALS__) {
      return undefined;
    }
    const checkDueReminders = () => {
      const nowMs = Date.now();
      for (const r of reminders) {
        if (r.status === "done" || !r.dueAt) continue;
        const dueMs = new Date(r.dueAt).getTime();
        if (Number.isNaN(dueMs)) continue;
        const diff = nowMs - dueMs;
        if (diff >= 0 && diff < 120000) {
          const fireKey = `${r.id}:${r.dueAt}`;
          if (triggeredPrayersRef.current.has(fireKey)) continue;
          triggeredPrayersRef.current.add(fireKey);

          const spoken = buildReminderSpokenMessage(r);
          logHistory({
            reminderId: r.id,
            title: r.title,
            message: spoken,
            kind: "triggered",
          });
          handleTriggerAgent(spoken);

          const nextDue = computeNextDueAt(r.dueAt, r.repeat);
          if (nextDue) {
            updateReminder(r.id, { dueAt: nextDue, status: "scheduled" });
          } else {
            updateReminder(r.id, { status: "done" });
          }
        }
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [reminders]);

  const handleAgentMessageChange = (e) => {
    const val = e.target.value;
    setAgentMessage(val);
    try {
      localStorage.setItem("timely.agentMessage", val);
    } catch {
      // Ignore storage errors
    }
  };

  const currentTitle = activeTag ? `# ${activeTag}` : VIEW_TITLES[activeView];

  return (
    <div className="app-frame">
      <NavRail
        activeView={activeView}
        onSelectView={setActiveView}
        counts={counts}
        tags={tags}
        customCategories={customCategories}
        activeTag={activeTag}
        onSelectTag={setActiveTag}
        onAddCategory={addCustomCategory}
        onDeleteCategory={deleteCustomCategory}
        onCreate={handleCreate}
      />

      <div className="main-column">
        {activeView === "dashboard" && !activeTag ? (
          <DashboardHero
            summary={summary}
            counts={counts}
            waterState={waterState}
            onCreate={handleCreate}
            onQuickPreset={handleQuickPreset}
            onSelectView={setActiveView}
            onTriggerAgent={handleTriggerAgent}
          />
        ) : activeView === "todo" && !activeTag ? (
          <TodoSection onActiveCountChange={setTodoCount} />
        ) : activeView === "water" && !activeTag ? (
          <WaterSection
            waterState={waterState}
            onUpdateWater={updateWaterState}
          />
        ) : activeView === "prayers" && !activeTag ? (
          <PrayerSection
            reminders={reminders}
            onUpsertPrayerReminder={upsertPrayerReminder}
            onRemovePrayerReminder={removePrayerReminder}
            onScheduleAllPrayers={scheduleAllPrayers}
          />
        ) : activeView === "today" && !activeTag ? (
          <TodayView
            reminders={filteredReminders}
            onToggleDone={handleToggleDone}
            onOpenReminder={(id) => {
              setSelectedId(id);
              setActiveView("all");
            }}
            onDelete={handleDelete}
          />
        ) : activeView === "upcoming" && !activeTag ? (
          <UpcomingCalendarView
            reminders={reminders}
            onOpenReminder={(id) => {
              setSelectedId(id);
              setActiveView("all");
            }}
            onToggleDone={handleToggleDone}
            onCreateOnDate={handleCreateOnDate}
          />
        ) : activeView === "about" && !activeTag ? (
          <AboutView onBackToDashboard={() => setActiveView("dashboard")} />
        ) : (activeView === "snoozed" || activeView === "done") && !activeTag ? (
          <StatusArchiveView
            mode={activeView}
            reminders={filteredReminders}
            onResumeSnoozed={(id) =>
              updateReminder(id, { status: "scheduled" })
            }
            onToggleDone={toggleDone}
            onDelete={handleDelete}
            onClearCompleted={clearCompleted}
          />
        ) : (
          <div className="app-shell">
            <ReminderList
              reminders={filteredReminders}
              selectedId={draftReminder ? null : selectedId}
              onSelect={(id) => {
                setDraftReminder(null);
                setSelectedId(id);
              }}
              onToggleDone={handleToggleDone}
              onQuickCreate={handleCreate}
              onDelete={handleDelete}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              priorityFilter={priorityFilter}
              onPriorityFilterChange={setPriorityFilter}
              searchInputRef={searchInputRef}
              viewTitle={currentTitle}
              history={history}
              onClearHistory={clearHistory}
            />

            <ReminderInspector
              reminder={selectedReminder}
              hasReminders={filteredReminders.length > 0}
              customCategories={customCategories}
              onAddCategory={addCustomCategory}
              onDeleteCategory={deleteCustomCategory}
              onCreate={handleCreate}
              onSaveNew={handleSaveNewReminder}
              onUpdate={updateReminder}
              onCloseEditor={() => {
                setDraftReminder(null);
                setSelectedId(null);
              }}
              onToggleDone={handleToggleDone}
              onSnooze={snoozeReminder}
              onDelete={handleDelete}
            />
          </div>
        )}
      </div>

      {agentPlaying && (
        <Suspense fallback={null}>
          <CharacterOverlay
            isPlaying={agentPlaying}
            runId={agentRunId}
            characterScale={characterScale}
            message={activeAgentMessage ?? agentMessage}
            onComplete={() => {
              bootAudio.suspend();
              commsAudio.suspend();
              setAgentPlaying(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
