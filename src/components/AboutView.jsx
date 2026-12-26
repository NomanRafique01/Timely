const APP_VERSION = "0.1.0";

const HIGHLIGHTS = [
  {
    title: "Global Quick Capture",
    description:
      "Summon floating Quick Reminder (Space + R) and Quick To-Do (Space + L) windows from anywhere on your desktop.",
  },
  {
    title: "Prayer & Hydration",
    description:
      "Automated daily prayer schedule reminders and customizable water intake intervals with gentle local alerts.",
  },
  {
    title: "Background Companion",
    description:
      "Tray-resident Rust scheduler fires due reminders reliably even when the main window is closed, with spoken and audio cues.",
  },
  {
    title: "100% Local & Private",
    description:
      "All reminders, to-dos, categories, and preferences stay on your device with zero cloud accounts or telemetry.",
  },
];

export function AboutView({ onBackToDashboard }) {
  return (
    <div className="about-view">
      <header className="about-header">
        <div>
          <h1 className="about-header__title">About</h1>
          <p className="about-header__subtitle">
            Application details, architecture, and core capabilities.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={onBackToDashboard}
        >
          Back to Dashboard
        </button>
      </header>

      <section
        className="about-panel about-hero-panel"
        aria-label="Application overview"
      >
        <div className="about-hero-row">
          <img
            src="/icon.png"
            alt=""
            className="about-app-icon"
            width={56}
            height={56}
          />
          <div className="about-hero-copy">
            <div className="about-title-line">
              <h2>Timely</h2>
              <span className="about-version-pill tabular-nums">
                v{APP_VERSION}
              </span>
            </div>
            <p className="about-hero-desc">
              Local-first desktop reminder, prayer schedule, hydration, and
              focus companion built to run quietly in the background on your
              machine.
            </p>
          </div>
        </div>

        <dl className="about-meta-grid">
          <div className="about-meta-item">
            <dt>Version</dt>
            <dd className="tabular-nums">{APP_VERSION}</dd>
          </div>
          <div className="about-meta-item">
            <dt>Storage</dt>
            <dd>Local SQLite (Offline)</dd>
          </div>
          <div className="about-meta-item">
            <dt>Hotkeys</dt>
            <dd>Space + R / Space + L</dd>
          </div>
          <div className="about-meta-item">
            <dt>Runtime</dt>
            <dd>Tauri Desktop</dd>
          </div>
        </dl>
      </section>

      <section
        className="about-panel"
        aria-labelledby="about-highlights-heading"
      >
        <div className="about-panel__heading">
          <h2 id="about-highlights-heading">What&apos;s Included</h2>
        </div>
        <div className="about-highlights-grid">
          {HIGHLIGHTS.map((item) => (
            <article key={item.title} className="about-highlight-card">
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
