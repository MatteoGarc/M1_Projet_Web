import { expect, it } from 'vitest';
import { AudioReaction } from './audio-reaction';
it('keeps silence finite and does not detect attacks', () => {
  const state = new AudioReaction();
  const db = new Float32Array(128).fill(-Infinity), wave = new Float32Array(256);
  for (let i = 0; i < 600; i++) state.update(db, wave, 48000, 1 / 60);
  expect([...state.values]).toEqual([0, 0, 0, 0]); expect(state.eventId).toBe(0);
});
it('detects an isolated rise after warmup and resets on a gap', () => {
  const state = new AudioReaction();
  const db = new Float32Array(128).fill(-80), wave = new Float32Array(256).fill(0.01);
  for (let i = 0; i < 120; i++) state.update(db, wave, 48000, 1 / 60);
  db.fill(-10); wave.fill(0.5); state.update(db, wave, 48000, 1 / 60);
  expect(state.eventId).toBe(1); expect(state.envelope).toBeGreaterThan(0);
  for (let i = 0; i < 60; i++) state.update(db, wave, 48000, 1 / 60);
  expect(state.eventId).toBe(1);
  state.update(db, wave, 48000, 2); expect(state.envelope).toBe(0);
  expect([...state.values].every(v => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true);
});
it('confirms silence and wake transitions and freezes learning under the floor', () => {
  const state = new AudioReaction();
  const db = new Float32Array(128).fill(-20), wave = new Float32Array(256).fill(0.1);
  state.update(db, wave, 48000, 0.02); expect(state.values[3]).toBe(0);
  state.update(db, wave, 48000, 0.04); expect(state.values[3]).toBeGreaterThan(0);
  const high = [...state.high]; wave.fill(0);
  state.update(db, wave, 48000, 0.02); expect([...state.high]).toEqual(high);
  for (let i = 0; i < 120; i++) state.update(db, wave, 48000, 1 / 60);
  expect(state.values[3]).toBeLessThan(0.01); expect(state.eventId).toBe(0);
});
it.each([44100, 48000, 96000])('bounds extraction at %s Hz with invalid bins', rate => {
  const state = new AudioReaction();
  const db = new Float32Array(512).fill(NaN), wave = new Float32Array(1024).fill(0.1);
  for (let i = 0; i < 120; i++) state.update(db, wave, rate, 1 / 60);
  expect([...state.values].every(Number.isFinite)).toBe(true);
  expect([...state.raw].slice(0, 3)).toEqual([0, 0, 0]); expect(state.eventId).toBe(0);
});
