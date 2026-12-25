import { useEffect, useRef, useState } from 'react'
import Clock3D from './Clock3D'
import './site.css'
import './sections.css'

const Arrow = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </svg>
)

const Check = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m4 12.5 5 5L20 6.5" />
  </svg>
)

const MARQUEE = [
  'One dial, every reminder',
  'Built for the 07:00 start',
  'No accounts, no noise',
  'Repeats that actually repeat',
  'A nudge, not a notification storm',
  'Works offline',
]

const FEATURES = [
  {
    art: 'stack',
    title: 'A schedule you can see',
    body: 'Every reminder lands on one timeline. Time, date, category, repeat — set once, and it stays where you put it.',
    tag: 'Schedule',
  },
  {
    art: 'dial',
    title: 'Time, made physical',
    body: 'The dial is the interface. Hands move, the day arc fills, and the next thing you owe your attention is always in view.',
    tag: 'The dial',
  },
  {
    art: 'nudge',
    title: 'A nudge that arrives',
    body: 'Timely walks in when something is due, says its piece, and leaves. No badge counts, no red dots to clear.',
    tag: 'Nudges',
  },
]

const STEPS = [
  {
    n: '01',
    title: 'Set the time',
    body: 'Pick a time and a date. If it repeats, say how often — daily, weekly, or just the once.',
  },
  {
    n: '02',
    title: 'Give it a name',
    body: 'Drink water, stand up, call your mother. A category keeps the list readable at a glance.',
  },
  {
    n: '03',
    title: 'Let it come to you',
    body: 'Timely keeps the dial running and shows up when the hand reaches your reminder.',
  },
]

const ROWS = [
  { time: '07:00', title: 'Drink water', meta: 'Daily · Health', done: true },
  { time: '09:30', title: 'Stand-up with the team', meta: 'Weekly · Work' },
  { time: '13:30', title: 'Deep work block', meta: 'Daily · Focus' },
  { time: '20:15', title: 'Call home', meta: 'Once · Personal' },
]

function useReveal() {
  useEffect(() => {
    const nodes = document.querySelectorAll('.reveal')
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            io.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.14, rootMargin: '0px 0px -8% 0px' },
    )
    nodes.forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, [])
}

