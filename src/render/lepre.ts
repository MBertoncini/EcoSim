import { C, drift, glance, type Habit, type Moto } from './moto.ts';
import { LABBRO, LINGUA, MANDIBOLA, PUNTA, dentro, due, fuori, strumenti, uno, type Faccia, type Figlia, type Muso, type Testa } from './muso.ts';
import { add, cross, dot, mad, mix, mul, norm, sub, type Segmento } from './pelle3d.ts';
import type { Smorfia } from './smorfie.ts';
import type { Peli, V3 } from './specie3d.ts';

/**
 * La lepre da vicino: labbro spaccato, incisivi, lingua, naso che freme, occhi d'ambra, vibrisse; e i suoi modi.
 * Pose e ritmi vengono dai filmati di lepri vere: il naso si alza e si abbassa quattro o cinque volte al secondo,
 * mastica di lato tre volte al secondo, si lava con due zampe e si tira giù un orecchio alla volta.
 * Come in `muso.ts`: u in avanti dalla nuca, v a sinistra, w in alto, in metri.
 */
const TAU = Math.PI * 2;
const LATI = [1, -1];
const sat = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Sale tra `a` e `b`, scende tra `c` e `d`. */
const arco = (t: number, a: number, b: number, c: number, d: number): number => ss(a, b, t) * ss(d, c, t);

const BIANCO: V3 = [0.93, 0.89, 0.82];
const CREMA: V3 = [0.79, 0.68, 0.53];
const SCURO: V3 = [0.1, 0.07, 0.06];
const ROSA: V3 = [0.72, 0.42, 0.4];
const PALATO: V3 = [0.6, 0.33, 0.32];
const GOLA: V3 = [0.26, 0.11, 0.11];
const AVORIO: V3 = [0.96, 0.92, 0.8];
const LINGUA_ROSA: V3 = [0.88, 0.52, 0.52];

function ossa(m: Muso): Segmento[] {
  const f = (u: number, w: number): V3 => fuori(m, u, 0, w);
  return [[f(...m.cardine), f(0.08, -0.02)], [f(0.045, -0.0165), f(0.066, -0.016)], [f(0.066, -0.016), f(0.08, -0.0155)], [f(0.066, 0), f(0.094, 0)]];
}

/** Il manto della testa: brizzolata sopra, guance chiare, un anello di crema attorno all'occhio, labbra e mento bianchi. */
export function mantoTesta(m: Muso, p: V3): Peli {
  const [u, v, w] = dentro(m, p);
  const macchia = 0.5 + 0.5 * Math.sin(u * 410 + Math.sin(w * 520 + v * 300) * 1.9);
  let c = mix([0.485, 0.385, 0.285], [0.23, 0.18, 0.145], (0.25 + 0.5 * macchia) * ss(0.002, 0.018, w));
  // Il fianco del muso è fulvo e grigio, la guancia più chiara.
  c = mix(c, [0.56, 0.445, 0.32], ss(0.014, -0.002, w) * 0.85);
  c = mix(c, [0.7, 0.59, 0.45], ss(-0.004, -0.016, w) * 0.8);
  const e = Math.hypot((u - m.occhio.u) * 0.85, w - m.occhio.w) / m.occhio.r;
  c = mix(c, CREMA, ss(1.6, 1.15, e) * ss(0.012, 0.018, Math.abs(v)) * 0.7);
  c = mix(c, BIANCO, Math.max(ss(-0.018, -0.026, w), ss(0.066, 0.078, u) * ss(0, -0.006, w)));
  return [...c, (0.0022 + 0.0065 * ss(0.05, 0.005, u)) * (0.35 + 0.65 * ss(1.1, 1.8, e))];
}

