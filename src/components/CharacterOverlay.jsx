import { useEffect, useRef, useState } from "react";
import { Application, Assets, Graphics, Sprite } from "pixi.js";
import { bootAudio } from "../utils/bootAudio";
import { commsAudio } from "../utils/commsAudio";

function range(prefix, start, end) {
  const list = [];
  for (let i = start; i <= end; i++) {
    list.push(`/agent-frames/${prefix}_${String(i).padStart(2, "0")}.png`);
  }
  return list;
}

const SEQ = {
  // 8-frame seamless 2-step walk-left cycle
  walkLeftLoop: range("s1", 1, 8),
  // Smooth deceleration from walk-left into standing idle facing left
  decelLeft: [
    "/agent-frames/s1_09.png",
    ...range("s1", 12, 15),
  ],
  // Turn from left-facing idle toward camera
  turnToCamera: range("s2", 2, 5),
  // Raise hand to tactical headset
  touchHeadset: range("s2", 6, 10),
  // Subtle listening hold
  listenHold: [
    { url: "/agent-frames/s2_11.png", duration: 0.35 },
    { url: "/agent-frames/s2_12.png", duration: 0.45 },
    { url: "/agent-frames/s2_11.png", duration: 0.35 },
    { url: "/agent-frames/s2_10.png", duration: 0.2 },
  ],
  // Lower hand and turn to face right
  turnRight: range("s2", 13, 15),
  // Accelerate from standing right-facing idle into walk-right stride
  accelRight: range("s3", 1, 7),
  // 8-frame seamless 2-step walk-right cycle
  walkRightLoop: range("s3", 8, 15),
};

const ALL_URLS = [
  ...range("s1", 1, 15),
  ...range("s2", 1, 15),
  ...range("s3", 1, 15),
];

const BASE_HEIGHT_PX = 290;
const FLOOR_OFFSET_PX = 20;
const WALK_FPS = 9;
const ACTION_FPS = 11;
const STEP_PER_FRAME_PX = 17.5;
const DECEL_DIST_PX = 58;
const ACCEL_DIST_PX = 62;
const DECEL_DURATION = 0.5;
const ACCEL_DURATION = 0.56;

