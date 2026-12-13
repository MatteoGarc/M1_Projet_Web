import { AudioFeatures } from './audio-features';
export interface VisualRenderer {
  resize(width: number, height: number): void;
  render(time: number, delta: number, features: AudioFeatures, intensity: number): void;
  destroy(): void;
}
export type VisualMode = 'off' | 'reactive' | 'butterchurn' | 'isf';
