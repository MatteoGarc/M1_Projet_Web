import { VisualRenderer } from './visual-renderer';

/** Async selections may finish out of order; stale instances must never take ownership. */
export class RendererSlot {
  current?: VisualRenderer;
  private generation = 0;
  async replace(create: () => Promise<VisualRenderer>): Promise<boolean> {
    const generation = ++this.generation;
    this.current?.destroy(); this.current = undefined;
    const renderer = await create();
    if (generation !== this.generation) { renderer.destroy(); return false; }
    this.current = renderer; return true;
  }
  clear(): void { this.generation++; this.current?.destroy(); this.current = undefined; }
}
