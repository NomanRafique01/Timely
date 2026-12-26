<p align="center">
  <img src="header.png" alt="Timely — Stay ahead of every deadline." width="100%"/>
</p>

---

## Table of Contents

- [What is Timely?](#what-is-timely)
- [Demo](#demo)
- [Screenshots](#screenshots)
- [Features](#features)
- [How the Desktop Agent Works](#how-the-desktop-agent-works)
- [Custom Settings &amp; Controls](#custom-settings--controls)
- [Download](#download)
- [Installation](#installation)
- [Global Hotkeys](#global-hotkeys)
- [System Requirements](#system-requirements)
- [Development](#development)
- [Project Structure](#project-structure)
- [Building the Installer](#building-the-installer)

## What is Timely?

**Timely** is a local-first Windows desktop companion that brings your reminders to life: when a reminder is due, **an animated agent appears right on top of your screen** — walking in, keying his tactical headset, and speaking your reminder aloud with word-synced captions — even when you're working in another app or have the main window closed to the system tray.

Everything runs **100% offline** on your own machine with local SQLite storage, global quick-capture hotkeys (`Alt + R` and `Alt + L`), daily prayer schedules, hydration alerts, and a to-do list — with zero cloud accounts, zero telemetry, and zero background CPU waste.

## Demo

<p align="center">
  <img src="assets/demo.gif" alt="Timely Desktop Agent in Action" width="100%"/>
</p>

## Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/screenshots/01-dashboard.png" alt="Timely Dashboard &amp; Desktop Agent" width="100%"/><br/>
      <strong>Dashboard &amp; Desktop Agent</strong>
    </td>
    <td width="50%" align="center">
      <img src="assets/screenshots/02-all-reminders.png" alt="All Reminders &amp; Reminder Setter" width="100%"/><br/>
      <strong>All Reminders &amp; Inspector</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/screenshots/03-water-reminder.png" alt="Water Reminder &amp; Hydration Tracker" width="100%"/><br/>
      <strong>Water Reminder</strong>
    </td>
    <td width="50%" align="center">
      <img src="assets/screenshots/04-prayer-schedule.png" alt="Prayer Schedule" width="100%"/><br/>
      <strong>Prayer Schedule</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/screenshots/05-upcoming-calendar.png" alt="Upcoming Calendar" width="100%"/><br/>
      <strong>Upcoming Calendar</strong>
    </td>
    <td width="50%" align="center">
      <img src="assets/screenshots/06-about.png" alt="About Timely" width="100%"/><br/>
      <strong>About &amp; Capabilities</strong>
    </td>
  </tr>
</table>

## Features

### Privacy & Local-First Storage
- **100% local SQLite persistence** — all reminders, categories, and trigger history are stored directly on your machine via Rust (`rusqlite`)
- **Zero telemetry** — no analytics, no crash reporting, and no network calls
- **Offline by design** — works without an internet connection

### Global Quick Capture
- **Quick Reminder (`Alt + R`)** — summon a frameless, rounded floating card anywhere on your desktop to schedule a reminder with date, time, repeat cadence, priority, and category
- **Quick To-Do (`Alt + L`)** — summon a draggable floating to-do card at a random screen position to capture tasks in seconds

### Background Companion & Desktop Agent
- **Tray-resident background mode** — closing the main window hides it cleanly to the system tray while keeping hotkeys and scheduled alerts active
- **Zero-CPU event-driven scheduler** — a single Rust `Condvar` thread sleeps until the exact next due reminder instead of polling in a loop
- **Always-on-top Desktop Agent** — when a reminder fires (even with the main window closed), the transparent PixiJS character overlay appears on screen with spoken and synthesized audio cues

### Daily Routines & Organization
- **Dashboard & Live Clock** — overview cards, quick presets, and an isolated visibility-aware live seconds clock
- **Interactive Upcoming Calendar** — inspect scheduled reminders by month or right-click any day to create a reminder for that date
- **Prayer Schedule** — configure daily prayer times across traditions with one-click Enable All / Disable All sync
- **Hydration Tracker** — customizable water intake intervals with local reminders
- **To-Do List & Custom Categories** — organize tasks and reminders with custom tags, snooze controls, and history logs

## How the Desktop Agent Works

Timely's desktop agent runs as a lightweight, click-through overlay that appears only when a reminder fires — even if you closed the main window to the system tray:

1. **Zero-CPU Event-Driven Trigger** — A single Rust `Condvar` background thread (`scheduler.rs`) sleeps until the exact timestamp of your next due reminder in `timely.db`, using 0% CPU while idle.
2. **Transparent Click-Through Overlay** — When a reminder becomes due, Timely wakes its frameless, transparent, always-on-top `agent-overlay` window along the bottom of your active monitor with cursor pass-through enabled, so it never steals focus or blocks your clicks.
3. **Walk-In, Spoken Briefing & Auto-Dismiss** — Once sprite frames are ready, the agent walks in with synthesized footstep audio, turns toward you, keys his tactical headset with a radio squelch cue, and delivers your reminder via Web Speech API with word-synced captions before walking off-screen and hiding the overlay again.

## Custom Settings & Controls

- **Custom Repeat Cadence** — Choose `Once`, `Daily`, `Weekdays (Mon–Fri)`, `Weekly`, or **Custom Repeat** by **Interval** (every *N* minutes, hours, days, weeks, or months) or **Specific Days** (`Sun`–`Sat`).
- **Auto or Custom Agent Message** — Use automatic priority-aware briefings or switch to **Custom** mode with template placeholders (`{title}`, `{time}`, `{tag}`, `{notes}`) to customize what the agent says aloud.
- **Custom Categories** — Filter and organize reminders with built-in tags (`General`, `Work`, `Faith`, `Health`, `Admin`) or create and delete your own custom categories from the sidebar or inspector.
- **Hydration & Prayer Preferences** — Set your daily water goal, reminder interval, and active hours window (`Active From` / `Active Until`), or configure daily prayer times across traditions (`Islam`, `Christianity`, `Judaism`, `Hinduism`) with per-prayer `Notify` offsets and one-click `Enable All`.
- **Clock & Background Mode** — Toggle `12H` / `24H` time display on the dashboard; closing the main window keeps Timely running quietly in the Windows system tray.

## Download

> [!NOTE]
> **Pre-Release (`v0.1.0`):** Timely is currently in its initial Windows x64 pre-release. All core local-first features, global quick capture, and the background agent are ready to use.

<p align="center">
  <a href="https://github.com/NomanRafique01/Timely/releases/download/v_0.1.0/Timely_0.1.0_x64-setup.exe">
    <img src="assets/btn-download-v0.1.0.svg" width="280" height="76" alt="Download Timely v0.1.0 Pre-Release for Windows x64"/>
  </a>
</p>

<p align="center">
  <a href="https://github.com/NomanRafique01/Timely/releases/download/v_0.1.0/Timely_0.1.0_x64-setup.exe">
    <img src="https://img.shields.io/badge/Download-Setup%20(.exe)-18181b?style=for-the-badge&logo=windows&logoColor=white&labelColor=27272a" alt="Download Setup (.exe)"/>
  </a>
  <a href="https://github.com/NomanRafique01/Timely/releases/download/v_0.1.0/Timely_0.1.0_x64_en-US.msi">
    <img src="https://img.shields.io/badge/Download-MSI%20(.msi)-3f3f46?style=for-the-badge&logo=windows&logoColor=white&labelColor=27272a" alt="Download MSI (.msi)"/>
  </a>
  <a href="https://github.com/NomanRafique01/Timely/releases/tag/v_0.1.0">
    <img src="https://img.shields.io/badge/Pre--Release%20Notes-v0.1.0-52525b?style=for-the-badge&logo=github&logoColor=white&labelColor=27272a" alt="Pre-release notes"/>
  </a>
</p>

The current pre-release is available on the [releases page](https://github.com/NomanRafique01/Timely/releases/tag/v_0.1.0). The Windows setup installer (`Timely_0.1.0_x64-setup.exe`, ~7.9 MB) installs at the current-user level with no administrator prompt required.

## Installation

Pre-built packages are available for 64-bit Windows (`v0.1.0` pre-release).

| Package | Description | Download |
|---|---|---|
| **Setup Installer** (`.exe`) | Recommended user-level setup wizard with Start Menu entry, optional desktop shortcut, and uninstaller (~7.9 MB) | [Download](https://github.com/NomanRafique01/Timely/releases/download/v_0.1.0/Timely_0.1.0_x64-setup.exe) |
| **MSI Package** (`.msi`) | Standard Windows Installer package (~9.2 MB) | [Download](https://github.com/NomanRafique01/Timely/releases/download/v_0.1.0/Timely_0.1.0_x64_en-US.msi) |

## Global Hotkeys

| Shortcut | Action | Scope |
|---|---|---|
| `Alt + R` | Toggle **Quick Reminder** floating window | Global (even when closed to tray) |
| `Alt + L` | Toggle **Quick To-Do** floating window | Global (even when closed to tray) |
| `Esc` | Dismiss active quick capture window | Active floating window |

## System Requirements

| Component | Minimum | Recommended |
|---|---|---|
| OS | Windows 10 (x64) | Windows 11 (x64) |
| Runtime | Microsoft Edge WebView2 | Included / auto-checked by installer |
| Memory | 2 GB RAM | 4 GB RAM |
| Storage | 50 MB free | 100 MB free |
| Network | Not required | Not required |

## Development

### Prerequisites

- Node.js 18+ and npm
- Rust toolchain (`rustup`, `cargo`)
- Windows 10/11 SDK with MSVC build tools (for Tauri 2)

### Setup

```bash
# Clone the repository
git clone https://github.com/NomanRafique01/Timely.git
cd Timely

# Install frontend dependencies
npm install

# Launch Timely in development mode (Vite + Tauri)
npm start
```

### Useful Scripts

```bash
npm run dev      # Start Vite dev server only
npm run build    # Build production frontend bundle into dist/
npm start        # Run full Tauri desktop app in dev mode
```

## Project Structure

```text
Timely/
├── src/
│   ├── components/          # Dashboard, NavRail, QuickAddWindow, QuickTodoWindow,
│   │                        # PrayerSection, WaterSection, UpcomingCalendarView, AboutView
│   ├── hooks/               # Reminder state & Tauri IPC hooks
│   ├── styles/              # Design tokens (tokens.css) & global styles
│   ├── utils/               # Audio & spoken message formatting
│   └── App.jsx              # Root router (main window, agent overlay, quick capture windows)
├── src-tauri/
│   ├── src/
│   │   ├── lib.rs           # Tauri setup, tray icon, window lifecycle, IPC commands
│   │   ├── hotkey.rs        # Windows WH_KEYBOARD_LL global hook (Alt + R / Alt + L)
│   │   ├── scheduler.rs     # Event-driven Condvar reminder scheduler
│   │   └── db.rs            # Local SQLite persistence
│   ├── windows/             # 24-bit BMP wizard assets & NSIS installer hooks
│   └── tauri.conf.json      # Tauri 2 app & NSIS bundle configuration
└── scripts/
    └── generate_installer_assets.js
```

## Building the Installer

Generate the 24-bit BMP wizard assets and compile the Windows NSIS / MSI packages:

```bash
node scripts/generate_installer_assets.js
npm run tauri build
```

The installer runs at the current-user level (`RequestExecutionLevel user`, no UAC elevation prompt) and registers `--background` startup in `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` so `Alt + R`, `Alt + L`, and scheduled agent reminders stay active automatically.
