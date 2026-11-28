export class Soundscape {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.ambient = null;
    this.master = null;
  }

  init() {
    if (!this.enabled) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.startAmbient();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopAmbient();
      return;
    }
    this.init();
  }

  startAmbient() {
    if (!this.ctx || !this.enabled || this.ambient) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.985 + white * 0.015;
      data[i] = last * 3.2;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 760;
    filter.Q.value = 0.5;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.ambient = { source, gain, filter };
  }

  stopAmbient() {
    if (!this.ambient) return;
    try {
      this.ambient.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      this.ambient.source.stop(this.ctx.currentTime + 0.25);
    } catch {
      // The ambient source may already be stopped.
    }
    this.ambient = null;
  }

  tone(freq, duration = 0.08, type = "sine", volume = 0.035, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const start = this.ctx.currentTime + delay;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  noise(duration = 0.12, volume = 0.02) {
    if (!this.enabled || !this.ctx) return;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1100;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
  }

  click() {
    this.tone(520, 0.045, "triangle", 0.018);
  }

  page() {
    this.noise(0.13, 0.012);
    this.tone(330, 0.05, "triangle", 0.012, 0.02);
  }

  add() {
    this.tone(520, 0.06, "triangle", 0.024);
    this.tone(760, 0.07, "sine", 0.018, 0.04);
  }

  remove() {
    this.tone(410, 0.055, "triangle", 0.016);
  }

  coin() {
    this.tone(880, 0.08, "sine", 0.025);
    this.tone(1320, 0.1, "sine", 0.018, 0.06);
  }

  success() {
    this.tone(392, 0.18, "sine", 0.026);
    this.tone(523, 0.22, "sine", 0.024, 0.1);
    this.tone(659, 0.28, "sine", 0.02, 0.2);
  }

  error() {
    this.tone(147, 0.22, "sawtooth", 0.018);
    this.tone(110, 0.26, "triangle", 0.016, 0.08);
  }

  door() {
    this.noise(0.3, 0.024);
    this.tone(196, 0.25, "triangle", 0.014, 0.06);
  }

  star() {
    [523, 659, 784, 1047].forEach((freq, index) => {
      this.tone(freq, 0.2, "sine", 0.018, index * 0.07);
    });
  }
}
