import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeAudioBuffer } from '../testing/fake-web-audio';
import { readBytes } from '../testing/read-blob';
import { convertAudio } from './convert-audio';

/**
 * `convertAudio` enchaîne le décodage (Web Audio, simulé ici) et un
 * encodeur réel (lamejs pour le MP3, `encodeWav` pour le WAV).
 */
describe('convertAudio', () => {
  /**
   * jsdom ne fournit ni `OfflineAudioContext`, ni `Blob.arrayBuffer()`.
   * (Son `DOMException` n'hérite pas d'`Error` : l'échec est donc passé à part.)
   */
  function stubDecoder(decoded: AudioBuffer, failure?: unknown) {
    const contexts: unknown[][] = [];
    const decode = vi.fn(async () => {
      if (failure) throw failure;
      return decoded;
    });
    vi.stubGlobal(
      'OfflineAudioContext',
      class {
        constructor(...args: unknown[]) {
          contexts.push(args);
        }
        decodeAudioData = decode;
      },
    );
    return { contexts, decode };
  }
  const source = { arrayBuffer: async () => new ArrayBuffer(16) } as Blob;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('décode à 44,1 kHz puis encode en WAV, en signalant les étapes et la progression', async () => {
    const { contexts } = stubDecoder(fakeAudioBuffer(0.1, 44_100, 2));
    const stages: string[] = [];
    const progress = vi.fn();

    const blob = await convertAudio(source, 'wav', { onStage: (stage) => stages.push(stage), onProgress: progress });

    expect(contexts).toEqual([[2, 1, 44_100]]);
    expect(stages).toEqual(['decoding', 'encoding']);
    expect(progress).toHaveBeenNthCalledWith(1, 0);
    expect(progress).toHaveBeenLastCalledWith(100);
    expect(blob.type).toBe('audio/wav');
    expect((await readBytes(blob)).length).toBe(44 + 4410 * 2 * 2);
  });

  it('encode en MP3 avec lamejs', async () => {
    stubDecoder(fakeAudioBuffer(0.2, 44_100, 1));
    const blob = await convertAudio(source, 'mp3');
    const bytes = await readBytes(blob);
    expect(blob.type).toBe('audio/mpeg');
    expect(bytes[0]).toBe(0xff);
  });

  it('propage l’erreur de décodage du navigateur', async () => {
    stubDecoder(fakeAudioBuffer(0.1), new DOMException('Format inconnu', 'EncodingError'));
    await expect(convertAudio(source, 'wav')).rejects.toMatchObject({ name: 'EncodingError' });
  });

  it('ne décode rien si l’export est déjà annulé', async () => {
    const { decode } = stubDecoder(fakeAudioBuffer(0.1));
    const controller = new AbortController();
    controller.abort();
    await expect(convertAudio(source, 'wav', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(decode).not.toHaveBeenCalled();
  });
});
