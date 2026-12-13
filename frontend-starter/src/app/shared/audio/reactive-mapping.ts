import { AudioFeatures, clamp } from './audio-features';

/** Each event starts one travelling wave; repeated render frames only advance it. */
export class ReactiveMapping {
  phase = 0;
  waveAge = 1;
  waveStrength = 0;
  attack = 0;
  private lastId = 0;
  update(features: AudioFeatures, intensity: number, delta: number): void {
    const dt = Number.isFinite(delta) ? Math.min(0.1, Math.max(0, delta)) : 0;
    const amount = clamp(intensity);
    this.phase += dt * (1 + clamp(features.mid) * amount * 0.5);
    this.waveAge = Math.min(1, this.waveAge + dt);
    if (!features.attack) { this.waveStrength = 0; this.waveAge = 1; }
    const id = features.impactId ?? 0;
    if (Number.isSafeInteger(id) && id > this.lastId) {
      this.lastId = id;
      if ((features.attack ?? 0) > 0) { this.waveAge = 0; this.waveStrength = clamp(features.impactStrength ?? 0); }
    }
    this.attack = clamp(features.attack ?? 0) * amount;
  }
}
