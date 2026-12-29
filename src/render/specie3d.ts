import type { Beast } from '../sim/species.ts';
import { TESTA_LEPRE, mantoTesta } from './lepre.ts';
import { mantoTesta as mantoCapriolo, musoCapriolo } from './capriolo.ts';
import { dentro, type Muso } from './muso.ts';
import { MUSO_ORSO, facciaOrso, unghie } from './orso.ts';

/**
 * Le misure dei corpi in tre dimensioni, in metri: x in avanti, y a sinistra, z in alto.
 * Ogni animale è uno scheletro rivestito di volumi che si fondono in una pelle sola.
 */
export type V3 = [number, number, number];
type P2 = [number, number];
/** Osso, poi due sfere (x, z, raggio) unite. */
type Volume = [number, number, number, number, number, number, number];
/** Articolazione: x, distanza dal centro, z, raggio. */
export type Giunto = [number, number, number, number];
export type Peli = [number, number, number, number];

export interface Specie {
  /** Bacino, reni, petto, base del collo. */
  spina: [P2, P2, P2, P2];
  collo: [P2, P2];
  naso: P2;
  corpo: Volume[];
  /** Volumi della testa: x, z, raggio, x, z, raggio. */
  testa: [number, number, number, number, number, number][];
  guance: [number, number, number, number];
  ant: Giunto[];
  post: Giunto[];
  /** Lunghezza del piede. */
  piede: number;
  zoccoli: boolean;
  coda: P2[];
  codaR: number[];
  /** Quanto la coda partecipa: 0 è un mozzicone, 1 una coda che dondola, 2 quella dello scoiattolo. */
  codaViva: number;
  occhio: [number, number, number];
  nasoR: number;
  orecchio: { /** Quanto è lungo il pelo, rispetto all'orecchio. */ pelo?: number; at: V3; h: number; w: number; punta: number; fuori: number; dietro: V3; dentro: V3; cima?: V3; /** L'orlo scuro, tutto attorno. */ orlo?: V3; /** Lunghe: la punta si piega e arriva dopo. */ molli?: boolean };
  corna?: 'palchi' | 'uncini' | 'zanne';
  /** Le unghie, per chi le ha tanto lunghe da vedersi. */
  unghie?: typeof unghie;
  /** La testa di chi apre la bocca, mostra i denti e muove le orecchie una per una. */
  muso?: Muso;
  /** Quanto il corpo è più stretto che alto. */
  sy: number;
  /** Lunghezza dal posteriore al naso rispetto al lato della figura disegnata: tiene la grandezza di prima. */
  lungo: number;
  /** Colore e lunghezza del pelo in un punto del corpo a riposo. `b` è l'osso. */
  colore: (p: V3, n: V3, b: number) => Peli;
}

const ss = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const LEG = (b: number): boolean => b > 9 && b < 26;
const TAIL = (b: number): boolean => b > 5 && b < 10;

/** La stessa pianta a un'altra grandezza. */
function scala(s: Specie, k: number): Specie {
  const p = (v: P2): P2 => [v[0] * k, v[1] * k];
  return {
    ...s,
    spina: s.spina.map(p) as Specie['spina'], collo: s.collo.map(p) as Specie['collo'], naso: p(s.naso),
    corpo: s.corpo.map((c) => [c[0], ...c.slice(1).map((v) => v * k)] as Volume),
    testa: s.testa.map((c) => c.map((v) => v * k) as Specie['testa'][0]), guance: s.guance.map((v) => v * k) as Specie['guance'],
    ant: s.ant.map((g) => g.map((v) => v * k) as Giunto), post: s.post.map((g) => g.map((v) => v * k) as Giunto), piede: s.piede * k,
    coda: s.coda.map(p), codaR: s.codaR.map((v) => v * k), occhio: s.occhio.map((v) => v * k) as V3, nasoR: s.nasoR * k,
    orecchio: { ...s.orecchio, at: s.orecchio.at.map((v) => v * k) as V3, h: s.orecchio.h * k, w: s.orecchio.w * k },
  };
}

