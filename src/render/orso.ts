import { C, drift, glance, type Moto } from './moto.ts';
import { LABBRO, LINGUA, MANDIBOLA, PUNTA, dentro, due, fuori, strumenti, uno, type Muso, type Testa } from './muso.ts';
import { add, cross, dot, mad, mix, mul, norm, sub, type Segmento } from './pelle3d.ts';
import type { Smorfia } from './smorfie.ts';
import type { Peli, V3 } from './specie3d.ts';

/**
 * L'orso bruno: cranio largo, fronte che scende di colpo sul muso, labbra e naso mobili come una piccola proboscide,
 * canini grossi e molari piatti da onnivoro, unghie lunghe. E la faccia che fa: più parca di quella del lupo,
 * perché un orso parla soprattutto con le orecchie, la bocca e il fiato.
 */
const sat = (v: number): number => Math.min(1, Math.max(0, v));
const ss = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const LATI = [1, -1];
const NO: V3 = [0, 0, 0];
const NERO: V3 = [0.12, 0.09, 0.085];
const GENGIVA: V3 = [0.56, 0.32, 0.32];
const PALATO: V3 = [0.48, 0.27, 0.28];
const GOLA: V3 = [0.2, 0.085, 0.085];
const AVORIO: V3 = [0.93, 0.87, 0.71];
const PELO: V3 = [0.41, 0.28, 0.185];
const FULVO: V3 = [0.67, 0.5, 0.335];

/** Quota della lingua a riposo. */
const LW = -0.029;

export const MUSO_ORSO: Muso = {
  nuca: [0.7, 0, 0.815], avanti: [0.9517, 0, -0.307], taglio: 0.62,
  cranio: [
    [0.02, 0, 0, 0.135, 0.1, 0, 0.018, 0.108, 0.07],
    [0.05, 0.062, -0.03, 0.085, 0.125, 0.046, -0.022, 0.058, 0.06],
    [0.115, 0.045, 0.054, 0.036, 0.158, 0.034, 0.036, 0.027, 0.04],
    [0.165, 0, 0.012, 0.055, 0.303, 0, 0.013, 0.039, 0.04],
    [0.165, 0.028, -0.012, 0.042, 0.297, 0.019, -0.004, 0.029, 0.018],
  ],
  mandibola: [
    [0.09, 0.046, -0.055, 0.04, 0.284, 0.0135, -0.0505, 0.0195, 0.025],
    [0.08, 0, -0.066, 0.045, 0.21, 0, -0.064, 0.026, 0.03],
  ],
  cardine: [0.085, -0.03], occhio: { u: 0.153, w: 0.036, r: 0.0185, iride: [0.42, 0.24, 0.1], bordo: [0.1, 0.07, 0.055] },
  tartufo: [0.329, 0.025, 0.0315], mento: [0.5, 0.365, 0.25], testa: () => TESTA_ORSO,
};

/** Il colore della testa: fronte e guance brune, canna del naso fulva, un'ombra attorno agli occhi. */
export function facciaOrso(p: V3): Peli {
  const [u, v, w] = dentro(MUSO_ORSO, p);
  let c = mix(PELO, FULVO, ss(0.13, 0.225, u + 0.25 * Math.min(0, w)));
  c = mix(c, [0.27, 0.18, 0.12], ss(0.045, 0.016, Math.hypot(u - 0.16, (Math.abs(v) - 0.055) * 0.8, w - 0.036)) * 0.7);
  c = mix(c, [0.45, 0.32, 0.215], ss(0.2, 0.3, u) * ss(0.018, 0.045, w) * 0.6);
  return [...c, 0.0035 + 0.008 * ss(0.335, 0.27, u) + 0.008 * ss(0.27, 0.1, u) + 0.032 * ss(0.17, 0, u)];
}

// ---- unghie

