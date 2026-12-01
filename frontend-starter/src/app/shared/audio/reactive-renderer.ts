import { ReactiveMapping } from './reactive-mapping';
import { AudioFeatures } from './audio-features';
import { VisualRenderer } from './visual-renderer';
import { FRAGMENT_SHADER, VERTEX_SHADER } from '../../components/shader-background/shader-source';

export class ReactiveRenderer implements VisualRenderer {
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly buffer: WebGLBuffer;
  private readonly shaders: WebGLShader[] = [];
  private readonly mapping = new ReactiveMapping();
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL indisponible');
    this.gl = gl;
    const program = gl.createProgram();
    const buffer = gl.createBuffer();
    if (!program || !buffer) throw new Error('Allocation WebGL impossible');
    this.program = program; this.buffer = buffer;
    try {
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]] as const) {
        const shader = gl.createShader(type);
        if (!shader) throw new Error('Shader indisponible');
        this.shaders.push(shader); gl.shaderSource(shader, source); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Compilation impossible');
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Liaison impossible');
      gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    } catch (error: unknown) { this.destroy(); throw error; }
  }
  resize(width: number, height: number): void { this.gl.viewport(0, 0, width, height); }
  render(_time: number, delta: number, bands: AudioFeatures, intensity: number): void {
    const gl = this.gl;
    this.mapping.update(bands, intensity, delta);
    gl.uniform1f(gl.getUniformLocation(this.program, 'iTime'), this.mapping.phase);
    gl.uniform1f(gl.getUniformLocation(this.program, 'intensity'), intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'attack'), this.mapping.attack);
    gl.uniform2f(gl.getUniformLocation(this.program, 'impactWave'), this.mapping.waveAge, this.mapping.waveStrength);
    gl.uniform4f(gl.getUniformLocation(this.program, 'audioBands'), bands.bass, bands.mid, bands.treble, bands.energy);
    gl.uniform3f(gl.getUniformLocation(this.program, 'iResolution'), gl.drawingBufferWidth, gl.drawingBufferHeight, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  destroy(): void {
    this.gl.deleteBuffer(this.buffer); this.gl.deleteProgram(this.program);
    this.shaders.forEach((shader) => this.gl.deleteShader(shader)); this.shaders.length = 0;
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
