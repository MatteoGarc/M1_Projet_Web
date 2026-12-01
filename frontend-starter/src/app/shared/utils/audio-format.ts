import { Track } from '../models/track.model';

/** Formats acceptés par le backend : libellé affiché et extension de fichier. */
const FORMATS: Record<string, { readonly label: string; readonly extension: string }> = {
  'audio/mpeg': { label: 'MP3', extension: 'mp3' },
  'audio/wav': { label: 'WAV', extension: 'wav' },
  'audio/x-wav': { label: 'WAV', extension: 'wav' },
  'audio/ogg': { label: 'OGG', extension: 'ogg' },
  'audio/mp4': { label: 'M4A', extension: 'm4a' },
  'audio/x-m4a': { label: 'M4A', extension: 'm4a' },
};

const KNOWN_EXTENSIONS = new Set(Object.values(FORMATS).map((format) => format.extension));

/** Libellé court d'un type MIME (« MP3 »…), ou le type lui-même s'il est inconnu. */
export function formatLabel(mimeType: string): string {
  return FORMATS[mimeType]?.label ?? mimeType;
}

/**
 * Extension du fichier d'origine : celle de son nom si elle est connue,
 * sinon celle de son type MIME, sinon `bin`.
 */
export function originalExtension(track: Pick<Track, 'originalName' | 'mimeType'>): string {
  const fromName = /\.([a-z0-9]+)$/i.exec(track.originalName)?.[1]?.toLowerCase();
  if (fromName && KNOWN_EXTENSIONS.has(fromName)) return fromName;
  return FORMATS[track.mimeType]?.extension ?? 'bin';
}

/** Noms réservés par Windows : un fichier « CON.mp3 » ne peut pas être créé. */
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Nom de fichier valable sur Windows, macOS et Linux, à partir d'un titre.
 * Mêmes règles que le backend (`backend/src/export.js`) : les accents sont
 * conservés, les caractères interdits (`<>:"/\|?*`) sont remplacés par une
 * espace, la longueur est limitée à 100 caractères.
 */
export function safeFileName(title: string, fallback = 'piste'): string {
  let name = title
    .normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');
  name = [...name].slice(0, 100).join('').trim();
  if (!name) return fallback;
  return WINDOWS_RESERVED.test(name) ? `_${name}` : name;
}
