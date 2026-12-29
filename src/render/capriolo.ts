import { C, drift, glance, type Habit, type Moto } from './moto.ts';
import { LABBRO, LINGUA, MANDIBOLA, PUNTA, dentro, due, fuori, strumenti, uno, type Faccia, type Figlia, type Muso, type Testa } from './muso.ts';
import { add, cross, dot, mad, mix, mul, norm, sub, type Segmento } from './pelle3d.ts';
import type { Smorfia } from './smorfie.ts';
import type { Peli, V3 } from './specie3d.ts';

/**
 * Il capriolo: la testa di un ruminante, con le labbra che cercano la foglia, gli incisivi solo di sotto, la lingua lunga,
 * e i gesti presi dai filmati di caprioli veri. Come nel resto delle teste, u va dalla nuca al naso, v a sinistra, w in alto. In metri.
 */
const TAU = Math.PI * 2;
const sat = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const frac = (v: number): number => v - Math.floor(v);
/** Sale tra `a` e `b`, scende tra `c` e `d`. */
const arco = (t: number, a: number, b: number, c: number, d: number): number => Math.min(ss(a, b, t), 1 - ss(c, d, t));
const LATI = [1, -1];
const NERO: V3 = [0.12, 0.095, 0.09];
const BIANCO: V3 = [0.93, 0.89, 0.81];
const ROSA: V3 = [0.62, 0.4, 0.39];
const CUSCINO: V3 = [0.74, 0.55, 0.52];
const GOLA: V3 = [0.22, 0.1, 0.1];
const AVORIO: V3 = [0.94, 0.9, 0.78];

// ---------------------------------------------------------------- forma

/** Le misure della testa: `nuca` e `avanti` li mette la specie. */
export function musoCapriolo(nuca: V3, avanti: V3): Muso {
  return {
    nuca, avanti, taglio: 0.45,
    cranio: [
      // Fronte larga e tonda, poi il muso si stringe in fretta.
      [0.012, 0, 0.012, 0.058, 0.082, 0, 0.018, 0.049, 0.035],
      [0.035, 0.024, -0.016, 0.039, 0.095, 0.018, -0.012, 0.031, 0.03],
      // L'arco sopra l'occhio.
      [0.07, 0.029, 0.034, 0.021, 0.108, 0.024, 0.025, 0.015, 0.022],
      // Canna del naso, dritta, e le labbra di sopra.
      [0.1, 0, 0.012, 0.035, 0.203, 0, 0.008, 0.021, 0.028],
      [0.135, 0.012, -0.004, 0.022, 0.21, 0.0095, -0.001, 0.0165, 0.012],
    ],
    mandibola: [
      [0.05, 0.02, -0.027, 0.021, 0.196, 0.005, -0.0225, 0.0105, 0.014],
      [0.05, 0, -0.031, 0.022, 0.15, 0, -0.0275, 0.0125, 0.016],
    ],
    cardine: [0.035, -0.012],
    occhio: { u: 0.1, w: 0.027, r: 0.0198, iride: [0.3, 0.165, 0.09], bordo: [0.085, 0.06, 0.05] },
    tartufo: [0.2115, 0.0065, 0.0188], mento: [0.9, 0.86, 0.78],
    testa: () => TESTA_CAPRIOLO,
  };
}

/** Il pelo della testa: fronte bruna, canna del naso grigia, un baffo nero che scende dal tartufo, bianco ai suoi lati e sul mento. */
export function mantoTesta(m: Muso, p: V3): Peli {
  const [u, v, w] = dentro(m, p);
  const y = Math.abs(v);
  let c: V3 = [0.66, 0.43, 0.26];
  c = mix(c, [0.45, 0.3, 0.2], ss(0.02, 0.055, w) * ss(0.13, 0.09, u) * 0.75);
  c = mix(c, [0.47, 0.36, 0.28], ss(0.115, 0.165, u) * 0.85);
  // Guance e gola chiare, un alone chiaro attorno all'occhio.
  c = mix(c, [0.86, 0.75, 0.62], ss(-0.012, -0.04, w) * ss(0.16, 0.1, u) * 0.8);
  const occhio = Math.hypot(u - 0.1, w - 0.027);
  c = mix(c, [0.8, 0.66, 0.5], ss(0.03, 0.022, occhio) * ss(0.02, 0.032, y) * 0.6);
  // Davanti all'occhio il solco scuro della ghiandola.
  c = mix(c, [0.2, 0.14, 0.11], ss(0.006, 0.002, Math.abs(w - 0.015 + 0.35 * (u - 0.122))) * ss(0.115, 0.12, u) * ss(0.138, 0.126, u) * ss(0.012, 0.022, y) * 0.55);
  const baffo = ss(0.0105, 0.006, Math.abs(u - 0.196 + 0.25 * (w + 0.004))) * ss(0.014, 0.004, w);
  const bianco = ss(0.171, 0.177, u) * ss(0.193, 0.187, u) * ss(0.018, 0.008, w) * ss(-0.02, -0.012, w) * ss(0.008, 0.014, y);
  c = mix(c, BIANCO, bianco * 0.95);
  c = mix(c, NERO, Math.max(baffo * 0.9, ss(0.195, 0.204, u)));
  return [...c, 0.003 + 0.008 * ss(0.13, 0.04, u)];
}

