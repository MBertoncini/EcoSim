import { add, cross, dot, mad, mix, mul, norm, sub, type Prim, type Segmento } from './pelle3d.ts';
import type { Moto } from './moto.ts';
import type { Smorfia } from './smorfie.ts';
import type { Peli, V3 } from './specie3d.ts';

/**
 * Una testa con la bocca vera: labbra che si alzano sui denti, mandibola che si apre, lingua, tartufo con le narici, occhi con l'iride.
 * Si ragiona lungo il muso: u in avanti dalla nuca alla punta, v a sinistra, w in alto. In metri.
 */

/** Le ossa in più di chi ha la bocca: mandibola, lingua (radice e punta), labbro di sopra. */
export const MANDIBOLA = 28;
export const LINGUA = 29;
export const PUNTA = 30;
export const LABBRO = 31;

/** Due sfere unite (u, v, w, raggio), e quanto si fondono con il resto. Con v diverso da zero ce n'è una per lato. */
type Palla = [number, number, number, number, number, number, number, number, number];
export interface Muso {
  /** Nuca, e verso del muso a riposo. */
  nuca: V3;
  avanti: V3;
  /** Dove si passa dalla maglia del corpo a quella, più fitta, della testa. */
  taglio: number;
  cranio: Palla[];
  mandibola: Palla[];
  /** Attorno a cosa gira la mandibola. */
  cardine: [number, number];
  occhio: { u: number; w: number; r: number; iride: V3; bordo: V3 };
  tartufo: [number, number, number];
  /** Il pelo della mandibola. */
  mento: V3;
  /** Chi non ha la testa del lupo porta la sua: labbra, denti, occhi, e come li muove. */
  testa?: () => Testa;
}
/** Le molle della faccia, com'è adesso. */
export type Faccia = Record<'apre' | 'ringhio' | 'lingua' | 'punta' | 'lato', { x: number }> & { naso: number; storta: number };
/** Muove un osso figlio attorno al suo perno (u, w): `giu` abbassa la punta, `lato` la porta a sinistra, poi allunga e sposta. */
export type Figlia = (osso: number, madre: number, u: number, w: number, giu: number, lato?: number, lungo?: number, sposta?: [number, number]) => void;
export interface Testa {
  ossa(m: Muso): Segmento[];
  labbro(m: Muso, p: V3): number;
  orlo(m: Muso, p: V3, n: V3, c: Peli): Peli;
  mento(m: Muso): (p: V3, n: V3) => Peli;
  faccia: typeof faccia;
  /** Dove la pelle passa dal cranio alla mandibola, lungo il muso; quanto è fitta la maglia della testa; dove tiene ciò che ha in bocca. */
  cerniera: [number, number];
  fitto: number;
  presa: [number, number];
  /** Da lontano bastano i volumi semplici di `Specie.testa`. */
  semplice?: boolean;
  smorfia(m: Moto): Smorfia;
  muovi(m: Muso, f: Faccia, vivo: number, figlia: Figlia): void;
}

const sat = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const LATI = [1, -1];
const NERO: V3 = [0.13, 0.1, 0.1];
const GENGIVA: V3 = [0.6, 0.33, 0.33];
const PALATO: V3 = [0.5, 0.27, 0.27];
const GOLA: V3 = [0.24, 0.1, 0.1];
const AVORIO: V3 = [0.95, 0.92, 0.82];
const NO: V3 = [0, 0, 0];

/** Da dentro il muso al corpo a riposo, e ritorno. */
export const fuori = (m: Muso, u: number, v: number, w: number): V3 => {
  const [c, , s] = m.avanti;
  return [m.nuca[0] + u * c - w * s, v, m.nuca[2] + u * s + w * c];
};
export const dentro = (m: Muso, p: V3): V3 => {
  const [c, , s] = m.avanti;
  const [x, z] = [p[0] - m.nuca[0], p[2] - m.nuca[2]];
  return [x * c + z * s, p[1], z * c - x * s];
};
const verso = (m: Muso, d: V3): V3 => sub(fuori(m, ...d), m.nuca);