type Vert = Parameters<Testa['faccia']>[1];
/** Cinque per zampa: davanti lunghe e poco curve, per scavare; dietro la metà. */
export function unghie(vert: Vert, tri: number[], base: () => number, B: Segmento[], fine: boolean): void {
  const U = fine ? 7 : 4;
  const N = fine ? 6 : 2;
  for (let l = 0; l < 4; l++) {
    const osso = 13 + l * 4;
    const [a, b] = B[osso];
    const lung = l < 2 ? 0.078 : 0.048;
    for (let k = -2; k <= 2; k++) {
      const apre = k * 0.13;
      const c: V3 = [b[0] + 0.04 - 0.007 * k * k, a[1] + k * 0.0265, 0.046 - 0.003 * Math.abs(k)];
      const o = base();
      for (let j = 0; j <= N; j++) {
        const t = j / N;
        const q: V3 = [c[0] + lung * t * Math.cos(apre), c[1] + lung * t * Math.sin(apre), c[2] + lung * (0.12 * t - 0.68 * t * t)];
        const giu = Math.atan2(0.12 - 1.36 * t, 1);
        const x: V3 = [-Math.sin(apre), Math.cos(apre), 0];
        const z: V3 = [-Math.sin(giu), 0, Math.cos(giu)];
        const r = 0.0135 * Math.pow(1 - t * 0.98, 0.6) * (l < 2 ? 1 : 0.88);
        for (let i = 0; i <= U; i++) {
          const g = (i / U) * Math.PI * 2;
          const n = add(mul(x, Math.cos(g)), mul(z, Math.sin(g)));
          vert(add(mad(q, x, Math.cos(g) * r * 0.75), mul(z, Math.sin(g) * r)), n, mix([0.25, 0.18, 0.13], [0.76, 0.66, 0.5], ss(0, 0.75, t)), 0, 3, NO, ...uno(osso));
        }
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < U; i++) {
        const p = o + j * (U + 1) + i;
        const q = p + U + 1;
        tri.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
}

// ---- la testa

const verso = (m: Muso, d: V3): V3 => sub(fuori(m, ...d), m.nuca);
const suDi = (m: Muso, n: V3): number => dot(n, [-m.avanti[2], 0, m.avanti[0]]);

const faccia: Testa['faccia'] = (m, vert, tri, base, sdf) => {
  const { foglio, palla: sfera } = strumenti(vert, tri, base);
  const palla = (c: V3, polo: V3, r: number, a: number, col: (ang: number, N: V3) => V3, mat: number, nu: number, nv: number, forma: (N: V3) => V3 = (N) => mul(N, r), f = 0, pesi = uno(5)): void => sfera(c, polo, 0, a, forma, col, mat, nu, nv, pesi, f);

  // ---- occhi: piccoli, bruni, tondi, vicini alla radice del muso
  const e = m.occhio;
  const po = fuori(m, e.u, 0, e.w);
  let y = 0.16;
  while (y > 0 && sdf(po[0], y, po[2]) > 0) y -= 0.0008;
  for (const q of LATI) {
    const g = verso(m, norm([0.66, 0.72 * q, 0.16]));
    const lungo = verso(m, norm([0.74, -0.6 * q, -0.12]));
    const t1 = norm(mad(lungo, g, -dot(lungo, g)));
    const alto = mul(cross(g, t1), q);
    const su = dot(alto, [0, 0, 1]) < 0 ? mul(alto, -1) : alto;
    const c = mad([po[0], y * q, po[2]], g, -e.r * 0.3);
    palla(c, g, e.r, 2, (ang) => (ang < 0.36 ? [0.025, 0.018, 0.015] : ang < 0.85 ? mix(e.iride, mul(e.iride, 0.5), ss(0.55, 0.85, ang)) : [0.08, 0.055, 0.045]), 1.2, 20, 18, undefined, e.r);
    const rima = (N: V3): V3 => add(add(mul(t1, dot(N, t1) * e.r * 1.4), mul(su, dot(N, su) * e.r * 0.45)), mul(g, dot(N, g) * e.r * 0.66));
    palla(mad(c, g, e.r * 0.2), g, e.r, 1.7, () => e.bordo, 3, 16, 6, rima);
    palla(c, norm(mad(su, g, 0.02)), e.r * 1.09, 0.95, () => mul(e.bordo, 1.7), 1.4, 18, 6, undefined, e.r * 1.09);
    palla(c, mul(su, -1), e.r * 1.07, 0.82, () => mul(e.bordo, 1.3), 1.4, 18, 5, undefined, e.r * 1.07);
  }

  // ---- tartufo: largo, con narici grandi e un taglio ai lati
  const [nu, nw, nr] = m.tartufo;
  const narici = LATI.map((q) => norm([0.78, 0.55 * q, -0.04]));
  const tagli = LATI.map((q) => norm([0.42, 0.86 * q, -0.22]));
  const buco = (N: V3): number => {
    const d = dentro(m, add(m.nuca, N));
    return Math.min(1, Math.max(...narici.map((k) => ss(0.87, 0.95, dot(k, d))), ...tagli.map((k) => 0.9 * ss(0.92, 0.975, dot(k, d)))));
  };
  palla(fuori(m, nu, 0, nw), verso(m, [1, 0, 0]), nr, 2.5, (_a, N) => mix([0.15, 0.12, 0.115], [0.02, 0.014, 0.014], buco(N)), 2, 28, 18, (N) => {
    const d = dentro(m, add(m.nuca, N));
    const solco = 0.12 * ss(0.14, 0, Math.abs(d[1])) * ss(0.3, -0.2, d[2]) * ss(0.2, 0.7, d[0]);
    const k = nr * (1 - 0.3 * buco(N) - solco);
    return verso(m, [d[0] * k * 0.8, d[1] * k * (d[2] < 0 ? 1.16 + 0.3 * d[2] : 1.16), d[2] * k * (d[2] > 0 ? 0.8 : 0.92)]);
  }, 0, due(5, LABBRO, 0.6));

  // ---- denti: `tozzo` dà la corona piatta dei molari
  const dente = (a: V3, d: V3, l: number, r: number, osso: number, curva = 0, tozzo = false): void => {
    const asse = norm(d);
    const x = norm(cross(asse, [0, 1, 0]));
    const z = cross(asse, x);
    foglio(9, 6, (i, j) => {
      const g = i * Math.PI * 2;
      const k = r * (tozzo ? Math.pow(1 - Math.pow(j, 5), 0.6) * (1 + 0.1 * Math.sin(g * 2) * j) : Math.pow(1 - j, 0.62) * (1 + 0.2 * Math.sin(j * Math.PI)));
      return fuori(m, ...add(mad(mad(a, asse, l * j), [-1, 0, 0], curva * l * j * j), add(mul(x, Math.cos(g) * k), mul(z, Math.sin(g) * k * (tozzo ? 0.72 : 0.9)))));
    }, (_i, j) => mix(mix(GENGIVA, AVORIO, ss(0.02, 0.24, j)), [0.98, 0.95, 0.86], j), 2, () => uno(osso), (p, _i, j) => sub(p, fuori(m, ...mad(a, asse, l * j * 0.8))));
  };
  for (const q of LATI) {
    dente([0.272, 0.0265 * q, -0.005], [0.08, 0.03 * q, -1], 0.056, 0.0098, 5, 0.26);
    dente([0.286, 0.0195 * q, -0.043], [0.14, 0.2 * q, 1], 0.043, 0.0086, MANDIBOLA, 0.3);
    for (let i = 0; i < 3; i++) {
      dente([0.3 - i * i * 0.0025, (0.0036 + i * 0.0068) * q, -0.01], [0.1, 0, -1], 0.0255 + i * 0.0026, 0.0041, 5, 0.12);
      dente([0.2945 - i * i * 0.002, (0.0029 + i * 0.0052) * q, -0.039], [0.12, 0, 1], 0.0145 + i * 0.0015, 0.0034, MANDIBOLA, 0.1);
    }
    // Dietro i canini quasi un vuoto, poi molari larghi e bassi.
    for (const [t, l, r] of [[0.24, 0.007, 0.0045], [0.5, 0.013, 0.0085], [0.7, 0.0155, 0.0115], [0.92, 0.0165, 0.013]]) {
      const u = lerp(0.262, 0.152, t);
      dente([u, lerp(0.0265, 0.043, t) * q, lerp(-0.013, -0.026, t)], [0, 0, -1], l + 0.014, r, 5, 0, t > 0.3);
      dente([u - 0.007, lerp(0.021, 0.036, t) * q, lerp(-0.044, -0.05, t)], [0, 0, 1], l + 0.006, r * 0.92, MANDIBOLA, 0, t > 0.3);
    }
  }

  // ---- lingua: lunga e spessa, con un solco
  const lu = (j: number): number => lerp(0.125, 0.296, j);
  foglio(14, 20, (i, j) => {
    const g = i * Math.PI * 2;
    const largo = 0.0265 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (j - 0.7) / 0.3), 2.2))) * lerp(1.15, 0.85, j);
    const [c, s] = [Math.cos(g), Math.sin(g)];
    return fuori(m, lu(j), c * largo, LW + s * 0.008 * (j > 0.97 ? 0.3 : 1) - (s > 0 ? 0.004 * (1 - c * c) : 0) + 0.003 * c * c);
  }, (i, j) => {
    const s = Math.sin(i * Math.PI * 2);
    const solco = s > 0 ? ss(0.3, 0, Math.abs(Math.cos(i * Math.PI * 2))) : 0;
    return mix(mix([0.48, 0.25, 0.28], [0.79, 0.47, 0.5], ss(0.1, 0.6, j)), [0.58, 0.31, 0.35], solco * 0.6);
  }, 2, (_i, j) => (lu(j) < 0.215 ? due(MANDIBOLA, LINGUA, ss(0.15, 0.2, lu(j))) : due(LINGUA, PUNTA, ss(0.215, 0.262, lu(j)))), (_p, i) => verso(m, [0, Math.cos(i * Math.PI * 2), Math.sin(i * Math.PI * 2)]));

  // ---- il fondo della bocca, teso tra il muso e la mandibola
  foglio(22, 6, (i, j) => {
    const a = (i - 0.5) * Math.PI;
    const k = Math.pow(Math.abs(Math.sin(a)), 2.2);
    return fuori(m, 0.12 + 0.07 * k, Math.sin(a) * lerp(0.062, 0.05, k), lerp(-0.018, -0.06, j));
  }, (i) => mix(GOLA, NERO, ss(0.3, 0.46, Math.abs(i - 0.5))), 2, (_i, j) => due(5, MANDIBOLA, j), (p) => sub(fuori(m, 0.32, 0, -0.035), p));
};

