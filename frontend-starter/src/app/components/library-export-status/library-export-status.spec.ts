import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryExportService } from '../../shared/services/library-export.service';
import { LibraryExportStatusComponent } from './library-export-status';

describe('LibraryExportStatusComponent', () => {
  let fixture: ComponentFixture<LibraryExportStatusComponent>;
  let exporter: LibraryExportService;
  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    exporter = TestBed.inject(LibraryExportService);
    fixture = TestBed.createComponent(LibraryExportStatusComponent);
  });

  it('n’affiche rien au repos', () => {
    fixture.detectChanges();
    expect(el().textContent?.trim()).toBe('');
  });

  it('préparation puis téléchargement avec pourcentage et tailles ; « Annuler l’export » appelle cancel()', () => {
    const cancel = vi.spyOn(exporter, 'cancel').mockImplementation(() => undefined);
    exporter.state.set({ status: 'preparing' });
    fixture.detectChanges();
    expect(el().textContent).toContain('Préparation de l’archive');

    exporter.state.set({ status: 'downloading', progress: 40, loaded: 2 * 1024 * 1024, total: 5 * 1024 * 1024 });
    fixture.detectChanges();
    expect(el().textContent).toContain('Téléchargement de l’archive : 40 %');
    expect(el().textContent).toContain('2 Mo');
    expect(el().textContent).toContain('5 Mo');

    el().querySelector<HTMLButtonElement>('button')?.click();
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('erreur : message en alerte et bouton « Fermer »', () => {
    exporter.state.set({ status: 'error', message: 'Aucune piste à exporter (HTTP 404)' });
    fixture.detectChanges();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Aucune piste à exporter (HTTP 404)');
    el().querySelector<HTMLButtonElement>('button')?.click();
    fixture.detectChanges();
    expect(exporter.state()).toEqual({ status: 'idle' });
    expect(el().querySelector('[role="alert"]')).toBeNull();
  });
});
