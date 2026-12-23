import { Rng, makeNoise } from './rng.ts';

/** Come si comporta uno specchio d'acqua: quello temporaneo segue la falda, la pozza soffre di più la siccità. */
export type PondKind = 'lago' | 'stagno' | 'quota' | 'pozza' | 'temporaneo';

export interface Pond {
  x: number;
  y: number;
  rx: number;
  ry: number;
  kind: PondKind;
}

export type SiteKind = 'sorgente' | 'inghiottitoio' | 'risorgiva' | 'grotta';
export interface Site {
  kind: SiteKind;
  x: number;
  y: number;
}

/** I tre corsi d'acqua, ognuno con la sua portata. */
export const TORRENT = 0;
export const SPRING = 1;
export const OUTLET = 2;
export const RIVERS = ['Torrente', 'Risorgiva', 'Emissario'];

/** Corsi d'acqua e carsismo di un prato: come il rilievo nascono dal codice e non si salvano. */
export interface Acqua {
  /** Distanza dalla sponda in unità di mondo: sotto zero si è nell'alveo. Vale 10 dove il corso è lontano. */
  stream: Float32Array;
  /** A quale corso d'acqua appartiene l'alveo più vicino. */
  run: Uint8Array;
  /** Direzione della corrente. */
  fx: Float32Array;
  fy: Float32Array;
  /** Calcare, 0..1. */
  karst: Float32Array;
  /** Profondità della dolina, 0..1. */
  doline: Float32Array;
  sites: Site[];
  /** Un punto ogni pochi passi lungo i corsi: dove si va a bere. */
  fords: { x: number; y: number; run: number }[];
  /** Celle che una piena può raggiungere. */
  banks: Int32Array;
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
type Pt = [number, number];
const spline = (p: Pt[], i: number, t: number): Pt => {
  const at = (k: number): Pt => p[clamp(k, 0, p.length - 1)];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const f = (q: 0 | 1): number => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
  return [f(0), f(1)];
};

/**
 * Il torrente scende dai monti, passa dal laghetto in quota e si getta nel lago grande, da cui esce l'emissario verso sud.
 * Un secondo ramo entra nell'altopiano calcareo e sparisce in un inghiottitoio: la sua acqua riemerge più a valle, alla risorgiva.
 */
export function makeAcqua(seed: number, w: number, h: number, cell: number, flip: boolean, ponds: Pond[], scale = 1): Acqua {
  const gw = w / cell;
  const gh = h / cell;
  const n = gw * gh;
  const r = new Rng(seed ^ 0x3c6ef372);
  const n1 = makeNoise(seed ^ 0x51ed270b);
  const a: Acqua = {
    stream: new Float32Array(n).fill(10), run: new Uint8Array(n), fx: new Float32Array(n), fy: new Float32Array(n),
    karst: new Float32Array(n), doline: new Float32Array(n), sites: [], fords: [], banks: new Int32Array(0),
  };
  const at = (u: number): number => (flip ? w - u : u);
  const [lake, east, , south, tarn] = ponds;
  const polje = ponds.find((p) => p.kind === 'temporaneo')!;
  // Il disegno si fa sulla carta della prima edizione, 1200 per 800, e poi si ingrandisce.
  const plain = (p: Pond): Pt => [at(p.x) / scale, p.y / scale];
  const place = (u: number, v: number): Pt => [at(u * scale), v * scale];
  const [lu, lv] = plain(lake);
  const [eu, ev] = plain(east);
  const [su, sv] = plain(south);
  const [tu, tv] = plain(tarn);

  const sink: Pt = [r.range(778, 800), r.range(138, 152)];
  const rise: Pt = [eu - r.range(28, 44), ev - east.ry / scale - r.range(24, 30)];
  const rivers: { pts: Pt[]; run: number; from: number; to: number }[] = [
    { pts: [[tu - 110, 96], [tu - 74, 140], [tu - 36, tv - 26], [tu, tv]], run: TORRENT, from: 1.9, to: 2.4 },
    { pts: [[tu, tv], [tu + 44, tv + 52], [(tu + lu) / 2 + 6, (tv + lv) / 2 + 12], [lu - 50, lv - 62], [lu, lv]], run: TORRENT, from: 2.5, to: 3.1 },
    { pts: [[666, 66], [700, 98], [742, 108], sink], run: TORRENT, from: 1.9, to: 2.3 },
    { pts: [rise, [eu - 8, ev - east.ry / scale - 6], [eu, ev]], run: SPRING, from: 2.3, to: 2.8 },
    { pts: [[eu, ev], [eu - 66, ev + 62], [(eu + lu) / 2 + 24, (ev + lv) / 2 + 34], [lu + 92, lv - 26], [lu, lv]], run: SPRING, from: 2.4, to: 3 },
    { pts: [[lu, lv], [lu + 26, lv + 92], [(lu + su) / 2 + 14, sv - 58], [su, sv]], run: OUTLET, from: 3, to: 3.4 },
    { pts: [[su, sv], [su + 14, sv + 46], [su - 6, h / scale + 20]], run: OUTLET, from: 3.2, to: 3.6 },
  ];
  for (const river of rivers) river.pts = river.pts.map(([u, v]): Pt => [u * scale, v * scale]);
  const reach = 5;
  rivers.forEach(({ pts, run, from, to }, id) => {
    const line: Pt[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const steps = Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
      for (let s = 0; s < steps; s++) line.push(spline(pts, i, s / steps));
    }
    line.push(pts[pts.length - 1]);
    // I meandri si spengono alle estremità, che devono restare al loro posto.
    const bent = line.map(([x, y], i): Pt => {
      const t = i / (line.length - 1);
      const [px, py] = line[Math.max(0, i - 2)];
      const [qx, qy] = line[Math.min(line.length - 1, i + 2)];
      const l = Math.hypot(qx - px, qy - py) || 1;
      const m = (n1((i / scale) * 0.035 + id * 17, id * 5.3) - 0.5) * 46 * scale * smooth(0, 0.18, t) * (1 - smooth(0.82, 1, t));
      return [at(x - ((qy - py) / l) * m), y + ((qx - px) / l) * m];
    });
    bent.forEach(([x, y], i) => {
      const [px, py] = bent[Math.max(0, i - 3)];
      const [qx, qy] = bent[Math.min(bent.length - 1, i + 3)];
      const l = Math.hypot(qx - px, qy - py) || 1;
      const half = from + (to - from) * (i / bent.length) + (n1(i * 0.09 + 60, id * 9.1) - 0.5) * 1.1;
      if (i % 12 === 6 && y < h - 8) a.fords.push({ x, y, run });
      const ci = Math.floor(x / cell);
      const cj = Math.floor(y / cell);
      for (let j = Math.max(0, cj - reach - 2); j <= Math.min(gh - 1, cj + reach + 2); j++) {
        for (let k = Math.max(0, ci - reach - 2); k <= Math.min(gw - 1, ci + reach + 2); k++) {
          const c = j * gw + k;
          const d = Math.hypot((k + 0.5) * cell - x, (j + 0.5) * cell - y) - half;
          if (d >= a.stream[c]) continue;
          a.stream[c] = d;
          a.run[c] = run;
          a.fx[c] = (qx - px) / l;
          a.fy[c] = (qy - py) / l;
        }
      }
    });
  });

  const site = (kind: SiteKind, u: number, v: number): void => {
    const [x, y] = place(u, v);
    a.sites.push({ kind, x, y });
  };
  site('sorgente', tu - 110, 95);
  site('inghiottitoio', sink[0], sink[1]);
  site('risorgiva', rise[0], rise[1] - 1);
  site('grotta', sink[0] + r.range(34, 52), sink[1] + r.range(24, 34));
  site('grotta', r.range(560, 600), r.range(168, 190));
  site('grotta', r.range(150, 230), r.range(205, 235));

  // Le doline: conche dove l'acqua si infiltra e il suolo buono si raccoglie.
  const bowls: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < 900 && bowls.length < (scale > 1 ? 18 : 11); i++) {
    const u = 850 + r.range(-130, 130);
    const v = 112 + r.range(-78, 82);
    const [x, y] = place(u, v);
    const size = r.range(7, 13) * (scale > 1 ? 1.3 : 1);
    const k = Math.floor(y / cell) * gw + Math.floor(x / cell);
    if (((u - 850) / 135) ** 2 + ((v - 112) / 84) ** 2 > 1 || a.stream[k] < 9 || Math.hypot((x - polje.x) / (polje.rx + 20), (y - polje.y) / (polje.ry + 18)) < 1) continue;
    if (bowls.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + size + 5) || a.sites.some((s) => Math.hypot(s.x - x, s.y - y) < size + 9)) continue;
    bowls.push({ x, y, r: size });
  }
  const banks: number[] = [];
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const k = j * gw + i;
      const x = (i + 0.5) * cell;
      const y = (j + 0.5) * cell;
      const u = (flip ? w - x : x) / scale;
      a.karst[k] = 1 - smooth(0.72, 1.08, Math.hypot((u - 850) / 172, (y / scale - 112) / 112) + (n1((x / scale) * 0.028, (y / scale) * 0.028) - 0.5) * 0.42);
      for (const b of bowls) {
        const d = Math.hypot(x - b.x, (y - b.y) * 1.25) / b.r;
        if (d < 1) a.doline[k] = Math.max(a.doline[k], 1 - d * d);
      }
      if (a.stream[k] > 0 && a.stream[k] < 5) banks.push(k);
    }
  }
  a.banks = Int32Array.from(banks);
  return a;
}
