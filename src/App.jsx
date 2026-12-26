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
import { PrayerSection } from "./components/PrayerSection";
import { StatusArchiveView } from "./components/StatusArchiveView";
import { UpcomingCalendarView } from "./components/UpcomingCalendarView";
import { bootAudio } from "./utils/bootAudio";
import { commsAudio } from "./utils/commsAudio";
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
};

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

  useEffect(() => {
    document.documentElement.classList.add("is-agent-overlay");
    let unlisten = null;

    const trigger = (payload) => {
      if (!payload) return;
      bootAudio.unlock();
      commsAudio.unlock();
      setState({
        playing: true,
        runId: payload.runId || Date.now(),
        scale: payload.scale || 1.25,
        message: payload.message || "",
      });
    };

    invoke("take_pending_agent_summon")
      .then(trigger)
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

  const handleComplete = () => {
    setState((prev) => ({ ...prev, playing: false }));
    invoke("hide_agent_overlay").catch(() => {});
  };

  useEffect(() => {
    if (!state.playing) return;
    const guardId = window.setTimeout(() => {
      setState((prev) => ({ ...prev, playing: false }));
      invoke("hide_agent_overlay").catch(() => {});
    }, 25000);
    return () => window.clearTimeout(guardId);
  }, [state.playing, state.runId]);

  return (
    <Suspense fallback={null}>
      <CharacterOverlay
        isPlaying={state.playing}
        runId={state.runId}
        characterScale={state.scale}
        message={state.message}
        onComplete={handleComplete}
      />
    </Suspense>
  );
}

export default function App() {
  const isAgentOverlay =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("overlay") === "agent";

  if (isAgentOverlay) {
    return <AgentOverlayWindow />;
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

  const [activeView, setActiveView] = useState("all");
  const [activeTag, setActiveTag] = useState(null);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState(() => reminders[0]?.id ?? null);
  const [recentlyCompletedIds, setRecentlyCompletedIds] = useState(() => new Set());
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
    invoke("get_app_info")
      .then((info) => {
        if (info?.name) setAppInfo(info);
      })
      .catch(() => {
        // Running in browser Vite preview without Tauri shell
      });
  }, []);

  const counts = useMemo(() => {
    const todayStr = new Date().toDateString();
    return {
      all: reminders.filter((r) => r.status !== "done").length,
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
  }, [reminders]);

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

  const tags = useMemo(() => {
    const map = new Map();
    for (const r of reminders) {
      if (r.status === "done" || !r.tag) continue;
      map.set(r.tag, (map.get(r.tag) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [reminders]);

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
    () => reminders.find((r) => r.id === selectedId) ?? null,
    [reminders, selectedId]
  );

  const handleCreate = (title) => {
    const id = createReminder(title);
    setActiveTag(null);
    setActiveView("all");
    setPriorityFilter("all");
    setSelectedId(id);
  };

  const handleQuickPreset = (preset) => {
    const dueMs = Date.now() + (preset.offsetMinutes ?? 60) * 60 * 1000;
    const dueAt = new Date(dueMs).toISOString().slice(0, 16);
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

  const handleDelete = (id) => {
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
    setActiveAgentMessage(msg);
    bootAudio.unlock();
    commsAudio.unlock();
    invoke("summon_agent_overlay", {
      scale: characterScale,
      message: msg,
    }).catch(() => {
      // Fallback to in-app overlay when running in plain browser Vite preview
      setAgentPlaying(true);
      setAgentRunId((n) => n + 1);
    });
  };

  useEffect(() => {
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
  });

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
        activeTag={activeTag}
        onSelectTag={setActiveTag}
        onCreate={handleCreate}
      />

      <div className="main-column">
        {activeView === "dashboard" && !activeTag ? (
          <DashboardHero
            reminders={reminders}
            summary={summary}
            counts={counts}
            agentMessage={agentMessage}
            onCreate={handleCreate}
            onQuickPreset={handleQuickPreset}
            onSelectView={setActiveView}
            onOpenReminder={(id) => {
              setSelectedId(id);
              setActiveView("all");
            }}
            onToggleDone={toggleDone}
            onTriggerAgent={handleTriggerAgent}
          />
        ) : activeView === "prayers" && !activeTag ? (
          <PrayerSection
            reminders={reminders}
            onUpsertPrayerReminder={upsertPrayerReminder}
            onRemovePrayerReminder={removePrayerReminder}
            onScheduleAllPrayers={scheduleAllPrayers}
          />
        ) : activeView === "upcoming" && !activeTag ? (
          <UpcomingCalendarView
            reminders={reminders}
            onOpenReminder={(id) => {
              setSelectedId(id);
              setActiveView("all");
            }}
            onToggleDone={handleToggleDone}
          />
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
              selectedId={selectedId}
              onSelect={setSelectedId}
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
              onCreate={handleCreate}
              onUpdate={updateReminder}
              onCloseEditor={() => setSelectedId(null)}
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
            onComplete={() => setAgentPlaying(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
