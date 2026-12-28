import * as THREE from 'three';
import { Rng, hashCode } from '../sim/rng.ts';
import { H, W, YEAR, perScala, type Tree, type World } from '../sim/world.ts';
import { BUSHES } from '../sim/frutti.ts';
import { LUCE, NEVE, RUMORE, type Luce } from './luce.ts';
import { ALTO, type Rilievo } from '../sim/rilievo.ts';

/** Alberi, cespugli e rocce. Le chiome sono fatte di colpi di pennello disposti nello spazio. */

type V3 = [number, number, number];
/** Quanto è alto un albero adulto, in unità di mondo: gli uccelli della simulazione si posano a queste quote. */
export const ALBERO = 46;

/** Quattro impronte di pennello: foglie larghe, foglie minute, aghi, foglie rade. */
function impronte(): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = t.height = 512;
  const g = t.getContext('2d')!;
  const r = new Rng(11);
  const foglia = (x: number, y: number, a: number, l: number, w: number): void => {
    const v = Math.round(r.range(150, 255));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, 0, l, w, 0, 0, 7);
    g.fill();
    g.restore();
  };
  for (let q = 0; q < 4; q++) {
    const [cx, cy] = [128 + 256 * (q % 2), 128 + 256 * (q >> 1)];
    const n = [130, 210, 150, 80][q];
    for (let i = 0; i < n; i++) {
      const a = r.range(0, 6.28);
      const d = Math.sqrt(r.next());
      if (q === 2) {
        // Un ramo d'abete: aghi che partono dal centro verso la punta.
        const u = r.range(-1, 1);
        const lato = r.chance(0.5) ? 1 : -1;
        const l = 30 * (1.05 - u * 0.55);
        foglia(cx + u * 92, cy + lato * l * 0.62, lato * r.range(0.5, 0.9), l * 0.75, 6.5);
      } else foglia(cx + Math.cos(a) * d * 96, cy + Math.sin(a) * d * 78, a + r.range(-0.9, 0.9), [21, 13, 0, 17][q], [12, 7.5, 0, 9][q]);
    }
  }
  const x = new THREE.CanvasTexture(t);
  x.flipY = false;
  x.anisotropy = 4;
  return x;
}

