import * as THREE from 'three';
import { H, W, type World } from '../sim/world.ts';
import { Alberi, type Sguardo } from './alberi.ts';
import { Calpestio } from './calpestio.ts';
import { Cronometro } from './cronometro.ts';
import { Erba } from './erba.ts';
import { Carte, Luce } from './luce.ts';
import { Pittura } from './pittura.ts';
import { Rilievo } from '../sim/rilievo.ts';
import { chiaro } from '../sim/vista.ts';
import { Tane } from './tane.ts';
import { Terreno } from './terreno.ts';

/** Il paesaggio dipinto attorno agli animali: rilievo, acqua, bosco, erba, cielo e pennello. */

const FOV = 40;
const TAN = Math.tan((FOV * Math.PI) / 360);
const limita = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const liscia = (a: number, b: number, v: number): number => {
  const t = limita((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Dove si guarda, come lo intende il gioco: un punto del prato, quanti pixel vale un'unità, e l'angolo. */
export interface Inquadratura {
  x: number;
  y: number;
  zoom: number;
  /** Verso dello sguardo: 0 è nord, cresce verso est. */
  giro: number;
  /** Quanto si è alzato o abbassato lo sguardo rispetto al solito. */
  alza: number;
  /** Quanto sopra il terreno sta ciò che si guarda. */
  z: number;
}

export class Paesaggio implements Sguardo {
  readonly r: THREE.WebGLRenderer;
  readonly luce: Luce;
  readonly pittura: Pittura;
  /** Dove i corpi hanno piegato l'erba. */
  readonly calpestio: Calpestio;
  readonly cam = new THREE.PerspectiveCamera(FOV, 1, 2, 9000);
  rl!: Rilievo;
  terreno!: Terreno;
  alberi!: Alberi;
  erba!: Erba;
  tane!: Tane;
  /** Proiezione per vista, in una sola matrice. */
  readonly pv = new THREE.Matrix4();
  readonly meta = new THREE.Vector3();
  readonly occhio = this.cam.position;
  /** Inclinazione di adesso: 0 è l'orizzonte, 1.57 dall'alto. */
  alto = 0.5;
  /** Se c'è, si guarda dagli occhi di un animale: dove sono, da che parte guarda, quanto alza la testa, quanto è largo il campo. */
  occhi: { x: number; y: number; z: number; giro: number; alza: number; campo: number; vicino?: number; capovolto?: boolean; dentro?: boolean } | null = null;
  /** Quanto si rimpicciolisce la tela quando la scheda fatica. */
  scala = 1;
  /** Durante le misure la tela non cambia. */
  fissa = false;
  private scena = new THREE.Scene();
  private buio = new THREE.Scene();
  private piani = new THREE.Frustum();
  private palla = new THREE.Sphere();
  private via = 100;
  /** Mezzo lato del quadrato dove le ombre sono precise. */
  private largo = 90;
  /** Quanti pixel occupa un'unità di mondo a distanza 1. */
  private punto = 1000;
  private orologio: Cronometro;
  private conto = 0;
  private misure = '';
  /** Il momento in cui si aggiungono animali, fiori e insetti, con la scena già profonda. */
  private vivi = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));

  constructor(tela: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: 'high-performance' });
    this.r.setClearColor(0xffffff, 1);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.r.info.autoReset = false;
    this.luce = new Luce(this.r);
    this.calpestio = new Calpestio(this.r, this.luce);
    this.pittura = new Pittura(this.luce);
    this.orologio = new Cronometro(this.gl);
    this.vivi.frustumCulled = false;
    this.vivi.renderOrder = 100;
    this.scena.add(this.vivi);
  }
  get gl(): WebGL2RenderingContext {
    return this.r.getContext() as WebGL2RenderingContext;
  }

  /** Costruisce il paesaggio di un prato. */
  mondo(w: World): void {
    const vecchi = this.rl ? [this.terreno, this.alberi, this.erba, this.tane] : [];
    const carte = this.rl ? this.luce.carte : null;
    this.rl = w.rilievo;
    this.luce.terra(new Carte(w, this.rl));
    this.calpestio.azzera();
    this.terreno = new Terreno(this.luce, this.rl);
    this.alberi = new Alberi(w, this.rl, this.luce, this.terreno.comuni.uTaglio);
    this.erba = new Erba(this.luce);
    this.tane = new Tane(w, this.rl, this.luce, this.alberi, this.terreno.comuni.uTaglio);
    this.scena.add(this.terreno.gruppo, this.alberi.gruppo, this.erba.gruppo, this.tane.gruppo);
    this.buio.clear();
    for (const m of [...this.alberi.gruppo.children, ...this.tane.gruppo.children] as THREE.Mesh[]) {
      const o = new THREE.Mesh(m.geometry, m.userData.ombra as THREE.Material);
      o.frustumCulled = false;
      o.onBeforeRender = () => {};
      o.userData.di = m;
      this.buio.add(o);
    }
    this.misure = '';
    for (const v of vecchi) {
      this.scena.remove(v.gruppo);
      v.libera();
    }
    carte?.libera();
  }

  misura(w: number, h: number, dpr: number): void {
    const d = dpr * this.scala;
    const m = `${w} ${h} ${d}`;
    if (m === this.misure) return;
    this.misure = m;
    this.r.setPixelRatio(d);
    this.r.setSize(w, h, false);
    const [pw, ph] = [Math.max(1, Math.floor(w * d)), Math.max(1, Math.floor(h * d))];
    this.pittura.misura(pw, ph, d, 4);
    this.terreno.misura(pw, ph, 0.5);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  /** L'inclinazione abituale: dall'alto si vede tutto il prato, da vicino si guarda verso i monti. */
  static alzo(zoom: number): number {
    return 1.02 - 0.74 * liscia(Math.log(1.1), Math.log(9), Math.log(zoom)) + 0.12 * liscia(Math.log(14), Math.log(45), Math.log(zoom));
  }

  inquadra(c: Inquadratura, w: number, h: number): void {
    const { rl, cam, meta, occhi: o } = this;
    if (o) {
      // Il campo è largo sul lato lungo dello schermo.
      cam.fov = (2 * Math.atan(Math.tan((o.campo * Math.PI) / 360) / Math.max(1, w / h)) * 180) / Math.PI;
      cam.aspect = w / h;
      cam.near = o.vicino ?? 0.5;
      cam.updateProjectionMatrix();
      this.via = 30;
      this.largo = 110;
      this.alto = 0.05;
      this.punto = h / (2 * Math.tan((cam.fov * Math.PI) / 360));
      const q = Math.cos(o.alza);
      cam.up.set(0, o.capovolto ? -1 : 1, 0);
      cam.position.set(o.x, o.dentro ? o.z : Math.max(o.z, rl.sopra(limita(o.x, 0, W), limita(o.y, 0, H)) + 0.3), o.y);
      meta.set(o.x + Math.cos(o.giro) * q * 30, cam.position.y + Math.sin(o.alza) * 30, o.y + Math.sin(o.giro) * q * 30);
      cam.lookAt(meta);
      cam.updateMatrixWorld();
      this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.piani.setFromProjectionMatrix(this.pv);
      return;
    }
    cam.up.set(0, 1, 0);
    cam.fov = FOV;
    const [x, y] = [limita(c.x, 0, W), limita(c.y, 0, H)];
    meta.set(c.x, rl.sopra(x, y) + 1.5 + c.z, c.y);
    this.punto = h / (2 * TAN);
    const via = (this.via = h / (2 * TAN * c.zoom));
    this.largo = limita(via * 1.15, 90, 900);
    const [s, k] = [Math.sin(c.giro), Math.cos(c.giro)];
    let alto = limita(Paesaggio.alzo(c.zoom) + c.alza, -0.05, 1.5);
    // Una costa davanti all'obiettivo coprirebbe tutto: ci si alza quanto basta.
    for (let i = 1; i <= 14; i++) {
      const d = (via * i) / 14;
      const [px, py] = [meta.x - s * d * Math.cos(alto), meta.z + k * d * Math.cos(alto)];
      const suolo = px > 0 && py > 0 && px < W && py < H ? rl.sopra(px, py) : rl.fuori(px, py);
      const serve = Math.atan2(suolo + 2.5 + d * 0.02 - meta.y, d * Math.cos(alto));
      if (serve > alto) alto = Math.min(1.5, serve);
    }
    this.alto = alto;
    const q = Math.cos(alto);
    cam.position.set(meta.x - s * q * via, meta.y + Math.sin(alto) * via, meta.z + k * q * via);
    cam.near = Math.max(1.2, via * 0.04);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.lookAt(meta);
    cam.updateMatrixWorld();
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.piani.setFromProjectionMatrix(this.pv);
  }

  vede(x: number, y: number, z: number, r: number, alto = 0): boolean {
    this.palla.center.set(x, z, y);
    this.palla.radius = r + Math.min(60, this.via * 0.3);
    if (this.piani.intersectsSphere(this.palla)) return true;
    // Chi sta fuori, ma è alto e ha il sole basso alle spalle, getta ancora la sua ombra nell'inquadratura.
    if (!alto || Math.hypot(x - this.meta.x, y - this.meta.z) > this.largo * 1.5) return false;
    const sole = this.luce.u.uSole.value as THREE.Vector3;
    const lunga = alto / Math.max(0.2, sole.y);
    this.palla.center.addScaledVector(sole, -lunga / 2);
    this.palla.radius = r + lunga / 2;
    return this.piani.intersectsSphere(this.palla);
  }

  /** Dal prato allo schermo, da -1 a 1; `w` è la distanza in profondità. */
  proietta(x: number, y: number, z: number): [number, number, number] {
    const e = this.pv.elements;
    const w = e[3] * x + e[7] * z + e[11] * y + e[15];
    return [(e[0] * x + e[4] * z + e[8] * y + e[12]) / w, (e[1] * x + e[5] * z + e[9] * y + e[13]) / w, w];
  }

  /** Dove il raggio che passa per un punto dello schermo (-1..1) incontra il prato. Verso il cielo si ferma lontano. */
  tocca(sx: number, sy: number, fin = 1e9): [number, number] {
    const { rl, cam } = this;
    const v = new THREE.Vector3(sx, sy, 0.5).unproject(cam).sub(cam.position).normalize();
    const p = cam.position.clone();
    const orlo = Math.min(fin, 2 * W);
    for (let t = 0; t < orlo; ) {
      const dentro = p.x > 0 && p.z > 0 && p.x < W && p.z < H;
      const su = p.y - (dentro ? rl.sopra(p.x, p.z) : 0);
      if (su < 0.05) break;
      const passo = limita(su * 0.45, 0.12, 60);
      p.addScaledVector(v, passo);
      t += passo;
    }
    return [p.x, p.z];
  }

  /** Dipinge tutto. `vivi` disegna animali e fiori dentro la scena; `ombre` chi, tra loro, fa ombra. */
  dipingi(w: World, tempo: number, veli: Map<number, [number]>, mappa: number, vivi: () => void, ombre: (m: THREE.Matrix4) => void): void {
    const { r, luce, cam, terreno, alberi, erba, pittura, scena, buio, meta } = this;
    this.cronaca();
    r.info.reset();
    this.orologio.via();
    luce.u.uTempo.value = tempo;
    (luce.u.uOcchio.value as THREE.Vector3).copy(cam.position);
    luce.carte.aggiorna();
    terreno.aggiorna(w, mappa);
    // Il pelo dell'acqua lo leggono solo gli animali: Three da sé non lo caricherebbe.
    r.initTexture(luce.carte.pelo);
    // Dall'alto si guarda attraverso molta più aria: la foschia si dirada, o tutto sbiadirebbe.
    // La nebbia invece chiude lo sguardo alla stessa distanza a cui lo chiude agli animali; dall'alto se ne vede solo il velo.
    luce.u.uDens.value = luce.ora.densita * Math.min(1, 300 / this.via) + (5160 / chiaro(w.nebbia)) * Math.min(1, 45 / this.via) ** 1.2;
    alberi.aggiorna(w, this, veli, mappa ? 0.8 : 0, this.via);
    this.tane.aggiorna(this, this.punto);
    erba.gruppo.visible = !mappa;
    erba.aggiorna(cam, meta, !!this.occhi);
    this.calpestio.vai(meta, cam.getWorldDirection(new THREE.Vector3()), this.via, !mappa);
    for (const o of buio.children) o.visible = (o.userData.di as THREE.Mesh).visible;
    // Le ombre precise coprono ciò che si guarda: poco e fini da vicino, tanto e larghe da lontano.
    const { largo } = this;
    const c = meta.clone();
    const avanti = cam.getWorldDirection(new THREE.Vector3());
    c.addScaledVector(avanti.setY(0), limita(largo * 0.35, 0, 220));
    c.y = this.rl.z(limita(c.x, 0, W), limita(c.z, 0, H));
    // Dall'alto le ombre cambiano piano: si rifanno un fotogramma sì e due no.
    if (this.via < 700 || this.conto % 3 === 0) luce.proietta(c, largo, (sole, dove) => {
      r.setRenderTarget(dove);
      r.clear();
      r.render(buio, sole);
      ombre(luce.u.uSoleM.value as THREE.Matrix4);
    });
    this.vivi.visible = false;
    terreno.rifletti(r, scena, cam, () => (erba.gruppo.visible = false), () => (erba.gruppo.visible = !mappa));
    this.vivi.visible = true;
    this.vivi.onAfterRender = vivi;
    r.setRenderTarget(pittura.scena);
    r.clear();
    r.render(scena, cam);
    r.resetState();
    pittura.finisci(r);
    this.orologio.stop();
  }

  /** Se la scheda fatica si dipinge su una tela un po' più piccola, e si torna a quella piena appena si può. */
  private cronaca(): void {
    if (++this.conto < 90) return;
    this.conto = 0;
    const ms = this.orologio.mediana();
    if (ms === null) return;
    this.ultima = ms;
    if (this.fissa) return;
    if (ms > 13.6) this.scala = Math.max(0.6, this.scala * 0.92);
    else if (ms < 10.4) this.scala = Math.min(1, this.scala / 0.92);
  }
  /** Quanto ha lavorato la scheda di recente, in millisecondi per fotogramma. */
  ultima = 0;
}
