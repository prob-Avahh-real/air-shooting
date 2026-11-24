/**
 * Gunshot / reload / hit one-shots for the shooting range.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  async ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.7;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.7;
  }

  _noiseBuffer(sec = 0.2) {
    const n = Math.floor(this.ctx.sampleRate * sec);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /**
   * @param {'pistol'|'rifle'|'shotgun'} kind
   * @param {number} [velocity]
   */
  async fire(kind = 'pistol', velocity = 1) {
    await this.ensure();
    if (this.muted) return;
    const t0 = this.ctx.currentTime;
    const v = Math.max(0.5, Math.min(1.25, velocity));

    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer(0.18);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = kind === 'shotgun' ? 900 : kind === 'rifle' ? 1400 : 1800;
    bp.Q.value = kind === 'shotgun' ? 0.4 : 0.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.exponentialRampToValueAtTime(0.55 * v, t0 + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + (kind === 'shotgun' ? 0.22 : 0.12));
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    noise.start(t0);
    noise.stop(t0 + 0.25);

    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    const og = this.ctx.createGain();
    const base = kind === 'rifle' ? 90 : kind === 'shotgun' ? 60 : 120;
    osc.frequency.setValueAtTime(base * (0.9 + v * 0.2), t0);
    osc.frequency.exponentialRampToValueAtTime(40, t0 + 0.08);
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.35 * v, t0 + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
    osc.connect(og);
    og.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.12);
  }

  async dryFire() {
    await this.ensure();
    if (this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 220;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.07);
  }

  async reload() {
    await this.ensure();
    if (this.muted) return;
    const t0 = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 180 + i * 90;
      const g = this.ctx.createGain();
      const start = t0 + i * 0.07;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.14, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.05);
      osc.connect(g);
      g.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.06);
    }
  }

  async hit(points = 5) {
    await this.ensure();
    if (this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const freq = 520 + Math.min(10, points) * 40;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.4, t0 + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.2);
  }

  async miss() {
    await this.ensure();
    if (this.muted) return;
    const t0 = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer(0.08);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
    noise.connect(f);
    f.connect(g);
    g.connect(this.master);
    noise.start(t0);
    noise.stop(t0 + 0.09);
  }
}