function TiltCard({ children, className = '' }) {
  const ref = useRef(null)

  const onMove = (e) => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = el.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    el.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-4px)`
  }

  const onLeave = () => {
    const el = ref.current
    if (el) el.style.transform = ''
  }

  return (
    <article
      ref={ref}
      className={`feature-card ${className}`}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </article>
  )
}

function FeatureArt({ kind }) {
  if (kind === 'stack') {
    return (
      <div className="feature-art">
        <div className="art-stack">
          <span />
          <span />
          <span />
        </div>
      </div>
    )
  }
  if (kind === 'dial') {
    return (
      <div className="feature-art">
        <div className="art-dial" />
      </div>
    )
  }
  return (
    <div className="feature-art">
      <div className="art-nudge">
        <strong>Now · 13:30</strong>
        <span>Deep work block starts. Phone face down.</span>
      </div>
    </div>
  )
}

export default function Site({ onOpenApp }) {
  const [stuck, setStuck] = useState(false)
  useReveal()

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="site">
      <header className={`nav${stuck ? ' is-stuck' : ''}`}>
        <a className="brand" href="#top" aria-label="Timely, back to top">
          <span className="brand-mark" aria-hidden="true" />
          Timely
        </a>
        <nav className="nav-links" aria-label="Sections">
          <a className="nav-link" href="#how">How it works</a>
          <a className="nav-link" href="#features">Features</a>
          <a className="nav-link" href="#inside">Inside the app</a>
        </nav>
        <button className="nav-cta" type="button" onClick={onOpenApp}>
          Open the app
          <Arrow />
        </button>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">Timely · reminders, reimagined</span>
            <h1 className="display">
              Time you can <em>hold</em> in your hand.
            </h1>
            <p className="lede">
              Most reminder apps are a list that grows. Timely is a dial that turns — one
              surface for the day, one nudge when something is due, and nothing else
              asking for your attention.
            </p>
            <div className="hero-actions">
              <button className="btn btn--primary" type="button" onClick={onOpenApp}>
                Open Timely
                <Arrow />
              </button>
              <a className="btn btn--ghost" href="#features">
                See how it works
              </a>
            </div>
            <dl className="hero-meta">
              <div>
                <dt>Built for</dt>
                <dd>Desktop &amp; mobile</dd>
              </div>
              <div>
                <dt>Setup</dt>
                <dd>Under a minute</dd>
              </div>
              <div>
                <dt>Accounts</dt>
                <dd>None required</dd>
              </div>
            </dl>
          </div>

          <Clock3D />
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[...MARQUEE, ...MARQUEE].map((item, i) => (
              <span className="marquee-item" key={`${item}-${i}`}>
                {item}
              </span>
            ))}
          </div>
        </div>

        <section className="statement" id="how">
          <div className="statement-inner">
            <div className="reveal">
              <span className="eyebrow">The idea</span>
              <h2 className="display">
                A reminder should feel like a <em>tap on the shoulder</em>, not a
                backlog.
              </h2>
            </div>
            <div className="statement-side reveal" data-delay="1">
              <p>
                Timely keeps one dial and one schedule. You add what matters, the day
                arc fills as the hours pass, and the app speaks up only when the hand
                reaches something you asked it to remember.
              </p>
              <div className="rule" />
              <div className="statement-stats">
                <div>
                  <strong>1</strong>
                  <span>Surface</span>
                </div>
                <div>
                  <strong>0</strong>
                  <span>Badges</span>
                </div>
                <div>
                  <strong>3</strong>
                  <span>Repeats</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="features" id="features">
          <div className="features-head">
            <div className="reveal">
              <span className="eyebrow">What it does</span>
              <h2 className="display">Three things, done properly.</h2>
            </div>
            <p className="reveal" data-delay="1">
              No dashboards, no streaks, no productivity theatre. Just the parts of a
              reminder that actually help you keep it.
            </p>
          </div>

          <div className="feature-grid">
            {FEATURES.map((f, i) => (
              <div className="reveal" data-delay={String(i + 1)} key={f.title}>
                <TiltCard>
                  <FeatureArt kind={f.art} />
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                  <span className="feature-tag">{f.tag}</span>
                </TiltCard>
              </div>
            ))}
          </div>
        </section>

        <section className="showcase" id="inside">
          <div className="showcase-inner">
            <div className="showcase-copy reveal">
              <span className="eyebrow">Inside the app</span>
              <h2 className="display">The whole product is one screen.</h2>
              <p>
                A live clock, a form, and the list of what is coming. That is the entire
                interface — and it is the same on a phone as it is on a monitor.
              </p>
              <ul className="showcase-list">
                <li>
                  <Check />
                  Live clock with the day, date, and active reminder count
                </li>
                <li>
                  <Check />
                  Time, date, category, repeat, and message in one pass
                </li>
                <li>
                  <Check />
                  Delete anything in a click, no confirmation maze
                </li>
              </ul>
            </div>

            <div className="device-wrap reveal" data-delay="1">
              <div className="device" role="img" aria-label="Preview of the Timely app: a reminder form beside a list of scheduled reminders">
                <div className="device-bar">
                  <i />
                  <i />
                  <i />
                  <span>Timely</span>
                </div>
                <div className="device-body">
                  <div className="device-form">
                    <span className="device-label">Time</span>
                    <div className="device-field">13:30</div>
                    <span className="device-label">Date</span>
                    <div className="device-field device-field--muted">Today</div>
                    <span className="device-label">Category</span>
                    <div className="device-field">Focus</div>
                    <span className="device-label">Message</span>
                    <div className="device-field device-field--muted">Deep work block</div>
                    <div className="device-btn">Add reminder</div>
                  </div>
                  <div className="device-list">
                    {ROWS.map((row) => (
                      <div className={`device-row${row.done ? ' device-row--done' : ''}`} key={row.time}>
                        <time>{row.time}</time>
                        <div>
                          <strong>{row.title}</strong>
                          <small>{row.meta}</small>
                        </div>
                        <i />
                      </div>
                    ))}
                    <p className="device-empty">4 reminders active today</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="steps">
          <div className="steps-inner">
            {STEPS.map((s, i) => (
              <div className="step reveal" data-delay={String(i + 1)} key={s.n}>
                <span className="step-num">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="cta">
          <div className="cta-rings" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="eyebrow">Ready when you are</span>
          <h2 className="display">
            Put the next hour <em>somewhere</em> it will be seen.
          </h2>
          <p>
            Open Timely, add one reminder, and close it. That is the whole onboarding.
          </p>
          <div className="cta-actions">
            <button className="btn btn--primary" type="button" onClick={onOpenApp}>
              Open Timely
              <Arrow />
            </button>
            <a className="btn btn--ghost" href="#top">
              Back to the top
            </a>
          </div>
          <p className="cta-note">No sign-up · No install · Runs in your browser</p>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <a className="brand" href="#top">
            <span className="brand-mark" aria-hidden="true" />
            Timely
          </a>
          <nav className="footer-links" aria-label="Footer">
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#inside">Inside the app</a>
            <button type="button" onClick={onOpenApp}>Open the app</button>
          </nav>
        </div>
        <div className="footer-note">
          <span>© {new Date().getFullYear()} Timely</span>
          <span>Made for people who keep meaning to.</span>
        </div>
      </footer>
    </div>
  )
}
