const HIGH = "high";
const PERFORMANCE = "performance";

function positiveNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

export function detectDeviceProfile(navigatorLike = globalThis.navigator, matchMediaLike = globalThis.matchMedia) {
  const memory = positiveNumber(navigatorLike?.deviceMemory);
  const cores = positiveNumber(navigatorLike?.hardwareConcurrency);
  const coarse = Boolean(matchMediaLike?.("(pointer: coarse)")?.matches);
  const reducedMotion = Boolean(matchMediaLike?.("(prefers-reduced-motion: reduce)")?.matches);
  const constrained = (memory > 0 && memory <= 4) || (cores > 0 && cores <= 4);
  return {
    quality: constrained ? PERFORMANCE : HIGH,
    dprCap: constrained ? 1.35 : 2,
    coarse,
    reducedMotion,
  };
}

export class AdaptiveQuality {
  constructor({
    quality = HIGH,
    warmupFrames = 45,
    sampleSize = 90,
    lowFps = 34,
    highFps = 52,
    lowHoldMs = 1800,
    highHoldMs = 7000,
    cooldownMs = 12000,
  } = {}) {
    this.quality = quality === PERFORMANCE ? PERFORMANCE : HIGH;
    this.warmupFrames = Math.max(4, warmupFrames);
    this.sampleSize = Math.max(this.warmupFrames, sampleSize);
    this.lowFrameMs = 1000 / Math.max(1, lowFps);
    this.highFrameMs = 1000 / Math.max(1, highFps);
    this.lowHoldMs = Math.max(0, lowHoldMs);
    this.highHoldMs = Math.max(0, highHoldMs);
    this.cooldownMs = Math.max(0, cooldownMs);
    this.frames = [];
    this.lowFor = 0;
    this.highFor = 0;
    this.elapsed = 0;
    this.lastChange = 0;
    this.averageFps = 60;
  }

  setQuality(quality) {
    const next = quality === PERFORMANCE ? PERFORMANCE : HIGH;
    if (next === this.quality) return false;
    this.quality = next;
    this.lowFor = 0;
    this.highFor = 0;
    this.lastChange = this.elapsed;
    return true;
  }

  sample(frameMs) {
    const ms = Math.min(250, Math.max(1, Number(frameMs) || 0));
    if (!ms) return this.quality;
    this.elapsed += ms;
    this.frames.push(ms);
    if (this.frames.length > this.sampleSize) this.frames.shift();
    if (this.frames.length < this.warmupFrames) return this.quality;

    const average = this.frames.reduce((sum, value) => sum + value, 0) / this.frames.length;
    this.averageFps = 1000 / Math.max(1, average);
    const cooling = this.elapsed - this.lastChange < this.cooldownMs;

    if (this.quality === HIGH) {
      this.lowFor = average > this.lowFrameMs ? this.lowFor + ms : Math.max(0, this.lowFor - ms * 1.5);
      if (!cooling && this.lowFor >= this.lowHoldMs) this.setQuality(PERFORMANCE);
    } else {
      this.highFor = average < this.highFrameMs ? this.highFor + ms : 0;
      if (!cooling && this.highFor >= this.highHoldMs) this.setQuality(HIGH);
    }
    return this.quality;
  }

  reset() {
    this.frames.length = 0;
    this.lowFor = 0;
    this.highFor = 0;
  }

  snapshot() {
    return {
      quality: this.quality,
      averageFps: Math.round(this.averageFps),
      sampleCount: this.frames.length,
    };
  }
}

export { HIGH as HIGH_QUALITY, PERFORMANCE as PERFORMANCE_QUALITY };
