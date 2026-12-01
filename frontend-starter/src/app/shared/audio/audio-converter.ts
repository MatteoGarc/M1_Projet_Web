import { InjectionToken } from '@angular/core';
import type { ConversionFormat, ConversionOptions } from './convert-audio';

/** Conversion d'un fichier audio en MP3 ou en WAV (voir `convertAudio`). */
export type AudioConverter = (source: Blob, format: ConversionFormat, options?: ConversionOptions) => Promise<Blob>;

/**
 * Point d'injection du convertisseur audio.
 *
 * Deux raisons de passer par un jeton plutôt que d'importer `convertAudio`
 * directement :
 * - **taille du bundle** : `convert-audio.ts` embarque l'encodeur MP3
 *   (lamejs). L'`import()` dynamique ci-dessous le place dans un fichier à
 *   part, téléchargé seulement au premier export converti ;
 * - **tests** : un `*.spec.ts` remplace ce jeton par un faux convertisseur,
 *   sans décoder de vrai son.
 */
export const AUDIO_CONVERTER = new InjectionToken<AudioConverter>('AUDIO_CONVERTER', {
  providedIn: 'root',
  factory: () => async (source, format, options) => {
    const { convertAudio } = await import('./convert-audio');
    return convertAudio(source, format, options);
  },
});