const labbro = (m: Muso, p: V3): number => {
  const [u, , w] = dentro(m, p);
  return ss(0.007, -0.004, w) * ss(0.06, 0.074, u);
};
function orlo(m: Muso, p: V3, n: V3, c: Peli): Peli {
  const [u, v, w] = dentro(m, p);
  const giu = -dot(n, [-m.avanti[2], 0, m.avanti[0]]);
  const bocca = ss(0.03, 0.042, u) * ss(-0.009, -0.013, w);
  const rosa = bocca * ss(0.72, 0.9, giu) * ss(0.0105, 0.0075, Math.abs(v)) * ss(0.088, 0.083, u);
  // Il labbro è spaccato in due, dal naso alla bocca.
  const taglio = ss(0.0016, 0.0004, Math.abs(v)) * ss(0.078, 0.084, u) * ss(0, -0.004, w) * 0.75;
  const q = mix(mix([c[0], c[1], c[2]], [0.36, 0.23, 0.2], taglio), PALATO, rosa);
  return [...q, c[3] * (1 - Math.max(rosa, taglio))];
}
const mento = (m: Muso) => (p: V3, n: V3): Peli => {
  const [u, v] = dentro(m, p);
  const su = dot(n, [-m.avanti[2], 0, m.avanti[0]]);
  const rosa = ss(0.55, 0.8, su) * ss(0.0095, 0.006, Math.abs(v)) * ss(0.03, 0.04, u);
  // Verso la gola torna del colore della guancia.
  const pelo = mix([0.66, 0.545, 0.41], BIANCO, Math.max(ss(0.05, 0.068, u), ss(-0.45, -0.9, su) * 0.8));
  return [...mix(pelo, PALATO, rosa), (0.0022 + 0.004 * ss(0.05, 0.02, u)) * (1 - rosa)];
};

