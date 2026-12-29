import * as THREE from 'three';
import { ZONE, TRACK } from '../sim/paura.ts';
import { CELL, GH, GW, H, W, type World } from '../sim/world.ts';
import type { Rilievo } from '../sim/rilievo.ts';

/** La luce del quadro: sole, cielo, foschia e ombre, uguali per tutto ciò che si disegna. */

export interface Ora {
  nome: string;
  /** Da dove arriva la luce: gradi da nord verso est, e altezza sull'orizzonte. */
  azimut: number;
  alto: number;
  sole: THREE.Color;
  /** Luce del cielo, dall'alto e dall'orizzonte: colora le ombre. */
  volta: THREE.Color;
  terra: THREE.Color;
  zenit: THREE.Color;
  mezzo: THREE.Color;
  orizzonte: THREE.Color;
  bagliore: THREE.Color;
  nubi: THREE.Color;
  nubiOmbra: THREE.Color;
  foschia: THREE.Color;
  densita: number;
  stelle: number;
  bloom: number;
}
const c = (r: number, g: number, b: number): THREE.Color => new THREE.Color().setRGB(r, g, b);
export const ORE: Record<'mattino' | 'giorno' | 'tramonto' | 'notte', Ora> = {
  giorno: {
    nome: 'Giorno', azimut: 180, alto: 56, sole: c(1.52, 1.42, 1.22), volta: c(0.46, 0.6, 0.84), terra: c(0.3, 0.3, 0.2),
    zenit: c(0.09, 0.27, 0.64), mezzo: c(0.27, 0.53, 0.86), orizzonte: c(0.72, 0.85, 0.94), bagliore: c(0.42, 0.4, 0.32),
    nubi: c(1.14, 1.1, 1.03), nubiOmbra: c(0.54, 0.62, 0.76), foschia: c(0.48, 0.66, 0.88), densita: 0.42, stelle: 0, bloom: 0.08,
  },
  mattino: {
    nome: 'Mattino', azimut: 128, alto: 34, sole: c(1.95, 1.7, 1.3), volta: c(0.44, 0.58, 0.86), terra: c(0.3, 0.29, 0.2),
    zenit: c(0.1, 0.27, 0.62), mezzo: c(0.3, 0.55, 0.84), orizzonte: c(0.8, 0.88, 0.9), bagliore: c(0.7, 0.58, 0.36),
    nubi: c(1.12, 1.07, 0.98), nubiOmbra: c(0.5, 0.58, 0.74), foschia: c(0.5, 0.66, 0.85), densita: 0.5, stelle: 0, bloom: 0.1,
  },
  tramonto: {
    nome: 'Tramonto', azimut: 276, alto: 13, sole: c(4.1, 1.85, 0.62), volta: c(0.35, 0.38, 0.6), terra: c(0.34, 0.2, 0.2),
    zenit: c(0.09, 0.2, 0.45), mezzo: c(0.42, 0.44, 0.62), orizzonte: c(1.3, 0.68, 0.36), bagliore: c(1.9, 0.92, 0.3),
    nubi: c(1.9, 0.86, 0.44), nubiOmbra: c(0.36, 0.26, 0.44), foschia: c(0.5, 0.42, 0.68), densita: 0.55, stelle: 0, bloom: 0.24,
  },
  notte: {
    nome: 'Luna', azimut: 215, alto: 36, sole: c(0.25, 0.35, 0.56), volta: c(0.045, 0.075, 0.16), terra: c(0.03, 0.05, 0.08),
    zenit: c(0.008, 0.017, 0.055), mezzo: c(0.02, 0.045, 0.12), orizzonte: c(0.075, 0.125, 0.21), bagliore: c(0.2, 0.25, 0.32),
    nubi: c(0.13, 0.17, 0.26), nubiOmbra: c(0.035, 0.055, 0.12), foschia: c(0.045, 0.08, 0.16), densita: 0.6, stelle: 1, bloom: 0.3,
  },
};