const volpe: Specie = {
  spina: [[-0.29, 0.36], [-0.08, 0.375], [0.13, 0.36], [0.19, 0.385]], collo: [[0.255, 0.44], [0.315, 0.495]], naso: [0.505, 0.458],
  corpo: [[0, -0.3, 0.355, 0.082, -0.1, 0.365, 0.08], [1, -0.1, 0.36, 0.08, 0.12, 0.335, 0.1], [2, 0.12, 0.345, 0.092, 0.2, 0.375, 0.078], [3, 0.18, 0.38, 0.078, 0.26, 0.44, 0.066], [4, 0.25, 0.435, 0.066, 0.33, 0.49, 0.058]],
  testa: [[0.335, 0.492, 0.06, 0.365, 0.488, 0.055], [0.37, 0.48, 0.043, 0.49, 0.46, 0.0185]], guance: [0.335, 0.036, 0.47, 0.04],
  ant: [[0.15, 0.052, 0.33, 0.052], [0.105, 0.058, 0.205, 0.031], [0.125, 0.052, 0.07, 0.0185], [0.145, 0.052, 0.017, 0.017]],
  post: [[-0.285, 0.052, 0.345, 0.07], [-0.2, 0.062, 0.215, 0.043], [-0.335, 0.052, 0.11, 0.0185], [-0.3, 0.052, 0.017, 0.017]], piede: 0.024, zoccoli: false,
  coda: [[-0.35, 0.375], [-0.45, 0.35], [-0.56, 0.295], [-0.68, 0.25], [-0.8, 0.25]], codaR: [0.028, 0.052, 0.066, 0.058, 0.014], codaViva: 1,
  occhio: [0.4, 0.503, 0.0125], nasoR: 0.0125, orecchio: { at: [0.322, 0.034, 0.535], h: 0.115, w: 0.043, punta: 1, fuori: 0.28, dietro: [0.13, 0.1, 0.09], dentro: [0.93, 0.84, 0.74] },
  sy: 1.08, lungo: 0.758,
  colore(p, n, b) {
    const o: V3 = [0.76, 0.4, 0.18];
    const w: V3 = [0.94, 0.89, 0.81];
    if (b < 3) {
      let c = mix(o, [0.58, 0.31, 0.15], ss(0.42, 0.47, p[2]) * 0.5);
      c = mix(c, w, ss(-0.35, -0.85, n[2]) * 0.9);
      return [...mix(c, w, ss(0.17, 0.24, p[0]) * ss(0.38, 0.33, p[2])), 0.024];
    }
    if (b < 5) return [...mix(o, w, ss(0.1, -0.35, n[2] - 0.4 * n[0] + 0.1)), 0.032];
    if (b === 5) return [...mix(o, w, ss(0.478, 0.463, p[2] + 0.25 * (p[0] - 0.36) - 0.012)), 0.018 * ss(0.5, 0.36, p[0]) + 0.003];
    if (TAIL(b)) return [...mix([0.72, 0.38, 0.18], w, ss(-0.68, -0.735, p[0])), 0.05];
    return [...mix(o, [0.15, 0.115, 0.1], ss(0.2, 0.13, p[2])), 0.006 + 0.014 * ss(0.1, 0.3, p[2])];
  },
};

const grande = scala(volpe, 1.72);
/** Nuca e verso del muso: da qui si misura tutta la testa del lupo. */
const MUSO_LUPO = ((): [V3, V3] => {
  const [[x, z], [a, b]] = [grande.collo[1], grande.naso];
  const l = Math.hypot(a - x, b - z);
  return [[x, 0, z], [(a - x) / l, 0, (b - z) / l]];
})();
const lupo: Specie = {
  ...grande,
  corpo: grande.corpo.map((c, i) => (i < 2 ? [c[0], c[1], c[2], c[3] * 1.04, c[4], c[5], c[6] * 1.08] : [c[0], c[1], c[2], c[3] * 1.12, c[4], c[5], c[6] * 1.14]) as Volume),
  testa: grande.testa.map((c, i) => [c[0], c[1], c[2] * 1.06, c[3], c[4], c[5] * (i ? 1.45 : 1.08)] as Specie['testa'][0]),
  codaR: grande.codaR.map((r) => r * 0.66), coda: [[-0.6, 0.64], [-0.7, 0.55], [-0.78, 0.45], [-0.85, 0.35], [-0.92, 0.28]],
  ant: grande.ant.map((g, i) => [g[0], g[1], g[2], g[3] * (i > 1 ? 1.22 : 1.08)] as Giunto), // Dietro sta più dritto della volpe: ginocchio e garretto quasi sotto l'anca.
  post: grande.post.map((g, i) => [g[0] + [0, -0.042, -0.012, 0][i], g[1], g[2] + [0, -0.004, 0.012, 0][i], g[3] * (i > 1 ? 1.22 : 1.05)] as Giunto),
  nasoR: 0.024, occhio: [0.69, 0.868, 0.0165],
  orecchio: { at: [0.566, 0.062, 0.916], h: 0.11, w: 0.049, punta: 0.95, fuori: 0.36, dietro: [0.56, 0.41, 0.28], dentro: [0.8, 0.73, 0.62] },
  muso: {
    nuca: MUSO_LUPO[0], avanti: MUSO_LUPO[1], taglio: 0.5,
    cranio: [
      [0.012, 0, -0.004, 0.106, 0.098, 0, 0.014, 0.076, 0.05],
      [0.03, 0.05, -0.034, 0.066, 0.1, 0.04, -0.026, 0.044, 0.05],
      [0.105, 0.034, 0.05, 0.03, 0.14, 0.03, 0.036, 0.022, 0.03],
      [0.15, 0, 0.01, 0.043, 0.289, 0, 0.0095, 0.0278, 0.03],
      [0.15, 0.021, -0.006, 0.032, 0.2865, 0.0125, -0.0015, 0.0205, 0.012],
    ],
    mandibola: [
      [0.08, 0.034, -0.034, 0.027, 0.279, 0.0085, -0.0335, 0.0145, 0.018],
      [0.07, 0, -0.042, 0.03, 0.2, 0, -0.041, 0.017, 0.02],
    ],
    cardine: [0.075, -0.018], occhio: { u: 0.143, w: 0.036, r: 0.018, iride: [0.86, 0.62, 0.24], bordo: [0.1, 0.075, 0.065] },
    tartufo: [0.313, 0.0205, 0.0215], mento: [0.86, 0.81, 0.72],
  },
  sy: 1.12, lungo: 0.785,
  colore(p, n, b) {
    // Il lupo appenninico: grigio e fulvo, sella scura sulla groppa, muso bianco ai lati, una banda nera sulle zampe davanti.
    const g: V3 = [0.5, 0.465, 0.42];
    const w: V3 = [0.87, 0.82, 0.73];
    const k: V3 = [0.17, 0.155, 0.15];
    const f: V3 = [0.57, 0.46, 0.36];
    const macchia = 0.5 + 0.5 * Math.sin(p[0] * 31 + Math.sin(p[2] * 43) * 1.7);
    if (b < 3) {
      const sella = ss(0.62, 0.77, p[2] + 0.05 * macchia + 0.03 * ss(0.1, 0.3, p[0])) * (0.68 + 0.3 * ss(-0.35, 0.2, p[0]));
      return [...mix(mix(mix(g, f, 0.3 * ss(0.72, 0.6, p[2])), k, sella), w, ss(-0.3, -0.85, n[2]) * 0.8), 0.045];
    }
    if (b < 5) return [...mix(mix(mix(g, f, 0.5 * ss(-0.2, 0.4, n[2])), k, ss(0.45, 0.95, n[2] + 0.12 * macchia) * 0.6), w, ss(0, -0.5, n[2] - 0.4 * n[0] + 0.1)), 0.062];
    if (b === 5) {
      // Il muso del lupo: fronte brizzolata, canna del naso fulva, guance e labbra bianche, un segno chiaro sopra gli occhi.
      const [u, v, h] = dentro(lupo.muso!, p);
      const y = Math.abs(v);
      let c = mix(mix(g, k, (0.5 + 0.34 * macchia) * ss(0.015, 0.075, h) * ss(0.2, 0.09, u)), [0.55, 0.44, 0.335], ss(0.13, 0.2, u) * 0.85);
      c = mix(c, [0.33, 0.27, 0.23], ss(0.24, 0.31, u) * ss(0.012, 0.03, h) * 0.6);
      c = mix(c, [0.3, 0.26, 0.23], ss(0.024, 0.008, Math.abs(h - 0.03 - 0.3 * (u - 0.11))) * ss(0.075, 0.1, u) * ss(0.145, 0.125, u) * 0.65);
      c = mix(c, [0.8, 0.73, 0.62], ss(0.02, 0.008, Math.hypot(u - 0.137, (y - 0.034) * 0.8, h - 0.066)) * 0.6);
      const bianco = ss(0.012, -0.012, h - 0.05 * ss(0.17, 0.3, u) * ss(0.02, 0.035, y) * 0.4 + 0.022 * ss(0.15, 0.06, u));
      c = mix(c, w, bianco * 0.95);
      return [...c, 0.0045 + 0.012 * ss(0.2, 0.12, u) + 0.044 * ss(0.14, 0.02, u)];
    }
    if (TAIL(b)) return [...mix(mix(g, k, 0.4 * ss(0, 0.8, n[2])), k, ss(-0.78, -0.87, p[0])), 0.062];
    const zampa = mix(g, [0.67, 0.59, 0.48], ss(0.52, 0.3, p[2]));
    const banda = b < 18 ? ss(0.35, 0.8, n[0]) * ss(0.08, 0.16, p[2]) * ss(0.46, 0.36, p[2]) * 0.75 : 0;
    return [...mix(zampa, k, banda), 0.01 + 0.03 * ss(0.2, 0.5, p[2])];
  },
};

