import { clamp, smooth } from './audio-features';

export const REACTION_CONFIG = { silence: 0.001, wake: 0.002, warmup: 0.6, gap: 0.25, refractory: 0.15, release: 0.22, confirmation: 0.05, floor: 0.006 } as const;
/** Magnitudes, not byte FFT averages or physical power. No per-frame allocations. */
export class AudioReaction {
  readonly values = new Float32Array(4);
  readonly raw = new Float32Array(4);
  readonly high = new Float32Array(4).fill(0.1);
  readonly low = new Float32Array(4);
  private readonly counts = new Uint32Array(3);
  private previous = new Float32Array(0);
  private age = 0;
  private since = 0;
  private score = 0;
  private previousRms = 0;
  private awake = false;
  private gateTime = 0;
  private gain = 1;
  envelope = 0;
  strength = 0;
  eventId = 0;
  sensitivity = 1;
  reset(levels = true): void {
    this.previous.fill(0); this.age = 0; this.since = 0; this.score = 0;
    this.previousRms = 0; this.envelope = 0; this.strength = 0; this.awake = false; this.gateTime = 0;
    if (levels) { this.high.fill(0.1); this.low.fill(0); this.values.fill(0); }
  }
  update(db: Float32Array, wave: Float32Array, rate: number, dt: number): void {
    if (!Number.isFinite(dt) || dt < 0 || dt > REACTION_CONFIG.gap) { this.reset(false); dt = 0; }
    if (this.previous.length !== db.length) this.previous = new Float32Array(db.length);
    this.raw.fill(0);
    let energy = 0;
    for (const sample of wave) energy += Number.isFinite(sample) ? sample * sample : 0;
    const rms = Math.sqrt(energy / Math.max(1, wave.length));
    const crossing = this.awake ? rms < REACTION_CONFIG.silence : rms > REACTION_CONFIG.wake;
    this.gateTime = crossing ? this.gateTime + dt : 0;
    if (this.gateTime >= REACTION_CONFIG.confirmation) { this.awake = !this.awake; this.gateTime = 0; }
    let flux = 0;
    const counts = this.counts; counts.fill(0);
    for (let i = 0; i < db.length; i++) {
      const magnitude = Number.isFinite(db[i]) ? clamp(10 ** (db[i] / 20)) : 0;
      const hz = i * rate / Math.max(1, db.length * 2);
      if (hz >= 20 && hz < Math.min(12000, rate / 2)) {
        const band = hz < 250 ? 0 : hz < 2000 ? 1 : 2;
        this.raw[band] += magnitude; counts[band]++;
        flux += Math.max(0, magnitude - this.previous[i]) / Math.sqrt(1 + hz / 2000);
      }
      this.previous[i] = magnitude;
    }
    for (let i = 0; i < 3; i++) this.raw[i] /= Math.max(1, counts[i]);
    this.raw[3] = clamp(rms);
    flux /= Math.max(1, db.length);
    this.age += dt; this.since += dt;
    this.envelope *= Math.exp(-dt / REACTION_CONFIG.release);
    if (this.awake && this.age > REACTION_CONFIG.warmup && this.since >= REACTION_CONFIG.refractory && flux > Math.max(REACTION_CONFIG.floor, this.score * 3) && rms > this.previousRms * 1.08 + 0.001) {
      this.strength = clamp(flux / Math.max(REACTION_CONFIG.floor * 4, this.score * 6));
      this.envelope = Math.max(this.envelope, this.strength); this.eventId++; this.since = 0;
    }
    this.score += (flux - this.score) * (1 - Math.exp(-dt / 1.5));
    this.previousRms = rms;
    this.gain += ((Number.isFinite(this.sensitivity) ? Math.min(2, Math.max(0.5, this.sensitivity)) : 1) - this.gain) * (1 - Math.exp(-dt / 0.3));
    for (let i = 0; i < 4; i++) {
      const value = this.raw[i];
      if (this.awake && rms >= REACTION_CONFIG.silence) {
        this.high[i] += (value - this.high[i]) * (1 - Math.exp(-dt / (value > this.high[i] ? 1 : 6)));
        this.low[i] += (value * 0.2 - this.low[i]) * (1 - Math.exp(-dt / 6));
      }
      const target = this.awake ? clamp((value - this.low[i]) / Math.max(0.02, this.high[i] * 1.4 - this.low[i])) * this.gain : 0;
      this.values[i] = smooth(this.values[i], clamp(target), dt);
    }
  }
}
