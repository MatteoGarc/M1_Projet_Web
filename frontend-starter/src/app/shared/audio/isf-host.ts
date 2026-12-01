export const isfHostSource = (source: string): string => source.replace(/"TYPE"\s*:\s*"audio(?:FFT)?"/g, '"TYPE":"image"');

/** Mono one-row ISF texture, no allocation in the frame loop. */
export function packAudioTexture(values: Uint8Array, pixels: Uint8ClampedArray, waveform: boolean, intensity: number): void {
  for (let i = 0; i < values.length; i++) {
    const value = waveform ? 128 + (values[i] - 128) * intensity : values[i] * intensity;
    const offset = i * 4;
    pixels[offset] = value; pixels[offset + 1] = value; pixels[offset + 2] = value; pixels[offset + 3] = 255;
  }
}
