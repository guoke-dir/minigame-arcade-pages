export class Sound {
  constructor(muted = false) {
    this.muted = Boolean(muted);
    this.context = null;
    this.master = null;
    this.ambient = null;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.52;
    this.master.connect(this.context.destination);
    this.startAmbience();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.52, this.context.currentTime, 0.06);
    }
  }

  startAmbience() {
    if (!this.context || this.ambient) return;
    const ctx = this.context;
    const seconds = 2;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let value = 0;
    for (let index = 0; index < data.length; index += 1) {
      value = value * 0.985 + (Math.random() * 2 - 1) * 0.015;
      data[index] = value;
    }
    this.noiseBuffer = buffer;

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 360;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    noise.connect(filter).connect(gain).connect(this.master);
    noise.start();

    const hum = ctx.createOscillator();
    hum.type = "sine";
    hum.frequency.value = 51;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.012;
    hum.connect(humGain).connect(this.master);
    hum.start();
    this.ambient = { noise, gain, hum, humGain };
  }

  tone({ frequency = 440, endFrequency = frequency, duration = 0.12, type = "sine", volume = 0.08, delay = 0 }) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  noiseBurst({ duration = 0.12, volume = 0.035, frequency = 1200 }) {
    if (!this.context || !this.noiseBuffer || this.muted) return;
    const ctx = this.context;
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
    source.stop(start + duration);
  }

  play(kind) {
    if (!this.context || this.muted) return;
    if (kind === "beacon") {
      this.tone({ frequency: 190, endFrequency: 92, duration: 0.2, type: "triangle", volume: 0.12 });
      this.tone({ frequency: 420, endFrequency: 690, duration: 0.18, type: "sine", volume: 0.055, delay: 0.08 });
    } else if (kind === "harvest") {
      this.tone({ frequency: 740, endFrequency: 990, duration: 0.06, type: "triangle", volume: 0.035 });
      this.noiseBurst({ duration: 0.045, volume: 0.018, frequency: 2400 });
    } else if (kind === "delivery") {
      this.tone({ frequency: 660, endFrequency: 820, duration: 0.08, type: "sine", volume: 0.055 });
      this.tone({ frequency: 990, endFrequency: 1170, duration: 0.08, type: "sine", volume: 0.035, delay: 0.06 });
    } else if (kind === "probe") {
      this.noiseBurst({ duration: 0.34, volume: 0.028, frequency: 860 });
      this.tone({ frequency: 360, endFrequency: 920, duration: 0.34, type: "sine", volume: 0.04 });
    } else if (kind === "turret") {
      this.tone({ frequency: 150, endFrequency: 96, duration: 0.16, type: "square", volume: 0.06 });
      this.tone({ frequency: 640, endFrequency: 880, duration: 0.1, type: "triangle", volume: 0.035, delay: 0.08 });
    } else if (kind === "shot") {
      this.tone({ frequency: 1180, endFrequency: 420, duration: 0.07, type: "square", volume: 0.026 });
      this.noiseBurst({ duration: 0.05, volume: 0.02, frequency: 2100 });
    } else if (kind === "wasp") {
      this.tone({ frequency: 210, endFrequency: 340, duration: 0.12, type: "sawtooth", volume: 0.018 });
      this.tone({ frequency: 520, endFrequency: 610, duration: 0.13, type: "triangle", volume: 0.026, delay: 0.08 });
      this.noiseBurst({ duration: 0.1, volume: 0.013, frequency: 1800 });
    } else if (kind === "command") {
      this.tone({ frequency: 490, endFrequency: 740, duration: 0.07, type: "triangle", volume: 0.035 });
      this.tone({ frequency: 980, endFrequency: 1180, duration: 0.06, type: "sine", volume: 0.022, delay: 0.07 });
    } else if (kind === "phase") {
      this.tone({ frequency: 118, endFrequency: 64, duration: 0.32, type: "sawtooth", volume: 0.042 });
      this.tone({ frequency: 236, endFrequency: 148, duration: 0.26, type: "triangle", volume: 0.03, delay: 0.07 });
      this.noiseBurst({ duration: 0.3, volume: 0.025, frequency: 480 });
    } else if (kind === "sting") {
      this.tone({ frequency: 1320, endFrequency: 760, duration: 0.055, type: "triangle", volume: 0.022 });
      this.noiseBurst({ duration: 0.035, volume: 0.014, frequency: 2800 });
    } else if (kind === "hit") {
      this.noiseBurst({ duration: 0.1, volume: 0.03, frequency: 620 });
      this.tone({ frequency: 230, endFrequency: 130, duration: 0.08, type: "triangle", volume: 0.03 });
    } else if (kind === "spit") {
      this.noiseBurst({ duration: 0.12, volume: 0.022, frequency: 1500 });
      this.tone({ frequency: 390, endFrequency: 170, duration: 0.14, type: "sawtooth", volume: 0.025 });
    } else if (kind === "burrow") {
      this.noiseBurst({ duration: 0.28, volume: 0.026, frequency: 300 });
      this.tone({ frequency: 120, endFrequency: 58, duration: 0.3, type: "triangle", volume: 0.035 });
    } else if (kind === "alarm") {
      this.tone({ frequency: 330, endFrequency: 250, duration: 0.18, type: "square", volume: 0.035 });
      this.tone({ frequency: 440, endFrequency: 310, duration: 0.16, type: "square", volume: 0.03, delay: 0.2 });
    } else if (kind === "theft") {
      this.tone({ frequency: 420, endFrequency: 160, duration: 0.2, type: "sawtooth", volume: 0.035 });
      this.noiseBurst({ duration: 0.12, volume: 0.018, frequency: 900 });
    } else if (kind === "loss") {
      this.tone({ frequency: 190, endFrequency: 72, duration: 0.34, type: "triangle", volume: 0.06 });
      this.noiseBurst({ duration: 0.22, volume: 0.026, frequency: 420 });
    } else if (kind === "victory") {
      [392, 494, 660].forEach((frequency, index) => {
        this.tone({ frequency, endFrequency: frequency * 1.04, duration: 0.24, type: "triangle", volume: 0.045, delay: index * 0.1 });
      });
    } else if (kind === "reveal") {
      [392, 494, 587, 784].forEach((frequency, index) => {
        this.tone({ frequency, endFrequency: frequency * 1.02, duration: 0.38, type: "triangle", volume: 0.045, delay: index * 0.09 });
      });
      this.noiseBurst({ duration: 0.6, volume: 0.022, frequency: 1400 });
    } else if (kind === "rejected") {
      this.tone({ frequency: 150, endFrequency: 88, duration: 0.16, type: "square", volume: 0.035 });
    } else if (kind === "ui") {
      this.tone({ frequency: 520, endFrequency: 590, duration: 0.045, type: "triangle", volume: 0.03 });
    } else if (kind === "pause") {
      this.tone({ frequency: 280, endFrequency: 210, duration: 0.14, type: "sine", volume: 0.012 });
    }
  }
}
