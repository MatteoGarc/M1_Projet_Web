import { HttpEvent, HttpEventType } from '@angular/common/http';

/** Avancement d'un téléchargement. */
export interface DownloadProgress {
  /** Octets reçus. */
  readonly loaded: number;
  /** Taille totale annoncée par `Content-Length`, si connue. */
  readonly total: number | null;
  /** Pourcentage 0–100, ou `null` si la taille totale est inconnue. */
  readonly progress: number | null;
}

/**
 * Avancement d'un téléchargement à partir d'un événement HTTP d'Angular
 * (requête faite avec `observe: 'events'` et `reportDownloadProgress: true`).
 * Fonction pure, symétrique de `uploadStateFromEvent`.
 *
 * @returns `null` pour tout événement autre que `DownloadProgress`.
 */
export function downloadProgress(event: HttpEvent<unknown>): DownloadProgress | null {
  if (event.type !== HttpEventType.DownloadProgress) return null;
  const total = event.total ?? null;
  const progress = total ? Math.min(100, Math.round((100 * event.loaded) / total)) : null;
  return { loaded: event.loaded, total, progress };
}

/**
 * Nom de fichier annoncé par l'en-tête `Content-Disposition`
 * (`attachment; filename="…"` ou `filename*=UTF-8''…`).
 */
export function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded.trim());
    } catch {
      // Valeur mal encodée : on se rabat sur `filename=`.
    }
  }
  const plain = /filename\s*=\s*"([^"]*)"/i.exec(header)?.[1] ?? /filename\s*=\s*([^;]+)/i.exec(header)?.[1];
  return plain?.trim() || null;
}