export function CharacterOverlay({
  isPlaying,
  runId,
  characterScale,
  message = "",
  onComplete,
}) {
  const hostRef = useRef(null);
  const scaleRef = useRef(characterScale);
  const messageRef = useRef(message);
  const onCompleteRef = useRef(onComplete);
  const [bubble, setBubble] = useState({
    visible: false,
    closing: false,
    left: 0,
    bottom: 0,
    words: [],
    visibleCount: 0,
    isSpeaking: false,
  });
  const stateRef = useRef({
    app: null,
    sprite: null,
    shadow: null,
    textures: null,
    tickerFn: null,
    destroyed: false,
  });

  scaleRef.current = characterScale;
  messageRef.current = message;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const st = stateRef.current;
    st.destroyed = false;
    let appInstance = null;

    async function setup() {
      const app = new Application();
      await app.init({
        resizeTo: window,
        backgroundAlpha: 0,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      });

      if (st.destroyed) {
        app.destroy(true, { children: true });
        return;
      }

      appInstance = app;
      app.canvas.style.display = "block";
      app.canvas.style.width = "100%";
      app.canvas.style.height = "100%";
      app.canvas.style.pointerEvents = "none";
      host.appendChild(app.canvas);

      const loaded = await Assets.load(ALL_URLS);
      if (st.destroyed) {
        app.destroy(true, { children: true });
        return;
      }

      // Pre-upload all textures to GPU so frame swaps never hitch mid-animation
      if (app.renderer?.prepare?.upload) {
        try {
          await app.renderer.prepare.upload(Object.values(loaded));
        } catch {
          // Ignore if renderer prepare is unavailable
        }
      }

      if (st.destroyed) {
        app.destroy(true, { children: true });
        return;
      }

      const shadow = new Graphics();
      shadow.ellipse(0, 0, 56, 10);
      shadow.fill({ color: 0x000000, alpha: 0.22 });
      shadow.visible = false;
      app.stage.addChild(shadow);

      const sprite = new Sprite(loaded[SEQ.walkLeftLoop[0]]);
      sprite.anchor.set(0.5, 1);
      sprite.visible = false;
      app.stage.addChild(sprite);

      st.app = app;
      st.sprite = sprite;
      st.shadow = shadow;
      st.textures = loaded;
    }

    setup();

    return () => {
      st.destroyed = true;
      if (st.app && st.tickerFn) {
        st.app.ticker.remove(st.tickerFn);
        st.tickerFn = null;
      }
      if (appInstance) {
        appInstance.destroy(true, { children: true });
      }
      st.app = null;
      st.sprite = null;
      st.shadow = null;
      st.textures = null;
    };
  }, []);

  useEffect(() => {
    const { sprite } = stateRef.current;
    if (sprite && sprite.texture) {
      sprite.scale.set((BASE_HEIGHT_PX * characterScale) / sprite.texture.height);
    }
  }, [characterScale]);

  useEffect(() => {
    if (!isPlaying || runId === 0) return;

    let cancelled = false;
    let retryTimer = null;
    let speakTimer = null;

    function applyFrame(url) {
      const { sprite, textures } = stateRef.current;
      if (!sprite || !textures || !textures[url]) return;
      const tex = textures[url];
      if (sprite.texture !== tex) {
        sprite.texture = tex;
      }
      sprite.scale.set((BASE_HEIGHT_PX * scaleRef.current) / tex.height);
    }

    function startSequence() {
      if (cancelled) return;
      const st = stateRef.current;
      if (!st.app || !st.sprite || !st.textures) {
        retryTimer = window.setTimeout(startSequence, 60);
        return;
      }

      const { app, sprite, shadow } = st;
      if (st.tickerFn) {
        app.ticker.remove(st.tickerFn);
        st.tickerFn = null;
      }

      bootAudio.unlock();
      commsAudio.unlock();
      commsAudio.stopSpeaking();

      const scale = scaleRef.current;
      const stepPx = STEP_PER_FRAME_PX * scale;
      const walkSpeed = WALK_FPS * stepPx;
      const cycleDist = SEQ.walkLeftLoop.length * stepPx;

      const stageW = app.screen.width;
      const centerX = stageW * 0.5;
      const decelStartX = centerX + DECEL_DIST_PX * scale;
      const minStartX = stageW + 180;
      const numCycles = Math.max(1, Math.ceil((minStartX - decelStartX) / cycleDist));
      const startX = decelStartX + numCycles * cycleDist;
      const walkLeftDuration = (startX - decelStartX) / walkSpeed;

      const accelEndX = centerX + ACCEL_DIST_PX * scale;
      const exitX = stageW + 200;
      const walkRightDuration = Math.max(0.5, (exitX - accelEndX) / walkSpeed);

      const actionFrameDur = 1 / ACTION_FPS;
      const turnToCamDur = SEQ.turnToCamera.length * actionFrameDur;
      const touchHeadsetDur = SEQ.touchHeadset.length * actionFrameDur;
      const turnRightDur = SEQ.turnRight.length * actionFrameDur;

      // Fallback word-by-word schedule (used if voice engine omits boundary events)
      const cleanMessage = (messageRef.current || "").trim();
      const words = cleanMessage ? cleanMessage.split(/\s+/) : [];
      const fallbackTimes = [];
      let cursorT = 0.25;
      for (let i = 0; i < words.length; i++) {
        fallbackTimes.push(cursorT);
        const w = words[i];
        const baseDur = Math.min(0.42, Math.max(0.24, 0.18 + w.length * 0.025));
        let pause = 0;
        if (/[,;:]$/.test(w)) pause = 0.18;
        else if (/[.!?]$/.test(w)) pause = 0.3;
        cursorT += baseDur + pause;
      }

      const maxSpeechGuard = words.length > 0 ? Math.max(4, cursorT + 3.5) : 1.8;
      const postSpeechHold = words.length > 0 ? 1.55 : 0;
      const postTurnStance = 0.32;

      // Fixed timeline timestamps up to headset touch
      const tWalkLeftEnd = walkLeftDuration;
      const tDecelEnd = tWalkLeftEnd + DECEL_DURATION;
      const tTurnCamEnd = tDecelEnd + turnToCamDur;
      const tTouchEnd = tTurnCamEnd + touchHeadsetDur;

      let elapsed = 0;
      let lastWalkLeftStep = -1;
      let decelPlantFired = false;
      let decelSettleFired = false;
      let commsOpened = false;
      let speechStarted = false;
      let speechDone = false;
      let speechDoneAt = null;
      let hasBoundaryEvents = false;
      let commsClosed = false;
      let revealedWords = 0;
      let accelStepFired = false;
      let lastWalkRightStep = -1;

      setBubble({
        visible: false,
        closing: false,
        left: 0,
        bottom: 0,
        words,
        visibleCount: 0,
        isSpeaking: false,
      });

      // Bubble position anchored to the right side of the agent's head/headset
      const bubbleWidth = 300;
      const bubbleLeft = Math.max(
        16,
        Math.min(stageW - bubbleWidth - 16, centerX + 56 * scale)
      );
      const bubbleBottom = Math.min(
        app.screen.height - 140,
        FLOOR_OFFSET_PX + BASE_HEIGHT_PX * scale * 0.62
      );

      const calcPan = (x) =>
        Math.max(-0.65, Math.min(0.65, (x / Math.max(1, stageW)) * 2 - 1));

      const syncShadow = (strideWidth = 1) => {
        if (!shadow) return;
        shadow.visible = true;
        shadow.x = sprite.x;
        shadow.y = sprite.y - 3 * scale;
        shadow.scale.set(scale * strideWidth, scale);
      };

      sprite.visible = true;
      sprite.x = startX;
      sprite.y = app.screen.height - FLOOR_OFFSET_PX;
      applyFrame(SEQ.walkLeftLoop[0]);
      syncShadow(1.05);

      const onTick = (ticker) => {
        if (cancelled) return;
        const dt = Math.min(ticker.deltaMS / 1000, 0.05);
        elapsed += dt;
        sprite.y = app.screen.height - FLOOR_OFFSET_PX;

        if (elapsed < tWalkLeftEnd) {
          const p = elapsed / walkLeftDuration;
          sprite.x = startX - (startX - decelStartX) * p;
          const traveled = startX - sprite.x;
          const frameFloat = traveled / stepPx;
          const idx = Math.floor(frameFloat) % SEQ.walkLeftLoop.length;
          applyFrame(SEQ.walkLeftLoop[idx]);
          syncShadow(0.92 + 0.14 * Math.abs(Math.cos((idx / 4) * Math.PI)));

          const stepIdx = Math.floor(frameFloat / 4);
          if (stepIdx !== lastWalkLeftStep) {
            lastWalkLeftStep = stepIdx;
            bootAudio.playStep({
              foot: stepIdx % 2 === 0 ? "left" : "right",
              intensity: 1,
              pan: calcPan(sprite.x),
            });
          }
          return;
        }

        if (elapsed < tDecelEnd) {
          const localT = elapsed - tWalkLeftEnd;
          const p = Math.min(1, localT / DECEL_DURATION);
          const easeOut = 1 - Math.pow(1 - p, 3);
          sprite.x = decelStartX - (decelStartX - centerX) * easeOut;
          const idx = Math.min(
            SEQ.decelLeft.length - 1,
            Math.floor(p * SEQ.decelLeft.length)
          );
          applyFrame(SEQ.decelLeft[idx]);
          syncShadow(1.05 - 0.18 * easeOut);

          if (!decelPlantFired) {
            decelPlantFired = true;
            bootAudio.playStep({
              foot: "left",
              intensity: 0.82,
              pan: calcPan(sprite.x),
            });
          }
          if (!decelSettleFired && idx >= 3) {
            decelSettleFired = true;
            bootAudio.playStep({
              foot: "right",
              intensity: 0.38,
              pan: calcPan(sprite.x),
            });
          }
          return;
        }

        sprite.x = centerX;
        syncShadow(0.86);

        if (elapsed < tTurnCamEnd) {
          const p = (elapsed - tDecelEnd) / turnToCamDur;
          const idx = Math.min(
            SEQ.turnToCamera.length - 1,
            Math.floor(p * SEQ.turnToCamera.length)
          );
          applyFrame(SEQ.turnToCamera[idx]);
          return;
        }

        if (elapsed < tTouchEnd) {
          const p = (elapsed - tTurnCamEnd) / touchHeadsetDur;
          const idx = Math.min(
            SEQ.touchHeadset.length - 1,
            Math.floor(p * SEQ.touchHeadset.length)
          );
          applyFrame(SEQ.touchHeadset[idx]);
          return;
        }

        if (!speechDone || elapsed < speechDoneAt + postSpeechHold) {
          const localT = elapsed - tTouchEnd;

          if (!commsOpened && words.length > 0) {
            commsOpened = true;
            commsAudio.playCommsOpen();
            setBubble({
              visible: true,
              closing: false,
              left: bubbleLeft,
              bottom: bubbleBottom,
              words,
              visibleCount: 0,
              isSpeaking: true,
            });
          }

          if (!speechStarted) {
            speechStarted = true;
            if (words.length > 0) {
              speakTimer = window.setTimeout(() => {
                if (cancelled) return;
                const started = commsAudio.speakAgentMessage(cleanMessage, {
                  onWordCount: (count) => {
                    if (cancelled) return;
                    if (count > 1) hasBoundaryEvents = true;
                    if (count > revealedWords) {
                      revealedWords = count;
                      setBubble((prev) => ({
                        ...prev,
                        visibleCount: count,
                        isSpeaking: true,
                      }));
                    }
                  },
                  onEnd: () => {
                    if (cancelled || speechDone) return;
                    speechDone = true;
                    speechDoneAt = elapsed;
                    revealedWords = words.length;
                    setBubble((prev) => ({
                      ...prev,
                      visibleCount: words.length,
                      isSpeaking: false,
                    }));
                  },
                });
                if (!started) {
                  // No SpeechSynthesis available; let fallback timing drive it
                  hasBoundaryEvents = false;
                }
              }, 95);
            }
          }

          // Fallback word reveal if SpeechSynthesis doesn't emit boundary events
          if (words.length > 0 && !hasBoundaryEvents && !speechDone) {
            let nextCount = revealedWords;
            while (nextCount < words.length && localT >= fallbackTimes[nextCount]) {
              nextCount++;
            }
            if (nextCount !== revealedWords) {
              revealedWords = nextCount;
              setBubble((prev) => ({
                ...prev,
                visibleCount: nextCount,
                isSpeaking: true,
              }));
            }
          }

          // Safety guard so animation always completes even if TTS stalls
          if (!speechDone && localT >= maxSpeechGuard) {
            speechDone = true;
            speechDoneAt = elapsed;
            revealedWords = words.length;
            setBubble((prev) => ({
              ...prev,
              visibleCount: words.length,
              isSpeaking: false,
            }));
          }

          if (speechDone && speechDoneAt + postSpeechHold - elapsed < 0.25) {
            applyFrame("/agent-frames/s2_10.png");
          } else {
            const pose = Math.floor(localT / 0.45) % 2 === 0
              ? "/agent-frames/s2_11.png"
              : "/agent-frames/s2_12.png";
            applyFrame(pose);
          }
          return;
        }

        const tListenEnd = speechDoneAt + postSpeechHold;
        const tTurnRightEnd = tListenEnd + turnRightDur;
        const tStanceEnd = tTurnRightEnd + postTurnStance;
        const tAccelEnd = tStanceEnd + ACCEL_DURATION;
        const tTotalEnd = tAccelEnd + walkRightDuration;

        if (!commsClosed && words.length > 0) {
          commsClosed = true;
          commsAudio.playCommsClose();
          setBubble((prev) => ({ ...prev, isSpeaking: false, closing: true }));
          window.setTimeout(() => {
            if (!cancelled) {
              setBubble((prev) => (prev.closing ? { ...prev, visible: false } : prev));
            }
          }, 220);
        }

        if (elapsed < tTurnRightEnd) {
          const p = (elapsed - tListenEnd) / turnRightDur;
          const idx = Math.min(
            SEQ.turnRight.length - 1,
            Math.floor(p * SEQ.turnRight.length)
          );
          applyFrame(SEQ.turnRight[idx]);
          return;
        }

        if (elapsed < tStanceEnd) {
          applyFrame(SEQ.turnRight[SEQ.turnRight.length - 1]);
          return;
        }

        if (elapsed < tAccelEnd) {
          const localT = elapsed - tStanceEnd;
          const p = Math.min(1, localT / ACCEL_DURATION);
          const easeIn = p * p * (0.4 + 0.6 * p);
          sprite.x = centerX + (accelEndX - centerX) * easeIn;
          const idx = Math.min(
            SEQ.accelRight.length - 1,
            Math.floor(p * SEQ.accelRight.length)
          );
          applyFrame(SEQ.accelRight[idx]);
          syncShadow(0.86 + 0.18 * easeIn);

          if (!accelStepFired && idx >= 3) {
            accelStepFired = true;
            bootAudio.playStep({
              foot: "right",
              intensity: 0.88,
              pan: calcPan(sprite.x),
            });
          }
          return;
        }

        if (elapsed < tTotalEnd) {
          const p = (elapsed - tAccelEnd) / walkRightDuration;
          sprite.x = accelEndX + (exitX - accelEndX) * p;
          const traveled = sprite.x - accelEndX;
          const frameFloat = traveled / stepPx;
          const idx = Math.floor(frameFloat) % SEQ.walkRightLoop.length;
          applyFrame(SEQ.walkRightLoop[idx]);
          syncShadow(0.92 + 0.14 * Math.abs(Math.cos((idx / 4) * Math.PI)));

          const stepIdx = Math.floor(frameFloat / 4);
          if (stepIdx !== lastWalkRightStep) {
            lastWalkRightStep = stepIdx;
            bootAudio.playStep({
              foot: stepIdx % 2 === 0 ? "left" : "right",
              intensity: 1,
              pan: calcPan(sprite.x),
            });
          }
          return;
        }

        sprite.visible = false;
        if (shadow) shadow.visible = false;
        app.ticker.remove(onTick);
        st.tickerFn = null;
        onCompleteRef.current?.();
      };

      st.tickerFn = onTick;
      app.ticker.add(onTick);
    }

    startSequence();

    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (speakTimer) window.clearTimeout(speakTimer);
      commsAudio.stopSpeaking();
      const st = stateRef.current;
      if (st.app && st.tickerFn) {
        st.app.ticker.remove(st.tickerFn);
        st.tickerFn = null;
      }
      setBubble((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    };
  }, [isPlaying, runId]);

  return (
    <div className="character-overlay" aria-hidden="true">
      <div ref={hostRef} className="character-overlay__canvas" />
      {bubble.visible && (
        <div
          className={`agent-bubble ${bubble.closing ? "is-closing" : ""}`}
          style={{
            left: `${bubble.left}px`,
            bottom: `${bubble.bottom}px`,
          }}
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
    </div>
  );
}
