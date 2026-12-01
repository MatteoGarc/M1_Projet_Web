import { expect, it } from 'vitest';
import { Renderer } from 'interactive-shader-format';

it('evaluates ISF pass dimensions with canvas sizes, uniforms and math functions', () => {
  // Exercise the real renderer method without requiring a GPU context.
  const renderer = Object.create(Renderer.prototype);
  renderer.uniforms = { scale: { value: 0.5 } };
  const destination = { width: 1920, height: 1080 };
  expect(renderer.evaluateSize(destination, '$WIDTH * $scale')).toBe(960);
  expect(renderer.evaluateSize(destination, 'floor($HEIGHT / 7)')).toBe(154);
  expect(renderer.evaluateSize(destination, 'max(1, $WIDTH / 4)')).toBe(480);
  expect(renderer.evaluateSize(destination, 512)).toBe(512);
  expect(renderer.evaluateSize({ offsetWidth: 800, offsetHeight: 600 }, '$HEIGHT / 2')).toBe(300);
});