export function ossaMuso(m: Muso): Segmento[] {
  const f = (u: number, w: number): V3 => fuori(m, u, 0, w);
  return [[f(...m.cardine), f(0.28, -0.035)], [f(0.15, -0.022), f(0.22, -0.021)], [f(0.22, -0.021), f(0.285, -0.02)], [f(0.18, 0), f(0.28, 0)]];
}

export function volumi(m: Muso, quali: Palla[], osso: number, min: number): Prim[] {
  const pr: Prim[] = [];
  for (const [u0, v0, w0, r0, u1, v1, w1, r1, k] of quali) for (const y of v0 || v1 ? LATI : [1]) {
    const a = fuori(m, u0, v0 * y, w0);
    const c = fuori(m, u1, v1 * y, w1);
    const d = sub(c, a);
    pr.push({ b: osso, a, c, ra: Math.max(r0, min), rc: Math.max(r1, min), k, sy: 1, d, q: 1 / (dot(d, d) || 1e-9) });
  }
  return pr;
}

/** Quanto la pelle di quel punto segue il labbro quando si arriccia. */
export function labbro(m: Muso, p: V3): number {
  const [u, , w] = dentro(m, p);
  return ss(0.022, -0.012, w) * ss(0.15, 0.2, u);
}
/** Sotto il muso il pelo finisce: labbra nere, poi il palato. Restituisce il colore del pelo, corretto. */
export function orlo(m: Muso, p: V3, n: V3, c: Peli): Peli {
  const [u, v, w] = dentro(m, p);
  const giu = -dot(n, [-m.avanti[2], 0, m.avanti[0]]);
  const bocca = ss(0.115, 0.15, u) * ss(-0.005, -0.014, w);
  const nero = bocca * ss(0.42, 0.68, giu);
  const largo = lerp(0.03, 0.013, sat((u - 0.15) / 0.13));
  const rosa = bocca * ss(0.8, 0.93, giu) * ss(largo, largo * 0.75, Math.abs(v));
  // La pelle nuda attorno al tartufo, e un solco scuro sotto.
  const naso = ss(0.314, 0.322, u) * ss(-0.012, 0, w);
  let q = mix([c[0], c[1], c[2]], NERO, Math.max(nero, naso * 0.8));
  q = mix(q, PALATO, rosa);
  return [...q, c[3] * (1 - Math.max(nero, naso))];
}
/** La mandibola: pelo chiaro fuori, labbro nero sull'orlo, dentro la gengiva. */
export function mento(m: Muso) {
  return (p: V3, n: V3): Peli => {
    const [u, v] = dentro(m, p);
    const su = dot(n, [-m.avanti[2], 0, m.avanti[0]]);
    const nero = ss(0.3, 0.62, su) * ss(0.1, 0.13, u);
    const largo = lerp(0.036, 0.014, sat((u - 0.1) / 0.17));
    const rosa = ss(0.72, 0.9, su) * ss(largo, largo * 0.7, Math.abs(v));
    return [...mix(mix(m.mento, NERO, nero), GENGIVA, rosa), (0.004 + 0.024 * ss(0.22, 0.08, u)) * (1 - nero)];
  };
}

type Vert = (p: V3, nn: V3, c: ArrayLike<number>, f: number, mat: number, fl: V3, ix: number[], w: number[]) => void;
type Pesi = [number[], number[]];
export const uno = (b: number): Pesi => [[b, 0, 0, 0], [1, 0, 0, 0]];
export const due = (a: number, b: number, k: number): Pesi => [[a, b, 0, 0], [1 - k, k, 0, 0]];