const giuDi = (m: Muso, n: V3): number => -dot(n, [-m.avanti[2], 0, m.avanti[0]]);
/** Il labbro di sopra è mobile fino al tartufo: fruga, si arriccia, annusa. */
const segue = (u: number, w: number): number => ss(0.15, 0.2, u) * ss(0.034, 0.004, w);
const labbro = (m: Muso, p: V3): number => {
  const [u, , w] = dentro(m, p);
  return segue(u, w);
};
function orlo(m: Muso, p: V3, n: V3, c: Peli): Peli {
  const [u, v, w] = dentro(m, p);
  const giu = giuDi(m, n);
  const bocca = ss(0.128, 0.146, u) * ss(-0.004, -0.012, w);
  const nero = bocca * ss(0.45, 0.7, giu);
  const largo = lerp(0.021, 0.0125, sat((u - 0.13) / 0.08));
  const dentroBocca = bocca * ss(0.8, 0.93, giu) * ss(largo, largo * 0.75, Math.abs(v));
  // In fondo al palato, davanti, il cuscinetto duro contro cui tagliano gli incisivi.
  const q = mix(mix([c[0], c[1], c[2]], NERO, nero), mix(ROSA, CUSCINO, ss(0.18, 0.19, u)), dentroBocca);
  return [...q, c[3] * (1 - Math.max(nero, ss(0.198, 0.206, u) * ss(-0.014, -0.004, w)))];
}
const mento = (m: Muso) => (p: V3, n: V3): Peli => {
  const [u, v] = dentro(m, p);
  const su = -giuDi(m, n);
  const nero = ss(0.35, 0.65, su) * ss(0.125, 0.145, u);
  const largo = lerp(0.022, 0.0105, sat((u - 0.12) / 0.08));
  const rosa = ss(0.72, 0.9, su) * ss(largo, largo * 0.7, Math.abs(v));
  const pelo = mix([0.74, 0.55, 0.39], m.mento, ss(0.145, 0.175, u));
  return [...mix(mix(pelo, NERO, nero), ROSA, rosa), (0.003 + 0.007 * ss(0.15, 0.06, u)) * (1 - nero)];
};

const ossa = (m: Muso): Segmento[] => {
  const f = (u: number, w: number): V3 => fuori(m, u, 0, w);
  return [[f(...m.cardine), f(0.2, -0.026)], [f(0.115, -0.009), f(0.16, -0.01)], [f(0.16, -0.01), f(0.198, -0.0105)], [f(0.155, 0), f(0.21, 0)]];
};

type Pesi = ReturnType<typeof uno>;

