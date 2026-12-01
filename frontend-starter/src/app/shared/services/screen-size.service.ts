import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { ScreenSize } from '../models/preferences.model';

/** Téléphone : même seuil que la mise en page sur une colonne (`@media (max-width: 720px)`). */
export const SMALL_SCREEN_QUERY = '(max-width: 720px)';
/** Grand écran d'ordinateur. */
export const LARGE_SCREEN_QUERY = '(min-width: 1440px)';

/**
 * Taille de l'écran (téléphone, écran moyen, grand écran), dans un Signal
 * mis à jour en direct : rotation d'un téléphone, fenêtre redimensionnée,
 * écran externe branché…
 *
 * `matchMedia` ne prévient qu'au franchissement d'un seuil : contrairement à
 * l'événement `resize`, il ne se déclenche pas à chaque pixel.
 * Sans `matchMedia` (jsdom dans les tests), l'écran est considéré « moyen ».
 */
@Injectable({ providedIn: 'root' })
export class ScreenSizeService {
  readonly size = signal<ScreenSize>('medium');

  constructor() {
    if (typeof window.matchMedia !== 'function') return;
    const small = window.matchMedia(SMALL_SCREEN_QUERY);
    const large = window.matchMedia(LARGE_SCREEN_QUERY);
    const update = (): void => {
      const size: ScreenSize = small.matches ? 'small' : large.matches ? 'large' : 'medium';
      if (size !== this.size()) console.debug(`[ScreenSizeService] Écran : ${size}`);
      this.size.set(size);
    };
    update();
    small.addEventListener('change', update);
    large.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => {
      small.removeEventListener('change', update);
      large.removeEventListener('change', update);
    });
  }
}
