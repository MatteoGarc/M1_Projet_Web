import { TestBed } from '@angular/core/testing';
import { HttpEventType, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DownloadService } from './download.service';
import { LibraryExportService } from './library-export.service';
import { NotificationService } from './notification.service';

describe('LibraryExportService', () => {
  let service: LibraryExportService;
  let http: HttpTestingController;
  const downloads = { save: vi.fn() };
  const notifications = { success: vi.fn(), error: vi.fn() };

  beforeEach(() => {
    downloads.save.mockReset();
    notifications.success.mockReset();
    notifications.error.mockReset();
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DownloadService, useValue: downloads },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    service = TestBed.inject(LibraryExportService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  const zipHeaders = (exported = '3', missing = '0') =>
    new HttpHeaders({
      'Content-Disposition': 'attachment; filename="guitar-practice-cloud-2026-12-01.zip"',
      'X-Exported-Tracks': exported,
      'X-Missing-Tracks': missing,
    });

  it('toute la bibliothèque : préparation, progression, puis enregistrement sous le nom donné par le serveur', () => {
    service.start();
    expect(service.state()).toEqual({ status: 'preparing' });
    expect(service.busy()).toBe(true);

    const req = http.expectOne('/api/tracks/export');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('ids')).toBe(false);
    expect(req.request.responseType).toBe('blob');
    expect(req.request.reportDownloadProgress).toBe(true);

    req.event({ type: HttpEventType.DownloadProgress, loaded: 512, total: 2048 });
    expect(service.state()).toEqual({ status: 'downloading', loaded: 512, total: 2048, progress: 25 });

    const zip = new Blob(['PK'], { type: 'application/zip' });
    req.flush(zip, { headers: zipHeaders() });

    expect(downloads.save).toHaveBeenCalledWith(zip, 'guitar-practice-cloud-2026-12-01.zip');
    expect(service.state()).toEqual({ status: 'idle' });
    expect(notifications.success).toHaveBeenCalledWith('Archive « guitar-practice-cloud-2026-12-01.zip » téléchargée (3 pistes).');
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('sélection : ids séparés par des virgules ; un second démarrage pendant l’export est ignoré', () => {
    service.start(['a1', 'b2']);
    service.start();
    const req = http.expectOne((r) => r.url === '/api/tracks/export');
    expect(req.request.params.get('ids')).toBe('a1,b2');
    req.flush(new Blob(['PK']), { headers: zipHeaders('1', '1') });
    expect(notifications.success).toHaveBeenCalledWith('Archive « guitar-practice-cloud-2026-12-01.zip » téléchargée (1 piste).');
    // Fichier manquant sur le serveur : l'utilisateur est prévenu.
    expect(notifications.error).toHaveBeenCalledWith(expect.stringContaining('1 piste(s) n’ont pas pu être exportées'));
  });

  it('une sélection vide ne lance rien', () => {
    service.start([]);
    http.expectNone('/api/tracks/export');
    expect(service.state()).toEqual({ status: 'idle' });
  });

  it('erreur : message du serveur lu dans le Blob d’erreur, puis dismiss()', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service.start();
    // Le `Blob` de jsdom n'implémente pas `text()` (les navigateurs, si).
    const content = JSON.stringify({ message: 'Aucune piste à exporter' });
    const body = Object.assign(new Blob([content], { type: 'application/json' }), { text: () => Promise.resolve(content) });
    http.expectOne('/api/tracks/export').flush(body, { status: 404, statusText: 'Not Found' });
    await vi.waitFor(() => expect(service.state().status).toBe('error'));
    expect(service.state()).toEqual({ status: 'error', message: 'Aucune piste à exporter (HTTP 404)' });
    expect(service.busy()).toBe(false);
    expect(downloads.save).not.toHaveBeenCalled();

    service.dismiss();
    expect(service.state()).toEqual({ status: 'idle' });
  });

  it('cancel() annule la requête en cours', () => {
    service.start();
    const req = http.expectOne('/api/tracks/export');
    service.cancel();
    expect(req.cancelled).toBe(true);
    expect(service.state()).toEqual({ status: 'idle' });
  });
});
