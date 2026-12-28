import * as THREE from 'three';
import { forma, haForma } from '../render/forme3d.ts';
import type { Manto } from '../render/pelliccia.ts';
import { scheletro } from '../render/pelle3d.ts';
import { SPECIE, type V3 } from '../render/specie3d.ts';
import type { Kind } from '../sim/species.ts';
import type { Luce } from './luce.ts';

/**
 * L'erba che cede al passaggio dei corpi. Una carta segue ciò che si guarda e ricorda, punto per punto,
 * di quanto è spostata la cima dei fili, con che slancio, e quanto sono schiacciati a terra.
 * La scheda vi stampa i corpi veri, volume per volume, e fa oscillare ciò che i corpi hanno lasciato.
 */

/** Punti per lato della carta. */
const N = 1024;
/** Lato più piccolo della carta, in unità di mondo: ogni gradino raddoppia. */
const MINIMO = 64;
const GRADINI = 5;
/** Oltre questa distanza i fili non si vedono più. */
const LONTANO = 900;
/** Quanto è alta di solito l'erba. Chi passa più in alto di così non la tocca. */
const ERBA = 3.4;
/** Fin dove arrivano i fiori più alti. */
const FIORI = 9;
const NUMERI = 12;
/** Quanto in fretta oscilla un filo lasciato libero, e quanto presto si smorza. */
const OMEGA = 8.5;
const SMORZA = 0.17;

/** Come leggere la carta: spostamento della cima (est, sud), schiacciamento, e quanto è basso ciò che sta sopra. */
export const CALPESTIO = `
uniform sampler2D uCalpesta;uniform vec4 uCalp;
vec4 calpesta(vec2 w){vec2 u=(w-uCalp.xy)*uCalp.z,e=abs(u);return texture2D(uCalpesta,u+.5)*(smoothstep(.5,.45,max(e.x,e.y))*uCalp.w);}
`;

/** Un tratto di corpo: due sfere unite, attaccate a un osso, in metri. Osso, prima sfera (x, y, z, raggio), seconda sfera. */
type Tratto = [number, ...V3, number, ...V3, number];
interface Corpo {
  /** Tutti i tratti in fila, nove numeri ciascuno: prima quelli che contano anche da lontano. */
  t: Float32Array;
  lontano: number;
  /** Quanto è alto il dorso, in metri. */
  alto: number;
}
const corpi = new Map<Kind, Corpo>();
/** Di che volumi è fatto un animale: gli stessi che fanno la sua pelle, più le zampe. */
export function volumi(kind: Kind): Corpo {
  let k = corpi.get(kind);
  if (k) return k;
  const t: Tratto[] = [];
  const fini: Tratto[] = [];
  const s = SPECIE[kind as keyof typeof SPECIE];
  if (haForma(kind)) for (const v of forma(kind).vol) t.push([v.b, ...v.a, v.ra, ...v.c, v.rc]);
  else if (s) {
    for (const [b, x, z, ra, x2, z2, rc] of s.corpo) t.push([b, x, 0, z, ra, x2, 0, z2, rc]);
    for (const [x, z, ra, x2, z2, rc] of s.testa) fini.push([5, x, 0, z, ra, x2, 0, z2, rc]);
    const B = scheletro(s);
    for (let l = 0; l < 4; l++) {
      const g = l < 2 ? s.ant : s.post;
      const o = 10 + l * 4;
      fini.push([o + 1, ...B[o + 1][0], g[1][3], ...B[o + 1][1], g[2][3]]);
      t.push([o + 2, ...B[o + 2][0], g[2][3], ...B[o + 2][1], g[3][3]]);
      fini.push([o + 3, ...B[o + 3][0], g[3][3] * 1.25, ...B[o + 3][1], g[3][3] * 1.25]);
    }
  }
  k = { t: new Float32Array([...t, ...fini].flat()), lontano: t.length, alto: Math.max(0, ...t.map((v) => Math.max(v[3] + v[4], v[7] + v[8]))) };
  corpi.set(kind, k);
  return k;
}