/** Gli attrezzi per modellare una faccia: fogli e sfere, con normali, colori e ossa. */
export function strumenti(vert: Vert, tri: number[], base: () => number) {
  /** Una griglia di punti; la normale viene dalla forma, voltata dalla parte che dice `via`. */
  const foglio = (nu: number, nv: number, f: (i: number, j: number) => V3, col: (i: number, j: number) => V3, mat: number, pesi: (i: number, j: number) => Pesi, via: (p: V3, i: number, j: number) => V3, pelo = 0): void => {
    const o = base();
    const P: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const at = (i: number, j: number): V3 => P[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i, j);
      const fuoriDa = via(p, i / nu, j / nv);
      let n = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)));
      if (dot(n, n) < 1e-18) n = fuoriDa;
      n = norm(n);
      const [ix, w] = pesi(i / nu, j / nv);
      vert(p, dot(n, fuoriDa) < 0 ? mul(n, -1) : n, col(i / nu, j / nv), pelo, mat, NO, ix, w);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = o + j * (nu + 1) + i;
      const b = a + nu + 1;
      tri.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  /** Una sfera, o un suo spicchio, con il polo rivolto in un verso. `forma` la deforma. */
  const palla = (c: V3, polo: V3, da: number, a: number, forma: (N: V3) => V3, col: (ang: number, N: V3) => V3, mat: number, nu: number, nv: number, pesi: Pesi = uno(5), pelo = 0): void => {
    const x = norm(cross([0, 0, 1], polo));
    const y = cross(polo, x);
    const N = (i: number, j: number): V3 => {
      const ang = lerp(da, a, j);
      const g = i * (Math.PI * 2);
      return add(mul(polo, Math.cos(ang)), mul(add(mul(x, Math.cos(g)), mul(y, Math.sin(g))), Math.sin(ang)));
    };
    foglio(nu, nv, (i, j) => add(c, forma(N(i, j))), (i, j) => col(lerp(da, a, j), N(i, j)), mat, () => pesi, (_p, i, j) => N(i, j), pelo);
  };
  return { foglio, palla };
}

