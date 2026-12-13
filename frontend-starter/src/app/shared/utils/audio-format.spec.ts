import { describe, expect, it } from 'vitest';
import { formatLabel, originalExtension, safeFileName } from './audio-format';

describe('audio-format', () => {
  it('formatLabel : libellé court, ou le type MIME tel quel s’il est inconnu', () => {
    expect(formatLabel('audio/mpeg')).toBe('MP3');
    expect(formatLabel('audio/x-wav')).toBe('WAV');
    expect(formatLabel('audio/x-m4a')).toBe('M4A');
    expect(formatLabel('audio/flac')).toBe('audio/flac');
  });

  it('originalExtension : extension du nom si elle est connue, sinon celle du type MIME', () => {
    expect(originalExtension({ originalName: 'Blues.WAV', mimeType: 'audio/mpeg' })).toBe('wav');
    expect(originalExtension({ originalName: 'sans-extension', mimeType: 'audio/ogg' })).toBe('ogg');
    expect(originalExtension({ originalName: 'fichier.bak', mimeType: 'audio/mp4' })).toBe('m4a');
    expect(originalExtension({ originalName: 'x', mimeType: 'audio/flac' })).toBe('bin');
  });

  it('safeFileName : mêmes règles que le backend (accents gardés, caractères interdits retirés)', () => {
    expect(safeFileName('Mélodie d’été')).toBe('Mélodie d’été');
    expect(safeFileName('AC/DC: "Live" <2026>?*|')).toBe('AC DC Live 2026');
    expect(safeFileName('  points...  ')).toBe('points');
    expect(safeFileName('nul')).toBe('_nul');
    expect(safeFileName('   ')).toBe('piste');
    expect(safeFileName('', '')).toBe('');
    expect([...safeFileName('é'.repeat(150))].length).toBe(100);
  });
});