const capriolo: Specie = {
  spina: [[-0.36, 0.68], [-0.08, 0.675], [0.2, 0.66], [0.3, 0.72]], collo: [[0.4, 0.86], [0.485, 1]], naso: [0.694, 0.889],
  corpo: [[0, -0.38, 0.675, 0.13, -0.1, 0.655, 0.132], [1, -0.1, 0.65, 0.132, 0.18, 0.625, 0.152], [2, 0.18, 0.64, 0.14, 0.3, 0.7, 0.105], [3, 0.28, 0.69, 0.102, 0.4, 0.86, 0.07], [4, 0.4, 0.86, 0.07, 0.5, 1.01, 0.055]],
  testa: [[0.505, 1.005, 0.06, 0.562, 0.98, 0.052], [0.56, 0.975, 0.044, 0.672, 0.904, 0.025]], guance: [0.522, 0.025, 0.967, 0.04],
  ant: [[0.26, 0.075, 0.6, 0.082], [0.2, 0.085, 0.415, 0.039], [0.232, 0.078, 0.235, 0.022], [0.245, 0.078, 0.022, 0.0175]],
  post: [[-0.355, 0.078, 0.66, 0.12], [-0.262, 0.096, 0.45, 0.06], [-0.428, 0.08, 0.292, 0.023], [-0.4, 0.08, 0.022, 0.0175]], piede: 0.02, zoccoli: true,
  coda: [[-0.49, 0.72], [-0.505, 0.7], [-0.515, 0.675], [-0.52, 0.655], [-0.52, 0.635]], codaR: [0.03, 0.026, 0.022, 0.02, 0.012], codaViva: 0,
  occhio: [0.586, 0.977, 0.0175], nasoR: 0.019, orecchio: { at: [0.474, 0.047, 1.04], h: 0.165, w: 0.05, punta: 0.75, fuori: 1.02, dietro: [0.5, 0.36, 0.25], dentro: [0.9, 0.82, 0.71], orlo: [0.13, 0.1, 0.085] },
  muso: musoCapriolo([0.485, 0, 1], [0.8831, 0, -0.4691]),
  corna: 'palchi', sy: 1.18, lungo: 0.738,
  colore(p, n, b) {
    const o: V3 = [0.68, 0.44, 0.26];
    const w: V3 = [0.95, 0.9, 0.81];
    let c = o;
    let f = 0.016;
    if (b < 3) c = mix(mix(o, [0.54, 0.33, 0.19], ss(0.74, 0.82, p[2]) * 0.6), w, ss(-0.4, -0.9, n[2]) * 0.8);
    if (b === 0 || (b > 17 && b < 26) || TAIL(b)) c = mix(c, w, ss(-0.455, -0.485, p[0]) * ss(0.55, 0.6, p[2]));
    if (b === 3 || b === 4) c = mix(o, w, ss(0.55, 0.95, n[0] - 0.2 * n[2]) * 0.55);
    if (b === 5) {
      return mantoCapriolo(capriolo.muso!, p);
    }
    if (LEG(b)) {
      c = mix(mix(c, [0.76, 0.54, 0.34], ss(0.45, 0.25, p[2]) * 0.6), [0.12, 0.09, 0.08], ss(0.05, 0.038, p[2]));
      f = 0.003 + 0.012 * ss(0.3, 0.5, p[2]);
    }
    return [...c, f];
  },
};

