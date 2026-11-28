// 合成音效，不依赖外部音频文件，避免素材授权问题和额外加载。
export class SoundKit {
  constructor(enabled = true, volume = 0.65) {
    this.enabled = Boolean(enabled);
    this.volume = Math.min(1, Math.max(0, Number(volume) || 0));
    this.context = null;
    this.master = null;
    this.ambience = null;
    this.suspendedByLifecycle = false;
  }

  level() {
    return this.enabled ? this.volume * 0.18 : 0;
  }

  updateMaster() {
    if (!this.master) return;
    this.master.gain.setTargetAtTime(
      this.level(),
      this.context.currentTime,
      0.045,
    );
  }

  init() {
    if (this.context) {
      if (this.context.state === "suspended") {
        this.context.resume().catch(() => {});
      }
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = this.level();
    this.master.connect(this.context.destination);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this.updateMaster();
    if (!this.enabled) this.stopAmbience();
  }

  setVolume(volume) {
    this.volume = Math.min(1, Math.max(0, Number(volume) || 0));
    this.updateMaster();
  }

  suspend() {
    if (!this.context || this.context.state !== "running") return;
    this.suspendedByLifecycle = true;
    this.stopAmbience();
    this.context.suspend().catch(() => {});
  }

  resume() {
    if (!this.context) return;
    const wasSuspended = this.suspendedByLifecycle;
    this.context
      .resume()
      .then(() => {
        if (wasSuspended && this.enabled) this.startAmbience();
      })
      .catch(() => {});
    this.suspendedByLifecycle = false;
  }

  tone(frequency, duration = 0.12, type = "sine", volume = 0.22, delay = 0) {
    if (!this.enabled || !this.context) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  noise(duration = 0.14, volume = 0.16, cutoff = 1200) {
    if (!this.enabled || !this.context) return;
    const frames = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, frames, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < frames; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / frames);
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.value = volume;
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
  }

  click() {
    this.tone(520, 0.045, "square", 0.1);
  }

  ring() {
    this.tone(440, 0.18, "sine", 0.2);
    this.tone(554, 0.18, "sine", 0.18, 0.22);
    this.tone(440, 0.18, "sine", 0.2, 0.44);
  }

  connect() {
    this.noise(0.055, 0.12, 1600);
    this.tone(310, 0.07, "square", 0.12, 0.02);
    this.tone(620, 0.08, "sine", 0.16, 0.08);
  }

  fail() {
    this.noise(0.12, 0.16, 900);
    this.tone(180, 0.22, "sawtooth", 0.12, 0.02);
    this.tone(120, 0.28, "sine", 0.15, 0.12);
  }

  dawn() {
    [392, 494, 587, 784].forEach((frequency, index) => {
      this.tone(frequency, 0.8, "sine", 0.14, index * 0.14);
    });
  }

  startAmbience() {
    if (!this.enabled || !this.context || this.ambience) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = 53;
    filter.type = "lowpass";
    filter.frequency.value = 170;
    gain.gain.value = 0.028;
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    oscillator.start();
    this.ambience = { oscillator, gain };
  }

  stopAmbience() {
    if (!this.ambience) return;
    try {
      this.ambience.oscillator.stop();
    } catch {
      // 已经停止时忽略。
    }
    this.ambience = null;
  }
}
