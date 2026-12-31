import type { Beast } from '../sim/species.ts';
import { C, drift, glance, type Moto } from './moto.ts';
import { OSSA, add, cross, dot, len, mad, mix, mul, norm, scheletro, sub, type Segmento } from './pelle3d.ts';
import { LABBRO, LINGUA, MANDIBOLA, PUNTA, fuori as nelMuso } from './muso.ts';
import { smorfia } from './smorfie.ts';
import { zampaLepre } from './lepre.ts';
import { SPECIE, lunghezza, type Specie, type V3 } from './specie3d.ts';

/**
 * Il corpo in tre dimensioni di un animale: segue il punto e il verso che dà la simulazione.
 * Il bacino arriva dopo il petto, i piedi restano dove poggiano, collo, coda e orecchie hanno un peso.
 * Qui dentro si ragiona in metri, con x a destra, y a nord e z in alto.
 */
const TAU = Math.PI * 2;
const frac = (v: number): number => v - Math.floor(v);
const wrap = (a: number): number => a - TAU * Math.round(a / TAU);
/** Dalla spina alla pelle della schiena: quanto sta sollevato il centro di chi giace a pancia in su. */
const dorso = (s: Specie): number => Math.max(...s.corpo.map((c) => Math.max(c[2] + c[3], c[5] + c[6]) * (c[0] < 2 ? 1 : 0))) - s.spina[1][1];
/** Mezza larghezza del tronco: a quell'altezza sta il centro di chi giace sul fianco. */
const fianco = (s: Specie): number => (Math.max(...s.corpo.map((c) => Math.max(c[3], c[6]))) / s.sy) * 0.92;
/** Ruota le ossa attorno al punto a terra, dalla verticale alla perpendicolare di un piano con quella pendenza. */
export function inclina(M: Float32Array, a: number, b: number): void {
  const p = a * a + b * b;
  if (p < 1e-4) return;
  const c = 1 / Math.sqrt(1 + p);
  const k = (1 - c) / p;
  const R = [1 - k * a * a, -k * a * b, -a * c, -k * a * b, 1 - k * b * b, -b * c, a * c, b * c, c];
  for (let o = 0; o < M.length; o += 12) for (let j = 0; j < 4; j++) {
    const [x, y, z] = [M[o + j], M[o + 4 + j], M[o + 8 + j]];
    for (let r = 0; r < 3; r++) M[o + r * 4 + j] = R[r * 3] * x + R[r * 3 + 1] * y + R[r * 3 + 2] * z;
  }
}
const sat = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const ypr = (y: number, p: number): V3 => [Math.cos(y) * Math.cos(p), Math.sin(y) * Math.cos(p), Math.sin(p)];