const camoscio: Specie = {
  ...capriolo, muso: undefined,
  collo: [[0.39, 0.83], [0.46, 0.94]], naso: [0.69, 0.875],
  corpo: [[0, -0.38, 0.675, 0.142, -0.1, 0.655, 0.146], [1, -0.1, 0.65, 0.146, 0.18, 0.625, 0.168], [2, 0.18, 0.64, 0.155, 0.3, 0.7, 0.125], [3, 0.28, 0.69, 0.122, 0.39, 0.83, 0.09], [4, 0.39, 0.83, 0.09, 0.47, 0.95, 0.068]],
  testa: [[0.485, 0.95, 0.066, 0.54, 0.935, 0.058], [0.535, 0.93, 0.052, 0.67, 0.882, 0.031]], guance: [0.505, 0.026, 0.92, 0.045],
  occhio: [0.56, 0.948, 0.0175], orecchio: { ...capriolo.orecchio, orlo: undefined, at: [0.455, 0.045, 0.995], h: 0.125, w: 0.034, fuori: 0.6, dietro: [0.32, 0.22, 0.15] },
  corna: 'uncini', lungo: 0.734,
  colore(p, n, b) {
    const o: V3 = [0.5, 0.36, 0.24];
    const k: V3 = [0.19, 0.135, 0.105];
    const w: V3 = [0.92, 0.86, 0.75];
    if (b < 3) {
      const c = mix(mix(o, k, ss(0.75, 0.83, p[2]) * 0.8), [0.72, 0.58, 0.42], ss(-0.4, -0.9, n[2]) * 0.7);
      return [...mix(c, w, b ? 0 : ss(-0.465, -0.495, p[0]) * ss(0.6, 0.66, p[2])), 0.026];
    }
    if (b < 5) return [...mix(o, k, ss(0.4, 0.9, n[2]) * 0.5), 0.03];
    if (b === 5) {
      // La maschera: guance e gola chiare, una banda scura dall'occhio al muso.
      const band = ss(0.022, 0.01, Math.abs(p[2] - (0.945 - 0.42 * (p[0] - 0.56)))) * ss(0.5, 0.54, p[0]) * ss(0.2, 0.5, Math.abs(n[1]));
      return [...mix(w, k, band), 0.004 + 0.009 * ss(0.62, 0.48, p[0])];
    }
    if (TAIL(b)) return [...k, 0.02];
    return [...mix(o, k, ss(0.52, 0.38, p[2])), 0.004 + 0.02 * ss(0.3, 0.5, p[2])];
  },
};

const orso: Specie = {
  // La gobba sulle spalle è il punto più alto; la groppa è tonda e più bassa, la testa si porta in basso.
  spina: [[-0.5, 0.7], [-0.08, 0.75], [0.32, 0.76], [0.46, 0.78]], collo: [[0.58, 0.8], [0.7, 0.815]], naso: [1.01, 0.715],
  corpo: [[0, -0.5, 0.685, 0.258, -0.12, 0.72, 0.272], [1, -0.12, 0.715, 0.272, 0.28, 0.71, 0.28], [2, 0.2, 0.9, 0.18, 0.38, 0.855, 0.2], [3, 0.4, 0.79, 0.205, 0.57, 0.8, 0.178], [4, 0.56, 0.8, 0.175, 0.7, 0.81, 0.145]],
  testa: [[0.73, 0.815, 0.14, 0.8, 0.8, 0.12], [0.86, 0.775, 0.06, 0.993, 0.735, 0.04]], guance: [0.74, 0.07, 0.77, 0.1],
  ant: [[0.36, 0.155, 0.66, 0.155], [0.28, 0.18, 0.41, 0.108], [0.325, 0.165, 0.15, 0.08], [0.365, 0.165, 0.055, 0.062]],
  post: [[-0.48, 0.15, 0.64, 0.2], [-0.33, 0.18, 0.37, 0.125], [-0.475, 0.165, 0.12, 0.078], [-0.38, 0.165, 0.052, 0.06]], piede: 0.105, zoccoli: false,
  coda: [[-0.74, 0.76], [-0.765, 0.745], [-0.785, 0.725], [-0.8, 0.705], [-0.81, 0.69]], codaR: [0.038, 0.034, 0.03, 0.026, 0.016], codaViva: 0,
  occhio: [0.86, 0.805, 0.0165], nasoR: 0.032, orecchio: { at: [0.712, 0.1, 0.905], h: 0.092, w: 0.066, punta: 0.3, fuori: 0.62, pelo: 0.13, dietro: [0.38, 0.26, 0.17], dentro: [0.27, 0.185, 0.13] },
  muso: MUSO_ORSO, unghie,
  sy: 1.08, lungo: 0.82,
  colore(p, n, b) {
    if (b === 5) return facciaOrso(p);
    // Bruno, con le punte chiare sulla gobba e sul dorso, più scuro sotto e sulle zampe.
    const c = mix(mix([0.4, 0.275, 0.18], [0.56, 0.41, 0.27], ss(0.78, 1.05, p[2] + 0.1 * ss(0, 0.35, p[0])) * 0.7), [0.3, 0.2, 0.135], ss(-0.3, -0.9, n[2]) * 0.6);
    if (LEG(b)) return [...mix(c, [0.23, 0.155, 0.105], ss(0.52, 0.2, p[2])), 0.007 + 0.045 * ss(0.09, 0.42, p[2])];
    return [...c, 0.052];
  },
};