/** Rumore, comune a tutti gli shader. */
export const RUMORE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform sampler2D uRumore;
// I numeri a caso stanno in una tessera: la scheda la sfuma da sé, con una lettura sola.
float noise(vec2 p){vec2 i=floor(p),f=fract(p);return texture2D(uRumore,(i+f*f*(3.-2.*f)+.5)/256.).r;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.62,1.2,-1.2,1.62)*p+vec2(17.1,9.2);a*=.5;}return s;}
`;

/** Cielo, foschia e luce: `p` è il punto nel mondo (y in alto, z a sud). */
export const LUCE = `
uniform vec3 uSole,uSoleC,uVolta,uTerraC,uZenit,uMezzo,uOrizz,uBagl,uNubi,uNubiO,uFosch;
uniform float uDens,uStelle,uTempo,uDisco,uForza;uniform vec3 uOcchio;
uniform sampler2D uOmbre;uniform mat4 uSoleM;uniform sampler2D uSuolo,uMonti;uniform vec2 uMondo;uniform float uNuvole,uStacco;
vec3 cieloBase(vec3 d){
 float h=max(d.y,0.),s=max(dot(d,uSole),0.);
 vec2 a=normalize(d.xz+1e-5),b=normalize(uSole.xz);float lato=dot(a,b)*.5+.5;
 vec3 c=mix(uOrizz*mix(.62,1.,lato),uMezzo,smoothstep(0.,.3,h));
 c=mix(c,uZenit,smoothstep(.18,.85,h));
 c+=uBagl*(pow(s,7.)*.32+pow(s,60.)*.5)*mix(1.,.6,h);
 return c;}
vec3 cielo(vec3 d,float nuvole){
 vec3 c=cieloBase(d);float s=max(dot(d,uSole),0.);
 if(uStelle>.01){vec2 q=d.xz/(.3+d.y)*95.;vec2 i=floor(q);float r=hash(i);vec2 o=vec2(hash(i+3.),hash(i+7.));
  c+=step(.95,r)*smoothstep(.17,.02,length(fract(q)-.2-.6*o))*(.4+.6*sin(uTempo*1.5+r*400.)*.5+.3)*uStelle*smoothstep(.02,.3,d.y)*vec3(.85,.9,1.);}
 // Il disco del sole, o della luna.
 c+=uDisco*mix(uSoleC*2.2,vec3(1.5,1.5,1.35),uStelle)*smoothstep(mix(.99925,.99945,uStelle),mix(.9996,.9997,uStelle),s);
 if(nuvole>0.&&d.y>.005){
  // Nubi a velature: strati lunghi verso l'orizzonte, masse più alte verso lo zenit.
  vec2 q=d.xz/(d.y+.14)*vec2(.72,1.15)+uTempo*vec2(.004,.0015);
  vec2 g=vec2(fbm(q*1.1+4.),fbm(q*1.1+11.));
  float n=fbm(q*1.35+g*1.5),n2=fbm(q*3.6+g*2.2+30.);
  float dens=smoothstep(.40,.60,n+.26*(n2-.5));
  vec2 v=normalize(uSole.xz)*.16;float verso=fbm((q+v)*1.35+g*1.5);
  float lume=clamp(.5+(n-verso)*4.2+(n2-.5)*.7,0.,1.);
  vec3 k=mix(uNubiO,uNubi,lume);k+=uBagl*pow(s,5.)*(1.-dens*.6)*.7;
  k=mix(k,cieloBase(d),smoothstep(.2,.02,d.y)*.55);
  c=mix(c,k,dens*nuvole*smoothstep(.0,.09,d.y)*.93);}
 return c;}
/** Le lontananze azzurrano, e verso il sole si accendono. */
vec3 aria(vec3 c,vec3 p){
 vec3 v=p-uOcchio;float l=length(v);vec3 d=v/l;
 float alto=exp(-max(p.y,0.)*.0032);
 float f=1.-exp(-pow(l*.00031*uDens,1.25)*(.45+.75*alto));
 float s=max(dot(d,uSole),0.);
 vec3 a=mix(uFosch,uOrizz,.22+.2*s)+uBagl*(pow(s,6.)*.55+pow(s,2.)*.1);
 return mix(c,a,clamp(f,0.,.94));}
float ombraVicina(vec3 p,float bias){
 vec4 q=uSoleM*vec4(p,1.);vec3 u=q.xyz*.5+.5;vec2 e=abs(u.xy-.5);
 if(max(e.x,e.y)>.495||u.z>1.)return 1.;
 float s=0.;float px=1./2048.;float a=hash(gl_FragCoord.xy)*6.28;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
 for(int i=0;i<8;i++){float t=float(i)*2.4;vec2 o=r*vec2(cos(t),sin(t))*sqrt(float(i)+.5)*.9;
  s+=step(u.z-bias*uStacco,texture2D(uOmbre,u.xy+o*px).r);}
 return mix(1.,s/8.,uForza*smoothstep(.495,.42,max(e.x,e.y)));}
