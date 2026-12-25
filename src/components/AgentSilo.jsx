import { useEffect, useRef, useState } from "react";
import { commsAudio } from "../utils/commsAudio";

const SILO_FRAMES = [
  "/agent-frames/s2_05.png", // 0: standing idle (front)
  "/agent-frames/s2_06.png", // 1: raise hand 1
  "/agent-frames/s2_07.png", // 2: raise hand 2
  "/agent-frames/s2_08.png", // 3: raise hand 3
  "/agent-frames/s2_09.png", // 4: raise hand 4
  "/agent-frames/s2_10.png", // 5: near headset
  "/agent-frames/s2_11.png", // 6: touch mic 1
  "/agent-frames/s2_12.png", // 7: touch mic 2
];

const SILO_VOICE_LINES = [
  "Unit One standing by. All deadlines are on my radar — say the word to deploy.",
  "Comms check clear. Stay locked in on your next target; I've got the perimeter.",
  "Silo telemetry nominal. Ready to brief on your command, boss.",
];

const RAISE_SEQ = [1, 2, 3, 4, 5, 6];
const LOWER_SEQ = [5, 4, 3, 2, 1, 0];

export function AgentSilo() {
  const [frameIdx, setFrameIdx] = useState(0);
  const [isMicCheck, setIsMicCheck] = useState(false);
  const [bubble, setBubble] = useState({
    visible: false,
    closing: false,
    words: [],
    visibleCount: 0,
    isSpeaking: false,
  });

  const isAnimatingRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const lastLineIdxRef = useRef(-1);
  const timersRef = useRef([]);
  const talkTimersRef = useRef([]);

  useEffect(() => {
    SILO_FRAMES.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  const clearTalkTimers = () => {
    talkTimersRef.current.forEach((id) => clearTimeout(id));
    talkTimersRef.current = [];
  };

  const scheduleTimeout = (fn, delay) => {
    const id = setTimeout(fn, delay);
    timersRef.current.push(id);
    return id;
  };

  const scheduleTalkTimeout = (fn, delay) => {
    const id = setTimeout(fn, delay);
    talkTimersRef.current.push(id);
    return id;
  };

  const playMicCheck = (onDone) => {
    if (isAnimatingRef.current || isSpeakingRef.current) return;
    isAnimatingRef.current = true;
    setIsMicCheck(true);

    const seq = [...RAISE_SEQ, 7, 6, 7, 6, ...LOWER_SEQ];
    const durations = [
      75, 75, 75, 75, 75, 85,
      360, 440, 340, 220,
      80, 80, 80, 80, 80, 75,
    ];

    let i = 0;
    const tick = () => {
      if (isSpeakingRef.current) {
        isAnimatingRef.current = false;
        return;
      }
      if (i < seq.length) {
        setFrameIdx(seq[i]);
        const d = durations[i] ?? 80;
        i++;
        scheduleTimeout(tick, d);
      } else {
        isAnimatingRef.current = false;
        setIsMicCheck(false);
        if (onDone) onDone();
      }
    };
    tick();
  };

  const triggerSiloComms = () => {
    clearTalkTimers();
    commsAudio.unlock();
    commsAudio.stopSpeaking();

    // Pick next message without repeating the previous one
    let nextIdx = Math.floor(Math.random() * SILO_VOICE_LINES.length);
    if (SILO_VOICE_LINES.length > 1 && nextIdx === lastLineIdxRef.current) {
      nextIdx = (nextIdx + 1) % SILO_VOICE_LINES.length;
    }
    lastLineIdxRef.current = nextIdx;
    const text = SILO_VOICE_LINES[nextIdx];
    const words = text.split(/\s+/).filter(Boolean);

    isSpeakingRef.current = true;
    isAnimatingRef.current = false;
    setIsMicCheck(true);

    setBubble({
      visible: true,
      closing: false,
      words,
      visibleCount: 0,
      isSpeaking: true,
    });

    // Raise hand to earpiece, then hold & pulse mic frames while speaking
    let raiseStep = 0;
    const stepRaise = () => {
      if (!isSpeakingRef.current) return;
      if (raiseStep < RAISE_SEQ.length) {
        setFrameIdx(RAISE_SEQ[raiseStep]);
        raiseStep++;
        scheduleTalkTimeout(stepRaise, 55);
      } else {
        const pulseMic = (toggle) => {
          if (!isSpeakingRef.current) return;
          setFrameIdx(toggle ? 7 : 6);
          scheduleTalkTimeout(() => pulseMic(!toggle), 320);
        };
        pulseMic(true);
      }
    };
    stepRaise();

    commsAudio.playCommsOpen();

    // Fallback progressive reveal in case speechSynthesis is unavailable
    let fallbackWord = 0;
    let boundaryActive = false;
    const runFallbackReveal = () => {
      if (!isSpeakingRef.current || boundaryActive) return;
      if (fallbackWord < words.length) {
        fallbackWord++;
        setBubble((prev) => ({
          ...prev,
          visibleCount: Math.max(prev.visibleCount, fallbackWord),
        }));
        scheduleTalkTimeout(runFallbackReveal, 210);
      }
    };
    scheduleTalkTimeout(runFallbackReveal, 260);

    const finishSpeech = () => {
      if (!isSpeakingRef.current) return;
      isSpeakingRef.current = false;
      clearTalkTimers();
      commsAudio.playCommsClose();

      setBubble((prev) => ({
        ...prev,
        visibleCount: words.length,
        isSpeaking: false,
      }));

      // Lower hand back to idle
      let lowerStep = 0;
      const stepLower = () => {
        if (lowerStep < LOWER_SEQ.length) {
          setFrameIdx(LOWER_SEQ[lowerStep]);
          lowerStep++;
          scheduleTalkTimeout(stepLower, 65);
        } else {
          setIsMicCheck(false);
        }
      };
      stepLower();

      // Close bubble after brief pause
      scheduleTalkTimeout(() => {
        setBubble((prev) => (prev.visible ? { ...prev, closing: true } : prev));
        scheduleTalkTimeout(() => {
          setBubble((prev) => (prev.visible ? { ...prev, visible: false, closing: false } : prev));
        }, 200);
      }, 1050);
    };

    const started = commsAudio.speakAgentMessage(text, {
      onWordCount: (count) => {
        boundaryActive = true;
        setBubble((prev) => ({
          ...prev,
          visibleCount: Math.max(prev.visibleCount, count),
        }));
      },
      onEnd: finishSpeech,
    });

    if (!started) {
      scheduleTalkTimeout(finishSpeech, Math.max(1800, words.length * 240));
    }
  };

  useEffect(() => {
    const scheduleAmbient = () => {
      const waitMs = 7000 + Math.random() * 5000;
      scheduleTimeout(() => {
        playMicCheck(scheduleAmbient);
      }, waitMs);
    };

    scheduleAmbient();
    return () => {
      clearTimers();
      clearTalkTimers();
      commsAudio.stopSpeaking();
    };
  }, []);

  return (
    <section className="agent-silo" aria-label="Agent Containment Silo">
      <div
        className={`agent-silo__chamber ${isMicCheck ? "is-comms" : ""}`}
        onClick={triggerSiloComms}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerSiloComms();
          }
        }}
        title="Click to hail Agent"
      >
        {/* Top & Bottom Metallic Bulkhead Caps */}
        <div className="agent-silo__cap agent-silo__cap--top" aria-hidden="true">
          <span className="agent-silo__rivet" />
          <span className="agent-silo__vents" />
          <span className="agent-silo__cap-led" />
          <span className="agent-silo__rivet" />
        </div>

        {/* Left & Right Rubber Glass Gaskets */}
        <div className="agent-silo__seal agent-silo__seal--left" aria-hidden="true" />
        <div className="agent-silo__seal agent-silo__seal--right" aria-hidden="true" />

        {/* Subtle Architectural Grid & Depth Horizon */}
        <div className="agent-silo__grid" aria-hidden="true" />
        <div className="agent-silo__horizon" aria-hidden="true" />

        {/* Internal Power & Data Cables (SVG Conduits) */}
        <svg
          className="agent-silo__wires"
          viewBox="0 0 210 380"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Left main power conduit */}
          <path
            d="M 16 14 C 16 70, 10 120, 12 200 C 14 275, 16 320, 42 356"
            className="agent-silo__wire agent-silo__wire--thick"
          />
          {/* Left secondary data line */}
          <path
            d="M 22 14 C 22 85, 15 135, 18 215 C 20 285, 24 328, 52 358"
            className="agent-silo__wire agent-silo__wire--thin"
          />
          {/* Animated data pulse along left wire */}
          <path
            d="M 22 14 C 22 85, 15 135, 18 215 C 20 285, 24 328, 52 358"
            className="agent-silo__wire-pulse"
          />

          {/* Right sensor conduit */}
          <path
            d="M 194 14 C 194 80, 200 140, 197 220 C 195 288, 190 326, 164 356"
            className="agent-silo__wire agent-silo__wire--thick"
          />
          <path
            d="M 188 14 C 188 95, 194 150, 191 228 C 189 292, 183 332, 156 358"
            className="agent-silo__wire agent-silo__wire--thin"
          />

          {/* Cable wall clamps */}
          <rect x="9" y="105" width="9" height="4" rx="1" className="agent-silo__clamp" />
          <rect x="10" y="245" width="9" height="4" rx="1" className="agent-silo__clamp" />
          <rect x="192" y="135" width="9" height="4" rx="1" className="agent-silo__clamp" />
          <rect x="190" y="260" width="9" height="4" rx="1" className="agent-silo__clamp" />
        </svg>

        {/* Mini Wall-Mounted Visual Screen (Top-Left) */}
        <div className="agent-silo__screen agent-silo__screen--left" aria-hidden="true">
          <div className="agent-silo__screen-top">
            <span className="agent-silo__screen-dot" />
            <span>BIO</span>
          </div>
          <svg className="agent-silo__ecg" viewBox="0 0 48 16">
            <polyline
              points="0,9 10,9 14,4 18,13 22,2 26,11 30,9 48,9"
              className="agent-silo__ecg-line"
            />
          </svg>
        </div>

        {/* Mini Wall-Mounted Signal Screen (Top-Right) */}
        <div className="agent-silo__screen agent-silo__screen--right" aria-hidden="true">
          <div className="agent-silo__screen-top">
            <span className="agent-silo__screen-dot" />
            <span>COM</span>
          </div>
          <div className="agent-silo__mini-bars">
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>

        {/* Subtle Ambient Vertical Scan Sheen */}
        <div className="agent-silo__scan" aria-hidden="true" />

        {/* Foreshortened Steel Floor Plinth with Wire Sockets */}
        <div className="agent-silo__plinth" aria-hidden="true">
          <div className="agent-silo__plinth-ring" />
          <div className="agent-silo__plinth-core" />
          <div className="agent-silo__plinth-pips">
            <span />
            <span />
            <span />
          </div>
        </div>

        {/* Grounding Boot Contact Shadow */}
        <div
          className={`agent-silo__shadow ${!isMicCheck ? "is-breathing" : ""}`}
          aria-hidden="true"
        />

        {/* Agent Sprite with Realistic Living Breathing */}
        <div
          className={`agent-silo__sprite-wrap ${
            !isMicCheck ? "is-breathing" : ""
          }`}
        >
          <img
            src={SILO_FRAMES[frameIdx]}
            alt="Timely Tactical Agent"
            className="agent-silo__sprite"
            draggable={false}
          />
        </div>

        {/* Glass Specular Reflection */}
        <div className="agent-silo__glass" aria-hidden="true" />
      </div>

      {bubble.visible && (
        <div
          className={`agent-bubble agent-silo__bubble ${
            bubble.closing ? "is-closing" : ""
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="agent-bubble__header">
            <span
              className={`agent-bubble__dot ${bubble.isSpeaking ? "is-live" : ""}`}
            />
            <span className="agent-bubble__label">
              {bubble.isSpeaking ? "AGENT COMMS" : "TRANSMISSION END"}
            </span>
            <span
              className={`agent-bubble__bars ${bubble.isSpeaking ? "is-active" : ""}`}
            >
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
          <p className="agent-bubble__text">
            {bubble.words.slice(0, bubble.visibleCount).map((word, idx) => (
              <span key={idx} className="agent-bubble__word">
                {word}
                {idx < bubble.visibleCount - 1 ? " " : ""}
              </span>
            ))}
            {bubble.isSpeaking && <span className="agent-bubble__cursor" />}
          </p>
        </div>
      )}
    </section>
  );
}
