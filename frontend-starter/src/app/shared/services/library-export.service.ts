import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpEventType } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { ARCHIVE_EXPORT_IDLE, ArchiveExportState } from '../models/export-state.model';
import { downloadProgress, fileNameFromDisposition } from '../utils/download-progress';
import { httpErrorMessage } from '../utils/http-error-message';
import { DownloadService } from './download.service';
import { NotificationService } from './notification.service';
import { TrackService } from './track.service';

/**
 * Export de la bibliothèque (ou d'une sélection) dans une archive ZIP.
 *
 * L'archive est construite par le serveur (`GET /api/tracks/export`), puis
 * téléchargée avec le JWT et proposée à l'enregistrement.
 *
 * Service racine (et non état de composant) : l'export continue si
 * l'utilisateur change de page pendant le téléchargement, et la bibliothèque
 * comme les Paramètres affichent le même état (`LibraryExportStatusComponent`).
 */
@Injectable({ providedIn: 'root' })
export class LibraryExportService {
  private readonly tracks = inject(TrackService);
  private readonly downloads = inject(DownloadService);
  private readonly notifications = inject(NotificationService);

  readonly state = signal<ArchiveExportState>(ARCHIVE_EXPORT_IDLE);
  readonly busy = computed(() => {
    const status = this.state().status;
    return status === 'preparing' || status === 'downloading';
  });

  private request?: Subscription;

  /** Lance l'export ; sans `ids`, toute la bibliothèque est exportée. */
  start(ids?: readonly string[]): void {
    if (this.busy()) return;
    if (ids && ids.length === 0) return;
    this.state.set({ status: 'preparing' });
    console.debug(`[LibraryExport] Export demandé : ${ids ? `${ids.length} piste(s)` : 'toute la bibliothèque'}`);

    this.request = this.tracks.exportArchive(ids).subscribe({
      next: (event) => {
        const progress = downloadProgress(event);
        if (progress) {
          this.state.set({ status: 'downloading', ...progress });
          return;
        }
        if (event.type !== HttpEventType.Response || !event.body) return;

        const fileName = fileNameFromDisposition(event.headers.get('Content-Disposition')) ?? 'guitar-practice-cloud.zip';
        const exported = Number(event.headers.get('X-Exported-Tracks') ?? NaN);
        const missing = Number(event.headers.get('X-Missing-Tracks') ?? 0);
        this.downloads.save(event.body, fileName);
        this.state.set(ARCHIVE_EXPORT_IDLE);
        console.debug(`[LibraryExport] Archive reçue : ${fileName} (${event.body.size} octets)`);

        const count = Number.isFinite(exported) ? ` (${exported} piste${exported > 1 ? 's' : ''})` : '';
        this.notifications.success(`Archive « ${fileName} » téléchargée${count}.`);
        if (missing > 0) {
          this.notifications.error(
            `${missing} piste(s) n’ont pas pu être exportées : fichier introuvable sur le serveur (détail dans bibliotheque.csv).`,
          );
        }
      },
      error: (error: unknown) => {
        console.error('[LibraryExport] Export impossible', error);
        void httpErrorMessage(error, 'Export impossible').then((message) => this.state.set({ status: 'error', message }));
      },
    });
  }

  /** Interrompt le téléchargement en cours (la requête XHR est annulée). */
  cancel(): void {
    if (!this.busy()) return;
    this.request?.unsubscribe();
    this.state.set(ARCHIVE_EXPORT_IDLE);
    console.debug('[LibraryExport] Export annulé');
  }

  /** Efface le message d'erreur affiché. */
  dismiss(): void {
    if (this.state().status === 'error') this.state.set(ARCHIVE_EXPORT_IDLE);
  }
}
