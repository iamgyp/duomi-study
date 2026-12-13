const BGM_BPM = 144;
const BGM_STEP_SEC = 60 / BGM_BPM / 4;
const BASS_BARS = [55.0, 43.65, 49.0, 41.2] as const;
const LEAD_MOTIFS: readonly (readonly number[])[] = [
  [220.0, 0, 261.63, 329.63, 0, 261.63, 329.63, 440.0, 392.0, 0, 329.63, 261.63, 293.66, 0, 329.63, 0],
  [174.61, 0, 220.0, 261.63, 0, 220.0, 261.63, 349.23, 329.63, 0, 261.63, 220.0, 261.63, 0, 293.66, 0],
  [196.0, 0, 246.94, 293.66, 0, 246.94, 293.66, 392.0, 349.23, 0, 293.66, 246.94, 293.66, 0, 329.63, 0],
  [164.81, 0, 207.65, 246.94, 0, 246.94, 329.63, 0, 196.0, 0, 246.94, 293.66, 392.0, 0, 329.63, 293.66],
];

/** Web Audio synthesizer for arcade SFX and a 144 BPM synthwave racing soundtrack. */
export class RacerAudioController {
  private audioCtx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private nextStepTime = 0;
  private isBoostingProvider: () => boolean;
  private isPlayingProvider: () => boolean;

  constructor(isPlayingProvider: () => boolean, isBoostingProvider: () => boolean) {
    this.isPlayingProvider = isPlayingProvider;
    this.isBoostingProvider = isBoostingProvider;
  }

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled && this.isPlayingProvider()) {
      this.startBgm(false);
    } else {
      this.stopBgm();
    }
  }

  ensureAudio(): AudioContext | null {
    if (!this.sfxEnabled && !this.bgmEnabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.audioCtx) {
      const win = window as Window & { webkitAudioContext?: typeof AudioContext };
      const Ctx = window.AudioContext || win.webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    if (this.audioCtx && !this.bgmGain) {
      this.bgmGain = this.audioCtx.createGain();
      this.bgmGain.gain.value = 0.32;
      this.bgmGain.connect(this.audioCtx.destination);
    }
    if (this.audioCtx && !this.noiseBuffer) {
      const len = Math.floor(this.audioCtx.sampleRate * 0.25);
      this.noiseBuffer = this.audioCtx.createBuffer(1, len, this.audioCtx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return this.audioCtx;
  }

  playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    endFreq: number | null = null
  ): void {
    if (!this.sfxEnabled) return;
    const ac = this.ensureAudio();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, ac.currentTime + duration);
    }
    gain.gain.setValueAtTime(gainVal, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  playBombSfx(): void {
    if (!this.sfxEnabled) return;
    const ac = this.ensureAudio();
    if (!ac) return;
    this.playTone(150, 0.36, 'sawtooth', 0.14, 38);
    if (!this.noiseBuffer) return;

    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, ac.currentTime);
    lp.frequency.exponentialRampToValueAtTime(160, ac.currentTime + 0.35);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.28, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.36);
    src.connect(lp);
    lp.connect(g);
    g.connect(ac.destination);
    src.start();
    src.stop(ac.currentTime + 0.38);
  }

  startBgm(resetStep = false): void {
    if (!this.bgmEnabled || !this.isPlayingProvider()) return;
    const ac = this.ensureAudio();
    if (!ac) return;
    if (this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(0.32, ac.currentTime, 0.04);
    }
    if (resetStep) this.bgmStep = 0;
    if (!this.bgmTimer) {
      this.nextStepTime = ac.currentTime + 0.03;
      this.bgmTimer = setInterval(() => this.tickBgm(), 25);
    }
  }

  stopBgm(): void {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.audioCtx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(0.0001, this.audioCtx.currentTime, 0.03);
    }
  }

  destroy(): void {
    this.stopBgm();
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.bgmGain = null;
    this.noiseBuffer = null;
  }

  private tickBgm(): void {
    if (!this.bgmEnabled || !this.isPlayingProvider()) {
      this.stopBgm();
      return;
    }
    const ac = this.ensureAudio();
    if (!ac) return;

    const horizon = ac.currentTime + 0.12;
    if (this.nextStepTime < ac.currentTime - 0.15) {
      this.nextStepTime = ac.currentTime + 0.02;
    }
    while (this.nextStepTime < horizon) {
      this.scheduleStep(ac, this.bgmStep, this.nextStepTime);
      this.nextStepTime += BGM_STEP_SEC;
      this.bgmStep = (this.bgmStep + 1) % 64;
    }
  }

  private scheduleStep(ac: AudioContext, step: number, t: number): void {
    if (!this.bgmGain) return;
    const bar = Math.floor(step / 16) % 4;
    const beatStep = step % 16;
    const boosting = this.isBoostingProvider();

    if (beatStep % 4 === 0) this.scheduleKick(ac, t);
    if (beatStep === 4 || beatStep === 12) this.scheduleSnare(ac, t);
    if (beatStep % 2 === 1 || boosting) this.scheduleHat(ac, t, beatStep % 4 === 2);

    if (beatStep % 2 === 0) {
      const baseFreq = bar === 3 && beatStep >= 8 ? 49.0 : BASS_BARS[bar];
      const octaveJump = beatStep % 4 === 2 ? 2 : 1;
      this.scheduleBass(ac, t, baseFreq * octaveJump, boosting);
    }

    const leadNote = LEAD_MOTIFS[bar][beatStep];
    if (leadNote > 0) {
      this.scheduleLead(ac, t, leadNote, boosting);
    }
  }

  private scheduleKick(ac: AudioContext, t: number): void {
    if (!this.bgmGain) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(0.48, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  private scheduleSnare(ac: AudioContext, t: number): void {
    if (!this.bgmGain || !this.noiseBuffer) return;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(950, t);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + 0.12);
  }

  private scheduleHat(ac: AudioContext, t: number, accent: boolean): void {
    if (!this.bgmGain || !this.noiseBuffer) return;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6200, t);
    const g = ac.createGain();
    g.gain.setValueAtTime(accent ? 0.08 : 0.04, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + 0.04);
  }

  private scheduleBass(ac: AudioContext, t: number, freq: number, boosting: boolean): void {
    if (!this.bgmGain) return;
    const osc = ac.createOscillator();
    const lp = ac.createBiquadFilter();
    const g = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(boosting ? 960 : 520, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + BGM_STEP_SEC * 1.6);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + BGM_STEP_SEC * 1.7);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + BGM_STEP_SEC * 1.8);
  }

  private scheduleLead(ac: AudioContext, t: number, freq: number, boosting: boolean): void {
    if (!this.bgmGain) return;
    const osc = ac.createOscillator();
    const lp = ac.createBiquadFilter();
    const g = ac.createGain();
    osc.type = boosting ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(boosting ? freq * 2 : freq, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, t);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + BGM_STEP_SEC * 1.4);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + BGM_STEP_SEC * 1.5);
  }
}
