import type { Beast } from '../sim/species.ts';
import { C, drift, glance, type Moto } from './moto.ts';
import { OSSA, add, cross, dot, len, mad, mix, mul, norm, scheletro, sub, type Segmento } from './pelle3d.ts';
import { SPECIE, lunghezza, type Specie, type V3 } from './specie3d.ts';

/**
 * Il corpo in tre dimensioni di un animale: segue il punto e il verso che dà la simulazione.
 * Il bacino arriva dopo il petto, i piedi restano dove poggiano, collo, coda e orecchie hanno un peso.
 * Qui dentro si ragiona in metri, con x a destra, y a nord e z in alto.
 */
const TAU = Math.PI * 2;
const frac = (v: number): number => v - Math.floor(v);
const wrap = (a: number): number => a - TAU * Math.round(a / TAU);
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
const GIU = new Set(['bruca', 'strappa', 'beve', 'fiuta', 'scava', 'pesca', 'sgranocchia', 'carica']);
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
  /** Quota del terreno in un punto, in metri del modello (y a nord). Senza, il terreno è piatto. */
  terreno: ((x: number, y: number) => number) | null = null;
  private th = 0;
  private psi = 0;
  private x = 0;
  private y = 0;
  private U = 1;
  private p = 0;
  private pronto = false;
  private piedi: Piede[] = [];
  private m = { ny: new Molla(), hy: new Molla(), gr: new Molla(), zs: new Molla(), zh: new Molla(), ro: new Molla(), eL: new Molla(), eR: new Molla(), su: new Molla() };
  private coda = [0, 1, 2, 3].map(() => ({ y: new Molla(), p: new Molla() }));
  private bobS = 0;
  private bobH = 0;
  private arco = 0;
  private curva = 0;
  /** Quanto in fretta sta girando, e la velocità di poco fa: il corpo ha un peso e risponde in ritardo. */
  private om = 0;
  private prima = 0;
  private lato: number;
  /** Sul pendio il corpo visto in pianta è più corto. */
  private scorcio = 1;

  constructor(readonly kind: Beast, readonly moto: Moto) {
    this.s = SPECIE[kind]!;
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
    const dy = q[1] * (i % 2 ? -1 : 1) * (1 - 0.35 * this.moto.gait[2] + 0.55 * v[C.spread] + (av ? 0 : 0.5 * giu));
    const f = (av ? 0.5 : -0.5) * this.L * this.scorcio;
    return [this.x + Math.cos(this.psi) * f + Math.cos(y) * dx * this.scorcio - Math.sin(y) * dy, this.y + Math.sin(this.psi) * f + Math.sin(y) * dx * this.scorcio + Math.cos(y) * dy];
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
    const dist = Math.hypot(X - this.x, Y - this.y);
    this.x = X;
    this.y = Y;
    const ve = dist / dt;
    // Il petto guida la svolta, il bacino la segue.
    const err = wrap(-w.dir - this.th);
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
      const [cx, cy] = [Math.cos(this.psi) * L * 0.5, Math.sin(this.psi) * L * 0.5];
      this.scorcio = 1 / Math.hypot(1, (this.terreno(X + cx, Y + cy) - this.terreno(X - cx, Y - cy)) / L);
    }
    const A = this.versi();
    const fermo = v[C.lie] > 0.3 || v[C.dead] > 0.1;
    // Quando ruota sul posto cammina lo stesso, a passettini.
    const corre = fermo ? 0 : Math.max(ve, Math.abs(om) * L * 0.5);
    const u = corre / Math.sqrt(9.8 * H);
    const bl = (k: 'duty' | 'lift' | 'curl'): number => ANDATURE.reduce((t, a, i) => t + a[k] * g[i], 0);
    const duty = bl('duty');
    // Al galoppo la falcata è lunga e raccolta, non un trotto veloce.
    const passo = H * (0.72 + 1.5 * Math.pow(Math.min(u, 2.6), 0.9)) * (1 + 0.25 * g[2]);
    const vivo = corre > 0.05 * H;
    // Quando il tempo corre le zampe non diventano un ventilatore: il piede in appoggio scivola un poco.
    const vuole = vivo ? corre / passo : 0;
    const cad = Math.min(vuole, H > 0.4 ? 2.6 : H > 0.15 ? 3.6 : 5.5);
    const scivola = vuole > 0 ? 1 - cad / vuole : 0;
    const dp = cad * dt;
    this.p += dp;
    const T = 1 / Math.max(cad, 0.2);
    const alza = bl('lift') * H;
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
      const off = ANDATURE.reduce((t, a, j) => t + a.off[i] * g[j], 0);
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
        const k2 = e * e * (3 - 2 * e) * 0.6 + e * 0.4;
        f.x = lerp(f.da[0], hx + f.vx * avanti, k2);
        f.y = lerp(f.da[1], hy + f.vy * avanti, k2);
        f.z = (vivo ? alza : H * 0.05) * Math.pow(Math.sin(Math.PI * Math.pow(e, 0.82)), 1.15);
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
    m.zs.to(H * (0.16 * spinta - go * (0.015 * g[1] + 0.03 * sal)), 2.4, 0.5, dt);
    m.zh.to(H * (-0.2 * spinta + 0.025 * go * g[0] - go * (0.015 * g[1] + 0.035 * sal)), 2.4, 0.5, dt);
    this.arco = go * H * (sal * 0.075 * co(1, -0.02) + g[1] * 0.006 * co(2, 0)) + Math.abs(b) * 0.02 * H;
    m.ro.to(Math.max(-0.3, Math.min(0.3, -(ve * om) / 9.8 / Math.max(H, 0.3))) + go * g[0] * 0.03 * Math.sin(TAU * P), 2, 0.7, dt);

    // Muso a terra: conta la posa voluta, non gli angoli, che cambiano da corpo a corpo.
    const seduto = v[C.sit] > 0.2 && mo.want[C.rear] > 0.5;
    const giu = v[C.dead] > 0.05 ? 0 : mo.act === 'dorme' ? 0.92 : GIU.has(mo.act) && !seduto && mo.want[C.neck] < -0.02 ? (mo.act === 'fiuta' ? 0.82 : mo.act === 'carica' ? 0.45 : 1) : 0;
    m.gr.to(giu, 0.8, 0.9, dt);
    // Lo sguardo gira di lato: nella figura piatta non si poteva.
    const { a, t } = mo;
    const ozio = (1 - go) * (1 - sat(m.gr.x)) * (mo.act === 'gela' || v[C.lie] > 0.5 || a.rival ? 0 : 1);
    const svolta = Math.max(-1.1, Math.min(1.1, err));
    const dorme = mo.act === 'dorme' ? v[C.lie] : 0;
    this.curva += (dorme - this.curva) * (1 - Math.exp(-dt * 2));
    m.ny.to(svolta * 0.6 + ozio * glance(a.id, t * 0.45) * 0.65 + m.gr.x * (1 - dorme) * 0.35 * Math.sin(t * 0.7 + a.id) + this.curva * this.lato * 1.05, 1.1, 0.8, dt);
    m.hy.to(svolta * 0.35 + ozio * glance(a.id + 5, t * 0.6) * 0.55 + m.gr.x * (1 - dorme) * 0.2 * Math.sin(t * 1.9) + this.curva * this.lato * 0.75, 1.7, 0.75, dt);
    if (frac(t * 0.31 + a.id * 0.37) < dt * 0.31 && v[C.dead] < 0.1) (Math.sin(t * 91) > 0 ? m.eL : m.eR).v += 11;
    const indietro = (mo.act === 'fugge' || mo.act === 'insegue' ? 0.75 : mo.act === 'gela' || mo.act === 'striscia' || mo.act === 'carica' || mo.act === 'cozza' ? 0.6 : 0) + go * g[2] * 0.3;
    for (const e of [m.eL, m.eR]) e.to(-indietro - m.zs.v * 0.06 + v[C.dead] * -0.5, 3, 0.35, dt);
    // Lo scoiattolo sul tronco si mette in verticale.
    const sale = this.kind === 'scoiattolo' && mo.z > 0.4 && Math.abs(mo.climb) > 0.8 ? Math.sign(mo.climb) * 1.3 : 0;
    m.su.to(sale, 1.8, 0.9, dt);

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
  }

  /** Dalle molle alle ossa. */
  posa(w: Voglia): Float32Array {
    const { s, B, H, L, m, M, moto: mo } = this;
    const v = mo.pose;
    const get = (c: number): number => mo.get(c);
    const A = this.versi();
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
    const suolo = (px: number, py: number): number => (this.terreno ? this.terreno(px, py) - base : 0);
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
    const cerbiatto = s.zoccoli && this.kind !== 'cinghiale';
    // Al passo la testa accompagna ogni spalla, al galoppo si allunga e si raccoglie con la falcata.
    const annuisce = mo.go * vivo * (1 - lie) * (mo.gait[0] * 0.045 * Math.cos(TAU * (2 * this.p + 0.1)) + (mo.gait[2] + mo.gait[3] * 0.6) * 0.11 * Math.cos(TAU * (this.p - 0.6)));
    const collo = Math.max(-0.75, Math.min(0.8, get(C.neck))) * (1 - gr) - dead * 0.35 + annuisce * (1 - gr);
    const capo = Math.max(-0.8, Math.min(0.9, get(C.head))) + gr * mo.quick[C.neck] * 0.8;
    const calcola = (np: number): number => {
      const S0: V3 = [S0b[0], S0b[1], S0b[2] - calo * 0.12];
      const S2: V3 = [S2b[0], S2b[1], S2b[2] - calo];
      const pit = Math.atan2(S2[2] - S0[2] - (z0[2] - z0[0]), L * corto);
      const h = L * 0.33;
      const a = mad(S0, ypr(A.yp, pit), h);
      const b = mad(S2, ypr(A.yc, pit), -h);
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
      const [p2, l2] = pend(2, pit * 0.7 + np * 0.3);
      const S3 = mad(S2, ypr(A.yc + m.ny.x * 0.12, p2), l2);
      const [p3, l3] = pend(3, pit * 0.35 + np * 0.7);
      const [p4, l4] = pend(4, pit * 0.12 + np);
      const al = 1 + (cerbiatto ? 0.3 : 0.2) * gr + 0.12 * sat(v[C.reach]) * (1 - gr);
      const N1 = mad(S3, ypr(A.yc + m.ny.x * 0.5, p3), l3 * al);
      const N2 = mad(N1, ypr(A.yc + m.ny.x * 0.9, p4), l4 * al);
      const [p5, l5] = pend(5, 0);
      const terra = mo.act === 'dorme' ? -0.12 : cerbiatto ? -1.2 : -0.95;
      const inc = lerp(p5 + collo * 0.35, terra, gr) + capo;
      const yh = A.yc + m.ny.x + m.hy.x;
      const N = mad(N2, ypr(yh, Math.max(-1.45, Math.min(1.35, inc))), l5 * w.testa);
      dir = [A.yp, (A.yp + A.yc) / 2, A.yc, A.yc + m.ny.x * 0.5, A.yc + m.ny.x * 0.9, yh];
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
      const terra = (mo.act === 'dorme' ? s.guance[3] * 0.8 : s.nasoR * 1.1) + 0.012 * H + (mo.act === 'fiuta' ? 0.05 * H * (1 + drift(mo.a.id, mo.t * 1.3)) : 0);
      let lo = -2.5;
      let hi = 0;
      let np = 0;
      for (let i = 0; i < 12; i++) {
        np = (lo + hi) / 2;
        if (calcola(np) > terra + suolo(q[5][1][0], q[5][1][1])) hi = np;
        else lo = np;
      }
      const resto = calcola(np) - terra - suolo(q[5][1][0], q[5][1][1]);
      calo = resto > 0 ? Math.min(H * 0.3, resto * 1.05) * gr * (1 - lie) : 0;
      calcola(lerp(collo, np, gr));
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
    for (let i = 0; i < 6; i++) met(i, q[i][0], q[i][1], lat(dir[i]), i === 5 ? w.testa : 1);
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

    const rear = sat(v[C.rear]) * (alza > 0.15 ? sat(alza * 2.5) : 0);
    const kick = sat(v[C.kick]);
    this.piedi.forEach((f, i) => {
      const j = 10 + i * 4;
      const av = i < 2;
      const R = [B[j][0], B[j + 1][0], B[j + 2][0], B[j + 3][0]];
      const an = punto(av ? 1 : 0, R[0]);
      const y = av ? A.yc : A.yp;
      const la = lat(y);
      const fw: V3 = [Math.cos(y), Math.sin(y), 0];
      const l1 = len(sub(R[1], R[0]));
      const l2 = len(sub(R[2], R[1]));
      const piega = -1.25 * Math.max(lie, av ? 0 : sit);
      let roll = lerp(f.roll, piega, Math.max(lie, av ? 0 : sit));
      let P: V3 = [f.x, f.y, f.z + dz + suolo(f.x, f.y)];
      if (av && (rear > 0.01 || kick > 0.01)) {
        // Le zampe davanti alzate: raccolte al petto, a pugni, o che raspano il terreno.
        const l = l1 + l2;
        const colpo = Math.sin(mo.t * (rear > 0.3 ? 11 : 6) + i * Math.PI) * kick;
        const alta = mad(mad(an, fw, l * (0.42 + 0.3 * colpo)), [0, 0, 1], -l * (0.62 - 0.25 * colpo));
        const raspa: V3 = add(P, [fw[0] * colpo * H * 0.14, fw[1] * colpo * H * 0.14, Math.max(0, colpo) * H * 0.12]);
        P = mix(mix(P, raspa, i === 0 || kind2(this.kind) ? kick * (1 - rear) : 0), alta, rear);
        roll = lerp(roll, 0.7, rear);
      }
      // L'osso del piede segue la gamba: quando resta indietro il tallone si alza in avanti, quando si allunga il tallone sta dietro.
      const libero = (1 - Math.max(lie, av ? rear : sit)) * vivo;
      const verso = Math.atan2(dot(sub(P, an), fw), Math.max(0.2 * (l1 + l2), an[2] - P[2])) - Math.atan2(R[3][0] - R[0][0], R[0][2] - R[3][2]);
      // Dietro, nella spinta, il garretto si apre: la gamba si distende verso il piede.
      roll -= Math.max(-0.75, Math.min(0.75, verso)) * (av || verso > 0 ? 0.9 : 1.75) * libero;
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
      const pr = -Math.max(0, roll) * 0.75 + (this.terreno ? Math.atan((suolo(f.x + fw[0] * 0.05, f.y + fw[1] * 0.05) - suolo(f.x, f.y)) / 0.05) : 0);
      met(j + 3, T2, add(T2, [fw[0] * Math.cos(pr) * s.piede, fw[1] * Math.cos(pr) * s.piede, Math.sin(pr) * s.piede]), la);
    });
    const hd = norm(sub(q[5][1], q[5][0]));
    for (let i = 0; i < 2; i++) {
      const r = B[26 + i];
      const a2 = punto(5, r[0]);
      const b2 = punto(5, r[1]);
      const e = (i ? m.eR : m.eL).x;
      met(26 + i, a2, mad(a2, norm(mad(sub(b2, a2), hd, e * s.orecchio.h)), s.orecchio.h), lat(dir[5]), w.testa);
    }
    let naso = q[5][1];
    // Da qui il corpo si muove tutto insieme: cade su un fianco, oppure sale lungo un tronco.
    const largo = Math.max(...s.corpo.map((c) => Math.max(c[3], c[6]))) / s.sy;
    const giraX = dead * 1.5 * this.lato;
    const giraY = m.su.x * vivo;
    if (Math.abs(giraX) > 0.01 || Math.abs(giraY) > 0.01) {
      const asse: V3 = Math.abs(giraX) > 0.01 ? [ux, uy, 0] : [uy, -ux, 0];
      const ang = Math.abs(giraX) > 0.01 ? giraX : giraY;
      const c: V3 = [this.x, this.y, Math.abs(giraX) > 0.01 ? z0[1] : 0];
      const giu: V3 = [0, 0, Math.abs(giraX) > 0.01 ? (largo * 0.92 - z0[1]) * sat(dead * 1.1) : 0];
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      const R3 = [0, 1, 2].map((i) => {
        const e: V3 = [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0];
        return add(add(mul(e, cs), mul(cross(asse, e), sn)), mul(asse, dot(asse, e) * (1 - cs)));
      });
      const ruota = (p: V3): V3 => add(mul(R3[0], p[0]), add(mul(R3[1], p[1]), mul(R3[2], p[2])));
      for (let i = 0; i < OSSA; i++) {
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
    }
    // Il punto a terra è l'origine: la posizione nel mondo la aggiunge chi disegna.
    for (let i = 0; i < OSSA; i++) {
      M[i * 12 + 3] -= this.x;
      M[i * 12 + 7] -= this.y;
    }
    this.muso = sub(naso, [this.x, this.y, 0]);
    return M;
  }
}
const kind2 = (k: Beast): boolean => k === 'lepre' || k === 'orso';

/** Quante unità di mondo vale un metro del modello, per una figura di lato `size`. */
export const unita = (kind: Beast, size: number): number => (size * SPECIE[kind]!.lungo) / lunghezza(SPECIE[kind]!);
