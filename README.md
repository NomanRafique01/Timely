<p align="center">
  <img src="public/icon.png?v=2" width="160" height="160" alt="Timely logo"/>
</p>

<h1 align="center">Timely</h1>

<p align="center">
  <strong>A calm, local-first desktop reminder &amp; focus companion for Windows.</strong><br/>
  <sub>Reminders, global quick capture, prayer schedules, hydration tracking, and a zero-CPU background agent — running 100% locally on your machine. No cloud accounts, no subscriptions, no telemetry.</sub>
</p>

<p align="center">
  <a href="https://github.com/NomanRafique01/Timely/releases/tag/v_0.1.0">
    <img src="https://img.shields.io/badge/pre--release-v0.1.0-18181b?style=flat-square" alt="Pre-release v0.1.0"/>
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%20x64-18181b?style=flat-square&logo=windows&logoColor=white" alt="Platform: Windows x64"/>
  <img src="https://img.shields.io/badge/Tauri-2.x-24c8db?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2"/>
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black" alt="React 19"/>
  <img src="https://img.shields.io/badge/Rust-SQLite-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust & SQLite"/>
  <img src="https://img.shields.io/badge/storage-100%25%20Local-15803d?style=flat-square" alt="100% Local Storage"/>
</p>

<p align="center">
  <a href="https://github.com/NomanRafique01/Timely/releases/download/v_0.1.0/Timely_0.1.0_x64-setup.exe">
    <img src="https://img.shields.io/badge/Download-Pre--Release%20v0.1.0-18181b?style=for-the-badge&logo=windows&logoColor=white&labelColor=27272a" alt="Download pre-release setup installer"/>
  </a>
  <a href="#features">
    <img src="https://img.shields.io/badge/Explore-Features-52525b?style=for-the-badge&labelColor=27272a" alt="Explore features"/>
  </a>
</p>

---

## Table of Contents

- [Why Timely](#why-timely)
- [Download](#download)
- [Screenshots](#screenshots)
- [Features](#features)
- [Installation](#installation)
- [Global Hotkeys](#global-hotkeys)
- [System Requirements](#system-requirements)
- [Development](#development)
- [Project Structure](#project-structure)
- [Building the Installer](#building-the-installer)

## Why Timely

Cloud reminder apps lock your personal routines behind accounts, background browser tabs, and recurring subscriptions. Timely takes the opposite approach:

| | Cloud reminder apps | **Timely** |
|---|---|---|
| Where data lives | Remote servers | **Your own SQLite database** |
| Privacy | Synced to third-party clouds | **Zero uploads, zero telemetry** |
| Accounts / sign-ups | Required | **Never** |
| Internet required | Usually | **No — 100% offline** |
| Background overhead | Heavy browser/Electron tabs | **Zero-CPU Condvar scheduler &amp; OS hook** |
| Quick capture | Requires switching windows | **Global `Alt + R` &amp; `Alt + L` anywhere** |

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
