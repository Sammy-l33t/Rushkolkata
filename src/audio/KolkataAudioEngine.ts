import { ZoneId } from "@/types/game";

/**
 * 100% procedural Web Audio API synthesizer for Kolkata Auto Rush.
 * Zero external audio assets required.
 */
export class KolkataAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicVolumeRatio = 0.8;
  private effectsVolumeRatio = 0.8;

  // Continuous 2-stroke / LPG auto engine nodes
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private enginePuttLfo: OscillatorNode | null = null;
  private enginePuttGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Continuous brake screech & street ambience nodes
  private screechOsc: OscillatorNode | null = null;
  private screechGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;

  // Tabla-fusion beat scheduler
  private beatTimer: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;
  private zoneBlend = 0;
  private isPlaying = false;
  private isMuted = false;
  private lastHornAt = 0;
  private lastBellAt = 0;
  private lastTaxiHornAt = 0;
  private lastWhooshAt = 0;

  public init(): void {
    if (typeof window === "undefined") return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.78;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.95 * this.effectsVolumeRatio;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.44 * this.musicVolumeRatio;
      this.musicGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.setupEngineNodes(this.ctx);
      this.setupScreechAndAmbience(this.ctx);
      this.startBeatScheduler();
    }

    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  public setMusicVolume(percent: number): void {
    this.musicVolumeRatio = Math.max(0, Math.min(1, percent / 100));
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        0.44 * this.musicVolumeRatio,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setEffectsVolume(percent: number): void {
    this.effectsVolumeRatio = Math.max(0, Math.min(1, percent / 100));
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(
        0.95 * this.effectsVolumeRatio,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.78,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2.0;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupEngineNodes(ctx: AudioContext): void {
    if (!this.masterGain) return;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 260;
    this.engineFilter.Q.value = 3.2;

    this.enginePuttGain = ctx.createGain();
    this.enginePuttGain.gain.value = 0.74;

    this.enginePuttLfo = ctx.createOscillator();
    this.enginePuttLfo.type = "sawtooth";
    this.enginePuttLfo.frequency.value = 14;

    const lfoScale = ctx.createGain();
    lfoScale.gain.value = 0.26;
    this.enginePuttLfo.connect(lfoScale);
    lfoScale.connect(this.enginePuttGain.gain);

    this.engineOscMain = ctx.createOscillator();
    this.engineOscMain.type = "sawtooth";
    this.engineOscMain.frequency.value = 54;

    this.engineOscSub = ctx.createOscillator();
    this.engineOscSub.type = "triangle";
    this.engineOscSub.frequency.value = 108;

    const subMix = ctx.createGain();
    subMix.gain.value = 0.55;

    this.engineOscMain.connect(this.enginePuttGain);
    this.engineOscSub.connect(subMix);
    subMix.connect(this.enginePuttGain);

    this.enginePuttGain.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOscMain.start();
    this.engineOscSub.start();
    this.enginePuttLfo.start();
  }

  private setupScreechAndAmbience(ctx: AudioContext): void {
    if (!this.masterGain || !this.sfxGain || !this.noiseBuffer) return;

    // Tire brake screech resonator
    this.screechOsc = ctx.createOscillator();
    this.screechOsc.type = "triangle";
    this.screechOsc.frequency.value = 1480;

    const screechBp = ctx.createBiquadFilter();
    screechBp.type = "bandpass";
    screechBp.frequency.value = 1520;
    screechBp.Q.value = 8.5;

    this.screechGain = ctx.createGain();
    this.screechGain.gain.value = 0;

    this.screechOsc.connect(screechBp);
    screechBp.connect(this.screechGain);
    this.screechGain.connect(this.sfxGain);
    this.screechOsc.start();

    // Subtle city / bridge evening wind ambience loop
    this.ambienceSource = ctx.createBufferSource();
    this.ambienceSource.buffer = this.noiseBuffer;
    this.ambienceSource.loop = true;

    this.ambienceFilter = ctx.createBiquadFilter();
    this.ambienceFilter.type = "bandpass";
    this.ambienceFilter.frequency.value = 340;
    this.ambienceFilter.Q.value = 0.8;

    this.ambienceGain = ctx.createGain();
    this.ambienceGain.gain.value = 0;

    this.ambienceSource.connect(this.ambienceFilter);
    this.ambienceFilter.connect(this.ambienceGain);
    this.ambienceGain.connect(this.masterGain);
    this.ambienceSource.start();
  }

  public updateEngine(
    speedRatio: number,
    isBoosting: boolean,
    isBraking: boolean,
    playing: boolean,
    _zone: ZoneId,
    zoneBlend: number
  ): void {
    this.isPlaying = playing;
    this.zoneBlend = zoneBlend;

    if (
      !this.ctx ||
      !this.engineGain ||
      !this.engineOscMain ||
      !this.engineOscSub ||
      !this.enginePuttLfo ||
      !this.engineFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const clampedRatio = Math.max(0, Math.min(1.5, speedRatio));
    const targetVol = playing
      ? (isBraking ? 0.085 : 0.12 + clampedRatio * 0.08 + (isBoosting ? 0.045 : 0)) *
        this.effectsVolumeRatio
      : 0.012 * this.effectsVolumeRatio;

    const baseFreq = playing
      ? 46 + clampedRatio * 58 + (isBoosting ? 18 : 0) - (isBraking ? 12 : 0)
      : 42;
    const puttRate = playing
      ? 11 + clampedRatio * 22 + (isBoosting ? 8 : 0)
      : 9;
    const cutoff = playing
      ? 220 + clampedRatio * 520 + (isBoosting ? 240 : 0)
      : 160;

    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.05);
    this.engineOscMain.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOscSub.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.05);
    this.enginePuttLfo.frequency.setTargetAtTime(puttRate, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);

    // Tire brake screech when braking hard from speed
    if (this.screechGain && this.screechOsc) {
      const screechLevel =
        playing && isBraking && clampedRatio > 0.32
          ? 0.065 * clampedRatio * this.effectsVolumeRatio
          : 0;
      this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.04);
      this.screechOsc.frequency.setTargetAtTime(1420 + clampedRatio * 220, now, 0.05);
    }

    // Subtle city / bridge wind ambience
    if (this.ambienceGain && this.ambienceFilter) {
      this.ambienceGain.gain.setTargetAtTime(
        (playing ? 0.04 + zoneBlend * 0.035 : 0.015) * this.effectsVolumeRatio,
        now,
        0.15
      );
      this.ambienceFilter.frequency.setTargetAtTime(
        300 + zoneBlend * 260,
        now,
        0.2
      );
    }
  }

  /**
   * Doppler-shifted passing vehicle whoosh when passing close to buses/taxis
   */
  public playPassingWhoosh(isHeavyBus: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWhooshAt < 0.25) return;
    this.lastWhooshAt = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.6;
    const startHz = isHeavyBus ? 680 : 980;
    const endHz = isHeavyBus ? 180 : 280;
    bp.frequency.setValueAtTime(startHz, now);
    bp.frequency.exponentialRampToValueAtTime(endHz, now + 0.32);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isHeavyBus ? 0.28 : 0.2, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.36);
  }

  private startBeatScheduler(): void {
    if (!this.ctx || this.beatTimer) return;
    this.nextNoteTime = this.ctx.currentTime + 0.08;

    this.beatTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running") return;
      if (!this.isPlaying) {
        this.nextNoteTime = this.ctx.currentTime + 0.08;
        return;
      }

      const bpm = 118 + this.zoneBlend * 22;
      const sixteenthSec = 60 / bpm / 4;

      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        this.scheduleTablaStep(this.stepIndex, this.nextNoteTime);
        this.nextNoteTime += sixteenthSec;
        this.stepIndex = (this.stepIndex + 1) % 16;
      }
    }, 35);
  }

  private scheduleTablaStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;

    if (step === 0 || step === 8) {
      this.triggerBayan(time, 1.0);
    } else if (step === 6 || (this.zoneBlend > 0.45 && step === 14)) {
      this.triggerBayan(time, 0.72);
    }

    if (step === 2 || step === 4 || step === 10 || step === 12) {
      this.triggerDayan(time, step === 4 || step === 12 ? 0.9 : 0.65, step === 12);
    } else if (this.zoneBlend > 0.35 && (step === 7 || step === 15)) {
      this.triggerDayan(time, 0.55, true);
    }

    if (step % 2 === 1 || (this.zoneBlend > 0.5 && step % 2 === 0)) {
      const accent = step === 4 || step === 12 ? 0.22 : 0.09;
      this.triggerKartal(time, accent * (0.7 + this.zoneBlend * 0.55));
    }

    const motif: Record<number, number> = {
      0: 130.81,
      3: 155.56,
      6: 196.0,
      8: 130.81,
      10: 233.08,
      12: 196.0,
      14: 174.61,
    };

    const noteFreq = motif[step];
    if (noteFreq) {
      const bridgeOctave = this.zoneBlend > 0.55 && step >= 10 ? 2 : 1;
      this.triggerDotaraPluck(time, noteFreq * bridgeOctave, 0.16 + this.zoneBlend * 0.08);
    }
  }

  private triggerBayan(time: number, amp: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(64, time + 0.14);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.55 * amp, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private triggerDayan(time: number, amp: number, highAccent: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const startHz = highAccent ? 490 : 390;
    const endHz = highAccent ? 310 : 250;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.065);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.32 * amp, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.13);
  }

  private triggerKartal(time: number, amp: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + 0.05);
  }

  private triggerDotaraPluck(time: number, freq: number, amp: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(freq * 6, time);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.6, time + 0.14);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  public playHorn(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornAt < 0.18) return;
    this.lastHornAt = now;

    const fireBlast = (start: number, dur: number) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc1.type = "sawtooth";
      osc2.type = "square";
      osc1.frequency.setValueAtTime(425, start);
      osc2.frequency.setValueAtTime(532, start);
      osc1.frequency.linearRampToValueAtTime(442, start + 0.04);
      osc2.frequency.linearRampToValueAtTime(550, start + 0.04);
      bp.type = "bandpass";
      bp.frequency.value = 1220;
      bp.Q.value = 1.8;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.42, start + 0.015);
      gain.gain.setValueAtTime(0.42, start + dur - 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc1.connect(bp);
      osc2.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxGain);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + dur + 0.01);
      osc2.stop(start + dur + 0.01);
    };

    fireBlast(now, 0.11);
    fireBlast(now + 0.14, 0.16);
  }

  public playPolicePenalty(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const whistleOsc = this.ctx.createOscillator();
    const trillLfo = this.ctx.createOscillator();
    const trillDepth = this.ctx.createGain();
    const whistleGain = this.ctx.createGain();
    whistleOsc.type = "sine";
    whistleOsc.frequency.setValueAtTime(2950, now);
    trillLfo.type = "sine";
    trillLfo.frequency.value = 24;
    trillDepth.gain.value = 290;
    trillLfo.connect(trillDepth);
    trillDepth.connect(whistleOsc.frequency);
    whistleGain.gain.setValueAtTime(0.001, now);
    whistleGain.gain.linearRampToValueAtTime(0.36, now + 0.02);
    whistleGain.gain.setValueAtTime(0.34, now + 0.34);
    whistleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    whistleOsc.connect(whistleGain);
    whistleGain.connect(this.sfxGain);
    whistleOsc.start(now);
    trillLfo.start(now);
    whistleOsc.stop(now + 0.46);
    trillLfo.stop(now + 0.46);

    const sirenOsc = this.ctx.createOscillator();
    const sirenGain = this.ctx.createGain();
    sirenOsc.type = "sawtooth";
    const sirenFilter = this.ctx.createBiquadFilter();
    sirenFilter.type = "lowpass";
    sirenFilter.frequency.value = 1800;
    sirenOsc.frequency.setValueAtTime(660, now + 0.15);
    sirenOsc.frequency.linearRampToValueAtTime(1060, now + 0.4);
    sirenOsc.frequency.linearRampToValueAtTime(660, now + 0.65);
    sirenOsc.frequency.linearRampToValueAtTime(1060, now + 0.9);
    sirenGain.gain.setValueAtTime(0.001, now + 0.15);
    sirenGain.gain.linearRampToValueAtTime(0.22, now + 0.2);
    sirenGain.gain.setValueAtTime(0.22, now + 0.78);
    sirenGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sirenOsc.connect(sirenFilter);
    sirenFilter.connect(sirenGain);
    sirenGain.connect(this.sfxGain);
    sirenOsc.start(now + 0.15);
    sirenOsc.stop(now + 0.97);
  }

  public playDaduCollision(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const bonkOsc = this.ctx.createOscillator();
    const bonkGain = this.ctx.createGain();
    bonkOsc.type = "triangle";
    bonkOsc.frequency.setValueAtTime(340, now);
    bonkOsc.frequency.exponentialRampToValueAtTime(115, now + 0.08);
    bonkGain.gain.setValueAtTime(0.65, now);
    bonkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    bonkOsc.connect(bonkGain);
    bonkGain.connect(this.sfxGain);
    bonkOsc.start(now);
    bonkOsc.stop(now + 0.14);

    const tromb = this.ctx.createOscillator();
    const trombFilter = this.ctx.createBiquadFilter();
    const trombGain = this.ctx.createGain();
    tromb.type = "sawtooth";
    tromb.frequency.setValueAtTime(295, now + 0.08);
    tromb.frequency.linearRampToValueAtTime(245, now + 0.26);
    tromb.frequency.linearRampToValueAtTime(215, now + 0.42);
    tromb.frequency.exponentialRampToValueAtTime(84, now + 0.88);
    trombFilter.type = "lowpass";
    trombFilter.frequency.setValueAtTime(1100, now + 0.08);
    trombFilter.frequency.exponentialRampToValueAtTime(320, now + 0.88);
    trombGain.gain.setValueAtTime(0.001, now + 0.08);
    trombGain.gain.linearRampToValueAtTime(0.35, now + 0.12);
    trombGain.gain.setValueAtTime(0.32, now + 0.6);
    trombGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    tromb.connect(trombFilter);
    trombFilter.connect(trombGain);
    trombGain.connect(this.sfxGain);
    tromb.start(now + 0.08);
    tromb.stop(now + 0.94);

    const voiceOsc = this.ctx.createOscillator();
    const f1 = this.ctx.createBiquadFilter();
    const f2 = this.ctx.createBiquadFilter();
    const voiceGain = this.ctx.createGain();
    voiceOsc.type = "sawtooth";
    voiceOsc.frequency.setValueAtTime(215, now + 0.03);
    voiceOsc.frequency.exponentialRampToValueAtTime(145, now + 0.36);
    f1.type = "bandpass";
    f1.frequency.setValueAtTime(750, now + 0.03);
    f1.Q.value = 5.5;
    f2.type = "bandpass";
    f2.frequency.setValueAtTime(1380, now + 0.03);
    f2.Q.value = 6.5;
    voiceGain.gain.setValueAtTime(0.001, now + 0.03);
    voiceGain.gain.linearRampToValueAtTime(0.45, now + 0.06);
    voiceGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    voiceOsc.connect(f1);
    voiceOsc.connect(f2);
    f1.connect(voiceGain);
    f2.connect(voiceGain);
    voiceGain.connect(this.sfxGain);
    voiceOsc.start(now + 0.03);
    voiceOsc.stop(now + 0.4);
  }

  public playTanaBell(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBellAt < 0.7) return;
    this.lastBellAt = now;

    const ring = (t: number) => {
      [2180, 3440, 4920].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14 / (idx + 1), t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    };

    ring(now);
    ring(now + 0.13);
  }

  public playTaxiHorn(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTaxiHornAt < 0.8) return;
    this.lastTaxiHornAt = now;

    const honk = (t: number, dur: number) => {
      [328, 412].forEach((freq) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        lp.type = "lowpass";
        lp.frequency.value = 1400;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + dur + 0.01);
      });
    };

    honk(now, 0.09);
    honk(now + 0.13, 0.12);
  }

  public playBonusChime(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [660, 880, 1100].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playCoinBurst(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playNitroBoost(): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.28);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.35);

    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(4800, now + 0.25);
    const hGain = this.ctx.createGain();
    hGain.gain.setValueAtTime(0.22, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    hiss.connect(bp);
    bp.connect(hGain);
    hGain.connect(this.sfxGain);
    hiss.start(now);
    hiss.stop(now + 0.34);
  }

  public playCountdownBeep(isGo: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGo ? "triangle" : "sine";
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.14);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.34 : 0.18));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playFireShot(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBumpSparks(): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1850, now);
    bp.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);
  }

  public playRivalWreck(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    this.playCrash();
    const now = this.ctx.currentTime;
    [520, 780].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + 0.08 + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playCrash(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.32);

    if (this.noiseBuffer) {
      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(320, now + 0.28);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.48, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      crunch.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxGain);
      crunch.start(now);
      crunch.stop(now + 0.32);
    }
  }

  public dispose(): void {
    if (this.beatTimer) {
      clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new KolkataAudioEngine();
