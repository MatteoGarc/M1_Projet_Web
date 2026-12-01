import butterchurn from 'butterchurn';
import { VisualRenderer } from './visual-renderer';
import { AudioFeatures } from './audio-features';
import { AudioAnalysisService } from '../services/audio-analysis.service';

export const BUTTER_PRESETS = ['Geiss + Flexi + Martin — disconnected', 'Geiss + Rovastar — Notions Of Tonality 2'];
export class ButterchurnRenderer implements VisualRenderer {
  private readonly visualizer: ReturnType<typeof butterchurn.createVisualizer>;
  private readonly source: AudioNode;
  private generation = 0;
  constructor(private readonly canvas: HTMLCanvasElement, audio: AudioAnalysisService, create = butterchurn.createVisualizer) {
    if (!audio.context || !audio.source) throw new Error('Lancez un morceau pour activer Butterchurn.');
    if (!canvas.getContext('webgl2')) throw new Error('Butterchurn nécessite WebGL 2.');
    this.source = audio.source;
    this.visualizer = create(audio.context, canvas, { width: canvas.width, height: canvas.height });
    this.visualizer.connectAudio(this.source);
  }
  async preset(index: number, blend = 2.5): Promise<void> {
    const generation = ++this.generation;
    const response = await fetch(new URL(`visualizers/butter-${index}.json`, document.baseURI));
    if (!response.ok) throw new Error('Preset indisponible');
    const preset: unknown = await response.json();
    if (generation === this.generation) this.visualizer.loadPreset(preset, blend);
  }
  resize(width: number, height: number): void { this.visualizer.setRendererSize(width, height); }
  render(_time: number, _delta: number, _bands: AudioFeatures, intensity: number): void {
    this.canvas.style.opacity = String(intensity);
    this.visualizer.render();
  }
  destroy(): void {
    this.generation++;
    this.visualizer.disconnectAudio(this.source);
    this.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
