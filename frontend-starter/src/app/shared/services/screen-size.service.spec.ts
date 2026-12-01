import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveTracksPerPage } from '../models/preferences.model';
import { LARGE_SCREEN_QUERY, ScreenSizeService, SMALL_SCREEN_QUERY } from './screen-size.service';

/** Fausse `MediaQueryList`, dont on change `matches` puis prévient les écouteurs. */
class FakeMediaQuery {
  private readonly listeners = new Set<() => void>();
  constructor(public matches: boolean) {}
  addEventListener(_type: string, listener: () => void): void {
    this.listeners.add(listener);
  }
  removeEventListener(_type: string, listener: () => void): void {
    this.listeners.delete(listener);
  }
  set(matches: boolean): void {
    this.matches = matches;
    this.listeners.forEach((listener) => listener());
  }
  get listening(): number {
    return this.listeners.size;
  }
}

describe('ScreenSizeService', () => {
  let small: FakeMediaQuery;
  let large: FakeMediaQuery;

  beforeEach(() => {
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    small = new FakeMediaQuery(false);
    large = new FakeMediaQuery(false);
    vi.stubGlobal('matchMedia', (query: string) => {
      if (query === SMALL_SCREEN_QUERY) return small;
      if (query === LARGE_SCREEN_QUERY) return large;
      throw new Error(`Requête inattendue : ${query}`);
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('détermine la taille au démarrage', () => {
    small.matches = true;
    expect(TestBed.inject(ScreenSizeService).size()).toBe('small');
  });

  it('suit les changements (rotation, fenêtre redimensionnée)', () => {
    const service = TestBed.inject(ScreenSizeService);
    expect(service.size()).toBe('medium');
    large.set(true);
    expect(service.size()).toBe('large');
    large.set(false);
    small.set(true);
    expect(service.size()).toBe('small');
  });

  it('cesse d’écouter quand l’application est détruite', () => {
    TestBed.inject(ScreenSizeService);
    expect(small.listening + large.listening).toBe(2);
    TestBed.resetTestingModule();
    expect(small.listening + large.listening).toBe(0);
  });

  it('sans matchMedia (jsdom), l’écran est considéré « moyen »', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(TestBed.inject(ScreenSizeService).size()).toBe('medium');
  });
});

describe('resolveTracksPerPage', () => {
  it('mode automatique : 4, 6 ou 10 selon l’écran ; une valeur fixe est gardée telle quelle', () => {
    expect(resolveTracksPerPage('auto', 'small')).toBe(4);
    expect(resolveTracksPerPage('auto', 'medium')).toBe(6);
    expect(resolveTracksPerPage('auto', 'large')).toBe(10);
    expect(resolveTracksPerPage(20, 'small')).toBe(20);
  });
});
