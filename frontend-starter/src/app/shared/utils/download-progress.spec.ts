import { HttpEventType, HttpHeaders, HttpResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { downloadProgress, fileNameFromDisposition } from './download-progress';

describe('downloadProgress', () => {
  it('calcule le pourcentage quand la taille totale est connue', () => {
    expect(downloadProgress({ type: HttpEventType.DownloadProgress, loaded: 250, total: 1000 })).toEqual({
      loaded: 250,
      total: 1000,
      progress: 25,
    });
  });

  it('renvoie un pourcentage null si la taille totale est inconnue', () => {
    expect(downloadProgress({ type: HttpEventType.DownloadProgress, loaded: 42 })).toEqual({
      loaded: 42,
      total: null,
      progress: null,
    });
  });

  it('ignore les autres événements', () => {
    expect(downloadProgress({ type: HttpEventType.Sent })).toBeNull();
    expect(downloadProgress(new HttpResponse({ body: new Blob(), headers: new HttpHeaders() }))).toBeNull();
  });
});

describe('fileNameFromDisposition', () => {
  it('lit filename="…", filename=… et filename*=UTF-8\'\'…', () => {
    expect(fileNameFromDisposition('attachment; filename="guitar-practice-cloud-2026-12-01.zip"')).toBe(
      'guitar-practice-cloud-2026-12-01.zip',
    );
    expect(fileNameFromDisposition('attachment; filename=archive.zip')).toBe('archive.zip');
    expect(fileNameFromDisposition("attachment; filename=\"a.zip\"; filename*=UTF-8''m%C3%A9lodie.zip")).toBe('mélodie.zip');
  });

  it('renvoie null sans en-tête exploitable', () => {
    expect(fileNameFromDisposition(null)).toBeNull();
    expect(fileNameFromDisposition('inline')).toBeNull();
    expect(fileNameFromDisposition('attachment; filename=""')).toBeNull();
  });
});