const faccia: Testa['faccia'] = (m, vert, tri, base, sdf) => {
  const verso = (d: V3): V3 => sub(fuori(m, ...d), m.nuca);
  const { foglio, palla } = strumenti(vert, tri, base);

  // ---- occhi: grandi, sporgenti, ai lati della testa; ambra attorno a una pupilla tonda
  const e = m.occhio;
  const po = fuori(m, e.u, 0, e.w);
  let y = 0.05;
  while (y > 0 && sdf(po[0], y, po[2]) > 0) y -= 0.0003;
  for (const q of LATI) {
    const g = verso(norm([0.3, 0.93 * q, 0.14]));
    const lungo = verso(norm([0.95, -0.25 * q, -0.16]));
    const t1 = norm(mad(lungo, g, -dot(lungo, g)));
    const alto = mul(cross(g, t1), q);
    const su = alto[2] < 0 ? mul(alto, -1) : alto;
    const c = mad([po[0], y * q, po[2]], g, -e.r * 0.56);
    palla(c, g, 0, 2, (N) => mul(N, e.r), (ang) => (ang < 0.52 ? SCURO : mix(mix(e.iride, mul(e.iride, 1.3), ss(0.6, 0.78, ang)), mul(e.iride, 0.25), Math.max(ss(0.8, 0.96, ang), ss(0.6, 0.52, ang)))), 1.2, 22, 24, uno(5), e.r);
    // A occhio chiuso resta la palpebra, con la sua riga di ciglia.
    palla(mad(c, g, e.r * 0.12), g, 0, 1.7, (N) => add(add(mul(t1, dot(N, t1) * e.r * 1.1), mul(su, dot(N, su) * e.r * 0.92)), mul(g, dot(N, g) * e.r * 0.7)), (_a, N) => mix([0.66, 0.53, 0.38], SCURO, ss(0.2, 0.06, Math.abs(dot(N, su) + 0.28 - 0.3 * dot(N, t1) ** 2))), 3, 20, 12);
    // L'anello: orlo scuro contro l'occhio, poi pelo chiaro.
    foglio(28, 5, (i, j) => {
      const a = i * TAU;
      const r = e.r * lerp(0.74, 1.26, j);
      return mad(mad(mad(c, t1, Math.cos(a) * r * 1.1), su, Math.sin(a) * r * (Math.sin(a) > 0 ? 0.92 : 0.98)), g, e.r * (0.7 + 0.08 * Math.sin(j * Math.PI) - 0.5 * j * j));
    }, (_i, j) => mix(mix(SCURO, CREMA, ss(0.2, 0.5, j)), [0.6, 0.48, 0.35], ss(0.65, 1, j)), 3, () => uno(5), () => g);
    // La palpebra di sopra taglia appena il cerchio.
    palla(c, norm(mad(su, g, 0.1)), 0, 0.86, (N) => mul(N, e.r * 1.05), () => [0.4, 0.29, 0.2], 3, 18, 6);
  }

  // ---- naso: una Y di pelle scura. Le narici sono fessure, e le pieghe di sopra le aprono e le chiudono
  const [nu, nw, nr] = m.tartufo;
  const riga = (a: number, b: number, a0: number, b0: number, a1: number, b1: number): number => {
    const [x, z] = [a1 - a0, b1 - b0];
    const t = sat(((a - a0) * x + (b - b0) * z) / (x * x + z * z));
    return Math.hypot(a - a0 - x * t, b - b0 - z * t);
  };
  palla(fuori(m, nu, 0, nw), verso([1, 0, 0]), 0, 2, (N) => {
    const d = dentro(m, add(m.nuca, N));
    const k = nr * (1 - 0.14 * ss(0.22, 0.06, riga(Math.abs(d[1]), d[2], 0.12, -0.25, 0.72, 0.18)));
    return verso([d[0] * k * 0.7, d[1] * k * 1.1, d[2] * k * 0.85]);
  }, (_a, N) => {
    const d = dentro(m, add(m.nuca, N));
    const narice = riga(Math.abs(d[1]), d[2], 0.14, -0.22, 0.74, 0.2);
    const solco = riga(d[1], d[2], 0, -0.2, 0, -1);
    let c = mix([0.52, 0.41, 0.31], [0.42, 0.27, 0.24], Math.max(ss(0.5, 0.25, narice), ss(0.25, 0.1, solco)));
    c = mix(c, [0.06, 0.035, 0.035], Math.max(ss(0.2, 0.1, narice), ss(0.11, 0.04, solco) * 0.8));
    return mix(c, BIANCO, ss(-0.45, -0.75, d[2]) * ss(0.12, 0.25, Math.abs(d[1])));
  }, 3, 30, 20, due(5, LABBRO, 0.45));
  for (const q of LATI) palla(fuori(m, nu + nr * 0.4, nr * 0.46 * q, nw + nr * 0.33), verso(norm([0.9, 0.3 * q, 0])), 0, 2.2, (N) => {
    const d = dentro(m, add(m.nuca, N));
    // Una virgola: bassa verso il centro, alta verso fuori.
    return verso([d[0] * nr * 0.26, d[1] * nr * 0.42, d[2] * nr * 0.2 + d[1] * q * nr * 0.15]);
  }, (_a, N) => mix([0.5, 0.36, 0.3], [0.56, 0.44, 0.33], ss(-0.2, 0.7, N[2])), 3, 14, 8, due(5, LABBRO, 0.8));

  // ---- denti: due incisivi grandi sopra e due sotto, a scalpello; in fondo i molari, dopo un lungo vuoto
  const lama = (a: V3, d: V3, l: number, largo: number, spesso: number, curva: number, osso: number, solco: boolean): void => {
    const asse = norm(d);
    foglio(12, 6, (i, j) => {
      const g = i * TAU;
      const [cc, s] = [Math.cos(g), Math.sin(g)];
      const k = j > 0.98 ? 0.2 : 1;
      const p = mad(mad(a, asse, l * j), [-1, 0, 0], curva * l * j * j);
      return fuori(m, p[0] + Math.sign(cc) * Math.sqrt(Math.abs(cc)) * spesso * k, p[1] + Math.sign(s) * Math.sqrt(Math.abs(s)) * largo * (0.94 + 0.1 * j), p[2]);
    }, (i, j) => {
      const c = mix(ROSA, AVORIO, ss(0.02, 0.2, j));
      return solco ? mix(c, [0.72, 0.62, 0.45], ss(0.35, 0.05, Math.abs(Math.sin(i * TAU))) * (Math.cos(i * TAU) > 0 ? 0.6 : 0)) : c;
    }, 2, () => uno(osso), (p, _i, j) => sub(p, fuori(m, ...mad(a, asse, l * j))));
  };
  for (const q of LATI) {
    lama([0.0815, 0.00205 * q, -0.0076], [0.12, 0, -1], 0.0112, 0.00185, 0.0012, 0.28, 5, true);
    lama([0.076, 0.00185 * q, -0.021], [0.22, 0, 1], 0.0095, 0.0016, 0.0011, 0.1, MANDIBOLA, false);
    for (let i = 0; i < 4; i++) {
      lama([0.031 + i * 0.0056, 0.0078 * q, -0.015], [0, 0, -1], 0.0065, 0.0021, 0.0024, 0, 5, false);
      lama([0.032 + i * 0.0056, 0.0066 * q, -0.0185], [0, 0, 1], 0.0062, 0.0019, 0.0024, 0, MANDIBOLA, false);
    }
  }

  // ---- lingua: stretta, con la punta tonda
  foglio(12, 16, (i, j) => {
    const g = i * TAU;
    const [c, s] = [Math.cos(g), Math.sin(g)];
    const largo = 0.0056 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (j - 0.76) / 0.24), 2.2)));
    return fuori(m, lerp(0.03, 0.0785, j), c * largo, -0.0158 + s * 0.0017 * (j > 0.97 ? 0.3 : 1) - (s > 0 ? 0.0008 * (1 - c * c) : 0));
  }, (_i, j) => mix([0.6, 0.3, 0.31], LINGUA_ROSA, ss(0.1, 0.6, j)), 2, (_i, j) => {
    const u = lerp(0.03, 0.0785, j);
    return u < 0.055 ? due(MANDIBOLA, LINGUA, ss(0.036, 0.052, u)) : due(LINGUA, PUNTA, ss(0.058, 0.072, u));
  }, (_p, i) => verso([0, Math.cos(i * TAU), Math.sin(i * TAU)]));

  // ---- le guance e il fondo della bocca, tesi tra il cranio e la mandibola: la bocca della lepre è piccola
  foglio(22, 6, (i, j) => {
    const a = (i - 0.5) * Math.PI;
    const k = Math.abs(Math.sin(a));
    return fuori(m, 0.03 + 0.034 * Math.pow(k, 2.4), Math.sin(a) * lerp(0.0135, 0.0095, k ** 4), lerp(-0.01, -0.0245, j));
  }, (i) => mix(GOLA, [0.5, 0.28, 0.25], ss(0.3, 0.5, Math.abs(i - 0.5))), 3, (_i, j) => due(5, MANDIBOLA, j), (p) => sub(fuori(m, 0.09, 0, -0.018), p));

  // ---- vibrisse: chiare, lunghe, in tre file; seguono il labbro
  for (const q of LATI) for (let f = 0; f < 3; f++) for (let k = 0; k < 4; k++) {
    const da: V3 = [0.083 - k * 0.0038, (0.0105 + k * 0.0011) * q, -0.0015 - f * 0.0034];
    const d = norm([-0.35 - 0.12 * k + 0.1 * f, (0.95 - 0.05 * k) * q, 0.24 - f * 0.24 + 0.04 * k]);
    const l = 0.026 + 0.0065 * k - 0.003 * f;
    const n1 = norm(cross(d, [0, 0, 1]));
    const n2 = cross(d, n1);
    foglio(3, 5, (i, j) => {
      const r = 0.00022 * (1 - 0.8 * j);
      return fuori(m, ...add(mad(mad(da, d, l * j), [-0.3, 0, -1], l * 0.22 * j * j), add(mul(n1, Math.cos(i * TAU) * r), mul(n2, Math.sin(i * TAU) * r))));
    }, (_i, j) => mix([0.72, 0.62, 0.5], [0.95, 0.93, 0.88], ss(0, 0.4, j)), 3, () => uno(LABBRO), (_p, i) => verso(add(mul(n1, Math.cos(i * TAU)), mul(n2, Math.sin(i * TAU)))));
  }
};