const faccia: Testa['faccia'] = (m, vert, tri, base, sdf) => {
  const verso = (d: V3): V3 => sub(fuori(m, ...d), m.nuca);
  const { foglio } = strumenti(vert, tri, base);
  /** Uno spicchio di sfera attorno al polo, da un angolo all'altro; qui ogni punto può seguire ossa diverse. */
  const palla = (c: V3, polo: V3, da: number, a: number, col: (ang: number, N: V3) => V3, mat: number, nu: number, nv: number, forma: (N: V3) => V3, f = 0, pesi: (p: V3) => Pesi = () => uno(5)): void => {
    const x = norm(cross([0, 0, 1], polo));
    const y = cross(polo, x);
    const N = (i: number, j: number): V3 => {
      const [ang, g] = [lerp(da, a, j), i * TAU];
      return add(mul(polo, Math.cos(ang)), mul(add(mul(x, Math.cos(g)), mul(y, Math.sin(g))), Math.sin(ang)));
    };
    const P = (i: number, j: number): V3 => add(c, forma(N(i, j)));
    foglio(nu, nv, P, (i, j) => col(lerp(da, a, j), N(i, j)), mat, (i, j) => pesi(P(i, j)), (_p, i, j) => N(i, j), f);
  };

  // ---- occhi: grandi, scuri, ai lati della testa, con la pupilla coricata di chi vede tutto l'orizzonte
  const e = m.occhio;
  const po = fuori(m, e.u, 0, e.w);
  let y = 0.09;
  while (y > 0 && sdf(po[0], y, po[2]) > 0) y -= 0.0006;
  for (const q of LATI) {
    const g = norm(verso([0.34, 0.92 * q, 0.14]));
    const lungo = verso([0.95, -0.3 * q, -0.24]);
    const t1 = norm(mad(lungo, g, -dot(lungo, g)));
    const alto = mul(cross(g, t1), q);
    const su = dot(alto, [0, 0, 1]) < 0 ? mul(alto, -1) : alto;
    const c = mad([po[0], y * q, po[2]], g, -e.r * 0.42);
    const mandorla = (N: V3): V3 => mul(N, e.r);
    palla(c, g, 0, 2, (ang, N) => {
      const pupilla = Math.hypot(dot(N, t1) * 0.55, dot(N, su) * 1.5);
      return mix(mix([0.025, 0.018, 0.022], mix(e.iride, mul(e.iride, 0.5), ss(0.5, 0.95, ang)), ss(0.3, 0.38, pupilla)), [0.07, 0.045, 0.04], ss(0.95, 1.02, ang));
    }, 1.2, 24, 22, mandorla, e.r);
    // A occhio chiuso resta solo questa: una riga scura.
    palla(mad(c, g, e.r * 0.16), g, 0, 1.7, () => e.bordo, 3, 16, 6, (N) => add(add(mul(t1, dot(N, t1) * e.r * 0.94), mul(su, dot(N, su) * e.r * 0.24)), mul(g, dot(N, g) * e.r * 0.62)));
    palla(c, norm(mad(su, g, 0.02)), 0, 0.74, () => [0.3, 0.2, 0.14], 1.4, 18, 6, (N) => mul(N, e.r * 1.05), e.r * 1.05);
    palla(c, mul(su, -1), 0, 0.6, () => [0.2, 0.13, 0.1], 1.4, 18, 5, (N) => mul(N, e.r * 1.04), e.r * 1.04);
    // Le ciglia: una frangia sola, scura, che spiove in fuori.
    foglio(16, 3, (i, j) => {
      // Nascono sull'orlo della palpebra, non sull'occhio.
      const k = (i - 0.45) * 2.1;
      const da = add(mul(su, Math.cos(0.74)), mul(add(mul(g, Math.cos(k)), mul(t1, Math.sin(k))), Math.sin(0.74)));
      const l = 0.0034 * ss(0, 0.3, i) * ss(1, 0.7, i);
      return mad(mad(mad(c, da, e.r * 1.04), norm(add(mul(g, 0.8), mul(t1, Math.sin(k) * 0.8))), l * j), su, l * (0.35 * j * (1 - j) - 0.35 * j));
    }, () => [0.07, 0.05, 0.045], 1.2, () => uno(5), () => su, e.r * 0.95);
  }

  // ---- tartufo: nudo, nero e umido, largo quanto il muso, con le narici a virgola
  const [nu, nw, nr] = m.tartufo;
  const buco = (d: V3): number => Math.max(...LATI.map((q) => Math.max(ss(0.92, 0.975, dot(norm([0.74, 0.64 * q, 0.06]), d)), 0.9 * ss(0.945, 0.985, dot(norm([0.4, 0.9 * q, 0.02]), d)))));
  const qui = (N: V3): V3 => dentro(m, add(m.nuca, N));
  palla(fuori(m, nu, 0, nw), verso([1, 0, 0]), 0, 2.1, (_a, N) => mix([0.135, 0.115, 0.12], [0.018, 0.013, 0.013], buco(qui(N))), 2, 30, 20, (N) => {
    const d = qui(N);
    const solco = 0.09 * ss(0.12, 0, Math.abs(d[1])) * ss(0.2, -0.3, d[2]) * ss(0.2, 0.7, d[0]);
    const k = nr * (1 - 0.26 * buco(d) - solco);
    return verso([d[0] * k * 0.95, d[1] * k * (1.02 - (d[2] < 0 ? 0.3 * d[2] * d[2] : 0)), d[2] * k * (d[2] > 0 ? 0.9 : 0.78)]);
  }, 0, (p) => {
    const [u, , w] = dentro(m, p);
    return due(5, LABBRO, segue(u, w));
  });
  // ---- denti: niente incisivi di sopra; sotto otto palette a ventaglio, poi un lungo vuoto e i molari che macinano
  const dente = (a: V3, d: V3, largo: V3, l: number, r: number, spesso: number, osso: number, paletta: number): void => {
    const asse = norm(d);
    const x = norm(mad(largo, asse, -dot(largo, asse)));
    const z = cross(asse, x);
    foglio(10, 5, (i, j) => {
      const g = i * TAU;
      // La paletta si allarga verso il taglio e finisce smussata; il molare ha le creste.
      const k = j > 0.95 ? 0.35 : paletta ? 0.72 + 0.5 * j : 1 - 0.12 * j;
      return fuori(m, ...add(mad(a, asse, l * Math.min(1, j * 1.06)), add(mul(x, Math.cos(g) * r * k), mul(z, Math.sin(g) * r * spesso * k * (paletta ? 1.15 - 0.75 * j : 1)))));
    }, (_i, j) => mix(mix(ROSA, AVORIO, ss(0.02, 0.22, j)), paletta ? [0.98, 0.95, 0.87] : [0.72, 0.6, 0.44], ss(0.6, 1, j) * (paletta ? 1 : 0.7)), 2, () => uno(osso), (p, _i, j) => sub(p, fuori(m, ...mad(a, asse, l * Math.min(j, 0.9)))));
  };
  for (const q of LATI) {
    for (let i = 0; i < 4; i++) {
      const g = i * 0.3;
      dente([0.2 - 0.0017 * i * i, (0.0024 + 0.0036 * i) * q, -0.0155], [0.5, 0.45 * g * q, 0.86], [-Math.sin(g) * 0.7 * q, 1, 0], 0.0145 - i * 0.0013, 0.0031 - i * 0.00035, 0.5, MANDIBOLA, 1);
    }
    for (let i = 0; i < 6; i++) {
      const u = 0.138 - i * 0.0098;
      const v = lerp(0.0135, 0.021, i / 5);
      const r = 0.0042 + 0.0003 * i;
      if (i < 4) dente([u, (v - 0.001) * q, -0.021 - 0.0035 * i], [0, 0.08 * q, -1], [1, 0, 0], 0.0095, r, 0.75, 5, 0);
      dente([u - 0.003, (v - 0.0035) * q, -0.0145], [0, 0.05 * q, 1], [1, 0, 0], 0.0085, r, 0.62, MANDIBOLA, 0);
    }
  }

  // ---- lingua: lunga, stretta, appuntita, grigio-rosa verso la punta
  const LU = [0.085, 0.1975];
  foglio(14, 18, (i, j) => {
    const g = i * TAU;
    const largo = 0.0112 * Math.pow(1 - Math.pow(Math.max(0, (j - 0.55) / 0.45), 2), 0.6) * lerp(1.15, 0.95, j) + 0.0004;
    const [c, s] = [Math.cos(g), Math.sin(g)];
    return fuori(m, lerp(LU[0], LU[1], j), c * largo, lerp(-0.0085, -0.0105, j) + s * 0.0042 * lerp(1.1, 0.55, j) - (s > 0 ? 0.0014 * (1 - c * c) : 0) + 0.0012 * c * c);
  }, (i, j) => {
    const solco = Math.sin(i * TAU) > 0 ? ss(0.28, 0, Math.abs(Math.cos(i * TAU))) : 0;
    return mix(mix([0.5, 0.27, 0.28], [0.79, 0.49, 0.49], ss(0.1, 0.6, j)), [0.58, 0.35, 0.36], solco * 0.55);
  }, 2, (_i, j) => {
    const u = lerp(LU[0], LU[1], j);
    return u < 0.148 ? due(MANDIBOLA, LINGUA, ss(0.1, 0.138, u)) : due(LINGUA, PUNTA, ss(0.15, 0.178, u));
  }, (_p, i) => verso([0, Math.cos(i * TAU), Math.sin(i * TAU)]));

  // ---- le guance: dal cranio alla mandibola, con l'angolo della bocca ben avanti
  foglio(20, 6, (i, j) => {
    const a = (i - 0.5) * Math.PI;
    const k = Math.abs(Math.sin(a));
    return fuori(m, 0.082 + 0.062 * Math.pow(k, 2.2), Math.sin(a) * lerp(0.03, 0.0235, k), lerp(-0.006, -0.03, j));
  }, (i) => mix(GOLA, NERO, ss(0.3, 0.46, Math.abs(i - 0.5))), 2, (_i, j) => due(5, MANDIBOLA, j), (p) => sub(fuori(m, 0.21, 0, -0.018), p));
};

