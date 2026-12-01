import { Injectable, signal } from '@angular/core';
import { AudioFeatures, band, rms, silentFeatures, smooth } from '../audio/audio-features';

/** Provided by the library page, never shared with the recorder's audio context. */
@Injectable()
export class AudioAnalysisService {
  readonly error = signal<string | null>(null);
  context?: AudioContext;
  source?: MediaElementAudioSourceNode;
  private analyser?: AnalyserNode;
  private media?: HTMLAudioElement;
  private readonly sources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
  readonly spectrum = new Uint8Array(1024);
  readonly waveform = new Uint8Array(2048).fill(128);
  readonly features: AudioFeatures = silentFeatures();

  async attach(media: HTMLAudioElement): Promise<void> {
    try {
      this.context ??= new AudioContext();
      if (this.media !== media) {
        const source = this.sources.get(media) ?? this.context.createMediaElementSource(media);
        this.sources.set(media, source);
        this.source?.disconnect();
        this.analyser ??= this.context.createAnalyser();
        this.analyser.fftSize = 2048;
        this.analyser.smoothingTimeConstant = 0;
        this.source = source;
        this.media = media;
        source.connect(this.analyser);
        // The only audible path. Visualizers connect a separate analysis branch.
        this.analyser.disconnect();
        this.analyser.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') await this.context.resume();
      this.error.set(null);
    } catch (error: unknown) {
      console.warn('[AudioAnalysis] Analyse indisponible', error);
      this.error.set('Analyse audio indisponible. Réessayez en cliquant sur Activer l’analyse.');
    }
  }

  get playing(): boolean { return !!this.media && !this.media.paused && !this.media.ended; }
  sample(delta: number): AudioFeatures {
    const active = this.playing && this.context?.state === 'running' && this.analyser;
    if (active) {
      this.analyser!.getByteFrequencyData(this.spectrum);
      this.analyser!.getByteTimeDomainData(this.waveform);
    } else {
      this.spectrum.fill(0);
      this.waveform.fill(128);
    }
    const rate = this.context?.sampleRate ?? 48000;
    const targets = {
      bass: band(this.spectrum, rate, 2048, 20, 250),
      mid: band(this.spectrum, rate, 2048, 250, 2000),
      treble: band(this.spectrum, rate, 2048, 2000, 12000),
      energy: rms(this.waveform),
    };
    for (const key of Object.keys(targets) as (keyof AudioFeatures)[]) {
      this.features[key] = smooth(this.features[key], targets[key], delta);
    }
    return this.features;
  }
  reset(): void {
    Object.assign(this.features, silentFeatures());
    this.spectrum.fill(0); this.waveform.fill(128);
  }
  destroy(): void {
    this.source?.disconnect(); this.analyser?.disconnect();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch((error: unknown) => console.warn('[AudioAnalysis] Fermeture', error));
    this.media = undefined; this.reset();
  }
}
