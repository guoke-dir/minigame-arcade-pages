/**
 * Small Web Audio instrument. No samples, no network requests, no tracking.
 */

const state = {
  ctx: null,
  master: null,
  enabled: true,
  ambient: null,
};

function ensureContext() {
  if (!state.enabled) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!state.ctx) {
    state.ctx = new Ctx();
    state.master = state.ctx.createGain();
    state.master.gain.value = 0.16;
    state.master.connect(state.ctx.destination);
  }
  if (state.ctx.state === "suspended") {
    state.ctx.resume().catch(() => {});
  }
  return state.ctx;
}

function tone(freq, when, duration, gainValue, type = "sine", endFreq = freq) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), when + duration);
  }
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(gainValue, when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(gain);
  gain.connect(state.master);
  osc.start(when);
  osc.stop(when + duration + 0.03);
}

function noiseBurst(when, duration, gainValue, highpass = 900) {
  const ctx = ensureContext();
  if (!ctx) return;
  const frameCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount) ** 2;
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  filter.type = "highpass";
  filter.frequency.value = highpass;
  gain.gain.value = gainValue;
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(state.master);
  source.start(when);
}

export const audio = {
  enable() {
    ensureContext();
  },

  setEnabled(value) {
    state.enabled = Boolean(value);
    if (!state.enabled) {
      if (state.ctx) state.ctx.suspend().catch(() => {});
      return;
    }
    ensureContext();
  },

  ambientStart() {
    const ctx = ensureContext();
    if (!ctx || state.ambient) return;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = "sine";
    b.type = "sine";
    a.frequency.value = 55;
    b.frequency.value = 82.5;
    filter.type = "lowpass";
    filter.frequency.value = 260;
    gain.gain.value = 0.012;
    a.connect(filter);
    b.connect(filter);
    filter.connect(gain);
    gain.connect(state.master);
    a.start();
    b.start();
    state.ambient = { a, b, gain, filter };
  },

  ambientStop() {
    if (!state.ambient) return;
    const { a, b, gain } = state.ambient;
    try {
      a.stop();
      b.stop();
      gain.disconnect();
    } catch {
      // The context may already be suspended or closed.
    }
    state.ambient = null;
  },

  rotate(ringIndex = 0, direction = 1) {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = [196, 246.94, 293.66][ringIndex] ?? 220;
    tone(base * (direction > 0 ? 1 : 0.84), now, 0.12, 0.06, "triangle");
    noiseBurst(now, 0.045, 0.018, 1600);
  },

  bloom(index = 0) {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    tone(notes[index % notes.length], now, 0.55, 0.08, "sine");
    tone(notes[(index + 2) % notes.length] * 0.5, now + 0.03, 0.7, 0.035, "sine");
  },

  win() {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, index) => {
      tone(freq, now + index * 0.085, 0.7, 0.065, "sine");
    });
    tone(261.63, now, 1.4, 0.035, "triangle");
  },

  click() {
    const ctx = ensureContext();
    if (!ctx) return;
    noiseBurst(ctx.currentTime, 0.025, 0.012, 2200);
  },
};