/** Pendenza, ombra dei monti e luce del cielo in un punto del prato. */
float nube(vec2 w){return 1.-uNuvole*smoothstep(.45,.7,noise(w*.0085+uTempo*vec2(.05,.02))*.7+noise(w*.026+uTempo*vec2(.07,.03))*.3);}
vec4 suoloA(vec3 p){vec2 u=p.xz/uMondo;vec2 e=max(-u,u-1.);vec4 s=texture2D(uSuolo,u);s.z=texture2D(uMonti,u).r*nube(p.xz);float f=smoothstep(0.,.03,max(e.x,e.y));return mix(s,vec4(0.,0.,1.,1.),f);}
/** Luce calda dal sole e fredda dal cielo: le ombre non sono mai nere. */
vec3 illumina(vec3 c,vec3 n,float sole,float ao){
 float d=max(dot(n,uSole),0.);
 vec3 amb=mix(uTerraC,uVolta,n.y*.5+.5)*(.35+.65*ao);
 vec2 b=normalize(uSole.xz);
 amb+=uOrizz*.16*max(dot(n.xz,b)*.5+.5,0.)*ao;
 return c*(uSoleC*d*sole+amb);}
`;

/** Stagioni e neve: `h` è la quota da 0 a 1, e il limite della neve sale e scende con l'anno. */
export const NEVE = `
uniform vec4 uStagione;uniform float uNevi[9];
float neveA(float h){float b=clamp(h,0.,1.)*8.;int i=int(min(b,7.));return mix(uNevi[i],uNevi[i+1],b-float(i));}
`;

/** Numeri a caso sempre uguali, che si ripetono senza giunte. */
function rumore(): THREE.DataTexture {
  const d = new Uint16Array(256 * 256);
  let s = 0x2545f491;
  for (let i = 0; i < d.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    d[i] = THREE.DataUtils.toHalfFloat((s >>> 0) / 4294967296);
  }
  const t = new THREE.DataTexture(d, 256, 256, THREE.RedFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Una passata a schermo intero. */
export class Passata {
  private static scena = new THREE.Scene();
  private static tela = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
  private static cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly m: THREE.ShaderMaterial;
  constructor(fs: string, uniforms: Record<string, THREE.IUniform>) {
    this.m = new THREE.ShaderMaterial({
      uniforms, fragmentShader: `varying vec2 vUv;${fs}`, vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', depthTest: false, depthWrite: false,
    });
  }
  vai(r: THREE.WebGLRenderer, dove: THREE.WebGLRenderTarget | null): void {
    const { scena, tela, cam } = Passata;
    tela.frustumCulled = false;
    tela.material = this.m;
    if (!tela.parent) scena.add(tela);
    r.setRenderTarget(dove);
    r.render(scena, cam);
  }
}

/** In quanti fotogrammi si rinfrescano le carte che cambiano. */
const STRISCE = 24;

/** Le tessere che descrivono il prato alla scheda grafica. */
export class Carte {
  readonly quota: THREE.DataTexture;
  /** Terra o pelo dell'acqua, chi dei due sta sopra. */
  readonly pelo: THREE.DataTexture;
  /** Umidità, aridità, roccia, ombra del bosco. */
  readonly a: THREE.DataTexture;
  /** Forma degli stagni, sponda dei torrenti, calcare, quota della simulazione. */
  readonly b: THREE.DataTexture;
  /** Direzione della corrente, corso d'acqua, veleno. */
  readonly corrente: THREE.DataTexture;
  /** Sentieri, paura, erba e zecche. */
  readonly mappe: THREE.DataTexture;
  /** Terra battuta davanti alle tane, nella stessa griglia dei sentieri. */
  readonly soglie: Float32Array;
  private striscia = 0;
  private avvelenato = false;

  constructor(private w: World, r: Rilievo) {
    const n = GW * GH;
    const a = new Uint8Array(n * 4);
    const b = new Uint8Array(n * 4);
    const f = new Uint8Array(n * 4);
    for (let k = 0; k < n; k++) {
      const [o, h] = [k * 4, w.terra.height[k]];
      a[o] = w.wet[k] * 255;
      a[o + 1] = w.terra.arid[k] * 255;
      a[o + 2] = w.terra.rock[k] * 255;
      a[o + 3] = Math.min(1, w.shade[k]) * 255;
      b[o] = Math.min(255, w.pond[k] * 127.5);
      b[o + 1] = Math.max(0, Math.min(255, ((w.acqua.stream[k] + 6) / 16) * 255));
      b[o + 2] = w.acqua.karst[k] * 255;
      b[o + 3] = h * 255;
      f[o] = (w.acqua.fx[k] * 0.5 + 0.5) * 255;
      f[o + 1] = (w.acqua.fy[k] * 0.5 + 0.5) * 255;
      f[o + 2] = w.acqua.run[k] * 127.5;
    }
    const { trail, wide } = w.paura;
    const fai = (d: Float32Array | Uint8Array, fmt: THREE.PixelFormat, tipo: THREE.TextureDataType, l = GW, h = GH): THREE.DataTexture => {
      const t = new THREE.DataTexture(d as Float32Array<ArrayBuffer>, l, h, fmt, tipo);
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return t;
    };
    this.quota = fai(r.quota, THREE.RedFormat, THREE.FloatType);
    this.pelo = fai(r.pelo, THREE.RedFormat, THREE.FloatType);
    this.a = fai(a, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.b = fai(b, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.corrente = fai(f, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.mappe = fai(new Uint8Array(trail.length * 4), THREE.RGBAFormat, THREE.UnsignedByteType, wide, trail.length / wide);
    this.soglie = new Float32Array(trail.length);
    this.stendi(0, 1);
  }

  /** Una striscia per fotogramma: tutto insieme farebbe perdere un fotogramma. */
  aggiorna(): void {
    const s = this.striscia;
    this.striscia = (s + 1) % STRISCE;
    this.stendi(s / STRISCE, (s + 1) / STRISCE);
  }

  private stendi(da: number, a: number): void {
    const { w } = this;
    const { wet, shade, sprays } = w;
    const tutto = a - da >= 1;
    const manda = (t: THREE.DataTexture, inizio: number, quanti: number): void => {
      // Three carica ogni tratto come una riga sola: di righe intere se ne manda una per volta.
      const riga = t.image.width * 4;
      if (!tutto) for (let i = inizio; i < inizio + quanti; i += riga) t.addUpdateRange(i, riga);
      t.needsUpdate = true;
    };
    const [j0, j1] = [Math.floor(GH * da), Math.floor(GH * a)];
    const p = this.a.image.data as unknown as Uint8Array;
    for (let k = j0 * GW; k < j1 * GW; k++) {
      p[k * 4] = wet[k] * 255;
      p[k * 4 + 3] = Math.min(1, shade[k]) * 255;
    }
    manda(this.a, j0 * GW * 4, (j1 - j0) * GW * 4);
    if (sprays.length || this.avvelenato) {
      const v = this.corrente.image.data as unknown as Uint8Array;
      for (let j = j0; j < j1; j++) {
        const y = (j + 0.5) * CELL;
        const vicini = sprays.filter((s) => Math.abs(y - s.y) < s.r);
        for (let i = 0; i < GW; i++) {
          let veleno = 0;
          for (const s of vicini) veleno = Math.max(veleno, (1 - s.t / 50) * liscia(s.r, s.r * 0.6, Math.hypot((i + 0.5) * CELL - s.x, y - s.y)));
          v[(j * GW + i) * 4 + 3] = veleno * 255;
        }
      }
      manda(this.corrente, j0 * GW * 4, (j1 - j0) * GW * 4);
      if (a >= 1) this.avvelenato = sprays.length > 0;
      else if (sprays.length) this.avvelenato = true;
    }
    const { trail, wide, danger, grass, cols } = w.paura;
    const { ticks } = w.salute;
    const m = this.mappe.image.data as unknown as Uint8Array;
    const alto = trail.length / wide;
    const passo = ZONE / TRACK;
    const [v0, v1] = [Math.floor(alto * da), Math.floor(alto * a)];
    for (let j = v0, k = v0 * wide; j < v1; j++) for (let i = 0; i < wide; i++, k++) {
      const z = Math.floor(j / passo) * cols + Math.floor(i / passo);
      m[k * 4] = Math.max(trail[k], this.soglie[k]) * 255;
      m[k * 4 + 1] = danger[z] * 255;
      m[k * 4 + 2] = grass[z] * 255;
      m[k * 4 + 3] = ticks[z] * 255;
    }
    if (v1 > v0) manda(this.mappe, v0 * wide * 4, (v1 - v0) * wide * 4);
  }

  libera(): void {
    for (const t of [this.quota, this.pelo, this.a, this.b, this.corrente, this.mappe]) t.dispose();
  }
}
const liscia = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Le tinte del cielo durante il giorno: tra un'ora e l'altra si sfumano. */
const GIORNATA: [number, Ora][] = [
  [0, ORE.notte], [4.3, ORE.notte],
  [5.2, { ...ORE.notte, sole: c(0.1, 0.09, 0.12), volta: c(0.13, 0.17, 0.32), terra: c(0.08, 0.08, 0.12), zenit: c(0.04, 0.09, 0.26), mezzo: c(0.2, 0.22, 0.4), orizzonte: c(0.62, 0.36, 0.32), bagliore: c(0.7, 0.36, 0.2), nubi: c(0.6, 0.36, 0.36), nubiOmbra: c(0.14, 0.13, 0.26), foschia: c(0.22, 0.24, 0.42), stelle: 0.25, densita: 0.75 }],
  [6.6, { ...ORE.tramonto, sole: c(2.75, 1.66, 0.98), orizzonte: c(1.2, 0.74, 0.5), bagliore: c(1.5, 0.84, 0.42), nubi: c(1.7, 0.96, 0.72), foschia: c(0.62, 0.52, 0.68), densita: 0.85 }],
  [8.4, ORE.mattino], [11, ORE.giorno], [14, ORE.giorno],
  [16.2, { ...ORE.mattino, sole: c(2.25, 1.72, 1.1), orizzonte: c(0.92, 0.84, 0.74), bagliore: c(0.95, 0.66, 0.34), nubi: c(1.3, 1.08, 0.88), foschia: c(0.52, 0.6, 0.8) }],
  [17.7, ORE.tramonto],
  [19, { ...ORE.notte, sole: c(0.12, 0.08, 0.1), volta: c(0.17, 0.18, 0.34), terra: c(0.1, 0.08, 0.12), zenit: c(0.04, 0.08, 0.24), mezzo: c(0.2, 0.17, 0.36), orizzonte: c(0.66, 0.3, 0.26), bagliore: c(0.8, 0.32, 0.16), nubi: c(0.7, 0.3, 0.32), nubiOmbra: c(0.14, 0.1, 0.24), foschia: c(0.2, 0.18, 0.36), stelle: 0.3 }],
  [20.2, ORE.notte], [24, ORE.notte],
];
const PIOVE: Pick<Ora, 'sole' | 'volta' | 'terra' | 'zenit' | 'mezzo' | 'orizzonte' | 'bagliore' | 'nubi' | 'nubiOmbra' | 'foschia'> = {
  sole: c(0.34, 0.36, 0.38), volta: c(0.5, 0.56, 0.66), terra: c(0.26, 0.27, 0.25), zenit: c(0.3, 0.36, 0.44), mezzo: c(0.42, 0.48, 0.55), orizzonte: c(0.58, 0.64, 0.68),
  bagliore: c(0.05, 0.05, 0.05), nubi: c(0.62, 0.66, 0.72), nubiOmbra: c(0.28, 0.32, 0.4), foschia: c(0.48, 0.54, 0.62),
};
const TINTE = ['sole', 'volta', 'terra', 'zenit', 'mezzo', 'orizzonte', 'bagliore', 'nubi', 'nubiOmbra', 'foschia'] as const;

/** Quando il sole sorge e quando tramonta: in mezzo c'è lui, nel resto la luna. */
const ALBA = 4.9;
const SERA = 19.3;
/** Quanti punti ha, per lato, la mappa delle ombre precise. */
const LATO_OMBRE = 2048;

export class Luce {
  /** Condivisi da tutti i materiali. */
  readonly u: Record<string, THREE.IUniform>;
  readonly ora: Ora = { ...ORE.tramonto };
  carte!: Carte;
  private cotta = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
  private monti = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, format: THREE.RedFormat });
  private forno: Passata;
  private raggi: Passata;
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 10, 3400);
  private ombre = new THREE.WebGLRenderTarget(LATO_OMBRE, LATO_OMBRE, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private ultimo = new THREE.Vector3();

  constructor(private r: THREE.WebGLRenderer) {
    const v = (): THREE.IUniform => ({ value: new THREE.Color() });
    for (const t of TINTE) this.ora[t] = new THREE.Color();
    this.u = {
      uRumore: { value: rumore() },
      uSole: { value: new THREE.Vector3(0, 1, 0) }, uSoleC: v(), uVolta: v(), uTerraC: v(), uZenit: v(), uMezzo: v(), uOrizz: v(), uBagl: v(), uNubi: v(), uNubiO: v(), uFosch: v(),
      uDens: { value: 1 }, uStelle: { value: 0 }, uDisco: { value: 1 }, uForza: { value: 1 }, uTempo: { value: 0 }, uNuvole: { value: 0 }, uStacco: { value: 1 }, uOcchio: { value: new THREE.Vector3() },
      uOmbre: { value: this.ombre.texture }, uSoleM: { value: new THREE.Matrix4() }, uSuolo: { value: this.cotta.texture }, uMonti: { value: this.monti.texture }, uMondo: { value: new THREE.Vector2(W, H) },
      uStagione: { value: new THREE.Vector4() }, uNevi: { value: new Float32Array(9) },
    };
    const quota = { uQ: { value: null }, uM: this.u.uMondo };
    const testa = `precision highp float;uniform sampler2D uQ;uniform vec2 uM;float q(vec2 p){return texture2D(uQ,clamp(p/uM,vec2(.0005),vec2(.9995))).r;}`;
    // Pendenze e luce del cielo non cambiano mai: si calcolano una volta per prato.
    this.forno = new Passata(`${testa}
