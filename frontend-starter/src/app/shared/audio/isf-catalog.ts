// Original project shaders, licensed under MIT. Single-pass ISF 2 catalogue.
const inputs = [
  { NAME: 'wave', TYPE: 'audio' }, { NAME: 'spectrum', TYPE: 'audioFFT' },
  { NAME: 'energy', TYPE: 'float', DEFAULT: 0, MIN: 0, MAX: 1 },
  { NAME: 'detail', TYPE: 'float', DEFAULT: 0.5, MIN: 0, MAX: 1 },
];
const bodies = [
  `float w = IMG_NORM_PIXEL(wave, vec2(uv.x,0.5)).r;
   float line = exp(-abs(uv.y-(0.5+(w-0.5)*0.8))*120.0);
   color = vec3(0.1,0.8,0.95)*line;`,
  `vec2 p=(uv-0.5)*vec2(RENDERSIZE.x/RENDERSIZE.y,1.0);
   float f=IMG_NORM_PIXEL(spectrum,vec2(clamp(length(p),0.0,1.0),0.5)).r;
   float rings=0.5+0.5*cos(length(p)*(30.0+detail*40.0)-TIME*0.8-f*4.0);
   color=vec3(0.15,0.5,0.9)*pow(rings,8.0)*(0.2+energy+f);`,
  `vec2 p=uv*vec2(12.0,8.0); float f=IMG_NORM_PIXEL(spectrum,vec2(uv.x,0.5)).r;
   vec2 cell=abs(fract(p)-0.5);
   float shape=1.0-smoothstep(0.15+f*0.2,0.2+f*0.2,max(cell.x,cell.y));
   color=shape*vec3(0.1+detail*0.4,0.5+energy*0.4,0.8)*(0.3+f);`,
];
export const ISF_CATALOG = ['Onde', 'Anneaux', 'Géométrie'].map((name, index) => ({
  name, source: `/*${JSON.stringify({ ISFVSN: '2', CREDIT: 'M1 Projet Web — MIT', INPUTS: inputs })}*/
  void main(){ vec2 uv=isf_FragNormCoord; vec3 color=vec3(0.0); ${bodies[index]} gl_FragColor=vec4(color,1.0); }`,
}));
