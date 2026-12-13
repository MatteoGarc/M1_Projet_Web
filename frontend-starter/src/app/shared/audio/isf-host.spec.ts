import { expect, it } from 'vitest';
import { isfHostSource, packAudioTexture } from './isf-host';
import { ISF_CATALOG } from './isf-catalog';
it('provides centered silence and bounded spectrum in reusable one-row textures', () => {
  const values = new Uint8Array([0,128,255]); const pixels = new Uint8ClampedArray(12);
  packAudioTexture(values,pixels,true,0);
  expect([...pixels]).toEqual([128,128,128,255,128,128,128,255,128,128,128,255]);
  packAudioTexture(values,pixels,false,1);
  expect([...pixels]).toEqual([0,0,0,255,128,128,128,255,255,255,255,255]);
});
it('adapts only audio declarations and preserves catalogue metadata and shader bodies', () => {
  for (const shader of ISF_CATALOG) {
    const source = isfHostSource(shader.source);
    expect(source).not.toContain('"TYPE":"audio');
    expect(source).toContain('"TYPE":"image"');
    expect(source).toContain('void main()');
    expect(source).toContain('"ISFVSN":"2"');
  }
});