function muovi(m: Muso, f: Faccia, vivo: number, figlia: Figlia): void {
  const apre = Math.max(0, Math.min(1.05, f.apre.x));
  const via = sat(f.lingua.x) * sat(apre * 8);
  const punta = Math.max(-1.2, Math.min(1.2, f.punta.x)) * sat(apre * 8);
  const naso = sat(f.naso) * vivo;
  // Il labbro spaccato sale e scopre gli incisivi quando morde o sbadiglia.
  const arriccia = Math.max(sat(f.ringhio.x), 0.75 * sat(apre * 1.3)) * vivo;
  figlia(MANDIBOLA, 5, m.cardine[0], m.cardine[1], apre * 0.62 - 0.05 * (1 - sat(apre * 5)), f.storta * 0.075);
  figlia(LABBRO, 5, 0.066, 0, -0.045 * naso - 0.03 * arriccia, 0, 1, [-0.0005 * naso - 0.001 * arriccia, 0.0012 * naso + 0.0034 * arriccia]);
  figlia(LINGUA, MANDIBOLA, 0.045, -0.0165, -0.22 * via - 0.25 * Math.max(0, punta) * via, f.lato.x * 0.25 * via, 1 + 0.35 * via, [0.006 * via, 0.0035 * via]);
  figlia(PUNTA, LINGUA, 0.066, -0.016, punta > 0 ? -1.2 * punta : 0.7 * via * (0.4 - punta), f.lato.x * 0.3 * via, 1 + 0.35 * via);
}

