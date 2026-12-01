import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { HttpEventType } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatProgressBar } from '@angular/material/progress-bar';
import { Subscription } from 'rxjs';
import { AUDIO_CONVERTER } from '../../shared/audio/audio-converter';
import { TRACK_EXPORT_IDLE, TrackExportState } from '../../shared/models/export-state.model';
import { ExportFormat } from '../../shared/models/preferences.model';
import { Track } from '../../shared/models/track.model';
import { DownloadService } from '../../shared/services/download.service';
import { TrackService } from '../../shared/services/track.service';
import { formatLabel, originalExtension, safeFileName } from '../../shared/utils/audio-format';
import { downloadProgress } from '../../shared/utils/download-progress';
import { httpErrorMessage } from '../../shared/utils/http-error-message';

/** Données transmises par `MatDialog.open(ExportDialogComponent, { data })`. */
export interface ExportDialogData {
  readonly track: Track;
  /** Format présélectionné (préférence « format d'export par défaut »). */
  readonly format: ExportFormat;
}

/** Valeur renvoyée à la fermeture quand le fichier a été proposé au téléchargement. */
export interface ExportDialogResult {
  readonly fileName: string;
  readonly format: ExportFormat;
}

interface FormatOption {
  readonly value: ExportFormat;
  readonly label: string;
  readonly hint: string;
}

/**
 * Boîte « Exporter une piste » : choix du format et du nom de fichier,
 * puis téléchargement, conversion éventuelle et enregistrement.
 *
 * Étapes affichées (`TrackExportState`) :
 * 1. téléchargement du fichier d'origine (avec le JWT, pourcentage réel) ;
 * 2. si un autre format est demandé : décodage puis encodage, dans le
 *    navigateur (aucun calcul côté serveur) ;
 * 3. le fichier est proposé au téléchargement, et la boîte se ferme.
 *
 * Pendant le travail, Échap et le clic extérieur sont désactivés : seul le
 * bouton « Annuler » arrête l'export, pour ne pas le perdre par accident.
 */
@Component({
  selector: 'app-export-dialog',
  imports: [ReactiveFormsModule, MatDialogTitle, MatDialogContent, MatDialogActions, MatProgressBar],
  templateUrl: './export-dialog.html',
  styleUrl: './export-dialog.css',
})
export class ExportDialogComponent {
  readonly data = inject<ExportDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<ExportDialogComponent, ExportDialogResult>>(MatDialogRef);
  private readonly tracks = inject(TrackService);
  private readonly downloads = inject(DownloadService);
  private readonly convert = inject(AUDIO_CONVERTER);

  readonly options: readonly FormatOption[] = [
    {
      value: 'original',
      label: `Format d’origine (${formatLabel(this.data.track.mimeType)})`,
      hint: 'Le fichier tel qu’il a été importé, sans aucune perte.',
    },
    {
      value: 'mp3',
      label: 'MP3 – 192 kbit/s',
      hint:
        this.data.track.mimeType === 'audio/mpeg'
          ? 'Déjà un MP3 : le réencoder dégrade légèrement le son.'
          : 'Lisible partout, environ 1,4 Mo par minute.',
    },
    {
      value: 'wav',
      label: 'WAV – 16 bits, non compressé',
      hint: 'Idéal pour un logiciel de musique, environ 10 Mo par minute.',
    },
  ];

  readonly form = new FormGroup({
    format: new FormControl<ExportFormat>(this.data.format, { nonNullable: true }),
    name: new FormControl(safeFileName(this.data.track.title), {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
  });

  private readonly format = toSignal(this.form.controls.format.valueChanges, { initialValue: this.data.format });
  readonly extension = computed(() => {
    const format = this.format();
    return format === 'original' ? originalExtension(this.data.track) : format;
  });

  readonly state = signal<TrackExportState>(TRACK_EXPORT_IDLE);
  readonly busy = computed(() => {
    const status = this.state().status;
    return status === 'downloading' || status === 'decoding' || status === 'encoding';
  });

  private request?: Subscription;
  private abort?: AbortController;

  constructor() {
    // Fermeture de la boîte (ou de la page) pendant l'export : tout s'arrête.
    inject(DestroyRef).onDestroy(() => this.stopWork());
  }

  submit(): void {
    if (this.busy()) return;
    const name = safeFileName(this.form.controls.name.value, '');
    if (!name || this.form.invalid) {
      this.state.set({ status: 'error', message: 'Choisissez un nom de fichier (100 caractères maximum).' });
      return;
    }

    const format = this.form.controls.format.value;
    const fileName = `${name}.${this.extension()}`;
    this.dialogRef.disableClose = true;
    this.form.disable();
    this.abort = new AbortController();
    this.state.set({ status: 'downloading', progress: 0 });
    console.debug(`[ExportDialog] Export de ${this.data.track.id} en ${format} : ${fileName}`);

    this.request = this.tracks.download(this.data.track.id).subscribe({
      next: (event) => {
        const progress = downloadProgress(event);
        if (progress) this.state.set({ status: 'downloading', progress: progress.progress });
        if (event.type === HttpEventType.Response && event.body) void this.finish(event.body, format, fileName);
      },
      error: (error: unknown) => {
        console.error('[ExportDialog] Téléchargement impossible', error);
        void httpErrorMessage(error, 'Téléchargement de la piste impossible').then((message) => this.fail(message));
      },
    });
  }

  /** Bouton « Annuler » : arrête le travail en cours et ferme la boîte. */
  cancel(): void {
    this.stopWork();
    this.dialogRef.close();
  }

  private async finish(source: Blob, format: ExportFormat, fileName: string): Promise<void> {
    const signal = this.abort?.signal;
    try {
      const result =
        format === 'original'
          ? source
          : await this.convert(source, format, {
              signal,
              onStage: (stage) =>
                this.state.set(stage === 'decoding' ? { status: 'decoding' } : { status: 'encoding', progress: 0 }),
              onProgress: (progress) => this.state.set({ status: 'encoding', progress }),
            });
      if (signal?.aborted) return;
      this.downloads.save(result, fileName);
      this.dialogRef.close({ fileName, format });
    } catch (error: unknown) {
      if (signal?.aborted) return;
      console.error('[ExportDialog] Conversion impossible', error);
      this.fail(conversionErrorMessage(error));
    }
  }

  private fail(message: string): void {
    this.state.set({ status: 'error', message });
    this.form.enable();
    this.dialogRef.disableClose = false;
  }

  private stopWork(): void {
    this.request?.unsubscribe();
    this.abort?.abort();
  }
}

/** Message lisible pour une erreur de décodage ou d'encodage. */
function conversionErrorMessage(error: unknown): string {
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  if (name === 'EncodingError') {
    return 'Votre navigateur ne sait pas décoder ce fichier. Exportez-le dans son format d’origine.';
  }
  if (error instanceof RangeError) {
    return 'Mémoire insuffisante pour convertir un fichier aussi long. Exportez-le dans son format d’origine.';
  }
  return `Conversion impossible : ${error instanceof Error ? error.message : 'erreur inconnue'}.`;
}
