// Golden Hour Derby — audio.js
// One job: every sound the game makes, synthesized live with WebAudio.
// No audio files, no network: a kick is a filtered thump, a whistle is two
// tones, a goal is a swell of crowd noise made from a noise buffer.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  /** Browsers need a gesture before audio starts; call from the first input. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  /** Boot thump. */
  kick(power) {
    this._tone(150 + power * 60, 0.12, 'sine', 0.5, 55);
    this._noise(0.08, 0.18, 900);
  }

  /** A soft pass tap. */
  pass() {
    this._tone(220, 0.07, 'triangle', 0.22, 140);
  }

  /** A tackle thud. */
  tackle() {
    this._noise(0.12, 0.3, 500);
    this._tone(90, 0.1, 'sine', 0.3, 50);
  }

  /** Referee whistle: two short blasts, or one long one for full time. */
  whistle(long) {
    if (!this.ctx || this.muted) return;
    const blows = long ? [0, 1.1] : [0, 0.32];
    for (const delay of blows) {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t0);
      osc.frequency.setValueAtTime(2650, t0 + 0.08);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.03);
      gain.gain.setValueAtTime(0.12, t0 + (long ? 0.9 : 0.16));
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + (long ? 1.05 : 0.24));
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + (long ? 1.1 : 0.3));
    }
  }

  /** Goal: the crowd rises, then a little three-note jingle. */
  cheer() {
    this._noise(2.4, 0.5, 1200);
    this._tone(523, 0.16, 'triangle', 0.25);
    setTimeout(() => this._tone(659, 0.16, 'triangle', 0.25), 140);
    setTimeout(() => this._tone(784, 0.3, 'triangle', 0.3), 280);
  }

  /** Menu click. */
  click() {
    this._tone(660, 0.06, 'triangle', 0.18, 880);
  }
}