const cinghiale: Specie = {
  spina: [[-0.48, 0.62], [-0.1, 0.67], [0.3, 0.69], [0.43, 0.68]], collo: [[0.52, 0.66], [0.61, 0.64]], naso: [1.01, 0.41],
  corpo: [[0, -0.48, 0.6, 0.2, -0.1, 0.63, 0.225], [1, -0.1, 0.63, 0.225, 0.26, 0.63, 0.25], [2, 0.2, 0.74, 0.18, 0.42, 0.7, 0.18], [3, 0.4, 0.67, 0.19, 0.53, 0.65, 0.17], [4, 0.52, 0.65, 0.165, 0.62, 0.63, 0.145]],
  testa: [[0.62, 0.62, 0.142, 0.73, 0.56, 0.115], [0.74, 0.54, 0.1, 0.98, 0.42, 0.052]], guance: [0.68, 0.05, 0.54, 0.085],
  ant: [[0.32, 0.11, 0.54, 0.125], [0.26, 0.13, 0.36, 0.068], [0.295, 0.12, 0.17, 0.035], [0.31, 0.12, 0.028, 0.03]],
  post: [[-0.46, 0.11, 0.57, 0.155], [-0.34, 0.135, 0.36, 0.085], [-0.53, 0.12, 0.2, 0.036], [-0.47, 0.12, 0.028, 0.03]], piede: 0.032, zoccoli: true,
  coda: [[-0.67, 0.68], [-0.72, 0.62], [-0.735, 0.55], [-0.74, 0.48], [-0.745, 0.41]], codaR: [0.022, 0.018, 0.016, 0.018, 0.02], codaViva: 0.5,
  occhio: [0.765, 0.612, 0.0155], nasoR: 0.045, orecchio: { at: [0.6, 0.088, 0.74], h: 0.175, w: 0.062, punta: 0.8, fuori: 0.42, dietro: [0.18, 0.14, 0.115], dentro: [0.42, 0.32, 0.26] },
  corna: 'zanne', sy: 1.22, lungo: 0.828,
  colore(p, n, b) {
    const g: V3 = [0.37, 0.3, 0.245];
    const k: V3 = [0.17, 0.135, 0.115];
    if (b < 5) return [...mix(mix(g, k, ss(0.35, 0.95, n[2]) * 0.75), [0.5, 0.42, 0.34], ss(-0.4, -0.9, n[2]) * 0.4), 0.03 + 0.075 * ss(0.62, 0.97, n[2]) * ss(-0.3, 0.2, p[0])];
    // Muso scuro, una striscia chiara dall'angolo della bocca alla guancia, il grugno nudo.
    if (b === 5) return [...mix(mix(mix(g, k, ss(0.66, 0.84, p[0]) * 0.7), [0.52, 0.45, 0.37], ss(0.05, -0.55, n[2]) * ss(0.95, 0.8, p[0]) * 0.55), [0.5, 0.37, 0.32], ss(0.945, 0.985, p[0])), 0.004 + 0.04 * ss(0.87, 0.62, p[0])];
    if (TAIL(b)) return [...k, p[2] < 0.47 ? 0.04 : 0.01];
    return [...mix(g, k, ss(0.45, 0.25, p[2])), 0.005 + 0.025 * ss(0.2, 0.45, p[2])];
  },
};

