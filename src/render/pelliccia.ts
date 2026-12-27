import type { Kind } from '../sim/species.ts';
import { ALTRI, forma, haForma } from './forme3d.ts';
import { OSSA, PASSO_V, type Modello } from './pelle3d.ts';
import { SPECIE, lunghezza } from './specie3d.ts';
import { COMMON, LIGHT, PERSP, SNOW } from './shaders.ts';

/** La pelliccia: la pelle, poi tanti gusci sempre più larghi dove restano solo i peli. */

/** Tutti i corpi che la fucina prepara: prima i mammiferi, i più grandi sullo schermo. */
const TUTTI = [...Object.keys(SPECIE), ...ALTRI] as Kind[];
/** Quanto si accorcia ciò che è alto, visto da questa inclinazione. */
const COS = Math.sqrt(1 - PERSP * PERSP);
const NOISE = `
float h3(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1+7.)*.3+n3(p*4.3+3.)*.15;}`;

const VS = `#version 300 es
precision highp float;
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec2 aF;layout(location=4)in vec3 aT;layout(location=5)in vec4 aI;layout(location=6)in vec4 aW;
uniform vec4 uB[${OSSA * 3}];uniform vec3 uAt;uniform float uUnit,uShell,uBlink,uFar,uBias;uniform vec2 uCam,uScale;
uniform sampler2D uTerra;uniform vec2 uSize;${SNOW}
out vec3 vR,vN,vC,vT;out vec2 vF,vW;out float vSnow,vSlope,vZ;
void main(){vec4 r0=vec4(0),r1=vec4(0),r2=vec4(0);
 for(int i=0;i<4;i++){int k=int(aI[i])*3;r0+=uB[k]*aW[i];r1+=uB[k+1]*aW[i];r2+=uB[k+2]*aW[i];}
 vec3 q=aP;if(aF.y>.5&&aF.y<1.5)q-=aN*aF.x*uBlink;
 vec4 p4=vec4(q,1);vec3 p=vec3(dot(r0,p4),dot(r1,p4),dot(r2,p4));
 vN=normalize(vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN)));vT=vec3(dot(r0.xyz,aT),dot(r1.xyz,aT),dot(r2.xyz,aT));
 vR=aP;vC=aC;vF=aF;
 if(aF.y>3.5)vT=aT;
 if(uShell>0.&&aF.y<.5){float l=aF.x,h=uShell;p+=vN*l*h*(1.-.5*h)*.9+vT*l*h*(.35+.85*h)+vec3(0,0,-1)*l*h*h*.2;}
 vW=vec2(uAt.x+p.x*uUnit,uAt.y-p.y*uUnit);vZ=p.z*uUnit;
 vec2 s=(vec2(vW.x,vW.y*${PERSP}-uAt.z-vZ*${COS.toFixed(4)})-uCam)*uScale;
 // Chi è più a sud e più in alto è più vicino a chi guarda.
 float d=((vW.y-uCam.y/${PERSP})*${COS.toFixed(4)}+(uAt.z+vZ)*${PERSP})/uFar;
 gl_Position=vec4(s.x,-s.y,clamp(.5-d*.45-uBias,-.99,.99),1);
 vec4 tq=textureLod(uTerra,uAt.xy/uSize,0.);vSnow=snowOn(tq.r);vSlope=tq.g-.5;}`;

