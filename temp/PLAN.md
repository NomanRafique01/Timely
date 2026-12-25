# Timely — Tauri 2 Desktop Reminder & Notification App Plan

## Vision & Architecture
**Timely** is a native desktop reminder workstation (not a website) built with:
- **Shell & Backend:** Tauri 2 + Rust
- **Frontend UI:** React 19 + Vite
- **Stage & Motion (Phase 3):** PixiJS + GSAP (for the 14-frame walking character notification overlay)
- **Design System:** Deep-Twilight & Frosted-Cyan desktop-native palette governed by a single consistent token file (`src/styles/tokens.css`), following `dynamic-ui-engine`, `desktop-ui-architect`, and `ui-taste-enforcer` standards.

---

## Phase 1 — Core Desktop Dashboard & Design Token System (Current)
**Goal:** Build the complete, responsive, keyboard-first desktop reminder dashboard in `temp/`.
- **Single Token File (`src/styles/tokens.css`):**
  - Core palette tokens: `--deep-twilight` (`#03045e`), `--french-blue` (`#023e8a`), `--bright-teal-blue` (`#0077b6`), `--blue-green` (`#0096c7`), `--turquoise-surf` (`#00b4d8`), `--sky-aqua` (`#48cae4`), `--frosted-blue` (`#90e0ef`), `--frosted-blue-2` (`#ade8f4`), `--light-cyan` (`#caf0f8`)
  - Semantic surface hierarchy (`--surface-canvas`, `--surface-panel`, `--surface-subtle`, `--surface-hover`, `--surface-active`)
  - Ink & typography scale with fluid `clamp()` sizing (`--ink-primary: var(--deep-twilight)`, `--ink-secondary: var(--french-blue)`, tabular numerals)
  - Primary action (`--accent-primary: var(--bright-teal-blue)`) and focus/signal (`--accent-signal: var(--turquoise-surf)`)
  - Consistent spacing, radii, and border tokens
- **3-Pane Desktop Workstation Layout (`desktop-ui-architect`):**
  1. **Navigation Rail (collapsible):** Views (`Inbox`, `Today`, `Upcoming`, `Completed`), quick add shortcut (`N`), and search (`Ctrl+K`).
  2. **Master / Reminder Queue:** Search/filter bar, density-optimized reminder rows, status toggles, due-time badges, and keyboard navigation (`J`/`K`).
  3. **Detail & Schedule Inspector:** Full reminder editor (title, notes, due date/time, repeat cadence, priority, tags), quick snooze presets, and action bar.
- **Responsive & Container-Aware (`dynamic-ui-engine`):**
  - `@container` queries on panes and inspector cards
  - Graceful adaptation from `768px` (collapsed rail + stacked/drawer detail) through `1024px`, `1440px`, and `2560px` (bounded max-width)
- **Tauri 2 + Rust Project Scaffold:**
  - `src-tauri/` configured for Tauri 2 (`Cargo.toml`, `tauri.conf.json`, `src/main.rs`, `src/lib.rs`) with initial Rust command stubs for reminder state & window info.

---

## Phase 2 — Rust Persistence & Background Scheduler
**Goal:** Move reminder storage and timing into the Rust backend.
- Persist reminders locally in the OS app-data directory (JSON or SQLite via `rusqlite`).
- Expose Tauri IPC commands: `list_reminders`, `create_reminder`, `update_reminder`, `delete_reminder`, `snooze_reminder`.
- Add a Rust background ticker thread (`tokio`) that monitors upcoming due timestamps and emits Tauri events (`reminder://triggered`).
- Add system tray icon with quick actions (Open Dashboard, Mute/Pause, Quit).

---

## Phase 3 — Character Notification Overlay (PixiJS + GSAP)
**Goal:** Build the transparent desktop notification stage where the animated character delivers reminders.
- Configure a secondary Tauri window (`notification-stage`) that is transparent, frameless, always-on-top, and click-through (except on the notification card).
- Load the 14-frame walking character sprite sheet into **PixiJS**.
- Orchestrate the entrance/exit choreography with **GSAP**:
  1. Character enters from the **right edge** of the screen, walking toward the **left/center**.
  2. Pauses at the **center** and presents the reminder card (title, due time, `Complete` / `Snooze 10m` / `Dismiss` buttons).
  3. Walks **back off-screen** once dismissed or after timeout.

---

## Phase 4 — Verification, Multi-DPI Polish & Windows Installer
**Goal:** Production-ready desktop distribution.
- Verify layout across `768px`, `1024px`, `1440px`, `2560px`, and 100%–200% Windows DPI scaling.
- Run `oxlint` / `tsc` / `cargo check` and `tauri build`.
- Package Windows installer (`.msi` / `.exe`) per `windows-desktop-installer` guidelines.
