import type { Acqua, Pond } from './acqua.ts';
import { makeNoise } from './rng.ts';

/** Il rilievo di un prato: nasce dal codice e non cambia più, quindi non si salva. */
export interface Terra {
  /** Quota, 0..1: 1 è una vetta di 2400 metri. */
  height: Float32Array;
  /** Quanti gradi in più, o in meno, rispetto alla pianura. */
  heat: Float32Array;
  /** Aridità, 0..1. */
  arid: Float32Array;
  /** Roccia nuda, 0..1. */
  rock: Float32Array;
  /** Quanto il posto è adatto a un bosco fitto, 0..1. */
  forest: Float32Array;
  /** Luce radente sul rilievo, 0..1: 0.5 è terreno piatto. */
  relief: Float32Array;
}

export type Biome = 'prato' | 'bosco' | 'arido' | 'pascolo' | 'roccia' | 'carso';
export const BIOMES: Record<Biome, string> = { prato: 'Prato', bosco: 'Bosco', arido: 'Terra arida', pascolo: 'Pascolo alpino', roccia: 'Rocce e ghiaioni', carso: 'Altopiano carsico' };

/** Metri di una vetta alta 1, e gradi che si perdono salendoci. */
export const PEAK = 2400;
export const LAPSE = 16;
/** Oltre questa quota gli alberi non crescono. */
export const TREELINE = 0.6;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);

/** La cresta, da ovest a est: chiude il mondo a nord. */
const RIDGE: [number, number][] = [[20, 70], [190, 95], [360, 60], [520, 100], [610, 60]];
const toRidge = (x: number, y: number): number => {
  let best = Infinity;
  for (let i = 1; i < RIDGE.length; i++) {
    const [ax, ay] = RIDGE[i - 1];
    const [bx, by] = RIDGE[i];
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
    best = Math.min(best, Math.sqrt((x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2));
  }
  return best;
};

/** Montagne a nord, foresta ai loro piedi, prato al centro, terra arida nell'angolo opposto. Con `flip` tutto è specchiato. */
export function makeTerra(seed: number, w: number, h: number, cell: number, flip: boolean, pools: Pond[], acqua: Acqua, scale = 1): Terra {
  const gw = w / cell;
  const gh = h / cell;
  const n = gw * gh;
  const t: Terra = { height: new Float32Array(n), heat: new Float32Array(n), arid: new Float32Array(n), rock: new Float32Array(n), forest: new Float32Array(n), relief: new Float32Array(n) };
  const n1 = makeNoise(seed ^ 0x1b873593);
  const n2 = makeNoise(seed ^ 0x6c62272e);
  // Le forme si calcolano sulla carta della prima edizione, 1200 per 800.
  const pool = pools.map((p) => ({ x: p.x / scale, y: p.y / scale, rx: p.rx / scale, ry: p.ry / scale, u: (flip ? w - p.x : p.x) / scale }));
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const k = j * gw + i;
      const x = ((i + 0.5) * cell) / scale;
      const y = ((j + 0.5) * cell) / scale;
      const u = flip ? w / scale - x : x;
      const wide = n1(x * 0.012, y * 0.012);
      const fine = n2(x * 0.03, y * 0.03);
      const crest = 1 - Math.abs(n1(x * 0.022 + 90, y * 0.022) - 0.5) * 3.2;
      const d = toRidge(u, y) + (wide - 0.5) * 120;
      const up = 1 - smooth(-10, 265, d);
      let z = up ** 1.35 * (0.76 + 0.24 * Math.max(0, crest)) + 0.06 * fine * (1 - up);
      // L'altopiano calcareo sta un gradino sopra il prato.
      z += 0.15 * acqua.karst[k] * (1 - up);
      // Un lago ha bisogno di una conca piatta.
      for (const p of pool) {
        const near = 1 - smooth(1, 2.4, blob(x, y, p.x, p.y, p.rx, p.ry));
        if (near > 0) {
          z += ((1 - smooth(-10, 265, toRidge(p.u, p.y))) ** 1.35 * 0.8 + 0.03 - z) * near;
        }
      }
      // Le doline sono conche, i corsi d'acqua si scavano la loro valle.
      z -= 0.055 * acqua.doline[k] + 0.004 * (1 - smooth(-2, 8, acqua.stream[k]));
      t.height[k] = clamp(z, 0, 1);
      const a = 1 - smooth(0.62, 1.12, blob(u, y, 1010, 655, 235, 175) + (fine - 0.5) * 0.7);
      t.arid[k] = a;
      const foot = smooth(0.1, 0.22, z) * (1 - smooth(TREELINE - 0.12, TREELINE, z + (fine - 0.5) * 0.1));
      const west = 1 - smooth(0.6, 1.1, blob(u, y, 170, 440, 265, 215) + (wide - 0.5) * 0.9);
      const east = 1 - smooth(0.6, 1.1, blob(u, y, 1110, 60, 210, 150) + (wide - 0.5) * 0.9);
      const south = 0.7 * (1 - smooth(0.6, 1.1, blob(u, y, 560, 780, 190, 70) + (fine - 0.5) * 0.8));
      t.forest[k] = Math.max(foot, west * (1 - smooth(TREELINE - 0.12, TREELINE, z)), east, south) * (1 - a) * (1 - 0.88 * acqua.karst[k]);
      // Lungo l'acqua cresce una fascia di alberi.
      if (z < 0.3) t.forest[k] = Math.max(t.forest[k], 0.34 * smooth(2.5, 4, acqua.stream[k]) * (1 - smooth(7, 9.8, acqua.stream[k])));
    }
  }
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const k = j * gw + i;
      const z = t.height;
      const dx = (z[k + (i < gw - 1 ? 1 : 0)] - z[k - (i ? 1 : 0)]) * 100 * scale;
      const dy = (z[k + (j < gh - 1 ? gw : 0)] - z[k - (j ? gw : 0)]) * 100 * scale;
      // La luce arriva da nord-ovest, come nelle vecchie carte.
      t.relief[k] = clamp(0.5 + (dx + dy) * 0.1, 0, 1);
      const steep = Math.sqrt(dx * dx + dy * dy);
      const x = ((i + 0.5) * cell) / scale;
      const y = ((j + 0.5) * cell) / scale;
      t.rock[k] = clamp(smooth(0.68, 0.9, z[k] + (n2(x * 0.07 + 11, y * 0.07) - 0.5) * 0.28) + smooth(2.4, 4.2, steep) * smooth(0.3, 0.5, z[k]) * 0.8, 0, 1);
      // Il calcare affiora a chiazze, mai in fondo alle doline.
      const slab = acqua.karst[k] * smooth(0.4, 0.56, n2(x * 0.05 + 31, y * 0.05)) * (1 - smooth(0, 0.3, acqua.doline[k])) * smooth(1, 4, acqua.stream[k]);
      t.rock[k] = Math.max(t.rock[k], 0.44 * slab);
      // Nelle doline l'aria fredda ristagna.
      t.heat[k] = -3 * acqua.doline[k] + t.arid[k] * 4 - LAPSE * Math.max(0, z[k] - 0.06);
    }
  }
  return t;
}
