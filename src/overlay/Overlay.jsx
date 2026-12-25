import { useState, useEffect, useRef } from 'react'
import head from '../assets/agent/head.png'
import torso from '../assets/agent/toros.png'
import leftArm from '../assets/agent/leftarm.png'
import rightArm from '../assets/agent/rightarm.png'
import leftLeg from '../assets/agent/leftleg.png'
import rightLeg from '../assets/agent/right leg.png'

const KEYFRAMES = `
  @keyframes walkIn {
    0%   { transform: translateX(110vw); }
    100% { transform: translateX(0px); }
  }
  @keyframes walkOut {
    0%   { transform: translateX(0px); }
    100% { transform: translateX(110vw); }
  }
  @keyframes legSwingF {
    0%   { transform: rotate(0deg); }
    25%  { transform: rotate(28deg); }
    50%  { transform: rotate(0deg); }
    75%  { transform: rotate(-18deg); }
    100% { transform: rotate(0deg); }
  }
  @keyframes legSwingB {
    0%   { transform: rotate(0deg); }
    25%  { transform: rotate(-28deg); }
    50%  { transform: rotate(0deg); }
    75%  { transform: rotate(18deg); }
    100% { transform: rotate(0deg); }
  }
  @keyframes armSwingF {
    0%   { transform: rotate(0deg); }
    25%  { transform: rotate(-20deg); }
    50%  { transform: rotate(0deg); }
    75%  { transform: rotate(15deg); }
    100% { transform: rotate(0deg); }
  }
  @keyframes armSwingB {
    0%   { transform: rotate(0deg); }
    25%  { transform: rotate(20deg); }
    50%  { transform: rotate(0deg); }
    75%  { transform: rotate(-15deg); }
    100% { transform: rotate(0deg); }
  }
  @keyframes bodyBob {
    0%, 100% { transform: translateY(0px); }
    50%       { transform: translateY(-6px); }
  }
  @keyframes idleBreath {
    0%, 100% { transform: translateY(0px); }
    50%       { transform: translateY(-4px); }
  }
  @keyframes bubbleFadeIn {
    0%   { opacity: 0; transform: translateY(8px); }
    100% { opacity: 1; transform: translateY(0px); }
  }
`

export default function Overlay() {
  const [phase, setPhase] = useState('hidden')
  const [showBubble, setShowBubble] = useState(false)
  const timers = useRef([])

  useEffect(() => {
    const schedule = (fn, delay) => {
      const id = setTimeout(fn, delay)
      timers.current.push(id)
    }

    const clearAll = () => {
      timers.current.forEach(clearTimeout)
      timers.current = []
    }

    const runSequence = () => {
      setPhase('walking-in')
      setShowBubble(false)

      schedule(() => setPhase('idle'), 2000)
      schedule(() => setShowBubble(true), 2500)
      schedule(() => setShowBubble(false), 6500)
      schedule(() => setPhase('walking-out'), 7000)
      schedule(() => setPhase('hidden'), 8500)
      schedule(() => runSequence(), 9000)
    }

    runSequence()
    return () => clearAll()
  }, [])

  if (phase === 'hidden') return null

  const isWalking = phase === 'walking-in' || phase === 'walking-out'
  const isIdle = phase === 'idle'

  const containerAnim = (() => {
    if (phase === 'walking-in')  return 'walkIn 2s ease-out forwards'
    if (phase === 'walking-out') return 'walkOut 1.5s ease-in forwards'
    return 'none'
  })()

  const walkAnim = (name) =>
    isWalking ? `${name} 0.5s linear infinite` : 'none'

  const breathAnim = isIdle ? 'idleBreath 2s ease-in-out infinite' : 'none'
  const bobAnim    = isWalking ? 'bodyBob 0.5s ease-in-out infinite' : 'none'

  return (
    <>
      <style>{KEYFRAMES}</style>

      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 9999,
        overflow: 'hidden',
        background: 'transparent',
      }}>
        {showBubble && (
          <div style={{
            position: 'absolute',
            bottom: 400,
            right: 60,
            background: 'white',
            border: '1px solid #e2e2dc',
            borderRadius: 6,
            padding: '10px 16px',
            fontSize: 13,
            fontWeight: 600,
            color: '#003153',
            whiteSpace: 'nowrap',
            animation: 'bubbleFadeIn 0.4s ease-out forwards',
          }}>
            You have a reminder.
            <div style={{
              position: 'absolute',
              bottom: -9,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '9px solid transparent',
              borderRight: '9px solid transparent',
              borderTop: '9px solid #e2e2dc',
            }} />
            <div style={{
              position: 'absolute',
              bottom: -7,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '8px solid transparent',
              borderRight: '8px solid transparent',
              borderTop: '8px solid white',
            }} />
          </div>
        )}

        <div style={{
          position: 'absolute',
          bottom: 0,
          right: 80,
          width: 180,
          height: 420,
          animation: containerAnim,
        }}>
          <img
            src={head}
            alt=""
            style={{
              position: 'absolute',
              width: 90,
              bottom: 300,
              left: 45,
              zIndex: 5,
              animation: breathAnim,
            }}
          />

          <img
            src={torso}
            alt=""
            style={{
              position: 'absolute',
              width: 120,
              bottom: 120,
              left: 30,
              zIndex: 3,
              animation: breathAnim !== 'none' ? breathAnim : bobAnim,
            }}
          />

          <img
            src={leftArm}
            alt=""
            style={{
              position: 'absolute',
              width: 50,
              bottom: 220,
              left: 5,
              zIndex: 2,
              transformOrigin: 'top center',
              animation: walkAnim('armSwingB'),
            }}
          />

          <img
            src={rightArm}
            alt=""
            style={{
              position: 'absolute',
              width: 50,
              bottom: 220,
              right: 5,
              zIndex: 4,
              transformOrigin: 'top center',
              animation: walkAnim('armSwingF'),
            }}
          />

          <img
            src={leftLeg}
            alt=""
            style={{
              position: 'absolute',
              width: 55,
              bottom: 0,
              left: 20,
              zIndex: 1,
              transformOrigin: 'top center',
              animation: walkAnim('legSwingF'),
            }}
          />

          <img
            src={rightLeg}
            alt=""
            style={{
              position: 'absolute',
              width: 55,
              bottom: 0,
              left: 50,
              zIndex: 2,
              transformOrigin: 'top center',
              animation: walkAnim('legSwingB'),
            }}
          />
        </div>
      </div>
    </>
  )
}
