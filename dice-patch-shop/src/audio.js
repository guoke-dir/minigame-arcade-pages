export class Soundboard {
  constructor() {
    this.context = null;
    this.enabled = true;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.enabled) {
      this.ensure();
    }
  }

  ensure() {
    if (!this.enabled) {
      return null;
    }
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) {
        return null;
      }
      this.context = new AudioContext();
    }
    if (this.context.state === "suspended") {
      this.context.resume();
    }
    return this.context;
  }

  tone(frequency, duration, type = "sine", volume = 0.045, delay = 0) {
    const context = this.ensure();
    if (!context) {
      return;
    }
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  click() {
    this.tone(520, 0.06, "triangle", 0.03);
  }

  place() {
    this.tone(300, 0.06, "square", 0.025);
    this.tone(450, 0.09, "sine", 0.035, 0.03);
  }

  clear(combo = 1) {
    const base = combo > 1 ? 520 : 440;
    [0, 0.07, 0.14].forEach((delay, index) => {
      this.tone(base * (1 + index * 0.22), 0.16, "triangle", 0.04, delay);
    });
    if (combo > 1) {
      this.tone(880, 0.22, "sine", 0.05, 0.1);
    }
  }

  reroll() {
    this.tone(240, 0.07, "sawtooth", 0.02);
    this.tone(360, 0.07, "sawtooth", 0.02, 0.05);
    this.tone(520, 0.08, "triangle", 0.025, 0.1);
  }

  win() {
    [392, 523, 659, 784].forEach((frequency, index) => {
      this.tone(frequency, 0.28, "triangle", 0.045, index * 0.09);
    });
  }

  fail() {
    this.tone(220, 0.2, "sine", 0.04);
    this.tone(164, 0.32, "sine", 0.035, 0.12);
  }

  upgrade() {
    [660, 880, 1100].forEach((frequency, index) => {
      this.tone(frequency, 0.18, "sine", 0.03, index * 0.06);
    });
  }
}
