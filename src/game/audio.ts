import { GameSettings, RegionPalette } from './types';

type Mood = RegionPalette['musicMood'] | 'boss' | 'title';

const SCALES: Record<Mood, number[]> = {
  title: [146.83, 174.61, 220, 261.63, 293.66, 329.63, 440],
  forest: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  dark: [146.83, 164.81, 174.61, 220.0, 233.08, 293.66],
  desert: [220.0, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3],
  ice: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
  volcano: [110.0, 123.47, 130.81, 164.81, 174.61, 220.0],
  castle: [196.0, 220.0, 233.08, 293.66, 311.13, 392.0],
  cave: [174.61, 207.65, 261.63, 311.13, 349.23, 415.3],
  haunted: [130.81, 155.56, 185.0, 196.0, 233.08, 261.63],
  shadow: [123.47, 130.81, 164.81, 185.0, 196.0, 246.94],
  final: [110.0, 116.54, 146.83, 155.56, 196.0, 220.0, 233.08],
  boss: [110.0, 130.81, 146.83, 155.56, 164.81, 220.0],
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private settings: GameSettings = {
    masterVolume: 0.65,
    musicVolume: 0.38,
    sfxVolume: 0.72,
    screenShake: true,
    showDamageNumbers: true,
    muted: false,
  };
  private musicTimer: number | null = null;
  private currentMood: Mood = 'title';
  private stepIdx = 0;

  public unlock() {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public setSettings(s: GameSettings) {
    this.settings = { ...s };
  }

  public setMood(mood: Mood) {
    this.currentMood = mood;
  }

  private getEffectiveGain(channel: 'music' | 'sfx'): number {
    if (this.settings.muted) return 0;
    const ch = channel === 'music' ? this.settings.musicVolume : this.settings.sfxVolume;
    return Math.max(0, Math.min(1, this.settings.masterVolume * ch));
  }

  private startMusicLoop() {
    const tick = () => {
      if (this.ctx && this.ctx.state === 'running') {
        const gainVal = this.getEffectiveGain('music');
        if (gainVal > 0.01) {
          this.playMusicNote(gainVal);
        }
      }
      const tempo =
        this.currentMood === 'boss'
          ? 240
          : this.currentMood === 'final' || this.currentMood === 'volcano'
          ? 340
          : this.currentMood === 'forest' || this.currentMood === 'ice'
          ? 520
          : 440;
      this.musicTimer = window.setTimeout(tick, tempo);
    };
    tick();
  }

  private playMusicNote(volume: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const scale = SCALES[this.currentMood] || SCALES.forest;
    const pattern =
      this.currentMood === 'boss'
        ? [0, 0, 3, 2, 0, 4, 2, 1]
        : [0, 2, 4, 3, 5, 2, 1, 3];
    const p = pattern[this.stepIdx % pattern.length];
    const freq = scale[p % scale.length];

    // Melody voice
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type =
      this.currentMood === 'boss' || this.currentMood === 'volcano'
        ? 'sawtooth'
        : this.currentMood === 'ice' || this.currentMood === 'cave'
        ? 'sine'
        : 'triangle';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      this.currentMood === 'boss' ? 1100 : 820,
      now
    );

    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume * 0.14, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.44);

    // Subtle bass drone every 4 steps
    if (this.stepIdx % 4 === 0) {
      const bass = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(scale[0] * 0.5, now);
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.linearRampToValueAtTime(volume * 0.18, now + 0.08);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      bass.connect(bg);
      bg.connect(this.ctx.destination);
      bass.start(now);
      bass.stop(now + 1.35);
    }

    this.stepIdx++;
  }

  private tone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    dur: number,
    gainScale = 0.25,
    delay = 0
  ) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const v = this.getEffectiveGain('sfx') * gainScale;
    if (v <= 0.005) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(v, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public sfxJump(isDouble = false) {
    this.tone('triangle', isDouble ? 300 : 190, isDouble ? 560 : 390, 0.12, 0.18);
  }
  public sfxSlash(combo = 0) {
    this.tone('sawtooth', 420 + combo * 90, 120, 0.11, 0.16);
  }
  public sfxBow() {
    this.tone('triangle', 620, 220, 0.1, 0.18);
  }
  public sfxCast() {
    this.tone('sine', 340, 880, 0.22, 0.2);
    this.tone('triangle', 510, 1020, 0.18, 0.12, 0.04);
  }
  public sfxHit(crit = false) {
    this.tone('square', crit ? 280 : 165, 55, crit ? 0.14 : 0.09, crit ? 0.28 : 0.2);
    if (crit) this.tone('sine', 880, 1320, 0.12, 0.14);
  }
  public sfxPlayerHurt() {
    this.tone('sawtooth', 160, 58, 0.22, 0.28);
  }
  public sfxDash() {
    this.tone('triangle', 260, 95, 0.13, 0.18);
  }
  public sfxCoin() {
    this.tone('sine', 980, 1320, 0.09, 0.16);
    this.tone('sine', 1320, 1560, 0.12, 0.14, 0.06);
  }
  public sfxPotion() {
    this.tone('sine', 420, 740, 0.18, 0.18);
    this.tone('triangle', 560, 940, 0.22, 0.16, 0.08);
  }
  public sfxChest() {
    this.tone('triangle', 440, 554, 0.14, 0.2);
    this.tone('triangle', 554, 659, 0.14, 0.2, 0.1);
    this.tone('sine', 659, 880, 0.28, 0.24, 0.2);
  }
  public sfxLevelUp() {
    const notes = [392, 493.88, 587.33, 784, 987.77];
    notes.forEach((n, i) => {
      this.tone('triangle', n, n * 1.02, 0.26, 0.24, i * 0.085);
    });
  }
  public sfxBossRoar() {
    this.tone('sawtooth', 110, 42, 0.65, 0.34);
    this.tone('square', 148, 55, 0.55, 0.18, 0.06);
  }
  public sfxPortal() {
    this.tone('sine', 240, 880, 0.32, 0.22);
    this.tone('triangle', 360, 1080, 0.28, 0.15, 0.08);
  }
  public sfxWallBreak() {
    this.tone('square', 130, 40, 0.25, 0.3);
    this.tone('sawtooth', 220, 65, 0.18, 0.2, 0.05);
  }
  public sfxClick() {
    this.tone('triangle', 600, 480, 0.05, 0.12);
  }
}

export const soundEngine = new SoundEngine();
