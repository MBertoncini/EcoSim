import type { Kind } from '../sim/species.ts';
import { haForma, plasma } from './forme3d.ts';
import { LABBRO, MANDIBOLA, dentro, faccia, labbro, mento, orlo, ossaMuso, volumi } from './muso.ts';
import { SPECIE, lunghezza, type Peli, type Specie, type V3 } from './specie3d.ts';

/** Dallo scheletro alla pelle: una superficie chiusa, con pesi, colori e verso del pelo. Lavora in un thread a parte. */

/** 0 bacino, 1 torace, 2 garrese, 3-4 collo, 5 testa, 6-9 coda, 10-25 zampe (davanti sin. e des., dietro sin. e des.), 26-27 orecchie; 28-31 mandibola, lingua e labbro di chi ha la bocca; 32-33 le punte di chi ha le orecchie lunghe. */
export const OSSA = 34;
/** Numeri per vertice: posizione, normale, colore, pelo e materia, verso del pelo, ossa, pesi. */
export const PASSO_V = 22;
export type Segmento = [V3, V3];

export interface Pelle {
  vertici: Float32Array;
  indici: Uint32Array;
  /** Quanti indici ha la pelle con il pelo: corna, zampe sottili e ali stanno in fondo. */
  nudo: number;
}
export interface Modello {
  kind: Kind;
  /** Fitta per chi si guarda da vicino, rada per chi è lontano. */
  fine: boolean;
  pelle: Pelle;
  /** Non la pelle ma ciò che c'è sotto: ossa fino a `nudo`, poi la carne. */
  resti?: boolean;
}

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1));
export const mix = (a: V3, b: V3, k: number): V3 => mad(a, sub(b, a), k);
const sat = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** I segmenti delle ossa a riposo. */
export function scheletro(s: Specie): Segmento[] {
  const m = (p: [number, number]): V3 => [p[0], 0, p[1]];
  const S = s.spina.map(m);
  const N = s.collo.map(m);
  const C = s.coda.map(m);
  const b: Segmento[] = [[S[0], S[1]], [S[1], S[2]], [S[2], S[3]], [S[3], N[0]], [N[0], N[1]], [N[1], m(s.naso)]];
  for (let i = 0; i < 4; i++) b.push([C[i], C[i + 1]]);
  for (let l = 0; l < 4; l++) {
    const y = l % 2 ? -1 : 1;
    const J = (l < 2 ? s.ant : s.post).map((j): V3 => [j[0], j[1] * y, j[2]]);
    for (let i = 0; i < 3; i++) b.push([J[i], J[i + 1]]);
    b.push([J[3], [J[3][0] + s.piede, J[3][1], J[3][2] * 0.9]]);
  }
  for (const y of [1, -1]) {
    const e = s.orecchio;
    const a: V3 = [e.at[0], e.at[1] * y, e.at[2]];
    b.push([a, mad(a, norm([-0.18, y * e.fuori, 1]), e.h)]);
  }
  if (s.muso) b.push(...(s.muso.testa?.().ossa ?? ossaMuso)(s.muso));
  if (s.orecchio.molli) for (const k of [26, 27]) b.push([mix(b[k][0], b[k][1], 0.45), b[k][1]]);
  return b;
}

export interface Prim {
  b: number;
  a: V3;
  c: V3;
  ra: number;
  rc: number;
  k: number;
  sy: number;
  d: V3;
  q: number;
}

