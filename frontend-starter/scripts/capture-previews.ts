import { ButterchurnRenderer } from '../src/app/shared/audio/butterchurn-renderer';
import { IsfRenderer } from '../src/app/shared/audio/isf-renderer';
import { VISUAL_CATALOG } from '../src/app/shared/audio/visual-catalog';
import type { AudioAnalysisService } from '../src/app/shared/services/audio-analysis.service';

// Offline catalogue capture harness: synthetic input, no microphone or audible output.
async function capture(): Promise<void> {
  const context = new AudioContext();
  const oscillator = context.createOscillator(); oscillator.frequency.value = 110;
  const gain = context.createGain(); gain.gain.value = 0.3;
  oscillator.connect(gain); oscillator.start(); await context.resume();
  const waveform = new Uint8Array(2048), spectrum = new Uint8Array(1024);
  for (let i=0;i<waveform.length;i++) waveform[i]=128+Math.round(65*Math.sin(i*.065)+20*Math.sin(i*.17));
  for (let i=0;i<spectrum.length;i++) spectrum[i]=Math.round(180*Math.exp(-i/170)*(0.6+0.4*Math.cos(i*.04)**2));
  const audio = {context,source:gain,waveform,spectrum} as unknown as AudioAnalysisService;
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;document.body.append(canvas);
  const features={bass:.55,mid:.4,treble:.3,energy:.5};
  let butter: ButterchurnRenderer | undefined;
  let isf: IsfRenderer | undefined;
  const results=[];
  try {
    for (const entry of VISUAL_CATALOG) {
      if(entry.mode==='butterchurn') {
        butter ??= new ButterchurnRenderer(canvas,audio);
        await butter.preset(entry.index,0);
        for(let frame=0;frame<90;frame++){butter.render(frame/30,1/30,features,1);await new Promise(r=>setTimeout(r,16));}
        butter.render(3,1/30,features,1);
      } else {
        if(butter){butter.destroy();butter=undefined;canvas.remove();}
        if(!isf){const surface=document.createElement('canvas');surface.width=640;surface.height=360;surface.id='isf';document.body.append(surface);isf=new IsfRenderer(surface,audio,entry.index);}
        else isf.preset(entry.index);
        isf.render(3,1/30,features,1);
      }
      const surface=entry.mode==='butterchurn'?canvas:document.querySelector<HTMLCanvasElement>('#isf')!;
      // Serialize in the same task as draw: WebGL's default drawing buffer is ephemeral.
      const data=surface.toDataURL('image/jpeg',.88);
      const response=await fetch('/capture/'+entry.id,{method:'POST',body:data});
      if(!response.ok)throw Error('Saving '+entry.id);
      results.push(entry.id);
      document.title=`Captured ${results.length}/25`;
    }
    (window as unknown as {captureResults:string[]}).captureResults=results;
    document.title='Capture complete';
  } finally {butter?.destroy();isf?.destroy();oscillator.stop();await context.close();}
}
document.querySelector('button')!.addEventListener('click',()=>{void capture().catch(error=>{document.title='Capture failed';document.body.append(String(error));});},{once:true});
