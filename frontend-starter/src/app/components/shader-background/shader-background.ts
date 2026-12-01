import { VISUAL_CATALOG, VisualEntry, readFavorites } from '../../shared/audio/visual-catalog';
import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, NgZone, signal, viewChild } from '@angular/core';
import { PreferencesService } from '../../shared/services/preferences.service';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shader-source';

const FRAME_INTERVAL = 1000 / 30;
const MAX_PIXELS = 2_000_000;
import { AudioAnalysisService } from '../../shared/services/audio-analysis.service';
import { VisualMode } from '../../shared/audio/visual-renderer';
import { RendererSlot } from '../../shared/audio/renderer-slot';
import { REACTIVE_RENDERER } from '../../shared/audio/reactive-renderer-factory';

@Component({
  selector: 'app-shader-background',
  templateUrl: './shader-background.html',
  styleUrl: './shader-background.css',
})
export class ShaderBackgroundComponent {
  readonly audio = inject(AudioAnalysisService, { optional: true }) ?? new AudioAnalysisService();
  private readonly zone = inject(NgZone);
  private readonly preferences = inject(PreferencesService);
  readonly reducedMotion = signal(false);
  /** Choix de l'utilisateur, mémorisé dans ses préférences (bouton ci-dessous ou page Paramètres). */
  readonly enabled = computed(() => this.preferences.preferences().backgroundAnimation);
  private readonly createReactive = inject(REACTIVE_RENDERER);
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('surface');
  readonly mode = signal<VisualMode>('reactive');
  readonly available = signal(false);
  readonly loading = signal(false);
  readonly message = signal('');
  readonly sensitivity = signal(1);
  readonly intensity = signal(0.55);
  readonly selection = signal(0);
  readonly automatic = signal(false);
  readonly immersive = signal(false);
  readonly detail = signal(0.5);
  readonly names = computed(() => VISUAL_CATALOG.filter(entry => entry.mode === this.mode()).map(entry => entry.name));
  readonly mood = signal('all');
  readonly favoritesOnly = signal(false);
  readonly favorites = signal<string[]>(readFavorites(localStorage));
  readonly catalogue = computed(() => VISUAL_CATALOG.filter(entry =>
    (this.mood() === 'all' || entry.mood === this.mood()) && (!this.favoritesOnly() || this.favorites().includes(entry.id))));
  toggleFavorite(id: string): void {
    this.favorites.update(values => values.includes(id) ? values.filter(value => value !== id) : [...values, id]);
    try { localStorage.setItem('gpc-visual-favorites', JSON.stringify(this.favorites())); } catch { /* Storage may be disabled. */ }
  }
  async chooseVisual(entry: VisualEntry): Promise<void> {
    if (this.mode() === entry.mode && this.available()) { await this.selectPreset(entry.index); return; }
    this.mode.set(entry.mode); this.selection.set(entry.index); this.time = 0; this.cycle = 0;
    await this.initialize();
  }
  readonly animated = computed(() => this.enabled() && !this.reducedMotion() && this.available() && this.mode() !== 'off');
  readonly slot = new RendererSlot();
  private canvas?: HTMLCanvasElement;
  private observer?: ResizeObserver;
  private intersection?: IntersectionObserver;
  private motion?: MediaQueryList;
  private frame: number | null = null;
  private last: number | null = null;
  private time = 0;
  private cycle = 0;
  private destroyed = false;
  private visible = true;
  private width = 0;
  private height = 0;

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => {
      if (typeof matchMedia !== 'function') return;
      this.motion = matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion.set(this.motion.matches);
      this.motion.addEventListener('change', this.onMotion);
      document.addEventListener('visibilitychange', this.sync);
      document.addEventListener('fullscreenchange', this.onFullscreen);
      document.addEventListener('keydown', this.onKey);
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.host().nativeElement);
      if (typeof IntersectionObserver !== 'undefined') {
        this.intersection = new IntersectionObserver(([entry]) => { this.visible = entry.isIntersecting; this.sync(); });
        this.intersection.observe(this.host().nativeElement);
      }
      void this.selectMode('reactive');
    }));
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true; this.stop(); this.slot.clear();
      this.detachCanvas();
      this.observer?.disconnect(); this.intersection?.disconnect();
      this.motion?.removeEventListener('change', this.onMotion);
      document.removeEventListener('visibilitychange', this.sync);
      document.removeEventListener('fullscreenchange', this.onFullscreen);
      document.removeEventListener('keydown', this.onKey);
    });
  }
  toggle(): void {
    this.preferences.update({ backgroundAnimation: !this.enabled() });
    this.zone.runOutsideAngular(this.syncAnimation);
  }
  async selectMode(mode: VisualMode): Promise<void> {
    this.mode.set(mode); this.selection.set(0); this.time = 0; this.cycle = 0;
    await this.initialize();
  }
  changeMode(value: string): void {
    if (value === 'off' || value === 'reactive' || value === 'butterchurn' || value === 'isf') void this.selectMode(value);
  }
  private async initialize(): Promise<void> {
    this.stop(); this.slot.clear(); this.detachCanvas();
    this.available.set(false); this.message.set(''); this.loading.set(false);
    const mode = this.mode();
    if (mode === 'off' || this.reducedMotion() || this.destroyed) return;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
    canvas.addEventListener('webglcontextlost', this.onLost);
    this.host().nativeElement.appendChild(canvas); this.canvas = canvas;
    this.loading.set(true);
    try {
      const accepted = await this.slot.replace(async () => {
        if (mode === 'reactive') return this.createReactive(canvas);
        if (mode === 'isf') {
          const { IsfRenderer } = await import('../../shared/audio/isf-renderer');
          return new IsfRenderer(canvas, this.audio, this.selection());
        }
        const { ButterchurnRenderer } = await import('../../shared/audio/butterchurn-renderer');
        const renderer = new ButterchurnRenderer(canvas, this.audio);
        try { await renderer.preset(this.selection(), 0); return renderer; }
        catch (error: unknown) { renderer.destroy(); throw error; }
      });
      if (!accepted || this.destroyed) return;
      this.available.set(true); this.resize(); this.sync();
    } catch (error: unknown) {
      if (canvas !== this.canvas || this.destroyed) return;
      console.warn('[Visuals] Mode indisponible', error);
      this.message.set(error instanceof Error ? error.message : 'Visualisation indisponible');
      this.slot.clear();
    } finally { if (canvas === this.canvas) this.loading.set(false); }
  }
  async selectPreset(index: number): Promise<void> {
    this.selection.set(index); this.cycle = 0; this.message.set('');
    if (this.mode() === 'isf') {
      try { (this.slot.current as import('../../shared/audio/isf-renderer').IsfRenderer | undefined)?.preset(index); }
      catch (error: unknown) { this.message.set('Shader indisponible'); console.warn('[Visuals]', error); }
    }
    else if (this.mode() === 'butterchurn') {
      const renderer = this.slot.current as import('../../shared/audio/butterchurn-renderer').ButterchurnRenderer | undefined;
      try { await renderer?.preset(index); }
      catch (error: unknown) { this.message.set('Preset indisponible'); console.warn('[Visuals]', error); }
    }
  }
  toggle(): void { this.enabled.update((value) => !value); this.zone.runOutsideAngular(this.sync); }
  setIntensity(value: string): void { this.intensity.set(Math.min(1, Math.max(0, Number(value) || 0))); }
  setSensitivity(value: string): void {
    const gain = Number(value);
    this.sensitivity.set(Number.isFinite(gain) ? Math.min(2, Math.max(0.5, gain)) : 1);
    this.audio.reaction.sensitivity = this.sensitivity();
  }
  resetSettings(): void { this.intensity.set(0.55); this.setSensitivity('1'); }
  async toggleImmersive(): Promise<void> {
    if (this.immersive()) {
      if (document.fullscreenElement === this.host().nativeElement) await document.exitFullscreen();
      this.immersive.set(false);
    } else {
      this.immersive.set(true);
      try { await this.host().nativeElement.requestFullscreen?.(); }
      catch (error: unknown) { console.debug('[Visuals] Vue immersive intégrée', error); }
    }
    requestAnimationFrame(() => { if (!this.destroyed) this.resize(); });
  }
  private readonly onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') { this.immersive.set(false); this.resize(); } };
  private readonly onFullscreen = (): void => { if (!document.fullscreenElement) this.immersive.set(false); this.resize(); };
  private readonly onMotion = (): void => {
    this.reducedMotion.set(this.motion?.matches ?? false);
    void this.initialize();
  };
  private readonly onLost = (): void => {
    this.stop(); this.slot.clear(); this.available.set(false); this.message.set('Contexte graphique perdu. Resélectionnez un mode.');
  };
  private detachCanvas(): void {
    this.canvas?.removeEventListener('webglcontextlost', this.onLost);
    this.canvas?.remove(); this.canvas = undefined;
  }
  private resize(): void {
    if (!this.canvas) return;
    const bounds = this.host().nativeElement.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2_000_000 / Math.max(1, bounds.width * bounds.height)));
    this.width = Math.floor(bounds.width * ratio); this.height = Math.floor(bounds.height * ratio);
    if (this.width > 0 && this.height > 0) {
      this.canvas.width = this.width; this.canvas.height = this.height;
      this.slot.current?.resize(this.width, this.height);
    }
    this.sync();
  }
  private readonly sync = (): void => {
    if (!this.animated() || document.hidden || !this.width || !this.height || (!this.visible && this.mode() !== 'reactive')) this.stop();
    else if (this.frame === null) this.frame = requestAnimationFrame(this.render);
  };
  private readonly render = (now: number): void => {
    this.frame = null;
    if (!this.animated() || document.hidden) return;
    if (this.last === null || now - this.last >= 1000 / 60 - 0.5) {
      const elapsed = this.last === null ? 0 : (now - this.last) / 1000;
      if (elapsed > 0.25) this.audio.reaction.reset(false);
      const delta = Math.min(0.1, elapsed);
      this.last = now;
      const bands = this.audio.sample(delta);
      const hasMedia = !!this.audio.source;
      const moving = this.audio.playing || (!hasMedia && this.mode() === 'reactive');
      if (moving) this.time += delta;
      try {
        if (this.mode() === 'reactive' || moving || bands.energy > 0.005) {
          const renderer = this.slot.current;
          if (this.mode() === 'isf' && renderer) (renderer as import('../../shared/audio/isf-renderer').IsfRenderer).detail = this.detail();
          renderer?.render(this.time, moving ? delta : 0, bands, this.intensity());
        }
        if (moving && this.mode() === 'butterchurn' && this.automatic()) {
          this.cycle += delta;
          if (this.cycle >= 30) void this.selectPreset((this.selection() + 1) % this.names().length);
        }
      } catch (error: unknown) { console.warn('[Visuals] Rendu interrompu', error); this.onLost(); return; }
    }
    this.frame = requestAnimationFrame(this.render);
  };
  private stop(): void { if (this.frame !== null) cancelAnimationFrame(this.frame); this.frame = null; this.last = null; this.audio.reaction.reset(false); }
}
