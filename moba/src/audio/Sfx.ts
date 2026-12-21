import type { SoundName } from '../sim/types';

/** WebAudio ile sentezlenen ses efektleri ve ortam müziği (harici dosya yok). */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<string, number>();
  volume = 0.6;
  musicVolume = 0.35;
  private musicNodes: AudioScheduledSourceNode[] = [];
  private musicTimer: number | null = null;

  /** Kullanıcı etkileşiminden sonra çağrılmalı. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVolume * 0.25;
    this.musicGain.connect(this.master);
    const len = this.ctx.sampleRate * 1;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Uygulama arka plana geçince sesi durdur. */
  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  setVolume(v: number): void {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }
  setMusicVolume(v: number): void {
    this.musicVolume = v;
    if (this.musicGain) this.musicGain.gain.value = v * 0.25;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0): void {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, vol: number, filterFreq: number, type: BiquadFilterType = 'lowpass', sweepTo?: number, delay = 0): void {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master!);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  /** gain: 0..1 konuma göre zayıflama. */
  play(name: SoundName, gain = 1): void {
    if (!this.ctx || !this.master || gain <= 0.02) return;
    const now = this.ctx.currentTime;
    const minGap = name === 'hit' ? 0.04 : name === 'shoot' ? 0.05 : 0.07;
    if (now - (this.last.get(name) ?? -1) < minGap) return;
    this.last.set(name, now);
    const v = gain;
    switch (name) {
      case 'hit':
        this.noiseBurst(0.08, 0.18 * v, 1800, 'bandpass');
        this.tone(140, 0.07, 'square', 0.05 * v, 70);
        break;
      case 'shoot':
        this.tone(880, 0.09, 'triangle', 0.06 * v, 420);
        break;
      case 'cast':
        this.noiseBurst(0.3, 0.12 * v, 600, 'bandpass', 3000);
        this.tone(330, 0.25, 'sine', 0.06 * v, 660);
        break;
      case 'explode':
        this.noiseBurst(0.55, 0.35 * v, 900, 'lowpass', 120);
        this.tone(90, 0.45, 'sine', 0.2 * v, 40);
        break;
      case 'death':
        this.tone(300, 0.5, 'sawtooth', 0.08 * v, 80);
        this.noiseBurst(0.4, 0.1 * v, 500);
        break;
      case 'levelup':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.12 * v, undefined, i * 0.07));
        break;
      case 'gold':
        this.tone(1318, 0.12, 'square', 0.035 * v, undefined);
        this.tone(1760, 0.18, 'square', 0.03 * v, undefined, 0.05);
        break;
      case 'buy':
        this.tone(988, 0.1, 'triangle', 0.12 * v);
        this.tone(1318, 0.2, 'triangle', 0.12 * v, undefined, 0.07);
        break;
      case 'tower':
        this.tone(220, 0.35, 'sawtooth', 0.09 * v, 110);
        this.noiseBurst(0.25, 0.1 * v, 2500, 'bandpass', 400);
        break;
      case 'announce':
        [392, 523, 659].forEach((f) => this.tone(f, 0.9, 'sawtooth', 0.035 * v));
        this.tone(196, 0.9, 'sine', 0.12 * v);
        break;
      case 'recall':
        [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.05 * v, undefined, i * 0.1));
        break;
      case 'heal':
        this.tone(660, 0.35, 'sine', 0.1 * v, 990);
        break;
      case 'blink':
        this.tone(1800, 0.15, 'sine', 0.08 * v, 300);
        this.noiseBurst(0.12, 0.08 * v, 4000, 'highpass');
        break;
      case 'victory':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.13, undefined, i * 0.15));
        break;
      case 'defeat':
        [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.9, 'sawtooth', 0.06, undefined, i * 0.25));
        break;
      case 'error':
        this.tone(160, 0.12, 'square', 0.06 * v);
        break;
    }
  }

  /** Basit üretken ortam müziği (pentatonik pad + bas). */
  startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    const scale = [0, 3, 5, 7, 10];
    const root = 110;
    let step = 0;
    const play = () => {
      if (!this.ctx || !this.musicGain) return;
      const c = this.ctx;
      const t = c.currentTime;
      const chord = [0, 2, 4].map((k) => root * Math.pow(2, (scale[(step + k) % 5] + 12 * Math.floor((step + k) / 5) % 24) / 12));
      for (const f of chord) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 1.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
        o.connect(g).connect(this.musicGain);
        o.start(t);
        o.stop(t + 5.6);
        this.musicNodes.push(o);
      }
      const b = c.createOscillator();
      const bg = c.createGain();
      b.type = 'triangle';
      b.frequency.value = root / 2;
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.35, t + 0.3);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      b.connect(bg).connect(this.musicGain);
      b.start(t);
      b.stop(t + 3.6);
      step = (step + 2) % 7;
      this.musicNodes = this.musicNodes.slice(-12);
    };
    play();
    this.musicTimer = window.setInterval(play, 4000);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    for (const n of this.musicNodes) {
      try {
        n.stop();
      } catch {
        /* zaten durmuş */
      }
    }
    this.musicNodes = [];
  }
}

export const sfx = new Sfx();
