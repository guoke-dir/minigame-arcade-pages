const SOUND_KEY = "shanhai-post.sound.v1";
let context = null;
let muted = readMuted();

function readMuted() {
  try {
    return globalThis.localStorage?.getItem(SOUND_KEY) === "off";
  } catch {
    return false;
  }
}

function saveMuted() {
  try {
    globalThis.localStorage?.setItem(SOUND_KEY, muted ? "off" : "on");
  } catch {
    // Sound preference is optional; storage may be unavailable in private mode.
  }
}

function audioContext() {
  if (muted) return null;
  const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!context) context = new AudioCtor();
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

function tone({
  frequency,
  endFrequency = frequency,
  duration = 0.12,
  type = "sine",
  volume = 0.025,
  delay = 0,
}) {
  const audio = audioContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(
    Math.max(40, endFrequency),
    start + duration,
  );
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function noise({ duration = 0.11, volume = 0.018, delay = 0, frequency = 900 }) {
  const audio = audioContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const length = Math.max(1, Math.floor(audio.sampleRate * duration));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  }
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 0.8;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(start);
}

export function soundMuted() {
  return muted;
}

export function toggleSound() {
  muted = !muted;
  saveMuted();
  if (!muted) playSound("tap");
  return muted;
}

export function playSound(name) {
  if (muted) return;
  switch (name) {
    case "tap":
      tone({ frequency: 470, endFrequency: 570, duration: 0.055, volume: 0.012 });
      break;
    case "build":
      noise({ duration: 0.13, volume: 0.022, frequency: 520 });
      tone({ frequency: 150, endFrequency: 82, duration: 0.2, type: "triangle", volume: 0.035 });
      tone({ frequency: 740, endFrequency: 620, duration: 0.07, type: "square", volume: 0.009, delay: 0.04 });
      break;
    case "repair":
      tone({ frequency: 680, endFrequency: 520, duration: 0.07, type: "square", volume: 0.012 });
      tone({ frequency: 560, endFrequency: 430, duration: 0.08, type: "square", volume: 0.011, delay: 0.11 });
      break;
    case "accept":
      tone({ frequency: 430, endFrequency: 520, duration: 0.09, type: "triangle", volume: 0.018 });
      tone({ frequency: 640, endFrequency: 720, duration: 0.1, type: "triangle", volume: 0.014, delay: 0.08 });
      break;
    case "paper":
      noise({ duration: 0.08, volume: 0.009, frequency: 2100 });
      break;
    case "choose":
      tone({ frequency: 520, endFrequency: 690, duration: 0.11, type: "sine", volume: 0.016 });
      break;
    case "warn":
      tone({ frequency: 190, endFrequency: 115, duration: 0.24, type: "sawtooth", volume: 0.021 });
      break;
    case "arrive":
      tone({ frequency: 620, endFrequency: 780, duration: 0.12, type: "sine", volume: 0.02 });
      tone({ frequency: 880, endFrequency: 990, duration: 0.16, type: "sine", volume: 0.016, delay: 0.1 });
      break;
    case "endday":
      tone({ frequency: 320, endFrequency: 260, duration: 0.22, type: "triangle", volume: 0.015 });
      break;
    default:
      tone({ frequency: 400, duration: 0.06, volume: 0.009 });
  }
}

export function vibrate(pattern = 10) {
  try {
    globalThis.navigator?.vibrate?.(pattern);
  } catch {
    // Vibration is optional.
  }
}