const FS = `#version 300 es
precision highp float;precision highp int;
in vec3 vR,vN,vC,vT;in vec2 vF,vW;in float vSnow,vSlope,vZ;out vec4 o;
uniform vec3 uL,uTint,uGlow;uniform vec3 uVela;uniform float uShell,uDet,uPx,uAlpha,uEmis,uStripe,uLustro,uSquame,uAcqua;${COMMON}${NOISE}${LIGHT}
const vec3 E=vec3(0.,-${COS.toFixed(4)},${PERSP});
vec3 day(vec3 c,vec3 n){
 c=mix(c,vec3(.95,.97,1.),vSnow*.3*smoothstep(.35,.95,n.z)*step(uEmis,.01));
 // Sott'acqua i colori si spengono nel verde.
 c=mix(c,vec3(.19,.30,.25)*(.6+.4*dot(c,vec3(.4))),uAcqua);
 vec3 l=lit(c,vW)*clamp(1.+vSlope*.8,.62,1.2)+c*uGlow*(.12+.42*smoothstep(-.2,.7,dot(n,uL)));
 return mix(l,c,uEmis);}
void main(){
 if(uAlpha<.99&&hash(gl_FragCoord.xy*.731)>uAlpha)discard;
 vec3 n=normalize(vN);
 if(vF.y>.5&&vF.y<2.5){if(uShell>0.)discard;float s=max(dot(n,normalize(uL+E)),0.);
  o=vec4(vF.y<1.5?day(vC,n)+uLight*(vec3(.85)*smoothstep(.93,.965,s)+vec3(.25,.17,.1)*max(-n.z*.5+.3,0.)*.6):day(vC+vec3(.4)*pow(s,18.),n),1);return;}
 if(vF.y>3.5){
  // Penne, membrane, elitre: due facce, sempre rivolte a chi guarda.
  if(uShell>0.)discard;bool sotto=dot(n,E)<0.;if(sotto)n=-n;
  float q=fract(vT.x),lato=abs(q-.5)*2.,fw=fwidth(vT.x);vec3 c=vC*uVela;float al=1.;
  if(vF.y<4.5){
   // Ogni penna ha la punta tonda; le remiganti dei grandi veleggiatori sono staccate come dita.
   float punta=1.-.07*lato*lato-vF.x*.05;if(vT.y>punta||(vF.x>.01&&vT.y>.5&&lato>1.-vF.x*.55*smoothstep(.5,.85,vT.y)))discard;
   float solco=mix(smoothstep(1.,.72,lato),1.,smoothstep(.2,.6,fw));
   float barbe=.5+.5*sin(vT.y*90.-lato*9.);barbe=mix(barbe,.5,smoothstep(.15,.5,fw*3.));
   c*=mix(.70,1.04,solco)*(.95+.1*barbe)*(1.-.18*smoothstep(punta-.14,punta,vT.y));
  }else{
   float vena=mix(smoothstep(.80,.97,lato),.2,smoothstep(.25,.7,fw));
   if(vF.y<5.5){float t2=abs(fract(vT.y*(5.+vT.x*.3))-.5)*2.;vena=max(vena,.6*smoothstep(.88,.98,t2)*(1.-smoothstep(.2,.6,fw*2.)));c*=1.-.55*vena;al=min(1.,vF.x*(.72+.7*vena));}
   else c*=1.-.28*vena*step(.001,fw);
  }
  float d=clamp(dot(n,uL)*.5+.5,0.,1.);if(sotto)c*=.86;
  vec3 r=c*mix(vec3(.55,.57,.62),vec3(1.16,1.10,1.),d);float s=pow(max(dot(n,normalize(uL+E)),0.),30.);
  r+=s*(vF.y>4.5?.12+.35*uLustro:.05)*vec3(1.,.97,.9);
  o=vec4(day(r,n)*al,al);return;}
 float h=uShell,a=1.;vec3 p=vR*uDet;
 float folto=smoothstep(.010,.026,vF.x/uPx);float ciocca=fb(p*.42),filo=n3(p*3.1+3.);
 if(h>0.){if(vF.y>2.5||vF.x<.0035*uPx)discard;float d=filo*.86+ciocca*.2;float y=h*mix(.42,.72,folto);a=smoothstep(y+.02,y+.26,d);if(a<.06)discard;}
 vec3 T=normalize(vT+n*.45+vec3(0,0,-.12)),H=normalize(uL+E);
 float dl=dot(n,uL),wr=clamp(dl*.62+.42,0.,1.),th=dot(T,H),sp=pow(max(1.-th*th,0.),22.)*smoothstep(-.1,.5,dl);
 float ao=mix(mix(.93,.70,folto),1.05,h);if(vF.x<.0035*uPx||vF.y>2.5)ao=.95;
 vec3 base=vC;
 // I cinghialetti nascono a strisce.
 if(uStripe>0.){float b=sin(vR.z*62.+sin(vR.x*7.)*.5);base=mix(base,mix(vec3(.34,.23,.15),vec3(.80,.64,.42),smoothstep(.0,.5,b)),uStripe*smoothstep(.62,.5,vR.x)*smoothstep(.36,.46,vR.z));}
 if(vF.y<.5)base*=uTint;
 // Squame: file sfalsate, ognuna col suo bordo.
 if(uSquame>0.&&vF.y<3.5){vec2 g=vec2(vR.x,atan(vR.y,vR.z*1.4+.02)*.09)*uDet*vec2(1.5,2.2)*.55/max(uSquame*.6,.4);g.y+=.5*mod(floor(g.x),2.);vec2 e=fract(g)-.5;
  float k=smoothstep(.1,.5,length(e+vec2(.18,0.)));k=mix(k,.45,smoothstep(.3,.9,fwidth(g.x)));base*=mix(1.1,.80,k);}
 vec3 c=base*mix(.92,1.08,ciocca)*(.93+.14*filo);
 vec3 luce=mix(vec3(.46,.47,.51),vec3(1.20,1.12,1.),wr);luce*=.80+.20*(n.z*.5+.5);
 c=c*luce*ao+sp*vec3(.30,.25,.18)*h*(.35+base)*.8;
 if(uLustro>0.){float s=max(dot(n,H),0.);c+=uLustro*(.42*pow(s,60.)+.13*pow(s,9.))*vec3(1.,.98,.93)*smoothstep(.02,.006,vF.x/uPx)*(1.-h);}
 float rim=pow(1.-max(dot(n,E),0.),3.);c+=base*rim*vec3(.5,.46,.36)*smoothstep(-.3,.6,n.z)*h;
 // Vicino a terra l'erba toglie luce.
 c*=.82+.18*smoothstep(0.,1.6,vZ);
 o=vec4(day(c,n)*a,a);}`;

