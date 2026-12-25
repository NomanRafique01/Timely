import { useEffect, useRef, useState } from 'react'

const TICKS = Array.from({ length: 60 }, (_, i) => i)

function pad(n) {
  return String(n).padStart(2, '0')
}

export default function Clock3D() {
  const [now, setNow] = useState(() => new Date())
  const sceneRef = useRef(null)
  const frame = useRef(0)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    const onMove = (e) => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => {
        const rect = scene.getBoundingClientRect()
        const x = (e.clientX - rect.left) / rect.width - 0.5
        const y = (e.clientY - rect.top) / rect.height - 0.5
        scene.style.setProperty('--shift-x', `${(x * 18).toFixed(2)}px`)
        scene.style.setProperty('--shift-y', `${(y * 18).toFixed(2)}px`)
        scene.style.setProperty('--tilt-x', `${(y * -6).toFixed(2)}deg`)
        scene.style.setProperty('--tilt-z', `${(x * 7).toFixed(2)}deg`)
      })
    }

    const onLeave = () => {
      scene.style.setProperty('--shift-x', '0px')
      scene.style.setProperty('--shift-y', '0px')
      scene.style.setProperty('--tilt-x', '0deg')
      scene.style.setProperty('--tilt-z', '0deg')
    }

    window.addEventListener('pointermove', onMove)
    scene.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame.current)
      window.removeEventListener('pointermove', onMove)
      scene.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  const seconds = now.getSeconds()
  const minutes = now.getMinutes()
  const hours = now.getHours()

  const secondAngle = seconds * 6
  const minuteAngle = minutes * 6 + seconds * 0.1
  const hourAngle = (hours % 12) * 30 + minutes * 0.5
  const dayProgress = ((hours * 60 + minutes) / 1440) * 100

  return (
    <div className="dial-scene" ref={sceneRef} aria-hidden="true">
      <div className="dial-glow" />
      <div className="dial-shadow" />

      <div className="dial" style={{ '--day-progress': `${dayProgress}%` }}>
        <div className="dial-base">
          <div className="dial-arc" />
          {TICKS.map((i) => (
            <span
              key={i}
              className={`dial-tick${i % 5 === 0 ? ' dial-tick--major' : ''}`}
              style={{ transform: `translate(-50%, -50%) rotate(${i * 6}deg) translateY(-190px)` }}
            />
          ))}
          <span className="dial-num dial-num--12">12</span>
          <span className="dial-num dial-num--3">3</span>
          <span className="dial-num dial-num--6">6</span>
          <span className="dial-num dial-num--9">9</span>
        </div>

        <div className="dial-hand dial-hand--hour" style={{ transform: `rotate(${hourAngle}deg) translateZ(18px)` }} />
        <div className="dial-hand dial-hand--minute" style={{ transform: `rotate(${minuteAngle}deg) translateZ(26px)` }} />
        <div className="dial-hand dial-hand--second" style={{ transform: `rotate(${secondAngle}deg) translateZ(34px)` }} />

        <div className="dial-cap" />

        <div className="dial-ring dial-ring--outer" />
        <div className="dial-ring dial-ring--inner" />

        <div className="dial-chip dial-chip--a">
          <span className="dial-chip-dot" />
          07:00 · Drink water
        </div>
        <div className="dial-chip dial-chip--b">
          <span className="dial-chip-dot dial-chip-dot--amber" />
          13:30 · Deep work
        </div>
        <div className="dial-chip dial-chip--c">
          <span className="dial-chip-dot" />
          20:15 · Call home
        </div>
      </div>

      <div className="dial-readout">
        <span className="dial-readout-time">
          {pad(hours)}:{pad(minutes)}
          <span className="dial-readout-sec">:{pad(seconds)}</span>
        </span>
        <span className="dial-readout-label">local · dial live</span>
      </div>
    </div>
  )
}