const MUSO_LEPRE = ((): [V3, V3] => {
  const [x, z, a, b] = [0.172, 0.246, 0.262, 0.213];
  const l = Math.hypot(a - x, b - z);
  return [[x, 0, z], [(a - x) / l, 0, (b - z) / l]];
})();
const lepre: Specie = {
  spina: [[-0.15, 0.158], [-0.03, 0.186], [0.085, 0.166], [0.118, 0.184]], collo: [[0.146, 0.216], [0.172, 0.246]], naso: [0.262, 0.213],
  corpo: [[0, -0.148, 0.145, 0.069, -0.04, 0.17, 0.064], [1, -0.04, 0.166, 0.064, 0.075, 0.15, 0.056], [2, 0.075, 0.152, 0.052, 0.115, 0.178, 0.04], [3, 0.108, 0.175, 0.039, 0.145, 0.215, 0.0285], [4, 0.144, 0.213, 0.0285, 0.172, 0.243, 0.027]],
  testa: [[0.178, 0.245, 0.028, 0.205, 0.239, 0.027], [0.21, 0.235, 0.0245, 0.247, 0.219, 0.0165]], guance: [0.196, 0.01, 0.228, 0.019],
  // Zampe davanti lunghe e sottili; dietro, un piede che è quasi un quarto del corpo.
  ant: [[0.085, 0.027, 0.14, 0.033], [0.052, 0.031, 0.094, 0.0165], [0.074, 0.028, 0.036, 0.009], [0.086, 0.028, 0.0095, 0.0092]],
  post: [[-0.13, 0.034, 0.14, 0.055], [-0.04, 0.047, 0.09, 0.031], [-0.178, 0.037, 0.04, 0.0122], [-0.088, 0.037, 0.0105, 0.0112]], piede: 0.021, zoccoli: false,
  coda: [[-0.205, 0.172], [-0.217, 0.18], [-0.229, 0.19], [-0.238, 0.199], [-0.246, 0.205]], codaR: [0.015, 0.018, 0.019, 0.017, 0.01], codaViva: 0,
  occhio: [0.214, 0.243, 0.0088], nasoR: 0.0065, orecchio: { at: [0.17, 0.0125, 0.264], h: 0.13, w: 0.0225, punta: 0.75, fuori: 0.2, dietro: [0.5, 0.39, 0.28], dentro: [0.78, 0.63, 0.52], cima: [0.08, 0.065, 0.06], molli: true },
  muso: {
    nuca: MUSO_LEPRE[0], avanti: MUSO_LEPRE[1], taglio: 0.158,
    cranio: [
      [0.006, 0, 0.001, 0.0255, 0.036, 0, 0.005, 0.025, 0.014],
      [0.036, 0, 0.005, 0.024, 0.08, 0, -0.0008, 0.0138, 0.014],
      [0.026, 0.0085, -0.007, 0.0165, 0.052, 0.0065, -0.0065, 0.0135, 0.012],
      [0.034, 0.0125, 0.0145, 0.0085, 0.056, 0.0105, 0.011, 0.007, 0.01],
      [0.062, 0.0064, -0.006, 0.0115, 0.0825, 0.0054, -0.0062, 0.0094, 0.0035],
    ],
    mandibola: [
      [0.02, 0.008, -0.0165, 0.0125, 0.056, 0.004, -0.019, 0.0085, 0.01],
      [0.05, 0, -0.019, 0.0085, 0.0745, 0, -0.018, 0.006, 0.008],
    ],
    cardine: [0.014, -0.004], occhio: { u: 0.045, w: 0.0105, r: 0.0094, iride: [0.5, 0.32, 0.14], bordo: [0.1, 0.07, 0.06] },
    tartufo: [0.0912, 0.0016, 0.0084], mento: [0.93, 0.89, 0.82], testa: () => TESTA_LEPRE,
  },
  sy: 1.12, lungo: 0.734,
  colore(p, n, b) {
    // Il pelo è brizzolato: ogni ciuffo ha la punta nera e una fascia fulva. Sopra grigio-bruna, sui fianchi e sul petto rossiccia, sotto bianca.
    const f: V3 = [0.59, 0.445, 0.305];
    const w: V3 = [0.94, 0.91, 0.85];
    const ciuffo = 0.5 + 0.5 * Math.sin(p[0] * 190 + Math.sin(p[2] * 230 + p[1] * 170) * 2.1);
    const dorso = mix([0.5, 0.405, 0.3], [0.22, 0.175, 0.14], 0.18 + 0.55 * ciuffo * ciuffo);
    if (b < 3) return [...mix(mix(f, dorso, ss(-0.25, 0.35, n[2])), w, ss(-0.5, -0.9, n[2]) * ss(0.12, 0.06, p[0])), 0.013];
    if (b < 5) return [...mix(f, dorso, ss(0.15, 0.7, n[2] - 0.5 * n[0]) * 0.85), 0.0125];
    if (b === 5) return mantoTesta(lepre.muso!, p);
    if (TAIL(b)) return [...mix(w, [0.1, 0.08, 0.07], ss(0.2, 0.6, n[2] + 0.35 * n[0])), 0.013];
    const zampa = mix(f, [0.67, 0.54, 0.4], ss(0.08, 0.03, p[2]));
    // Dietro la coscia resta brizzolata, e l'interno è bianco.
    const coscia = b > 17 ? ss(0.09, 0.14, p[2]) * ss(-0.1, 0.4, n[2] + 0.4 * Math.abs(n[1])) * 0.7 : 0;
    return [...mix(mix(zampa, dorso, coscia), w, ss(0.3, 0.8, -n[1] * Math.sign(p[1])) * ss(0.03, 0.06, p[2]) * 0.8), 0.0032 + 0.009 * ss(0.04, 0.11, p[2])];
  },
};

