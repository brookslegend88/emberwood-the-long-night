import { clamp } from './config.js';

// PROCEDURAL WEB AUDIO ENGINE (100% Offline)
// ============================================================
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.75;
    this.muted = false;
    this.noiseBuf = null;
    this.ambientNodes = null;
    this.started = false;
  }
  init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      // Create 2-second white noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.setupAmbience();
      this.started = true;
    } catch (e) {}
  }
  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master && !this.muted) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }
  setupAmbience() {
    if (!this.ctx || !this.noiseBuf) return;
    const makeLoop = (filterType, freq, q) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf; src.loop = true;
      const flt = this.ctx.createBiquadFilter();
      flt.type = filterType; flt.frequency.value = freq; flt.Q.value = q;
      const g = this.ctx.createGain(); g.gain.value = 0.0001;
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start();
      return { src, flt, g };
    };
    this.ambientNodes = {
      wind: makeLoop('bandpass', 360, 1.4),
      rain: makeLoop('highpass', 1400, 0.7),
      fire: makeLoop('bandpass', 720, 2.2),
      blizzard: makeLoop('bandpass', 520, 3.0)
    };
  }
  updateAmbience(weather, fireProximity, isNight) {
    if (!this.ambientNodes || !this.ctx) return;
    const t = this.ctx.currentTime;
    const windVol = weather === 'blizzard' ? 0.14 : weather === 'storm' ? 0.09 : (isNight ? 0.055 : 0.032);
    const rainVol = weather === 'storm' ? 0.12 : 0.0001;
    const blizVol = weather === 'blizzard' ? 0.11 : 0.0001;
    const fireVol = fireProximity > 0 ? 0.09 * fireProximity : 0.0001;
    this.ambientNodes.wind.g.gain.setTargetAtTime(windVol, t, 0.3);
    this.ambientNodes.rain.g.gain.setTargetAtTime(rainVol, t, 0.3);
    this.ambientNodes.blizzard.g.gain.setTargetAtTime(blizVol, t, 0.3);
    this.ambientNodes.fire.g.gain.setTargetAtTime(fireVol, t, 0.15);
  }
  playTone(freq, dur, type = 'sine', vol = 0.15, freqEnd = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  playNoise(dur, freq, q, vol = 0.14, filterType = 'bandpass') {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType; flt.frequency.value = freq; flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 1.0, dur + 0.02);
  }
  footstep(snow) {
    this.playNoise(0.06, snow ? 1600 : 420, 1.2, snow ? 0.055 : 0.045, snow ? 'highpass' : 'lowpass');
  }
  chop() {
    this.playTone(135, 0.09, 'triangle', 0.18, 52);
    this.playNoise(0.08, 900, 1.5, 0.14);
  }
  mine() {
    this.playTone(880, 0.08, 'triangle', 0.12, 420);
    this.playTone(1320, 0.05, 'sine', 0.08, 660);
    this.playNoise(0.06, 2200, 2.0, 0.1);
  }
  forage() {
    this.playNoise(0.11, 1800, 1.0, 0.09);
    this.playTone(520, 0.07, 'sine', 0.07, 680);
  }
  build() {
    this.playTone(160, 0.12, 'triangle', 0.2, 70);
    setTimeout(() => this.playTone(230, 0.1, 'triangle', 0.16, 110), 75);
  }
  eat() {
    this.playNoise(0.09, 1300, 1.6, 0.11);
    setTimeout(() => this.playNoise(0.08, 1500, 1.8, 0.09), 90);
  }
  swing() {
    this.playNoise(0.14, 650, 1.4, 0.13);
    this.playTone(260, 0.12, 'sine', 0.07, 110);
  }
  hit() {
    this.playTone(110, 0.14, 'sawtooth', 0.18, 42);
    this.playNoise(0.1, 500, 1.0, 0.18);
  }
  hurt() {
    this.playTone(170, 0.22, 'sawtooth', 0.2, 65);
    this.playNoise(0.16, 380, 1.2, 0.16);
  }
  wolfGrowl() {
    this.playTone(95, 0.32, 'sawtooth', 0.12, 62);
    this.playNoise(0.28, 280, 2.4, 0.09);
  }
  wolfHowl() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.45);
    osc.frequency.exponentialRampToValueAtTime(340, t + 1.35);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 1.5);
  }
  thunder() {
    this.playNoise(1.4, 160, 0.8, 0.28, 'lowpass');
    this.playTone(68, 0.9, 'sawtooth', 0.12, 28);
  }
  stoke() {
    this.playNoise(0.25, 950, 1.3, 0.16);
    this.playTone(220, 0.2, 'sine', 0.09, 380);
  }
  beaconIgnite() {
    this.playNoise(0.7, 600, 1.1, 0.24);
    this.playTone(180, 0.8, 'triangle', 0.18, 440);
    setTimeout(() => this.playTone(330, 0.7, 'sine', 0.14, 660), 140);
  }
  birdChirp() {
    this.playTone(1950, 0.07, 'sine', 0.03, 2650);
    setTimeout(() => this.playTone(2400, 0.09, 'sine', 0.025, 1850), 95);
  }
  error() {
    this.playTone(165, 0.13, 'square', 0.08, 125);
  }
  dawnVictory() {
    const notes = [261.6, 329.6, 392.0, 523.25, 659.25];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 2.2, 'triangle', 0.09), i * 160);
    });
  }
}
export const sfx = new SoundEngine();

// ============================================================
