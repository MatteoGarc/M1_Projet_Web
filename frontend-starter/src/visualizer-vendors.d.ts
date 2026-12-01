declare module 'butterchurn' {
  interface Visualizer {
    connectAudio(node: AudioNode): void; disconnectAudio(node: AudioNode): void;
    loadPreset(preset: unknown, seconds: number): void;
    setRendererSize(width: number, height: number): void;
    render(): void;
  }
  const butterchurn: { createVisualizer(context: AudioContext, canvas: HTMLCanvasElement, options: { width: number; height: number }): Visualizer };
  export default butterchurn;
}
declare module 'interactive-shader-format' {
  export class Renderer {
    constructor(gl: WebGLRenderingContext);
    valid: boolean; error: unknown;
    startTime: number; lastRenderTime: number;
    loadSource(source: string): void; setValue(name: string, value: number | HTMLCanvasElement): void;
    pushTextures(): void; draw(canvas: HTMLCanvasElement): void; cleanup(): void;
  }
}