const riccio: Specie = {
  spina: [[-0.06, 0.06], [-0.005, 0.072], [0.05, 0.06], [0.068, 0.057]], collo: [[0.082, 0.054], [0.094, 0.052]], naso: [0.152, 0.036],
  corpo: [[0, -0.06, 0.058, 0.047, -0.01, 0.065, 0.054], [1, -0.01, 0.065, 0.054, 0.045, 0.058, 0.045], [2, 0.045, 0.058, 0.043, 0.065, 0.055, 0.035], [3, 0.06, 0.054, 0.033, 0.08, 0.051, 0.027], [4, 0.08, 0.051, 0.025, 0.095, 0.049, 0.023]],
  testa: [[0.095, 0.049, 0.022, 0.11, 0.045, 0.018], [0.112, 0.043, 0.015, 0.145, 0.037, 0.0065]], guance: [0.1, 0.008, 0.045, 0.015],
  ant: [[0.05, 0.024, 0.05, 0.018], [0.038, 0.029, 0.032, 0.01], [0.045, 0.027, 0.014, 0.0068], [0.052, 0.027, 0.0065, 0.0062]],
  post: [[-0.055, 0.024, 0.05, 0.02], [-0.038, 0.031, 0.032, 0.011], [-0.06, 0.028, 0.015, 0.0068], [-0.045, 0.028, 0.0065, 0.0062]], piede: 0.012, zoccoli: false,
  coda: [[-0.1, 0.04], [-0.104, 0.038], [-0.108, 0.036], [-0.111, 0.034], [-0.114, 0.032]], codaR: [0.007, 0.006, 0.005, 0.005, 0.004], codaViva: 0,
  occhio: [0.117, 0.051, 0.0042], nasoR: 0.0062, orecchio: { at: [0.088, 0.018, 0.064], h: 0.018, w: 0.011, punta: 0.3, fuori: 0.6, dietro: [0.4, 0.3, 0.22], dentro: [0.6, 0.45, 0.36] },
  sy: 0.98, lungo: 0.797,
  colore(p, n, b) {
    const face: V3 = [0.6, 0.47, 0.34];
    // Gli aculei coprono il dorso fino alla fronte: lunghi, dritti, con la punta chiara.
    const back = b < 5 ? ss(-0.25, 0.1, n[2]) * ss(0.098, 0.084, p[0]) : TAIL(b) ? 0.4 : 0;
    return [...mix(face, [0.45, 0.36, 0.27], back), 0.005 * (1 - back) + 0.021 * back];
  },
};

const topo: Specie = {
  spina: [[-0.025, 0.022], [0, 0.027], [0.024, 0.022], [0.031, 0.023]], collo: [[0.037, 0.025], [0.043, 0.027]], naso: [0.071, 0.02],
  corpo: [[0, -0.027, 0.021, 0.0165, -0.002, 0.024, 0.017], [1, -0.002, 0.024, 0.017, 0.02, 0.021, 0.0135], [2, 0.02, 0.021, 0.0132, 0.03, 0.023, 0.011], [3, 0.028, 0.0225, 0.0108, 0.036, 0.025, 0.0095], [4, 0.036, 0.025, 0.0095, 0.044, 0.0265, 0.0095]],
  testa: [[0.045, 0.0265, 0.0097, 0.05, 0.025, 0.0085], [0.051, 0.024, 0.007, 0.067, 0.0205, 0.0032]], guance: [0.047, 0.003, 0.0235, 0.0066],
  ant: [[0.021, 0.008, 0.017, 0.007], [0.015, 0.0095, 0.0105, 0.0036], [0.018, 0.0085, 0.0045, 0.0021], [0.0205, 0.0085, 0.002, 0.0019]],
  post: [[-0.024, 0.009, 0.019, 0.0105], [-0.013, 0.012, 0.011, 0.0055], [-0.028, 0.0095, 0.0055, 0.0023], [-0.018, 0.0095, 0.002, 0.002]], piede: 0.004, zoccoli: false,
  coda: [[-0.043, 0.016], [-0.058, 0.01], [-0.076, 0.006], [-0.095, 0.006], [-0.114, 0.009]], codaR: [0.0026, 0.0021, 0.0018, 0.0016, 0.0013], codaViva: 1,
  occhio: [0.0535, 0.0292, 0.0028], nasoR: 0.0019, orecchio: { at: [0.042, 0.0075, 0.034], h: 0.015, w: 0.0085, punta: 0.3, fuori: 0.6, dietro: [0.58, 0.42, 0.3], dentro: [0.88, 0.66, 0.58] },
  sy: 1.02, lungo: 0.695,
  colore(p, n, b) {
    const o: V3 = [0.6, 0.42, 0.26];
    const w: V3 = [0.95, 0.92, 0.87];
    if (b < 5) return [...mix(o, w, ss(-0.25, -0.65, n[2])), 0.0032];
    if (b === 5) return [...mix(o, w, ss(0.0225, 0.0205, p[2])), 0.0006 + 0.0016 * ss(0.06, 0.05, p[0])];
    if (TAIL(b)) return [0.66, 0.5, 0.42, 0];
    return [...mix(o, [0.88, 0.7, 0.6], ss(0.009, 0.005, p[2])), 0.0018 * ss(0.005, 0.012, p[2])];
  },
};

