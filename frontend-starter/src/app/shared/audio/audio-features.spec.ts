import { describe, expect, it } from 'vitest';
import { band, rms, smooth } from './audio-features';
describe('audio measures', () => {
  for (const rate of [44100, 48000, 96000]) {
    it(`maps frequencies rather than fixed indices at ${rate} Hz`, () => {
      const spectrum = new Uint8Array(1024);
      spectrum[Math.ceil(100 * 2048 / rate)] = 255;
      expect(band(spectrum, rate, 2048, 20, 250)).toBeGreaterThan(0);
      expect(band(spectrum, rate, 2048, 2000, 12000)).toBe(0);
    });
  }
  it('handles silence, empty inputs and high signal without nonfinite output', () => {
    expect(rms(new Uint8Array(2048).fill(128))).toBe(0);
    expect(rms(new Uint8Array())).toBe(0);
    expect(rms(new Uint8Array(32).fill(255))).toBe(1);
    expect(band(new Uint8Array(),48000,2048,20,250)).toBe(0);
  });
  it('has a frame-rate independent envelope with slower release', () => {
    let a=0, b=0;
    for(let i=0;i<30;i++) a=smooth(a,1,1/30);
    for(let i=0;i<60;i++) b=smooth(b,1,1/60);
    expect(a).toBeCloseTo(b,10);
    expect(smooth(0,1,0.1)).toBeGreaterThan(1-smooth(1,0,0.1));
    expect(smooth(1,0,10)).toBeCloseTo(0);
  });
});