const STAMPA_VS = `
in vec4 iA,iB,iC;uniform sampler2D uPelo;uniform vec2 uMondo;uniform vec4 uCarta;
flat out vec4 vA,vB,vC;out vec2 vW;
void main(){
 vec2 a=iA.xy,c=iA.zw;vec4 b=iB;
 b.x-=texture(uPelo,a/uMondo).r;b.y-=texture(uPelo,c/uMondo).r;
 // Il capo più basso viene per primo, e ciò che sta sopra i fiori non conta.
 if(b.x-b.z>b.y-b.w){vec2 q=a;a=c;c=q;b=b.yxwz;}
 float su=b.y-b.w;if(su>${FIORI}.){float k=clamp((${FIORI}.-b.x+b.z)/max(su-b.x+b.z,.01),0.,1.);c=mix(a,c,k);b.yw=mix(b.xz,b.yw,k);}
 vA=vec4(a,c);vB=b;vC=iC;
 float r=max(b.z,b.w)+(iC.w>.5?0.:.9+uCarta.w*2.);
 vec2 d=c-a;float l=length(d);d=l>1e-3?d/l:vec2(1.,0.);
 vW=(position.x<0.?a:c)+(d*position.x+vec2(-d.y,d.x)*position.y)*r;
 gl_Position=vec4((vW-uCarta.xy)*uCarta.z*2.,0.,1.);
 if(iC.w<.5&&b.x-b.z>${FIORI}.)gl_Position=vec4(2.,2.,2.,1.);}`;
const STAMPA_FS = `
precision highp float;flat in vec4 vA,vB,vC;in vec2 vW;uniform vec4 uCarta;uniform float uOra;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){
 vec2 d=vA.zw-vA.xy,p=vW-vA.xy;
 if(vC.w>.5){
  // Aria smossa: spinge in fuori a raffiche, più forte vicino al corpo.
  vec2 q=p-d*clamp(dot(p,d)/(dot(d,d)+.01),0.,1.);float l=length(q),f=smoothstep(vB.z,vB.z*.25,l);
  float onda=.35+.65*sin(uOra*13.-l*1.1+sin(vW.x*.9+vW.y*.7)*1.3);
  o0=vec4(0.);o1=vec4((q/max(l,.05)*.8*vC.z+vC.xy)*f*onda,0.,0.);return;}
 float t=clamp(dot(p,d)/(dot(d,d)+vB.z*vB.z*.5+.01),0.,1.);
 float r=mix(vB.z,vB.w,t),z=mix(vB.x,vB.y,t);vec2 q=p-d*t;float l=length(q);vec2 n=q/max(l,.02);
 float bordo=.55+uCarta.w;
 // Quanto è largo il corpo all'altezza dell'erba, e quanta luce resta sotto la pancia.
 float largo=z<${ERBA}?r:z-r<${ERBA}?sqrt(max(r*r-(z-${ERBA})*(z-${ERBA}),0.)):0.;
 // Una pancia appena più alta pettina le punte senza schiacciarle.
 float sfiora=.8*smoothstep(${ERBA}*1.7,${ERBA}*.85,z-r);largo=max(largo,r*sfiora);
 float sotto=max(z-sqrt(max(r*r-min(l,r)*min(l,r),0.)),0.);
 float w=largo>.01?smoothstep(largo+bordo,largo*.75,l):0.;
 float lato=smoothstep(0.,.65,l/max(largo,.05));
 vec2 T=n*clamp(largo-l+.6,0.,1.9)*mix(.35,1.,lato)+vC.xy*min(largo+.2,1.3)*(1.-.55*lato);if(z-r>${ERBA}*.8)T*=max(sfiora,.6);
 // Le zampe e il petto si fanno strada: dietro resta un varco largo quanto il corpo, non solo le orme.
 float giu=max(clamp(1.-sotto/${ERBA},0.,1.),.7*sfiora)*smoothstep(largo+bordo*.4,largo*.7,l);
 float w2=smoothstep(r+.5+uCarta.w,r*.7,l);
 o0=vec4(T,giu,1.)*w;o1=vec4(0.,0.,clamp(1.-sotto/${FIORI}.,0.,1.)*w2,w2);}`;

