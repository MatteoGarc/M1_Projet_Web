import { DOCUMENT, inject, Injectable } from '@angular/core';

/** Délai avant de libérer le Blob : le navigateur doit avoir commencé à l'enregistrer. */
const REVOKE_DELAY_MS = 60_000;

/**
 * Propose un fichier au téléchargement (« Enregistrer sous… » du navigateur).
 *
 * Le fichier est déjà en mémoire (Blob téléchargé avec le JWT, ou produit par
 * le navigateur) : un lien `<a download>` temporaire pointant vers une URL
 * `blob:` suffit. Un simple lien vers l'API ne marcherait pas, car il ne
 * peut pas envoyer l'en-tête `Authorization`.
 *
 * Isolé dans un service pour que les tests le remplacent par un espion
 * (jsdom ne sait pas télécharger).
 */
@Injectable({ providedIn: 'root' })
export class DownloadService {
  private readonly document = inject(DOCUMENT);

  save(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    link.hidden = true;
    this.document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
    console.debug(`[DownloadService] Fichier proposé : ${fileName} (${blob.size} octets)`);
  }
}
