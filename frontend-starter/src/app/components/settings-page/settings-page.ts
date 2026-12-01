import { Component, computed, inject } from '@angular/core';
import {
  AccentColor,
  AUTO_TRACKS_PER_PAGE,
  ExportFormat,
  Preferences,
  ScreenSize,
  TextSize,
  ThemePreference,
  TracksPerPage,
} from '../../shared/models/preferences.model';
import { LibraryExportService } from '../../shared/services/library-export.service';
import { PreferencesService } from '../../shared/services/preferences.service';
import { ScreenSizeService } from '../../shared/services/screen-size.service';
import { AccountSettingsComponent } from '../account-settings/account-settings';
import { DeleteAccountComponent } from '../delete-account/delete-account';
import { LibraryExportStatusComponent } from '../library-export-status/library-export-status';

interface Choice<T> {
  readonly value: T;
  readonly label: string;
}

/**
 * Page « Paramètres » :
 * - Apparence et Bibliothèque : préférences enregistrées dans ce navigateur
 *   (`PreferencesService`), appliquées immédiatement ;
 * - Compte : nom, email, mot de passe (`AccountSettingsComponent`) ;
 * - Mes données : export ZIP de toute la bibliothèque ;
 * - Zone de danger : suppression du compte (`DeleteAccountComponent`).
 */
@Component({
  imports: [AccountSettingsComponent, DeleteAccountComponent, LibraryExportStatusComponent],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.css',
})
export class SettingsPageComponent {
  private readonly preferencesService = inject(PreferencesService);
  readonly exporter = inject(LibraryExportService);

  readonly preferences = this.preferencesService.preferences;
  readonly resolvedTheme = this.preferencesService.resolvedTheme;

  readonly themes: readonly (Choice<ThemePreference> & { readonly icon: string })[] = [
    { value: 'light', label: 'Clair', icon: '☀' },
    { value: 'dark', label: 'Sombre', icon: '☾' },
    { value: 'system', label: 'Selon le système', icon: '◐' },
  ];
  readonly accents: readonly (Choice<AccentColor> & { readonly color: string })[] = [
    { value: 'green', label: 'Vert sapin', color: '#1d755e' },
    { value: 'blue', label: 'Bleu', color: '#1f5fbf' },
    { value: 'violet', label: 'Violet', color: '#6d3fb5' },
    { value: 'copper', label: 'Cuivre', color: '#b4510f' },
  ];
  readonly textSizes: readonly Choice<TextSize>[] = [
    { value: 'normal', label: 'Normale' },
    { value: 'large', label: 'Grande' },
    { value: 'larger', label: 'Très grande' },
  ];
  readonly pageSizes: readonly TracksPerPage[] = [5, 10, 20];
  readonly autoPageSizes = AUTO_TRACKS_PER_PAGE;
  private readonly screenLabels: Record<ScreenSize, string> = {
    small: 'un téléphone',
    medium: 'un écran moyen',
    large: 'un grand écran',
  };
  private readonly screen = inject(ScreenSizeService).size;
  /** Ce que donne le mode automatique sur l'écran actuel, ex. « 6 pistes (un écran moyen) ». */
  readonly currentAuto = computed(() => ({
    count: AUTO_TRACKS_PER_PAGE[this.screen()],
    screen: this.screenLabels[this.screen()],
  }));
  readonly exportFormats: readonly (Choice<ExportFormat> & { readonly hint: string })[] = [
    { value: 'original', label: 'Format d’origine', hint: 'le fichier importé, sans perte' },
    { value: 'mp3', label: 'MP3', hint: 'léger, lisible partout' },
    { value: 'wav', label: 'WAV', hint: 'non compressé, pour un logiciel de musique' },
  ];

  set<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
    this.preferencesService.update({ [key]: value } as Partial<Preferences>);
  }

  setTracksPerPage(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.set('tracksPerPage', (value === 'auto' ? 'auto' : Number(value)) as TracksPerPage);
  }

  setBackgroundAnimation(event: Event): void {
    this.set('backgroundAnimation', (event.target as HTMLInputElement).checked);
  }

  resetAppearance(): void {
    this.preferencesService.resetAppearance();
  }
}