void main(){vec2 p=vUv*uM;float z=q(p),e=${CELL}.;
 vec2 g=vec2(q(p+vec2(e,0))-q(p-vec2(e,0)),q(p+vec2(0,e))-q(p-vec2(0,e)))/(2.*e);
 float ao=0.;for(int k=0;k<10;k++){float a=float(k)*.628;vec2 d=vec2(cos(a),sin(a));float m=0.;
  for(int j=1;j<=7;j++){float l=float(j*j)*3.2;m=max(m,(q(p+d*l)-z)/l);}ao+=1./(1.+m*m*1.6);}
 gl_FragColor=vec4(g,1.,ao/10.);}`, quota);
    // Le ombre dei monti seguono il sole: a maglie larghe costano poco, e si rifanno quando il sole si è spostato.
    this.raggi = new Passata(`${testa}uniform vec3 uSole;
void main(){vec2 p=vUv*uM;float z=q(p),s=1.,t=6.;for(int i=0;i<44;i++){vec2 c=p+uSole.xz*t;if(c.x<0.||c.y<0.||c.x>uM.x||c.y>uM.y)break;
  float h=z+1.+uSole.y*t-q(c);s=min(s,.5+h/(t*.06+1.));if(s<0.||z+uSole.y*t>300.)break;t+=5.+t*.06;}
 gl_FragColor=vec4(smoothstep(0.,1.,s));}`, { ...quota, uSole: this.u.uSole });
  }

  /** Cambia prato. */
  terra(carte: Carte): void {
    this.carte = carte;
    (this.u.uMondo.value as THREE.Vector2).set(W, H);
    this.cotta.setSize(GW, GH);
    this.monti.setSize(GW >> 1, GH >> 1);
    this.forno.m.uniforms.uQ.value = this.raggi.m.uniforms.uQ.value = carte.quota;
    this.forno.vai(this.r, this.cotta);
    this.ultimo.set(0, -1, 0);
  }

  /** Mette il sole, o la luna, dove sta a quest'ora. `pioggia` e `nebbia` vanno da 0 a 1. */
  imposta(ore: number, pioggia: number, nebbia = 0): void {
    const { u, ora } = this;
    let i = 1;
    while (GIORNATA[i][0] < ore && i < GIORNATA.length - 1) i++;
    const [[t0, a], [t1, b]] = [GIORNATA[i - 1], GIORNATA[i]];
    const k = liscia(t0, t1, ore);
    const buio = a.stelle + (b.stelle - a.stelle) * k;
    // Di notte anche le nubi sono scure.
    const chiaro = 1 - 0.93 * buio;
    for (const t of TINTE) {
      const v = ora[t].lerpColors(a[t], b[t], k);
      const p = PIOVE[t];
      const q = pioggia * 0.86;
      v.setRGB(v.r + (p.r * chiaro - v.r) * q, v.g + (p.g * chiaro - v.g) * q, v.b + (p.b * chiaro - v.b) * q);
    }
    ora.densita = a.densita + (b.densita - a.densita) * k + pioggia * 1.1;
    ora.bloom = a.bloom + (b.bloom - a.bloom) * k;
    ora.stelle = buio;
    const giorno = ore > ALBA && ore < SERA;
    const corsa = giorno ? (ore - ALBA) / (SERA - ALBA) : ((ore + 24 - SERA) % 24) / (24 - SERA + ALBA);
    // Sole e luna si danno il cambio a luci spente: altrimenti tutte le ombre salterebbero da una parte all'altra.
    const lume = liscia(0, 0.055, Math.min(corsa, 1 - corsa)) * (1 - 0.6 * nebbia);
    ora.sole.multiplyScalar(lume);
    ora.bagliore.multiplyScalar(lume);
    // Il sole gira da est a ovest passando da sud; la luna fa lo stesso, più bassa.
    // La luce non scende mai sotto i 22 gradi: più radente, ogni albero getterebbe un'ombra di mezzo prato.
    const az = ((giorno ? 74 + 212 * corsa : 118 + 130 * corsa) * Math.PI) / 180;
    const el = ((giorno ? 22 + 36 * Math.sin(Math.PI * corsa) ** 1.15 : 30 + 16 * Math.sin(Math.PI * corsa)) * Math.PI) / 180;
    const sole = (u.uSole.value as THREE.Vector3).set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    for (const [n, t] of [['uSoleC', 'sole'], ['uVolta', 'volta'], ['uTerraC', 'terra'], ['uZenit', 'zenit'], ['uMezzo', 'mezzo'], ['uOrizz', 'orizzonte'], ['uBagl', 'bagliore'], ['uNubi', 'nubi'], ['uNubiO', 'nubiOmbra'], ['uFosch', 'foschia']] as const) (u[n].value as THREE.Color).copy(ora[t]);
    u.uDens.value = ora.densita;
    u.uStelle.value = buio * (1 - pioggia);
    u.uDisco.value = lume;
    // Un sole basso, o la luna, fanno ombre velate: a piena forza sembrerebbero buchi neri nel prato.
    u.uForza.value = lume * (giorno ? 0.62 + 0.38 * liscia(0.06, 0.26, Math.min(corsa, 1 - corsa)) : 0.6);
    u.uNuvole.value = 0.42 * (1 - buio) * (1 - pioggia);
    if (this.ultimo.dot(sole) < 0.99995) {
      this.ultimo.copy(sole);
      this.raggi.vai(this.r, this.monti);
    }
  }

  /** Le ombre precise attorno a un punto, per `largo` unità: `disegna` mette in scena solo chi le proietta. */
  proietta(centro: THREE.Vector3, largo: number, disegna: (cam: THREE.Camera, dove: THREE.WebGLRenderTarget) => void): void {
    const { cam } = this;
    const sole = this.u.uSole.value as THREE.Vector3;
    this.u.uStacco.value = Math.min(1.3, 0.12 + largo / 480);
    cam.left = cam.bottom = -largo;
    cam.right = cam.top = largo;
    cam.position.copy(centro).addScaledVector(sole, 1700);
    cam.up.set(0, 1, 0);
    cam.lookAt(centro);
    cam.updateMatrixWorld();
    // A scatti di un punto, altrimenti i bordi tremano quando la telecamera si muove.
    const px = (2 * largo) / LATO_OMBRE;
    const v = cam.position.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(cam.quaternion).invert());
    const fuori = new THREE.Vector3(Math.round(v.x / px) * px - v.x, Math.round(v.y / px) * px - v.y, 0).applyQuaternion(cam.quaternion);
    cam.position.add(fuori);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    (this.u.uSoleM.value as THREE.Matrix4).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    disegna(cam, this.ombre);
  }
}