class Molla {
  v = 0;
  constructor(public x = 0) {}
  to(t: number, f: number, z: number, dt: number): number {
    const w = f * TAU;
    this.v += (w * w * (t - this.x) - 2 * z * w * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}
/** Passo, trotto, galoppo, balzi: quota d'appoggio, sfasamento dei piedi (davanti sin. e des., dietro sin. e des.), alzata, piega. */
const ANDATURE = [
  { duty: 0.66, off: [0.25, 0.75, 0, 0.5], lift: 0.1, curl: 0.7 },
  { duty: 0.46, off: [0.5, 1, 0, 0.5], lift: 0.16, curl: 1.05 },
  { duty: 0.3, off: [0.45, 0.58, 0, 0.12], lift: 0.2, curl: 1.35 },
  { duty: 0.34, off: [0.5, 0.56, 0, 0.03], lift: 0.18, curl: 1.2 },
];
type Andature = typeof ANDATURE;
/** Come si porta una specie quando cammina, trotta e galoppa. */
interface Portamento {
  andature: Andature;
  /** Quanto i piedi si avvicinano alla linea di mezzo, a ogni andatura. */
  fila: number[];
  /** Quanto si inarca la schiena al galoppo. */
  schiena: number;
  /** A che punto del passo salgono le spalle e la groppa, e di quanto al galoppo e a balzi. */
  onda?: [number, number, number, number?];
  /** Quanto è più lunga la falcata al galoppo. */
  falcata?: number;
  /** Al galoppo le zampe di dietro restano indietro e scalciano in alto, 0..1. */
  scalcia?: number;
  /** Quanto scorrono le scapole e quanto ruota il bacino. */
  spalle: number;
  anche: number;
  /** Quanto rolla il corpo da una zampa all'altra, di quanto i piedi davanti si voltano in dentro, quanto ciondola la testa. */
  dondola?: number;
  dentro?: number;
  ciondola?: number;
  /** In discesa posa i piedi con prudenza: quanto li alza di meno a trenta gradi, 0..1. */
  discesa?: number;
}
/**
 * Il lupo è un trottatore: zampe quasi in fila, il piede di dietro nell'orma di quello davanti, schiena ferma.
 * Al galoppo i piedi toccano in cerchio (dietro sin. e des., davanti des. e sin.) e la schiena si apre e si chiude come una molla.
 */
const PORTAMENTI: Partial<Record<Beast, Portamento>> = {
  lupo: {
    andature: [
      { duty: 0.64, off: [0.22, 0.72, 0, 0.5], lift: 0.085, curl: 0.85 },
      { duty: 0.44, off: [0.5, 1, 0, 0.5], lift: 0.13, curl: 1.15 },
      { duty: 0.27, off: [0.6, 0.47, 0, 0.11], lift: 0.18, curl: 1.4 },
      ANDATURE[3],
    ],
    fila: [0.42, 0.66, 0.5], schiena: 1.35, spalle: 1, anche: 1,
  },
  /**
   * L'orso non trotta: quando ha fretta tiene la stessa sequenza del passo, più svelta, dietro e davanti dello stesso lato quasi insieme.
   * Le spalle rollano una alla volta, la testa bassa dondola, i piedi davanti si posano girati in dentro.
   */
  orso: {
    andature: [
      { duty: 0.66, off: [0.21, 0.71, 0, 0.5], lift: 0.085, curl: 0.95 },
      { duty: 0.52, off: [0.2, 0.7, 0, 0.5], lift: 0.11, curl: 1.15 },
      { duty: 0.4, off: [0.48, 0.64, 0, 0.15], lift: 0.16, curl: 1.25 },
      ANDATURE[3],
    ],
    fila: [0.3, 0.38, 0.35], schiena: 1.15, spalle: 1.35, anche: 1.5, dondola: 2.1, dentro: 0.4, ciondola: 0.12,
  },
  // Il capriolo cammina in punta di zoccoli alzando bene i ginocchi; quando scappa va a balzi tesi:
  // i piedi di dietro spingono insieme e restano alti dietro la groppa mentre quelli davanti toccano.
  capriolo: {
    andature: [
      { duty: 0.65, off: [0.24, 0.74, 0, 0.5], lift: 0.125, curl: 1.05 },
      { duty: 0.42, off: [0.5, 1, 0, 0.5], lift: 0.19, curl: 1.3 },
      { duty: 0.25, off: [0.46, 0.57, 0, 0.06], lift: 0.25, curl: 1.45 },
      ANDATURE[3],
    ],
    fila: [0.35, 0.55, 0.35], schiena: 1.1, spalle: 0.9, anche: 0.8, scalcia: 1, onda: [0.98, 0.46, 0.085], discesa: 0.35,
  },
  // La lepre va a balzi: i piedi di dietro toccano insieme, davanti a dove erano quelli davanti, che si posano uno dopo l'altro.
  // Quando la schiena si inarca la groppa è alta e il petto basso, poi il contrario.
  lepre: {
    andature: [
      { duty: 0.62, off: [0.3, 0.72, 0, 0.06], lift: 0.12, curl: 0.8 },
      { duty: 0.42, off: [0.52, 0.66, 0, 0.04], lift: 0.16, curl: 1 },
      { duty: 0.3, off: [0.52, 0.65, 0, 0.07], lift: 0.27, curl: 1.45 },
      { duty: 0.36, off: [0.54, 0.7, 0, 0.03], lift: 0.2, curl: 1.15 },
    ],
    fila: [0.2, 0.2, 0.55, 0.3], schiena: 2.3, spalle: 0.7, anche: 0.2, onda: [0.38, 0.76, 0.15, 0.1], falcata: 1.4,
  },
};
interface Piede {
  x: number;
  y: number;
  z: number;
  /** In volo: 0..1. A terra: -1. */
  s: number;
  da: [number, number];
  roll: number;
  rt: number;
  ciclo: number;
  /** Di quanto si è corretta la piega del garretto nell'ultima posa. */
  garretto: number;
  hx: number;
  hy: number;
  vx: number;
  vy: number;
}
/** Azioni che portano il muso a terra. */
const GIU = new Set(['bruca', 'strappa', 'beve', 'fiuta', 'scava', 'pesca', 'sgranocchia', 'carica', 'azzanna']);
/**
 * Il collo di ogni animale: quanto sa piegarsi verso terra e verso il cielo rispetto al dorso, quanto si china la testa
 * quando il muso è a terra, quanto si abbassano le spalle. Un cinghiale ha il collo corto e rigido: per arrivare a terra
 * piega le zampe davanti; un capriolo ha il collo lungo e basta quello.
 */
interface Nuca {
  giu: number;
  su: number;
  capo: number;
  spalle: number;
}
const CORTO: Nuca = { giu: -0.62, su: 0.9, capo: -0.85, spalle: 0.3 };
const NUCHE: Partial<Record<Beast, Nuca>> = {
  capriolo: { giu: -1.02, su: 1.25, capo: -1.2, spalle: 0.26 },
  camoscio: { giu: -0.98, su: 1.2, capo: -1.15, spalle: 0.26 },
  cinghiale: { giu: -0.42, su: 0.35, capo: -0.82, spalle: 0.24 },
  orso: { giu: -0.72, su: 0.7, capo: -0.92, spalle: 0.26 },
  lupo: { giu: -0.92, su: 1.1, capo: -0.95, spalle: 0.24 },
  volpe: { giu: -0.88, su: 1.1, capo: -0.9, spalle: 0.24 },
};
/** Tra un pezzo di collo e l'altro, e tra collo e testa, non più di tanto. */
const PIEGA = 0.55;
const scheletri = new Map<Beast, Segmento[]>();

export interface Voglia {
  /** Verso imposto da un duello o da un accoppiamento, in radianti del mondo; altrimenti quello della simulazione. */
  dir: number;
  /** Ritta sulle zampe di dietro, come la marmotta di sentinella. */
  ritta: boolean;
  /** Unità di mondo per metro. */
  unita: number;
  /** Quanto pesa la testa: più grande nei piccoli. */
  testa: number;
}

export class Corpo3D {
  readonly s: Specie;
  readonly B: Segmento[];
  readonly H: number;
  readonly L: number;
  /** Le ossa: tre righe da quattro numeri ognuna. */
  readonly M = new Float32Array(OSSA * 12);
  /** La punta del muso, rispetto al punto a terra, in metri. */
  muso: V3 = [0, 0, 0];
  /** Appena sopra e dietro gli occhi, attaccato al cranio: da qui guarda chi presta gli occhi mentre beve. */
  fronte: V3 | null = null;
  /** Dove tiene ciò che ha tra i denti: chi non ha una bocca vera lo tiene sulla punta del muso. */
  bocca: V3 = [0, 0, 0];
  /** Quota del terreno in un punto, in metri del modello (y a nord). Senza, il terreno è piatto. */
  terreno: ((x: number, y: number) => number) | null = null;
  /** Quanta acqua c'è sopra quel terreno: chi beve con le zampe a mollo si ferma al pelo dell'acqua, non al fondo. */
  acqua: ((x: number, y: number) => number) | null = null;
  /** Per chi si arrampica: come il piano su cui cammina è girato nel mondo, per righe. */
  piega: readonly number[] | null = null;
  private th = 0;
  private psi = 0;
  private x = 0;
  private y = 0;
  private U = 1;
  private p = 0;
  private pronto = false;
  private piedi: Piede[] = [];
  private m = { ny: new Molla(), hy: new Molla(), gr: new Molla(), zs: new Molla(), zh: new Molla(), ro: new Molla(), eL: new Molla(), eR: new Molla() };
  private f = { apre: new Molla(), ringhio: new Molla(), lingua: new Molla(), punta: new Molla(), lato: new Molla(), piega: new Molla(), alza: new Molla(), orecchie: [0, 1].map(() => ({ dietro: new Molla(), fuori: new Molla(), gira: new Molla(), cima: new Molla() })), naso: 0, storta: 0 };
  private porta: Portamento | undefined;
  private coda = [0, 1, 2, 3].map(() => ({ y: new Molla(), p: new Molla() }));
  private bobS = 0;
  private bobH = 0;
  private arco = 0;
  private curva = 0;
  /** Quanto in fretta sta girando, e la velocità di poco fa: il corpo ha un peso e risponde in ritardo. */
  private om = 0;
  private prima = 0;
  /** Il fianco rivolto al cielo quando giace: 1 il sinistro. */
  readonly lato: number;
  /** Quanto si piega il collo perché la testa di chi è morto tocchi terra. */
  private resa = -1;
  /** Sul pendio il corpo visto in pianta è più corto. */
  private scorcio = 1;
  /** Pendenza del terreno sotto di lui, e quanto il corpo si gira per seguirla quando è ripido davvero. */
  private gx = 0;
  private gy = 0;
  private gira = 0;
  private R: V3[] | null = null;

  constructor(readonly kind: Beast, readonly moto: Moto) {
    this.s = SPECIE[kind]!;
    this.porta = PORTAMENTI[kind];
    let b = scheletri.get(kind);
    if (!b) scheletri.set(kind, (b = scheletro(this.s)));
    this.B = b;
    this.H = this.s.spina[2][1];
    this.L = this.s.spina[2][0] - this.s.spina[0][0];
    this.lato = moto.a.id % 2 ? 1 : -1;
  }

  private versi(): { b: number; yc: number; yp: number } {
    const b = wrap(this.th - this.psi);
    return { b, yc: this.psi + b * 0.62, yp: this.psi - b * 0.42 };
  }
  private casa(i: number, A: { yc: number; yp: number }): [number, number] {
    const av = i < 2;
    const s = this.s;
    const v = this.moto.pose;
    const q = (av ? s.ant : s.post)[3];
    const y = av ? A.yc : A.yp;
    const giu = Math.max(v[C.lie], av ? 0 : v[C.sit]);
    const dx = q[0] - s.spina[av ? 2 : 0][0] + giu * this.H * (av ? 0.22 : 0.3);
    const dy = q[1] * (i % 2 ? -1 : 1) * (1 - (this.porta ? this.moto.go * this.porta.fila.reduce((t, k, j) => t + k * this.moto.gait[j], 0) : 0.35 * this.moto.gait[2]) + 0.55 * v[C.spread] + (av ? 0 : 0.5 * giu));
    const f = (av ? 0.5 : -0.5) * this.L * this.scorcio;
    const lx = Math.cos(this.psi) * f + Math.cos(y) * dx * this.scorcio - Math.sin(y) * dy;
    const ly = Math.sin(this.psi) * f + Math.sin(y) * dx * this.scorcio + Math.cos(y) * dy;
    if (!this.R) return [this.x + lx, this.y + ly];
    const p = this.fuori([lx, ly, this.resta(lx, ly)]);
    return [this.x + p[0], this.y + p[1]];
  }
  /** Dal corpo girato sul pendio al mondo, e ritorno. */
  private fuori(p: V3): V3 {
    const [a, b, c] = this.R!;
    return [a[0] * p[0] + b[0] * p[1] + c[0] * p[2], a[1] * p[0] + b[1] * p[1] + c[1] * p[2], a[2] * p[0] + b[2] * p[1] + c[2] * p[2]];
  }
  private dentro(p: V3): V3 {
    return this.R!.map((e) => dot(e, p)) as V3;
  }
  /** Quota del pendio che resta da seguire, dopo aver girato il corpo. */
  private resta(lx: number, ly: number): number {
    const g = Math.hypot(this.gx, this.gy);
    return g > 1e-4 ? (Math.tan(Math.atan(g) - this.gira) * (this.gx * lx + this.gy * ly)) / g : 0;
  }
  /** Sente la pendenza. Fin verso i trenta gradi bastano le zampe; oltre, anche il corpo si stende lungo la parete. */
  private sente(dt: number): void {
    const { terreno: T, x, y } = this;
    const k = 1 - Math.exp(-dt * 7);
    const e = this.L * 0.55;
    const gx = T ? (T(x + e, y) - T(x - e, y)) / (2 * e) : 0;
    const gy = T ? (T(x, y + e) - T(x, y - e)) / (2 * e) : 0;
    this.gx += (gx - this.gx) * k;
    this.gy += (gy - this.gy) * k;
    const g = Math.hypot(this.gx, this.gy);
    // Chi giace lo si adagia sul pendio tutto intero, più avanti.
    const b = giro(g) * (1 - sat(this.moto.pose[C.dead]));
    this.gira = b;
    if (b < 0.01) {
      this.R = null;
      return;
    }
    const [ux, uy] = [this.gx / g, this.gy / g];
    const [c, s] = [Math.cos(b), Math.sin(b)];
    // Ruota attorno all'orizzontale: chi sale alza il muso, e la schiena si scosta dalla parete.
    this.R = [
      [1 - ux * ux * (1 - c), -ux * uy * (1 - c), ux * s],
      [-ux * uy * (1 - c), 1 - uy * uy * (1 - c), uy * s],
      [-ux * s, -uy * s, c],
    ];
  }

  /** Un fotogramma: `x`, `y` sono unità di mondo (y a sud), `dt` il tempo dell'animazione. */
  avanza(x: number, y: number, dt: number, w: Voglia): void {
    const X = x / w.unita;
    const Y = -y / w.unita;
    const salto = Math.hypot(X - this.x, Y - this.y);
    if (!this.pronto || salto > this.H * 12 || Math.abs(w.unita / this.U - 1) > 0.05) {
      this.nasce(X, Y, w);
      return;
    }
    this.U = w.unita;
    if (dt <= 0) return;
    const n = Math.min(6, Math.max(1, Math.ceil(dt * 90)));
    const [x0, y0] = [this.x, this.y];
    for (let i = 1; i <= n; i++) this.passo(lerp(x0, X, i / n), lerp(y0, Y, i / n), dt / n, w);
  }
  /** Il piano su cui camminava torna a essere il prato: tutto il corpo ruota di `giro` attorno a (x, y) e si sposta in (ax, ay), senza muovere un passo. */
  trasloca(x: number, y: number, ax: number, ay: number, giro: number): void {
    if (!this.pronto) return;
    const u = this.U;
    const [c, s] = [Math.cos(giro), Math.sin(-giro)];
    const porta = (px: number, py: number): [number, number] => {
      const [dx, dy] = [px - x / u, py + y / u];
      return [ax / u + dx * c - dy * s, -ay / u + dx * s + dy * c];
    };
    [this.x, this.y] = porta(this.x, this.y);
    for (const f of this.piedi) {
      [f.x, f.y] = porta(f.x, f.y);
      [f.hx, f.hy] = porta(f.hx, f.hy);
      f.da = porta(f.da[0], f.da[1]);
      [f.vx, f.vy] = [f.vx * c - f.vy * s, f.vx * s + f.vy * c];
    }
    this.th -= giro;
    this.psi -= giro;
    for (const k of this.coda) k.y.x -= giro;
  }
  private nasce(X: number, Y: number, w: Voglia): void {
    this.pronto = true;
    this.U = w.unita;
    this.x = X;
    this.y = Y;
    this.th = this.psi = -w.dir;
    this.p = this.moto.phase;
    const A = this.versi();
    this.piedi = [0, 1, 2, 3].map((i) => {
      const [hx, hy] = this.casa(i, A);
      return { x: hx, y: hy, z: 0, s: -1, da: [hx, hy], roll: 0, rt: 0, ciclo: -1, garretto: 0, hx, hy, vx: 0, vy: 0 };
    });
    for (const k of this.coda) k.y.x = this.th + Math.PI;
    for (let i = 0; i < 40; i++) this.passo(X, Y, 1 / 60, w);
  }

  private passo(X: number, Y: number, dt: number, w: Voglia): void {
    const mo = this.moto;
    const { s, H, L, m } = this;
    const v = mo.pose;
    const g = mo.gait;
    const [mx, my] = [X - this.x, Y - this.y];
    this.x = X;
    this.y = Y;
    this.sente(dt);
    // In salita la strada è più lunga di quanto sembri dall'alto.
    const ve = Math.hypot(mx, my, this.gx * mx + this.gy * my) / dt;
    let verso = -w.dir;
    if (this.R) {
      const [c, s] = [Math.cos(verso), Math.sin(verso)];
      const d = this.dentro([c, s, this.gx * c + this.gy * s]);
      verso = Math.atan2(d[1], d[0]);
    }
    // Il petto guida la svolta, il bacino la segue.
    const err = wrap(verso - this.th);
    const most = 5.5 / Math.pow(H / 0.4, 0.3);
    this.om += (Math.max(-most, Math.min(most, err * 6.5)) - this.om) * (1 - Math.exp(-dt * 14));
    const { om } = this;
    // Chi parte si siede sulle zampe di dietro, chi frena affonda davanti.
    this.prima += (ve - this.prima) * (1 - Math.exp(-dt * 5));
    const spinta = Math.max(-0.35, Math.min(0.35, (ve - this.prima) / Math.sqrt(9.8 * H)));
    this.th += om * dt;
    let b = wrap(this.th - this.psi);
    this.psi += b * (1 - Math.exp(-dt * (2.2 + (ve / L) * 0.9)));
    b = wrap(this.th - this.psi);
    if (Math.abs(b) > 0.75) this.psi = this.th - Math.sign(b) * 0.75;
    if (this.terreno) {
      this.scorcio = 1 / Math.hypot(1, this.resta(Math.cos(this.psi), Math.sin(this.psi)));
    } else this.scorcio = 1;
    const A = this.versi();
    const fermo = v[C.lie] > 0.3 || v[C.dead] > 0.1;
    // Quando ruota sul posto cammina lo stesso, a passettini.
    const corre = fermo ? 0 : Math.max(ve, Math.abs(om) * L * 0.5);
    const u = corre / Math.sqrt(9.8 * H);
    const andature = this.porta?.andature ?? ANDATURE;
    const bl = (k: 'duty' | 'lift' | 'curl'): number => andature.reduce((t, a, i) => t + a[k] * g[i], 0);
    const duty = bl('duty');
    // Al galoppo la falcata è lunga e raccolta, non un trotto veloce.
    const passo = H * (0.72 + 1.5 * Math.pow(Math.min(u, 2.6), 0.9)) * (1 + 0.25 * g[2]) * (1 + ((this.porta?.falcata ?? 1) - 1) * g[2]);
    const vivo = corre > 0.05 * H;
    // Quando il tempo corre le zampe non diventano un ventilatore: il piede in appoggio scivola un poco.
    const vuole = vivo ? corre / passo : 0;
    const cad = Math.min(vuole, H > 0.4 ? 2.6 : H > 0.15 ? 3.6 : 5.5);
    const scivola = vuole > 0 ? 1 - cad / vuole : 0;
    const dp = cad * dt;
    this.p += dp;
    const T = 1 / Math.max(cad, 0.2);
    const scende = sat(-(Math.cos(this.psi) * this.gx + Math.sin(this.psi) * this.gy) / 0.577);
    const alza = bl('lift') * H * (1 - (this.porta?.discesa ?? 0) * scende);
    let aria = 0;
    for (const f of this.piedi) if (f.s >= 0) aria++;
    this.piedi.forEach((f, i) => {
      const [hx, hy] = this.casa(i, A);
      const k = 1 - Math.exp(-dt * 18);
      f.vx += ((hx - f.hx) / dt - f.vx) * k;
      f.vy += ((hy - f.hy) / dt - f.vy) * k;
      if (f.s < 0 && scivola) {
        f.x += (hx - f.hx) * scivola;
        f.y += (hy - f.hy) * scivola;
      }
      f.hx = hx;
      f.hy = hy;
      const off = andature.reduce((t, a, j) => t + a.off[i] * g[j], 0);
      const q = this.p - off;
      const fr = frac(q);
      const cy = Math.floor(q);
      if (f.s < 0) {
        const via = Math.hypot(f.x - hx, f.y - hy);
        if ((vivo && fr >= duty && f.ciclo !== cy) || (!vivo && !aria && via > H * 0.07) || via > H * 0.95) {
          f.s = 0;
          f.da = [f.x, f.y];
          if (vivo) f.ciclo = cy;
          aria++;
        }
      }
      if (f.s >= 0) {
        f.s += vivo ? Math.max(dp / (1 - duty), dt / 0.5) : dt / 0.3;
        const e = sat(f.s);
        const avanti = vivo ? (Math.min(duty * T * 0.5, 0.45) + (1 - e) * (1 - duty) * Math.min(T, 1)) * (1 - scivola) : 0;
        const calcio = i < 2 ? 0 : (this.porta?.scalcia ?? 0) * go2(g);
        const k2 = Math.pow(e * e * (3 - 2 * e) * 0.6 + e * 0.4, 1 + 0.7 * calcio);
        f.x = lerp(f.da[0], hx + f.vx * avanti, k2);
        f.y = lerp(f.da[1], hy + f.vy * avanti, k2);
        f.z = (vivo ? alza : H * 0.05) * (1 + 0.7 * calcio) * Math.pow(Math.sin(Math.PI * Math.pow(e, 0.82 - 0.26 * calcio)), 1.15);
        f.rt = (vivo ? bl('curl') * (i < 2 ? 0.85 : 0.5) : 0.35) * Math.sin(Math.PI * Math.pow(e, 0.7));
        if (f.s >= 1) {
          f.s = -1;
          f.z = 0;
          f.rt = 0;
          m.zs.v -= (i < 2 ? 1 : 0.2) * H * 0.2 * mo.go * (0.4 + g[2]);
          m.zh.v -= (i < 2 ? 0.2 : 1) * H * 0.18 * mo.go * (0.4 + g[2]);
        }
      } else f.rt = vivo ? (i < 2 ? 0.15 : 0.15 + 0.55 * g[3]) * sat((fr / duty - 0.45) / 0.55) : 0;
      f.roll += (f.rt - f.roll) * (1 - Math.exp(-dt * 30));
    });
    // Il corpo ondeggia con l'andatura e affonda quando i piedi toccano.
    const go = mo.go;
    const P = this.p;
    const co = (k: number, o: number): number => Math.cos(TAU * (k * P + o));
    const sal = g[2] + g[3] * 1.3;
    this.bobS = go * H * (g[0] * 0.012 * co(2, 0.12) - g[1] * 0.028 * co(2, -0.23) + sal * 0.055 * co(1, -0.78));
    this.bobH = go * H * (g[0] * 0.012 * co(2, 0.37) - g[1] * 0.028 * co(2, -0.23) + sal * 0.055 * co(1, -0.3));
    const onda = this.porta?.onda;
    if (onda) {
      // Chi ha un'onda anche per i balzi si stacca da terra: in media sta più alto.
      const k = onda[3] === undefined ? sal * onda[2] : g[2] * onda[2] + g[3] * onda[3];
      const su = onda[3] === undefined ? 0 : 0.45;
      const passi = onda[3] === undefined ? g[0] * 0.012 : 0;
      this.bobS = go * H * (passi * co(2, 0.12) + k * (co(1, -onda[0]) + su));
      this.bobH = go * H * (passi * co(2, 0.37) + k * (co(1, -onda[1]) + su));
    }
    if (mo.a.ferite > 0.2) {
      // Zoppica: su una spalla non vuole caricare, e a ogni passo ci ricade sopra.
      const z = go * H * Math.min(0.8, mo.a.ferite) * (1 - 0.6 * g[2]);
      this.bobS += z * 0.09 * Math.cos(TAU * (P + 0.15));
      this.bobH -= z * 0.03 * Math.cos(TAU * (P + 0.15));
    }
    m.zs.to(H * (0.16 * spinta - go * (0.015 * g[1] + 0.03 * sal)), 2.4, 0.5, dt);
    m.zh.to(H * (-0.2 * spinta + 0.025 * go * g[0] - go * (0.015 * g[1] + 0.035 * sal)), 2.4, 0.5, dt);
    this.arco = go * H * (sal * 0.075 * (this.porta?.schiena ?? 1) * co(1, -0.02) + g[1] * 0.006 * co(2, 0)) + Math.abs(b) * 0.02 * H;
    m.ro.to(Math.max(-0.3, Math.min(0.3, -(ve * om) / 9.8 / Math.max(H, 0.3))) + go * (g[0] + (this.porta?.dondola ? g[1] : 0)) * 0.03 * (this.porta?.dondola ?? 1) * Math.sin(TAU * P) + (mo.shot === 'scrollata' ? 0.34 * mo.blow('scrollata') * Math.sin(mo.t * 34) : 0) + (mo.act === 'dimena' ? 0.2 * (1 - 0.6 * mo.a.ferite) * Math.sin(mo.t * 4.7 + mo.a.id) : 0), 2, 0.7, dt);

    // Muso a terra: conta la posa voluta, non gli angoli, che cambiano da corpo a corpo.
    const seduto = v[C.sit] > 0.2 && mo.want[C.rear] > 0.5;
    const giu = v[C.dead] > 0.05 ? 0 : mo.act === 'dorme' ? 0.92 : GIU.has(mo.act) && !seduto && mo.want[C.neck] < -0.02 ? (mo.act === 'fiuta' ? 0.82 : mo.act === 'carica' ? 0.45 : 1) : 0;
    m.gr.to(giu, 0.8, 0.9, dt);
    // Lo sguardo gira di lato: nella figura piatta non si poteva.
    const { a, t } = mo;
    const ozio = (1 - go) * (1 - sat(m.gr.x)) * (mo.act === 'gela' || mo.act === 'pulisce' || mo.act === 'orecchio' || mo.act === 'rotola' || (v[C.lie] > 0.5 && mo.act !== 'rumina') || a.rival ? 0 : 1);
    const svolta = Math.max(-1.1, Math.min(1.1, err));
    const dorme = mo.act === 'dorme' || mo.act === 'cura' ? v[C.lie] : 0;
    // Chi tiene la presa strattona di lato; chi è preso si torce tutto.
    const strappo = mo.act === 'azzanna' ? Math.sin(t * 2.3 + a.id * 1.9 + 1) * 0.16 + Math.sin(t * 17) * 0.22 * Math.pow(Math.max(0, Math.sin(t * 0.9 + a.id)), 2) : 0;
    const torce = mo.act === 'dimena' || mo.act === 'voltata' ? Math.sin(t * 4.1 + a.id) * 0.6 * (1 - 0.6 * a.ferite) : 0;
    this.curva += (dorme - this.curva) * (1 - Math.exp(-dt * 2));
    // Chi si lecca il fianco o si gratta l'orecchio volta la testa da quella parte, e ce la tiene.
    const volta = (mo.act === 'pulisce' ? (this.kind === 'capriolo' ? 3.7 : 1.05) : mo.act === 'orecchio' ? -0.5 : 0) * (1 - go) * (Math.sin(a.id * 5.1 + Math.floor(mo.since / 6)) > 0 || mo.act === 'orecchio' ? 1 : -1);
    if (volta) this.curva += (volta - this.curva) * (1 - Math.exp(-dt * 1.5));
    const ciondola = go * (1 - g[2]) * (this.porta?.ciondola ?? 0) * Math.sin(TAU * (P - 0.1));
    m.ny.to(ciondola + svolta * 0.6 + ozio * glance(a.id, t * 0.45) * 0.65 + m.gr.x * (1 - dorme) * (strappo ? 0 : 0.35) * Math.sin(t * 0.7 + a.id) + strappo + torce + this.curva * this.lato * 1.05, 1.1, 0.8, dt);
    m.hy.to(svolta * 0.35 + ozio * glance(a.id + 5, t * 0.6) * 0.55 + m.gr.x * (1 - dorme) * 0.2 * Math.sin(t * 1.9) + this.curva * this.lato * 0.75, 1.7, 0.75, dt);
    if (frac(t * 0.31 + a.id * 0.37) < dt * 0.31 && v[C.dead] < 0.1) (Math.sin(t * 91) > 0 ? m.eL : m.eR).v += 11;
    const indietro = (mo.act === 'fugge' || mo.act === 'insegue' ? 0.75 : mo.act === 'gela' || mo.act === 'striscia' || mo.act === 'carica' || mo.act === 'cozza' ? 0.6 : 0) + go * g[2] * 0.3;
    for (const e of [m.eL, m.eR]) e.to(-indietro - m.zs.v * 0.06 + v[C.dead] * -0.5, 3, 0.35, dt);
    if (s.muso) {
      const e = (s.muso.testa?.().smorfia ?? smorfia)(mo);
      const { f } = this;
      f.apre.to(e.apre, 5, 0.8, dt);
      f.ringhio.to(e.ringhio, 3.5, 0.9, dt);
      f.lingua.to(e.lingua, 5, 0.8, dt);
      f.punta.to(e.punta, 4.5, 0.7, dt);
      f.lato.to(e.lato, 2.5, 0.8, dt);
      f.piega.to(e.piega, 1.3, 0.8, dt);
      f.alza.to(e.alza, 1.6, 0.9, dt);
      f.naso = e.naso ?? 0;
      f.storta = e.storta ?? 0;
      // Un gesto chiude gli occhi anche se la posa non lo sa.
      if (e.occhi > 0.02) mo.quick[C.lid] = Math.max(mo.quick[C.lid], e.occhi);
      f.orecchie.forEach((o, i) => {
        const q = e.orecchie[i];
        o.dietro.to(q.dietro, 3.6, 0.5, dt);
        o.fuori.to(q.fuori, 3.2, 0.6, dt);
        o.gira.to(q.gira, 3.4, 0.6, dt);
        // La punta insegue la base e la supera: a ogni balzo l'orecchio frusta.
        o.cima.to(o.dietro.x + m.zs.v * 0.5 + this.bobS * go * 6, 2.6, 0.28, dt);
      });
    }

    let yy = A.yp + Math.PI;
    let pp = 0;
    const viva = s.codaViva;
    this.coda.forEach((q, i) => {
      const n = i + 1;
      const f = 2 - 0.3 * i;
      const onda = (go * 0.13 * Math.sin(TAU * P - i * 0.7) + (1 - go) * 0.16 * Math.sin(t * 1.1 - i * 0.6) + mo.quick[C.tail] * 0.9) * n * 0.5 * (viva === 2 ? 0.3 : viva);
      const meta = yy + onda + (viva === 2 ? 0 : this.curva * this.lato * -0.5 * viva);
      // Le molle restano dalla stessa parte del cerchio.
      q.y.x += TAU * Math.round((meta - q.y.x) / TAU);
      q.y.to(meta, f, 0.55, dt);
      yy = lerp(q.y.x, A.yp + Math.PI, 0.15);
      const su = viva === 2 ? -go * 0.35 * (i === 1 ? 1 : i > 1 ? -0.2 : 0.3) : Math.max(-0.5, v[C.tail] - 0.3) * 0.5 * Math.min(1, viva) + go * g[2] * 0.4 * viva;
      q.p.to(su - m.zh.v * 0.3 + (1 - go) * 0.04 * Math.sin(t * 0.9 + i) + pp * 0.35, f, 0.45, dt);
      pp = q.p.x;
    });
    if (v[C.dead] > 0.02) this.abbandona(sat(v[C.dead]));
  }

  /** Chi è morto non guarda e non scodinzola: collo e coda si adagiano a terra, dalla parte del fianco su cui giace. */
  private abbandona(k: number): void {
    const { s, B, m } = this;
    const alto = fianco(s);
    if (this.resa < 0) {
      const l = [3, 4, 5].map((i) => len(sub(B[i][1], B[i][0])));
      const cala = Math.max(0, alto - (s.guance[1] + s.guance[3]) * 0.92);
      this.resa = 0;
      while (this.resa < 1.3 && l[0] * Math.sin(this.resa * 0.5) + l[1] * Math.sin(this.resa * 0.9) + l[2] * Math.sin(this.resa * 0.15) < cala) this.resa += 0.01;
    }
    const ferma = (q: Molla, x: number): void => {
      q.x = lerp(q.x, x, k);
      q.v *= 1 - k;
    };
    ferma(m.ny, -this.lato * this.resa);
    ferma(m.hy, this.lato * this.resa * 0.85);
    const lunga = len(sub(B[7][1], B[6][0]));
    const giu = Math.asin(Math.min(0.9, Math.max(0, alto - s.codaR[2]) / lunga));
    this.coda.forEach((q, i) => {
      const verso = this.versi().yp + Math.PI + (i < 2 ? this.lato * giu : 0);
      ferma(q.y, verso + TAU * Math.round((q.y.x - verso) / TAU));
      ferma(q.p, 0);
    });
  }

  /** Le zampe di chi giace: distese e un poco piegate, quella di sopra ricade davanti o dietro all'altra. */
  private distesa(i: number, P: V3, fw: V3, la: V3): V3 {
    const { s, H } = this;
    const sopra = (i % 2 ? -1 : 1) === this.lato;
    const q = (i < 2 ? s.ant : s.post)[3];
    const caso = 0.5 + 0.5 * Math.sin(this.moto.a.id * 1.7 + i * 2.1);

    const lungo = i < 2 ? (sopra ? 0.2 : -0.02) + 0.12 * caso : (sopra ? -0.3 : -0.08) - 0.1 * caso;
    const giu = -this.lato * (fianco(s) - q[3] * (sopra ? 2.4 : 1.1)) - q[1] * (i % 2 ? -1 : 1);
    return add(mad(mad(P, fw, lungo * H), la, giu), [0, 0, H * (0.04 + 0.1 * caso)]);
  }

  /** Dalle molle alle ossa. */
  posa(w: Voglia): Float32Array {
    const { s, B, H, L, m, M, moto: mo } = this;
    const v = mo.pose;
    const get = (c: number): number => mo.get(c);
    const A = this.versi();
    // Il bacino e le spalle girano in senso opposto: a ogni passo l'anca va incontro al piede che si posa.
    const giraAnche = (this.porta?.anche ?? 0) * mo.go * sat(1 - v[C.lie]) * (1 - sat(v[C.dead])) * Math.min(1, mo.gait[0] + mo.gait[1]);
    const bacino = A.yp - giraAnche * 0.07 * Math.cos(TAU * this.p);
    const spalle = A.yc + giraAnche * 0.055 * (mo.gait[1] * Math.cos(TAU * this.p) - mo.gait[0] * Math.cos(TAU * (this.p - 0.22)));
    const ro = m.ro.x;
    const lat = (y: number): V3 => [-Math.sin(y) * Math.cos(ro), Math.cos(y) * Math.cos(ro), Math.sin(ro)];
    const lie = sat(v[C.lie]);
    const sit = sat(v[C.sit]) * (1 - lie);
    const dead = sat(v[C.dead]);
    const vivo = 1 - dead;
    const z0 = s.spina.map((p) => p[1]);
    // Fin dove può scendere il corpo prima che la pancia tocchi terra.
    const petto = Math.min(...s.corpo.slice(1, 3).map((c) => c[5] - c[6]));
    const groppa = s.corpo[0][2] - s.corpo[0][3];
    const cala = lie * 0.96 + (1 - lie) * 0.42 * get(C.crouch);
    let zs = z0[2] + this.bobS + m.zs.x - petto * cala;
    let zh = z0[0] + this.bobH + m.zh.x - groppa * Math.max(cala, sit * 0.9);
    const ritta = w.ritta ? 1.25 : 0;
    const alza = Math.max(get(C.pitch), ritta, sit * v[C.rear] * 0.55) * (1 - lie);
    if (alza > 0) zs += Math.sin(Math.min(alza, 1.3)) * L;
    else zs += Math.sin(alza) * L * 0.55;
    zs = Math.max(zs, z0[2] - petto * 0.97);
    const dz = (Math.max(0, get(C.dz)) * lunghezza(s)) / s.lungo;
    zs += dz;
    zh += dz;
    // Sul pendio il corpo si inclina un po' meno del terreno: le zampe a monte si piegano, quelle a valle si allungano.
    const base = this.terreno?.(this.x, this.y) ?? 0;
    const suolo = (px: number, py: number): number => {
      const { terreno: T, R } = this;
      if (!T) return 0;
      if (!R) return (T(px, py) - base) * vivo;
      // Lungo la perpendicolare del corpo si cerca dove tocca la parete.
      const [lx, ly] = [px - this.x, py - this.y];
      const U = R[2];
      const giu = Math.max(0.3, U[2] - this.gx * U[0] - this.gy * U[1]);
      let h = this.resta(lx, ly);
      for (let i = 0; i < 2; i++) {
        const p = this.fuori([lx, ly, h]);
        h += (T(this.x + p[0], this.y + p[1]) - base - p[2]) / giu;
      }
      return h * vivo;
    };
    if (this.terreno) {
      const meta = 0.5 * L * this.scorcio;
      const [cx, cy] = [Math.cos(this.psi) * meta, Math.sin(this.psi) * meta];
      const [sx, sy] = [(-Math.sin(this.psi) * s.ant[0][1]) * 1.2, Math.cos(this.psi) * s.ant[0][1] * 1.2];
      // Di traverso conta il lato più basso, altrimenti la zampa a valle non arriva.
      const sotto = (px: number, py: number): number => {
        const [e, d] = [suolo(px + sx, py + sy), suolo(px - sx, py - sy)];
        return Math.min(e, d) * 0.7 + Math.max(e, d) * 0.3;
      };
      const [gs, gh] = [sotto(this.x + cx, this.y + cy), sotto(this.x - cx, this.y - cy)];
      const mezzo = (gs + gh) / 2;
      const mossa = (gs - gh) / 2;
      const cede = (mossa < 0 ? 0.34 : 0.22) * Math.abs(mossa) + 0.05 * H * (1 - this.scorcio);
      zs += mezzo + mossa * 0.78 - cede;
      zh += mezzo - mossa * 0.78 - cede;
    }
    const slope = Math.asin(Math.max(-0.97, Math.min(0.97, (zs - zh - (z0[2] - z0[0])) / L)));
    const corto = Math.cos(slope);
    const dx = (get(C.dx) * lunghezza(s)) / s.lungo;
    const ux = Math.cos(this.psi);
    const uy = Math.sin(this.psi);
    // Chi si impenna tiene i piedi di dietro sotto di sé.
    const f0 = -0.5 * L * (this.terreno && alza <= 0.01 ? corto : 1) + dx + (alza > 0 ? (1 - corto) * L * 0.35 : 0);
    const S0b: V3 = [this.x + ux * f0, this.y + uy * f0, zh];
    const S2b: V3 = [this.x + ux * (f0 + L * corto), this.y + uy * (f0 + L * corto), zs];
    const q: V3[][] = [];
    let dir: number[] = [];
    let calo = 0;
    const gr = sat(m.gr.x) * vivo;
    // Al passo la testa accompagna ogni spalla, al galoppo si allunga e si raccoglie con la falcata.
    const annuisce = mo.go * vivo * (1 - lie) * (mo.gait[0] * 0.045 * Math.cos(TAU * (2 * this.p + 0.1)) + (mo.gait[2] + mo.gait[3] * 0.6) * 0.11 * Math.cos(TAU * (this.p - 0.6)));
    const nuca = NUCHE[this.kind] ?? CORTO;
    const collo = Math.max(nuca.giu, Math.min(0.8, get(C.neck))) * (1 - gr) - dead * 0.35 + annuisce * (1 - gr);
    const capo = Math.max(-0.8, Math.min(0.9, get(C.head))) + gr * mo.quick[C.neck] * 0.8;
    let teso = 1;
    // Chi morde in alto tiene la testa in linea con il collo, non a piombo.
    const alta = mo.presa === null ? 0 : sat(mo.presa / w.unita / (0.75 * H));
    // `np` è quanto il collo si scosta dalla posa a riposo; `terra` l'inclinazione del collo quando il muso cerca il suolo.
    const calcola = (np: number, terra = 0): number => {
      const S0: V3 = [S0b[0], S0b[1], S0b[2] - calo * 0.12];
      const S2: V3 = [S2b[0], S2b[1], S2b[2] - calo];
      const pit = Math.atan2(S2[2] - S0[2] - (z0[2] - z0[0]), L * corto);
      const h = L * 0.33;
      const a = mad(S0, ypr(bacino, pit), h);
      const b = mad(S2, ypr(spalle, pit), -h);
      const t = (s.spina[1][0] - s.spina[0][0]) / L;
      const c0 = mix(S0, a, t);
      const c1 = mix(a, b, t);
      const c2 = mix(b, S2, t);
      const S1 = mix(mix(c0, c1, t), mix(c1, c2, t), t);
      S1[2] += (z0[1] - lerp(z0[0], z0[2], t)) * corto + this.arco + get(C.arch) * L * 0.22 + Math.sin(mo.t * (2.2 + 4 * mo.go)) * 0.5 * H * 0.008 * vivo;
      const pend = (i: number, e: number): [number, number] => {
        const d = sub(B[i][1], B[i][0]);
        return [Math.atan2(d[2], d[0]) + e, len(d)];
      };
      const verso = (i: number, e: number, k: number): [number, number] => {
        const [p, l] = pend(i, 0);
        // Muso a terra: il collo è quasi dritto, parte già inclinato dal garrese e si piega un poco a ogni vertebra.
        return [lerp(p + e, lerp(pit + p, pit + terra, k), gr), l];
      };
      const [p2, l2] = verso(2, pit * 0.7 + np * 0.3, 0.6);
      const S3 = mad(S2, ypr(A.yc + m.ny.x * 0.12, p2), l2);
      const [p3, l3] = verso(3, pit * 0.35 + np * 0.7, 0.88);
      const [p4, l4] = verso(4, pit * 0.12 + np, 1);
      const al = lerp(1 + 0.06 * sat(v[C.reach]), teso, gr);
      const N1 = mad(S3, ypr(A.yc + m.ny.x * 0.5, p3), l3 * al);
      const N2 = mad(N1, ypr(A.yc + m.ny.x * 0.9, p4), l4 * al);
      const [p5, l5] = pend(5, 0);
      const mento = mo.act === 'dorme' ? Math.max(-0.12, p4 - 0.2) : Math.max(p4 - PIEGA, Math.min(p4 + 0.25, lerp(nuca.capo, -0.12, alta) + pit * 0.6));
      const inc = Math.max(p4 - 1.6, Math.min(p4 + 0.6, lerp(p5 + collo * 0.35, mento, gr) + capo + (s.muso ? this.f.alza.x : 0)));
      const yh = A.yc + m.ny.x + m.hy.x;
      const N = mad(N2, ypr(yh, Math.max(-1.45, Math.min(1.35, inc))), l5 * w.testa);
      dir = [bacino, (bacino + spalle) / 2, A.yc, A.yc + m.ny.x * 0.5, A.yc + m.ny.x * 0.9, yh];
      q[0] = [S0, S1];
      q[1] = [S1, S2];
      q[2] = [S2, S3];
      q[3] = [S3, N1];
      q[4] = [N1, N2];
      q[5] = [N2, N];
      return N[2];
    };
    if (gr > 0.01) {
      // Il muso arriva a terra: prima il collo, poi le spalle.
      const terra = (mo.presa !== null ? mo.presa / w.unita : mo.act === 'dorme' ? s.guance[3] * 0.8 : s.nasoR * 1.1) + 0.012 * H + (1 - gr) * 0.4 * H * (1 - lie) + (mo.act === 'fiuta' ? 0.05 * H * (1 + drift(mo.a.id, mo.t * 1.3)) : 0);
      const pelo = mo.act === 'beve' ? this.acqua : null;
      const manca = (): number => q[5][1][2] - terra - suolo(q[5][1][0], q[5][1][1]) - (pelo ? pelo(q[5][1][0], q[5][1][1]) : 0);
      const cerca = (lo: number, hi: number, n: number, f: (v: number) => void): number => {
        for (let i = 0; i < n; i++) {
          const v2 = (lo + hi) / 2;
          f(v2);
          if (manca() > 0) hi = v2;
          else lo = v2;
        }
        return (lo + hi) / 2;
      };
      // Prima il collo, fin dove la specie sa piegarlo; poi le spalle, sulle zampe davanti; se non basta, non ci arriva.
      const intero = Math.min(1, gr * 1.02);
      calcola(collo, nuca.giu);
      let te = nuca.giu;
      if (manca() < 0) te = cerca(nuca.giu, nuca.su, 9, (n) => calcola(collo, n));
      else if (lie < 0.5) {
        const fondo = H * nuca.spalle * intero * (1 - lie);
        const prova = (n: number): void => {
          calo = -n;
          calcola(collo, te);
        };
        prova(-fondo);
        if (manca() < 0) calo = -cerca(-fondo, 0, 7, prova);
        else teso = 1.1;
      }
      calcola(collo, te);
    } else calcola(collo);

    const met = (i: number, a: V3, b: V3, la: V3, k0 = 1): void => {
      const r = B[i];
      const d0 = sub(r[1], r[0]);
      const l0 = len(d0);
      const d1 = sub(b, a);
      const l1 = len(d1) || 1e-6;
      const f = (x: V3, h: V3): V3[] => {
        const z = norm(cross(x, h));
        return [x, cross(z, x), z];
      };
      const E0 = f(mul(d0, 1 / l0), [0, 1, 0]);
      const E1 = f(mul(d1, 1 / l1), la);
      const k = i > 9 ? k0 : l1 / l0;
      const o = i * 12;
      for (let r2 = 0; r2 < 3; r2++) {
        let t = a[r2];
        for (let c = 0; c < 3; c++) {
          const e = E1[0][r2] * k * E0[0][c] + (E1[1][r2] * E0[1][c] + E1[2][r2] * E0[2][c]) * k0;
          M[o + r2 * 4 + c] = e;
          t -= e * r[0][c];
        }
        M[o + r2 * 4 + 3] = t;
      }
    };
    const punto = (i: number, p: V3): V3 => {
      const o = i * 12;
      return [0, 4, 8].map((r) => M[o + r] * p[0] + M[o + r + 1] * p[1] + M[o + r + 2] * p[2] + M[o + r + 3]) as V3;
    };
    const testaLa = ((): V3 => {
      const la = lat(dir[5]);
      const k = s.muso ? this.f.piega.x * vivo : 0;
      return Math.abs(k) < 1e-3 ? la : norm(add(mul(la, Math.cos(k)), mul(cross(norm(sub(q[5][1], q[5][0])), la), Math.sin(k))));
    })();
    for (let i = 0; i < 6; i++) met(i, q[i][0], q[i][1], i === 5 ? testaLa : lat(dir[i]), i === 5 ? w.testa : 1);
    let a = punto(0, B[6][0]);
    const raso = s.codaR[2] * 0.7;
    this.coda.forEach((k, i) => {
      const d = sub(B[6 + i][1], B[6 + i][0]);
      const l = len(d);
      const b = mad(a, ypr(k.y.x, Math.atan2(d[2], -d[0]) + k.p.x + slope * 0.2), l);
      b[2] = Math.max(b[2], raso + suolo(b[0], b[1]));
      met(6 + i, a, b, mul(lat(k.y.x), -1));
      a = b;
    });

    const hd = norm(sub(q[5][1], q[5][0]));
    const orecchio = (i: number): { a: V3; d: V3; cima: V3; la: V3 } => {
      const r = B[26 + i];
      const a2 = punto(5, r[0]);
      const su = norm(sub(punto(5, r[1]), a2));
      const o = this.f.orecchie[i];
      const lato = i ? -1 : 1;
      // Il fremito di sempre si somma al gesto.
      const freme = Math.max(-0.5, Math.min(0.5, m[i ? 'eR' : 'eL'].v * 0.02));
      const g = -lato * o.gira.x;
      if (!s.orecchio.molli) {
        const d = norm(add(mad(su, hd, -o.dietro.x + freme), mul(testaLa, lato * o.fuori.x)));
        return { a: a2, d, cima: d, la: norm(add(mul(testaLa, Math.cos(g)), mul(cross(testaLa, d), Math.sin(g)))) };
      }
      // Un orecchio lungo ruota sulla base, da davanti agli occhi fino a stendersi sul dorso.
      const via = norm(mad(mul(hd, -1), su, dot(hd, su)));
      const verso = (k: number): V3 => norm(add(add(mul(su, Math.cos(k)), mul(via, Math.sin(k))), mul(testaLa, lato * o.fuori.x)));
      const k = o.dietro.x - freme;
      const d = verso(k);
      return { a: a2, d, cima: verso(k + Math.max(-0.55, Math.min(0.55, (o.cima.x - o.dietro.x) * 0.8)) + 0.07), la: norm(add(mul(testaLa, Math.cos(g)), mul(cross(testaLa, d), Math.sin(g)))) };
    };
    const rear = sat(v[C.rear]) * (alza > 0.15 ? sat(alza * 2.5) : 0);
    const kick = sat(get(C.kick));
    const zampa = sat(v[C.zampa]);
    this.piedi.forEach((f, i) => {
      const j = 10 + i * 4;
      const av = i < 2;
      const R = [B[j][0], B[j + 1][0], B[j + 2][0], B[j + 3][0]];
      let an = punto(av ? 1 : 0, R[0]);
      const y = av ? spalle : bacino;
      const la = lat(y);
      const fw: V3 = [Math.cos(y), Math.sin(y), 0];
      const l1 = len(sub(R[1], R[0]));
      const l2 = len(sub(R[2], R[1]));
      // Il piede lungo della lepre arriva a terra prima, e ci sta tutto anche quando si alza in piedi.
      const pianta = this.kind === 'lepre' ? Math.max(sit, rear) : sit;
      const piega = (this.kind === 'lepre' && !av ? -0.27 : -1.25) * Math.max(lie, av ? 0 : pianta);
      if (av && this.porta) {
        // La scapola non è legata alla colonna: scorre avanti e indietro con il piede e sporge quando porta il peso.
        const e = Math.max(-0.6, Math.min(0.6, ((f.x - f.hx) * fw[0] + (f.y - f.hy) * fw[1]) / H));
        const k = this.porta.spalle * mo.go * vivo * (1 - lie);
        an = add(mad(an, fw, e * 0.14 * H * k), [0, 0, H * k * (0.03 * Math.max(0, 1 - (e / 0.3) ** 2) * (f.s < 0 ? 1 : Math.max(0, 1 - f.s * 4)) - 0.1 * Math.min(0.2, f.z / H))]);
      }
      let roll = lerp(f.roll, piega, Math.max(lie, av ? 0 : pianta));
      let P: V3 = [f.x, f.y, this.terreno ? (this.terreno(f.x, f.y) - base) * vivo : 0];
      if (this.R) P = add(this.dentro(sub(P, [this.x, this.y, 0])), [this.x, this.y, 0]);
      const [ppx, ppy, ppz] = P;
      P[2] += f.z + dz;
      if (av && (rear > 0.01 || kick > 0.01)) {
        // Le zampe davanti alzate: raccolte al petto, a pugni, o che raspano il terreno.
        const l = l1 + l2;
        const colpo = Math.sin(mo.t * (rear > 0.3 ? 11 : 6) + i * Math.PI) * kick;
        // Chi sta ritto ad annusare le lascia pendere, molli.
        const molle = mo.act === 'ritto';
        const alta = mad(mad(an, fw, l * (molle ? 0.2 + 0.03 * Math.sin(mo.t * 1.7 + i) : 0.42 + 0.3 * colpo)), [0, 0, 1], -l * (molle ? 0.93 : 0.62 - 0.25 * colpo));
        const raspa: V3 = add(P, [fw[0] * colpo * H * 0.14, fw[1] * colpo * H * 0.14, Math.max(0, colpo) * H * 0.12]);
        P = mix(mix(P, raspa, i === 0 || kind2(this.kind) ? kick * (1 - rear) : 0), alta, rear);
        roll = lerp(roll, 0.7, rear);
      }
      const mano = av && this.kind === 'lepre' ? zampaLepre(mo, i, (u2, v2, w2) => punto(5, nelMuso(s.muso!, u2, v2, w2)), (k, t) => ((o) => mad(o.a, o.d, s.orecchio.h * t))(orecchio(k))) : null;
      if (mano) {
        // Il piede arriva dove serve con la pianta, e il polso si piega.
        P = mix(P, sub(mano.p, [0, 0, R[3][2]]), mano.k);
        roll = lerp(roll, -0.35, mano.k);
      }
      if (zampa > 0.02 && i === 3) {
        // Il piede arriva dietro l'orecchio e gratta.
        const l = l1 + l2;
        const su = mad(mad(an, fw, l * (0.78 + 0.1 * Math.sin(mo.t * 27))), [0, 0, 1], l * (0.22 + 0.12 * Math.cos(mo.t * 27)));
        if (this.kind === 'lepre') {
          // Il piede lungo sale di fianco alla spalla con le dita in su, e gratta alla base dell'orecchio.
          const o = orecchio(1);
          const c = mad(mad(o.a, o.d, s.orecchio.h * (0.1 + 0.12 * Math.sin(mo.t * 27))), la, -s.ant[0][1] * (0.9 + 0.25 * Math.cos(mo.t * 27)));
          P = mix(P, sub(c, mul(fw, s.piede)), zampa);
          roll = lerp(roll, -0.95, zampa);
        } else {
          P = mix(P, mad(su, la, -s.ant[0][1] * 1.7), zampa);
          roll = lerp(roll, 0.5, zampa);
        }
      }
      if (dead > 0) {
        P = mix(P, this.distesa(i, P, fw, la), dead);
        roll = lerp(roll, 0.3, dead);
      }
      // L'osso del piede segue la gamba: quando resta indietro il tallone si alza in avanti, quando si allunga il tallone sta dietro.
      const libero = (1 - Math.max(lie, av ? rear : pianta)) * vivo;
      const verso = Math.atan2(dot(sub(P, an), fw), Math.max(0.2 * (l1 + l2), an[2] - P[2])) - Math.atan2(R[3][0] - R[0][0], R[0][2] - R[3][2]);
      // Dietro, nella spinta, il garretto si apre: la gamba si distende verso il piede.
      roll -= Math.max(-0.75, Math.min(0.75, verso)) * (av || verso > 0 ? 0.9 : 1.75) * libero;
      // Il piede lungo della lepre non si rovescia mai oltre la linea della gamba.
      if (!av && this.kind === 'lepre') roll = Math.min(roll, lerp(roll, 1.3, libero));
      const vv = sub(R[2], R[3]);
      const T: V3 = [P[0], P[1], P[2] + R[3][2] + Math.sin(sat(roll)) * s.piede * 0.55];
      const tallone = (r: number): V3 => {
        const x = vv[0] * Math.cos(r) + vv[2] * Math.sin(r);
        return add(T, [fw[0] * x, fw[1] * x, -vv[0] * Math.sin(r) + vv[2] * Math.cos(r)]);
      };
      let K = tallone(roll);
      if (libero > 0.5) {
        // Né ginocchio chiuso a forbice né garretto più alto dell'anca: si cerca la posa vicina che un corpo sa fare.
        const chiuso = Math.sqrt(l1 * l1 + l2 * l2 - 1.35 * l1 * l2);
        const male = (k: V3): number => {
          const d = len(sub(k, an));
          return Math.max(0, chiuso - d) + Math.max(0, d - (l1 + l2) * 0.985) + Math.max(0, k[2] - an[2] + 0.45 * l1);
        };
        let peggio = male(K);
        let giusta = 0;
        for (let q = 1; q < 16 && peggio > 1e-4; q++) for (const r of [roll + q * 0.12, roll - q * 0.12]) {
          const k = tallone(r);
          const c = male(k) + q * 0.002 * l1;
          if (c >= peggio) continue;
          peggio = c;
          giusta = r - roll;
        }
        // Ci arriva in fretta ma senza scatti.
        f.garretto += Math.max(-0.22, Math.min(0.22, giusta - f.garretto));
        if (f.garretto) K = tallone(roll + f.garretto);
      }
      let D = sub(K, an);
      let d = len(D);
      let off: V3 = [0, 0, 0];
      const mx = (l1 + l2) * 0.995;
      if (d > mx) {
        const K2 = mad(an, D, mx / d);
        off = sub(K2, K);
        K = K2;
        d = mx;
        D = sub(K, an);
      }
      d = Math.max(d, Math.abs(l1 - l2) * 1.05 + 1e-4);
      const xx = norm(D);
      const pf = norm(mad(fw, xx, -dot(fw, xx)));
      const ca = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
      const sa = Math.sqrt(1 - ca * ca);
      const E = add(an, add(mul(xx, l1 * ca), mul(pf, (av ? -1 : 1) * l1 * sa)));
      // Il ginocchio di chi è sdraiato non buca il terreno.
      const T2 = add(T, off);
      met(j, an, E, la);
      met(j + 1, E, K, la);
      met(j + 2, K, T2, la);
      const pr = -Math.max(0, roll) * 0.75 + (this.terreno ? Math.atan((suolo(ppx + fw[0] * 0.05, ppy + fw[1] * 0.05) - ppz) / 0.05) : 0);
      // Il piede dell'orso guarda in dentro, e si raddrizza un poco quando è per aria.
      const volta = av && this.porta?.dentro ? this.porta.dentro * vivo * (f.s < 0 ? 1 : 0.6 + 0.4 * Math.abs(1 - 2 * sat(f.s))) * (i % 2 ? 1 : -1) : 0;
      const pf2 = volta ? add(mul(fw, Math.cos(volta)), mul(norm([la[0], la[1], 0]), Math.sin(volta))) : fw;
      met(j + 3, T2, add(T2, [pf2[0] * Math.cos(pr) * s.piede, pf2[1] * Math.cos(pr) * s.piede, Math.sin(pr) * s.piede]), volta ? cross([0, 0, 1], pf2) : la);
    });
    for (let i = 0; i < 2; i++) {
      const r = B[26 + i];
      const a2 = punto(5, r[0]);
      const b2 = punto(5, r[1]);
      const e = (i ? m.eR : m.eL).x;
      if (s.muso) {
        const o = orecchio(i);
        met(26 + i, o.a, mad(o.a, o.d, s.orecchio.h), o.la, w.testa);
        if (s.orecchio.molli) {
          const mezzo = punto(26 + i, B[32 + i][0]);
          met(32 + i, mezzo, mad(mezzo, o.cima, s.orecchio.h * 0.55), o.la, w.testa);
        }
        continue;
      }
      met(26 + i, a2, mad(a2, norm(mad(sub(b2, a2), hd, e * s.orecchio.h)), s.orecchio.h), lat(dir[5]), w.testa);
    }
    this.apreBocca(vivo);
    let presa = s.muso ? punto(MANDIBOLA, nelMuso(s.muso, ...((p): [number, number, number] => [p[0], 0, p[1]])(s.muso.testa?.().presa ?? [0.235, -0.018]))) : q[5][1];
    let naso = q[5][1];
    // Da qui il corpo si muove tutto insieme: cade su un fianco, o si rotola.
    const rotola = sat(v[C.roll]) * vivo;
    const giraX = (dead + rotola * (1.45 + 0.4 * Math.sin(mo.t * 1.9 + mo.a.id))) * (Math.PI / 2) * this.lato;
    if (Math.abs(giraX) > 0.01) {
      const asse: V3 = [ux, uy, 0];
      // Chi si rotola si è già coricato: si gira attorno alla schiena dov'è adesso, non dov'era in piedi.
      const perno = lerp(z0[1], q[1][0][2], rotola);
      const c: V3 = [this.x, this.y, perno];
      const giu: V3 = [0, 0, (lerp(fianco(s), Math.hypot(fianco(s) * Math.sin(giraX), dorso(s) * Math.cos(giraX)), rotola) - perno) * sat((dead + rotola) * 1.1)];
      const cs = Math.cos(giraX);
      const sn = Math.sin(giraX);
      const R3 = [0, 1, 2].map((i) => {
        const e: V3 = [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0];
        return add(add(mul(e, cs), mul(cross(asse, e), sn)), mul(asse, dot(asse, e) * (1 - cs)));
      });
      const ruota = (p: V3): V3 => add(mul(R3[0], p[0]), add(mul(R3[1], p[1]), mul(R3[2], p[2])));
      for (let i = 0; i < B.length; i++) {
        const o = i * 12;
        for (let k = 0; k < 4; k++) {
          const p: V3 = [M[o + k], M[o + 4 + k], M[o + 8 + k]];
          const r = k < 3 ? ruota(p) : add(add(ruota(sub(p, c)), c), giu);
          M[o + k] = r[0];
          M[o + 4 + k] = r[1];
          M[o + 8 + k] = r[2];
        }
      }
      naso = add(add(ruota(sub(naso, c)), c), giu);
      presa = add(add(ruota(sub(presa, c)), c), giu);
    }
    // Il punto a terra è l'origine: la posizione nel mondo la aggiunge chi disegna.
    for (let i = 0; i < B.length; i++) {
      M[i * 12 + 3] -= this.x;
      M[i * 12 + 7] -= this.y;
    }
    if (dead > 0 && this.terreno) {
      // Il corpo inerte giace sul piano del pendio.
      const [e, t] = [L * 0.6, this.terreno];
      inclina(M, ((t(this.x + e, this.y) - t(this.x - e, this.y)) / (2 * e)) * dead, ((t(this.x, this.y + e) - t(this.x, this.y - e)) / (2 * e)) * dead);
    }
    this.muso = sub(naso, [this.x, this.y, 0]);
    this.bocca = sub(presa, [this.x, this.y, 0]);
    const volta = (f: (p: V3) => V3): void => {
      for (let i = 0; i < B.length; i++) for (let k = 0; k < 4; k++) {
        const o = i * 12 + k;
        const p = f([M[o], M[o + 4], M[o + 8]]);
        M[o] = p[0];
        M[o + 4] = p[1];
        M[o + 8] = p[2];
      }
      this.muso = f(this.muso);
      this.bocca = f(this.bocca);
    };
    // Oltre una certa pendenza il corpo intero si volta verso la parete.
    if (this.R) volta((p) => this.fuori(p));
    // Su un tronco il piano su cui cammina è in piedi.
    const e = this.piega;
    if (e) volta((p) => [e[0] * p[0] + e[1] * p[1] + e[2] * p[2], e[3] * p[0] + e[4] * p[1] + e[5] * p[2], e[6] * p[0] + e[7] * p[1] + e[8] * p[2]]);
    const [attacco, punta] = B[5];
    const h = norm(sub(punta, attacco));
    const lungo = len(sub(punta, attacco));
    this.fronte = punto(5, [s.occhio[0] - h[0] * lungo * 1.15 - h[2] * lungo * 0.85, 0, s.occhio[1] - h[2] * lungo * 1.15 + h[0] * lungo * 0.85]);
    return M;
  }

  /** Mandibola, labbro e lingua: ossa figlie della testa, che girano attorno al loro perno a riposo. */
  private apreBocca(vivo: number): void {
    const { M } = this;
    const { muso } = this.s;
    if (!muso) return;
    const [c, , s] = muso.avanti;
    /** `giu` abbassa la punta, `lato` la porta a sinistra; poi allunga e sposta, lungo il muso. */
    const figlia = (osso: number, madre: number, u: number, w: number, giu: number, lato = 0, lungo = 1, sposta: [number, number] = [0, 0]): void => {
      const [cg, sg, cl, sl] = [Math.cos(giu), Math.sin(giu), Math.cos(lato), Math.sin(lato)];
      // Colonne: dove finiscono avanti, sinistra e alto.
      const E: V3[] = [[cg * cl * lungo, sl * lungo, -sg * cl * lungo], [-sl * cg, cl, sl * sg], [sg, 0, cg]];
      const P = nelMuso(muso, u, 0, w);
      const D = nelMuso(muso, u + sposta[0], 0, w + sposta[1]);
      const mondo = (d: V3): V3 => [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
      const [X, Y, Z] = E.map(mondo);
      const R = [mad(mul(X, c), Z, -s), Y, mad(mul(X, s), Z, c)];
      const o = osso * 12;
      const q = madre * 12;
      for (let r = 0; r < 3; r++) {
        const riga: V3 = [M[q + r * 4], M[q + r * 4 + 1], M[q + r * 4 + 2]];
        let t = M[q + r * 4 + 3] + dot(riga, D);
        for (let k = 0; k < 3; k++) {
          M[o + r * 4 + k] = dot(riga, R[k]);
          t -= M[o + r * 4 + k] * P[k];
        }
        M[o + r * 4 + 3] = t;
      }
    };
    const { f } = this;
    const sua = muso.testa?.();
    if (sua) return sua.muovi(muso, f, vivo, figlia);
    const apre = Math.max(0, Math.min(1.05, f.apre.x));
    const via = sat(f.lingua.x) * sat(apre * 7);
    const punta = Math.max(-1.3, Math.min(1.3, f.punta.x)) * sat(apre * 7);
    figlia(MANDIBOLA, 5, muso.cardine[0], muso.cardine[1], apre * 0.72 - 0.035 * (1 - sat(apre * 4)));
    const arriccia = sat(f.ringhio.x) * vivo;
    figlia(LABBRO, 5, 0.18, 0, -0.03 * arriccia, 0, 1, [-0.006 * arriccia, 0.0165 * arriccia]);
    // Verso il basso la lingua scavalca i denti di sotto e penzola; verso l'alto si arrotola sul naso.
    figlia(LINGUA, MANDIBOLA, 0.15, -0.0225, -0.16 * via - 0.22 * Math.max(0, punta) - 0.05 * sat(apre * 2), f.lato.x * 0.22 * via, 1 + 0.3 * via, [0.022 * via, 0.004 * via]);
    figlia(PUNTA, LINGUA, 0.21, -0.0225, punta > 0 ? -1.15 * punta : 0.75 * via * (0.4 - punta), f.lato.x * 0.3 * via, 1 + 0.3 * via);
  }
}
/** Di quanto il corpo si gira per seguire una pendenza `g`. */
const giro = (g: number): number => Math.max(0, Math.atan(g) - 0.5) * 0.85;
const go2 = (g: Float32Array): number => g[2] + g[3] * 0.5;
const kind2 = (k: Beast): boolean => k === 'lepre' || k === 'orso';

/** Quante unità di mondo vale un metro del modello, per una figura di lato `size`. */
export const unita = (kind: Beast, size: number): number => (size * SPECIE[kind]!.lungo) / lunghezza(SPECIE[kind]!);
