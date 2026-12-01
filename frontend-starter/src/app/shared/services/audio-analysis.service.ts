import { AudioReaction } from '../audio/audio-reaction';
import { Injectable, signal } from '@angular/core';
import { AudioFeatures, band, rms, silentFeatures, smooth } from '../audio/audio-features';

/** Provided by the library page, never shared with the recorder's audio context. */
@Injectable()
export class AudioAnalysisService {
  readonly reaction = new AudioReaction();
  private readonly floatSpectrum = new Float32Array(1024);
  private readonly floatWave = new Float32Array(2048);
  private lastPosition = 0;
  private readonly onDiscontinuity = (): void => { this.reaction.reset(false); this.features.attack = 0; };
  private readonly onSource = (): void => { this.reset(); };
  private listen(media: HTMLAudioElement, add: boolean): void {
    for (const event of ['pause', 'ended', 'seeking', 'playing']) {
      if (add) media.addEventListener(event, this.onDiscontinuity);
      else media.removeEventListener(event, this.onDiscontinuity);
    }
    if (add) media.addEventListener('loadstart', this.onSource);
    else media.removeEventListener('loadstart', this.onSource);
  }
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
        if (this.media) this.listen(this.media, false);
        this.reset(); this.media = media; this.listen(media, true);
        source.connect(this.analyser);
        // The only audible path. Visualizers connect a separate analysis branch.
        this.analyser.disconnect();
        this.analyser.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') { this.onDiscontinuity(); await this.context.resume(); }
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
    const position = this.media?.currentTime ?? 0;
    if (!active || Math.abs(position - this.lastPosition) > Math.max(0.5, delta * 2)) this.reaction.reset(false);
    this.lastPosition = position;
    this.features.attack = 0; this.features.impactStrength = 0; this.features.impactId = this.reaction.eventId;
    if (active && typeof this.analyser!.getFloatFrequencyData === 'function') {
      this.analyser!.getFloatFrequencyData(this.floatSpectrum);
      this.analyser!.getFloatTimeDomainData(this.floatWave);
      this.reaction.update(this.floatSpectrum, this.floatWave, this.context!.sampleRate, delta);
      this.features.bass = this.reaction.values[0]; this.features.mid = this.reaction.values[1];
      this.features.treble = this.reaction.values[2]; this.features.energy = this.reaction.values[3];
      this.features.attack = this.reaction.envelope;
      this.features.impactId = this.reaction.eventId; this.features.impactStrength = this.reaction.strength;
      return this.features;
    }
    const rate = this.context?.sampleRate ?? 48000;
    const targets = {
      bass: band(this.spectrum, rate, 2048, 20, 250),
      mid: band(this.spectrum, rate, 2048, 250, 2000),
      treble: band(this.spectrum, rate, 2048, 2000, 12000),
      energy: rms(this.waveform),
    };
    for (const key of Object.keys(targets) as (keyof typeof targets)[]) {
      this.features[key] = smooth(this.features[key], targets[key], delta);
    }
    return this.features;
  }
  reset(): void {
    this.reaction.reset();
    delete this.features.attack; delete this.features.impactId; delete this.features.impactStrength;
    Object.assign(this.features, silentFeatures());
    this.spectrum.fill(0); this.waveform.fill(128);
  }
  destroy(): void {
    if (this.media) this.listen(this.media, false);
    this.source?.disconnect(); this.analyser?.disconnect();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch((error: unknown) => console.warn('[AudioAnalysis] Fermeture', error));
    this.media = undefined; this.reset();
  }
}

