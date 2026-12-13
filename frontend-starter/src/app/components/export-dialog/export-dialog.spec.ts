import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUDIO_CONVERTER } from '../../shared/audio/audio-converter';
import type { ConversionOptions } from '../../shared/audio/convert-audio';
import { ExportFormat } from '../../shared/models/preferences.model';
import { Track } from '../../shared/models/track.model';
import { DownloadService } from '../../shared/services/download.service';
import { ExportDialogComponent } from './export-dialog';

/**
 * Boîte « Exporter » : le téléchargement passe par un faux backend
 * (`HttpTestingController`), la conversion par un faux `AUDIO_CONVERTER`,
 * et l'enregistrement du fichier par un faux `DownloadService`.
 */
describe('ExportDialogComponent', () => {
  let fixture: ComponentFixture<ExportDialogComponent>;
  let component: ExportDialogComponent;
  let http: HttpTestingController;
  const dialogRef = { close: vi.fn(), disableClose: false };
  const downloads = { save: vi.fn() };
  const convert = vi.fn();

  const track: Track = {
    id: 't1',
    title: 'Blues: en La',
    originalName: 'blues.wav',
    mimeType: 'audio/wav',
    size: 1000,
    createdAt: '2026-12-01T10:00:00.000Z',
  };

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  /** `[value]` fixe la PROPRIÉTÉ du bouton radio (pas l'attribut) : on le retrouve par son libellé. */
  const labels: Record<ExportFormat, string> = { original: 'Format d’origine', mp3: 'MP3 –', wav: 'WAV –' };
  const radio = (value: ExportFormat) =>
    [...el().querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((input) =>
      input.closest('label')?.textContent?.includes(labels[value]),
    ) as HTMLInputElement;
  const nameInput = () => el().querySelector<HTMLInputElement>('input[formcontrolname="name"]') as HTMLInputElement;
  const submit = () => el().querySelector<HTMLButtonElement>('button[type="submit"]') as HTMLButtonElement;

  function setup(format: ExportFormat = 'original', value: Track = track): void {
    TestBed.configureTestingModule({
      imports: [ExportDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MAT_DIALOG_DATA, useValue: { track: value, format } },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: DownloadService, useValue: downloads },
        { provide: AUDIO_CONVERTER, useValue: convert },
      ],
    });
    fixture = TestBed.createComponent(ExportDialogComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  beforeEach(() => {
    dialogRef.close.mockReset();
    dialogRef.disableClose = false;
    downloads.save.mockReset();
    convert.mockReset();
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('préremplit un nom de fichier sûr et le format préféré, avec l’extension correspondante', () => {
    setup('wav');
    expect(nameInput().value).toBe('Blues en La');
    expect(radio('wav').checked).toBe(true);
    expect(el().querySelector('.name__extension')?.textContent).toBe('.wav');
    expect(el().textContent).toContain('Format d’origine (WAV)');
  });

  it('format d’origine : téléchargement avec progression, puis enregistrement et fermeture, sans conversion', () => {
    setup();
    submit().click();
    fixture.detectChanges();
    expect(dialogRef.disableClose).toBe(true);
    expect(submit().disabled).toBe(true);

    const req = http.expectOne('/api/tracks/t1/audio');
    expect(req.request.reportDownloadProgress).toBe(true);
    req.event({ type: HttpEventType.DownloadProgress, loaded: 500, total: 1000 });
    fixture.detectChanges();
    expect(el().textContent).toContain('Téléchargement de la piste : 50 %');

    const blob = new Blob(['son']);
    req.flush(blob);

    expect(convert).not.toHaveBeenCalled();
    expect(downloads.save).toHaveBeenCalledWith(blob, 'Blues en La.wav');
    expect(dialogRef.close).toHaveBeenCalledWith({ fileName: 'Blues en La.wav', format: 'original' });
  });

  it('MP3 : conversion dans le navigateur, avec les étapes affichées, puis fichier « .mp3 »', async () => {
    setup();
    radio('mp3').click();
    fixture.detectChanges();
    expect(el().querySelector('.name__extension')?.textContent).toBe('.mp3');

    let options!: ConversionOptions;
    let resolve!: (blob: Blob) => void;
    convert.mockImplementation((_source: Blob, _format: string, given: ConversionOptions) => {
      options = given;
      return new Promise<Blob>((done) => (resolve = done));
    });

    submit().click();
    const source = new Blob(['wav']);
    http.expectOne('/api/tracks/t1/audio').flush(source);
    expect(convert).toHaveBeenCalledWith(source, 'mp3', expect.objectContaining({ signal: expect.any(AbortSignal) }));

    options.onStage?.('decoding');
    fixture.detectChanges();
    expect(el().textContent).toContain('Décodage du son');
    options.onStage?.('encoding');
    options.onProgress?.(40);
    fixture.detectChanges();
    expect(el().textContent).toContain('Conversion en MP3 : 40 %');

    const mp3 = new Blob(['mp3']);
    resolve(mp3);
    await fixture.whenStable();
    expect(downloads.save).toHaveBeenCalledWith(mp3, 'Blues en La.mp3');
    expect(dialogRef.close).toHaveBeenCalledWith({ fileName: 'Blues en La.mp3', format: 'mp3' });
  });

  it('« Annuler » pendant la conversion : la requête et la conversion sont abandonnées', async () => {
    setup('wav');
    let options!: ConversionOptions;
    convert.mockImplementation((_s: Blob, _f: string, given: ConversionOptions) => {
      options = given;
      return new Promise<Blob>(() => undefined);
    });
    submit().click();
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['x']));

    el().querySelector<HTMLButtonElement>('button.secondary')?.click();

    expect(options.signal?.aborted).toBe(true);
    expect(dialogRef.close).toHaveBeenCalledWith();
    expect(downloads.save).not.toHaveBeenCalled();
  });

  it('« Annuler » pendant le téléchargement : la requête HTTP est annulée', () => {
    setup();
    submit().click();
    const req = http.expectOne('/api/tracks/t1/audio');
    component.cancel();
    expect(req.cancelled).toBe(true);
  });

  it('erreur de téléchargement : message du serveur, formulaire réactivé et fermeture de nouveau possible', async () => {
    setup();
    submit().click();
    const content = JSON.stringify({ message: 'Piste inconnue' });
    const body = Object.assign(new Blob([content]), { text: () => Promise.resolve(content) });
    http.expectOne('/api/tracks/t1/audio').flush(body, { status: 404, statusText: 'Not Found' });
    await vi.waitFor(() => expect(component.state().status).toBe('error'));
    fixture.detectChanges();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Piste inconnue (HTTP 404)');
    expect(dialogRef.disableClose).toBe(false);
    expect(nameInput().disabled).toBe(false);
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('format que le navigateur ne sait pas décoder : message explicite', async () => {
    setup('mp3');
    convert.mockRejectedValue(new DOMException('Décodage impossible', 'EncodingError'));
    submit().click();
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['x']));
    await vi.waitFor(() => expect(component.state().status).toBe('error'));
    expect(component.state()).toEqual({
      status: 'error',
      message: 'Votre navigateur ne sait pas décoder ce fichier. Exportez-le dans son format d’origine.',
    });
  });

  it('nom de fichier vide : erreur, aucune requête', () => {
    setup();
    nameInput().value = '  ?? ';
    nameInput().dispatchEvent(new Event('input'));
    submit().click();
    http.expectNone('/api/tracks/t1/audio');
    expect(component.state().status).toBe('error');
  });

  it('piste déjà en MP3 : prévient que le réencodage dégrade le son', () => {
    setup('original', { ...track, mimeType: 'audio/mpeg', originalName: 'blues.mp3' });
    expect(el().textContent).toContain('Déjà un MP3');
    expect(el().querySelector('.name__extension')?.textContent).toBe('.mp3');
  });
});
