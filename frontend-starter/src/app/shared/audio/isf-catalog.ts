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
  `vec2 p=(uv-.5)*vec2(RENDERSIZE.x/RENDERSIZE.y,1.); float r=max(length(p),.025);
   float a=atan(p.y,p.x); float f=IMG_NORM_PIXEL(spectrum,vec2(fract(a/6.283+0.5),.5)).r;
   float tunnel=pow(.5+.5*cos(log(r)*16.-TIME*1.5+f*3.),8.);
   color=mix(vec3(.05,.15,.4),vec3(.7,.15,.9),.5+.5*sin(a*3.+TIME*.2))*tunnel*(.3+energy)/(1.+r);`,
  `vec2 p=uv*vec2(6.,4.);float w=IMG_NORM_PIXEL(wave,vec2(uv.x,.5)).r-.5;
   float sea=sin(p.x+TIME*.3)+sin(p.x*1.7-TIME*.25)*.35;
   float ridge=exp(-abs(p.y-1.6-sea*.3-w*.7)*12.);
   color=vec3(.03,.25,.4)*(1.-uv.y)+vec3(.1,.8,.9)*ridge*(.5+energy);`,
  `vec2 p=(uv-.5)*3.;float cloud=0.;float scale=1.;
   for(int j=0;j<4;j++){cloud+=(sin(p.x*scale+TIME*.1)*cos(p.y*scale-TIME*.13)+1.)*.25/scale;scale*=2.;}
   float f=IMG_NORM_PIXEL(spectrum,vec2(uv.x,.5)).r;
   color=mix(vec3(.08,.02,.2),vec3(.4,.1,.6),clamp(cloud,0.,1.))*(.5+energy)+vec3(.1,.3,.5)*f;`,
  `vec2 p=(uv-.5)*vec2(RENDERSIZE.x/RENDERSIZE.y,1.);float r=length(p);
   float radiusSample=clamp(r,0.,1.);
   float f=IMG_NORM_PIXEL(spectrum,vec2(radiusSample,.5)).r;
   float ring=pow(.5+.5*cos(r*(45.+detail*25.)-TIME*1.2-f*5.),18.);
   color=mix(vec3(.1,.6,.9),vec3(.9,.35,.1),clamp(r,0.,1.))*ring*(.3+energy+f);`,
  `vec2 p=(uv-.5)*vec2(RENDERSIZE.x/RENDERSIZE.y,1.);float a=TIME*.15;
   p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;vec2 q=abs(fract(p*7.)-.5);
   float f=IMG_NORM_PIXEL(spectrum,vec2(uv.x,.5)).r;
   float d=max(q.x,q.y);float edge=exp(-abs(d-(.2+f*.15))*80.);
   color=vec3(.2+uv.x*.6,.7,.9-uv.y*.4)*edge*(.4+energy);`,
];
export const ISF_CATALOG = ['Onde', 'Anneaux', 'G\u00e9om\u00e9trie', 'Tunnel prismatique', 'Oc\u00e9an sonore', 'N\u00e9buleuse', 'Anneaux solaires', 'G\u00e9om\u00e9trie musicale'].map((name, index) => ({
  name, source: `/*${JSON.stringify({ ISFVSN: '2', CREDIT: 'M1 Projet Web — MIT', INPUTS: inputs })}*/
  void main(){ vec2 uv=isf_FragNormCoord; vec3 color=vec3(0.0); ${bodies[index]} gl_FragColor=vec4(color,1.0); }`,
}));
