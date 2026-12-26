/**
 * Procedural Secret Service / tactical comms & real-time agent voice engine.
 * Combines:
 *   1. Encrypted earpiece squelch-open click + subtle digital handshake pip
 *   2. Real-time Web Speech API (speechSynthesis) tuned for a deep, composed
 *      Secret Service agent vocal with word-boundary sync callbacks
 *   3. Subtle, professional VHF radio carrier bed & micro-static texture while speaking
 *   4. Tactile roger / squelch-close chirp (when finishing transmission)
 */

const PREFERRED_MALE_VOICES = [
  "microsoft andrew",
  "microsoft guy",
  "microsoft christopher",
  "microsoft ryan",
  "microsoft eric",
  "microsoft steffan",
  "microsoft david",
  "microsoft mark",
  "microsoft george",
  "google uk english male",
  "daniel",
  "alex",
  "aaron",
  "fred",
];

class CommsAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.carrierNode = null;
    this.carrierGain = null;
    this.crackleTimer = null;
    this.speakDelayTimer = null;
    this.activeUtterance = null;
    this.cachedVoice = null;
    this._voicesBound = false;
  }

  _ensureContext() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.74;
      this.masterGain.connect(this.ctx.destination);

      const length = Math.floor(this.ctx.sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      // Warm pink-weighted noise for realistic radio floor without harshness
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        data[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this._ensureContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }

  close() {
    this.stopSpeaking();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }

  suspend() {
    this.stopSpeaking();
    if (this.ctx && this.ctx.state === "running") {
      this.ctx.suspend().catch(() => {});
    }
  }

  _pickAgentVoice() {
    if (this.cachedVoice) return this.cachedVoice;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return null;
    }
    if (!this._voicesBound) {
      this._voicesBound = true;
      window.speechSynthesis.addEventListener?.("voiceschanged", () => {
        this.cachedVoice = null;
      });
    }
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const enVoices = voices.filter((v) => /^en\b/i.test(v.lang));
    const pool = enVoices.length > 0 ? enVoices : voices;

    let best = null;
    let bestScore = -1;

    for (const v of pool) {
      const name = v.name.toLowerCase();
      let score = 0;

      for (let i = 0; i < PREFERRED_MALE_VOICES.length; i++) {
        if (name.includes(PREFERRED_MALE_VOICES[i])) {
          score += 100 - i * 4;
          break;
        }
      }
      if (name.includes("natural") || name.includes("neural") || name.includes("online")) {
        score += 25;
      }
      if (name.includes("male") || name.includes("man")) {
        score += 20;
      }
      if (name.includes("female") || name.includes("zira") || name.includes("hazel") || name.includes("samantha")) {
        score -= 40;
      }
      if (v.localService) {
        score += 5;
      }

      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }

    this.cachedVoice = best || pool[0];
    return this.cachedVoice;
  }

  _triggerMicroCrackle() {
    const ctx = this._ensureContext();
    if (!ctx || !this.noiseBuffer || !this.carrierNode) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200 + Math.random() * 1100, now);
    bp.Q.setValueAtTime(2.6, now);

    const g = ctx.createGain();
    const dur = 0.012 + Math.random() * 0.014;
    const amp = 0.014 + Math.random() * 0.014;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.35, dur + 0.008);
  }

  _startRadioBed() {
    this._stopRadioBed();
    const ctx = this._ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    // Warm narrow-band radio channel presence (900Hz - 2500Hz)
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(900, now);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2500, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.016, now + 0.06);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    this.carrierNode = src;
    this.carrierGain = gain;

    const scheduleNextCrackle = () => {
      if (!this.carrierNode) return;
      this.crackleTimer = window.setTimeout(() => {
        this._triggerMicroCrackle();
        scheduleNextCrackle();
      }, 170 + Math.random() * 260);
    };
    scheduleNextCrackle();
  }

  _stopRadioBed() {
    if (this.crackleTimer) {
      window.clearTimeout(this.crackleTimer);
      this.crackleTimer = null;
    }
    if (this.carrierNode && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.carrierGain?.gain.setTargetAtTime(0.0001, now, 0.02);
        this.carrierNode.stop(now + 0.08);
      } catch {
        // Ignore already stopped
      }
    }
    this.carrierNode = null;
    this.carrierGain = null;
  }

  /**
   * Tactical headset mic key-on click + brief encrypted radio squelch-open + telemetry pip.
   */
  playCommsOpen() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const now = ctx.currentTime;

    // 1. Physical earpiece button click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = "triangle";
    clickOsc.frequency.setValueAtTime(1750, now);
    clickOsc.frequency.exponentialRampToValueAtTime(720, now + 0.012);
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(0.14, now + 0.0015);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.02);

    // 2. Crisp dual-tone encrypted chirp
    const chirpTime = now + 0.024;
    const chirpOsc = ctx.createOscillator();
    const chirpGain = ctx.createGain();
    chirpOsc.type = "sine";
    chirpOsc.frequency.setValueAtTime(1080, chirpTime);
    chirpOsc.frequency.setValueAtTime(1440, chirpTime + 0.022);
    chirpGain.gain.setValueAtTime(0.0001, chirpTime);
    chirpGain.gain.linearRampToValueAtTime(0.085, chirpTime + 0.003);
    chirpGain.gain.exponentialRampToValueAtTime(0.0001, chirpTime + 0.052);
    chirpOsc.connect(chirpGain);
    chirpGain.connect(this.masterGain);
    chirpOsc.start(chirpTime);
    chirpOsc.stop(chirpTime + 0.056);

    // 3. Brief VHF radio carrier squelch burst
    const squelch = ctx.createBufferSource();
    squelch.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2150, chirpTime);
    filter.Q.setValueAtTime(1.8, chirpTime);
    const sqGain = ctx.createGain();
    sqGain.gain.setValueAtTime(0.0001, chirpTime);
    sqGain.gain.linearRampToValueAtTime(0.055, chirpTime + 0.004);
    sqGain.gain.exponentialRampToValueAtTime(0.0001, chirpTime + 0.045);
    squelch.connect(filter);
    filter.connect(sqGain);
    sqGain.connect(this.masterGain);
    squelch.start(chirpTime, 0, 0.055);

    // 4. Subtle encrypted digital handshake micro-pip
    const pipTime = now + 0.082;
    const pipOsc = ctx.createOscillator();
    const pipGain = ctx.createGain();
    pipOsc.type = "sine";
    pipOsc.frequency.setValueAtTime(1920, pipTime);
    pipGain.gain.setValueAtTime(0.0001, pipTime);
    pipGain.gain.linearRampToValueAtTime(0.028, pipTime + 0.002);
    pipGain.gain.exponentialRampToValueAtTime(0.0001, pipTime + 0.018);
    pipOsc.connect(pipGain);
    pipGain.connect(this.masterGain);
    pipOsc.start(pipTime);
    pipOsc.stop(pipTime + 0.022);
  }

  /**
   * Speaks the text in real time using a deep, composed agent vocal,
   * with subtle radio carrier & micro-static texture underneath.
   */
  speakAgentMessage(text, { onWordCount, onEnd } = {}) {
    this.stopSpeaking();

    const clean = (text || "").trim();
    if (!clean) {
      onEnd?.();
      return false;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return false;
    }

    const wordRanges = [];
    const regex = /\S+/g;
    let match;
    while ((match = regex.exec(clean)) !== null) {
      wordRanges.push({
        count: wordRanges.length + 1,
        start: match.index,
        end: match.index + match[0].length,
      });
    }

    // Pronounce leading zero in minutes (e.g. 11:09 -> "11 zero 9" instead of "11 oh 9")
    const spokenText = clean.replace(/\b(\d{1,2}):0([1-9])\b/g, "$1 zero $2");
    const utterance = new SpeechSynthesisUtterance(spokenText);
    const voice = this._pickAgentVoice();
    if (voice) utterance.voice = voice;

    // Measured, authoritative Secret Service vocal tuning
    utterance.pitch = 0.85;
    utterance.rate = 0.96;
    utterance.volume = 0.96;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      this.activeUtterance = null;
      this._stopRadioBed();
      onEnd?.();
    };

    // Start subtle radio channel bed right as speech begins
    this._startRadioBed();

    utterance.onstart = () => {
      if (wordRanges.length > 0) {
        onWordCount?.(1);
      }
    };

    utterance.onboundary = (event) => {
      if (finished) return;
      if (typeof event.charIndex === "number") {
        let count = 1;
        for (let i = 0; i < wordRanges.length; i++) {
          if (event.charIndex >= wordRanges[i].start) {
            count = wordRanges[i].count;
          } else {
            break;
          }
        }
        onWordCount?.(count);
      }
    };

    utterance.onend = finish;
    utterance.onerror = finish;

    this.activeUtterance = utterance;
    const synth = window.speechSynthesis;
    const wasActive = synth.speaking || synth.pending;
    if (wasActive) {
      synth.cancel();
    }

    const runSpeak = () => {
      if (finished || this.activeUtterance !== utterance) return;
      if (synth.paused) synth.resume();
      synth.speak(utterance);
    };

    if (wasActive) {
      this.speakDelayTimer = window.setTimeout(runSpeak, 40);
    } else {
      runSpeak();
    }
    return true;
  }

  stopSpeaking() {
    if (this.speakDelayTimer) {
      window.clearTimeout(this.speakDelayTimer);
      this.speakDelayTimer = null;
    }
    this._stopRadioBed();
    this.activeUtterance = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Tactical roger / mic key-off chirp + brief squelch tail.
   */
  playCommsClose() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const now = ctx.currentTime;

    const chirpOsc = ctx.createOscillator();
    const chirpGain = ctx.createGain();
    chirpOsc.type = "sine";
    chirpOsc.frequency.setValueAtTime(1400, now);
    chirpOsc.frequency.setValueAtTime(980, now + 0.022);
    chirpGain.gain.setValueAtTime(0.0001, now);
    chirpGain.gain.linearRampToValueAtTime(0.08, now + 0.003);
    chirpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    chirpOsc.connect(chirpGain);
    chirpGain.connect(this.masterGain);
    chirpOsc.start(now);
    chirpOsc.stop(now + 0.06);

    const squelch = ctx.createBufferSource();
    squelch.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1950, now);
    filter.Q.setValueAtTime(1.7, now);
    const sqGain = ctx.createGain();
    sqGain.gain.setValueAtTime(0.0001, now);
    sqGain.gain.linearRampToValueAtTime(0.048, now + 0.004);
    sqGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    squelch.connect(filter);
    filter.connect(sqGain);
    sqGain.connect(this.masterGain);
    squelch.start(now, 0.05, 0.06);
  }
}

export const commsAudio = new CommsAudioEngine();
