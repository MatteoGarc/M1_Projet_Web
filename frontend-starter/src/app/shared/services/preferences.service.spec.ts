import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES } from '../models/preferences.model';
import { PREFERENCES_KEY, PreferencesService } from './preferences.service';

/**
 * `PreferencesService` lit `localStorage` à sa création et pose les
 * attributs `data-*` sur <html> : chaque test repart d'un état propre.
 */
describe('PreferencesService', () => {
  const root = document.documentElement;
  const create = () => TestBed.inject(PreferencesService);
  const stored = () => JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? 'null');

  beforeEach(() => {
    localStorage.clear();
    for (const name of ['data-theme', 'data-accent', 'data-text-size']) root.removeAttribute(name);
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('sans préférence enregistrée : valeurs par défaut, appliquées sur <html>', () => {
    const service = create();
    expect(service.preferences()).toEqual(DEFAULT_PREFERENCES);
    expect(root.dataset['theme']).toBe('light');
    expect(root.dataset['accent']).toBe('green');
    expect(root.dataset['textSize']).toBe('normal');
  });

  it('relit les préférences enregistrées et ignore les valeurs inconnues', () => {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({ theme: 'dark', accent: 'rose', tracksPerPage: 10, exportFormat: 'flac', backgroundAnimation: 'non' }),
    );
    const service = create();
    expect(service.preferences()).toEqual({ ...DEFAULT_PREFERENCES, theme: 'dark', tracksPerPage: 10 });
    expect(root.dataset['theme']).toBe('dark');
  });

  it('une valeur stockée illisible donne les valeurs par défaut', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    localStorage.setItem(PREFERENCES_KEY, '{pas du json');
    expect(create().preferences()).toEqual(DEFAULT_PREFERENCES);
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it('update() applique immédiatement et enregistre ; une valeur invalide est refusée', () => {
    const service = create();
    service.update({ accent: 'violet', textSize: 'larger' });
    expect(root.dataset['accent']).toBe('violet');
    expect(root.dataset['textSize']).toBe('larger');
    expect(stored()).toMatchObject({ accent: 'violet', textSize: 'larger' });

    service.update({ tracksPerPage: 50 as never });
    expect(service.preferences().tracksPerPage).toBe('auto');
  });

  it('mode « système » : suit le thème du système et ses changements, puis cesse de l’écouter', () => {
    const listeners: ((event: MediaQueryListEvent) => void)[] = [];
    const media = {
      matches: true,
      addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => listeners.push(listener)),
      removeEventListener: vi.fn(),
    };
    const matchMedia = vi.fn(() => media);
    vi.stubGlobal('matchMedia', matchMedia);
    const service = create();
    // Thème clair par défaut : le système n'est même pas interrogé.
    expect(matchMedia).not.toHaveBeenCalled();

    service.update({ theme: 'system' });
    expect(matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    expect(service.resolvedTheme()).toBe('dark');
    expect(root.dataset['theme']).toBe('dark');

    listeners[0]({ matches: false } as MediaQueryListEvent);
    expect(service.resolvedTheme()).toBe('light');
    expect(root.dataset['theme']).toBe('light');

    service.update({ theme: 'dark' });
    expect(media.removeEventListener).toHaveBeenCalledWith('change', listeners[0]);
  });

  it('resetAppearance() ne remet à zéro que l’apparence', () => {
    const service = create();
    service.update({ theme: 'dark', accent: 'copper', textSize: 'large', backgroundAnimation: false, tracksPerPage: 20, exportFormat: 'mp3' });
    service.resetAppearance();
    expect(service.preferences()).toEqual({ ...DEFAULT_PREFERENCES, tracksPerPage: 20, exportFormat: 'mp3' });
  });

  it('stockage indisponible : la préférence reste active pour la session', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const service = create();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota dépassé', 'QuotaExceededError');
    });
    service.update({ accent: 'blue' });
    expect(service.preferences().accent).toBe('blue');
    expect(console.warn).toHaveBeenCalled();
  });
});
