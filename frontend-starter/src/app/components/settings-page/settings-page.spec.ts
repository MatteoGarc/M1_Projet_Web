import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES } from '../../shared/models/preferences.model';
import { AuthService } from '../../shared/services/auth.service';
import { DownloadService } from '../../shared/services/download.service';
import { NotificationService } from '../../shared/services/notification.service';
import { PREFERENCES_KEY, PreferencesService } from '../../shared/services/preferences.service';
import { ScreenSizeService } from '../../shared/services/screen-size.service';
import { SettingsPageComponent } from './settings-page';

/**
 * Page Paramètres : les préférences sont appliquées sur <html> et
 * enregistrées dans localStorage dès qu'un réglage change.
 */
describe('SettingsPageComponent', () => {
  let fixture: ComponentFixture<SettingsPageComponent>;
  let http: HttpTestingController;
  let preferences: PreferencesService;
  const root = document.documentElement;
  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  /** Bouton radio d'un groupe, retrouvé par le texte de son libellé. */
  const choice = (name: string, label: string) =>
    [...el().querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${name}"]`)].find((input) =>
      input.closest('label')?.textContent?.includes(label),
    ) as HTMLInputElement;
  const stored = () => JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? '{}');

  beforeEach(() => {
    localStorage.clear();
    for (const name of ['data-theme', 'data-accent', 'data-text-size']) root.removeAttribute(name);
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      imports: [SettingsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: DownloadService, useValue: { save: vi.fn() } },
      ],
    });
    TestBed.inject(AuthService).currentUser.set({ id: 'u1', name: 'Alice', email: 'alice@example.com', createdAt: '2026-01-15T10:00:00.000Z' });
    preferences = TestBed.inject(PreferencesService);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SettingsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('affiche les réglages actuels (valeurs par défaut)', () => {
    expect(choice('theme', 'Clair').checked).toBe(true);
    expect(choice('accent', 'Vert sapin').checked).toBe(true);
    expect(choice('text-size', 'Normale').checked).toBe(true);
    expect(choice('export-format', 'Format d’origine').checked).toBe(true);
    expect(el().querySelector<HTMLSelectElement>('select')?.value).toBe('auto');
    expect(el().querySelector<HTMLInputElement>('.inline input[type="checkbox"]')?.checked).toBe(true);
  });

  it('thème, accent et taille du texte : appliqués sur <html> et enregistrés', () => {
    choice('theme', 'Sombre').click();
    choice('accent', 'Cuivre').click();
    choice('text-size', 'Très grande').click();

    expect(root.dataset['theme']).toBe('dark');
    expect(root.dataset['accent']).toBe('copper');
    expect(root.dataset['textSize']).toBe('larger');
    expect(stored()).toMatchObject({ theme: 'dark', accent: 'copper', textSize: 'larger' });
  });

  it('« Selon le système » indique le thème demandé par le système', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    choice('theme', 'Selon le système').click();
    fixture.detectChanges();
    expect(root.dataset['theme']).toBe('dark');
    expect(el().textContent).toContain('Votre système demande actuellement le thème sombre.');
  });

  it('bibliothèque : pistes par page, format d’export et fond animé', () => {
    const select = el().querySelector<HTMLSelectElement>('select') as HTMLSelectElement;
    select.value = '20';
    select.dispatchEvent(new Event('change'));
    choice('export-format', 'WAV').click();
    el().querySelector<HTMLInputElement>('.inline input[type="checkbox"]')?.click();

    expect(preferences.preferences()).toMatchObject({ tracksPerPage: 20, exportFormat: 'wav', backgroundAnimation: false });
  });

  it('pistes par page automatiques : explication, et nombre retenu pour l’écran actuel', () => {
    const select = el().querySelector<HTMLSelectElement>('select') as HTMLSelectElement;
    const hint = () => el().querySelector('#page-size-hint')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(hint()).toBe(
      'Automatique : 4 pistes sur un téléphone, 6 sur un écran moyen, 10 sur un grand écran. Ici, sur un écran moyen : 6 pistes.',
    );

    TestBed.inject(ScreenSizeService).size.set('small');
    fixture.detectChanges();
    expect(hint()).toContain('Ici, sur un téléphone : 4 pistes.');

    select.value = '10';
    select.dispatchEvent(new Event('change'));
    expect(preferences.preferences().tracksPerPage).toBe(10);
    select.value = 'auto';
    select.dispatchEvent(new Event('change'));
    expect(preferences.preferences().tracksPerPage).toBe('auto');
  });

  it('« Rétablir l’apparence par défaut » garde les réglages de la bibliothèque', () => {
    preferences.update({ theme: 'dark', accent: 'blue', tracksPerPage: 10 });
    fixture.detectChanges();
    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Rétablir'))?.click();
    fixture.detectChanges();

    expect(preferences.preferences()).toEqual({ ...DEFAULT_PREFERENCES, tracksPerPage: 10 });
    expect(choice('theme', 'Clair').checked).toBe(true);
  });

  it('« Exporter toute ma bibliothèque » lance l’export ZIP', () => {
    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Exporter toute ma bibliothèque'))?.click();
    http.expectOne('/api/tracks/export').flush(new Blob(['PK']));
  });

  it('contient les sections Compte et Zone de danger', () => {
    expect(el().querySelector('app-account-settings h2')?.textContent).toBe('Compte');
    expect(el().querySelector('app-delete-account h2')?.textContent).toBe('Zone de danger');
  });
});
