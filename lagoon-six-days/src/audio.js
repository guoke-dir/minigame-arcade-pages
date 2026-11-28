let context = null;
let enabled = true;

function ensureContext() {
  if (!enabled) return null;
  if (!context) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

function tone(frequency, duration = 0.12, volume = 0.05, type = "sine", delay = 0) {
  const audio = ensureContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function setSound(value) {
  enabled = Boolean(value);
  if (!enabled && context) context.suspend().catch(() => {});
  if (enabled && context) context.resume().catch(() => {});
}

export function pluck(tide = 2) {
  const notes = [196, 220, 247, 294, 330, 392];
  tone(notes[Math.max(0, Math.min(5, tide))], 0.16, 0.035, "sine");
}

export function tap() {
  tone(520, 0.045, 0.018, "triangle");
}

export function splash() {
  const audio = ensureContext();
  if (!audio) return;
  const buffer = audio.createBuffer(1, audio.sampleRate * 0.28, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) {
    const envelope = Math.sin((index / data.length) * Math.PI);
    data[index] = (Math.random() * 2 - 1) * envelope * 0.12;
  }
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  gain.gain.value = 0.24;
  source.buffer = buffer;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
}

export function win(stars = 1) {
  const root = stars >= 3 ? 392 : stars === 2 ? 349.23 : 329.63;
  [0, 0.12, 0.24].forEach((delay, index) => {
    tone(root * Math.pow(1.25, index), 0.34, 0.045, "sine", delay);
  });
}

export function warn() {
  tone(155, 0.16, 0.03, "triangle");
  tone(138, 0.2, 0.025, "triangle", 0.1);
}