function muovi(m: Muso, f: Faccia, vivo: number, figlia: Figlia): void {
  const apre = Math.max(0, Math.min(1.05, f.apre.x));
  const via = sat(f.lingua.x) * sat(apre * 9);
  const punta = Math.max(-1.3, Math.min(1.3, f.punta.x)) * sat(apre * 9);
  figlia(MANDIBOLA, 5, ...m.cardine, apre * 0.56 - 0.02 * (1 - sat(apre * 6)), f.storta * 0.075);
  const arriccia = sat(f.ringhio.x) * vivo;
  // Il labbro si arrotola in su, trema quando annusa, accompagna la mandibola che macina.
  figlia(LABBRO, 5, 0.155, 0.004, -0.52 * arriccia - 0.07 * f.naso, f.storta * 0.03, 1 - 0.06 * arriccia, [0, 0.004 * arriccia]);
  // Per arrivare alle narici esce prima oltre il tartufo, poi si piega in su.
  const su = sat(punta);
  figlia(LINGUA, MANDIBOLA, 0.115, -0.009, -0.1 * via, f.lato.x * 0.12 * via, 1 + 0.45 * via, [(0.018 + 0.038 * su) * via, (0.005 - 0.004 * su) * via]);
  figlia(PUNTA, LINGUA, 0.16, -0.01, punta > 0 ? -1.45 * punta * ss(0.4, 0.85, via) : 0.6 * via * (0.35 - punta), f.lato.x * 0.45 * via, 1 + (0.45 - 0.62 * su) * via);
}

