import { InjectionToken } from '@angular/core';
import { ReactiveRenderer } from './reactive-renderer';
import { VisualRenderer } from './visual-renderer';
export const REACTIVE_RENDERER = new InjectionToken<(canvas: HTMLCanvasElement) => VisualRenderer>('Reactive renderer', {
  providedIn: 'root', factory: () => (canvas) => new ReactiveRenderer(canvas),
});
