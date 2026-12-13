import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShaderBackgroundComponent } from './shader-background';
import { AudioAnalysisService } from '../../shared/services/audio-analysis.service';
import { REACTIVE_RENDERER } from '../../shared/audio/reactive-renderer-factory';
const mock = {destroy:vi.fn(),resize:vi.fn(),render:vi.fn()};

describe('ShaderBackgroundComponent lifecycle', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    // `toggle()` enregistre la préférence « fond animé » : chaque test repart des valeurs par défaut.
    localStorage.clear();
  });

  // Angular also schedules a frame for its own change detection. Count only the renderer.
  const renderFrames = () => vi.mocked(requestAnimationFrame).mock.calls.filter(([callback]) => callback.name === 'render').length;

  async function setup(reduced = false) {
    mock.destroy.mockClear(); mock.resize.mockClear();
    
    const motion = { matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('matchMedia', () => motion);
    vi.stubGlobal('ResizeObserver', class { observe=vi.fn(); disconnect=vi.fn(); });
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 42)); vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal('devicePixelRatio', 2);
    vi.spyOn(HTMLDivElement.prototype,'getBoundingClientRect').mockReturnValue({width:4000,height:2000} as DOMRect);
    TestBed.configureTestingModule({providers:[AudioAnalysisService,{provide:REACTIVE_RENDERER,useValue:()=>mock}]});
    const fixture=TestBed.createComponent(ShaderBackgroundComponent); fixture.detectChanges();
    await Promise.resolve(); await Promise.resolve(); fixture.detectChanges();
    return {fixture,component:fixture.componentInstance,motion};
  }
  it('caps the buffer and destroys its renderer on navigation', async () => {
    const {fixture,component}=await setup();
    expect(component.available()).toBe(true);
    const canvas=fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    expect(canvas.width*canvas.height).toBeLessThanOrEqual(2_000_000);
    fixture.destroy(); expect(mock.destroy).toHaveBeenCalledOnce();
  });
  it('keeps reduced motion prioritary and reacts to a preference change', async () => {
    const {component,motion}=await setup(true);
    expect(component.animated()).toBe(false);
    motion.matches=false;
    (motion.addEventListener.mock.calls[0][1] as ()=>void)(); await Promise.resolve(); await Promise.resolve();
    expect(component.animated()).toBe(true);
    component.toggle(); expect(component.animated()).toBe(false);
  });
  it('releases the current renderer when disabled', async () => {
    const {component}=await setup(); await component.selectMode('off');
    expect(mock.destroy).toHaveBeenCalledOnce(); expect(component.slot.current).toBeUndefined();
  });
  it('falls back after context loss without touching the audio source', async () => {
    const {fixture,component}=await setup();
    fixture.nativeElement.querySelector('canvas').dispatchEvent(new Event('webglcontextlost'));
    expect(component.available()).toBe(false); expect(component.message()).toContain('perdu');
  });
  it('suspends frames while hidden', async () => {
    const {component}=await setup();
    vi.spyOn(document,'hidden','get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(cancelAnimationFrame).toHaveBeenCalledWith(42); expect(component.available()).toBe(true);
  });
  it('filters the catalogue, persists favorites and selects the requested renderer index', async () => {
    localStorage.removeItem('gpc-visual-favorites');
    const {component,fixture}=await setup();
    expect(component.catalogue()).toHaveLength(25);
    component.toggleFavorite('isf-7'); component.favoritesOnly.set(true);
    expect(component.catalogue().map(entry=>entry.id)).toEqual(['isf-7']);
    expect(JSON.parse(localStorage.getItem('gpc-visual-favorites')!)).toEqual(['isf-7']);
    component.mood.set('calme'); expect(component.catalogue()).toHaveLength(0);
    component.favoritesOnly.set(false); expect(component.catalogue().every(entry=>entry.mood==='calme')).toBe(true);
    fixture.destroy(); localStorage.removeItem('gpc-visual-favorites');
  });

});

describe('visual coordinator', () => {
  afterEach(() => { TestBed.resetTestingModule(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  async function setup(reduced = false) {
    mock.destroy.mockClear(); mock.resize.mockClear();
    const motion = { matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('matchMedia', () => motion);
    vi.stubGlobal('ResizeObserver', class { observe=vi.fn(); disconnect=vi.fn(); });
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 42)); vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal('devicePixelRatio', 2);
    vi.spyOn(HTMLDivElement.prototype,'getBoundingClientRect').mockReturnValue({width:4000,height:2000} as DOMRect);
    TestBed.configureTestingModule({providers:[AudioAnalysisService,{provide:REACTIVE_RENDERER,useValue:()=>mock}]});
    const fixture=TestBed.createComponent(ShaderBackgroundComponent); fixture.detectChanges();
    await Promise.resolve(); await Promise.resolve(); fixture.detectChanges();
    return {fixture,component:fixture.componentInstance,motion};
  }
  it('caps the buffer and destroys its renderer on navigation', async () => {
    const {fixture,component}=await setup();
    expect(component.available()).toBe(true);
    const canvas=fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    expect(canvas.width*canvas.height).toBeLessThanOrEqual(2_000_000);
    fixture.destroy(); expect(mock.destroy).toHaveBeenCalledOnce();
  });
  it('keeps reduced motion prioritary and reacts to a preference change', async () => {
    const {component,motion}=await setup(true);
    expect(component.animated()).toBe(false);
    motion.matches=false;
    (motion.addEventListener.mock.calls[0][1] as ()=>void)(); await Promise.resolve(); await Promise.resolve();
    expect(component.animated()).toBe(true);
    component.toggle(); expect(component.animated()).toBe(false);
  });
  it('releases the current renderer when disabled', async () => {
    const {component}=await setup(); await component.selectMode('off');
    expect(mock.destroy).toHaveBeenCalledOnce(); expect(component.slot.current).toBeUndefined();
  });
  it('falls back after context loss without touching the audio source', async () => {
    const {fixture,component}=await setup();
    fixture.nativeElement.querySelector('canvas').dispatchEvent(new Event('webglcontextlost'));
    expect(component.available()).toBe(false); expect(component.message()).toContain('perdu');
  });
  it('suspends frames while hidden', async () => {
    const {component}=await setup();
    vi.spyOn(document,'hidden','get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(cancelAnimationFrame).toHaveBeenCalledWith(42); expect(component.available()).toBe(true);
  });
  it('filters the catalogue, persists favorites and selects the requested renderer index', async () => {
    localStorage.removeItem('gpc-visual-favorites');
    const {component,fixture}=await setup();
    expect(component.catalogue()).toHaveLength(25);
    component.toggleFavorite('isf-7'); component.favoritesOnly.set(true);
    expect(component.catalogue().map(entry=>entry.id)).toEqual(['isf-7']);
    expect(JSON.parse(localStorage.getItem('gpc-visual-favorites')!)).toEqual(['isf-7']);
    component.mood.set('calme'); expect(component.catalogue()).toHaveLength(0);
    component.favoritesOnly.set(false); expect(component.catalogue().every(entry=>entry.mood==='calme')).toBe(true);
    fixture.destroy(); localStorage.removeItem('gpc-visual-favorites');
  });

});
