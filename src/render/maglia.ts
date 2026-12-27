import { LATO, PIENO, type Box } from './membra.ts';
import { CELL_PX, COLS, cellBox } from './sprites.ts';

/** Numeri per vertice: x y | dx h | u v foglio emissione | rgba. */
export const VERT_N = 12;
type RGB = [number, number, number];
export type Pt = [number, number];

/** Trasformazione affine: x' = a·x + c·y + e, y' = b·x + d·y + f. La y dei disegni cresce verso il basso. */
export type Mat = [number, number, number, number, number, number];
export const IDENT: Mat = [1, 0, 0, 1, 0, 0];
export const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
export const put = (m: Mat, x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const shift = (x: number, y: number): Mat => [1, 0, 0, 1, x, y];
/** Rotazione attorno a un perno: positiva alza ciò che sta davanti (a destra). */
export function turn(x: number, y: number, a: number): Mat {
  const s = Math.sin(a);
  const c = Math.cos(a);
  return [c, -s, s, c, x - c * x - s * y, y + s * x - c * y];
}
/** Allunga lungo un asse che parte dal perno. */
export function stretch(x: number, y: number, tx: number, ty: number, k: number): Mat {
  const l = Math.hypot(tx - x, ty - y) || 1;
  const ux = (tx - x) / l;
  const uy = (ty - y) / l;
  const q = k - 1;
  const m: Mat = [1 + q * ux * ux, q * ux * uy, q * ux * uy, 1 + q * uy * uy, 0, 0];
  m[4] = x - m[0] * x - m[2] * y;
  m[5] = y - m[1] * x - m[3] * y;
  return m;
}

/** Un osso: da dove parte a dove arriva, nei pixel del disegno. */
export type Bone = [number, number, number, number];

/** Un disegno steso su una griglia, con il peso di ogni osso su ogni nodo. */
export class Skin {
  readonly n: number;
  private full: Grid;
  private light: Grid;
  constructor(readonly box: Box, bones: Bone[], area: [number, number, number, number], cells: [number, number]) {
    this.n = box.w;
    this.full = new Grid(box, bones, area, cells[0], cells[1]);
    this.light = new Grid(box, bones, area, Math.ceil(cells[0] / 2), Math.ceil(cells[1] / 2));
  }
  grid(fine: boolean): Grid {
    return fine ? this.full : this.light;
  }
}

class Grid {
  readonly rest: Float32Array;
  readonly uv: Float32Array;
  readonly weight: Float32Array;
  readonly count: number;
  constructor(box: Box, readonly bones: Bone[], [x0, y0, x1, y1]: [number, number, number, number], readonly nx: number, readonly ny: number) {
    this.count = (nx + 1) * (ny + 1);
    this.rest = new Float32Array(this.count * 2);
    this.uv = new Float32Array(this.count * 2);
    this.weight = new Float32Array(this.count * bones.length);
    const side = box.sheet ? LATO : CELL_PX * COLS;
    for (let j = 0, i = 0; j <= ny; j++) {
      for (let q = 0; q <= nx; q++, i++) {
        const x = x0 + ((x1 - x0) * q) / nx;
        const y = y0 + ((y1 - y0) * j) / ny;
        this.rest[i * 2] = x;
        this.rest[i * 2 + 1] = y;
        this.uv[i * 2] = (box.x + x) / side;
        this.uv[i * 2 + 1] = (box.y + y) / side;
        let sum = 0;
        bones.forEach((b, k) => {
          const dx = b[2] - b[0];
          const dy = b[3] - b[1];
          const t = Math.min(1, Math.max(0, ((x - b[0]) * dx + (y - b[1]) * dy) / (dx * dx + dy * dy || 1)));
          const d = Math.hypot(x - b[0] - dx * t, y - b[1] - dy * t) / box.w;
          const w = 1 / (d + 0.025) ** 4;
          this.weight[i * bones.length + k] = w;
          sum += w;
        });
        for (let k = 0; k < bones.length; k++) this.weight[i * bones.length + k] /= sum;
      }
    }
  }
}

/** Il riquadro di una figura dei primi due fogli. */
export function boxOf(cell: number): Box {
  const [x, y, w] = cellBox(cell);
  return { sheet: cell >= 2000 ? 1 : 0, x, y, w, h: w };
}

/** Dove e come si posa ciò che si disegna: punto a terra, quota, scala e verso. */
export interface Placing {
  x: number;
  y: number;
  z: number;
  /** Unità di mondo per pixel di disegno, in larghezza (col segno del verso) e in altezza. */
  ux: number;
  uy: number;
  /** Il pixel che sta sul punto a terra. */
  cx: number;
  gy: number;
  tint: RGB;
  alpha: number;
  fine: boolean;
}

/** Un tratto di maglia da disegnare dopo le prime `at` figure di una lista. */
export interface Span {
  at: number;
  from: number;
  to: number;
  /** Invece di una maglia, un corpo con la pelliccia: il suo posto nell'elenco. */
  fur?: number;
}

/** Tutti i triangoli del fotogramma. */
export class Mesh {
  data = new Float32Array(4096 * VERT_N);
  index = new Uint32Array(16384);
  verts = 0;
  count = 0;

  clear(): void {
    this.verts = this.count = 0;
  }
  private room(v: number, i: number): void {
    if ((this.verts + v) * VERT_N > this.data.length) {
      const d = new Float32Array(Math.max(this.data.length * 2, (this.verts + v) * VERT_N));
      d.set(this.data);
      this.data = d;
    }
    if (this.count + i > this.index.length) {
      const d = new Uint32Array(Math.max(this.index.length * 2, this.count + i));
      d.set(this.index);
      this.index = d;
    }
  }
  private vertex(p: Placing, dx: number, h: number, u: number, v: number, sheet: number, c: RGB, a: number): void {
    const d = this.data;
    let i = this.verts++ * VERT_N;
    d[i++] = p.x; d[i++] = p.y; d[i++] = dx; d[i++] = h;
    d[i++] = u; d[i++] = v; d[i++] = sheet; d[i++] = 0.02;
    d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i] = a;
  }
  private weave(base: number, nx: number, ny: number): void {
    const o = this.index;
    for (let j = 0; j < ny; j++) {
      for (let q = 0; q < nx; q++) {
        const a = base + j * (nx + 1) + q;
        const b = a + nx + 1;
        o[this.count++] = a; o[this.count++] = b; o[this.count++] = a + 1;
        o[this.count++] = a + 1; o[this.count++] = b; o[this.count++] = b + 1;
      }
    }
  }

  /** Un corpo piegato dalle sue ossa. */
  skin(s: Skin, pose: Mat[], p: Placing, tint = p.tint): void {
    const g = s.grid(p.fine);
    const nb = g.bones.length;
    this.room(g.count, g.nx * g.ny * 6);
    const base = this.verts;
    for (let i = 0; i < g.count; i++) {
      const x = g.rest[i * 2];
      const y = g.rest[i * 2 + 1];
      let ox = 0;
      let oy = 0;
      for (let k = 0; k < nb; k++) {
        const w = g.weight[i * nb + k];
        if (w < 0.004) continue;
        const m = pose[k];
        ox += w * (m[0] * x + m[2] * y + m[4]);
        oy += w * (m[1] * x + m[3] * y + m[5]);
      }
      this.vertex(p, (ox - p.cx) * p.ux, p.z + (p.gy - oy) * p.uy, g.uv[i * 2], g.uv[i * 2 + 1], s.box.sheet, tint, p.alpha);
    }
    this.weave(base, g.nx, g.ny);
  }

  /** Una figura deformata punto per punto: `warp` riceve la posizione in 0..1 e la restituisce spostata, in unità di mondo. */
  warp(box: Box, nx: number, ny: number, p: Placing, warp: (u: number, v: number, out: Pt) => void, tint = p.tint, alpha = p.alpha): void {
    this.room((nx + 1) * (ny + 1), nx * ny * 6);
    const base = this.verts;
    const side = box.sheet ? LATO : CELL_PX * COLS;
    const out: Pt = [0, 0];
    for (let j = 0; j <= ny; j++) {
      for (let q = 0; q <= nx; q++) {
        const u = 0.012 + (0.976 * q) / nx;
        const v = 0.012 + (0.976 * j) / ny;
        warp(u, v, out);
        this.vertex(p, out[0], p.z + out[1], (box.x + u * box.w) / side, (box.y + v * box.h) / side, box.sheet, tint, alpha);
      }
    }
    this.weave(base, nx, ny);
  }

  /**
   * Un osso rivestito: una capsula che va da `a` a `b`, più grossa da una parte, con le estremità tonde.
   * Più ossa in fila si fondono da sole alle articolazioni, comunque siano piegate.
   */
  bone(box: Box, a: Pt, b: Pt, ra: number, rb: number, front: number, back: number, p: Placing, ta: RGB, tb: RGB, fade = 1, alpha = 1): void {
    const caps = p.fine ? 4 : 2;
    const mid = p.fine ? (front || back ? 6 : 3) : front || back ? 3 : 1;
    const rows = caps * 2 + mid;
    this.room((rows + 1) * 2, rows * 6);
    const base = this.verts;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001;
    const dx = (b[0] - a[0]) / len;
    const dy = (b[1] - a[1]) / len;
    const all = len + ra + rb;
    const tall = Math.min(0.94, (all / (ra + rb)) * 0.13);
    const c: RGB = [0, 0, 0];
    for (let r = 0; r <= rows; r++) {
      let s: number;
      let w: number;
      let bulge = 0;
      if (r <= caps) {
        const q = (Math.PI / 2) * (1 - r / caps);
        s = -ra * Math.sin(q);
        w = ra * Math.cos(q);
      } else if (r >= rows - caps) {
        const q = (Math.PI / 2) * (1 - (rows - r) / caps);
        s = len + rb * Math.sin(q);
        w = rb * Math.cos(q);
      } else {
        const t = (r - caps) / mid;
        s = len * t;
        w = ra + (rb - ra) * t;
        bulge = Math.sin(Math.PI * t);
      }
      const t = Math.min(1, Math.max(0, s / len));
      for (let k = 0; k < 3; k++) c[k] = ta[k] + (tb[k] - ta[k]) * t;
      // In alto la zampa nasce dal corpo: compare a poco a poco.
      const rise = Math.min(1, Math.max(0, ((s + ra) / all - 0.3) / 0.42));
      const show = fade + (1 - fade) * rise * rise * (3 - 2 * rise);
      const x = a[0] + dx * s;
      const y = a[1] + dy * s;
      const wb = (w + bulge * back) / PIENO;
      const wf = (w + bulge * front) / PIENO;
      const v = (box.y + (0.03 + tall * ((s + ra) / all)) * box.h) / LATO;
      // Il lato sinistro della striscia è il dietro della zampa.
      this.vertex(p, (x - dy * wb - p.cx) * p.ux, p.z + (p.gy - y - dx * wb) * p.uy, (box.x + 1) / LATO, v, 2, c, p.alpha * alpha * show);
      this.vertex(p, (x + dy * wf - p.cx) * p.ux, p.z + (p.gy - y + dx * wf) * p.uy, (box.x + box.w - 1) / LATO, v, 2, c, p.alpha * alpha * show);
    }
    this.weave(base, 1, rows);
  }

  /** Un nastro lungo punti già in unità di mondo (dx, quota): il corpo dei serpenti. */
  ribbon(box: Box, pts: Pt[], half: number, p: Placing, flat: number): void {
    const n = pts.length - 1;
    this.room((n + 1) * 2, n * 6);
    const base = this.verts;
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n, i + 1)];
      const dx = b[0] - a[0];
      const dy = (b[1] - a[1]) / flat;
      const l = Math.hypot(dx, dy) || 1;
      const ox = (-dy / l) * half;
      const oy = (dx / l) * half * (0.35 + 0.65 * flat);
      const uv = (box.y + (0.006 + (i / n) * 0.988) * box.h) / LATO;
      this.vertex(p, pts[i][0] - ox, p.z + pts[i][1] - oy, (box.x + 2) / LATO, uv, 2, p.tint, p.alpha);
      this.vertex(p, pts[i][0] + ox, p.z + pts[i][1] + oy, (box.x + box.w - 2) / LATO, uv, 2, p.tint, p.alpha);
    }
    this.weave(base, 1, n);
  }

  /** Una figura rigida agganciata a un osso: corna, palpebre, prede in bocca. */
  stick(box: Box, m: Mat, x: number, y: number, w: number, h: number, ax: number, ay: number, rot: number, p: Placing, tint = p.tint): void {
    const t = mul(m, turn(x, y, rot));
    this.warp(box, 1, 1, p, (u, v, out) => {
      const q = put(t, x + (u - ax) * w, y + (v - ay) * h);
      out[0] = (q[0] - p.cx) * p.ux;
      out[1] = (p.gy - q[1]) * p.uy;
    }, tint);
  }
}