/** Dove sta chi si lava il muso: prima si lecca le zampe, poi le passa sulla faccia, poi si tira giù un orecchio. */
interface Lavaggio {
  lecca: number;
  viso: number;
  /** Quale orecchio, e quanto lo tiene. */
  orecchio: 0 | 1;
  tiene: number;
  /** Dove sono le zampe lungo la strada, 0..1. */
  corsa: number;
}
export function lavaggio(m: Moto): Lavaggio {
  const giro = m.since / 7;
  const c = giro % 1;
  const lecca = arco(c, 0, 0.03, 0.12, 0.16) + arco(c, 0.44, 0.48, 0.54, 0.58);
  const viso = arco(c, 0.12, 0.17, 0.42, 0.46);
  const tiene = arco(c, 0.55, 0.63, 0.92, 0.99);
  return { lecca, viso, orecchio: (Math.floor(giro) + m.a.id) % 2 ? 1 : 0, tiene, corsa: (m.t * (tiene > 0.1 ? 0.95 : 1.9)) % 1 };
}

export function smorfiaLepre(m: Moto): Smorfia {
  const { a, t, act, go } = m;
  const id = a.id;
  const s: Smorfia = { apre: 0, ringhio: 0, lingua: 0, punta: 0, lato: 0, orecchie: [{ dietro: 0, fuori: 0, gira: 0 }, { dietro: 0, fuori: 0, gira: 0 }], piega: 0, alza: 0, occhi: 0, naso: 0, storta: 0 };
  const morto = sat(m.pose[C.dead]);
  if (morto > 0.05) {
    s.apre = 0.14 * morto;
    s.lingua = 0.3 * morto;
    s.punta = -0.3;
    for (const o of s.orecchie) [o.dietro, o.fuori] = [1.35, 0.25];
    return s;
  }
  const orecchie = (dietro: number, fuori = 0, gira = 0): void => {
    for (const o of s.orecchie) [o.dietro, o.fuori, o.gira] = [dietro, fuori, gira];
  };
  /** Ognuna segue il suo rumore: si volta, a volte si abbassa, mentre l'altra resta su. */
  const ascolta = (k: number, ritmo = 0.4): void => s.orecchie.forEach((o, i) => {
    const g = glance(id * 3 + i * 17, t * ritmo + i * 0.43);
    const h = glance(id * 5 + i * 29, t * ritmo * 0.7 + i * 0.3);
    o.gira += k * g * 0.85;
    o.dietro += k * Math.max(0, h - 0.15) * 0.75;
    o.fuori += k * Math.max(0, g) * 0.14;
  });
  /** Mastica: la mandibola gira di lato e torna, tre volte al secondo. */
  const mastica = (k: number): void => {
    const f = t * TAU * 3.1 + id;
    s.apre = Math.max(s.apre, k * (0.1 + 0.1 * Math.sin(f)));
    s.storta = k * Math.cos(f) * (Math.sin(t * 0.21 + id) > 0 ? 1 : -1);
  };
  const sbadiglio = (k: number): void => {
    s.apre = Math.max(s.apre, k);
    s.ringhio = Math.max(s.ringhio, k);
    s.lingua = Math.max(s.lingua, 0.3 * k);
    s.punta += 0.5 * k;
    s.occhi = Math.max(s.occhi, sat(k * 1.7 - 0.5));
    s.alza += 0.35 * k;
    for (const o of s.orecchie) o.dietro = lerp(o.dietro, 1.25, k);
  };
  const lecca = (k: number): void => {
    s.apre = Math.max(s.apre, 0.2 * k);
    s.lingua = Math.max(s.lingua, 0.8 * k);
    s.punta += 0.9 * k;
  };
  const veloce = go * m.gait[2];
  const balzi = go * (m.gait[0] + m.gait[1] + m.gait[3]);
  /** Quanto lavora il naso: a tratti, di più quando è incuriosita. */
  let naso = 0.45 + 0.55 * sat(0.5 + drift(id + 31, t * 0.6));

  switch (act) {
    case 'bruca':
    case 'sgranocchia': {
      const spell = (t * 0.13 + id * 0.271) % 1;
      const morde = (t * 1.15 + id) % 1;
      if (act === 'bruca' && spell <= 0.76) {
        // Afferra il filo con le labbra, lo taglia con gli incisivi e intanto lo macina.
        const k = arco(morde, 0, 0.08, 0.14, 0.24);
        mastica(0.8);
        s.apre = Math.max(s.apre, 0.36 * k);
        s.ringhio = 0.8 * k;
        orecchie(0.5, 0.05);
        ascolta(0.9);
      } else {
        // A testa alta la mandibola non si ferma, e le orecchie fanno la guardia.
        mastica(1);
        orecchie(0.05);
        ascolta(0.7);
      }
      break;
    }
    case 'strappa':
      mastica(1);
      orecchie(0.5);
      break;
    case 'beve': {
      const c = Math.sin(t * TAU * 3.4);
      s.apre = 0.2 + 0.06 * c;
      s.lingua = 0.5 + 0.4 * c;
      s.punta = -0.5 - 0.3 * c;
      orecchie(0.35);
      ascolta(0.8);
      naso *= 0.4;
      break;
    }
    case 'lava':
    case 'pulisce':
    case 'lecca':
    case 'cura': {
      const g = lavaggio(m);
      const k = act === 'lava' ? Math.max(g.lecca, g.tiene * 0.7) : 1;
      const colpo = Math.max(0, Math.sin(t * TAU * 3.6)) * k;
      s.apre = 0.06 * k + 0.16 * colpo;
      s.lingua = 0.75 * colpo;
      s.punta = 0.25;
      s.occhi = act === 'lava' ? 0.85 * g.viso : 0.3;
      orecchie(0.75, 0.1);
      ascolta(0.3);
      if (act === 'lava' && g.tiene > 0) {
        // L'orecchio piegato in avanti, tra le zampe.
        const o = s.orecchie[g.orecchio];
        o.dietro = lerp(o.dietro, -1.55, g.tiene);
        o.fuori = lerp(o.fuori, 0.35, g.tiene);
        o.gira = lerp(o.gira, 0, g.tiene);
        s.piega = (g.orecchio ? 1 : -1) * -0.3 * g.tiene;
      }
      naso *= 0.5;
      break;
    }
    case 'orecchio':
      s.occhi = 0.6;
      orecchie(0.8, 0.2);
      s.orecchie[1].dietro = 1.1 + 0.25 * Math.sin(t * 27);
      break;
    case 'stira': {
      const c = (m.since % 5) / 5;
      orecchie(0.7);
      sbadiglio(arco(c, 0.5, 0.64, 0.76, 0.88));
      break;
    }
    case 'fugge':
      // In corsa piena le orecchie stanno indietro, basse; una sola si gira a sentire quanto è vicino chi la segue.
      orecchie(0.55 + 0.6 * veloce, 0.02);
      s.orecchie[id % 2].gira = 1.1 * Math.max(0, glance(id, t * 0.9));
      s.apre = 0.03 * veloce;
      naso = 0;
      break;
    case 'gela':
      // Schiacciata a terra, orecchie sul dorso, e anche il naso si ferma.
      orecchie(1.62, 0.02);
      naso = 0;
      break;
    case 'manca':
      orecchie(1.2, 0.1);
      break;
    case 'cozza':
    case 'pugni':
      // Le orecchie si tolgono di mezzo: nella zuffa volano ciuffi di pelo.
      orecchie(0.95 + 0.2 * Math.sin(t * 7 + id), 0.18);
      s.apre = 0.1 + 0.1 * Math.max(0, Math.sin(t * 5 + id));
      s.ringhio = 0.5;
      break;
    case 'corteggia':
    case 'accoppia':
      orecchie(a.female ? 1 : 0.4, 0.08);
      break;
    case 'dorme':
      // Nel covo le orecchie stanno stese sul dorso; un occhio veglia, il naso ogni tanto fiuta.
      orecchie(1.5, 0.03);
      if (m.since % 9 > 7.6) s.orecchie[id % 2].dietro = 1.15;
      naso = 0.5 * arco((t * 0.11 + id * 0.3) % 1, 0.4, 0.45, 0.7, 0.8);
      break;
    case 'allerta':
    case 'sentinella':
      // Dritte come antenne, puntate avanti, e poi una alla volta di lato.
      orecchie(-0.1, -0.03);
      ascolta(0.5, 0.75);
      naso = 1;
      break;
    case 'gioca':
      orecchie(0.4 + 0.3 * drift(id, t * 1.5), 0.12);
      break;
    case 'ansima':
      s.apre = 0.14 + 0.05 * Math.sin(t * 17);
      orecchie(0.65, 0.1);
      break;
    default: {
      orecchie(0.32 + 0.12 * balzi + 0.7 * veloce);
      ascolta(1 - 0.6 * balzi - 0.4 * veloce);
      const c = (t * 0.041 + id * 0.37) % 1;
      if (go < 0.2 && a.fear < 0.2) {
        // Due colpi di lingua sul naso, ogni tanto uno sbadiglio.
        lecca(arco(c, 0.5, 0.508, 0.512, 0.522) + arco(c, 0.53, 0.538, 0.542, 0.552));
        sbadiglio(arco(c, 0.1, 0.13, 0.15, 0.17));
      }
    }
  }
  if (act === 'fiuta') naso = 1;
  if (m.shot === 'risveglio') sbadiglio(arco(m.part('risveglio'), 0.25, 0.5, 0.65, 0.85));
  if (m.shot === 'scrollata') orecchie(0.6 + 0.8 * Math.sin(t * 34) * m.blow('scrollata'), 0.3);
  if (a.fear > 0.6 && act !== 'fugge' && act !== 'gela' && act !== 'dorme') for (const o of s.orecchie) o.dietro = Math.max(o.dietro, 0.9);
  if (a.ferite > 0.4) for (const o of s.orecchie) o.dietro = Math.max(o.dietro, 0.9);
  // La bocca aperta o la lingua fuori fermano il naso.
  s.naso = naso * (1 - 0.7 * sat(s.lingua * 2)) * (0.5 - 0.5 * Math.cos(t * TAU * 4.6 + id));
  return s;
}