type Vert = (p: V3, nn: V3, c: ArrayLike<number>, f: number, mat: number, fl: V3, ix: number[], w: number[]) => void;
/** Aggiunge un vertice all'elenco, nel formato che legge la scheda grafica. */
export const scrivi = (out: number[]): Vert => (p, nn, c, f, mat, fl, ix, w) => {
  out.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], c[0], c[1], c[2], f, mat, fl[0], fl[1], fl[2], ix[0], ix[1], ix[2], ix[3], w[0], w[1], w[2], w[3]);
};
/** Fonde i volumi in una pelle sola. Restituisce la distanza dalla superficie, per appoggiarci sopra gli occhi. */
export function rivesti(pr: Prim[], h: number, tri: number[], vert: Vert, dir: V3[], colore: (p: V3, n: V3, b: number) => Peli, morbido: (b: number) => number, tiene: (b: number, p: V3) => number = () => 1, fetta: [number, number] = [-9, 9]): (x: number, y: number, z: number) => number {
  const dist = (p: Prim, x: number, y: number, z: number): number => {
    const X = x - p.a[0];
    const Y = (y - p.a[1]) * p.sy;
    const Z = z - p.a[2];
    const t = sat((X * p.d[0] + Y * p.d[1] + Z * p.d[2]) * p.q);
    return Math.hypot(X - p.d[0] * t, Y - p.d[1] * t, Z - p.d[2] * t) - (p.ra + (p.rc - p.ra) * t);
  };
  const smin = (a: number, b: number, k: number): number => {
    const w = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - w * w * k * 0.25;
  };
  let vicini = pr;
  const sdf = (x: number, y: number, z: number): number => {
    let d = 9;
    for (const p of vicini) d = smin(d, dist(p, x, y, z), p.k);
    return d;
  };
  const lo: V3 = [9, 9, 9];
  const hi: V3 = [-9, -9, -9];
  for (const p of pr) for (const [e, r] of [[p.a, p.ra], [p.c, p.rc]] as const) for (let i = 0; i < 3; i++) {
    // Dove due volumi si fondono la pelle si gonfia: senza questo margine esce dalla griglia e resta un buco.
    lo[i] = Math.min(lo[i], e[i] - r - p.k * 0.3 - 3 * h);
    hi[i] = Math.max(hi[i], e[i] + r + p.k * 0.3 + 3 * h);
  }
  // Una fetta sola del corpo, da qui a lì: il resto lo fa un'altra maglia, più fitta o più rada.
  lo[0] = Math.max(lo[0], fetta[0]);
  hi[0] = Math.min(hi[0], fetta[1]);
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1);
  const G = new Float32Array(n[0] * n[1] * n[2]).fill(9);
  const at = (i: number, j: number, k: number): number => i + n[0] * (j + n[1] * k);
  for (const p of pr) {
    const r = Math.max(p.ra, p.rc) + p.k + 2.5 * h;
    const a = [0, 1, 2].map((i) => Math.max(0, Math.floor((Math.min(p.a[i], p.c[i]) - r - lo[i]) / h)));
    const b = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.ceil((Math.max(p.a[i], p.c[i]) + r - lo[i]) / h)));
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) {
      const q = at(i, j, k);
      G[q] = smin(G[q], dist(p, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h), p.k);
    }
  }
  // Un vertice per ogni maglia attraversata dalla superficie.
  const id = new Int32Array(G.length).fill(-1);
  const pos: V3[] = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const g = new Float32Array(8);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0;
    for (let q = 0; q < 8; q++) if ((g[q] = G[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]) < 0) c++;
    if (!c || c === 8) continue;
    let [x, y, z, m] = [0, 0, 0, 0];
    for (const [a, b] of E) {
      if (g[a] < 0 === g[b] < 0) continue;
      const t = g[a] / (g[a] - g[b]);
      x += lerp(a & 1, b & 1, t);
      y += lerp((a >> 1) & 1, (b >> 1) & 1, t);
      z += lerp(a >> 2, b >> 2, t);
      m++;
    }
    id[at(i, j, k)] = pos.length;
    pos.push([lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h]);
  }
  const quad = (a: number, b: number, c: number, d: number, f: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (f) tri.push(a, b, c, a, c, d);
    else tri.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const s0 = G[at(i, j, k)] < 0;
    if (s0 !== G[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s0);
    if (s0 !== G[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s0);
    if (s0 !== G[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s0);
  }
  const e = h * 0.4;
  const grad = (p: V3): V3 => norm([sdf(p[0] + e, p[1], p[2]) - sdf(p[0] - e, p[1], p[2]), sdf(p[0], p[1] + e, p[2]) - sdf(p[0], p[1] - e, p[2]), sdf(p[0], p[1], p[2] + e) - sdf(p[0], p[1], p[2] - e)]);
  const NO: V3 = [0, 0, 0];
  for (const p0 of pos) {
    let p = p0;
    vicini = pr.filter((q) => dist(q, p[0], p[1], p[2]) < q.k * 1.2 + 5 * h);
    let N = grad(p);
    p = mad(p, N, -sdf(...p) * 0.9);
    N = grad(p);
    p = mad(p, N, -sdf(...p) * 0.9);
    const w = new Float64Array(OSSA);
    for (const q of vicini) w[q.b] = Math.max(w[q.b], Math.exp(-Math.max(0, dist(q, ...p)) / morbido(q.b)) * tiene(q.b, p));
    const ord = Array.from(w.keys()).sort((a, b) => w[b] - w[a]).slice(0, 4);
    const sum = ord.reduce((t, i) => t + w[i], 0);
    const c = [0, 0, 0, 0];
    let f: V3 = NO;
    for (const i of ord) {
      const k = w[i] / sum;
      if (k < 0.01) continue;
      const q = colore(p, N, i);
      for (let j = 0; j < 4; j++) c[j] += q[j] * k;
      f = mad(f, dir[i], k);
    }
    vert(p, N, c, c[3], 0, norm(mad(f, N, -dot(f, N))), ord, ord.map((i) => w[i] / sum));
  }
  vicini = pr;
  return sdf;
}

function costruisci(s: Specie, h: number, fine: boolean): Pelle {
  const B = scheletro(s);
  const pr: Prim[] = [];
  // Da lontano le zampe sottili si ingrossano quel poco che serve a non sparire tra una maglia e l'altra.
  const min = h * 0.72;
  const prim = (b: number, a: V3, ra: number, c: V3, rc: number, k: number, sy = 1): void => {
    const d = sub(c, a);
    pr.push({ b, a, c, ra: Math.max(ra, min), rc: Math.max(rc, min), k, sy, d, q: 1 / (dot(d, d) || 1e-9) });
  };
  for (const c of s.corpo) prim(c[0], [c[1], 0, c[2]], c[3], [c[4], 0, c[5]], c[6], Math.min(c[3], c[6]) * 0.55, s.sy);
  // Da vicino la mandibola è un pezzo a sé, che si apre; da lontano la bocca resta chiusa.
  const muso = s.muso;
  const intera = muso && (fine || !muso.testa?.().semplice);
  if (intera) pr.push(...volumi(muso, fine ? muso.cranio : [...muso.cranio, ...muso.mandibola], 5, min));
  else for (const c of s.testa) prim(5, [c[0], 0, c[1]], c[2], [c[3], 0, c[4]], c[5], c[5] * 0.9);
  if (!intera) for (const y of [1, -1]) {
    const g = s.guance;
    prim(5, [g[0], g[1] * y, g[2]], g[3], [g[0] + g[3] * 0.2, g[1] * y, g[2]], g[3], g[3] * 0.8);
  }
  for (let i = 0; i < 4; i++) prim(6 + i, B[6 + i][0], s.codaR[i], B[6 + i][1], s.codaR[i + 1], s.codaR[i] * 0.6);
  for (let l = 0; l < 4; l++) {
    const q = l < 2 ? s.ant : s.post;
    for (let i = 0; i < 4; i++) {
      const b = B[10 + l * 4 + i];
      const r = q[i][3];
      const r2 = i < 3 ? q[i + 1][3] : r * (s.zoccoli ? 0.8 : 1.12);
      prim(10 + l * 4 + i, b[0], r, b[1], r2, i ? Math.min(r, r2) * 0.55 : r * 0.65);
    }
  }
  const out: number[] = [];
  const tri: number[] = [];
  const vert = scrivi(out);
  const dir = B.map((b, i) => norm(i < 6 || (i > 27 && i < 32) ? sub(b[0], b[1]) : sub(b[1], b[0])));
  const sc = lunghezza(s) * 0.022;
  const NO: V3 = [0, 0, 0];
  // Il cranio è un pezzo solo: se la pelle attorno agli occhi seguisse anche il collo, gli occhi resterebbero per aria.
  const cranio = s.testa[0][0];
  const morbido = (b: number): number => sc * (b < 6 ? 1.5 : 0.8);
  const tiene = (b: number, p: V3): number => (b < 5 ? 1 - ss(cranio, cranio + (s.occhio[0] - cranio) * 0.6, p[0]) : 1);
  const base = (): number => out.length / PASSO_V;
  const testaFine = fine && muso;
  const sdf = rivesti(pr, h, tri, vert, dir, s.colore, morbido, tiene, testaFine ? [-9, muso.taglio + h * 1.5] : undefined);
  if (testaFine) {
    const T = muso.testa?.();
    const pezzo = (prs: Prim[], v2: typeof vert, col: Specie['colore'], fetta?: [number, number]): ((x: number, y: number, z: number) => number) => {
      const o = base();
      const t2: number[] = [];
      const d = rivesti(prs, h * (T?.fitto ?? 0.38), t2, v2, dir, col, morbido, tiene, fetta);
      for (const i of t2) tri.push(o + i);
      return d;
    };
    const vicina = pezzo(pr, (p, n, c, f, mat, fl, ix, w) => {
      // Il bordo della bocca segue il labbro.
      const k = (T?.labbro ?? labbro)(muso, p);
      if (k < 0.01) return vert(p, n, c, f, mat, fl, ix, w);
      vert(p, n, c, f, mat, fl, [5, LABBRO, 0, 0], [1 - k, k, 0, 0]);
    }, (p, n, b) => (b === 5 ? (T?.orlo ?? orlo)(muso, p, n, s.colore(p, n, b)) : s.colore(p, n, b)), [muso.taglio, 9]);
    pezzo(volumi(muso, muso.mandibola, MANDIBOLA, 0), (p, n, c, f, mat, fl) => {
      const k = ss(...(T?.cerniera ?? ([0.075, 0.12] as const)), dentro(muso, p)[0]);
      vert(p, n, c, f, mat, fl, [5, MANDIBOLA, 0, 0], [1 - k, k, 0, 0]);
    }, (T?.mento ?? mento)(muso));
    (T?.faccia ?? faccia)(muso, vert, tri, base, vicina);
  }
  const ball = (c: V3, r: number, col: V3, mat: number, sq: V3 = [1, 1, 1], bone = 5): void => {
    const o = base();
    const [U, W] = fine ? [12, 8] : [6, 4];
    for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
      const a = (i / U) * Math.PI * 2;
      const b = (j / W) * Math.PI;
      const N: V3 = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)];
      vert([c[0] + N[0] * r * sq[0], c[1] + N[1] * r * sq[1], c[2] + N[2] * r * sq[2]], N, col, mat === 1 ? r : 0, mat, NO, [bone, 0, 0, 0], [1, 0, 0, 0]);
    }
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) {
      const a = o + j * (U + 1) + i;
      const b = a + U + 1;
      tri.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  const [ox, oz, or] = s.occhio;
  let y = lunghezza(s) * 0.25;
  while (y > 0 && sdf(ox, y, oz) > 0) y -= or * 0.08;
  if (!testaFine) for (const q of [1, -1]) ball([ox, (y - or * 0.25) * q, oz], or, [0.075, 0.045, 0.035], 1);
  // Il tartufo sta sulla punta vera del muso: dove il muso è grosso, sulla misura del disegno ci resterebbe sepolto.
  const [, , , mx, mz, mr] = s.testa[s.testa.length - 1];
  const punta = mx + mr * 0.88;
  const sepolto = punta > s.naso[0] - s.nasoR * 0.2;
  if (!testaFine) ball(sepolto ? [punta, 0, mz + mr * 0.32] : [s.naso[0] - s.nasoR * 0.2, 0, s.naso[1] + s.nasoR * 0.35], s.nasoR, s === SPECIE.cinghiale ? [0.34, 0.24, 0.22] : [0.09, 0.07, 0.07], 2, [0.9, 1.15, 0.85]);
  // Orecchie: foglie a coppa.
  [1, -1].forEach((q, k) => {
    const o2 = s.orecchio;
    const [a, b] = B[26 + k];
    const u = norm(sub(b, a));
    const front: V3 = norm([1, q * 0.47, 0.1]);
    const f0 = norm(mad(front, u, -dot(front, u)));
    const r = cross(u, f0);
    const [T, U] = fine ? (o2.orlo ? [16, 22] : [10, 14]) : [4, 6];
    const o = base();
    const pts: { p: V3; in: number; t: number }[] = [];
    for (let j = 0; j <= T; j++) for (let i = 0; i <= U; i++) {
      const t = j / T;
      const an = (i / U) * Math.PI * 2;
      const w = o2.w * (o2.punta > 0.97 ? Math.pow(1 - t, 0.75) * (0.86 + 0.5 * t) : o2.punta > 0.9 ? Math.pow(1 - t, 0.52) * (0.9 + 0.34 * t) : Math.sqrt(Math.max(0, 1 - Math.pow(t, o2.punta > 0.5 ? 2.2 : 2.6))) * (o2.punta > 0.5 ? 0.6 + 0.9 * t * (1 - t * 0.4) : 1));
      const c = Math.cos(an) * w;
      const sn = Math.sin(an);
      // Quelle lunghe alla base sono arrotolate a cartoccio.
      const d = ((c * c) / o2.w) * (o2.molli ? 1.5 - 0.9 * ss(0, 0.55, t) : 0.75) + (sn > 0 ? -0.05 : 0.3) * sn * w;
      pts.push({ p: add(mad(mad(a, u, (t * 1.08 - 0.08) * o2.h), r, c), mul(f0, d)), in: ss(0.1, 0.6, sn) * ss(0, 0.15, t), t });
    }
    const gp = (j: number, i: number): V3 => pts[Math.min(T, Math.max(0, j)) * (U + 1) + ((i + U) % U)].p;
    for (let j = 0; j <= T; j++) for (let i = 0; i <= U; i++) {
      const v = pts[j * (U + 1) + i];
      const jj = Math.min(j, T - 1);
      // La coppa guarda in fuori: è lì che prende luce.
      const N = mul(norm(cross(sub(gp(jj, i + 1), gp(jj, i - 1)), sub(gp(jj + 1, i), gp(jj - 1, i)))), muso ? -1 : 1);
      const taglio = o2.orlo ? Math.max(ss(0.34, 0.12, Math.abs(Math.sin((i / U) * Math.PI * 2))) * ss(0.12, 0.3, v.t), ss(0.86, 0.95, v.t)) : 0;
      const col = mix(mix(o2.dietro, o2.dentro, v.in), o2.orlo ?? o2.dietro, taglio);
      const cede = o2.molli ? ss(0.25, 0.7, v.t) : 0;
      vert(v.p, N, o2.cima ? mix(col, o2.cima, ss(0.72, 0.86, v.t) * (o2.molli ? 1 - 0.7 * v.in * ss(0.99, 0.9, v.t) : 1)) : col, o2.h * (o2.pelo ?? 0.05) + (s === SPECIE.scoiattolo ? o2.h * 0.35 * v.t : 0), 0, u, [26 + k, cede ? 32 + k : 5, 0, 0], [1 - cede, cede, 0, 0]);
    }
    for (let j = 0; j < T; j++) for (let i = 0; i < U; i++) {
      const a0 = o + j * (U + 1) + i;
      const b0 = a0 + U + 1;
      tri.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
    }
  });
  const nudo = tri.length;
  s.unghie?.(vert, tri, base, B, fine);
  if (s.corna) {
    const tube = (pts: V3[], r0: number, r1: number, c0: V3, c1: V3): void => {
      const U = fine ? 8 : 4;
      const o = base();
      pts.forEach((p, j) => {
        const d = norm(sub(pts[Math.min(j + 1, pts.length - 1)], pts[Math.max(j - 1, 0)]));
        const x = norm(cross(d, [0.3, 1, 0.2]));
        const y2 = cross(d, x);
        const t = j / (pts.length - 1);
        for (let i = 0; i <= U; i++) {
          const a = (i / U) * Math.PI * 2;
          const N = add(mul(x, Math.cos(a)), mul(y2, Math.sin(a)));
          vert(mad(p, N, lerp(r0, r1, t)), N, mix(c0, c1, t), 0, 3, NO, [5, 0, 0, 0], [1, 0, 0, 0]);
        }
      });
      for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < U; i++) {
        const a = o + j * (U + 1) + i;
        const b = a + U + 1;
        tri.push(a, a + 1, b, a + 1, b + 1, b);
      }
    };
    const root = s.orecchio.at;
    const dark: V3 = [0.3, 0.2, 0.13];
    const pale: V3 = [0.78, 0.66, 0.48];
    for (const q of [1, -1]) {
      const L = (x: number, yy: number, z: number): V3 => [root[0] + 0.02 + x, (0.026 + yy) * q, root[2] + z];
      const m: V3[] = [];
      if (s.corna === 'palchi') {
        // Stanghe quasi dritte, a lira, davanti alle orecchie: una punta in avanti a metà, una indietro più su.
        const P = (x: number, yy: number, z: number): V3 => L(x + 0.03, yy - 0.003, z + 0.012);
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          m.push(P(-0.02 * Math.sin(t * 2.4), 0.036 * Math.sin(t * 2.3), t * 0.215 - 0.022));
        }
        tube(m, 0.0135, 0.0036, dark, pale);
        tube([m[5], mix(m[5], P(0.032, 0.036, 0.142), 0.5), P(0.041, 0.037, 0.158)], 0.0088, 0.0025, dark, pale);
        tube([m[7], mix(m[7], P(-0.052, 0.036, 0.17), 0.55), P(-0.058, 0.037, 0.187)], 0.0076, 0.0025, dark, pale);
        // La rosa alla base, e le perle che salgono lungo la stanga.
        if (fine) {
          tube([mix(m[0], m[1], 0.75), m[1], mix(m[1], m[2], 0.35)], 0.0175, 0.0155, dark, dark);
          for (let i = 0; i < 26; i++) {
            const t = 0.16 + 0.34 * (i / 26);
            const j = Math.floor(t * 10);
            const a = i * 2.4;
            const r = lerp(0.0135, 0.0036, t);
            const c = add(mix(m[j], m[j + 1], t * 10 - j), [Math.cos(a) * r, Math.sin(a) * r, 0]);
            tube([mad(c, [0, 0, 1], -0.0032), c, mad(c, [0, 0, 1], 0.0032)], 0.0026, 0.0016, dark, [0.5, 0.38, 0.26]);
          }
        }
      } else if (s.corna === 'uncini') {
        // Dritte, poi piegate di colpo all'indietro.
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          const a = Math.max(0, t - 0.62) * 7.2;
          m.push(t < 0.62 ? L(0.03 + 0.02 * t, 0.012 * t, 0.26 * t - 0.03) : L(0.0425 - 0.036 * (1 - Math.cos(a)), 0.0075 + 0.01 * (t - 0.62), 0.131 + 0.036 * Math.sin(a)));
        }
        tube(m, 0.011, 0.004, [0.12, 0.1, 0.09], [0.2, 0.17, 0.15]);
      } else {
        const x = s.naso[0] - 0.13;
        for (let i = 0; i <= 5; i++) m.push([x + 0.035 * Math.sin((i / 5) * 2.6), (0.05 + 0.05 * Math.sin((i / 5) * 1.9)) * q, s.naso[1] - 0.012 + 0.115 * (i / 5)]);
        tube(m, 0.0145, 0.003, [0.88, 0.83, 0.7], [0.96, 0.93, 0.85]);
      }
    }
  }
  return { vertici: new Float32Array(out), indici: new Uint32Array(tri), nudo };
}

export function modella(kind: Kind, fine: boolean): Modello {
  if (haForma(kind)) return { kind, fine, pelle: plasma(kind, fine) };
  const s = SPECIE[kind as keyof typeof SPECIE]!;
  return { kind, fine, pelle: costruisci(s, lunghezza(s) / (fine ? 66 : 30), fine) };
}
