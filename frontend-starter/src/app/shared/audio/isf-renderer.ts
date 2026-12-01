import { Renderer } from 'interactive-shader-format';
import { AudioAnalysisService } from '../services/audio-analysis.service';
import { AudioFeatures } from './audio-features';
import { VisualRenderer } from './visual-renderer';
import { ISF_CATALOG } from './isf-catalog';
import { isfHostSource, packAudioTexture } from './isf-host';

/** Host audio textures as one-row RGBA images; this engine's parser supports images. */
export class IsfRenderer implements VisualRenderer {
  private readonly gl: WebGLRenderingContext;
  private readonly renderer: Renderer;
  private readonly wave = document.createElement('canvas');
  private readonly spectrum = document.createElement('canvas');
  private readonly wavePixels: ImageData;
  private readonly spectrumPixels: ImageData;
  detail = 0.5;
  constructor(private readonly canvas: HTMLCanvasElement, private readonly audio: AudioAnalysisService, index: number) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL indisponible');
    this.gl = gl;
    this.wave.width = 2048; this.wave.height = 1;
    this.spectrum.width = 1024; this.spectrum.height = 1;
    this.wavePixels = new ImageData(2048, 1); this.spectrumPixels = new ImageData(1024, 1);
    this.renderer = new Renderer(gl);
    try {
      this.preset(index);
    } catch (error: unknown) { this.destroy(); throw error; }
  }
  preset(index: number): void {
    const entry = ISF_CATALOG[index];
    if (!entry) throw new Error('Shader indisponible');
    this.renderer.loadSource(isfHostSource(entry.source));
    if (!this.renderer.valid) throw new Error(String(this.renderer.error));
  }
  resize(_width: number, _height: number): void { /* Renderer reads the canvas dimensions. */ }
  render(time: number, delta: number, features: AudioFeatures, intensity: number): void {
    for (const [canvas, pixels, values] of [[this.wave, this.wavePixels, this.audio.waveform], [this.spectrum, this.spectrumPixels, this.audio.spectrum]] as const) {
      packAudioTexture(values, pixels.data, canvas === this.wave, intensity);
      canvas.getContext('2d')!.putImageData(pixels, 0, 0);
    }
    this.renderer.setValue('wave', this.wave); this.renderer.setValue('spectrum', this.spectrum);
    this.renderer.setValue('energy', features.energy * intensity); this.renderer.setValue('detail', this.detail);
    this.renderer.pushTextures();
    this.renderer.startTime = Date.now() - time * 1000;
    this.renderer.lastRenderTime = Date.now() - delta * 1000;
    this.renderer.draw(this.canvas);
  }
  destroy(): void {
    this.renderer?.cleanup();
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
