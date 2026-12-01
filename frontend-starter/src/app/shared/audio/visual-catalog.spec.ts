import { expect, it } from 'vitest';
import { readFavorites, VISUAL_CATALOG } from './visual-catalog';
import { ISF_CATALOG } from './isf-catalog';
it('has 17 Butterchurn presets and 8 ISF scenes with stable unique identities', () => {
 expect(VISUAL_CATALOG.filter(e => e.mode === 'butterchurn')).toHaveLength(17);
 expect(ISF_CATALOG).toHaveLength(8);
 expect(new Set(VISUAL_CATALOG.map(e => e.id)).size).toBe(25);
 for (const entry of VISUAL_CATALOG) { expect(['calme','energique']).toContain(entry.mood); expect(entry.preview).toMatch(/\.jpg$/); }
});
it('validates favorites, rejects unknown IDs and survives unavailable storage', () => {
 expect(readFavorites({getItem:()=>JSON.stringify(['butter-2','butter-2','isf-7','unknown',42])})).toEqual(['butter-2','isf-7']);
 for (const value of ['null','{}','invalid']) expect(readFavorites({getItem:()=>value})).toEqual([]);
 expect(readFavorites({getItem:()=>{throw Error('disabled');}})).toEqual([]);
});
it('declares bounded audio inputs and original single pass sources for all scenes', () => {
 for (const entry of ISF_CATALOG) {
  expect(entry.source).toContain('void main()'); expect(entry.source).toContain('"ISFVSN":"2"');
  expect(entry.source).toContain('"NAME":"spectrum"'); expect(entry.source).toContain('MIT');
 }
});
