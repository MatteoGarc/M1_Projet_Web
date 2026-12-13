export interface AudioFeatures { attack?: number; impactId?: number; impactStrength?: number; bass: number; mid: number; treble: number; energy: number; }
export const silentFeatures = (): AudioFeatures => ({ bass: 0, mid: 0, treble: 0, energy: 0 });
export const clamp = (value: number): number => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
export function band(spectrum: Uint8Array, sampleRate: number, fftSize: number, low: number, high: number): number {
  const first = Math.max(0, Math.ceil(low * fftSize / sampleRate));
  const end = Math.min(spectrum.length, Math.ceil(Math.min(high, sampleRate / 2) * fftSize / sampleRate));
  let sum = 0;
  for (let i = first; i < end; i++) sum += spectrum[i] / 255;
  return end > first ? clamp(sum / (end - first)) : 0;
}
export function rms(wave: Uint8Array): number {
  let sum = 0;
  for (const value of wave) sum += ((value - 128) / 128) ** 2;
  return wave.length ? clamp(Math.sqrt(sum / wave.length) * 2) : 0;
}
export function smooth(previous: number, target: number, delta: number): number {
  const duration = target > previous ? 0.06 : 0.35;
  return clamp(previous + (target - previous) * (1 - Math.exp(-Math.max(0, delta) / duration)));
}