// ---------------------------------------------------------------- espressioni

/** Sdraiato, il capriolo per lo più rumina a testa alta; solo ogni tanto dorme davvero, arrotolato. */
export const rumina = (m: Moto): boolean => m.a.kind === 'capriolo' && m.a.age > 60 && frac(m.t * 0.011 + m.a.id * 0.31) < 0.68;
/** Il giro del bolo, mezzo minuto: 0..1. Mastica fino a 0.84, manda giù, ne richiama un altro su per il collo. */
const bolo = (m: Moto): number => frac(m.t / 29 + m.a.id * 0.23);
/** Bruca: strappi, poi la testa su a masticare. Lo stesso orologio della posa. */
export const vedetta = (m: Moto): boolean => frac(m.t * 0.13 + m.a.id * 0.271) > 0.7 && m.a.fear < 0.9;
/** L'abbaio: due o tre colpi secchi quando qualcosa non lo convince. 0..1. */
export function abbaio(m: Moto): number {
  if (m.act !== 'allerta' || m.a.fear < 0.25) return 0;
  const c = frac(m.t * 0.19 + m.a.id * 0.41) / 0.19;
  return c < 2.1 ? Math.pow(Math.max(0, Math.sin((frac(c / 0.7) / 0.55) * Math.PI)), 1.5) * (frac(c / 0.7) < 0.55 ? 1 : 0) : 0;
}
/** Il maschio in amore alza la testa e arriccia il labbro, a sentire l'odore di lei. 0..1. */
export const flehmen = (m: Moto): number => (m.a.female || m.act !== 'corteggia' || m.go > 0.35 ? 0 : arco(frac(m.t * 0.12 + m.a.id * 0.2), 0.3, 0.38, 0.62, 0.72));

