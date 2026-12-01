import { PcmAudio, throwIfAborted } from './mp3-encoder';

/** Échantillons traités entre deux pauses rendues au navigateur. */
const FRAMES_PER_SLICE = 1 << 16;

/** Taille d'un fichier WAV 16 bits, en octets (en-tête de 44 octets compris). */
export function wavSize(frames: number, channels: number): number {
  return 44 + frames * channels * 2;
}

/**
 * Encode un son PCM en WAV 16 bits (format « RIFF/WAVE », sans compression),
 * lisible par tous les logiciels de musique.
 *
 * Mono ou stéréo : au-delà de deux canaux, seuls les deux premiers sont
 * conservés (comme pour le MP3). Le travail est découpé en tranches
 * séparées par un `setTimeout(0)`, pour garder l'interface réactive.
 *
 * Structure du fichier (tous les nombres en petit-boutiste) :
 *
 *   "RIFF" taille "WAVE"
 *   "fmt " 16  format=1 (PCM)  canaux  fréquence  octets/s  bloc  16 bits
 *   "data" taille  échantillons entrelacés (gauche, droite, gauche…)
 */
export async function encodeWav(
  audio: PcmAudio,
  onProgress: (percent: number) => void = () => undefined,
  signal?: AbortSignal,
): Promise<Blob> {
  const channels = audio.channels.slice(0, 2);
  if (channels.length === 0 || channels[0].length === 0) throw new Error('Son vide : rien à encoder.');

  const frames = channels[0].length;
  const count = channels.length;
  const buffer = new ArrayBuffer(wavSize(frames, count));
  const view = new DataView(buffer);
  const dataSize = frames * count * 2;

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // taille du bloc « fmt »
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, count, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * count * 2, true); // octets par seconde
  view.setUint16(32, count * 2, true); // octets par échantillon (tous canaux)
  view.setUint16(34, 16, true); // bits par échantillon
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let start = 0; start < frames; start += FRAMES_PER_SLICE) {
    throwIfAborted(signal);
    const end = Math.min(frames, start + FRAMES_PER_SLICE);
    for (let i = start; i < end; i++) {
      for (let c = 0; c < count; c++) {
        const s = Math.max(-1, Math.min(1, channels[c][i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    onProgress(Math.round((100 * end) / frames));
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}
