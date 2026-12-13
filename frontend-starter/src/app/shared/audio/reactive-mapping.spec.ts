import { expect, it } from 'vitest';
import { ReactiveMapping } from './reactive-mapping';
it('consumes an event only once and cancels waves on discontinuity', () => {
  const map = new ReactiveMapping();
  const features = { bass: 1, mid: 1, treble: 1, energy: 1, attack: 1, impactId: 1, impactStrength: 1 };
  map.update(features, 1, 0.02); expect(map.waveAge).toBe(0);
  map.update(features, 1, 0.02); expect(map.waveAge).toBe(0.02);
  map.update({ ...features, attack: 0 }, 1, 0.02); expect(map.waveStrength).toBe(0);
  map.update({ ...features, impactId: 2 }, 1, 0.02); expect(map.waveAge).toBe(0);
});
it('keeps phase continuous and audio contribution zero at zero intensity', () => {
  const map = new ReactiveMapping();
  map.update({ bass: 1, mid: 1, treble: 1, energy: 1, attack: 1 }, 0, 0.05);
  expect(map.phase).toBeCloseTo(0.05); expect(map.attack).toBe(0);
});