export function smorfiaCapriolo(m: Moto): Smorfia {
  const { a, t, act, go } = m;
  const id = a.id;
  const s: Smorfia = { apre: 0, ringhio: 0, lingua: 0, punta: 0, lato: 0, orecchie: [{ dietro: 0, fuori: 0, gira: 0 }, { dietro: 0, fuori: 0, gira: 0 }], piega: 0, alza: 0, occhi: 0, naso: 0, storta: 0 };
  const morto = sat(m.pose[C.dead]);
  if (morto > 0.05) {
    s.apre = 0.14 * morto;
    s.lingua = 0.6 * morto;
    s.lato = 0.8;
    s.punta = -0.3;
    for (const o of s.orecchie) [o.dietro, o.fuori] = [0.5, 0.35];
    return s;
  }
  const orecchie = (dietro: number, fuori = 0, gira = 0): void => {
    for (const o of s.orecchie) [o.dietro, o.fuori, o.gira] = [dietro, fuori, gira];
  };
  /** Due radar: ognuna sceglie per conto suo dove puntare la coppa, avanti, di lato o alle spalle, e ci resta un po'. */
  const radar = (k: number, ritmo = 0.55): void => s.orecchie.forEach((o, i) => {
    const g = glance(id * 3 + i * 17, t * ritmo + i * 0.43);
    const indietro = Math.max(0, g);
    o.gira += k * (indietro * 1.75 - 0.22 * Math.max(0, -g));
    o.dietro += k * (indietro * 0.36 - 0.16 * Math.max(0, -g));
    o.fuori += k * (indietro * 0.2 - 0.18 * Math.max(0, -g));
    // Una mosca: due scatti velocissimi.
    const mosca = frac(t * 0.21 + id * 0.17 + i * 0.5);
    if (mosca < 0.07) o.dietro += k * 0.4 * Math.sin((mosca / 0.07) * TAU * 2);
  });
  /** Macina da una parte sola: apre, scivola di lato, chiude tornando al centro. Ogni tanto cambia lato. */
  const mastica = (k: number, ritmo: number): void => {
    const c = frac(t * ritmo + id * 0.13);
    const lato = glance(id + 40, t * 0.045) > 0 ? 1 : -1;
    s.apre = Math.max(s.apre, k * (0.05 + 0.2 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, c / 0.62))), 1.2)));
    s.storta = k * lato * (c < 0.62 ? Math.sin((c / 0.62) * Math.PI * 0.5) : Math.cos(((c - 0.62) / 0.38) * Math.PI * 0.62));
  };
  /** Un colpo di lingua su una narice, poi sull'altra: il naso umido sente meglio. */
  const lecca = (k: number, lato = 0): void => {
    s.apre = Math.max(s.apre, 0.27 * k);
    s.lingua = Math.max(s.lingua, k);
    s.punta += 1.05 * k;
    s.lato += lato * k;
  };
  const leccaNaso = (ritmo: number, sfasa: number): void => {
    const c = frac(t * ritmo + id * 0.37 + sfasa) / ritmo;
    if (c < 1.15) lecca(Math.pow(Math.sin((frac(c / 0.575) || 1e-6) * Math.PI), 0.8), c < 0.575 ? 0.75 : -0.75);
  };
  const annusa = (k: number): void => {
    s.naso = Math.max(s.naso!, k * Math.max(0, Math.sin(t * 17)) * sat(0.4 + drift(id + 8, t * 0.9)));
  };
  const galoppo = go * (m.gait[2] + m.gait[3]);

  switch (act) {
    case 'bruca':
    case 'sgranocchia': {
      if (vedetta(m)) {
        // Mastica guardandosi attorno; se un orecchio scatta si ferma a metà boccone.
        const sente = glance(id * 3, t * 0.55) > 0.62 || glance(id * 3 + 17, t * 0.55 + 0.43) > 0.62;
        if (sente) s.apre = 0.05;
        else mastica(1, 1.75);
        radar(0.9);
        break;
      }
      // La lingua aggancia, il labbro spinge, gli incisivi strappano contro il cuscinetto.
      const c = frac(t * 1.15 + id);
      const morso = arco(c, 0, 0.1, 0.16, 0.3);
      if (c < 0.36) {
        s.apre = 0.42 * morso;
        s.lingua = 0.55 * morso;
        s.punta = 0.25 * morso;
        s.lato = 0.6 * drift(id, t * 0.8);
      } else mastica(0.75, 2.3);
      s.naso = 0.8 * arco(c, 0.72, 0.8, 0.9, 1);
      orecchie(0.1, 0.12);
      radar(1, 0.5);
      break;
    }
    case 'rumina': {
      const c = bolo(m);
      if (c < 0.84) mastica(1, 1.25);
      else s.apre = 0.05 * arco(c, 0.95, 0.965, 0.98, 1);
      if (c > 0.86 && c < 0.9) lecca(Math.sin(((c - 0.86) / 0.04) * Math.PI));
      orecchie(0.18, 0.18);
      radar(0.75, 0.33);
      break;
    }
    case 'beve':
      // Succhia a labbra strette; di tanto in tanto alza un poco e si lecca.
      s.apre = 0.05 + 0.035 * Math.sin(t * 8.5);
      s.naso = 0.25 * Math.max(0, Math.sin(t * 8.5));
      orecchie(0.12, 0.1);
      radar(1.05, 0.8);
      break;
    case 'fiuta':
      annusa(1);
      leccaNaso(0.11, 0);
      orecchie(-0.05);
      radar(0.7, 0.7);
      break;
    case 'allerta':
    case 'sentinella': {
      // Tutte e due avanti, aperte; poi una resta sul pericolo e l'altra controlla alle spalle.
      orecchie(-0.18, -0.1, -0.12);
      radar(0.45, 0.7);
      annusa(0.8);
      const b = abbaio(m);
      if (b > 0) {
        s.apre = 0.62 * b;
        s.lingua = 0.12 * b;
        s.alza = 0.16 * b;
        orecchie(0.15 * b - 0.1);
      } else leccaNaso(0.09, 0.3);
      break;
    }
    case 'gela':
      // Schiacciato a terra: orecchie sul collo, bocca chiusa, nemmeno il naso si muove.
      orecchie(1.05, 0.25);
      break;
    case 'fugge':
      // Corre a orecchie alte, girate verso chi insegue.
      orecchie(0.42, 0.1, 1.35);
      s.orecchie[id % 2].gira -= 0.9 * Math.max(0, glance(id, t * 0.9));
      s.apre = 0.3 * sat((0.65 - a.breath) / 0.4);
      s.lingua = 0.5 * sat((0.5 - a.breath) / 0.4);
      s.punta = -0.4;
      break;
    case 'dimena':
    case 'voltata':
    case 'cede':
      // Il grido: chi è preso urla a bocca spalancata.
      s.apre = act === 'cede' ? 0.3 : 0.62 + 0.2 * Math.sin(t * 7 + id);
      s.lingua = 0.4;
      s.punta = -0.1;
      orecchie(1, 0.45);
      break;
    case 'insegue':
      s.apre = 0.12 + 0.1 * galoppo;
      s.lingua = 0.2 * galoppo;
      orecchie(0.3);
      break;
    case 'cozza':
      orecchie(0.95, 0.35);
      s.apre = 0.05 + 0.06 * Math.max(0, Math.sin(t * 9));
      break;
    case 'corteggia': {
      const f = flehmen(m);
      s.ringhio = f;
      s.apre = 0.16 * f;
      s.alza = 0.42 * f;
      s.occhi = 0.45 * f;
      orecchie(0.35 + 0.35 * f, 0.15);
      if (!f) {
        annusa(1);
        leccaNaso(0.3, 0.1);
      }
      break;
    }
    case 'accoppia':
      orecchie(0.6, 0.25);
      break;
    case 'lecca':
      // Prima il muso, una narice e poi l'altra; le zampe dopo, con lo stesso orologio della posa.
      if ((t * 0.07 + id * 0.31) % 1 <= 0.5) {
        leccaNaso(0.6, 0);
        radar(0.6);
        break;
      }
    case 'cura':
    case 'pulisce': {
      // Lunghe leccate, poi gli incisivi che pettinano il pelo a morsetti.
      const lungo = frac(t * 0.17 + id * 0.3) < 0.62;
      if (lungo) {
        const k = Math.pow(Math.max(0, Math.sin(t * 7)), 0.8);
        s.apre = 0.1 + 0.16 * k;
        s.lingua = 0.85 * k;
        s.punta = -0.35 + 1.1 * k * Math.max(0, Math.cos(t * 7));
      } else s.apre = 0.09 + 0.09 * Math.sin(t * 27);
      orecchie(0.35, 0.3);
      radar(0.5);
      break;
    }
    case 'orecchio':
      s.apre = 0.06;
      s.piega = 0.35;
      orecchie(0.5, 0.45);
      break;
    case 'ansima': {
      const f = Math.sin(t * 14);
      s.apre = 0.34 + 0.06 * f;
      s.lingua = 0.55 + 0.1 * f;
      s.punta = -0.45;
      orecchie(0.4, 0.3);
      radar(0.6);
      break;
    }
    case 'gioca':
      orecchie(0.3 + 0.5 * drift(id, t * 1.6), 0.25);
      s.piega = 0.32 * drift(id + 2, t * 1.2);
      break;
    case 'dorme':
      orecchie(0.55, 0.4);
      radar(0.25, 0.2);
      break;
    case 'stira': {
      const k = arco((m.since % 5) / 5, 0.5, 0.66, 0.78, 0.88);
      s.apre = 0.7 * k;
      s.lingua = 0.3 * k;
      s.punta = 0.5 * k;
      s.storta = 0.6 * k;
      s.occhi = sat(k * 1.8 - 0.5);
      orecchie(0.3 + 0.7 * k, 0.3);
      break;
    }
    default:
      // In cammino le orecchie dondolano e intanto ascoltano.
      orecchie(0.08 + 0.4 * galoppo + go * m.gait[0] * 0.07 * Math.sin(TAU * m.phase * 2), 0.08);
      radar(1 - 0.5 * galoppo);
      if (go < 0.3) {
        annusa(0.6);
        leccaNaso(0.075, 0);
        // Se un rumore non torna, piega appena la testa.
        s.piega = 0.2 * Math.sign(glance(id + 21, t * 0.3)) * arco(frac(t * 0.3), 0.35, 0.45, 0.7, 0.8);
      }
  }
  if (a.breath < 0.55 && (act === 'niente' || act === 'attende' || act === 'allerta')) {
    const k = sat((0.55 - a.breath) / 0.3);
    s.apre = Math.max(s.apre, k * (0.28 + 0.05 * Math.sin(t * 14)));
    s.lingua = Math.max(s.lingua, 0.4 * k);
  }
  if (m.shot === 'risveglio') s.apre = Math.max(s.apre, 0.5 * arco(m.part('risveglio'), 0.25, 0.5, 0.65, 0.85));
  if (m.shot === 'scrollata') orecchie(0.3 + 0.8 * Math.sin(t * 34) * m.blow('scrollata'), 0.4);
  if (a.ferite > 0.4 || a.fear > 0.85) for (const o of s.orecchie) o.dietro = Math.max(o.dietro, 0.45);
  s.lingua = Math.min(1, s.lingua);
  s.lato = Math.max(-1, Math.min(1, s.lato));
  return s;
}

