/**
 * Préférences de l'utilisateur, enregistrées dans le navigateur
 * (`localStorage`, clé `gpc_preferences`) par `PreferencesService`.
 *
 * Elles sont propres à CE navigateur : elles ne suivent pas le compte sur
 * un autre appareil (voir docs/LIMITES.md).
 */
export type ThemePreference = 'light' | 'dark' | 'system';
export type AccentColor = 'green' | 'blue' | 'violet' | 'copper';
export type TextSize = 'normal' | 'large' | 'larger';
export type ExportFormat = 'original' | 'mp3' | 'wav';
/** `auto` : le nombre de pistes s'adapte à la taille de l'écran (voir `AUTO_TRACKS_PER_PAGE`). */
export type TracksPerPage = 'auto' | 5 | 10 | 20;

/** Taille d'écran, déterminée par `ScreenSizeService`. */
export type ScreenSize = 'small' | 'medium' | 'large';

/**
 * Pistes par page en mode automatique. Sur ordinateur, la bibliothèque
 * affiche 2 colonnes : des nombres pairs remplissent chaque ligne.
 * - `small`  (téléphone, une colonne) : 4 ;
 * - `medium` (tablette, portable)     : 6 ;
 * - `large`  (grand écran)            : 10.
 */
export const AUTO_TRACKS_PER_PAGE: { readonly [size in ScreenSize]: number } = {
  small: 4,
  medium: 6,
  large: 10,
};

/** Nombre de pistes à demander au serveur, une fois le mode automatique résolu. */
export function resolveTracksPerPage(setting: TracksPerPage, screen: ScreenSize): number {
  return setting === 'auto' ? AUTO_TRACKS_PER_PAGE[screen] : setting;
}

export interface Preferences {
  /** Clair, sombre, ou selon le réglage du système. */
  readonly theme: ThemePreference;
  /** Couleur des boutons, liens et de l'en-tête. */
  readonly accent: AccentColor;
  /** Taille de base du texte (toute l'interface est en `rem`). */
  readonly textSize: TextSize;
  /** Fond WebGL animé de la bibliothèque. */
  readonly backgroundAnimation: boolean;
  /** Pistes demandées au serveur par page, ou `auto` (le backend plafonne à 20). */
  readonly tracksPerPage: TracksPerPage;
  /** Format proposé par défaut dans la boîte « Exporter ». */
  readonly exportFormat: ExportFormat;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'light',
  accent: 'green',
  textSize: 'normal',
  backgroundAnimation: true,
  tracksPerPage: 'auto',
  exportFormat: 'original',
};

/** Valeurs acceptées pour chaque préférence : une valeur stockée inconnue est ignorée. */
export const PREFERENCE_VALUES: { readonly [K in keyof Preferences]: readonly Preferences[K][] } = {
  theme: ['light', 'dark', 'system'],
  accent: ['green', 'blue', 'violet', 'copper'],
  textSize: ['normal', 'large', 'larger'],
  backgroundAnimation: [true, false],
  tracksPerPage: ['auto', 5, 10, 20],
  exportFormat: ['original', 'mp3', 'wav'],
};

/** Préférences remises à zéro par « Rétablir l'apparence par défaut ». */
export const APPEARANCE_KEYS: readonly (keyof Preferences)[] = ['theme', 'accent', 'textSize', 'backgroundAnimation'];
