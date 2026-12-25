import { useState, useMemo, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Play } from "lucide-react";
import { useReminders } from "./hooks/useReminders";
import { NavRail } from "./components/NavRail";
import { ReminderList } from "./components/ReminderList";
import { ReminderInspector } from "./components/ReminderInspector";
import { CharacterOverlay } from "./components/CharacterOverlay";
import { DashboardHero } from "./components/DashboardHero";
import { bootAudio } from "./utils/bootAudio";
import { commsAudio } from "./utils/commsAudio";
import "./components/App.css";

const VIEW_TITLES = {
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

    listen("agent-summon", (event) => {
      const payload = event.payload || {};
      bootAudio.unlock();
      commsAudio.unlock();
      setState({
        playing: true,
        runId: payload.runId || Date.now(),
        scale: payload.scale || 1.25,
        message: payload.message || "",
      });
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

  return (
    <CharacterOverlay
      isPlaying={state.playing}
      runId={state.runId}
      characterScale={state.scale}
      message={state.message}
      onComplete={handleComplete}
    />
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
    createReminder,
    updateReminder,
    toggleDone,
    snoozeReminder,
    deleteReminder,
  } = useReminders();

  const [activeView, setActiveView] = useState("all");
  const [activeTag, setActiveTag] = useState(null);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState(() => reminders[0]?.id ?? null);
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

  const filteredReminders = useMemo(() => {
    const todayStr = new Date().toDateString();
    const q = searchQuery.trim().toLowerCase();

    return reminders
      .filter((r) => {
        if (activeTag) return r.status !== "done" && r.tag === activeTag;
        if (activeView === "all") return r.status !== "done";
        if (activeView === "today") {
          return (
            r.status !== "done" &&
            r.dueAt &&
            new Date(r.dueAt).toDateString() === todayStr
          );
        }
        if (activeView === "upcoming") {
          return (
            r.status === "scheduled" &&
            r.dueAt &&
            new Date(r.dueAt).getTime() > Date.now()
          );
        }
        if (activeView === "snoozed") return r.status === "snoozed";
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
  }, [reminders, activeView, activeTag, priorityFilter, searchQuery]);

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
    const idx = filteredReminders.findIndex((r) => r.id === id);
    const nextItem =
      filteredReminders[idx + 1] ?? filteredReminders[idx - 1] ?? null;
    deleteReminder(id);
    setSelectedId(nextItem?.id ?? null);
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

  const handleTriggerAgent = () => {
    bootAudio.unlock();
    commsAudio.unlock();
    invoke("summon_agent_overlay", {
      scale: characterScale,
      message: agentMessage,
    }).catch(() => {
      // Fallback to in-app overlay when running in plain browser Vite preview
      setAgentPlaying(true);
      setAgentRunId((n) => n + 1);
    });
  };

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
        ) : (
          <>
            <div className="summary-strip" aria-label="Workspace summary">
              <div className="summary-cell">
                <span className="summary-cell__label">Due today</span>
                <span className="summary-cell__value tabular-nums">
                  {summary.dueToday}
                </span>
              </div>
              <div className="summary-cell">
                <span className="summary-cell__label">Overdue</span>
                <span
                  className={`summary-cell__value tabular-nums ${
                    summary.overdue > 0 ? "is-alert" : ""
                  }`}
                >
                  {summary.overdue}
                </span>
              </div>
              <div className="summary-cell">
                <span className="summary-cell__label">High priority</span>
                <span className="summary-cell__value tabular-nums">
                  {summary.high}
                </span>
              </div>
              <div className="summary-cell">
                <span className="summary-cell__label">Next reminder</span>
                <span className="summary-cell__value tabular-nums">
                  {summary.nextLabel}
                </span>
              </div>
              <div className="summary-cell summary-cell--agent">
                <input
                  type="text"
                  className="agent-message-input"
                  value={agentMessage}
                  onChange={handleAgentMessageChange}
                  placeholder="Agent message..."
                  aria-label="Agent message"
                  title="Message spoken by the agent"
                />
                <label htmlFor="agent-size" className="summary-cell__label">
                  Size
                </label>
                <select
                  id="agent-size"
                  className="agent-size-select tabular-nums"
                  value={characterScale}
                  onChange={(e) => setCharacterScale(Number(e.target.value))}
                  aria-label="Character size"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={1.85}>1.85x</option>
                </select>
                <button
                  type="button"
                  className="btn-primary agent-trigger-btn"
                  onClick={handleTriggerAgent}
                >
                  <Play size={13} strokeWidth={2.2} />
                  <span>{agentPlaying ? "Replay Agent" : "Play Agent"}</span>
                </button>
              </div>
            </div>

            <div className="app-shell">
              <ReminderList
                reminders={filteredReminders}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onToggleDone={toggleDone}
                onQuickCreate={handleCreate}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                priorityFilter={priorityFilter}
                onPriorityFilterChange={setPriorityFilter}
                searchInputRef={searchInputRef}
                viewTitle={currentTitle}
              />

              <ReminderInspector
                reminder={selectedReminder}
                onUpdate={updateReminder}
                onToggleDone={toggleDone}
                onSnooze={snoozeReminder}
                onDelete={handleDelete}
                appInfo={appInfo}
              />
            </div>
          </>
        )}
      </div>

      <CharacterOverlay
        isPlaying={agentPlaying}
        runId={agentRunId}
        characterScale={characterScale}
        message={agentMessage}
        onComplete={() => setAgentPlaying(false)}
      />
    </div>
  );
}