// ---------------------------------------------------------------- pose

/** Ciò che il capriolo fa a modo suo, dopo la posa di tutti. */
export function postureCapriolo(m: Moto, h: Habit): void {
  const { a, t, act, go } = m;
  const w = m.want;
  const q = m.quick;
  const id = a.id;
  switch (act) {
    case 'bruca':
    case 'sgranocchia':
      if (vedetta(m)) {
        // La testa scatta su, resta ferma; quando torna giù finge, si rialza di colpo, poi bruca davvero.
        w[C.neck] = h.proud * 0.75 + glance(id, t * 0.8) * 0.12;
        w[C.head] = -0.06 + glance(id + 5, t * 0.6) * 0.08;
        w[C.reach] = 0;
        w[C.pitch] = 0;
        w[C.nose] = 0;
        q[C.neck] = 0;
        q[C.head] = 0;
      } else {
        // Lo strappo è un colpetto del muso in avanti e in su, non un cenno.
        const c = frac(t * 1.15 + id);
        const strappo = arco(c, 0.12, 0.22, 0.26, 0.4);
        q[C.neck] = strappo * 0.12;
        q[C.head] = strappo * 0.2;
      }
      break;
    case 'rumina': {
      const c = bolo(m);
      w.fill(0);
      w[C.lie] = 1;
      w[C.tail] = h.tail;
      w[C.neck] = 0.02 + glance(id, t * 0.23) * 0.1;
      w[C.head] = -0.04 + glance(id + 5, t * 0.3) * 0.08;
      // Inghiotte, aspetta, poi il bolo risale: il collo si allunga e la testa ha un piccolo sussulto.
      q[C.neck] = 0.09 * arco(c, 0.94, 0.96, 0.97, 1) - 0.05 * arco(c, 0.84, 0.86, 0.87, 0.89);
      q[C.head] = 0.12 * arco(c, 0.95, 0.965, 0.975, 0.99);
      w[C.lid] = frac(t * 0.21 + id * 0.37) < 0.05 ? 1 : 0.22 * sat(drift(id + 3, t * 0.1) + 0.6);
      break;
    }
    case 'allerta':
    case 'sentinella': {
      // Collo dritto come un palo. Per misurare la distanza abbassa la testa di scatto e la rialza.
      w[C.neck] = h.proud * 1.15 + glance(id, t * 0.4) * 0.05;
      w[C.head] = -h.proud * 0.3 + glance(id + 4, t * 0.5) * 0.08;
      const c = frac(t * 0.16 + id * 0.31) / 0.16;
      const cenno = arco(c, 0, 0.12, 0.3, 0.42) + 0.7 * arco(c, 0.62, 0.72, 0.85, 0.97);
      w[C.neck] -= 0.55 * cenno;
      w[C.head] += 0.3 * cenno;
      // Batte lo zoccolo.
      if (a.fear > 0.12 && c > 2.4 && c < 4.5) q[C.kick] = 0.85 * arco(c, 2.4, 2.6, 4.2, 4.5);
      const b = abbaio(m);
      q[C.neck] = 0.16 * b;
      q[C.arch] = 0.12 * b;
      q[C.dz] = 0.006 * b;
      break;
    }
    case 'fugge':
      // Al galoppo il collo sta a mezz'aria, teso in avanti; sale e scende con la groppa.
      w[C.neck] = -0.2;
      w[C.head] = 0.24;
      break;
    case 'beve':
      // Davanti apre le zampe, e ogni pochi sorsi si rialza a guardare.
      if (frac(t * 0.1 + id * 0.27) > 0.82) {
        w[C.neck] = h.proud;
        w[C.head] = 0;
        w[C.reach] = 0;
        w[C.pitch] = 0;
      } else w[C.spread] = 0.85;
      q[C.head] = Math.sin(t * 8.5) * 0.012;
      break;
    case 'pulisce':
      // Il collo lungo si abbassa e si ripiega tutto: il muso arriva davvero al fianco.
      w[C.neck] = -0.62;
      w[C.head] = 0;
      break;
    case 'corteggia': {
      const f = flehmen(m);
      if (f > 0) {
        w[C.neck] = lerp(w[C.neck], 0.2, f);
        w[C.head] = lerp(w[C.head], 0.35, f);
      }
      break;
    }
    case 'niente': {
      // Al passo la testa va avanti bassa, all'altezza della schiena, e il muso guarda a terra; al trotto si rialza.
      const passo = go * m.gait[0];
      w[C.neck] -= 0.52 * passo + 0.12 * go * m.gait[1];
      w[C.head] += 0.12 * passo;
      // Ogni tanto si ferma a mezzo passo e tira su la testa.
      if (go < 0.2 && frac(t * 0.09 + id * 0.19) > 0.6) w[C.neck] += h.proud * 0.7;
      break;
    }
    default:
  }
  // Quando scappa o si allarma il pelo bianco dietro si apre a ventaglio.
  m.specchio += ((act === 'fugge' || act === 'dimena' ? 1 : act === 'allerta' ? sat(a.fear * 2.2) : 0) - m.specchio) * 0.09;
}

export const TESTA_CAPRIOLO: Testa = { ossa, labbro, orlo, mento, faccia, cerniera: [0.065, 0.14], fitto: 0.34, presa: [0.185, -0.02], semplice: true, smorfia: smorfiaCapriolo, muovi };
