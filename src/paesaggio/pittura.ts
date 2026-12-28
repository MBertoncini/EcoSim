import * as THREE from 'three';
import { Passata, type Luce } from './luce.ts';

/**
 * I prelievi della pennellata, uguali per ogni punto: otto settori di un disco, che si sovrappongono un poco.
 * I pesi si calcolano qui una volta sola, e allo shader restano le letture e le somme.
 */
const MACCHIA = ((): string => {
  const righe: string[] = [];
  const punti: [number, number][] = [[0, 0]];
  for (const [raggio, quanti, giro] of [[0.3, 8, 0], [0.58, 12, 0.13], [0.88, 20, 0.05]]) for (let i = 0; i < quanti; i++) {
    const a = ((i + giro) / quanti) * Math.PI * 2;
    punti.push([Math.cos(a) * raggio, Math.sin(a) * raggio]);
  }
  for (const [x, y] of punti) {
    const pesi = Array.from({ length: 8 }, (_, k) => {
      const a = (k * Math.PI) / 4;
      // Avanti lungo il settore, e di lato.
      const [u, v] = [-Math.sin(a) * x + Math.cos(a) * y, Math.cos(a) * x + Math.sin(a) * y];
      return Math.max(0, u + 0.33 - 0.84 * v * v) ** 2;
    });
    const tot = pesi.reduce((p, q) => p + q, 0);
    const g = Math.exp(-2.2 * (x * x + y * y)) / Math.max(tot, 1e-5);
    righe.push(`c=texture2D(uT,vUv+A1*(${x.toFixed(4)})+B1*(${y.toFixed(4)})).rgb;e=c*c;`);
    pesi.forEach((p, k) => {
      if (p * g > 1e-3) righe.push(`m[${k}]+=vec4(c,1.)*${(p * g).toFixed(5)};d[${k}]+=e*${(p * g).toFixed(5)};`);
    });
  }
  return righe.join('\n');
})();

/**
 * Dal rendering al quadro: ogni punto prende il colore della zona più uniforme che ha intorno,
 * cercata lungo la direzione delle forme. Ne escono pennellate che seguono crinali, rami e onde.
 */
export class Pittura {
  /** Quanto è spinta la pennellata, 0..1. */
  forza = 1;
  readonly scena: THREE.WebGLRenderTarget;
  private luci: THREE.WebGLRenderTarget[];
  private piena: THREE.WebGLRenderTarget;
  private verso: THREE.WebGLRenderTarget[];
  private dipinta: THREE.WebGLRenderTarget;
  private p: Record<'chiari' | 'sfoca' | 'tono' | 'forme' | 'liscia' | 'pennello' | 'tela', Passata>;
  private px = { value: new THREE.Vector2() };

