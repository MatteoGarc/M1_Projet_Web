import { afterEach, expect, it, vi } from 'vitest';
import { AudioAnalysisService } from './audio-analysis.service';
afterEach(()=>vi.unstubAllGlobals());
function setup() {
  const source={connect:vi.fn(),disconnect:vi.fn()};
  const analyser={connect:vi.fn(),disconnect:vi.fn(),fftSize:0,smoothingTimeConstant:0,
    getByteFrequencyData:(values:Uint8Array)=>values.fill(200), getByteTimeDomainData:(values:Uint8Array)=>values.fill(200)};
  const context={state:'running',sampleRate:48000,destination:{},resume:vi.fn(),close:vi.fn(async()=>undefined),
    createMediaElementSource:vi.fn(()=>source),createAnalyser:()=>analyser};
  vi.stubGlobal('AudioContext',class { constructor(){return context;} });
  return {context,source,analyser,service:new AudioAnalysisService()};
}
it('reuses a media source and keeps exactly one audible output',async()=>{
  const {service,context,source,analyser}=setup();
  const media=document.createElement('audio'); await service.attach(media); await service.attach(media);
  expect(context.createMediaElementSource).toHaveBeenCalledOnce();
  expect(source.connect).toHaveBeenCalledOnce(); expect(analyser.connect).toHaveBeenCalledExactlyOnceWith(context.destination);
  service.destroy(); expect(context.close).toHaveBeenCalledOnce();
});
it('resets the envelope between tracks and decays when paused',async()=>{
  const {service}=setup(); const media=document.createElement('audio');
  vi.spyOn(media,'paused','get').mockReturnValue(false); await service.attach(media);
  expect(service.sample(1).energy).toBeGreaterThan(0);
  vi.spyOn(media,'paused','get').mockReturnValue(true);
  expect(service.sample(10).energy).toBeCloseTo(0);
  service.reset(); expect(service.features).toEqual({bass:0,mid:0,treble:0,energy:0});
});
it('connects a new DOM media element and disconnects the old source',async()=>{
  const {service,source,context}=setup(); await service.attach(document.createElement('audio'));
  await service.attach(document.createElement('audio'));
  expect(source.disconnect).toHaveBeenCalledOnce(); expect(context.createMediaElementSource).toHaveBeenCalledTimes(2);
});