/** Occhi, tartufo, denti, lingua e fondo della bocca. `sdf` è la distanza dalla pelle, per appoggiarci gli occhi. */
export function faccia(m: Muso, vert: Vert, tri: number[], base: () => number, sdf: (x: number, y: number, z: number) => number): void {
  /** Una griglia di punti; la normale viene dalla forma, voltata dalla parte che dice `via`. */
  const foglio = (nu: number, nv: number, f: (i: number, j: number) => V3, col: (i: number, j: number) => V3, mat: number, pesi: (i: number, j: number) => Pesi, via: (p: V3, i: number, j: number) => V3): void => {
    const o = base();
    const P: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const at = (i: number, j: number): V3 => P[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i, j);
      const fuoriDa = via(p, i / nu, j / nv);
      let n = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)));
      if (dot(n, n) < 1e-16) n = fuoriDa;
      n = norm(n);
      const [ix, w] = pesi(i / nu, j / nv);
      vert(p, dot(n, fuoriDa) < 0 ? mul(n, -1) : n, col(i / nu, j / nv), 0, mat, NO, ix, w);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = o + j * (nu + 1) + i;
      const b = a + nu + 1;
      tri.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  /** Una sfera con il polo rivolto in un verso: attorno al polo si disegnano cerchi perfetti. */
  const palla = (c: V3, polo: V3, r: number, da: number, a: number, col: (ang: number, N: V3) => V3, mat: number, nu: number, nv: number, forma: (N: V3) => V3 = (N) => mul(N, r), f = 0): void => {
    const x = norm(cross([0, 0, 1], polo));
    const y = cross(polo, x);
    const o = base();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const ang = lerp(da, a, j / nv);
      const g = (i / nu) * Math.PI * 2;
      const N = add(mul(polo, Math.cos(ang)), mul(add(mul(x, Math.cos(g)), mul(y, Math.sin(g))), Math.sin(ang)));
      vert(add(c, forma(N)), N, col(ang, N), f, mat, NO, ...uno(5));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p = o + j * (nu + 1) + i;
      const q = p + nu + 1;
      tri.push(p, q, p + 1, p + 1, q, q + 1);
    }
  };

  // ---- occhi: ambra, con la pupilla piccola e il bordo nero che sfuma all'indietro
  const e = m.occhio;
  const po = fuori(m, e.u, 0, e.w);
  let y = 0.12;
  while (y > 0 && sdf(po[0], y, po[2]) > 0) y -= 0.0008;
  for (const q of LATI) {
    const g = verso(m, norm([0.6, 0.78 * q, 0.12]));
    // Gli occhi del lupo sono obliqui: l'angolo verso il naso sta più in basso.
    const lungo = verso(m, norm([0.72, -0.5 * q, -0.24]));
    const t1 = norm(mad(lungo, g, -dot(lungo, g)));
    const alto = mul(cross(g, t1), q);
    const su = dot(alto, [0, 0, 1]) < 0 ? mul(alto, -1) : alto;
    const c = mad([po[0], y * q, po[2]], g, -e.r * 0.46);
    palla(c, g, e.r, 0, 2, (ang) => (ang < 0.32 ? [0.03, 0.02, 0.02] : ang < 0.8 ? mix(e.iride, mul(e.iride, 0.55), ss(0.55, 0.8, ang) + 0.35 * ss(0.45, 0.32, ang)) : [0.09, 0.06, 0.05]), 1.2, 20, 22, undefined, e.r);
    // A occhio chiuso resta solo questa: una riga scura.
    const rima = (N: V3): V3 => add(add(mul(t1, dot(N, t1) * e.r * 1.5), mul(su, dot(N, su) * e.r * 0.5)), mul(g, dot(N, g) * e.r * 0.62));
    palla(mad(c, g, e.r * 0.2), g, e.r, 0, 1.7, () => e.bordo, 3, 16, 6, rima);
    // Le palpebre: quella di sopra taglia il cerchio dell'iride e dà lo sguardo serio.
    palla(c, norm(mad(su, g, 0.12)), e.r * 1.08, 0, 1.0, () => mul(e.bordo, 1.7), 1.4, 18, 6, undefined, e.r * 1.08);
    palla(c, mul(su, -1), e.r * 1.06, 0, 0.74, () => e.bordo, 1.4, 18, 5, undefined, e.r * 1.06);
  }

  // ---- tartufo, con le narici a virgola
  const [nu, nw, nr] = m.tartufo;
  const narici = LATI.map((q) => norm([0.72, 0.62 * q, -0.12]));
  const lati = LATI.map((q) => norm([0.3, 0.92 * q, -0.24]));
  const buco = (N: V3): number => {
    const d = dentro(m, add(m.nuca, N));
    return Math.min(1, Math.max(...narici.map((k) => ss(0.9, 0.97, dot(k, d))), ...lati.map((k) => 0.85 * ss(0.93, 0.98, dot(k, d)))));
  };
  palla(fuori(m, nu, 0, nw), verso(m, [1, 0, 0]), nr, 0, 2.5, (_a, N) => mix([0.15, 0.125, 0.125], [0.02, 0.015, 0.015], buco(N)), 2, 26, 18, (N) => {
    const d = dentro(m, add(m.nuca, N));
    // Piatto sopra, stretto sotto, con il solco in mezzo.
    const solco = 0.12 * ss(0.16, 0, Math.abs(d[1])) * ss(0.35, -0.2, d[2]) * ss(0.2, 0.7, d[0]);
    const k = nr * (1 - 0.3 * buco(N) - solco);
    return verso(m, [d[0] * k * 0.88, d[1] * k * (d[2] < 0 ? 1.18 + 0.35 * d[2] : 1.18), d[2] * k * (d[2] > 0 ? 0.78 : 0.95)]);
  });

  // ---- denti: radice, verso, lunghezza, raggio
  const dente = (a: V3, d: V3, l: number, r: number, osso: number, curva = 0, piatto = 1): void => {
    const asse = norm(d);
    const x = norm(cross(asse, [0, 1, 0]));
    const z = cross(asse, x);
    foglio(8, 5, (i, j) => {
      const g = i * Math.PI * 2;
      const k = r * Math.pow(1 - j, 0.7) * (1 + 0.15 * Math.sin(j * Math.PI));
      return fuori(m, ...add(mad(mad(a, asse, l * j), [-1, 0, 0], curva * l * j * j), add(mul(x, Math.cos(g) * k), mul(z, Math.sin(g) * k * piatto))));
    }, (_i, j) => mix(mix(GENGIVA, AVORIO, ss(0.02, 0.25, j)), [1, 0.98, 0.92], j), 2, () => uno(osso), (p, _i, j) => sub(p, fuori(m, ...mad(a, asse, l * j))));
  };
  for (const q of LATI) {
    dente([0.279, 0.0172 * q, -0.004], [0.1, 0.03 * q, -1], 0.034, 0.0066, 5, 0.22);
    dente([0.286, 0.0125 * q, -0.029], [0.16, 0.2 * q, 1], 0.031, 0.0058, MANDIBOLA, 0.24);
    for (let i = 0; i < 3; i++) {
      dente([0.2945 - i * 0.0022, (0.0022 + i * 0.0043) * q, -0.007], [0.12, 0, -1], 0.0105 + i * 0.0018, 0.0027, 5, 0.1);
      dente([0.291 - i * 0.002, (0.0018 + i * 0.0034) * q, -0.026], [0.15, 0, 1], 0.0105 + i * 0.001, 0.0023, MANDIBOLA, 0.1);
    }
    // Premolari, poi il ferino, che trancia la carne.
    for (const [t, l] of [[0.12, 0.012], [0.3, 0.014], [0.48, 0.016], [0.7, 0.024], [0.88, 0.014]]) {
      const u = lerp(0.268, 0.142, t);
      const w = lerp(-0.008, -0.019, t);
      dente([u, lerp(0.0185, 0.0345, t) * q, w], [0, 0, -1], l + 0.006, 0.0062 + l * 0.12, 5, 0.12, 0.5);
      dente([u - 0.008, lerp(0.0145, 0.0295, t) * q, -0.03 - 0.004 * t], [0, 0, 1], l + 0.002, 0.0058 + l * 0.12, MANDIBOLA, 0.12, 0.5);
    }
  }

  // ---- lingua: larga e sottile, con un solco; davanti è libera, dietro sta attaccata alla mandibola
  foglio(14, 18, (i, j) => {
    const g = i * Math.PI * 2;
    const u = lerp(0.11, 0.286, j);
    const largo = 0.0185 * Math.sqrt(1 - Math.pow(Math.max(0, (j - 0.72) / 0.28), 2.2)) * lerp(1.15, 0.92, j);
    const [c, s] = [Math.cos(g), Math.sin(g)];
    return fuori(m, u, c * largo, -0.0225 + s * 0.0055 * (j > 0.97 ? 0.3 : 1) - (s > 0 ? 0.0028 * (1 - c * c) : 0) + 0.0025 * c * c);
  }, (i, j) => {
    const s = Math.sin(i * Math.PI * 2);
    const solco = s > 0 ? ss(0.3, 0, Math.abs(Math.cos(i * Math.PI * 2))) : 0;
    return mix(mix([0.55, 0.27, 0.29], [0.86, 0.5, 0.51], ss(0.1, 0.6, j)), [0.66, 0.33, 0.35], solco * 0.6);
  }, 2, (_i, j) => {
    const u = lerp(0.11, 0.286, j);
    return u < 0.2 ? due(MANDIBOLA, LINGUA, ss(0.135, 0.185, u)) : due(LINGUA, PUNTA, ss(0.2, 0.25, u));
  }, (_p, i) => verso(m, [0, Math.cos(i * Math.PI * 2), Math.sin(i * Math.PI * 2)]));

  // ---- il fondo della bocca: dalle guance alla gola, teso tra il muso e la mandibola
  foglio(20, 6, (i, j) => {
    const a = (i - 0.5) * Math.PI;
    const k = Math.abs(Math.sin(a));
    const u = 0.112 + 0.062 * Math.pow(k, 2.2);
    return fuori(m, u, Math.sin(a) * lerp(0.043, 0.035, sat((u - 0.112) / 0.062)), lerp(-0.012, -0.038, j));
  }, (i) => mix(GOLA, NERO, ss(0.3, 0.46, Math.abs(i - 0.5))), 2, (_i, j) => due(5, MANDIBOLA, j), (p) => sub(fuori(m, 0.3, 0, -0.025), p));
}
