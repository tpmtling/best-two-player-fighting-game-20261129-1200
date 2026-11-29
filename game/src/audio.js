// Procedural WebAudio sound effects — no audio files, everything synthesised.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.35;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol, filterFreq, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  jab() { this._tone(190, 0.07, 'square', 0.5, 90); this._noise(0.06, 0.35, 1800); }
  kick() { this._tone(120, 0.12, 'sine', 0.8, 45); this._noise(0.1, 0.4, 700); }
  uppercut() { this._tone(150, 0.16, 'sawtooth', 0.45, 420); this._noise(0.12, 0.3, 1200, 300); }
  block() { this._tone(620, 0.06, 'square', 0.28, 520); this._tone(930, 0.05, 'square', 0.18, 880); }
  whiff() { this._noise(0.09, 0.16, 2400, 500); }
  fireball() { this._noise(0.28, 0.4, 900, 2600); this._tone(220, 0.22, 'sawtooth', 0.2, 660); }
  jump() { this._tone(280, 0.09, 'sine', 0.22, 520); }
  land() { this._noise(0.05, 0.2, 300); }
  ko() {
    this._tone(70, 0.5, 'sine', 0.9, 30);
    this._noise(0.45, 0.5, 400, 90);
    this._tone(140, 0.3, 'square', 0.3, 60);
  }
  round() { this._tone(523, 0.09, 'square', 0.3); setTimeout(() => this._tone(659, 0.09, 'square', 0.3), 90); setTimeout(() => this._tone(784, 0.16, 'square', 0.35), 180); }
  fight() { this._tone(392, 0.08, 'square', 0.35); setTimeout(() => this._tone(523, 0.14, 'square', 0.4), 80); }
  select() { this._tone(660, 0.06, 'square', 0.3, 880); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.18, 'square', 0.32), i * 110));
  }
}