/** Sale tra `a` e `b`, scende tra `c` e `d`. */
const arco = (t: number, a: number, b: number, c: number, d: number): number => {
  const k = Math.min(sat((t - a) / (b - a)), sat((d - t) / (d - c)));
  return k * k * (3 - 2 * k);
};
/** Lo schiocco delle mascelle di un orso teso: tre o quattro colpi secchi, poi silenzio. */
const schiocca = (t: number, id: number): number => ((t * 0.42 + id * 0.29) % 1 < 0.45 ? Math.pow(Math.max(0, Math.sin(t * 17)), 3) : 0);
/** Annusa a raffiche. */
const raffica = (t: number, id: number): number => sat(1.2 * drift(id + 40, t * 0.7) + 0.6);

/** `ringhio` sotto zero spinge le labbra in avanti, come quando soffia o raccoglie una bacca. */
function smorfia(m: Moto): Smorfia {
  const { a, t, act, go } = m;
  const id = a.id;
  const s: Smorfia = { apre: 0, ringhio: 0, lingua: 0, punta: 0, lato: 0, orecchie: [{ dietro: 0, fuori: 0, gira: 0 }, { dietro: 0, fuori: 0, gira: 0 }], piega: 0, alza: 0, occhi: 0 };
  const morto = sat(m.pose[C.dead]);
  if (morto > 0.05) {
    s.apre = 0.17 * morto;
    s.lingua = 0.4 * morto;
    s.lato = 0.6;
    s.punta = -0.4;
    for (const o of s.orecchie) [o.dietro, o.fuori] = [0.3, 0.4];
    return s;
  }
  const orecchie = (dietro: number, fuori2 = 0, gira = 0): void => {
    for (const o of s.orecchie) [o.dietro, o.fuori, o.gira] = [dietro, fuori2, gira];
  };
  /** Orecchie piccole e tonde: girano poco e una alla volta. */
  const ascolta = (k: number, ritmo = 0.45): void => s.orecchie.forEach((o, i) => {
    const g = Math.max(0, glance(id * 3 + i * 17, t * ritmo + i * 0.4));
    o.gira += k * g;
    o.dietro += k * (g * 0.22 - 0.06);
    o.fuori += k * g * 0.2;
  });
  const fiuta = (k: number): void => {
    s.naso = k * raffica(t, id) * Math.sin(t * 21);
    s.ringhio -= 0.3 * k;
    s.apre = Math.max(s.apre, 0.03 * k);
  };
  /** Lento e larghissimo; la lingua si allunga e si arriccia. */
  const sbadiglio = (k: number): void => {
    s.apre = Math.max(s.apre, k);
    s.lingua = Math.max(s.lingua, 0.6 * k);
    s.punta += 0.55 * k;
    s.ringhio = Math.max(s.ringhio, 0.35 * k);
    s.occhi = Math.max(s.occhi, sat(k * 1.8 - 0.5));
    s.alza += 0.2 * k;
    for (const o of s.orecchie) [o.dietro, o.fuori] = [o.dietro + 0.5 * k, o.fuori + 0.35 * k];
  };
  const lecca = (k: number, lato = 0): void => {
    s.apre = Math.max(s.apre, 0.2 * k);
    s.lingua = Math.max(s.lingua, 0.9 * k);
    s.punta += 1.1 * k;
    s.lato += lato * k;
  };
  const corsa = go * (m.gait[2] + m.gait[3]);
  /** Ruggisce in faccia a chi ha davanti. */
  const ruggito = (k: number): void => {
    s.apre = 0.16 + 0.68 * k;
    s.ringhio = 0.35 + 0.65 * k;
    s.lingua = 0.12 + 0.12 * k;
    s.punta = 0.15;
    s.lato = 0.1 * Math.sin(t * 13) * k;
  };

  switch (act) {
    case 'azzanna':
      s.apre = 0.38 + 0.07 * Math.sin(t * 2.3 + id);
      s.ringhio = 0.8;
      orecchie(0.75, 0.3);
      break;
    case 'cozza':
    case 'voltata':
    case 'dimena':
      ruggito(Math.pow(sat(0.45 + Math.sin(t * 2.1 + id)), 1.5) * (0.85 + 0.15 * Math.sin(t * 31)));
      orecchie(0.85, 0.45);
      break;
    case 'carica':
      // La carica finta: orecchie avanti, labbra in fuori, soffia e schiocca.
      s.ringhio = -0.7;
      s.apre = 0.04 + 0.28 * schiocca(t, id);
      orecchie(-0.15);
      break;
    case 'insegue':
    case 'fugge':
      s.apre = 0.12 + 0.16 * corsa + 0.05 * Math.sin(m.phase * Math.PI * 2);
      s.lingua = 0.3 * corsa;
      s.punta = -0.3;
      orecchie(0.2 + 0.25 * corsa, 0.15);
      break;
    case 'gela':
    case 'manca':
      s.apre = 0.02 + 0.22 * schiocca(t, id);
      s.ringhio = -0.45;
      orecchie(0.55, 0.35);
      break;
    case 'cede':
      s.apre = 0.25;
      s.lingua = 0.35;
      orecchie(0.9, 0.5);
      break;
    case 'strappa': {
      const c = (t * 0.42 + id * 0.16) % 1;
      s.apre = 0.44 * arco(c, 0.02, 0.12, 0.16, 0.26) + 0.2 * Math.pow(Math.max(0, Math.sin(t * 8.5)), 2) * arco(c, 0.55, 0.62, 0.86, 0.93);
      s.ringhio = 0.45 * arco(c, 0.05, 0.2, 0.45, 0.6);
      if (c > 0.92) lecca(1, 0.4);
      ascolta(0.6);
      break;
    }
    case 'bruca':
    case 'sgranocchia': {
      // Le labbra vanno a prendere il boccone, la lingua lo tira dentro, poi mastica con calma.
      const c = (t * 0.36 + id * 0.21) % 1;
      const prende = arco(c, 0, 0.08, 0.2, 0.3);
      s.ringhio = -0.95 * prende;
      s.apre = 0.17 * prende + 0.15 * Math.pow(Math.max(0, Math.sin(t * 7.5)), 1.5) * arco(c, 0.3, 0.38, 0.92, 1);
      s.lingua = 0.5 * arco(c, 0.08, 0.14, 0.18, 0.26);
      s.lato = 0.25 * Math.sin(t * 7.5);
      s.naso = 0.35 * prende * Math.sin(t * 19);
      ascolta(0.8);
      break;
    }
    case 'pesca':
      s.apre = (t * 0.4 + id * 0.3) % 1 > 0.8 && go < 0.4 ? 0.6 : 0.03;
      orecchie(-0.12);
      break;
    case 'beve': {
      // Lappa piano; ogni tanto alza le labbra bagnate.
      const c = Math.sin(t * 11);
      s.apre = 0.17 + 0.05 * c;
      s.lingua = 0.45 + 0.4 * c;
      s.punta = -0.6 - 0.35 * c;
      ascolta(0.7, 0.6);
      break;
    }
    case 'fiuta':
    case 'scava':
      fiuta(1);
      ascolta(0.7);
      break;
    case 'ritto':
      // In piedi si fa portare gli odori dal vento: il naso lavora, le orecchie stanno avanti.
      fiuta(1);
      orecchie(-0.18, -0.05);
      ascolta(0.7, 0.8);
      if ((t * 0.19 + id * 0.4) % 1 > 0.93) lecca(1);
      break;
    case 'gratta':
      // Contro il tronco è beato: occhi chiusi, labbro molle.
      s.apre = 0.1 + 0.06 * Math.sin(t * 4.4);
      s.lingua = 0.25;
      s.occhi = 0.75;
      s.piega = 0.16 * Math.sin(t * 2.2);
      orecchie(0.3, 0.35);
      break;
    case 'stira': {
      const c = (m.since % 5) / 5;
      orecchie(0.2);
      sbadiglio(arco(c, 0.42, 0.62, 0.78, 0.9));
      break;
    }
    case 'lecca':
    case 'cura':
    case 'pulisce': {
      const k = Math.pow(Math.max(0, Math.sin(t * 4.6)), 0.8);
      s.apre = 0.08 + 0.14 * k;
      s.lingua = 0.75 * k;
      s.punta = 0.4 - 0.8 * k;
      orecchie(0.2, 0.2);
      ascolta(0.4);
      break;
    }
    case 'rotola':
      s.apre = 0.28 + 0.08 * Math.sin(t * 2.6);
      s.lingua = 0.45;
      s.lato = 0.6;
      orecchie(0.15, 0.4);
      break;
    case 'gioca':
      s.apre = 0.36 + 0.16 * Math.sin(t * 4.5 + id);
      s.lingua = 0.25;
      orecchie(0.2 + 0.35 * drift(id, t * 1.2), 0.25);
      s.piega = 0.32 * drift(id + 2, t * 0.9);
      break;
    case 'dorme':
      s.apre = 0.03 + 0.03 * Math.sin(t * 1.3);
      s.ringhio = -0.25 * Math.max(0, Math.sin(t * 1.3));
      orecchie(0.2, 0.3);
      break;
    case 'allerta':
    case 'sentinella':
      if (a.fear > 0.3 || a.state.startsWith('ringhia')) {
        s.ringhio = -0.5;
        s.apre = 0.02 + 0.26 * schiocca(t, id);
        orecchie(0.65, 0.3);
      } else {
        orecchie(-0.16, -0.05);
        ascolta(0.6, 0.7);
        fiuta(0.6);
      }
      break;
    default:
      orecchie(0.35 * corsa);
      ascolta(1 - 0.5 * corsa);
  }
  const quieto = act === 'niente' || act === 'attende';
  const affanno = act === 'ansima' ? 1 : quieto || act === 'manca' ? sat((0.72 - a.breath) / 0.35) : 0;
  if (affanno > 0) {
    const f = Math.sin(t * 11);
    s.apre = Math.max(s.apre, affanno * (0.32 + 0.07 * f));
    s.lingua = Math.max(s.lingua, affanno * (0.6 + 0.12 * f));
    s.punta = -0.45 * affanno;
  } else if (quieto) {
    s.apre = Math.max(s.apre, 0.05 * go * m.gait[1] + 0.2 * corsa);
    // Cammina e intanto annusa; da fermo ogni tanto si passa la lingua sul naso o sbadiglia.
    if (corsa < 0.3) fiuta(0.45);
    const c = (t * 0.037 + id * 0.37) % 1;
    if (go < 0.2 && a.fear < 0.2) {
      sbadiglio(arco(c, 0.1, 0.13, 0.16, 0.18));
      lecca(arco(c, 0.5, 0.51, 0.515, 0.53) + arco(c, 0.54, 0.55, 0.555, 0.57), 0.5 * Math.sin(t * 2.6));
    }
  }
  if (m.shot === 'risveglio') sbadiglio(arco(m.part('risveglio'), 0.2, 0.5, 0.68, 0.9));
  if (m.shot === 'morso') {
    s.apre = Math.max(s.apre, 0.45 * m.blow('morso'));
    s.ringhio = Math.max(s.ringhio, 0.5 * m.blow('morso'));
  }
  if (m.shot === 'scrollata') orecchie(0.2 + 0.6 * Math.sin(t * 26) * m.blow('scrollata'), 0.4);
  if (m.prey) {
    s.apre = Math.max(0.28, Math.min(s.apre, 0.38));
    s.ringhio = Math.max(s.ringhio, 0.15);
    s.lingua = 0;
  }
  if (a.ferite > 0.4 || (a.fear > 0.6 && act !== 'carica')) for (const o of s.orecchie) o.dietro = Math.max(o.dietro, 0.55);
  s.lingua = Math.min(1, s.lingua);
  return s;
}

