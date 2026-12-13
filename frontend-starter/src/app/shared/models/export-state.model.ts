/**
 * États d'un export, sous forme d'unions discriminées (même principe que
 * `UploadState`) : un seul état à la fois, jamais une progression ET une
 * erreur affichées ensemble.
 */

/** Export d'UNE piste depuis la boîte « Exporter » (avec conversion éventuelle). */
export type TrackExportState =
  | { readonly status: 'idle' }
  /** Téléchargement du fichier d'origine ; `progress` vaut `null` si la taille est inconnue. */
  | { readonly status: 'downloading'; readonly progress: number | null }
  /** Décodage du fichier en son brut (PCM) par le navigateur. */
  | { readonly status: 'decoding' }
  /** Encodage en MP3 ou en WAV, de 0 à 100 %. */
  | { readonly status: 'encoding'; readonly progress: number }
  | { readonly status: 'error'; readonly message: string };

/** Export de la bibliothèque, ou d'une sélection, dans une archive ZIP. */
export type ArchiveExportState =
  | { readonly status: 'idle' }
  /** Requête envoyée : le serveur prépare l'archive. */
  | { readonly status: 'preparing' }
  | {
      readonly status: 'downloading';
      readonly progress: number | null;
      readonly loaded: number;
      readonly total: number | null;
    }
  | { readonly status: 'error'; readonly message: string };

export const TRACK_EXPORT_IDLE: TrackExportState = { status: 'idle' };
export const ARCHIVE_EXPORT_IDLE: ArchiveExportState = { status: 'idle' };