/** Una pianta in costruzione: colpi di pennello e tronchi nello stesso elenco. */
class Sagoma {
  p: number[] = [];
  n: number[] = [];
  asse: number[] = [];
  /** Angolo del colpo (u, v), quale impronta (-1: corteccia), quanta luce ci arriva. */
  q: number[] = [];
  ix: number[] = [];
  colpo(c: V3, n: V3, asse: V3, lungo: number, largo: number, impronta: number, luce: number): void {
    const o = this.p.length / 3;
    const l = Math.hypot(...asse) || 1;
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      this.p.push(...c);
      this.n.push(...n);
      this.asse.push((asse[0] / l) * lungo, (asse[1] / l) * lungo, (asse[2] / l) * lungo, largo);
      this.q.push(u, v, impronta, luce);
    }
    this.ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  ramo(punti: V3[], raggi: number[], lati: number): void {
    const o = this.p.length / 3;
    punti.forEach((c, i) => {
      for (let k = 0; k <= lati; k++) {
        const a = (k / lati) * Math.PI * 2;
        const n: V3 = [Math.cos(a), 0.1, Math.sin(a)];
        this.p.push(c[0] + n[0] * raggi[i], c[1], c[2] + n[2] * raggi[i]);
        this.n.push(...n);
        this.asse.push(0, 0, 0, 0);
        this.q.push(k / lati, c[1], -1, 0.55 + 0.45 * Math.min(1, i / 2));
      }
    });
    const w = lati + 1;
    for (let i = 0; i < punti.length - 1; i++) for (let k = 0; k < lati; k++) {
      const a = o + i * w + k;
      this.ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  geometria(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normale', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('asse', new THREE.Float32BufferAttribute(this.asse, 4));
    g.setAttribute('q', new THREE.Float32BufferAttribute(this.q, 4));
    g.setIndex(this.ix);
    return g;
  }
}

/** Chioma tonda: masse di foglie attorno ai rami, più chiare fuori. */
function latifoglia(r: Rng, s: Sagoma, k: { colpi: number; grana: number; alto: number; largo: number; fusto: number; masse: number; impronta: number; lati: number }): void {
  const piega = r.range(-0.03, 0.03);
  if (k.fusto) s.ramo([[0, -0.05, 0], [0.004, 0.05, 0], [piega, 0.28, 0.01], [piega * 1.5, 0.5, 0], [piega, k.alto, 0]], [k.fusto * 1.7, k.fusto, k.fusto * 0.75, k.fusto * 0.55, 0.005], k.lati);
  const masse: { c: V3; r: number }[] = [];
  for (let i = 0; i < k.masse; i++) {
    const a = i * 2.4 + r.range(-0.4, 0.4);
    const t = (i + 0.5) / k.masse;
    const d = k.largo * Math.sin(Math.PI * (0.18 + 0.74 * t)) * r.range(0.62, 0.95);
    const c: V3 = [Math.cos(a) * d + piega, k.alto * (k.fusto ? 0.47 + 0.47 * t : 0.28 + 0.4 * t), Math.sin(a) * d];
    const raggio = k.largo * r.range(0.44, 0.6) * (1 - 0.25 * t);
    masse.push({ c, r: raggio });
    if (k.fusto) {
      const z = 0.26 + 0.3 * t;
      s.ramo([[piega, z, 0], [c[0] * 0.45, z + (c[1] - z) * 0.55, c[2] * 0.45], [c[0] * 0.85, c[1], c[2] * 0.85]], k.lati > 4 ? [k.fusto * 0.42, k.fusto * 0.25, 0.004] : [k.fusto * 0.5, k.fusto * 0.34, 0.008], k.lati > 4 ? 4 : 3);
    }
  }
  const centro = k.alto * (k.fusto ? 0.68 : 0.35);
  for (let i = 0; i < k.colpi; i++) {
    const m = masse[i % masse.length];
    const a = r.range(0, 6.283);
    const y = r.range(-0.55, 1);
    const o = Math.sqrt(Math.max(0, 1 - y * y));
    const n: V3 = [Math.cos(a) * o, y, Math.sin(a) * o];
    const d = m.r * r.range(0.72, 1.06);
    const c: V3 = [m.c[0] + n[0] * d, m.c[1] + n[1] * d * 0.78, m.c[2] + n[2] * d];
    // La luce segue la massa, ma ricorda anche la forma di tutta la chioma.
    const g: V3 = [c[0] / k.largo, (c[1] - centro) / (k.alto * 0.4), c[2] / k.largo];
    const nn = new THREE.Vector3(n[0] + g[0] * 0.75, n[1] + g[1] * 0.75 + 0.12, n[2] + g[2] * 0.75).normalize().toArray() as V3;
    const luce = Math.min(1, 0.3 + 0.42 * (y * 0.5 + 0.5) + 0.42 * Math.max(0, Math.min(1, (c[1] - k.alto * 0.42) / (k.alto * 0.55))));
    s.colpo(c, nn, [r.range(-1, 1), r.range(-0.7, 0.35), r.range(-1, 1)], k.grana * r.range(0.75, 1.25), k.grana * r.range(0.55, 0.85), k.impronta, luce);
  }
}
/** Abete: palchi di rami che scendono, sempre più corti verso la cima. */
function conifera(r: Rng, s: Sagoma, palchi: number, rami: number, lati: number, largo = 0.21, alto = 1.18): void {
  s.ramo([[0, -0.05, 0], [0, 0.1, 0], [0, alto * 0.98, 0]], [0.026, 0.02, 0.003], lati);
  for (let i = 0; i < palchi; i++) {
    const t = i / (palchi - 1);
    const z = 0.11 + (alto - 0.13) * Math.pow(t, 0.9);
    const raggio = largo * Math.pow(1 - t, 0.82) + 0.02;
    const n = Math.max(3, Math.round(rami * (0.35 + 0.65 * (1 - t))));
    for (let j = 0; j < n; j++) {
      const a = ((j + r.range(-0.3, 0.3)) / n) * 6.283 + i * 1.3;
      const [cx, sz] = [Math.cos(a), Math.sin(a)];
      const d = raggio * r.range(0.8, 1.12);
      const giu = 0.42 + 0.2 * (1 - t);
      s.colpo([cx * d * 0.56, z - d * giu * 0.4, sz * d * 0.56], new THREE.Vector3(cx, 0.55, sz).normalize().toArray() as V3, [cx, -giu, sz], d * 0.62, d * (n < 7 ? 0.5 : 0.36) + 0.008, 2, 0.42 + 0.58 * t * 0.7 + 0.18 * r.next());
    }
  }
  s.colpo([0, alto, 0], [0, 1, 0], [0, 1, 0], 0.045, 0.016, 2, 1);
}

const VS = `
attribute vec3 normale;attribute vec4 asse,q,iA,iB,iC;varying vec3 vP,vN;varying vec4 vQ;varying vec2 vB;varying vec4 vC;uniform float uTempo;${NEVE}
void main(){
 // iC: quante foglie, quanto sono dorate, quanto è velato, quanto è vecchio o secco.
 vC=vec4(iC.yzw,neveA(iA.y/${ALTO}.));
 float c=cos(iB.x),s=sin(iB.x);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
 // Un tronco caduto segue il pendio: iC.x, oltre il 10, dice quanto sale.
 vec3 p=position;if(iC.x>5.)p.y+=(iC.x-10.)*p.x;p=R*p*iA.w;p.xz*=iB.w;vec3 w=iA.xyz+p;
 // Il vento: la chioma ondeggia tutta, ogni ciuffo trema per conto suo.
 float raffica=sin(uTempo*.7+iA.x*.02+iA.z*.013)*.5+.5;
 float alto=max(p.y,0.)/${ALBERO}.;
 w.x+=alto*alto*(sin(uTempo*1.1+iA.x*.1)*.5+raffica)*1.1;
 if(q.z>-.5){w+=vec3(sin(uTempo*2.3+p.x*.7+p.y),cos(uTempo*1.9+p.z*.8),sin(uTempo*2.1+p.y*.6))*.12*(1.+raffica);
  vec3 a=R*asse.xyz*iA.w,v=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  vec3 l=normalize(cross(a,v)+vec3(1e-4,2e-4,0.))*asse.w*iA.w;
  w+=a*q.x+l*q.y;}
 vP=w;vN=normalize(R*normale);vQ=q;vB=iB.yz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 // Le foglie cadono una per una, sempre nello stesso ordine.
 if(q.z>-.5&&fract(dot(position,vec3(517.3,371.7,911.1)))>iC.x)gl_Position=vec4(2.,2.,2.,1.);
 // Chi si fa da parte lascia solo il piede del tronco.
 if(q.z<-.5)vC.y*=smoothstep(.1,.24,position.y);if(vC.y>.985)gl_Position=vec4(2.,2.,2.,1.);}`;
const TAGLIO = `
 vec4 t=vec4(1.);if(vQ.z>-.5){vec2 z=vec2(mod(vQ.z,2.),floor(vQ.z*.5));t=texture2D(uImpr,(z+vQ.xy*.48+.5)*.5);
 float mip=max(length(dFdx(vQ.xy)),length(dFdy(vQ.xy)))*128.;if(t.a*(1.+max(0.,log2(mip))*.22)<.5)discard;t.rgb/=max(t.a,.2);}`;
const FS = `
precision highp float;varying vec3 vP,vN;varying vec4 vQ;varying vec2 vB;varying vec4 vC;uniform sampler2D uImpr;uniform float uTaglio;
${RUMORE}${LUCE}
void main(){
 if(vP.y<uTaglio)discard;if(vC.y>.01&&hash(gl_FragCoord.xy*.731)<vC.y)discard;${TAGLIO}
 // Le fronde a ridosso di chi guarda si diradano.
 if(vQ.z>-.5&&hash(gl_FragCoord.xy*.37)>smoothstep(14.,46.,1./gl_FragCoord.w))discard;
 vec3 n=normalize(vN),v=normalize(vP-uOcchio);
 float ombra=suoloA(vP).z;
 float vera=ombraVicina(vP+uSole*5.,.004);vec3 c;
 if(vQ.z<-.5){
  // Corteccia. La betulla è bianca, con i suoi tagli scuri.
  float f=noise(vec2(vQ.x*14.,vP.y*.35));
  c=vB.x>.5&&vB.x<1.5?mix(vec3(.72,.68,.60),vec3(.13,.11,.10),smoothstep(.62,.72,noise(vec2(vQ.x*5.,vP.y*.7)))):mix(vec3(.20,.125,.075),vec3(.34,.24,.16),f);
  c=mix(c,vec3(.42,.38,.34),vC.z*.35);c=mix(c,vec3(.13,.19,.045),vC.z*step(3.5,vB.x)*smoothstep(-.2,.7,n.y+f*.4));
  c=mix(c,vec3(.84,.87,.92),smoothstep(.2,.8,vC.w)*smoothstep(.25,.8,n.y+f*.3));
  c=illumina(c,n,ombra*vera,vQ.w);
  gl_FragColor=vec4(aria(c,vP),.25);return;}
 float sp=vB.x,tn=vB.y;
 vec3 giu=sp<.5?vec3(.045,.125,.045):sp<1.5?vec3(.085,.175,.05):sp<2.5?vec3(.030,.082,.056):sp<3.5?vec3(.115,.165,.085):vec3(.10,.17,.045);
 vec3 su=sp<.5?vec3(.20,.295,.06):sp<1.5?vec3(.33,.385,.07):sp<2.5?vec3(.115,.225,.115):sp<3.5?vec3(.25,.31,.15):vec3(.20,.36,.09);
 // L'autunno accende ogni specie a modo suo; il verde nuovo è più giallo.
 vec3 oro=sp<.5?vec3(.52,.24,.045):sp<1.5?vec3(.80,.50,.05):vec3(.50,.20,.06);
 if(sp<1.5||sp>3.5){su=mix(su,oro*mix(.8,1.25,tn),max(vC.x,0.));giu=mix(giu,oro*.36,max(vC.x,0.));su=mix(su,vec3(.42,.50,.10),max(-vC.x,0.));}
 su=mix(su,vec3(.36,.19,.075),vC.z);giu=mix(giu,vec3(.15,.075,.035),vC.z);
 // Ogni pianta ha la sua tinta: qualcuna è già dorata.
 su=mix(su,su*vec3(.72,.98,1.1),smoothstep(.3,0.,tn));
 c=mix(giu,su,clamp(vQ.w*.85+(t.r-.75)*.7,0.,1.));
 float bianco=smoothstep(.15,.75,vC.w)*smoothstep(-.05,.65,n.y+(t.r-.75)*1.1);c=mix(c,vec3(.80,.84,.90),bianco*.9);
 float d=dot(n,uSole),dir=clamp(d*.72+.28,0.,1.);
 // In controluce le foglie si accendono.
 float tra=pow(max(dot(v,uSole),0.),3.)*(.35+.65*vQ.w);
 float s=ombra*mix(.28,1.,vera);
 vec3 amb=mix(uTerraC,uVolta,n.y*.5+.5)*(.30+.85*vQ.w);
 vec3 o=c*(uSoleC*(dir*(.25+.9*vQ.w)*s)+amb)+su*vec3(1.25,1.05,.5)*uSoleC*tra*s*.36;
 gl_FragColor=vec4(aria(o,vP),0.);}`;
const OMBRA = `precision highp float;varying vec3 vP,vN;varying vec4 vQ;varying vec2 vB;varying vec4 vC;uniform sampler2D uImpr;void main(){${TAGLIO}gl_FragColor=vec4(gl_FragCoord.z);}`;

const VS_ROCCIA = `
attribute vec4 iA,iB;varying vec3 vP,vN;varying vec2 vB;varying float vNeve;${NEVE}
void main(){vNeve=neveA(iA.y/${ALTO}.);float c=cos(iB.x),s=sin(iB.x);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 q=position*vec3(1.,iB.w,1.);
 vP=iA.xyz+R*q*iA.w;vN=normalize(R*(normal/vec3(1.,iB.w,1.)));vB=iB.yz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const FS_ROCCIA = `
precision highp float;varying vec3 vP,vN;varying vec2 vB;varying float vNeve;uniform float uTaglio;${RUMORE}${LUCE}
void main(){if(vP.y<uTaglio)discard;
 vec3 f=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(f,vN)<0.)f=-f;vec3 n=normalize(mix(vN,f,.55));
 float r=fbm(vP.xz*.35+vP.y*.4);vec3 c=mix(vec3(.27,.275,.30),vec3(.53,.52,.50),r+.15*vB.y);
 // Licheni: macchie chiare e ocra, dove il sasso è vecchio.
 float li=noise(vP.xz*1.7+vP.y*1.3+vB.y*20.);c=mix(c,vec3(.62,.63,.54),smoothstep(.66,.74,li)*.55);c=mix(c,vec3(.58,.42,.17),smoothstep(.70,.76,noise(vP.zx*1.3+31.))*.45);c=mix(c,vec3(.74,.72,.66),vB.x*.8);
 c=mix(c,vec3(.19,.24,.075),smoothstep(.45,.85,n.y+(r-.5)*.9)*.65*(1.-vB.x));c=mix(c,vec3(.84,.87,.92),smoothstep(.15,.7,vNeve)*smoothstep(.2,.7,n.y+(r-.5)*.8));
 vec3 o=illumina(c,n,suoloA(vP).z*ombraVicina(vP+n*.5,.0015),.55+.45*n.y);gl_FragColor=vec4(aria(o,vP),.45);}`;

/** Quote, raggi e piega dei tronchi, come li disegnano `latifoglia` e `conifera`: quercia, betulla, abete, ginepro. */
const FUSTI = [
  ...[[5, 0.037, 0.98], [8, 0.018, 1.06]].map(([seme, f, alto]) => {
    const piega = new Rng(seme).range(-0.03, 0.03);
    return { quote: [-0.05, 0.05, 0.28, 0.5, alto], raggi: [f * 1.7, f, f * 0.75, f * 0.55, 0.005], storto: [0, 0.004, piega, piega * 1.5, piega] };
  }),
  ...[1.18, 0.62].map((alto) => ({ quote: [-0.05, 0.1, alto * 0.98], raggi: [0.026, 0.02, 0.003], storto: [0, 0, 0] })),
];

interface Pianta {
  x: number;
  y: number;
  z: number;
  s: number;
  /** Rotazione, specie, tinta, larghezza. */
  b: [number, number, number, number];
  /** Foglie, oro, velo, secco. */
  c: [number, number, number, number];
}
const INTERO: Pianta['c'] = [1, 0, 0, 0];

/** Tante copie di una forma, a due finezze. Si riempie da capo a ogni fotogramma con chi si vede. */
class Bosco {
  readonly maglie: THREE.Mesh[] = [];
  private dati: THREE.InstancedBufferAttribute[][] = [];
  private n: number[] = [];
  private posti: number;
  constructor(private geo: THREE.InstancedBufferGeometry[], posti: number, m: THREE.Material, ombra: THREE.Material) {
    this.posti = 0;
    for (const g of geo) {
      const maglia = new THREE.Mesh(g, m);
      maglia.frustumCulled = false;
      maglia.userData.ombra = ombra;
      this.maglie.push(maglia);
    }
    this.allarga(Math.max(8, posti));
  }
  private allarga(posti: number): void {
    this.posti = posti;
    this.dati = this.geo.map((g) => {
      // I dati vecchi restano alla scheda finché non si butta la geometria.
      g.dispose();
      return ['iA', 'iB', 'iC'].map((nome) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(posti * 4), 4).setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(nome, a);
        return a;
      });
    });
  }
  svuota(quanti: number): void {
    if (quanti > this.posti) this.allarga(Math.ceil(quanti * 1.3));
    this.n = this.geo.map(() => 0);
  }
  metti(fine: boolean, x: number, y: number, z: number, s: number, b: Pianta['b'], foglie: number, oro: number, velo: number, secco: number): void {
    const i = fine || this.geo.length < 2 ? 0 : 1;
    const o = this.n[i]++ * 4;
    const [p, q, r] = this.dati[i];
    const [pa, qa, ra] = [p.array, q.array, r.array];
    pa[o] = x;
    pa[o + 1] = z;
    pa[o + 2] = y;
    pa[o + 3] = s;
    qa[o] = b[0];
    qa[o + 1] = b[1];
    qa[o + 2] = b[2];
    qa[o + 3] = b[3];
    ra[o] = foglie;
    ra[o + 1] = oro;
    ra[o + 2] = velo;
    ra[o + 3] = secco;
  }
  manda(): void {
    this.maglie.forEach((m, i) => {
      const n = this.n[i];
      (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      m.visible = n > 0;
      if (!n) return;
      for (const a of this.dati[i]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 4);
        a.needsUpdate = true;
      }
    });
  }
  libera(): void {
    for (const g of this.geo) g.dispose();
  }
}

/** Chi guarda: serve a scartare ciò che non si vede. */
export interface Sguardo {
  occhio: THREE.Vector3;
  /** Vero se una palla di raggio `r`, o l’ombra di ciò che è alto `alto`, può entrare nell’inquadratura. */
  vede(x: number, y: number, z: number, r: number, alto?: number): boolean;
}

export class Alberi {
  readonly gruppo = new THREE.Group();
  /** Querce, betulle, abeti, ginepri, cespugli, tronchi caduti, sassi. */
  private boschi: Bosco[] = [];
  /** Il bosco oltre il margine, che nessuno abita. */
  private lontani: Pianta[] = [];
  private sassi: Pianta[] = [];
  /** I sassi grossi, casella per casella: chi si disegna non ci deve entrare. */
  private massi = new Map<number, Pianta[]>();
  massiVicino(x: number, y: number, f: (p: Pianta) => void): void {
    const [i, j] = [Math.floor(x / 16), Math.floor(y / 16)];
    for (let v = j - 1; v <= j + 1; v++) for (let u = i - 1; u <= i + 1; u++) this.massi.get(v * 1000 + u)?.forEach(f);
  }
  private aspetti = new Map<number, Pianta['b']>();
  private quote = new Map<number, number>();
  private materiali: THREE.Material[] = [];

  constructor(w: World, private rl: Rilievo, luce: Luce, taglio: THREE.IUniform) {
    const u = { ...luce.u, uTaglio: taglio, uImpr: { value: impronte() } };
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide });
    const o = new THREE.ShaderMaterial({ uniforms: { uTempo: luce.u.uTempo, uNevi: luce.u.uNevi, uStagione: luce.u.uStagione, uImpr: u.uImpr }, vertexShader: VS, fragmentShader: OMBRA, side: THREE.DoubleSide });
    this.materiali.push(m, o, { dispose: () => (u.uImpr.value as THREE.Texture).dispose() } as THREE.Material);
    const r = new Rng(hashCode(`chiome-${w.code}`));
    const fai = (f: (s: Sagoma) => void): THREE.InstancedBufferGeometry => {
      const s = new Sagoma();
      f(s);
      return s.geometria();
    };
    const forme: ((fine: boolean) => (s: Sagoma) => void)[] = [
      (f) => (s) => latifoglia(new Rng(5), s, { colpi: f ? 760 : 130, grana: f ? 0.062 : 0.135, alto: 0.98, largo: 0.36, fusto: 0.037, masse: 13, impronta: 0, lati: f ? 8 : 4 }),
      (f) => (s) => latifoglia(new Rng(8), s, { colpi: f ? 560 : 100, grana: f ? 0.05 : 0.11, alto: 1.06, largo: 0.21, fusto: 0.018, masse: 11, impronta: 1, lati: f ? 7 : 4 }),
      (f) => (s) => conifera(new Rng(3), s, f ? 23 : 11, f ? 17 : 8, f ? 7 : 3),
      (f) => (s) => conifera(new Rng(4), s, f ? 15 : 8, f ? 13 : 7, 4, 0.2, 0.62),
      (f) => (s) => latifoglia(new Rng(6), s, { colpi: f ? 260 : 60, grana: f ? 0.11 : 0.2, alto: 1, largo: 0.52, fusto: 0, masse: 8, impronta: 3, lati: 0 }),
      () => (s) => {
        // Un tronco caduto è un tronco messo per lungo.
        s.ramo([[0, -0.5, 0], [0.012, -0.47, 0], [0.02, 0, 0.012], [-0.01, 0.42, 0], [0, 0.5, 0]], [0.03, 0.05, 0.043, 0.034, 0.01], 9);
        for (const e of [s.p, s.n]) for (let i = 0; i < e.length; i += 3) [e[i], e[i + 1]] = [e[i + 1], e[i] + (e === s.p ? 0.03 : 0)];
      },
    ];
    forme.forEach((f, i) => this.boschi.push(new Bosco(i === 5 ? [fai(f(true))] : [fai(f(true)), fai(f(false))], 200, m, o)));
    // Oltre il margine il bosco continua, a macchie: così il prato non finisce nel vuoto.
    for (let i = 0; i < 14000 && this.lontani.length < 1500; i++) {
      const x = r.range(-620, W + 620);
      const y = r.range(-420, H + 420);
      const via = Math.max(-x, x - W, -y, y - H);
      if (via < 12 || !r.chance((0.35 + 0.65 * Math.sin(x * 0.011 + 2) * Math.cos(y * 0.013)) * (1 - via / 900))) continue;
      const z = rl.fuori(x, y);
      if (z > 235) continue;
      const sp = r.next() < liscia(20, 90, z) * 0.8 + 0.15 ? 2 : r.chance(0.35) ? 1 : 0;
      this.lontani.push({ x, y, z: z - 0.4, s: ALBERO * r.range(0.6, 1.15), b: [r.range(0, 6.28), sp, r.next(), r.range(0.9, 1.15)], c: [1, 0, 0, 0] });
    }
    this.boschi.push(this.rocce(w, rl, luce, taglio, r));
    for (const b of this.boschi) this.gruppo.add(...b.maglie);
  }

  private rocce(w: World, rl: Rilievo, luce: Luce, taglio: THREE.IUniform, r: Rng): Bosco {
    const base = new THREE.IcosahedronGeometry(1, 2);
    const p = base.getAttribute('position') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // Spigoli: la sfera si schiaccia contro qualche piano.
      let l = 1 + 0.14 * Math.sin(v.x * 4.1 + 1) * Math.cos(v.z * 3.7) + 0.1 * Math.sin(v.y * 6 + v.x * 3);
      for (const [a, b, c, d] of [[0.8, 0.5, 0.3, 0.72], [-0.6, 0.7, 0.4, 0.75], [0.1, 0.4, -0.9, 0.7], [-0.7, -0.1, -0.7, 0.76], [0, 1, 0, 0.7]]) {
        const s = (v.x * a + v.y * b + v.z * c) / Math.hypot(a, b, c);
        if (s * l > d) l = d / s;
      }
      p.setXYZ(i, v.x * l, v.y * l, v.z * l);
    }
    base.computeVertexNormals();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', p);
    g.setAttribute('normal', base.getAttribute('normal'));
    const e: Pianta[] = [];
    for (let i = 0; i < 90000 && e.length < perScala(w.scale, 2100, 2100, 3400); i++) {
      const x = r.range(10, W - 10);
      const y = r.range(10, H - 10);
      const k = w.cell(x, y);
      const st = w.acqua.stream[k];
      const riva = w.pond[k] > 0.93 && w.pond[k] < 1.16;
      const f = Math.max(st > -1.5 && st < 3 ? 0.5 : 0, riva ? 0.3 : 0, w.terra.rock[k] * 0.3, w.terra.height[k] > 0.22 ? 0.05 : 0.004);
      if (!r.chance(f)) continue;
      const ripido = Math.hypot(...rl.pendio(x, y));
      const s = (0.7 + 3.4 * r.next() ** 3.2) * (w.terra.rock[k] > 0.4 ? 1.5 : 1);
      // Sulle pareti i sassi rotolano via; dove restano, affondano nel pendio.
      if (ripido > 1.15) continue;
      e.push({ x, y, z: rl.z(x, y) + s * (0.12 - 0.45 * ripido), s, b: [r.range(0, 6.28), w.acqua.karst[k], r.next(), r.range(0.55, 0.95)], c: INTERO });
    }
    const m = new THREE.ShaderMaterial({ uniforms: { ...luce.u, uTaglio: taglio }, vertexShader: VS_ROCCIA, fragmentShader: FS_ROCCIA, side: THREE.DoubleSide });
    this.materiali.push(m);
    const o = new THREE.ShaderMaterial({ uniforms: { uNevi: luce.u.uNevi, uStagione: luce.u.uStagione }, vertexShader: VS_ROCCIA, fragmentShader: 'void main(){gl_FragColor=vec4(gl_FragCoord.z);}', side: THREE.DoubleSide });
    for (const p of e) {
      this.sassi.push(p);
      if (p.s < 1.1) continue;
      const k = Math.floor(p.y / 16) * 1000 + Math.floor(p.x / 16);
      const l = this.massi.get(k);
      if (l) l.push(p);
      else this.massi.set(k, [p]);
    }
    return new Bosco([g], e.length, m, o);
  }

  /** Rotazione, specie, tinta e larghezza di una pianta: sempre le stesse. */
  private aspetto(id: number, sp: number): Pianta['b'] {
    let b = this.aspetti.get(id);
    if (!b) {
      const c = (k: number): number => {
        const v = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      this.aspetti.set(id, (b = [c(1) * 6.28, sp, c(2), 0.9 + c(3) * 0.25]));
    }
    return b;
  }
  /** Il tronco di un albero a una certa altezza da terra: dove passa e quanto è grosso. */
  fusto(t: Tree, alto: number): { x: number; y: number; r: number } {
    const s = ALBERO * t.s;
    const { quote, raggi, storto } = FUSTI[t.sp];
    const h = Math.min(quote[quote.length - 1], (alto + 0.3) / s);
    let i = 1;
    while (i < quote.length - 1 && quote[i] < h) i++;
    const k = Math.max(0, (h - quote[i - 1]) / (quote[i] - quote[i - 1]));
    const [giro, , , largo] = this.aspetto(t.id, t.sp);
    const via = (storto[i - 1] + (storto[i] - storto[i - 1]) * k) * s * largo;
    return { x: t.x + Math.cos(giro) * via, y: t.y - Math.sin(giro) * via, r: (raggi[i - 1] + (raggi[i] - raggi[i - 1]) * k) * s * largo };
  }
  private quota(id: number, x: number, y: number): number {
    let z = this.quote.get(id);
    if (z === undefined) this.quote.set(id, (z = this.rl.z(x, y)));
    return z;
  }

  /** Gli alberi che in questo fotogramma si fanno trasparenti. */
  readonly velati = new Set<number>();

  /** Il bosco di adesso: cresce, perde le foglie, cade. `veli` dice chi si fa trasparente per lasciar vedere. */
  aggiorna(w: World, g: Sguardo, veli: Map<number, [number]>, velo: number, via: number): void {
    const { boschi } = this;
    this.velati.clear();
    const [quanti, fuori] = [w.trees.length, this.lontani.length];
    boschi.forEach((b, i) => b.svuota(i === 6 ? this.sassi.length : i === 5 ? 60 : i === 4 ? w.frutti.bushes.length : quanti + fuori));
    const fase = w.yearPhase * 4;
    const { x: ox, y: oz, z: oy } = g.occhio;
    // Quante foglie ci sono e di che colore: ogni pianta ha il suo anticipo.
    const foglie = (sp: number, lag: number): [number, number] => {
      if (sp === 2 || sp === 3) return [1, 0];
      const f = liscia(0.12 + lag, 0.75 + lag, fase) * (1 - liscia(2.5 + lag, 3.05 + lag, fase));
      return [f, liscia(1.95 + lag, 2.5 + lag, fase) - 0.7 * (1 - liscia(0.5, 1.1, fase))];
    };
    const lontano = (x: number, y: number, z: number): number => Math.hypot(x - ox, y - oy, z - oz);
    let tronchi = 0;
    for (const t of w.trees) {
      const s = ALBERO * t.s;
      const z = this.quota(t.id, t.x, t.y);
      if (!g.vede(t.x, t.y, z + s * 0.5, s * 0.75 + 4, s)) continue;
      const lag = ((t.id * 0.618) % 1) * 0.25;
      // Le chiome addosso all'obiettivo coprirebbero tutta la scena.
      const d = Math.hypot(t.x - ox, t.y - oy, z + s * 0.6 - oz);
      const v = Math.max(velo, veli.get(t.id)?.[0] ?? 0, via < 420 ? 1 - liscia(via * 0.26 + s * 0.3, via * 0.42 + s * 0.45, d) : 0);
      if (v > 0.35) this.velati.add(t.id);
      const b = this.aspetto(t.id, t.sp);
      if (t.state === 'tronco') {
        const eta = Math.min(1, t.t / (YEAR * 1.8));
        if (tronchi++ < 60) {
          const [l, dx, dy] = [36 * t.s, Math.cos(b[0]), -Math.sin(b[0])];
          const [p, q] = [this.rl.sopra(t.x + dx * l * 0.42, t.y + dy * l * 0.42), this.rl.sopra(t.x - dx * l * 0.42, t.y - dy * l * 0.42)];
          // Appoggiato alle due estremità, o al dosso che ha sotto.
          boschi[5].metti(true, t.x, t.y, Math.max(z, (p + q) / 2) - 1.6 * eta ** 3, l, [b[0], t.sp === 1 ? 1 : 4, b[2], 1], 10 + (p - q) / (l * 0.84), 0, 0, eta);
        }
        continue;
      }
      const secco = t.state === 'secco';
      let [f, oro] = foglie(t.sp, lag);
      if (secco) f = t.sp >= 2 ? 0.3 : 0;
      else f *= 1 - 0.45 * liscia(0.85, 1, t.age / t.maxAge);
      boschi[t.sp].metti(d < 250, t.x, t.y, z - 0.3, s, b, f, oro, v, secco ? 1 : 0);
    }
    for (const t of this.lontani) {
      if (!g.vede(t.x, t.y, t.z + t.s * 0.5, t.s * 0.75)) continue;
      const [f, oro] = foglie(t.b[1], t.b[2] * 0.25);
      boschi[t.b[1]].metti(false, t.x, t.y, t.z, t.s, t.b, f, oro, velo, 0);
    }
    for (const c of w.frutti.bushes) {
      const s = BUSHES[c.sp].size * c.s * 0.9;
      const z = this.quota(-Math.abs(c.id) - 1e6, c.x, c.y);
      if (!g.vede(c.x, c.y, z + s * 0.4, s)) continue;
      const [f, oro] = foglie(4, 0.1);
      boschi[4].metti(lontano(c.x, c.y, z) < 170, c.x, c.y, z - 0.3, s, this.aspetto(-Math.abs(c.id) - 1e6, 4 + c.sp * 0.1), 0.12 + 0.88 * f, oro, velo, 0);
    }
    for (const p of this.sassi) if (g.vede(p.x, p.y, p.z, p.s) && lontano(p.x, p.y, p.z) < 160 + p.s * 220) boschi[6].metti(true, p.x, p.y, p.z, p.s, p.b, 1, 0, 0, 0);
    for (const b of boschi) b.manda();
    if (this.quote.size > quanti * 3 + 4000) this.quote.clear();
  }

  libera(): void {
    for (const b of this.boschi) b.libera();
    for (const m of this.materiali) m.dispose();
  }
}
const liscia = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
