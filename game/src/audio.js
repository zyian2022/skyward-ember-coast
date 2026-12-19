// Skyward — procedural WebAudio: engine hum, cannon, missiles, explosions,
// ring chimes and warnings. No audio files; everything is synthesised and
// can be muted with M. The context only starts on a user gesture.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 62;
    const sub = this.ctx.createOscillator();
    sub.type = 'triangle'; sub.frequency.value = 31;
    this.engineOsc.connect(filter); sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); sub.start();
    // Wind: looping filtered noise, gain follows airspeed.
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const wind = this.ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700; windFilter.Q.value = 0.6;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0;
    wind.connect(windFilter); windFilter.connect(this.windGain); this.windGain.connect(this.master);
    wind.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.8;
  }

  updateEngine(throttle, speedKt, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = flying ? 1 : 0;
    this.engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.1);
    this.engineGain.gain.setTargetAtTime(on * (0.025 + throttle * 0.05), t, 0.15);
    this.windGain.gain.setTargetAtTime(on * Math.min(0.09, speedKt / 9000), t, 0.2);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.25, freq = 900, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(freq, t0);
    filter.frequency.exponentialRampToValueAtTime(90, t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  cannon() { this.noise(0.09, 0.14, 2600); this.tone(190, 0.07, 'square', 0.05, 70); }
  missile() { this.noise(0.55, 0.16, 1800); this.tone(320, 0.5, 'sawtooth', 0.045, 980); }
  lockBeep(final) { this.tone(final ? 1320 : 880, final ? 0.16 : 0.07, 'sine', 0.09); }
  explosion(big = false) { this.noise(big ? 0.9 : 0.5, big ? 0.42 : 0.28, 700); this.tone(90, 0.6, 'sine', 0.22, 34); }
  ring(perfect) {
    this.tone(perfect ? 1046 : 784, 0.16, 'sine', 0.14);
    this.tone(perfect ? 1568 : 1175, 0.24, 'sine', 0.12, null, 0.09);
    if (perfect) this.tone(2093, 0.3, 'sine', 0.1, null, 0.18);
  }
  pickup() { this.tone(659, 0.12, 'triangle', 0.13); this.tone(988, 0.18, 'triangle', 0.13, null, 0.09); }
  warning() { this.tone(494, 0.14, 'square', 0.06); this.tone(494, 0.14, 'square', 0.06, null, 0.2); }
  hit() { this.noise(0.18, 0.2, 1200); this.tone(140, 0.18, 'square', 0.08, 60); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.14, null, i * 0.14)); }
  sadTrombone() { [392, 370, 349, 311].forEach((f, i) => this.tone(f, 0.42, 'sawtooth', 0.06, f * 0.94, i * 0.3)); }
}