/** La posa: che cosa cambia rispetto agli altri animali. Si chiama dopo quella comune. */
export function postureLepre(m: Moto, h: Habit): void {
  const w = m.want;
  const q = m.quick;
  const { a, t, act, go } = m;
  const id = a.id;
  const fermo = 1 - go;
  if (m.shot) return;
  switch (act) {
    case 'niente':
    case 'attende': {
      // Accovacciata sui garretti, zampe davanti dritte e testa alta; ogni tanto si raccoglie a palla.
      const palla = ss(0.62, 0.7, (t * 0.031 + id * 0.41) % 1) * fermo;
      w[C.sit] = fermo * (1 - 0.35 * palla);
      w[C.neck] += fermo * (0.34 - 0.5 * palla);
      w[C.head] -= fermo * (0.12 - 0.15 * palla);
      w[C.crouch] += 0.3 * palla;
      // A piccoli balzi la testa resta alta; al galoppo si allunga.
      w[C.neck] += go * (0.16 * m.gait[3] - 0.12 * m.gait[2]);
      break;
    }
    case 'allerta':
    case 'sentinella': {
      // Seduta alta; a volte si alza in piedi per guardare sopra l'erba, con le zampe davanti che pendono.
      const ritta = a.fear < 0.8 && (t * 0.09 + id * 0.29) % 1 > 0.55 ? fermo : 0;
      w[C.sit] = fermo * (1 - ritta);
      w[C.pitch] = 1.18 * ritta;
      w[C.rear] = ritta;
      w[C.neck] = lerp(0.5 + glance(id, t * 0.55) * 0.08, 0.12 + glance(id, t * 0.5) * 0.12, ritta);
      w[C.head] = lerp(-0.2, -0.16, ritta) + glance(id + 4, t * 0.9) * 0.1;
      q[C.pitch] = ritta * Math.sin(t * 1.7 + id) * 0.025;
      break;
    }
    case 'bruca':
      // Il muso scende tra le zampe e la schiena si inarca.
      if ((t * 0.13 + id * 0.271) % 1 <= 0.76) {
        w[C.sit] = 0.35 * fermo;
        w[C.arch] = 0.3;
      } else {
        w[C.sit] = fermo;
        w[C.neck] = 0.38 + glance(id, t * 0.8) * 0.1;
        w[C.head] = -0.12;
        q[C.head] = Math.sin(t * TAU * 3.1) * 0.015;
      }
      break;
    case 'lava': {
      const g = lavaggio(m);
      w[C.sit] = 1;
      w[C.rear] = 1;
      w[C.neck] = -0.3 - 0.12 * g.tiene;
      w[C.head] = -0.42 + 0.12 * g.tiene;
      q[C.head] = g.viso * Math.sin(g.corsa * TAU) * 0.13;
      q[C.neck] = g.viso * Math.sin(g.corsa * TAU + 0.8) * 0.05;
      q[C.kick] = 0;
      w[C.lid] = 0;
      break;
    }
    case 'gela':
      // Ventre a terra e collo ritirato: sembra una zolla.
      w[C.lie] = 0.95 * fermo;
      w[C.crouch] = 1;
      w[C.neck] = -0.5;
      w[C.head] = 0.26;
      break;
    case 'orecchio':
      // Porta la testa incontro al piede.
      w[C.sit] = fermo;
      w[C.neck] = -0.22 * fermo;
      w[C.head] = -0.4 * fermo;
      w[C.arch] = 0.25 * fermo;
      break;
    case 'dorme':
      // Raccolta nel covo, con il mento sulle zampe. Dorme a pezzetti, spesso a occhi aperti.
      w[C.neck] = h.graze[0] * 0.35;
      w[C.arch] = 0.12;
      w[C.lid] = (t * 0.06 + id * 0.23) % 1 < 0.62 ? 1 : 0;
      break;
    case 'fugge':
      // Il corpo si allunga: collo teso, testa in linea con la schiena.
      w[C.neck] = -0.24;
      w[C.head] = 0.2;
      w[C.tail] = -0.1;
      break;
    default:
      break;
  }
}

