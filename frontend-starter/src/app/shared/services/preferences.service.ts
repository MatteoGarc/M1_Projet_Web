import { computed, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import {
  APPEARANCE_KEYS,
  DEFAULT_PREFERENCES,
  PREFERENCE_VALUES,
  Preferences,
} from '../models/preferences.model';

/** Clé `localStorage`. Le script de `src/index.html` la lit aussi, avant le démarrage d'Angular. */
export const PREFERENCES_KEY = 'gpc_preferences';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Préférences de l'utilisateur (apparence, bibliothèque, export).
 *
 * - Elles vivent dans un Signal : tout composant qui lit `preferences()` se
 *   met à jour dès qu'un réglage change dans la page Paramètres.
 * - Elles sont enregistrées dans `localStorage`, donc propres à ce navigateur.
 * - L'apparence est appliquée par des attributs sur `<html>` :
 *   `data-theme`, `data-accent` et `data-text-size`. Les feuilles de style
 *   redéfinissent leurs couleurs (variables CSS `--gpc-*`) selon ces
 *   attributs (voir `src/styles.css`).
 *
 * Le service est créé au démarrage par `AppComponent`, pour que le thème
 * s'applique aussi aux pages publiques (connexion, inscription).
 */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly document = inject(DOCUMENT);

  readonly preferences = signal<Preferences>(readStoredPreferences());

  /** Vrai si le système demande un thème sombre. Suivi uniquement en mode « système ». */
  private readonly systemDark = signal(false);
  private mediaQuery: MediaQueryList | null = null;

  /** Thème réellement affiché, une fois « selon le système » résolu. */
  readonly resolvedTheme = computed<'light' | 'dark'>(() => {
    const theme = this.preferences().theme;
    if (theme === 'system') return this.systemDark() ? 'dark' : 'light';
    return theme;
  });

  constructor() {
    this.followSystemTheme(this.preferences().theme === 'system');
    this.apply();
  }

  /** Modifie une ou plusieurs préférences, les applique et les enregistre. */
  update(patch: Partial<Preferences>): void {
    const next = sanitize({ ...this.preferences(), ...patch });
    this.preferences.set(next);
    this.followSystemTheme(next.theme === 'system');
    this.apply();
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
    } catch (error) {
      // Stockage plein ou interdit (navigation privée stricte) : les
      // réglages restent actifs jusqu'à la fermeture de l'onglet.
      console.warn('[PreferencesService] Préférences non enregistrées', error);
    }
    console.debug('[PreferencesService] Préférences mises à jour', patch);
  }

  /** Rétablit l'apparence par défaut (thème, accent, texte, fond animé). */
  resetAppearance(): void {
    const defaults: Partial<Record<keyof Preferences, unknown>> = {};
    for (const key of APPEARANCE_KEYS) defaults[key] = DEFAULT_PREFERENCES[key];
    this.update(defaults as Partial<Preferences>);
  }

  private apply(): void {
    const root = this.document.documentElement;
    const preferences = this.preferences();
    root.dataset['theme'] = this.resolvedTheme();
    root.dataset['accent'] = preferences.accent;
    root.dataset['textSize'] = preferences.textSize;
  }

  /** Écoute (ou arrête d'écouter) le thème du système. */
  private followSystemTheme(follow: boolean): void {
    if (follow && !this.mediaQuery && typeof window.matchMedia === 'function') {
      this.mediaQuery = window.matchMedia(DARK_QUERY);
      this.systemDark.set(this.mediaQuery.matches);
      this.mediaQuery.addEventListener('change', this.onSystemThemeChange);
    } else if (!follow && this.mediaQuery) {
      this.mediaQuery.removeEventListener('change', this.onSystemThemeChange);
      this.mediaQuery = null;
    }
  }

  private readonly onSystemThemeChange = (event: MediaQueryListEvent): void => {
    this.systemDark.set(event.matches);
    this.apply();
  };
}

/** Lit les préférences enregistrées ; toute valeur absente ou invalide prend sa valeur par défaut. */
function readStoredPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    return raw ? sanitize(JSON.parse(raw) as Partial<Preferences>) : DEFAULT_PREFERENCES;
  } catch (error) {
    console.warn('[PreferencesService] Préférences illisibles, valeurs par défaut utilisées', error);
    return DEFAULT_PREFERENCES;
  }
}

function sanitize(candidate: Partial<Record<keyof Preferences, unknown>> | null): Preferences {
  const result: Record<string, unknown> = { ...DEFAULT_PREFERENCES };
  if (candidate && typeof candidate === 'object') {
    for (const key of Object.keys(DEFAULT_PREFERENCES) as (keyof Preferences)[]) {
      const value = candidate[key];
      if ((PREFERENCE_VALUES[key] as readonly unknown[]).includes(value)) result[key] = value;
    }
  }
  return result as unknown as Preferences;
}
