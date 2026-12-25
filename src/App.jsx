import { useState, useEffect } from 'react'
import Overlay from './overlay/Overlay'
import Site from './site/Site'

const IconBell = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
)

const IconTrash = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6" /><path d="M14 11v6" />
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
)

const NAV = ['Overview', 'Reminders', 'Settings']

const fieldLabel = () => ({
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--muted)',
})

const baseInput = {
  height: 40,
  padding: '0 14px',
  fontSize: 13,
  color: 'var(--text)',
  background: 'var(--bg)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  outline: 'none',
  width: '100%',
  fontFamily: 'inherit',
}

const chip = {
  background: 'var(--accent-light)',
  color: 'var(--deep)',
  fontSize: 11,
  fontWeight: 700,
  padding: '3px 8px',
  borderRadius: 2,
}

function Field({ label, id, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label htmlFor={id} style={fieldLabel()}>{label}</label>
      {children}
    </div>
  )
}

function SectionLabel({ text }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', color: 'var(--deep)', whiteSpace: 'nowrap' }}>
        {text}
      </span>
      <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
    </div>
  )
}

export default function App() {
  const [reminders, setReminders] = useState([])
  const [clock, setClock] = useState('')
  const [activeNav, setActiveNav] = useState('Reminders')
  const [form, setForm] = useState({ time: '', date: '', category: '', message: '', repeat: 'Once' })
  const [hoveredNav, setHoveredNav] = useState(null)
  const [hoveredDelete, setHoveredDelete] = useState(null)
  const [submitHovered, setSubmitHovered] = useState(false)
  const [focusedField, setFocusedField] = useState(null)
  const [day, setDay] = useState('')
  const [date, setDate] = useState('')
  const [view, setView] = useState('site')

  useEffect(() => {
    const tick = () => {
      const now = new Date()
      setClock(now.toLocaleTimeString('en-GB', { hour12: false }))
      setDay(now.toLocaleDateString('en-US', { weekday: 'long' }))
      setDate(now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }))
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
  }

  const handleSubmit = () => {
    if (!form.time.trim() || !form.message.trim()) return
    setReminders((r) => [...r, { id: Date.now(), ...form }])
    setForm({ time: '', date: '', category: '', message: '', repeat: 'Once' })
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSubmit()
  }

  const handleDelete = (id) => {
    setReminders((r) => r.filter((item) => item.id !== id))
  }

  const inputStyle = (fieldId) => ({
    ...baseInput,
    borderColor: focusedField === fieldId ? 'var(--deep)' : 'var(--border)',
  })

  if (view === 'site') {
    return <Site onOpenApp={() => setView('app')} />
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--deep)' }}>

      <div style={{
        height: 56,
        minHeight: 56,
        background: 'var(--deep)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 40px',
      }}>
        <span style={{ color: 'white', fontSize: 15, fontWeight: 700, letterSpacing: '-0.3px' }}>
          Timely
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          {NAV.map((item) => {
            const isActive = activeNav === item
            const isHovered = hoveredNav === item
            return (
              <button
                key={item}
                onClick={() => setActiveNav(item)}
                onMouseEnter={() => setHoveredNav(item)}
                onMouseLeave={() => setHoveredNav(null)}
                style={{
                  padding: '6px 16px',
                  borderRadius: 2,
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: isActive
                    ? 'rgba(255,255,255,0.12)'
                    : isHovered
                    ? 'rgba(255,255,255,0.07)'
                    : 'transparent',
                  color: isActive ? 'white' : 'rgba(255,255,255,0.4)',
                }}
              >
                {item}
              </button>
            )
          })}
        </div>
      </div>

      <div style={{
        height: 140,
        minHeight: 140,
        background: 'var(--deep)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 40px',
      }}>
        <div style={{
          fontSize: 72,
          fontWeight: 200,
          color: 'white',
          letterSpacing: '-4px',
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1,
        }}>
          {clock}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)' }}>
            {day}
          </span>
          <span style={{ fontSize: 14, fontWeight: 400, color: 'rgba(255,255,255,0.75)' }}>
            {date}
          </span>
          <span style={{ fontSize: 11, fontWeight: 400, color: 'rgba(255,255,255,0.35)' }}>
            {reminders.length} {reminders.length === 1 ? 'reminder' : 'reminders'} active
          </span>
        </div>
      </div>

      <div style={{
        flex: 1,
        overflow: 'hidden',
        background: 'var(--bg)',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
      }}>

        <div style={{
          padding: '36px 40px',
          overflowY: 'auto',
          borderRight: '1px solid var(--border)',
        }}>
          <SectionLabel text="SCHEDULE" />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Field label="Time" id="time">
              <input
                id="time"
                type="time"
                name="time"
                value={form.time}
                onChange={handleChange}
                onFocus={() => setFocusedField('time')}
                onBlur={() => setFocusedField(null)}
                style={inputStyle('time')}
              />
            </Field>

            <Field label="Date" id="date">
              <input
                id="date"
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
                onFocus={() => setFocusedField('date')}
                onBlur={() => setFocusedField(null)}
                style={inputStyle('date')}
              />
            </Field>

            <Field label="Category" id="category">
              <select
                id="category"
                name="category"
                value={form.category}
                onChange={handleChange}
                onFocus={() => setFocusedField('category')}
                onBlur={() => setFocusedField(null)}
                style={{ ...inputStyle('category'), appearance: 'none', cursor: 'pointer' }}
              >
                <option value="" disabled>Select category</option>
                <option value="Drink Water">Drink Water</option>
                <option value="Meeting">Meeting</option>
                <option value="Break">Break</option>
                <option value="Exercise">Exercise</option>
                <option value="Medicine">Medicine</option>
                <option value="Custom">Custom</option>
              </select>
            </Field>

            <Field label="Repeat" id="repeat">
              <select
                id="repeat"
                name="repeat"
                value={form.repeat}
                onChange={handleChange}
                onFocus={() => setFocusedField('repeat')}
                onBlur={() => setFocusedField(null)}
                style={{ ...inputStyle('repeat'), appearance: 'none', cursor: 'pointer' }}
              >
                <option value="Once">Once</option>
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
              </select>
            </Field>

            <Field label="Message" id="message">
              <input
                id="message"
                type="text"
                name="message"
                value={form.message}
                onChange={handleChange}
                onFocus={() => setFocusedField('message')}
                onBlur={() => setFocusedField(null)}
                onKeyDown={handleKeyDown}
                placeholder="What should I remind you?"
                style={inputStyle('message')}
              />
            </Field>

            <button
              onClick={handleSubmit}
              onMouseEnter={() => setSubmitHovered(true)}
              onMouseLeave={() => setSubmitHovered(false)}
              style={{
                height: 42,
                background: submitHovered ? 'var(--deep-soft)' : 'var(--deep)',
                color: 'white',
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                width: '100%',
                fontFamily: 'inherit',
                marginTop: 8,
              }}
            >
              Add Reminder
            </button>
          </div>
        </div>

        <div style={{
          padding: '36px 40px',
          overflowY: 'auto',
        }}>
          <SectionLabel text="ACTIVE" />

          <div style={{ fontSize: 12, fontWeight: 400, color: 'var(--muted)', marginBottom: 20 }}>
            {reminders.length} {reminders.length === 1 ? 'reminder' : 'reminders'} scheduled
          </div>

          {reminders.length === 0 ? (
            <div style={{ marginTop: 60, textAlign: 'center' }}>
              <span style={{ color: 'var(--muted-light)', display: 'flex', justifyContent: 'center' }}>
                <IconBell size={24} />
              </span>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--muted)', marginTop: 16 }}>
                Nothing scheduled.
              </div>
              <div style={{ fontSize: 12, fontWeight: 400, color: 'var(--muted-light)', marginTop: 4 }}>
                Add a reminder using the form.
              </div>
            </div>
          ) : (
            reminders.map((r) => (
              <div
                key={r.id}
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  borderRadius: 4,
                  padding: '14px 16px',
                  marginBottom: 8,
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: 'var(--deep)',
                  }}>
                    {r.category || 'Uncategorized'}
                  </span>
                  <button
                    onClick={() => handleDelete(r.id)}
                    onMouseEnter={() => setHoveredDelete(r.id)}
                    onMouseLeave={() => setHoveredDelete(null)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 4,
                      color: hoveredDelete === r.id ? 'var(--text)' : 'var(--muted-light)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <IconTrash />
                  </button>
                </div>

                <div style={{ fontSize: 14, fontWeight: 400, color: 'var(--text)', lineHeight: 1.4, marginTop: 6 }}>
                  {r.message}
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
                  <span style={chip}>
                    {r.time}{r.date ? ` · ${r.date}` : ''}
                  </span>
                  <span style={chip}>
                    {r.repeat}
                  </span>
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: '#16a34a',
                      display: 'inline-block',
                      flexShrink: 0,
                    }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)' }}>
                      Active
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <Overlay />
    </div>
  )
}
