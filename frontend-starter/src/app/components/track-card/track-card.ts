import { Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Track } from '../../shared/models/track.model';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';
import { formatLabel } from '../../shared/utils/audio-format';

/**
 * Card d'une piste : titre, nom original, format, taille, date d'ajout,
 * actions de lecture, d'export et (TP3 Mission 5) de suppression.
 * En mode sélection, une case à cocher permet de l'ajouter à un export ZIP.
 *
 * Composant de présentation pur : il ne fait aucun appel HTTP, il émet
 * seulement des événements vers la page parente, qui décide quoi faire
 * (confirmation, appel à `TrackService`, rafraîchissement).
 */
@Component({
  selector: 'app-track-card',
  imports: [DatePipe, FileSizePipe],
  templateUrl: './track-card.html',
  styleUrl: './track-card.css',
})
export class TrackCardComponent {
  readonly track = input.required<Track>();
  /** Vrai si cette piste est celle actuellement dans le lecteur. */
  readonly playing = input(false);
  /** Vrai pendant le téléchargement du Blob de cette piste. */
  readonly loadingAudio = input(false);

  /** TP3 — vrai pendant la requête `DELETE` de cette piste (anti double clic). */
  readonly deleting = input(false);

  /** Mode sélection de la bibliothèque : affiche la case à cocher. */
  readonly selectable = input(false);
  readonly selected = input(false);

  readonly play = output<Track>();
  /** TP3 — demande de suppression ; la confirmation est faite par la page. */
  readonly remove = output<Track>();
  /** Demande d'export ; la boîte de dialogue est ouverte par la page. */
  readonly exportTrack = output<Track>();
  /** Nouvel état de la case « Sélectionner ». */
  readonly selectedChange = output<boolean>();

  readonly format = computed(() => formatLabel(this.track().mimeType));

  onSelect(event: Event): void {
    this.selectedChange.emit((event.target as HTMLInputElement).checked);
  }
}
