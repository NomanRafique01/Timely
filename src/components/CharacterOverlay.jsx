import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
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
const WALK_FPS = 9;
const ACTION_FPS = 11;
const STEP_PER_FRAME_PX = 17.5;
const DECEL_DIST_PX = 58;
const ACCEL_DIST_PX = 62;
const DECEL_DURATION = 0.5;
const ACCEL_DURATION = 0.56;

function computeResponsiveLayout(stageW, stageH, userScale) {
  const safeW = Math.max(320, stageW || 1280);
  const safeH = Math.max(320, stageH || 800);

  // Scales naturally with viewport height (290px at ~850px height) and caps cleanly
  const heightDrivenBase = Math.max(170, Math.min(440, safeH * 0.34));
  // Keep character + right-side bubble comfortable on narrow windows
  const widthDrivenMaxH = safeW < 640 ? safeW * 0.72 : safeW * 0.55;
  const maxAllowedH = Math.max(150, Math.min(safeH - 96, widthDrivenMaxH));

  const finalHeight = Math.min(heightDrivenBase * userScale, maxAllowedH);
  const effectiveScale = finalHeight / BASE_HEIGHT_PX;
  const floorOffset = Math.round(Math.max(12, Math.min(28, safeH * 0.024)));

  const centerX = safeW * 0.5;
  const bubbleWidth = Math.round(Math.max(200, Math.min(308, safeW * 0.34)));
  const isNarrow = safeW < 620;

  const rawLeft = isNarrow
    ? centerX + 24 * effectiveScale
    : centerX + 56 * effectiveScale;
  const bubbleLeft = Math.round(
    Math.max(12, Math.min(safeW - bubbleWidth - 12, rawLeft))
  );

  const rawBottom = isNarrow
    ? floorOffset + finalHeight * 0.76
    : floorOffset + finalHeight * 0.62;
  const bubbleBottom = Math.round(
    Math.max(floorOffset + 32, Math.min(safeH - 135, rawBottom))
  );

  return {
    finalHeight,
    effectiveScale,
    floorOffset,
    centerX,
    bubbleWidth,
    bubbleLeft,
    bubbleBottom,
  };
}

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
    initPromise: null,
    destroyed: false,
  });

  scaleRef.current = characterScale;
  messageRef.current = message;
  onCompleteRef.current = onComplete;

  async function ensurePixiReady() {
    const st = stateRef.current;
    if (st.app && st.sprite && st.textures) return st;
    if (st.initPromise) return st.initPromise;

    const host = hostRef.current;
    if (!host) return null;

    st.initPromise = (async () => {
      const app = new Application();
      await app.init({
        resizeTo: window,
        backgroundAlpha: 0,
        antialias: false,
        resolution: 1,
        autoDensity: false,
        preference: "webgl",
        powerPreference: "low-power",
        autoStart: false,
      });

      if (st.destroyed) {
        app.destroy(true, { children: true });
        return null;
      }

      app.ticker.maxFPS = 30;
      app.ticker.stop();
      app.canvas.style.display = "none";
      app.canvas.style.width = "100%";
      app.canvas.style.height = "100%";
      app.canvas.style.pointerEvents = "none";
      host.appendChild(app.canvas);

      const loaded = await Assets.load(ALL_URLS);
      if (st.destroyed) {
        app.destroy(true, { children: true });
        return null;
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
      return st;
    })();

    return st.initPromise;
  }

  useEffect(() => {
    const st = stateRef.current;
    st.destroyed = false;

    return () => {
      st.destroyed = true;
      if (st.app && st.tickerFn) {
        st.app.ticker.remove(st.tickerFn);
        st.tickerFn = null;
      }
      if (st.app) {
        st.app.ticker.stop();
        st.app.destroy(true, { children: true });
      }
      st.app = null;
      st.sprite = null;
      st.shadow = null;
      st.textures = null;
      st.initPromise = null;
    };
  }, []);

  useEffect(() => {
    const { app, sprite } = stateRef.current;
    if (app && sprite && sprite.texture) {
      const layout = computeResponsiveLayout(
        app.screen.width,
        app.screen.height,
        characterScale
      );
      sprite.scale.set(layout.finalHeight / sprite.texture.height);
    }
  }, [characterScale]);

  useEffect(() => {
    if (!isPlaying || runId === 0) return;

    let cancelled = false;
    let retryTimer = null;
    let speakTimer = null;

    function applyFrame(url, finalHeight) {
      const { sprite, textures } = stateRef.current;
      if (!sprite || !textures || !textures[url]) return;
      const tex = textures[url];
      if (sprite.texture !== tex) {
        sprite.texture = tex;
      }
      sprite.scale.set(finalHeight / tex.height);
    }

    async function startSequence() {
      try {
      if (cancelled) return;
      const st = await ensurePixiReady();
      if (cancelled || !st || !st.app || !st.sprite || !st.textures) {
        if (!cancelled) onCompleteRef.current?.();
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

      const stageW = app.screen.width;
      const stageH = app.screen.height;
      let layout = computeResponsiveLayout(stageW, stageH, scaleRef.current);
      const scale = layout.effectiveScale;
      const stepPx = STEP_PER_FRAME_PX * scale;
      const walkSpeed = WALK_FPS * stepPx;
      const cycleDist = SEQ.walkLeftLoop.length * stepPx;

      const centerX = layout.centerX;
      const decelStartX = centerX + DECEL_DIST_PX * scale;
      const minStartX = stageW + Math.max(140, layout.finalHeight * 0.55);
      const numCycles = Math.max(1, Math.ceil((minStartX - decelStartX) / cycleDist));
      const startX = decelStartX + numCycles * cycleDist;
      const walkLeftDuration = (startX - decelStartX) / walkSpeed;

      const accelEndX = centerX + ACCEL_DIST_PX * scale;
      const exitX = stageW + Math.max(160, layout.finalHeight * 0.6);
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
        width: layout.bubbleWidth,
        words,
        visibleCount: 0,
        isSpeaking: false,
      });

      const calcPan = (x) =>
        Math.max(-0.65, Math.min(0.65, (x / Math.max(1, stageW)) * 2 - 1));

      const syncShadow = (strideWidth = 1, activeScale = scale) => {
        if (!shadow) return;
        shadow.visible = true;
        shadow.x = sprite.x;
        shadow.y = sprite.y - 3 * activeScale;
        shadow.scale.set(activeScale * strideWidth, activeScale);
      };

      sprite.visible = true;
      sprite.x = startX;
      sprite.y = stageH - layout.floorOffset;
      applyFrame(SEQ.walkLeftLoop[0], layout.finalHeight);
      syncShadow(1.05, scale);

      let lastScreenW = stageW;
      let lastScreenH = stageH;

      const onTick = (ticker) => {
        if (cancelled) return;
        const dt = Math.min(ticker.deltaMS / 1000, 0.05);
        elapsed += dt;

        const curW = app.screen.width;
        const curH = app.screen.height;
        if (curW !== lastScreenW || curH !== lastScreenH) {
          lastScreenW = curW;
          lastScreenH = curH;
          layout = computeResponsiveLayout(curW, curH, scaleRef.current);
          setBubble((prev) =>
            prev.visible
              ? {
                  ...prev,
                  left: layout.bubbleLeft,
                  bottom: layout.bubbleBottom,
                  width: layout.bubbleWidth,
                }
              : prev
          );
        }

        const activeScale = layout.effectiveScale;
        const activeHeight = layout.finalHeight;
        const activeCenterX = layout.centerX;
        sprite.y = curH - layout.floorOffset;

        if (elapsed < tWalkLeftEnd) {
          const p = elapsed / walkLeftDuration;
          sprite.x = startX - (startX - decelStartX) * p;
          const traveled = startX - sprite.x;
          const frameFloat = traveled / stepPx;
          const idx = Math.floor(frameFloat) % SEQ.walkLeftLoop.length;
          applyFrame(SEQ.walkLeftLoop[idx], activeHeight);
          syncShadow(0.92 + 0.14 * Math.abs(Math.cos((idx / 4) * Math.PI)), activeScale);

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
          sprite.x = decelStartX - (decelStartX - activeCenterX) * easeOut;
          const idx = Math.min(
            SEQ.decelLeft.length - 1,
            Math.floor(p * SEQ.decelLeft.length)
          );
          applyFrame(SEQ.decelLeft[idx], activeHeight);
          syncShadow(1.05 - 0.18 * easeOut, activeScale);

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

        sprite.x = activeCenterX;
        syncShadow(0.86, activeScale);

        if (elapsed < tTurnCamEnd) {
          const p = (elapsed - tDecelEnd) / turnToCamDur;
          const idx = Math.min(
            SEQ.turnToCamera.length - 1,
            Math.floor(p * SEQ.turnToCamera.length)
          );
          applyFrame(SEQ.turnToCamera[idx], activeHeight);
          return;
        }

        if (elapsed < tTouchEnd) {
          const p = (elapsed - tTurnCamEnd) / touchHeadsetDur;
          const idx = Math.min(
            SEQ.touchHeadset.length - 1,
            Math.floor(p * SEQ.touchHeadset.length)
          );
          applyFrame(SEQ.touchHeadset[idx], activeHeight);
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
              left: layout.bubbleLeft,
              bottom: layout.bubbleBottom,
              width: layout.bubbleWidth,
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
            applyFrame("/agent-frames/s2_10.png", activeHeight);
          } else {
            const pose = Math.floor(localT / 0.45) % 2 === 0
              ? "/agent-frames/s2_11.png"
              : "/agent-frames/s2_12.png";
            applyFrame(pose, activeHeight);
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
          applyFrame(SEQ.turnRight[idx], activeHeight);
          return;
        }

        if (elapsed < tStanceEnd) {
          applyFrame(SEQ.turnRight[SEQ.turnRight.length - 1], activeHeight);
          return;
        }

        if (elapsed < tAccelEnd) {
          const localT = elapsed - tStanceEnd;
          const p = Math.min(1, localT / ACCEL_DURATION);
          const easeIn = p * p * (0.4 + 0.6 * p);
          sprite.x = activeCenterX + (accelEndX - activeCenterX) * easeIn;
          const idx = Math.min(
            SEQ.accelRight.length - 1,
            Math.floor(p * SEQ.accelRight.length)
          );
          applyFrame(SEQ.accelRight[idx], activeHeight);
          syncShadow(0.86 + 0.18 * easeIn, activeScale);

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
          applyFrame(SEQ.walkRightLoop[idx], activeHeight);
          syncShadow(0.92 + 0.14 * Math.abs(Math.cos((idx / 4) * Math.PI)), activeScale);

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
        app.ticker.stop();
        st.tickerFn = null;
        onCompleteRef.current?.();
      };

      st.tickerFn = onTick;
      app.canvas.style.display = "block";
      app.render();
      app.ticker.add(onTick);
      app.ticker.start();
      invoke("show_agent_overlay").catch(() => {});
      } catch (err) {
        console.error("CharacterOverlay failed:", err);
        if (!cancelled) {
          onCompleteRef.current?.();
        }
      }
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
        st.app.ticker.stop();
        st.tickerFn = null;
      }
      if (st.app?.canvas) {
        st.app.canvas.style.display = "none";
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
            width: `${bubble.width}px`,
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
