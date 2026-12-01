import { expect, it, vi } from 'vitest';
import { RendererSlot } from './renderer-slot';
import { VisualRenderer } from './visual-renderer';
const renderer = (): VisualRenderer => ({ resize:vi.fn(),render:vi.fn(),destroy:vi.fn() });
it('disposes of a selection that resolves after a newer selection', async () => {
  const slot = new RendererSlot();
  let resolve!: (value: VisualRenderer)=>void;
  const first=slot.replace(()=>new Promise((done)=>{resolve=done;}));
  const next=renderer(); await slot.replace(async()=>next);
  const stale=renderer(); resolve(stale);
  expect(await first).toBe(false); expect(stale.destroy).toHaveBeenCalledOnce(); expect(slot.current).toBe(next);
});
it('destroys a renderer created after page destruction and releases an active instance', async () => {
  const slot=new RendererSlot(); const active=renderer(); await slot.replace(async()=>active);
  let resolve!: (value: VisualRenderer)=>void;
  const pending=slot.replace(()=>new Promise((done)=>{resolve=done;}));
  expect(active.destroy).toHaveBeenCalledOnce(); slot.clear();
  const stale=renderer(); resolve(stale); await pending;
  expect(stale.destroy).toHaveBeenCalledOnce(); expect(slot.current).toBeUndefined();
});
