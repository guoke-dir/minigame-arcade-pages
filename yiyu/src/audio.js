/**
 * All audio is synthesized at runtime with Web Audio. No external recordings.
 */

export function createAudio() {
  let context = null;
  let master = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    if (!context) {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.58;
      master.connect(context.destination);
    }
    if (context.state === "suspended") context.resume().catch(() => {});
    return context;
  }

  function tone(frequency, duration, options = {}) {
    const ctx = ensure();
    if (!ctx) return;
    const {
      type = "sine",
      volume = 0.06,
      delay = 0,
      slide = 0,
      lowpass = 5000,
    } = options;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, frequency), start);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, frequency + slide), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  function noise(duration, volume = 0.03, lowpass = 900) {
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < length; index += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.86 + white * 0.14;
      channel[index] = last * (1 - index / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    unlock() {
      ensure();
    },
    setEnabled(value) {
      enabled = Boolean(value);
      if (master) master.gain.value = enabled ? 0.58 : 0;
    },
    isEnabled() {
      return enabled;
    },
    kick(perfect = false) {
      tone(perfect ? 620 : 430, 0.11, {
        type: "triangle",
        volume: perfect ? 0.09 : 0.06,
        slide: perfect ? 150 : 70,
        lowpass: 3200,
      });
      noise(0.06, perfect ? 0.03 : 0.02, 2200);
    },
    lantern(color = "gold", combo = 1) {
      const base = { coral: 523.25, gold: 659.25, jade: 587.33, plum: 783.99 }[color] ?? 659.25;
      tone(base, 0.7, { type: "sine", volume: 0.08, slide: 12 });
      tone(base * 1.5, 0.55, { type: "sine", volume: 0.04, delay: 0.035 });
      if (combo > 2) tone(base * 2, 0.42, { type: "triangle", volume: 0.025, delay: 0.08 });
    },
    drop() {
      tone(92, 0.28, { type: "sine", volume: 0.1, slide: -38, lowpass: 500 });
      noise(0.2, 0.04, 500);
    },
    clear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        tone(frequency, 0.6, { type: "sine", volume: 0.055, delay: index * 0.075 });
      });
    },
    fail() {
      [392, 329.63, 261.63].forEach((frequency, index) => {
        tone(frequency, 0.5, { type: "triangle", volume: 0.04, delay: index * 0.09 });
      });
    },
    ui() {
      tone(820, 0.035, { type: "square", volume: 0.018, lowpass: 1800 });
    },
    start() {
      tone(392, 0.18, { type: "triangle", volume: 0.05 });
      tone(587.33, 0.3, { type: "triangle", volume: 0.045, delay: 0.1 });
    },
  };
}
