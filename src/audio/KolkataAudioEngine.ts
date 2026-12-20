import { ZoneId } from "@/types/game";

export interface SoundtrackInfo {
  id: number;
  title: string;
  vibe: string;
  bpm: number;
}

export const SOUNDTRACK_LIST: SoundtrackInfo[] = [
  { id: 0, title: "Howrah Sunrise", vibe: "Warm Tabla & Rhodes", bpm: 116 },
  { id: 1, title: "Gali Rush Groove", vibe: "Street Funk & Dotara", bpm: 124 },
  { id: 2, title: "Park Street Midnight", vibe: "Neon Synth & Brass", bpm: 130 },
  { id: 3, title: "Monsoon Highway", vibe: "Rainy Keys & Pads", bpm: 118 },
];

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/**
 * Rich multi-track procedural Web Audio soundtrack & realistic CNG auto sound engine.
 * Includes stereo room/plate reverb, bus compressor, warm EQ, 4 distinct musical tracks,
 * gear-shift rev drops, tire roll noise, and rain patter ambience.
 * Zero external audio files required.
 */
export class KolkataAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicWarmFilter: BiquadFilterNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;

  private musicVolumeRatio = 0.8;
  private effectsVolumeRatio = 0.8;

  // Continuous 4-stroke / CNG auto engine + exhaust puff
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private enginePuttLfo: OscillatorNode | null = null;
  private enginePuttGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private exhaustNoiseSource: AudioBufferSourceNode | null = null;
  private exhaustNoiseFilter: BiquadFilterNode | null = null;
  private exhaustNoiseGain: GainNode | null = null;
  private lastGear = 1;
  private shiftDipUntil = 0;

  // Tire screech, road roll, wind & rain ambience
  private screechOsc: OscillatorNode | null = null;
  private screechGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;

  // Multi-track music scheduler
  private beatTimer: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;
  private barIndex = 0;
  private currentTrack = 0;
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

      // Master dynamics glue compressor
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3.6;
      this.compressor.attack.value = 0.008;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.84;
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9 * this.effectsVolumeRatio;
      this.sfxGain.connect(this.compressor);

      // Warm analog-style music bus + lush stereo plate reverb
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.56 * this.musicVolumeRatio;

      this.musicWarmFilter = this.ctx.createBiquadFilter();
      this.musicWarmFilter.type = "lowpass";
      this.musicWarmFilter.frequency.value = 9200;
      this.musicWarmFilter.Q.value = 0.6;

      this.reverbNode = this.createReverbImpulse(this.ctx, 1.45, 2.8);
      this.reverbSendGain = this.ctx.createGain();
      this.reverbSendGain.gain.value = 0.34;

      this.musicGain.connect(this.musicWarmFilter);
      this.musicWarmFilter.connect(this.compressor);
      this.musicGain.connect(this.reverbSendGain);
      this.reverbSendGain.connect(this.reverbNode);
      this.reverbNode.connect(this.musicWarmFilter);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.setupEngineNodes(this.ctx);
      this.setupScreechAndAmbience(this.ctx);
      this.startBeatScheduler();
    }

    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  public getCurrentTrackInfo(): SoundtrackInfo {
    return SOUNDTRACK_LIST[this.currentTrack] ?? SOUNDTRACK_LIST[0];
  }

  public nextTrack(): SoundtrackInfo {
    this.init();
    this.currentTrack = (this.currentTrack + 1) % SOUNDTRACK_LIST.length;
    this.stepIndex = 0;
    this.barIndex = 0;
    return this.getCurrentTrackInfo();
  }

  public setTrackByIndex(idx: number): void {
    this.currentTrack = ((idx % SOUNDTRACK_LIST.length) + SOUNDTRACK_LIST.length) % SOUNDTRACK_LIST.length;
    this.stepIndex = 0;
    this.barIndex = 0;
  }

  public setMusicVolume(percent: number): void {
    this.musicVolumeRatio = Math.max(0, Math.min(1, percent / 100));
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        0.56 * this.musicVolumeRatio,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public setEffectsVolume(percent: number): void {
    this.effectsVolumeRatio = Math.max(0, Math.min(1, percent / 100));
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(
        0.9 * this.effectsVolumeRatio,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.84,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createReverbImpulse(
    ctx: AudioContext,
    durationSec: number,
    decay: number
  ): ConvolverNode {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        channel[i] = (Math.random() * 2 - 1) * env * 0.65;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private setupEngineNodes(ctx: AudioContext): void {
    if (!this.compressor || !this.noiseBuffer) return;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 280;
    this.engineFilter.Q.value = 2.4;

    this.enginePuttGain = ctx.createGain();
    this.enginePuttGain.gain.value = 0.72;

    this.enginePuttLfo = ctx.createOscillator();
    this.enginePuttLfo.type = "triangle";
    this.enginePuttLfo.frequency.value = 14;

    const lfoScale = ctx.createGain();
    lfoScale.gain.value = 0.24;
    this.enginePuttLfo.connect(lfoScale);
    lfoScale.connect(this.enginePuttGain.gain);

    this.engineOscMain = ctx.createOscillator();
    this.engineOscMain.type = "sawtooth";
    this.engineOscMain.frequency.value = 54;

    this.engineOscSub = ctx.createOscillator();
    this.engineOscSub.type = "triangle";
    this.engineOscSub.frequency.value = 108;

    const subMix = ctx.createGain();
    subMix.gain.value = 0.58;

    this.engineOscMain.connect(this.enginePuttGain);
    this.engineOscSub.connect(subMix);
    subMix.connect(this.enginePuttGain);

    this.enginePuttGain.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.compressor);

    // Subtle organic exhaust chug / piston air noise
    this.exhaustNoiseSource = ctx.createBufferSource();
    this.exhaustNoiseSource.buffer = this.noiseBuffer;
    this.exhaustNoiseSource.loop = true;

    this.exhaustNoiseFilter = ctx.createBiquadFilter();
    this.exhaustNoiseFilter.type = "bandpass";
    this.exhaustNoiseFilter.frequency.value = 185;
    this.exhaustNoiseFilter.Q.value = 1.6;

    this.exhaustNoiseGain = ctx.createGain();
    this.exhaustNoiseGain.gain.value = 0;

    this.exhaustNoiseSource.connect(this.exhaustNoiseFilter);
    this.exhaustNoiseFilter.connect(this.exhaustNoiseGain);
    this.exhaustNoiseGain.connect(this.compressor);

    this.engineOscMain.start();
    this.engineOscSub.start();
    this.enginePuttLfo.start();
    this.exhaustNoiseSource.start();
  }

  private setupScreechAndAmbience(ctx: AudioContext): void {
    if (!this.compressor || !this.sfxGain || !this.noiseBuffer) return;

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

    // City breeze & tire road-roll ambience
    this.ambienceSource = ctx.createBufferSource();
    this.ambienceSource.buffer = this.noiseBuffer;
    this.ambienceSource.loop = true;

    this.ambienceFilter = ctx.createBiquadFilter();
    this.ambienceFilter.type = "bandpass";
    this.ambienceFilter.frequency.value = 340;
    this.ambienceFilter.Q.value = 0.7;

    this.ambienceGain = ctx.createGain();
    this.ambienceGain.gain.value = 0;

    this.ambienceSource.connect(this.ambienceFilter);
    this.ambienceFilter.connect(this.ambienceGain);
    this.ambienceGain.connect(this.compressor);
    this.ambienceSource.start();

    // Rain patter loop (active only when weather === "rain")
    this.rainSource = ctx.createBufferSource();
    this.rainSource.buffer = this.noiseBuffer;
    this.rainSource.loop = true;

    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = "bandpass";
    this.rainFilter.frequency.value = 2600;
    this.rainFilter.Q.value = 0.6;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;

    this.rainSource.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.compressor);
    this.rainSource.start();
  }

  public updateEngine(
    speedRatio: number,
    isBoosting: boolean,
    isBraking: boolean,
    playing: boolean,
    _zone: ZoneId,
    zoneBlend: number,
    gear = 1,
    isRain = false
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

    // Realistic gear-shift pitch drop
    if (playing && gear > this.lastGear && clampedRatio > 0.25) {
      this.shiftDipUntil = now + 0.14;
    }
    this.lastGear = gear;
    const shifting = now < this.shiftDipUntil;

    const gearRpmSaw = ((clampedRatio * 5.2) % 1) * 0.35;
    const targetVol = playing
      ? (isBraking ? 0.068 : 0.095 + clampedRatio * 0.072 + (isBoosting ? 0.04 : 0)) *
        this.effectsVolumeRatio
      : 0.012 * this.effectsVolumeRatio;

    const baseFreq = playing
      ? 48 + clampedRatio * 42 + gearRpmSaw * 34 + (isBoosting ? 18 : 0) - (isBraking ? 12 : 0) - (shifting ? 14 : 0)
      : 42;
    const puttRate = playing
      ? 12 + clampedRatio * 20 + (isBoosting ? 8 : 0) - (shifting ? 5 : 0)
      : 9;
    const cutoff = playing
      ? 240 + clampedRatio * 480 + (isBoosting ? 240 : 0) - (shifting ? 140 : 0)
      : 165;

    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.05);
    this.engineOscMain.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineOscSub.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.045);
    this.enginePuttLfo.frequency.setTargetAtTime(Math.max(7, puttRate), now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.055);

    if (this.exhaustNoiseGain && this.exhaustNoiseFilter) {
      this.exhaustNoiseGain.gain.setTargetAtTime(
        (playing ? 0.04 + clampedRatio * 0.055 + (isBoosting ? 0.045 : 0) : 0.008) *
          this.effectsVolumeRatio,
        now,
        0.06
      );
      this.exhaustNoiseFilter.frequency.setTargetAtTime(
        170 + clampedRatio * 240 + (isBoosting ? 180 : 0),
        now,
        0.07
      );
    }

    if (this.screechGain && this.screechOsc) {
      const screechLevel =
        playing && isBraking && clampedRatio > 0.32
          ? 0.055 * clampedRatio * this.effectsVolumeRatio
          : 0;
      this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.04);
      this.screechOsc.frequency.setTargetAtTime(1420 + clampedRatio * 220, now, 0.05);
    }

    if (this.ambienceGain && this.ambienceFilter) {
      this.ambienceGain.gain.setTargetAtTime(
        (playing ? 0.036 + clampedRatio * 0.04 + zoneBlend * 0.025 : 0.014) *
          this.effectsVolumeRatio,
        now,
        0.15
      );
      this.ambienceFilter.frequency.setTargetAtTime(
        280 + clampedRatio * 340 + zoneBlend * 180,
        now,
        0.2
      );
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(
        isRain ? 0.085 * this.effectsVolumeRatio : 0,
        now,
        0.25
      );
    }
  }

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
    bp.frequency.setValueAtTime(isHeavyBus ? 680 : 980, now);
    bp.frequency.exponentialRampToValueAtTime(isHeavyBus ? 180 : 280, now + 0.32);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isHeavyBus ? 0.24 : 0.17, now + 0.07);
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
      const track = this.getCurrentTrackInfo();
      const bpm = track.bpm + this.zoneBlend * 6;
      const sixteenthSec = 60 / bpm / 4;

      // In menu play gentle ambient soundtrack; ramp energy during race
      while (this.nextNoteTime < this.ctx.currentTime + 0.15) {
        const swing = this.stepIndex % 2 === 1 ? sixteenthSec * 0.12 : 0;
        const noteTime = this.nextNoteTime + swing;
        this.scheduleTrackStep(this.currentTrack, this.barIndex, this.stepIndex, noteTime);
        this.nextNoteTime += sixteenthSec;
        this.stepIndex = (this.stepIndex + 1) % 16;
        if (this.stepIndex === 0) {
          this.barIndex = (this.barIndex + 1) % 4;
        }
      }
    }, 32);
  }

  private scheduleTrackStep(trackId: number, bar: number, step: number, time: number): void {
    const energy = this.isPlaying ? 1.0 : 0.45;

    if (trackId === 0) {
      // Track 0: Howrah Sunrise (Warm Raag Yaman / Lydian Rhodes + Tabla + Upright Bass + Dotara)
      const chords: number[][] = [
        [57, 61, 64, 68], // A maj7
        [59, 62, 66, 69], // Bm7
        [52, 56, 59, 62], // E7
        [57, 61, 64, 68], // A maj7
      ];
      const bassRoots = [45, 47, 40, 45];
      if (step === 0 || (bar % 2 === 1 && step === 8)) {
        this.triggerRhodesChord(time, chords[bar], 0.12 * energy, 0.95);
      }
      if (step === 0 || step === 6 || step === 10 || step === 14) {
        this.triggerWarmBass(time, midiToHz(bassRoots[bar] + (step === 10 ? 7 : 0)), 0.24 * energy, 0.28);
      }
      if (step === 0 || step === 8) this.triggerKick(time, 0.48 * energy, 130, 48);
      if (step === 4 || step === 12) this.triggerDayan(time, 0.34 * energy, step === 12);
      if (step === 6 || step === 14) this.triggerBayan(time, 0.32 * energy);
      if (step % 2 === 1) this.triggerShaker(time, (step % 4 === 3 ? 0.14 : 0.08) * energy);

      const melody: Record<number, number> = {
        0: 69, 3: 73, 6: 76, 8: 74, 11: 73, 14: 71,
      };
      if (this.isPlaying && melody[step] !== undefined) {
        this.triggerPluck(time, midiToHz(melody[step] + (bar === 2 ? 2 : 0)), 0.13 * energy, 0.26);
      }
      return;
    }

    if (trackId === 1) {
      // Track 1: Gali Rush Groove (Punchy Street Funk + Tabla-Dholak + Dotara Riff)
      const chords: number[][] = [
        [50, 53, 57, 60], // Dm7
        [55, 59, 62, 65], // G7
        [48, 52, 55, 59], // Cmaj7
        [57, 60, 64, 67], // Am7
      ];
      const bassRoots = [38, 43, 36, 45];
      if (step === 0 || step === 10) {
        this.triggerRhodesChord(time, chords[bar], 0.11 * energy, 0.42);
      }
      if (step === 0 || step === 3 || step === 6 || step === 8 || step === 11 || step === 14) {
        const oct = step === 3 || step === 11 ? 12 : 0;
        this.triggerWarmBass(time, midiToHz(bassRoots[bar] + oct), 0.28 * energy, 0.19);
      }
      if (step === 0 || step === 5 || step === 8 || step === 13) {
        this.triggerKick(time, 0.56 * energy, 148, 46);
      }
      if (step === 4 || step === 12) this.triggerCrispSnare(time, 0.26 * energy);
      if (step === 2 || step === 7 || step === 10 || step === 15) {
        this.triggerDayan(time, 0.28 * energy, step === 15);
      }
      if (step % 2 === 0 || step === 15) this.triggerShaker(time, (step % 4 === 2 ? 0.13 : 0.06) * energy);
      const riff: Record<number, number> = { 0: 62, 2: 65, 5: 69, 8: 67, 10: 65, 12: 64, 14: 62 };
      if (this.isPlaying && riff[step] !== undefined) {
        this.triggerPluck(time, midiToHz(riff[step] + (bar === 1 ? 5 : 0)), 0.15 * energy, 0.22);
      }
      return;
    }

    if (trackId === 2) {
      // Track 2: Park Street Midnight (Warm Synthwave Bass + Lush Pads + Gated Snare + Arps)
      const chords: number[][] = [
        [53, 57, 60, 64], // Fmaj7
        [55, 59, 62, 67], // G6
        [52, 55, 59, 62], // Em7
        [57, 60, 64, 67], // Am7
      ];
      const bassRoots = [41, 43, 40, 45];
      if (step === 0) this.triggerAnalogPad(time, chords[bar], 0.14 * energy, 1.8);
      if (step % 2 === 0) {
        const up = step % 4 === 2 ? 12 : 0;
        this.triggerWarmBass(time, midiToHz(bassRoots[bar] + up), 0.25 * energy, 0.16);
      }
      if (step % 4 === 0) this.triggerKick(time, 0.58 * energy, 160, 44);
      if (step === 4 || step === 12) this.triggerCrispSnare(time, 0.34 * energy);
      if (step % 2 === 1) this.triggerShaker(time, 0.11 * energy);
      if (this.isPlaying) {
        const arpNote = chords[bar][step % 4] + 12;
        this.triggerSynthArp(time, midiToHz(arpNote), 0.08 * energy);
      }
      return;
    }

    // Track 3: Monsoon Highway (Atmospheric Electric Piano + Warm Strings + Deep Heartbeat Kick)
    const chords: number[][] = [
      [52, 55, 59, 62, 66], // Em9
      [48, 52, 55, 59, 62], // Cmaj9
      [55, 59, 62, 66, 69], // Gmaj9
      [50, 54, 57, 62, 64], // Dadd9
    ];
    const bassRoots = [40, 36, 43, 38];
    if (step === 0) {
      this.triggerRhodesChord(time, chords[bar].slice(0, 4), 0.15 * energy, 1.5);
      this.triggerAnalogPad(time, chords[bar].slice(0, 3), 0.1 * energy, 1.9);
    }
    if (step === 0 || step === 10) {
      this.triggerWarmBass(time, midiToHz(bassRoots[bar]), 0.26 * energy, 0.55);
    }
    if (step === 0 || step === 6 || step === 10) {
      this.triggerKick(time, 0.46 * energy, 118, 42);
    }
    if (step === 4 || step === 12) this.triggerShaker(time, 0.14 * energy);
    if (this.isPlaying && (step === 3 || step === 7 || step === 11 || step === 14)) {
      const note = chords[bar][((step + bar) % 4) + 1];
      this.triggerPluck(time, midiToHz(note + 12), 0.1 * energy, 0.36);
    }
  }

  private triggerKick(time: number, amp: number, startHz: number, endHz: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.12);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  private triggerCrispSnare(time: number, amp: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1850;
    bp.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + 0.16);

    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(210, time);
    body.frequency.exponentialRampToValueAtTime(125, time + 0.07);
    bGain.gain.setValueAtTime(amp * 0.45, time);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    body.connect(bGain);
    bGain.connect(this.musicGain);
    body.start(time);
    body.stop(time + 0.09);
  }

  private triggerShaker(time: number, amp: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.048);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + 0.055);
  }

  private triggerBayan(time: number, amp: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(132, time);
    osc.frequency.exponentialRampToValueAtTime(66, time + 0.16);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.27);
  }

  private triggerDayan(time: number, amp: number, highAccent: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const startHz = highAccent ? 465 : 375;
    const endHz = highAccent ? 290 : 240;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.07);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private triggerWarmBass(time: number, freq: number, amp: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, time);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(freq * 4.2, time);
    lp.frequency.exponentialRampToValueAtTime(freq * 1.4, time + dur);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerRhodesChord(time: number, notes: number[], amp: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;
    const perNote = amp / notes.length;
    notes.forEach((m) => {
      if (!this.ctx || !this.musicGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(midiToHz(m), time);
      lp.type = "lowpass";
      lp.frequency.value = 1650;
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(perNote, time + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    });
  }

  private triggerAnalogPad(time: number, notes: number[], amp: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;
    const perNote = amp / notes.length;
    notes.forEach((m) => {
      if (!this.ctx || !this.musicGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(midiToHz(m), time);
      osc.detune.value = (Math.random() - 0.5) * 10;
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(620, time);
      lp.frequency.linearRampToValueAtTime(1400, time + dur * 0.45);
      lp.frequency.linearRampToValueAtTime(580, time + dur);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(perNote, time + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    });
  }

  private triggerPluck(time: number, freq: number, amp: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(freq * 5, time);
    lp.frequency.exponentialRampToValueAtTime(freq * 1.5, time + dur);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private triggerSynthArp(time: number, freq: number, amp: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, time);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2400, time);
    lp.frequency.exponentialRampToValueAtTime(600, time + 0.14);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.17);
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
      gain.gain.linearRampToValueAtTime(0.38, start + 0.015);
      gain.gain.setValueAtTime(0.38, start + dur - 0.02);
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
    whistleGain.gain.linearRampToValueAtTime(0.32, now + 0.02);
    whistleGain.gain.setValueAtTime(0.3, now + 0.34);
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
    sirenGain.gain.linearRampToValueAtTime(0.2, now + 0.2);
    sirenGain.gain.setValueAtTime(0.2, now + 0.78);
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
    bonkGain.gain.setValueAtTime(0.6, now);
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
    trombGain.gain.linearRampToValueAtTime(0.32, now + 0.12);
    trombGain.gain.setValueAtTime(0.28, now + 0.6);
    trombGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    tromb.connect(trombFilter);
    trombFilter.connect(trombGain);
    trombGain.connect(this.sfxGain);
    tromb.start(now + 0.08);
    tromb.stop(now + 0.94);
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
        gain.gain.setValueAtTime(0.12 / (idx + 1), t);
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
        gain.gain.linearRampToValueAtTime(0.15, t + 0.012);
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
      gain.gain.setValueAtTime(0.16, t);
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
      gain.gain.setValueAtTime(0.16, t);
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
    gain.gain.setValueAtTime(0.18, now);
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
    hGain.gain.setValueAtTime(0.2, now);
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
    gain.gain.setValueAtTime(0.24, now);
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
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(185, now + 0.12);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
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
    gain.gain.setValueAtTime(0.25, now);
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
      gain.gain.setValueAtTime(0.2, t);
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
    subGain.gain.setValueAtTime(0.52, now);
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
      gain.gain.setValueAtTime(0.42, now);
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
