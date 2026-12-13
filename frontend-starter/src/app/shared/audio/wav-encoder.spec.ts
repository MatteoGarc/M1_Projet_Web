import { describe, expect, it, vi } from 'vitest';
import { readBytes } from '../testing/read-blob';
import { encodeWav, wavSize } from './wav-encoder';

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

describe('encodeWav', () => {
  it('écrit un en-tête RIFF/WAVE PCM 16 bits correct et des échantillons entrelacés', async () => {
    const left = new Float32Array([0, 1, -1, 0.5]);
    const right = new Float32Array([0, -1, 1, -0.5]);
    const progress = vi.fn();

    const blob = await encodeWav({ sampleRate: 44_100, channels: [left, right] }, progress);

    expect(blob.type).toBe('audio/wav');
    const bytes = await readBytes(blob);
    const view = new DataView(bytes.buffer);
    expect(bytes.length).toBe(wavSize(4, 2));
    expect(ascii(bytes, 0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(bytes.length - 8);
    expect(ascii(bytes, 8, 8)).toBe('WAVEfmt ');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // stéréo
    expect(view.getUint32(24, true)).toBe(44_100);
    expect(view.getUint32(28, true)).toBe(44_100 * 2 * 2);
    expect(view.getUint16(32, true)).toBe(4);
    expect(view.getUint16(34, true)).toBe(16);
    expect(ascii(bytes, 36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(16);

    // Gauche, droite, gauche, droite… ; -1 → -32768 et 1 → 32767.
    const samples = Array.from({ length: 8 }, (_, i) => view.getInt16(44 + i * 2, true));
    expect(samples).toEqual([0, 0, 32767, -32768, -32768, 32767, 16383, -16384]);
    expect(progress).toHaveBeenLastCalledWith(100);
  });

  it('accepte le mono, ne garde que deux canaux au-delà, et limite les valeurs hors de [-1, 1]', async () => {
    const mono = await readBytes(await encodeWav({ sampleRate: 8000, channels: [new Float32Array([2, -3])] }));
    const monoView = new DataView(mono.buffer);
    expect(monoView.getUint16(22, true)).toBe(1);
    expect([monoView.getInt16(44, true), monoView.getInt16(46, true)]).toEqual([32767, -32768]);

    const surround = Array.from({ length: 6 }, () => new Float32Array(10));
    const six = await readBytes(await encodeWav({ sampleRate: 8000, channels: surround }));
    expect(new DataView(six.buffer).getUint16(22, true)).toBe(2);
  });

  it('refuse un son vide et s’arrête si l’export est annulé', async () => {
    await expect(encodeWav({ sampleRate: 8000, channels: [] })).rejects.toThrow('Son vide');
    const controller = new AbortController();
    controller.abort();
    await expect(
      encodeWav({ sampleRate: 8000, channels: [new Float32Array(10)] }, undefined, controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