const marmotta: Specie = {
  spina: [[-0.14, 0.1], [-0.01, 0.12], [0.1, 0.11], [0.135, 0.122]], collo: [[0.165, 0.14], [0.19, 0.155]], naso: [0.277, 0.14],
  corpo: [[0, -0.14, 0.1, 0.082, -0.02, 0.11, 0.084], [1, -0.02, 0.11, 0.084, 0.09, 0.1, 0.07], [2, 0.09, 0.105, 0.068, 0.13, 0.12, 0.058], [3, 0.12, 0.115, 0.057, 0.16, 0.138, 0.048], [4, 0.16, 0.138, 0.046, 0.192, 0.155, 0.042]],
  testa: [[0.195, 0.155, 0.042, 0.215, 0.152, 0.038], [0.218, 0.148, 0.032, 0.262, 0.14, 0.022]], guance: [0.205, 0.018, 0.142, 0.03],
  ant: [[0.1, 0.042, 0.085, 0.038], [0.075, 0.05, 0.055, 0.022], [0.09, 0.045, 0.024, 0.015], [0.105, 0.045, 0.013, 0.0125]],
  post: [[-0.13, 0.045, 0.09, 0.055], [-0.085, 0.06, 0.055, 0.03], [-0.135, 0.05, 0.028, 0.016], [-0.1, 0.05, 0.013, 0.0135]], piede: 0.02, zoccoli: false,
  coda: [[-0.215, 0.085], [-0.25, 0.07], [-0.285, 0.055], [-0.32, 0.045], [-0.35, 0.04]], codaR: [0.022, 0.026, 0.026, 0.022, 0.012], codaViva: 0.6,
  occhio: [0.226, 0.166, 0.0072], nasoR: 0.0105, orecchio: { at: [0.185, 0.032, 0.188], h: 0.024, w: 0.016, punta: 0.3, fuori: 0.7, dietro: [0.45, 0.35, 0.24], dentro: [0.62, 0.5, 0.38] },
  sy: 0.98, lungo: 0.78,
  colore(p, n, b) {
    const o: V3 = [0.6, 0.47, 0.31];
    if (b < 5) return [...mix(mix(o, [0.42, 0.34, 0.25], ss(0.4, 0.95, n[2]) * 0.6), [0.72, 0.52, 0.3], ss(-0.2, -0.8, n[2])), 0.02];
    if (b === 5) return [...mix([0.4, 0.34, 0.28], [0.78, 0.7, 0.6], ss(0.235, 0.255, p[0])), 0.003 + 0.01 * ss(0.25, 0.2, p[0])];
    if (TAIL(b)) return [...mix([0.45, 0.33, 0.2], [0.14, 0.11, 0.09], ss(-0.28, -0.33, p[0])), 0.022];
    return [...o, 0.006 + 0.01 * ss(0.03, 0.08, p[2])];
  },
};

const scoiattolo: Specie = {
  spina: [[-0.055, 0.05], [-0.005, 0.062], [0.045, 0.055], [0.058, 0.06]], collo: [[0.07, 0.07], [0.082, 0.078]], naso: [0.123, 0.07],
  corpo: [[0, -0.055, 0.048, 0.031, -0.008, 0.055, 0.03], [1, -0.008, 0.055, 0.03, 0.04, 0.05, 0.025], [2, 0.04, 0.05, 0.025, 0.055, 0.058, 0.021], [3, 0.052, 0.056, 0.021, 0.068, 0.069, 0.017], [4, 0.068, 0.069, 0.017, 0.084, 0.078, 0.017]],
  testa: [[0.085, 0.078, 0.0175, 0.095, 0.076, 0.0155], [0.096, 0.074, 0.012, 0.116, 0.0705, 0.0065]], guance: [0.089, 0.006, 0.072, 0.0115],
  ant: [[0.042, 0.015, 0.043, 0.013], [0.03, 0.018, 0.027, 0.0068], [0.037, 0.016, 0.011, 0.0041], [0.044, 0.016, 0.0045, 0.0038]],
  post: [[-0.052, 0.017, 0.045, 0.022], [-0.025, 0.023, 0.029, 0.0115], [-0.062, 0.018, 0.013, 0.0048], [-0.038, 0.018, 0.0045, 0.0042]], piede: 0.008, zoccoli: false,
  coda: [[-0.082, 0.05], [-0.11, 0.06], [-0.13, 0.095], [-0.135, 0.135], [-0.16, 0.16]], codaR: [0.009, 0.015, 0.018, 0.016, 0.006], codaViva: 2,
  occhio: [0.098, 0.083, 0.0042], nasoR: 0.0032, orecchio: { at: [0.08, 0.0095, 0.092], h: 0.028, w: 0.0085, punta: 1, fuori: 0.3, dietro: [0.55, 0.25, 0.1], dentro: [0.8, 0.55, 0.4], cima: [0.3, 0.13, 0.07] },
  sy: 1.05, lungo: 0.766,
  colore(p, n, b) {
    const o: V3 = [0.66, 0.34, 0.15];
    const w: V3 = [0.96, 0.92, 0.85];
    if (b < 5) return [...mix(o, w, ss(-0.25, -0.65, n[2] - 0.35 * Math.max(0, n[0]))), 0.0065];
    if (b === 5) return [...mix(o, w, ss(0.069, 0.066, p[2])), 0.001 + 0.0028 * ss(0.11, 0.09, p[0])];
    if (TAIL(b)) return [...mix(o, [0.45, 0.2, 0.09], ss(0.06, 0.14, p[2])), 0.024];
    return [...o, 0.0015 + 0.004 * ss(0.012, 0.03, p[2])];
  },
};

export const SPECIE: Partial<Record<Beast, Specie>> = { volpe, lupo, capriolo, camoscio, orso, cinghiale, lepre, riccio, topo, marmotta, scoiattolo };
/** Lunghezza del modello dal posteriore al naso. */
export const lunghezza = (s: Specie): number => s.naso[0] - (s.corpo[0][1] - s.corpo[0][3]);