export interface Manto {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  /** Unità di mondo per metro. */
  unit: number;
  bones: Float32Array;
  tint: [number, number, number];
  alpha: number;
  /** Palpebre chiuse, 0..1. */
  lid: number;
  /** Con palchi, corna o zanne. */
  horns: boolean;
  stripe: number;
  /** Nelle lenti e in quota: davanti a tutto. */
  above: boolean;
  glow: number;
  /** Colore delle ali e delle pinne, se non è quello del corpo. */
  vela?: [number, number, number];
  /** Quanto è immerso, 0..1. */
  acqua?: number;
}
interface Pezzo {
  vao: WebGLVertexArrayObject;
  tutto: number;
  nudo: number;
}
export interface Scena {
  cam: [number, number];
  scale: [number, number];
  zoom: number;
  dpr: number;
  far: number;
  size: [number, number];
  snows: ArrayLike<number>;
  light: [number, number, number];
  time: number;
  clouds: number;
  glow: [number, number, number];
  sun: [number, number, number];
}

export class Pelliccia {
  private p: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private vicini = new Map<Kind, Pezzo>();
  private lontani = new Map<Kind, Pezzo>();
  private zoom = 1;
  /** Quanti corpi e quanti gusci nell'ultimo fotogramma: serve a misurare. */
  conta = { corpi: 0, gusci: 0 };

  constructor(private gl: WebGL2RenderingContext, make: (vs: string, fs: string) => { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }) {
    const { p, u } = make(VS, FS);
    this.p = p;
    this.u = u;
    try {
      const fucina = new Worker(new URL('./fucina.ts', import.meta.url), { type: 'module' });
      let mancano = TUTTI.length * 2;
      fucina.onmessage = (e: MessageEvent<Modello>) => {
        this.carica(e.data);
        if (!--mancano) fucina.terminate();
      };
      fucina.postMessage(TUTTI);
    } catch {
      // Senza thread restano le figure piatte.
    }
  }