/** Il pugile e chi si lava usano le zampe davanti come mani: dove vanno, e quanto. `testa` porta un punto del muso nel mondo, `orecchio` uno lungo l'orecchio. */
export function zampaLepre(m: Moto, i: number, testa: (u: number, v: number, w: number) => V3, orecchio: (k: number, t: number) => V3): { p: V3; k: number } | null {
  if (m.act !== 'lava') return null;
  const g = lavaggio(m);
  const lato = i ? -1 : 1;
  const su = sat(m.pose[C.rear] * 1.4 - 0.4);
  const bocca = testa(0.088, 0.007 * lato, -0.03);
  // Dalla fronte al naso premendo, poi si torna indietro al largo.
  const c = (g.corsa + (i ? 0.08 : 0)) % 1;
  const [giu, indietro] = [ss(0, 0.6, c), ss(0.6, 1, c)];
  const passa = c < 0.6 ? testa(lerp(0.03, 0.092, giu), lerp(0.024, 0.01, giu) * lato, lerp(0.022, -0.014, giu)) : testa(lerp(0.092, 0.03, indietro), (lerp(0.01, 0.024, indietro) + 0.012 * Math.sin(indietro * Math.PI)) * lato, lerp(-0.014, 0.022, indietro));
  const lungo = add(orecchio(g.orecchio, 0.25 + 0.6 * (0.5 - 0.5 * Math.cos(c * TAU))), mul(sub(testa(0, 0.012 * lato, 0), testa(0, 0, 0)), 1));
  const p = mix(mix(bocca, passa, sat(g.viso)), lungo, sat(g.tiene * 1.5 - 0.5));
  return { p, k: su };
}

export const TESTA_LEPRE: Testa = { ossa, labbro, orlo, mento, faccia, cerniera: [0.012, 0.03], fitto: 0.29, presa: [0.082, -0.016], smorfia: smorfiaLepre, muovi };
