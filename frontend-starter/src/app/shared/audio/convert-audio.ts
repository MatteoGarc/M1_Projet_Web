import { encodeMp3, MP3_KBPS, PcmAudio, throwIfAborted } from './mp3-encoder';
import { EXPORT_SAMPLE_RATE } from './render-mix';
import { encodeWav } from './wav-encoder';

/** Formats vers lesquels une piste peut être convertie à l'export. */
export type ConversionFormat = 'mp3' | 'wav';

export interface ConversionOptions {
  /** Appelé au début de chaque étape. */
  readonly onStage?: (stage: 'decoding' | 'encoding') => void;
  /** Avancement de l'encodage, de 0 à 100. */
  readonly onProgress?: (percent: number) => void;
  readonly signal?: AbortSignal;
}

/**
 * Convertit un fichier audio (MP3, WAV, OGG, M4A…) en MP3 ou en WAV, entièrement
 * dans le navigateur :
 *
 *   Blob → décodage (Web Audio) → son brut PCM 44,1 kHz → encodeur MP3 ou WAV → Blob
 *
 * Le décodage dépend du navigateur : un format qu'il ne sait pas lire (ex.
 * OGG sur certaines versions de Safari) lève une `EncodingError`.
 *
 * Ce module importe l'encodeur MP3 (lamejs) : il n'est chargé qu'à la
 * demande, via `AUDIO_CONVERTER` (voir `audio-converter.ts`).
 */
export async function convertAudio(source: Blob, format: ConversionFormat, options: ConversionOptions = {}): Promise<Blob> {
  const { onStage, onProgress, signal } = options;
  throwIfAborted(signal);
  onStage?.('decoding');
  const decoded = await decodeAudio(await source.arrayBuffer());
  throwIfAborted(signal);

  const audio: PcmAudio = {
    sampleRate: decoded.sampleRate,
    channels: Array.from({ length: Math.min(2, decoded.numberOfChannels) }, (_, channel) => decoded.getChannelData(channel)),
  };

  onStage?.('encoding');
  onProgress?.(0);
  return format === 'mp3' ? encodeMp3(audio, onProgress, MP3_KBPS, signal) : encodeWav(audio, onProgress, signal);
}

/**
 * Décode un fichier audio en `AudioBuffer`.
 *
 * `OfflineAudioContext` : aucun haut-parleur ni geste de l'utilisateur
 * n'est nécessaire, et le son est rééchantillonné à 44,1 kHz (qualité CD),
 * comme les enregistrements de l'enregistreur.
 */
export function decodeAudio(data: ArrayBuffer): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(2, 1, EXPORT_SAMPLE_RATE);
  return context.decodeAudioData(data);
}