const PASSO_FS = `
precision highp float;uniform sampler2D uS0,uS1,uP0,uP1,uP2;uniform vec4 uDa;uniform vec4 uOscilla;uniform float uDt,uTocco,uNuovo;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
void main(){
 vec2 g=gl_FragCoord.xy/${N}.,u=(g-.5)*uDa.z+.5+uDa.xy;
 vec2 e=abs(u-.5);float c0=step(max(e.x,e.y),.5)*(1.-uNuovo);
 vec4 a=texture(uP0,u)*c0,b=texture(uP1,u)*c0;float stanca=texture(uP2,u).r*c0;
 vec4 s=texture(uS0,g),i=texture(uS1,g);
 float w=min(s.w,1.),w2=min(i.w,1.);vec3 T=s.xyz/max(s.w,1e-3);
 // Il filo ha preso una piega, che se ne va piano; attorno a quella oscilla come una molla.
 vec2 piega=b.zw*exp(-uDt/(4.*(1.+5.*stanca)));
 vec2 x=a.xy-piega,v=b.xy;
 vec2 x1=uOscilla.x*(x*uOscilla.y+(v+uOscilla.w*x)*uOscilla.z);
 v=uOscilla.x*(v*uOscilla.y-(uOscilla.w*v+${(OMEGA * OMEGA).toFixed(2)}*x)*uOscilla.z)+i.xy*uDt;
 x=x1+piega;
 float tocco=mix(1.-exp(-w*uTocco),w,uNuovo);
 x=mix(x,T.xy,tocco);v*=1.-tocco;piega=mix(piega,x*.85,max(tocco*(1.-exp(-uDt*9.)),w*uNuovo));
 float giu=a.z*exp(-uDt/(5.*(1.+6.*stanca)));giu=max(giu,mix(giu,T.z,tocco));
 float sopra=a.w*exp(-uDt*2.2);sopra=max(sopra,mix(sopra,i.z/max(i.w,1e-3),mix(1.-exp(-w2*uTocco),w2,uNuovo)));
 stanca=stanca*exp(-uDt/16.)+w*T.z*(1.-stanca)*uDt*.14;
 float l=length(x);if(l>2.6)x*=2.6/l;
 o0=vec4(x,giu,sopra);o1=vec4(clamp(v,-30.,30.),piega);o2=vec4(stanca);}`;

/** Dove stava un corpo poco fa: da qui il verso di marcia. */
interface Marcia {
  x: number;
  y: number;
  vx: number;
  vy: number;
  giro: number;
}

export class Calpestio {
  private stato: THREE.WebGLRenderTarget[];
  private stampe: THREE.WebGLRenderTarget;
  private timbri = new THREE.InstancedBufferGeometry();
  private dati = new THREE.InstancedInterleavedBuffer(new Float32Array(2048 * NUMERI), NUMERI);
  private scenaS = new THREE.Scene();
  private scenaP = new THREE.Scene();
  private cam = new THREE.Camera();
  private uS: Record<string, THREE.IUniform>;
  private uP: Record<string, THREE.IUniform>;
  private marce = new WeakMap<Float32Array, Marcia>();
  private quanti = 0;
  private giro = 0;
  private gradino = -1;
  private centro = new THREE.Vector2();
  private nuovo = true;
  private dt = 0;
  private ultimo = 0;
  private reale = 0;
  /** Quanto può restare alta l'erba senza nascondere chi si guarda, da 0 a 1. */
  respiro = 1;
  private readonly calp = new THREE.Vector4(0, 0, 1, 0);

