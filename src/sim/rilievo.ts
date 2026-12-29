import { hashCode } from './rng.ts';
import { CELL, GH, GW, H, W, type World } from './world.ts';

/**
 * Il rilievo vero di un prato, in unità di mondo: lo stesso per chi disegna e per chi cammina.
 * Parte dalle quote che la simulazione conosce già, scava laghi e torrenti e aggiunge creste e canaloni in montagna.
 */

/** Quante unità di mondo è alta una vetta di quota 1. */
export const ALTO = 330;
/** Quanto è profondo un lago, al centro. */
const FONDO = 13;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const liscio = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Rumore a valori, con la sua pendenza: serve per l'erosione. */
function rumore(seme: number): (x: number, y: number, out: Float64Array) => void {
  const at = (x: number, y: number): number => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seme;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y, out) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const f = x - i;
    const g = y - j;
    const u = f * f * f * (f * (f * 6 - 15) + 10);
    const v = g * g * g * (g * (g * 6 - 15) + 10);
    const du = 30 * f * f * (f - 1) * (f - 1);
    const dv = 30 * g * g * (g - 1) * (g - 1);
    const a = at(i, j);
    const b = at(i + 1, j) - a;
    const c = at(i, j + 1) - a;
    const d = at(i + 1, j + 1) - a - b - c;
    out[0] = a + b * u + c * v + d * u * v;
    out[1] = du * (b + d * v);
    out[2] = dv * (c + d * u);
  };
}

export class Rilievo {
  /** Quota del terreno, fondo dei laghi compreso, al centro di ogni cella. */
  readonly quota = new Float32Array(GW * GH);
  /** Come `quota`, ma dove c'è acqua vale la superficie: è lì che si nuota e ci si posa. */
  readonly pelo = new Float32Array(GW * GH);
  /** Pendenza di ogni cella, calcolata una volta sola: 1 vuol dire 45 gradi. */
  readonly ripido = new Float32Array(GW * GH);
  /** Superficie dell'acqua di ogni specchio, e dove si trova. */
  readonly laghi: { x: number; y: number; rx: number; ry: number; z: number }[] = [];
  /** Superficie e livello quando si è modellata la conca. */
  private readonly conche: { z: number; livello: number; ora: number }[] = [];
  readonly w: World;
  private readonly n: ReturnType<typeof rumore>;
  private readonly d = new Float64Array(3);

