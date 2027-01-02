import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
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
const MIN_FRAME_INTERVAL_MS = 40; // ~25 FPS cap for low CPU usage during motion

let preloadPromise = null;

function preloadFrames() {
  if (preloadPromise) return preloadPromise;
  preloadPromise = Promise.all(
    ALL_URLS.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            if (typeof img.decode === "function") {
              img.decode().catch(() => {}).finally(resolve);
            } else {
              resolve();
            }
          };
          img.onerror = resolve;
          img.src = url;
        })
    )
  );
  return preloadPromise;
}

function computeResponsiveLayout(stageW, stageH, userScale) {
  const safeW = Math.max(320, stageW || 1280);
  const safeH = Math.max(320, stageH || 520);
  const refH =
    typeof window !== "undefined" && window.screen?.availHeight
      ? Math.max(safeH, window.screen.availHeight)
      : safeH;

  // Scales naturally with monitor height (290px at ~850px height) and caps cleanly
  const heightDrivenBase = Math.max(170, Math.min(440, refH * 0.34));
  // Keep character + right-side bubble comfortable on narrow windows
  const widthDrivenMaxH = safeW < 640 ? safeW * 0.72 : safeW * 0.55;
  const maxAllowedH = Math.max(150, Math.min(safeH - 48, widthDrivenMaxH));

  const finalHeight = Math.min(heightDrivenBase * userScale, maxAllowedH);
  const effectiveScale = finalHeight / BASE_HEIGHT_PX;
  const floorOffset = Math.round(Math.max(12, Math.min(28, refH * 0.024)));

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
  const stageRef = useRef(null);
  const spriteRef = useRef(null);
  const shadowRef = useRef(null);
  const scaleRef = useRef(characterScale);
  const messageRef = useRef(message);
  const onCompleteRef = useRef(onComplete);
  const [bubble, setBubble] = useState({
    visible: false,
    closing: false,
    left: 0,
    bottom: 0,
    width: 260,
    words: [],
    visibleCount: 0,
    isSpeaking: false,
  });

  scaleRef.current = characterScale;
  messageRef.current = message;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!isPlaying || runId === 0) return;

    let cancelled = false;
    let rafId = null;
    let holdTimer = null;
    let speakTimer = null;
    let closeBubbleTimer = null;

    const imgEl = spriteRef.current;
    const shadowEl = shadowRef.current;
    if (!imgEl || !shadowEl) return undefined;

    let lastUrl = "";
    let lastHeight = -1;
    let lastBottom = -1;
    let lastSpriteX = NaN;
    let lastShadowTransform = "";

    function applySprite(url, x, activeHeight, floorOffset) {
      if (lastUrl !== url) {
        lastUrl = url;
        imgEl.src = url;
      }
      if (lastHeight !== activeHeight) {
        lastHeight = activeHeight;
        imgEl.style.height = `${activeHeight}px`;
      }
      if (lastBottom !== floorOffset) {
        lastBottom = floorOffset;
        imgEl.style.bottom = `${floorOffset}px`;
        shadowEl.style.bottom = `${floorOffset}px`;
      }
      const roundedX = Math.round(x * 10) / 10;
      if (roundedX !== lastSpriteX) {
        lastSpriteX = roundedX;
        imgEl.style.transform = `translate3d(${roundedX}px, 0, 0) translateX(-50%)`;
      }
    }

    function applyShadow(x, strideWidth, activeScale) {
      const roundedX = Math.round(x * 10) / 10;
      const sx = Math.round(activeScale * strideWidth * 1000) / 1000;
      const sy = Math.round(activeScale * 1000) / 1000;
      const next = `translate3d(${roundedX}px, 3px, 0) scale(${sx}, ${sy})`;
      if (next !== lastShadowTransform) {
        lastShadowTransform = next;
        shadowEl.style.transform = next;
      }
    }

    async function startSequence() {
      try {
        await preloadFrames();
        if (cancelled) return;

        bootAudio.unlock();
        commsAudio.unlock();
        commsAudio.stopSpeaking();

        const stageEl = stageRef.current;
        const stageW = stageEl?.clientWidth || window.innerWidth || 1280;
        const stageH = stageEl?.clientHeight || window.innerHeight || 520;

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

        const tWalkLeftEnd = walkLeftDuration;
        const tDecelEnd = tWalkLeftEnd + DECEL_DURATION;
        const tTurnCamEnd = tDecelEnd + turnToCamDur;
        const tTouchEnd = tTurnCamEnd + touchHeadsetDur;

        let elapsed = 0;
        let lastTickMs = performance.now();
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
        let lastScreenW = stageW;
        let lastScreenH = stageH;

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
          Math.max(-0.65, Math.min(0.65, (x / Math.max(1, lastScreenW)) * 2 - 1));

        applySprite(SEQ.walkLeftLoop[0], startX, layout.finalHeight, layout.floorOffset);
        applyShadow(startX, 1.05, scale);
        imgEl.style.visibility = "visible";
        shadowEl.style.visibility = "visible";

        invoke("show_agent_overlay").catch(() => {});

        function finishOverlay() {
          imgEl.style.visibility = "hidden";
          shadowEl.style.visibility = "hidden";
          onCompleteRef.current?.();
        }

        function stepSimulation(nowMs) {
          if (cancelled) return "done";

          const dt = Math.min((nowMs - lastTickMs) / 1000, 0.05);
          lastTickMs = nowMs;
          elapsed += dt;

          const curW = stageEl?.clientWidth || window.innerWidth || lastScreenW;
          const curH = stageEl?.clientHeight || window.innerHeight || lastScreenH;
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
          const floorOffset = layout.floorOffset;

          if (elapsed < tWalkLeftEnd) {
            const p = elapsed / walkLeftDuration;
            const x = startX - (startX - decelStartX) * p;
            const traveled = startX - x;
            const frameFloat = traveled / stepPx;
            const idx = Math.floor(frameFloat) % SEQ.walkLeftLoop.length;
            applySprite(SEQ.walkLeftLoop[idx], x, activeHeight, floorOffset);
            applyShadow(
              x,
              0.92 + 0.14 * Math.abs(Math.cos((idx / 4) * Math.PI)),
              activeScale
            );

            const stepIdx = Math.floor(frameFloat / 4);
            if (stepIdx !== lastWalkLeftStep) {
              lastWalkLeftStep = stepIdx;
              bootAudio.playStep({
                foot: stepIdx % 2 === 0 ? "left" : "right",
                intensity: 1,
                pan: calcPan(x),
              });
            }
            return "raf";
          }

          if (elapsed < tDecelEnd) {
            const localT = elapsed - tWalkLeftEnd;
            const p = Math.min(1, localT / DECEL_DURATION);
            const easeOut = 1 - Math.pow(1 - p, 3);
            const x = decelStartX - (decelStartX - activeCenterX) * easeOut;
            const idx = Math.min(
              SEQ.decelLeft.length - 1,
              Math.floor(p * SEQ.decelLeft.length)
            );
            applySprite(SEQ.decelLeft[idx], x, activeHeight, floorOffset);
            applyShadow(x, 1.05 - 0.18 * easeOut, activeScale);

            if (!decelPlantFired) {
              decelPlantFired = true;
              bootAudio.playStep({
                foot: "left",
                intensity: 0.82,
                pan: calcPan(x),
              });
            }
            if (!decelSettleFired && idx >= 3) {
              decelSettleFired = true;
              bootAudio.playStep({
                foot: "right",
                intensity: 0.38,
                pan: calcPan(x),
              });
            }
            return "raf";
          }

          if (elapsed < tTurnCamEnd) {
            const p = (elapsed - tDecelEnd) / turnToCamDur;
            const idx = Math.min(
              SEQ.turnToCamera.length - 1,
              Math.floor(p * SEQ.turnToCamera.length)
            );
            applySprite(SEQ.turnToCamera[idx], activeCenterX, activeHeight, floorOffset);
            applyShadow(activeCenterX, 0.86, activeScale);
            return "raf";
          }

          if (elapsed < tTouchEnd) {
            const p = (elapsed - tTurnCamEnd) / touchHeadsetDur;
            const idx = Math.min(
              SEQ.touchHeadset.length - 1,
              Math.floor(p * SEQ.touchHeadset.length)
            );
            applySprite(SEQ.touchHeadset[idx], activeCenterX, activeHeight, floorOffset);
            applyShadow(activeCenterX, 0.86, activeScale);
            return "raf";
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
                    hasBoundaryEvents = false;
                  }
                }, 95);
              }
            }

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

            const pose =
              speechDone && speechDoneAt + postSpeechHold - elapsed < 0.25
                ? "/agent-frames/s2_10.png"
                : Math.floor(localT / 0.45) % 2 === 0
                  ? "/agent-frames/s2_11.png"
                  : "/agent-frames/s2_12.png";
            applySprite(pose, activeCenterX, activeHeight, floorOffset);
            applyShadow(activeCenterX, 0.86, activeScale);
            // Stationary phase: use low-frequency timer instead of 30/60Hz rAF
            return "hold";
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
            closeBubbleTimer = window.setTimeout(() => {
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
            applySprite(SEQ.turnRight[idx], activeCenterX, activeHeight, floorOffset);
            applyShadow(activeCenterX, 0.86, activeScale);
            return "raf";
          }

          if (elapsed < tStanceEnd) {
            applySprite(
              SEQ.turnRight[SEQ.turnRight.length - 1],
              activeCenterX,
              activeHeight,
              floorOffset
            );
            applyShadow(activeCenterX, 0.86, activeScale);
            return "raf";
          }

          if (elapsed < tAccelEnd) {
            const localT = elapsed - tStanceEnd;
            const p = Math.min(1, localT / ACCEL_DURATION);
            const easeIn = p * p * (0.4 + 0.6 * p);
            const x = activeCenterX + (accelEndX - activeCenterX) * easeIn;
            const idx = Math.min(
              SEQ.accelRight.length - 1,
              Math.floor(p * SEQ.accelRight.length)
            );
            applySprite(SEQ.accelRight[idx], x, activeHeight, floorOffset);
            applyShadow(x, 0.86 + 0.18 * easeIn, activeScale);

            if (!accelStepFired && idx >= 3) {
              accelStepFired = true;
              bootAudio.playStep({
                foot: "right",
                intensity: 0.88,
                pan: calcPan(x),
              });
            }
            return "raf";
          }

          if (elapsed < tTotalEnd) {
            const p = (elapsed - tAccelEnd) / walkRightDuration;
            const x = accelEndX + (exitX - accelEndX) * p;
            const traveled = x - accelEndX;
            const frameFloat = traveled / stepPx;
            const idx = Math.floor(frameFloat) % SEQ.walkRightLoop.length;
            applySprite(SEQ.walkRightLoop[idx], x, activeHeight, floorOffset);
            applyShadow(
              x,
              0.92 + 0.14 * Math.abs(Math.cos((idx / 4) * Math.PI)),
              activeScale
            );

            const stepIdx = Math.floor(frameFloat / 4);
            if (stepIdx !== lastWalkRightStep) {
              lastWalkRightStep = stepIdx;
              bootAudio.playStep({
                foot: stepIdx % 2 === 0 ? "left" : "right",
                intensity: 1,
                pan: calcPan(x),
              });
            }
            return "raf";
          }

          finishOverlay();
          return "done";
        }

        let lastRafDrawMs = 0;

        function scheduleNext(mode) {
          if (cancelled || mode === "done") return;
          if (mode === "hold") {
            holdTimer = window.setTimeout(() => {
              holdTimer = null;
              if (cancelled) return;
              const nextMode = stepSimulation(performance.now());
              scheduleNext(nextMode);
            }, 120);
            return;
          }
          rafId = window.requestAnimationFrame(onRaf);
        }

        function onRaf(nowMs) {
          rafId = null;
          if (cancelled) return;
          if (nowMs - lastRafDrawMs < MIN_FRAME_INTERVAL_MS) {
            rafId = window.requestAnimationFrame(onRaf);
            return;
          }
          lastRafDrawMs = nowMs;
          const nextMode = stepSimulation(nowMs);
          scheduleNext(nextMode);
        }

        rafId = window.requestAnimationFrame(onRaf);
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
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (holdTimer !== null) window.clearTimeout(holdTimer);
      if (speakTimer !== null) window.clearTimeout(speakTimer);
      if (closeBubbleTimer !== null) window.clearTimeout(closeBubbleTimer);
      commsAudio.suspend();
      bootAudio.suspend();
      imgEl.style.visibility = "hidden";
      shadowEl.style.visibility = "hidden";
      setBubble((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    };
  }, [isPlaying, runId]);

  return (
    <div ref={stageRef} className="character-overlay" aria-hidden="true">
      <div
        ref={shadowRef}
        style={{
          position: "absolute",
          left: 0,
          bottom: 20,
          width: 112,
          height: 20,
          marginLeft: -56,
          borderRadius: "50%",
          background: "rgba(0, 0, 0, 0.22)",
          pointerEvents: "none",
          visibility: "hidden",
          willChange: "transform",
        }}
      />
      <img
        ref={spriteRef}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          left: 0,
          bottom: 20,
          width: "auto",
          height: BASE_HEIGHT_PX,
          transformOrigin: "center bottom",
          pointerEvents: "none",
          userSelect: "none",
          visibility: "hidden",
          willChange: "transform",
        }}
      />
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