  /** Vero se il corpo di questa specie è pronto. */
  pronta(kind: Kind): boolean {
    return this.lontani.has(kind);
  }
  private carica(m: Modello): void {
    const gl = this.gl;
    const s = m.pelle;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, s.vertici, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.indici, gl.STATIC_DRAW);
    let o = 0;
    [3, 3, 3, 2, 3, 4, 4].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, PASSO_V * 4, o * 4);
      o += n;
    });
    gl.bindVertexArray(null);
    (m.fine ? this.vicini : this.lontani).set(m.kind, { vao, tutto: s.indici.length, nudo: s.nudo });
  }

  /** Ciò che vale per tutto il fotogramma. La terra sta nell'unità 1. */
  prepara(s: Scena): void {
    const { gl, u } = this;
    this.zoom = s.zoom * s.dpr;
    this.conta = { corpi: 0, gusci: 0 };
    gl.useProgram(this.p);
    gl.uniform2f(u.uCam, ...s.cam);
    gl.uniform2f(u.uScale, ...s.scale);
    gl.uniform1f(u.uFar, s.far);
    gl.uniform1i(u.uTerra, 1);
    gl.uniform2f(u.uSize, ...s.size);
    gl.uniform1fv(u['uSnows[0]'], s.snows as Float32List);
    gl.uniform3f(u.uLight, ...s.light);
    gl.uniform1f(u.uTime, s.time);
    gl.uniform1f(u.uClouds, s.clouds);
    gl.uniform3f(u.uGlow, ...s.glow);
    const l = Math.hypot(...s.sun);
    gl.uniform3f(u.uL, s.sun[0] / l, s.sun[1] / l, s.sun[2] / l);
  }

  disegna(m: Manto): void {
    const { gl, u } = this;
    const altro = haForma(m.kind) ? forma(m.kind) : null;
    const len = altro ? 1 : lunghezza(SPECIE[m.kind as keyof typeof SPECIE]!);
    // Pixel per metro del modello: decide quanto dettaglio serve.
    const ppm = m.unit * this.zoom;
    const px = ppm * len;
    const pezzo = (px > 110 && this.vicini.get(m.kind)) || this.lontani.get(m.kind);
    if (!pezzo) return;
    const pelo = ppm * len * 0.027;
    // Chi ha squame o corazza non ha bisogno di gusci; le piume sono più corte del pelo.
    const n = altro && altro.pelo === 0 ? 0 : Math.min(altro ? 9 : 16, Math.max(3, Math.ceil(pelo * 1.5)));
    const scala = len / 1.2;
    // Peli più fini di un pixel sfarfallerebbero: da lontano si infittiscono a scatti.
    const fino = 50 / len;
    const det = fino * Math.pow(2, Math.min(0, Math.floor(Math.log2(ppm / 3.2 / fino))));
    gl.useProgram(this.p);
    gl.bindVertexArray(pezzo.vao);
    gl.uniform4fv(u['uB[0]'], m.bones);
    gl.uniform3f(u.uAt, m.x, m.y, m.z);
    gl.uniform1f(u.uUnit, m.unit);
    gl.uniform1f(u.uBlink, m.lid);
    gl.uniform3f(u.uTint, ...m.tint);
    gl.uniform3f(u.uVela, ...(m.vela ?? m.tint));
    gl.uniform1f(u.uLustro, altro?.lustro ?? 0);
    gl.uniform1f(u.uSquame, altro?.squame ?? 0);
    gl.uniform1f(u.uAcqua, m.acqua ?? 0);
    gl.uniform1f(u.uAlpha, m.alpha);
    gl.uniform1f(u.uEmis, m.glow);
    gl.uniform1f(u.uStripe, m.stripe);
    gl.uniform1f(u.uBias, m.above ? 0.95 : 0);
    gl.uniform1f(u.uDet, det);
    gl.uniform1f(u.uPx, scala);
    gl.uniform1f(u.uShell, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const quanti = m.horns ? pezzo.tutto : pezzo.nudo;
    gl.drawElements(gl.TRIANGLES, quanti, gl.UNSIGNED_INT, 0);
    gl.enable(gl.CULL_FACE);
    for (let i = 1; i <= n; i++) {
      gl.uniform1f(u.uShell, i / n);
      gl.drawElements(gl.TRIANGLES, pezzo.nudo, gl.UNSIGNED_INT, 0);
    }
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    this.conta.corpi++;
    this.conta.gusci += n;
  }
}
