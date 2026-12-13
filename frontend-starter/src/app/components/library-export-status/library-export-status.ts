import { Component, inject } from '@angular/core';
import { MatProgressBar } from '@angular/material/progress-bar';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';
import { LibraryExportService } from '../../shared/services/library-export.service';

/**
 * Avancement de l'export ZIP de la bibliothèque : préparation, pourcentage
 * téléchargé, erreur. Affiché dans la bibliothèque ET dans les Paramètres ;
 * l'état vient de `LibraryExportService`, partagé par les deux pages.
 */
@Component({
  selector: 'app-library-export-status',
  imports: [MatProgressBar, FileSizePipe],
  templateUrl: './library-export-status.html',
  styleUrl: './library-export-status.css',
})
export class LibraryExportStatusComponent {
  readonly exporter = inject(LibraryExportService);
}
