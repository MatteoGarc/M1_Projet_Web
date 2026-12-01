import { afterEach, expect, it, vi } from 'vitest';
import { ButterchurnRenderer } from './butterchurn-renderer';
import { AudioAnalysisService } from '../services/audio-analysis.service';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
function setup() {
  const loseContext=vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({getExtension:()=>({loseContext})} as unknown as WebGLRenderingContext);
  const audio=new AudioAnalysisService(); audio.context={} as AudioContext; audio.source={} as MediaElementAudioSourceNode;
  const visualizer={connectAudio:vi.fn(),disconnectAudio:vi.fn(),loadPreset:vi.fn(),setRendererSize:vi.fn(),render:vi.fn()};
  const adapter=new ButterchurnRenderer(document.createElement('canvas'),audio,()=>visualizer);
  return {adapter,visualizer,audio,loseContext};
}
it('disconnects only its analysis branch when leaving the mode',()=>{
  const {adapter,visualizer,audio,loseContext}=setup();
  expect(visualizer.connectAudio).toHaveBeenCalledExactlyOnceWith(audio.source);
  adapter.destroy();
  expect(visualizer.disconnectAudio).toHaveBeenCalledExactlyOnceWith(audio.source); expect(loseContext).toHaveBeenCalledOnce();
});
it('ignores a preset response received after destruction',async()=>{
  const {adapter,visualizer}=setup();
  let resolve!: (response:Response)=>void;
  vi.stubGlobal('fetch',()=>new Promise<Response>((done)=>{resolve=done;}));
  const pending=adapter.preset(0); adapter.destroy(); resolve(new Response(JSON.stringify({name:'obsolete'})));
  await pending; expect(visualizer.loadPreset).not.toHaveBeenCalled();
});
