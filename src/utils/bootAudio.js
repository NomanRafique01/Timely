/**
 * Procedural Secret Service / tactical dress-boot footstep synthesizer.
 * Models an authoritative hard-floor stride with:
 *   1. Crisp stacked-heel strike (controlled low weight + hard-floor clack)
 *   2. Distinct boot-tip tap (~68ms after heel strike)
 *   3. Subtle hard-floor early reflection for natural corridor presence
 *   4. Left/right foot asymmetry, micro-humanization, and stereo panning
 */

class BootAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
  }

  _ensureContext() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 10;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.0015;
      this.compressor.release.value = 0.1;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.78;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer(this.ctx);
    }
    return this.ctx;
  }

  _createNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.24;
    }
    return buffer;
  }

  unlock() {
    const ctx = this._ensureContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  }

  close() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === "running") {
      this.ctx.suspend().catch(() => {});
    }
  }

  /**
   * Triggers a crisp floor impact (used for both heel strike and boot-tip tap).
   */
  _triggerImpact(dest, startTime, {
    thudStartHz,
    thudEndHz,
    thudGain,
    thudDur,
    clackHz,
    clackQ,
    clackGain,
    clackDur,
    tapHz,
    tapEndHz,
    tapGain,
    tapDur,
  }) {
    const ctx = this.ctx;

    // Controlled floor weight (low thud)
    if (thudGain > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(thudStartHz, startTime);
      osc.frequency.exponentialRampToValueAtTime(thudEndHz, startTime + thudDur * 0.75);

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(thudGain, startTime + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + thudDur);

      osc.connect(g);
      g.connect(dest);
      osc.start(startTime);
      osc.stop(startTime + thudDur + 0.005);
    }

    // Hard-floor resonant body tap (gives leather/stacked-heel authority)
    if (tapGain > 0) {
      const tapOsc = ctx.createOscillator();
      const tapG = ctx.createGain();
      tapOsc.type = "sine";
      tapOsc.frequency.setValueAtTime(tapHz, startTime);
      tapOsc.frequency.exponentialRampToValueAtTime(tapEndHz, startTime + tapDur);

      tapG.gain.setValueAtTime(0.0001, startTime);
      tapG.gain.linearRampToValueAtTime(tapGain, startTime + 0.0015);
      tapG.gain.exponentialRampToValueAtTime(0.0001, startTime + tapDur);

      tapOsc.connect(tapG);
      tapG.connect(dest);
      tapOsc.start(startTime);
      tapOsc.stop(startTime + tapDur + 0.005);
    }

    // Crisp leather/rubber sole contact transient
    if (clackGain > 0) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(clackHz, startTime);
      filter.Q.setValueAtTime(clackQ, startTime);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(clackGain, startTime + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + clackDur);

      noise.connect(filter);
      filter.connect(g);
      g.connect(dest);
      noise.start(startTime, Math.random() * 0.2, clackDur + 0.01);
    }
  }

  /**
   * Play a single Secret Service boot footstep (heel clack + distinct boot-tip tap).
   * @param {Object} [opts]
   * @param {"left"|"right"} [opts.foot="left"]
   * @param {number} [opts.intensity=1] - Volume/weight scalar (0..1.2)
   * @param {number} [opts.pan=0] - Stereo pan (-1 left .. 1 right)
   */
  playStep({ foot = "left", intensity = 1, pan = 0 } = {}) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const isRight = foot === "right";
    const jitter = 0.96 + Math.random() * 0.08;
    const footPitch = (isRight ? 1.055 : 0.955) * jitter;
    const level = Math.max(0.05, Math.min(1.2, intensity)) * (0.94 + Math.random() * 0.12);

    // Per-step stereo panner + subtle hard-floor early reflection bus
    let stepBus = this.compressor;
    if (typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.7, Math.min(0.7, pan)), now);
      panner.connect(this.compressor);
      stepBus = panner;
    }

    // Subtle corridor early reflection (gives hard-floor space without mud)
    const dryBus = ctx.createGain();
    dryBus.gain.value = 1;
    dryBus.connect(stepBus);

    const reflDelay = ctx.createDelay(0.1);
    reflDelay.delayTime.setValueAtTime(0.026 + Math.random() * 0.006, now);
    const reflFilter = ctx.createBiquadFilter();
    reflFilter.type = "lowpass";
    reflFilter.frequency.setValueAtTime(1650, now);
    const reflGain = ctx.createGain();
    reflGain.gain.setValueAtTime(0.16, now);

    dryBus.connect(reflDelay);
    reflDelay.connect(reflFilter);
    reflFilter.connect(reflGain);
    reflGain.connect(stepBus);

    // 1. Authoritative Heel Strike ("clack-thud")
    this._triggerImpact(dryBus, now, {
      thudStartHz: 96 * footPitch,
      thudEndHz: 44 * footPitch,
      thudGain: 0.42 * level,
      thudDur: 0.068,
      tapHz: 255 * footPitch,
      tapEndHz: 115 * footPitch,
      tapGain: 0.24 * level,
      tapDur: 0.026,
      clackHz: 1350 * footPitch,
      clackQ: 2.1,
      clackGain: 0.34 * level,
      clackDur: 0.032,
    });

    // 2. Distinct Boot-Tip Tap (~68ms after heel strike)
    const tipTime = now + 0.066 + Math.random() * 0.01;
    this._triggerImpact(dryBus, tipTime, {
      thudStartHz: 135 * footPitch,
      thudEndHz: 70 * footPitch,
      thudGain: 0.14 * level,
      thudDur: 0.036,
      tapHz: 390 * footPitch,
      tapEndHz: 175 * footPitch,
      tapGain: 0.22 * level,
      tapDur: 0.02,
      clackHz: 1950 * footPitch,
      clackQ: 2.5,
      clackGain: 0.28 * level,
      clackDur: 0.024,
    });

    // 3. Very subtle suit/tactical fabric motion
    const rustle = ctx.createBufferSource();
    rustle.buffer = this.noiseBuffer;
    const rustleFilter = ctx.createBiquadFilter();
    rustleFilter.type = "highpass";
    rustleFilter.frequency.setValueAtTime(3200, now);

    const rustleGain = ctx.createGain();
    rustleGain.gain.setValueAtTime(0.0001, now);
    rustleGain.gain.linearRampToValueAtTime(0.024 * level, now + 0.022);
    rustleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    rustle.connect(rustleFilter);
    rustleFilter.connect(rustleGain);
    rustleGain.connect(stepBus);
    rustle.start(now, Math.random() * 0.25, 0.09);
  }
}

export const bootAudio = new BootAudioEngine();
