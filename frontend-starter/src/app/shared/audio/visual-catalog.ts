import { BUTTER_NAMES } from './butter-catalog';
import { ISF_CATALOG } from './isf-catalog';
export interface VisualEntry { id: string; mode: 'butterchurn' | 'isf'; index: number; name: string; mood: 'calme' | 'energique'; preview: string; }
export const VISUAL_CATALOG: VisualEntry[] = [
  ...BUTTER_NAMES.map((name, index): VisualEntry => ({ id: `butter-${index}`, mode: 'butterchurn', index, name, mood: [0,2,3,4,5,7,9].includes(index) ? 'calme' : 'energique', preview: `visualizers/previews/butter-${index}.jpg` })),
  ...ISF_CATALOG.map(({name}, index): VisualEntry => ({ id: `isf-${index}`, mode: 'isf', index, name, mood: [0,1,4,5].includes(index) ? 'calme' : 'energique', preview: `visualizers/previews/isf-${index}.jpg` })),
];
export function readFavorites(storage: Pick<Storage, 'getItem'>): string[] {
  try { const values: unknown = JSON.parse(storage.getItem('gpc-visual-favorites') ?? '[]');
    return Array.isArray(values) ? [...new Set(values.filter((id): id is string => typeof id === 'string' && VISUAL_CATALOG.some(entry => entry.id === id)))] : [];
  } catch { return []; }
}
