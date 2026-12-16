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

  // Continuous 2-stroke auto engine nodes
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private enginePuttLfo: OscillatorNode | null = null;
  private enginePuttGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Noise buffer reused for percussion & whistles
  private noiseBuffer: AudioBuffer | null = null;

  // Tabla-fusion beat scheduler state
  private beatTimer: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;
  private currentZone: ZoneId = "north-gali";
  private zoneBlend = 0;
  private isPlaying = false;
  private isMuted = false;
  private lastHornAt = 0;
  private lastBellAt = 0;
  private lastTaxiHornAt = 0;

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
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.42;
      this.musicGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.setupEngineNodes(this.ctx);
      this.startBeatScheduler();
    }

    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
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
    const length = ctx.sampleRate * 1.5;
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

    // 2-stroke putt-putt amplitude & filter modulation
    this.enginePuttGain = ctx.createGain();
    this.enginePuttGain.gain.value = 0.75;

    this.enginePuttLfo = ctx.createOscillator();
    this.enginePuttLfo.type = "sawtooth";
    this.enginePuttLfo.frequency.value = 14;

    const lfoScale = ctx.createGain();
    lfoScale.gain.value = 0.25;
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

  public updateEngine(
    speedRatio: number,
    isBoosting: boolean,
    isBraking: boolean,
    playing: boolean,
    zone: ZoneId,
    zoneBlend: number
  ): void {
    this.isPlaying = playing;
    this.currentZone = zone;
    this.zoneBlend = zoneBlend;

    if (!this.ctx || !this.engineGain || !this.engineOscMain || !this.engineOscSub || !this.enginePuttLfo || !this.engineFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    const clampedRatio = Math.max(0, Math.min(1.5, speedRatio));
    const targetVol = playing
      ? isBraking
        ? 0.09
        : 0.13 + clampedRatio * 0.08 + (isBoosting ? 0.04 : 0)
      : 0.035;

    const baseFreq = playing
      ? 46 + clampedRatio * 56 + (isBoosting ? 18 : 0) - (isBraking ? 12 : 0)
      : 42;
    const puttRate = playing
      ? 11 + clampedRatio * 20 + (isBoosting ? 8 : 0)
      : 9;
    const cutoff = playing
      ? 220 + clampedRatio * 480 + (isBoosting ? 240 : 0)
      : 160;

    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.06);
    this.engineOscMain.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOscSub.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.05);
    this.enginePuttLfo.frequency.setTargetAtTime(puttRate, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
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

      const bpm = 118 + this.zoneBlend * 22; // 118 BPM in Gali -> 140 BPM on Howrah Bridge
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

    // Classic 16-step Keherwa / street-fusion tabla groove
    // Bayan (deep bass) on 0, 6, 8, (14 on bridge)
    if (step === 0 || step === 8) {
      this.triggerBayan(time, 1.0);
    } else if (step === 6 || (this.zoneBlend > 0.45 && step === 14)) {
      this.triggerBayan(time, 0.72);
    }

    // Dayan (treble tabla Na/Tin/Tun)
    if (step === 2 || step === 4 || step === 10 || step === 12) {
      this.triggerDayan(time, step === 4 || step === 12 ? 0.9 : 0.65, step === 12);
    } else if (this.zoneBlend > 0.35 && (step === 7 || step === 15)) {
      // Intensified Howrah Bridge syncopated fills
      this.triggerDayan(time, 0.55, true);
    }

    // Kartal / Manjira metallic shimmer
    if (step % 2 === 1 || (this.zoneBlend > 0.5 && step % 2 === 0)) {
      const accent = step === 4 || step === 12 ? 0.22 : 0.09;
      this.triggerKartal(time, accent * (0.7 + this.zoneBlend * 0.55));
    }

    // Bengali folk dotara / bassline riff (C minor pentatonic / Bhairavi touch)
    const motif: Record<number, number> = {
      0: 130.81, // C3
      3: 155.56, // Eb3
      6: 196.0, // G3
      8: 130.81, // C3
      10: 233.08, // Bb3
      12: 196.0, // G3
      14: 174.61, // F3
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

    // Syahi snap transient
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1800;
      bp.Q.value = 2.5;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.14 * amp, time);
      nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.musicGain);
      noise.start(time);
      noise.stop(time + 0.035);
    }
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

  /**
   * Loud pneumatic dual-tone Kolkata auto horn ("PEEP-PEEP!")
   */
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

      // Slight pneumatic pitch rise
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

  /**
   * Shrill Kolkata Police pea-whistle trill + dramatic jeep siren flash
   */
  public playPolicePenalty(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // 1. High-pitched pea whistle trill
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

    // 2. Breath hiss on whistle
    if (this.noiseBuffer) {
      const breath = this.ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 3200;
      bp.Q.value = 4;
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.16, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      breath.connect(bp);
      bp.connect(bGain);
      bGain.connect(this.sfxGain);
      breath.start(now);
      breath.stop(now + 0.44);
    }

    // 3. Dramatic two-tone police siren sweep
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

  /**
   * Angry Dadu collision: Loud wooden BONK + descending trombone slide + vocal synth shout
   */
  public playDaduCollision(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // 1. Wooden walking-stick BONK!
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

    if (this.noiseBuffer) {
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 920;
      bp.Q.value = 3.5;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.5, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      crack.connect(bp);
      bp.connect(cGain);
      cGain.connect(this.sfxGain);
      crack.start(now);
      crack.stop(now + 0.08);
    }

    // 2. Comedic descending trombone slide ("waaah-waaah-waaaaah")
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

    // 3. Formant vocal synth shout ("Ei!")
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

  /**
   * Tana Rickshaw metallic handbell ("tring-tring!")
   */
  public playTanaBell(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBellAt < 0.7) return;
    this.lastBellAt = now;

    const ring = (t: number) => {
      if (!this.ctx || !this.sfxGain) return;
      [2180, 3440, 4920].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        const amp = 0.14 / (idx + 1);
        gain.gain.setValueAtTime(amp, t);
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

  /**
   * Yellow Ambassador Taxi double-horn
   */
  public playTaxiHorn(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTaxiHornAt < 0.8) return;
    this.lastTaxiHornAt = now;

    const honk = (t: number, dur: number) => {
      if (!this.ctx || !this.sfxGain) return;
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

  /**
   * Style points chime ("Horn Okay Please")
   */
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

  /**
   * Heavy vehicle collision crunch
   */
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