export const TESTA_ORSO: Testa = {
  ossa(m) {
    const f = (u: number, w: number): V3 => fuori(m, u, 0, w);
    return [[f(...m.cardine), f(0.29, -0.052)], [f(0.165, LW), f(0.235, LW)], [f(0.235, LW), f(0.296, LW)], [f(0.2, 0), f(0.3, 0)]];
  },
  // Le labbra e, meno, la punta del naso si muovono insieme.
  labbro(m, p) {
    const [u, , w] = dentro(m, p);
    return Math.max(ss(0.02, -0.02, w) * ss(0.16, 0.23, u), 0.6 * ss(0.23, 0.31, u));
  },
  orlo(m, p, n, c) {
    const [u, v, w] = dentro(m, p);
    const giu = -suDi(m, n);
    const bocca = ss(0.13, 0.17, u) * ss(-0.01, -0.024, w);
    const nero = bocca * ss(0.5, 0.74, giu);
    const largo = lerp(0.044, 0.022, sat((u - 0.165) / 0.135));
    const rosa = bocca * ss(0.8, 0.93, giu) * ss(largo, largo * 0.75, Math.abs(v));
    const naso = ss(0.319, 0.329, u) * ss(-0.014, 0, w);
    const q = mix(mix([c[0], c[1], c[2]], NERO, Math.max(nero, naso * 0.8)), PALATO, rosa);
    return [...q, c[3] * (1 - Math.max(nero, naso))];
  },
  mento(m) {
    return (p, n) => {
      const [u, v] = dentro(m, p);
      const su = suDi(m, n);
      const nero = ss(0.35, 0.65, su) * ss(0.12, 0.155, u);
      const largo = lerp(0.05, 0.022, sat((u - 0.11) / 0.17));
      const rosa = ss(0.72, 0.9, su) * ss(largo, largo * 0.7, Math.abs(v));
      const pelo = mix(PELO, m.mento, ss(0.1, 0.2, u));
      return [...mix(mix(pelo, NERO, nero), GENGIVA, rosa), (0.004 + 0.007 * ss(0.3, 0.24, u) + 0.026 * ss(0.25, 0.09, u)) * (1 - nero)];
    };
  },
  faccia,
  cerniera: [0.085, 0.14],
  fitto: 0.36,
  presa: [0.25, -0.03],
  smorfia,
  muovi(m, f, vivo, figlia) {
    const apre = Math.max(0, Math.min(1.05, f.apre.x));
    const via = sat(f.lingua.x) * sat(apre * 7);
    const punta = Math.max(-1.3, Math.min(1.3, f.punta.x)) * sat(apre * 7);
    figlia(MANDIBOLA, 5, m.cardine[0], m.cardine[1], apre * 0.76 - 0.05 * (1 - sat(apre * 5)));
    const su = sat(f.ringhio.x) * vivo;
    // Le labbra in fuori: il naso si allunga e fruga, su e giù e di lato.
    const avanti = sat(-f.ringhio.x) * vivo;
    const fruga = f.naso * vivo;
    figlia(LABBRO, 5, 0.2, 0, 0.09 * avanti - 0.025 * su + 0.045 * fruga, 0.05 * fruga * Math.sign(f.lato.x || 1), 1 + 0.1 * avanti, [0.013 * avanti - 0.007 * su, 0.0125 * su + 0.002 * fruga]);
    figlia(LINGUA, MANDIBOLA, 0.165, LW, -0.17 * via - 0.2 * Math.max(0, punta) - 0.05 * sat(apre * 2), f.lato.x * 0.22 * via, 1 + 0.34 * via, [0.03 * via, 0.006 * via]);
    figlia(PUNTA, LINGUA, 0.235, LW, punta > 0 ? -1.2 * punta : 0.75 * via * (0.4 - punta), f.lato.x * 0.35 * via, 1 + 0.45 * via);
  },
};