  constructor(luce: Luce) {
    const f = (tipo: THREE.TextureDataType, extra: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(2, 2, { type: tipo, depthBuffer: false, ...extra });
    this.scena = f(THREE.HalfFloatType, { depthBuffer: true, samples: 4 });
    this.luci = [f(THREE.HalfFloatType), f(THREE.HalfFloatType)];
    this.piena = f(THREE.UnsignedByteType);
    this.verso = [f(THREE.HalfFloatType), f(THREE.HalfFloatType)];
    this.dipinta = f(THREE.UnsignedByteType);
    const T = (t: THREE.WebGLRenderTarget): THREE.IUniform => ({ value: t.texture });
    const px = this.px;
    this.p = {
      chiari: new Passata('uniform sampler2D uT;void main(){vec3 c=texture2D(uT,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c*smoothstep(.8,2.2,l),vec3(6.)),1.);}', { uT: T(this.scena) }),
      sfoca: new Passata('uniform sampler2D uT;uniform vec2 uD;void main(){vec3 c=vec3(0.);float k=0.;for(int i=-7;i<=7;i++){float w=exp(-float(i*i)/20.);c+=texture2D(uT,vUv+uD*float(i)).rgb*w;k+=w;}gl_FragColor=vec4(c/k,1.);}', { uT: { value: null }, uD: { value: new THREE.Vector2() } }),
      // Prima si porta tutto in tinte da tavolozza: ombre fredde, luci calde, mai nero pieno.
      tono: new Passata(`uniform sampler2D uT,uL;uniform float uB,uN;
vec3 film(vec3 x){x*=.82;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 s=texture2D(uT,vUv);vec3 c=s.rgb+texture2D(uL,vUv).rgb*uB;c=pow(film(c),vec3(1./2.2));
 float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14);c=mix(c,c*vec3(.93,.95,1.12)+vec3(.012,.008,.03),smoothstep(.45,0.,l));c=mix(c,c*vec3(1.03,1.,.94),smoothstep(.5,1.,l));
 // Di notte l'occhio perde quasi tutti i colori, e resta l'azzurro.
 c=mix(c,l*vec3(.72,.92,1.22),uN*.62);
 // Un velo di grana: senza, nel buio i gradini degli otto bit diventano curve di livello sotto il pennello.
 vec2 p=fract(gl_FragCoord.xy*vec2(.1234,.4562));p+=dot(p,p.yx+45.32);c+=(fract((p.x+p.y)*p.x*37.)-.5)*(2./255.);
 gl_FragColor=vec4(clamp(c,0.,1.),s.a);}`, { uT: T(this.scena), uL: T(this.luci[1]), uB: { value: 0.2 }, uN: luce.u.uStelle }),
      forme: new Passata(`uniform sampler2D uT;uniform vec2 uPx;vec3 t(float x,float y){return texture2D(uT,vUv+vec2(x,y)*uPx).rgb;}
void main(){vec3 a=t(-1.,-1.),b=t(0.,-1.),c=t(1.,-1.),d=t(-1.,0.),e=t(1.,0.),f=t(-1.,1.),g=t(0.,1.),h=t(1.,1.);
 vec3 x=(c+2.*e+h-a-2.*d-f)*.25,y=(f+2.*g+h-a-2.*b-c)*.25;gl_FragColor=vec4(dot(x,x),dot(y,y),dot(x,y),texture2D(uT,vUv).a);}`, { uT: T(this.piena), uPx: px }),
      liscia: new Passata('uniform sampler2D uT;uniform vec2 uD;void main(){vec4 c=vec4(0.);float k=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);c+=texture2D(uT,vUv+uD*float(i))*w;k+=w;}gl_FragColor=c/k;}', { uT: { value: null }, uD: { value: new THREE.Vector2() } }),
      pennello: new Passata(`precision highp float;uniform sampler2D uT,uF;uniform vec2 uPx;uniform float uR;
void main(){vec4 q=texture2D(uF,vUv);float s=sqrt(max((q.x-q.y)*(q.x-q.y)+4.*q.z*q.z,0.));float l1=.5*(q.x+q.y+s),l2=.5*(q.x+q.y-s);
 vec2 v=vec2(l1-q.x,-q.z);v=length(v)>1e-6?normalize(v):vec2(.8,.6);float A=l1+l2>1e-6?(l1-l2)/(l1+l2):0.;
 // Dove il colore è quasi piatto le forme non ci sono: seguirne i gradini disegnerebbe venature da legno. Lì il pennello va dritto.
 v=mix(vec2(.8,.6)*(dot(v,vec2(.8,.6))<0.?-1.:1.),v,smoothstep(2e-5,3e-4,.5*(q.x+q.y+s)));v=normalize(v+1e-5);
 float R=uR*(1.-.78*q.w);
 if(R<1.){gl_FragColor=texture2D(uT,vUv);return;}
 float a=R*clamp(1.+A,1.,2.),b=R*clamp(1./(1.+A),.5,1.);
 vec4 m[8];vec3 d[8];for(int k=0;k<8;k++){m[k]=vec4(0.);d[k]=vec3(0.);}
 vec2 A1=v*a*uPx,B1=vec2(-v.y,v.x)*b*uPx;vec3 c,e;
${MACCHIA}
 vec4 o=vec4(0.);for(int k=0;k<8;k++){if(m[k].w<1e-5)continue;c=m[k].rgb/m[k].w;vec3 y=abs(d[k]/m[k].w-c*c);float t=y.r+y.g+y.b;
  float w=1./(1.+pow(900.*t,4.));o+=vec4(c*w,w);}
 gl_FragColor=vec4(o.w>0.?o.rgb/o.w:texture2D(uT,vUv).rgb,q.w);}`, { uT: T(this.piena), uF: T(this.verso[1]), uPx: px, uR: { value: 6 } }),
      // Il colore ha uno spessore: la luce radente ne prende i bordi, sopra la trama della tela.
      tela: new Passata(`precision highp float;uniform sampler2D uT,uF;uniform vec2 uPx;uniform float uK,uP;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float l(vec2 u){return dot(texture2D(uT,u).rgb,vec3(.3,.59,.11));}
void main(){vec4 s=texture2D(uT,vUv);vec3 c=s.rgb;vec4 q=texture2D(uF,vUv);float e=sqrt(max((q.x-q.y)*(q.x-q.y)+4.*q.z*q.z,0.));vec2 v=vec2(.5*(q.x+q.y+e)-q.x,-q.z);v=length(v)>1e-6?normalize(v):vec2(.8,.6);
 v=mix(vec2(.8,.6)*(dot(v,vec2(.8,.6))<0.?-1.:1.),v,smoothstep(2e-5,3e-4,.5*(q.x+q.y+e)));v=normalize(v+1e-5);
 vec2 g=gl_FragCoord.xy/uP;
 // I solchi lasciati dalle setole corrono lungo la pennellata.
 float setole=noise(vec2(dot(g,v)*.055,dot(g,vec2(-v.y,v.x))*.62));float setole2=noise(vec2(dot(g+1.2,v)*.055,dot(g+1.2,vec2(-v.y,v.x))*.62));
 vec2 o=uPx*1.3*uP;float ril=(l(vUv+vec2(-o.x,o.y))-l(vUv+vec2(o.x,-o.y)))*.55+(setole-setole2)*.05;
 float trama=(sin(g.x*2.1)*sin(g.y*2.1))*.006+(noise(g*.9)-.5)*.012;
 float k=uK*(1.-.55*s.a);
 c*=1.+clamp(ril,-.13,.13)*k;c+=trama*k;
 vec2 w=vUv-.5;c*=1.-.30*smoothstep(.35,.85,length(w*vec2(1.05,.95)));
 gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.);}`, { uT: T(this.dipinta), uF: T(this.verso[1]), uPx: px, uK: { value: 1 }, uP: { value: 1 } }),
    };
    this.luce = luce;
  }
  private luce: Luce;
  private dpr = 1;

  /** `campioni`: quanto si levigano i bordi delle forme prima di dipingere. */
  misura(w: number, h: number, dpr: number, campioni: number): void {
    if (this.scena.samples !== campioni) {
      this.scena.samples = campioni;
      this.scena.dispose();
    }
    this.dpr = dpr;
    this.scena.setSize(w, h);
    this.piena.setSize(w, h);
    this.dipinta.setSize(w, h);
    for (const t of this.verso) t.setSize(w >> 1, h >> 1);
    for (const t of this.luci) t.setSize(w >> 2, h >> 2);
    this.px.value.set(1 / w, 1 / h);
  }

  finisci(r: THREE.WebGLRenderer): void {
    const { p, luci, verso, dpr } = this;
    const [w, h] = [this.scena.width, this.scena.height];
    p.chiari.vai(r, luci[0]);
    const passa = (q: Passata, da: THREE.WebGLRenderTarget, a: THREE.WebGLRenderTarget, x: number, y: number): void => {
      q.m.uniforms.uT.value = da.texture;
      (q.m.uniforms.uD.value as THREE.Vector2).set(x / da.width, y / da.height);
      q.vai(r, a);
    };
    for (const k of [1, 2.6]) {
      passa(p.sfoca, luci[0], luci[1], k, 0);
      passa(p.sfoca, luci[1], luci[0], 0, k);
    }
    p.tono.m.uniforms.uL.value = luci[0].texture;
    p.tono.m.uniforms.uB.value = this.luce.ora.bloom;
    p.tono.vai(r, this.piena);
    p.forme.vai(r, verso[0]);
    passa(p.liscia, verso[0], verso[1], 1, 0);
    passa(p.liscia, verso[1], verso[0], 0, 1);
    p.pennello.m.uniforms.uF.value = verso[0].texture;
    p.pennello.m.uniforms.uR.value = this.forza * Math.min(7, (Math.min(w, h) / 1080) * 5.2 + 1.2);
    p.pennello.vai(r, this.dipinta);
    p.tela.m.uniforms.uF.value = verso[0].texture;
    p.tela.m.uniforms.uK.value = this.forza;
    p.tela.m.uniforms.uP.value = dpr;
    p.tela.vai(r, null);
  }
}