  constructor(w: World) {
    this.w = w;
    this.n = rumore(hashCode(w.code) ^ 0x2f6b);
    const { height } = w.terra;
    const { stream } = w.acqua;
    w.ponds.forEach((p, i) => {
      this.laghi.push({ x: p.x, y: p.y, rx: p.rx, ry: p.ry, z: height[w.cell(p.x, p.y)] * ALTO });
      // La conca si modella sempre a lago pieno: il livello di oggi alza o abbassa solo l'acqua.
      this.conche.push({ z: this.laghi[i].z, livello: 1, ora: NaN });
    });
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const k = j * GW + i;
      const x = (i + 0.5) * CELL;
      const y = (j + 0.5) * CELL;
      const { pond, index } = w.basin(x, y);
      const secca = pond.kind === 'temporaneo';
      const h = height[k];
      const riva = liscio(1.05, 2.1, w.pond[k]);
      const alveo = liscio(1, 9, stream[k]);
      // Creste e canaloni: crescono con la quota e si spengono vicino all'acqua.
      let z = h * ALTO + (this.creste(x, y) - 0.42) * 105 * liscio(0.12, 0.62, h) * riva * (0.25 + 0.75 * alveo);
      // Il prato non è un biliardo.
      z += ((this.dolce(x * 0.011, y * 0.011) - 0.5) * 17 + (this.dolce(x * 0.045, y * 0.045) - 0.5) * 3.6) * riva * (0.3 + 0.7 * alveo);
      if (w.pond[k] < 1.6) {
        const spiaggia = (w.pond[k] - 1) * (secca ? 4 : 9);
        const pelo = this.laghi[index].z;
        const giu = pelo + Math.max(-FONDO, spiaggia < 0 ? spiaggia * 3.2 : spiaggia);
        z += (giu - z) * (1 - liscio(1.02, 1.55, w.pond[k]));
      }
      // Intorno a un lago la terra sta sempre sopra il pelo dell'acqua.
      if (w.pond[k] > 1.02 && w.pond[k] < 2.6) z = Math.max(z, this.laghi[index].z + Math.min(3, (w.pond[k] - 1) * 7));
      // Il torrente si scava il letto.
      z -= 2.6 * (1 - liscio(-2.6, 3.4, stream[k])) * liscio(0.8, 1.1, w.pond[k]);
      this.quota[k] = z;
    }
    this.pelo.set(this.quota);
    this.livelli();
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) this.ripido[j * GW + i] = Math.hypot(...this.pendio((i + 0.5) * CELL, (j + 0.5) * CELL));
  }

  /** Porta l'acqua al livello di adesso. Vero se qualcosa è cambiato. */
  livelli(): boolean {
    let mosso = false;
    this.w.ponds.forEach((p, i) => {
      const c = this.conche[i];
      const l = this.w.levels[i];
      if (Math.abs(l - c.ora) < 0.012) return;
      c.ora = l;
      mosso = true;
      const secca = p.kind === 'temporaneo';
      this.laghi[i].z = c.z + (l < 0.06 ? -60 : (l - 1) * (l < 1 ? 3.2 : 1) * (secca ? 4 : 9));
      const z = this.laghi[i].z;
      const { pond, pondAt } = this.w;
      const [i0, i1] = [Math.max(0, Math.floor((p.x - p.rx * 2) / CELL)), Math.min(GW - 1, Math.ceil((p.x + p.rx * 2) / CELL))];
      const [j0, j1] = [Math.max(0, Math.floor((p.y - p.ry * 2) / CELL)), Math.min(GH - 1, Math.ceil((p.y + p.ry * 2) / CELL))];
      for (let j = j0; j <= j1; j++) for (let k = j * GW + i0; k <= j * GW + i1; k++) if (pondAt[k] === i) this.pelo[k] = pond[k] < 1.3 ? Math.max(this.quota[k], z) : this.quota[k];
    });
    return mosso;
  }

  private dolce(x: number, y: number): number {
    const d = this.d;
    this.n(x, y, d);
    const a = d[0];
    this.n(x * 2.1 + 9, y * 2.1 + 5, d);
    return a * 0.68 + d[0] * 0.32;
  }
  /** Rilievo alpino, 0..1 circa: dove è già ripido i dettagli si attenuano, come fa l'erosione. */
  private creste(x: number, y: number): number {
    const d = this.d;
    let [a, f, s, gx, gy] = [0.5, 0.0078, 0, 0, 0];
    let [px, py] = [x, y];
    for (let i = 0; i < 6; i++) {
      this.n(px * f + i * 17.3, py * f + i * 9.1, d);
      const segno = d[0] < 0.5 ? 1 : -1;
      const r = 1 - Math.abs(d[0] * 2 - 1);
      gx += d[1] * segno * 0.55;
      gy += d[2] * segno * 0.55;
      s += (a * r * (i ? 1 : 1.1)) / (1 + 0.55 * (gx * gx + gy * gy));
      a *= 0.5;
      f *= 2;
      // Ogni ottava è girata rispetto alla precedente: niente griglie visibili.
      [px, py] = [0.8 * px - 0.6 * py, 0.6 * px + 0.8 * py];
    }
    return s;
  }

  /** La quota in un punto qualsiasi del prato. */
  z(x: number, y: number): number {
    return this.leggi(this.quota, x, y);
  }
  /** Dove si appoggia chi sta sopra: terra, o acqua. */
  sopra(x: number, y: number): number {
    return this.leggi(this.pelo, x, y);
  }
  private leggi(q: Float32Array, x: number, y: number): number {
    const u = clamp(x / CELL - 0.5, 0, GW - 1.001);
    const v = clamp(y / CELL - 0.5, 0, GH - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const f = u - i;
    const g = v - j;
    const k = j * GW + i;
    return (q[k] * (1 - f) + q[k + 1] * f) * (1 - g) + (q[k + GW] * (1 - f) + q[k + GW + 1] * f) * g;
  }
  /** Verso di massima salita, e quanto sale: 1 vuol dire 45 gradi. */
  pendio(x: number, y: number, passo = 3): [number, number] {
    return [(this.z(x + passo, y) - this.z(x - passo, y)) / (2 * passo), (this.z(x, y + passo) - this.z(x, y - passo)) / (2 * passo)];
  }

  /** Verso dove si apre una bocca: a valle; in piano, a sud, dove la scalda il sole. Lo stesso conto vale per chi disegna la tana e per chi ci abita. */
  bocca(x: number, y: number, id: number): [number, number] {
    const [a, b] = this.pendio(x, y, 5);
    const g = Math.sin(id * 4.7) * 0.7;
    return this.inVista(-a * 4 + Math.sin(g) * 0.6, -b * 4 + Math.cos(g) * 0.6);
  }
  /** Una bocca rivolta a nord darebbe le spalle a chi guarda: si apre di fianco, a mezza costa. */
  inVista(vx: number, vy: number): [number, number] {
    if (vy >= Math.abs(vx) * 0.35) return [vx, vy];
    const lato = Math.max(Math.abs(vx), Math.abs(vy));
    return [vx < 0 ? -lato : lato, lato * 0.35];
  }

  /** Le terre oltre il margine: catene di monti a nord, colline intorno. Al confine coincidono con il prato. */
  fuori(x: number, y: number): number {
    const cx = clamp(x, 0, W);
    const cy = clamp(y, 0, H);
    const via = Math.hypot(x - cx, y - cy);
    const bordo = this.z(cx, cy);
    if (via < 1) return bordo - (x > 40 && x < W - 40 && y > 40 && y < H - 40 ? 160 : 1.5);
    // Quanto si è a nord, e quanto dietro: le catene lontane sono più alte.
    const nord = liscio(200, -900, y - Math.abs(x - W / 2) * 0.1);
    const catena = nord * (240 + 560 * liscio(0, 2600, -y)) * (0.5 + 0.72 * this.creste(x * 0.36 + 900, y * 0.36));
    const colli = 20 + 150 * this.dolce(x * 0.0016 + 40, y * 0.0016) * (0.35 + 0.65 * liscio(500, 3000, via));
    const lontano = Math.max(catena * 1.35, colli) + (1 - nord) * 26 * this.dolce(x * 0.007, y * 0.007);
    const k = liscio(0, 620, via);
    return bordo * (1 - k) + lontano * k - 1.5 * (1 - k);
  }
}