  constructor(private r: THREE.WebGLRenderer, private luce: Luce) {
    const tela = (count: number): THREE.WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(N, N, { count, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.stato = [tela(3), tela(3)];
    // La stanchezza dei fili è un numero solo.
    for (const t of this.stato) t.textures[2].format = THREE.RedFormat;
    this.stampe = tela(2);
    // La mano che disegna le figure cerca la tessera già pronta.
    for (const t of [...this.stato, this.stampe]) r.initRenderTarget(t);
    luce.u.uCalpesta = { value: this.stato[0].texture };
    luce.u.uCalp = { value: this.calp };
    const carta = { value: new THREE.Vector4() };
    this.uS = { uPelo: { value: null }, uMondo: luce.u.uMondo, uCarta: carta, uOra: luce.u.uTempo };
    this.uP = {
      uS0: { value: this.stampe.textures[0] }, uS1: { value: this.stampe.textures[1] }, uP0: { value: null }, uP1: { value: null }, uP2: { value: null },
      uDa: { value: new THREE.Vector4() }, uOscilla: { value: new THREE.Vector4() }, uDt: { value: 0 }, uTocco: { value: 0 }, uNuovo: { value: 1 },
    };
    const g = this.timbri;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    this.dati.setUsage(THREE.StreamDrawUsage);
    this.lega();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.uS, vertexShader: STAMPA_VS, fragmentShader: STAMPA_FS, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    }));
    const p = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uP, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: PASSO_FS, depthTest: false, depthWrite: false }),
    );
    m.frustumCulled = p.frustumCulled = false;
    this.scenaS.add(m);
    this.scenaP.add(p);
  }
  private lega(): void {
    ['iA', 'iB', 'iC'].forEach((n, i) => this.timbri.setAttribute(n, new THREE.InterleavedBufferAttribute(this.dati, 4, i * 4)));
  }

  /** Un altro prato: nessuno è ancora passato. */
  azzera(): void {
    this.nuovo = true;
    this.marce = new WeakMap();
  }

  /** Raccoglie i corpi di questo fotogramma. `dt` è il tempo degli animali: in pausa è zero. */
  raccogli(mantelli: Manto[], dt: number, ora: number, meta: THREE.Vector3, sopra: (x: number, y: number) => number): void {
    this.dt = dt;
    this.reale = Math.min(0.1, Math.max(0, ora - this.ultimo));
    this.ultimo = ora;
    this.quanti = 0;
    this.giro++;
    let [vicino, basso] = [14 * 14, 0.6];
    const raggio = (MINIMO * 2 ** Math.max(0, this.gradino)) / 2 + 12;
    for (const m of mantelli) {
      if (m.above || (m.acqua ?? 0) > 0 || m.alpha < 0.35) continue;
      const [dx, dy] = [m.x - meta.x, m.y - meta.z];
      if (Math.abs(dx) > raggio * 1.5 || Math.abs(dy) > raggio * 1.5) continue;
      const corpo = volumi(m.kind);
      const u = m.unit;
      const quota = m.z - sopra(m.x, m.y);
      const via2 = dx * dx + dy * dy;
      if (via2 < vicino) [vicino, basso] = [via2, (corpo.alto * u + Math.max(0, quota)) / (ERBA * 0.95)];
      // Un insetto sta su un filo senza piegarlo.
      if (corpo.alto * u < 0.45) continue;
      const p = this.passo(m);
      const { vx, vy } = p;
      const v = Math.hypot(vx, vy);
      const vola = quota > 0.5 && haForma(m.kind);
      // Le ali che battono vicino a terra, e chi corre, muovono l'aria.
      if (dt > 0) {
        const largo = u * 1.5;
        if (vola && u > 4 && quota < largo * 1.6) this.soffio(m, largo * 1.1, 60 * (1 - quota / (largo * 1.6)), 0.4, vx, vy);
        else if (!vola && v > 9) this.soffio(m, 1.5 + u * 0.9, 9 * Math.min(1, (v - 9) / 12), 1.1, vx, vy);
      }
      if (quota > FIORI + 3) continue;
      const via = v > 0.05 ? Math.min(1.5, v / 7) / v : 0;
      const M = m.bones;
      const { t } = corpo;
      // Da lontano bastano il tronco e gli stinchi.
      const n = u * m.px < 45 ? corpo.lontano * 9 : t.length;
      this.spazio(n / 9);
      const d = this.dati.array as Float32Array;
      for (let i = 0; i < n; i += 9) {
        const o = t[i] * 12;
        const [ax, ay, az, cx, cy, cz] = [t[i + 1], t[i + 2], t[i + 3], t[i + 5], t[i + 6], t[i + 7]];
        const za = (M[o + 8] * ax + M[o + 9] * ay + M[o + 10] * az + M[o + 11]) * u;
        const zc = (M[o + 8] * cx + M[o + 9] * cy + M[o + 10] * cz + M[o + 11]) * u;
        const [ra, rc] = [t[i + 4] * u, t[i + 8] * u];
        // Un po' di margine per il pendio: l'altezza vera la misura la scheda.
        if (Math.min(za - ra, zc - rc) + quota > FIORI + 3) continue;
        const q = this.quanti++ * NUMERI;
        d[q] = m.x + (M[o] * ax + M[o + 1] * ay + M[o + 2] * az + M[o + 3]) * u;
        d[q + 1] = m.y - (M[o + 4] * ax + M[o + 5] * ay + M[o + 6] * az + M[o + 7]) * u;
        d[q + 2] = m.x + (M[o] * cx + M[o + 1] * cy + M[o + 2] * cz + M[o + 3]) * u;
        d[q + 3] = m.y - (M[o + 4] * cx + M[o + 5] * cy + M[o + 6] * cz + M[o + 7]) * u;
        d[q + 4] = m.z + za;
        d[q + 5] = m.z + zc;
        d[q + 6] = ra;
        d[q + 7] = rc;
        d[q + 8] = vx * via;
        d[q + 9] = vy * via;
        d[q + 10] = d[q + 11] = 0;
      }
    }
    this.respiro += (Math.min(1, Math.max(0.3, basso)) - this.respiro) * (1 - Math.exp(-this.reale * 2.5));
  }
  private soffio(m: Manto, r: number, forza: number, spinta: number, vx: number, vy: number): void {
    this.spazio(1);
    (this.dati.array as Float32Array).set([m.x - r * 0.2, m.y, m.x + r * 0.2, m.y, 0, 0, r, r, vx * spinta, vy * spinta, forza, 1], this.quanti++ * NUMERI);
  }
  /** Fa posto per altri `n` tratti. */
  private spazio(n: number): void {
    if ((this.quanti + n) * NUMERI <= this.dati.array.length) return;
    const d = new Float32Array(this.dati.array.length * 2);
    d.set(this.dati.array as Float32Array);
    this.dati = new THREE.InstancedInterleavedBuffer(d, NUMERI);
    this.dati.setUsage(THREE.StreamDrawUsage);
    this.lega();
  }
  /** Da che parte va un corpo, e quanto in fretta. Le ossa sono sempre le stesse finché lo si vede. */
  private passo(m: Manto): Marcia {
    let p = this.marce.get(m.bones);
    if (!p || this.giro - p.giro > 20) this.marce.set(m.bones, (p = { x: m.x, y: m.y, vx: 0, vy: 0, giro: 0 }));
    if (this.dt > 0) {
      const k = 1 - Math.exp(-this.dt * 10);
      const [dx, dy] = [m.x - p.x, m.y - p.y];
      const salta = Math.hypot(dx, dy) > 15;
      p.vx += ((salta ? 0 : dx / this.dt) - p.vx) * k;
      p.vy += ((salta ? 0 : dy / this.dt) - p.vy) * k;
    }
    p.x = m.x;
    p.y = m.y;
    p.giro = this.giro;
    return p;
  }

  /** Porta avanti la carta di un fotogramma. `via` è la distanza da cui si guarda. */
  vai(meta: THREE.Vector3, avanti: THREE.Vector3, via: number, visibile: boolean): void {
    const { r, uS, uP, calp } = this;
    if (!visibile || via > LONTANO) {
      calp.w = 0;
      this.nuovo = true;
      return;
    }
    // La carta si allarga e si stringe a gradini, con un po' di pigrizia per non andare avanti e indietro.
    const serve = Math.log2((via * 2.2) / MINIMO);
    let g = this.gradino;
    if (g < 0 || serve > g + 0.2 || serve < g - 1.2) g = Math.min(GRADINI - 1, Math.max(0, Math.ceil(serve)));
    const lato = MINIMO * 2 ** g;
    const punto = lato / N;
    const l = Math.hypot(avanti.x, avanti.z) || 1;
    // Sempre a passi interi: così scorrere non sfuma nulla.
    const cx = Math.round((meta.x + (avanti.x / l) * lato * 0.2) / punto) * punto;
    const cy = Math.round((meta.z + (avanti.z / l) * lato * 0.2) / punto) * punto;
    const prima = MINIMO * 2 ** Math.max(0, this.gradino);
    (uP.uDa.value as THREE.Vector4).set((cx - this.centro.x) / prima, (cy - this.centro.y) / prima, lato / prima, 0);
    this.gradino = g;
    this.centro.set(cx, cy);
    (uS.uCarta.value as THREE.Vector4).set(cx, cy, 1 / lato, punto);
    uS.uPelo.value = this.luce.carte.pelo;

    const colore = r.getClearColor(new THREE.Color());
    const velo = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    this.timbri.instanceCount = this.quanti;
    this.dati.clearUpdateRanges();
    this.dati.addUpdateRange(0, this.quanti * NUMERI);
    this.dati.needsUpdate = true;
    r.setRenderTarget(this.stampe);
    r.clear();
    if (this.quanti) r.render(this.scenaS, this.cam);

    const { dt } = this;
    const od = OMEGA * Math.sqrt(1 - SMORZA * SMORZA);
    const w = OMEGA * SMORZA;
    // La molla si risolve esatta: la scia è la stessa a 30 e a 144 fotogrammi al secondo.
    (uP.uOscilla.value as THREE.Vector4).set(Math.exp(-w * dt), Math.cos(od * dt), Math.sin(od * dt) / od, w);
    uP.uDt.value = dt;
    // Chi sta fermo occupa il suo posto anche in pausa.
    uP.uTocco.value = 45 * Math.max(dt, this.reale);
    uP.uNuovo.value = this.nuovo ? 1 : 0;
    const [da, a] = this.stato;
    [uP.uP0.value, uP.uP1.value, uP.uP2.value] = da.textures;
    r.setRenderTarget(a);
    r.render(this.scenaP, this.cam);
    this.stato = [a, da];
    this.luce.u.uCalpesta.value = a.texture;
    r.setClearColor(colore, velo);
    calp.set(cx, cy, 1 / lato, 1);
    this.nuovo = false;
  }
}
