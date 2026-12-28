import type { Kind } from '../sim/species.ts';
import { PASSO_V, add, cross, mad, mix, mul, norm, rivesti, scrivi, sub, type Pelle, type Prim } from './pelle3d.ts';
import type { Peli, V3 } from './specie3d.ts';

/**
 * I corpi di chi non è un mammifero di terra: uccelli, pipistrello, rettili, rana, pesci, insetti.
 * Tutti lunghi 1 dal muso alla coda, con x in avanti, y a sinistra, z in alto e i piedi a quota zero.
 * Un corpo è fatto di volumi fusi (la pelle), tubi (zampe, becchi, antenne) e fogli (penne, membrane, pinne).
 */

/** Un osso: da quale dipende e attorno a quale punto ruota. */
export interface Osso {
  su: number;
  at: V3;
}
/** Osso, prima sfera (x, y, z, raggio), seconda sfera, fusione, schiacciamento dei fianchi. */
type Volume = { b: number; a: V3; ra: number; c: V3; rc: number; k?: number; sy?: number };
interface Tubo {
  p: [V3, number, number][];
  c: (t: number, su: number, giro: number) => V3;
  lati?: number;
}
interface Palla {
  at: V3;
  r: number;
  c: V3;
  b: number;
  /** 1 occhio che si chiude, 2 lucido. */
  m?: 1 | 2;
  sq?: V3;
}
/** 4 penne, 5 membrana trasparente, 6 foglio pieno. */
interface Foglio {
  m: 4 | 5 | 6;
  nu: number;
  nv: number;
  p: (u: number, v: number) => V3;
  c: (u: number, v: number) => V3;
  /** Due ossa e quanto conta la seconda. */
  b: (u: number, v: number) => [number, number, number];
  /** Quante penne o nervature da un capo all'altro. */
  n: number;
  /** Penne: quanto sono staccate in punta. Membrane: quanto sono opache. */
  k?: (u: number, v: number) => number;
}
export interface Forma {
  ossa: Osso[];
  vol: Volume[];
  /** Finezza della maglia: quante celle in una lunghezza. */
  celle: number;
  colore: (p: V3, n: V3, b: number) => Peli;
  tubi: Tubo[];
  palle: Palla[];
  fogli: Foglio[];
  /** Riflesso di chitina, squame bagnate o pelle umida. */
  lustro: number;
  squame: number;
  /** Il pelo più lungo: zero se è nudo. Lo misura chi costruisce lo scheletro. */
  pelo?: number;
  /** Lunghezza rispetto al lato della figura piatta: tiene la grandezza di prima. */
  lungo: number;
  dati: Dati;
}
/** Ciò che serve a chi mette in posa. */
export interface Dati {
  tilt: number;
  /** Quota del centro del corpo quando sta in piedi. */
  alto: number;
  muso: V3;
  gamba: number;
  cammina: boolean;
  ali: number;
  /** La perpendicolare alla coda, attorno a cui si apre il ventaglio. */
  coda?: V3;
}

const ss = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const W: V3 = [0.95, 0.93, 0.89];
const K: V3 = [0.1, 0.095, 0.105];
const spec = (p: V3, q: number): V3 => [p[0], p[1] * q, p[2]];
const LATI = [1, -1];
const nessuno: Dati = { tilt: 0, alto: 0, muso: [0.5, 0, 0], gamba: 0, cammina: false, ali: 0 };

// ------------------------------------------------------------------ uccelli

/** Ossa: 0 corpo, 1-2 collo, 3 testa, 4 becco sotto, 5 coda, 6-8 e 9-11 ali aperte, 12-13 ali chiuse, 14-16 e 17-19 zampe, 20-21 punte delle dita, 22-23 lati della coda. */
interface Uccello {
  tilt: number;
  /** Lunghezza del tronco, raggio della groppa e del petto. */
  corpo: [number, number, number];
  gamba: number;
  /** Centro della testa rispetto al petto, raggio della testa e del collo. */
  testa: [number, number, number, number];
  /** Gomito del collo per chi l'ha lungo. */
  collo?: [number, number];
  /** Lunghezza, raggio, quanto curva in giù. */
  becco: [number, number, number];
  /** Lunghezza, larghezza in punta, forcella (sotto zero: cuneo), quanto pende rispetto al tronco. */
  coda: [number, number, number, number];
  /** Apertura di un'ala, lunghezza delle penne del braccio, delle remiganti, quanto sono staccate. */
  ala: [number, number, number, number];
  /** Quante remiganti si staccano a dita, ognuna una penna intera, e quanto è larga una. */
  dita?: [number, number];
  /** Lunghezza delle penne dalla spalla alla punta, a passi uguali, in aperture. */
  lame?: number[];
  /** Di quanto si apre il ventaglio della mano: poco in chi ha ali a falce. */
  apre?: number;
  /** Copritrici, sopra (1) e sotto (-1). */
  cCop?: (u: number, v: number, lato: number) => V3;
  /** Fin dove arrivano le ali chiuse, in lunghezze di coda. */
  chiusa?: number;
  /** Testa allungata: quanto il muso sporge, in raggi. */
  cranio?: number;
  /** Arcata sopra l'occhio: lo sguardo dei rapaci. */
  ciglio?: V3;
  /** Quanto è largo di spalle, rispetto a un corpo tondo. */
  spalle?: number;
  /** Quanto sono grosse le cosce piumate. */
  coscia?: number;
  zampa: [number, V3, V3];
  cammina?: boolean;
  occhio: [number, V3];
  lungo: number;
  piuma: number;
  cBecco: [V3, V3];
  /** `h` è la posizione sulla testa in raggi, `lungo` da groppa a petto, `su` da pancia a dorso. */
  colore: (h: V3, lungo: number, su: number, b: number, p: V3) => V3;
  /** Ala: `u` dalla spalla alla punta, `v` dall'osso alla punta della penna. */
  cAla: (u: number, v: number) => V3;
  cCoda: (u: number, v: number) => V3;
  gufo?: boolean;
}

function uccello(s: Uccello): Forma {
  const A: V3 = [Math.cos(s.tilt), 0, Math.sin(s.tilt)];
  const N: V3 = [-A[2], 0, A[0]];
  const [L, r0, r1] = s.corpo;
  const alto = s.gamba + r1 * 0.75;
  const C: V3 = [0, 0, alto];
  const R = mad(C, A, -L / 2);
  const B = mad(C, A, L / 2);
  const H = add(B, [s.testa[0], 0, s.testa[1]]);
  const hr = s.testa[2];
  const cr = s.testa[3];
  const G = s.collo ? add(B, [s.collo[0], 0, s.collo[1]]) : mix(B, H, 0.5);
  const ossa: Osso[] = [{ su: -1, at: C }, { su: 0, at: mad(B, A, -r1 * 0.2) }, { su: 1, at: G }, { su: 2, at: mad(H, [1, 0, 0], -hr * 0.3) }, { su: 3, at: add(H, [hr * 0.8, 0, -hr * 0.15]) }, { su: 0, at: mad(R, A, -r0 * 0.4) }];
  const S = add(mad(mad(C, A, L * 0.32), N, r1 * 0.42), [0, r1 * 0.55, 0]);
  const [span, cord, rem, dita] = s.ala;
  const polso = mad(add(S, [0, span * 0.4, 0]), A, span * 0.09);
  const gomito = mad(add(S, [0, span * 0.2, 0]), A, -span * 0.02);
  const fine = mad(add(S, [0, span * 0.54, 0]), A, span * 0.05);
  for (const q of LATI) ossa.push({ su: 0, at: spec(S, q) }, { su: q > 0 ? 6 : 9, at: spec(gomito, q) }, { su: q > 0 ? 7 : 10, at: spec(polso, q) });
  const S2 = mad(mad(C, A, L * 0.42), N, r1 * 0.1);
  for (const q of LATI) ossa.push({ su: 0, at: add(S2, [0, r1 * 0.5 * q, 0]) });
  // La zampa: anca dentro le piume, caviglia che piega all'indietro, dita.
  const hz = s.gamba + r1 * 0.3;
  const anca: V3 = [0, r1 * 0.45, hz];
  const cav: V3 = [-hz * 0.16, r1 * 0.45, hz * 0.52];
  const pie: V3 = [0.01, r1 * 0.45, s.zampa[0] * 0.8];
  for (const q of LATI) ossa.push({ su: 0, at: spec(anca, q) }, { su: q > 0 ? 14 : 17, at: spec(cav, q) }, { su: q > 0 ? 15 : 18, at: spec(pie, q) });

  for (const q of LATI) ossa.push({ su: q > 0 ? 8 : 11, at: spec(add(fine, mad([0, 0, 0], [0, 1, 0], span * 0.16)), q) });
  const rad = mad(R, A, -r0 * 0.3);
  for (const _ of LATI) ossa.push({ su: 5, at: rad });

  const vol: Volume[] = [
    { b: 0, a: R, ra: r0, c: B, rc: r1, k: r1 * 0.5, sy: s.spalle ? 1 / s.spalle : 1 },
    { b: 0, a: mad(R, A, r0), ra: r0 * 0.9, c: mad(R, A, -r0 * 0.9), rc: r0 * 0.35, k: r0 },
    { b: 1, a: B, ra: Math.min(r1 * 0.8, cr * 1.25), c: G, rc: cr, k: cr * 0.9 },
    { b: 2, a: G, ra: cr, c: H, rc: cr * 0.92, k: cr * 0.8 },
    { b: 3, a: mad(H, [1, 0, 0], -hr * 0.12), ra: hr, c: mad(H, [1, 0, -0.1], hr * (s.cranio ?? 0.2)), rc: hr * (s.cranio ? 0.74 : 0.86), k: hr * 0.5 },
  ];
  for (const q of LATI) vol.push({ b: q > 0 ? 14 : 17, a: spec(anca, q), ra: r1 * (s.coscia ?? 0.38), c: mix(spec(anca, q), spec(cav, q), 0.8), rc: s.zampa[0] * (s.coscia ? 2.3 : 1.5), k: r1 * 0.3 });

  const tubi: Tubo[] = [];
  const palle: Palla[] = [];
  const zr = s.zampa[0];
  for (const q of LATI) {
    const [b0, b1, b2] = q > 0 ? [14, 15, 16] : [17, 18, 19];
    tubi.push({ p: [[spec(mix(anca, cav, 0.6), q), zr * 1.5, b0], [spec(cav, q), zr * 1.15, b0], [spec(cav, q), zr * 1.15, b1], [spec(pie, q), zr * 0.9, b1]], c: (t) => (t < 0.25 ? s.zampa[1] : s.zampa[2]) });
    const d = s.ciglio ? zr * 4.6 : Math.max(zr * 7, s.gamba * 0.3);
    for (const [an, l] of [[0, 1], [0.5, 0.85], [-0.5, 0.85], [Math.PI, 0.7]]) tubi.push({ p: [[spec(pie, q), zr * 0.95, b2], [add(spec(pie, q), [Math.cos(an) * d * l * 0.55, Math.sin(an) * d * l * 0.55, zr * 0.25]), zr * 0.8, b2], [[pie[0] + Math.cos(an) * d * l, pie[1] * q + Math.sin(an) * d * l, zr * 0.25], zr * 0.3, b2]], c: (t) => (s.ciglio && t > 0.8 ? K : mul(s.zampa[2], 0.9)), lati: 4 });
  }
  const [bl, br, bc] = s.becco;
  const sopra: Tubo['p'] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    sopra.push([[H[0] + hr * (s.cranio ? s.cranio + 0.5 : 0.82) + bl * t * (1 - 0.18 * bc * t), 0, H[2] - hr * 0.08 + br * 0.3 - bl * bc * t * t * 0.55], br * Math.pow(1 - t, 0.8) + br * 0.08, 3]);
  }
  tubi.push({ p: sopra, c: (t) => mix(s.cBecco[0], s.cBecco[1], s.ciglio ? ss(0.2, 0.42, t) : t), lati: 6 });
  tubi.push({ p: sopra.slice(0, 6).map(([p, r]) => [add(p, [0, 0, -r * 0.55]), r * 0.62, 4]), c: (t) => mul(mix(s.cBecco[0], s.cBecco[1], t), 0.8), lati: 5 });
  const muso = add(sopra[6][0], [0, 0, 0]);
  const [or, oc] = s.occhio;
  for (const q of LATI) {
    const d = norm(s.gufo ? [0.9, 0.42 * q, 0.16] : [0.5, 0.82 * q, 0.2]);
    const c = add(mad(H, [1, 0, 0], hr * 0.05), mul(d, hr * (s.gufo ? 0.93 : 0.9)));
    if (s.ciglio) palle.push({ at: add(mad(c, d, or * 0.35), [or * 0.2, 0, or * 1.25]), r: or * 1.9, c: s.ciglio, b: 3, sq: [1.15, 0.55, 0.42], m: 2 });
    if (oc !== K) palle.push({ at: c, r: or * 1.35, c: oc, b: 3, m: 2 });
    palle.push({ at: mad(c, d, or * (oc !== K ? 0.6 : 0)), r: or, c: [0.05, 0.04, 0.04], b: 3, m: 1 });
  }

  const fogli: Foglio[] = [];
  const [nd, wd0] = s.dita ?? [0, 0];
  // Fin dove le penne formano un ventaglio unico; oltre, ogni dito è una penna a sé.
  const uf = nd ? 0.62 : 1;
  const giro = (u: number): number => 0.03 + (s.apre ?? (nd ? 1.66 : 1.45)) * Math.max(0, (u - 0.3) / 0.7);
  const lunga = (u: number): number => {
    if (!s.lame) return span * (u < 0.4 ? lerp(cord, cord * 0.96, u / 0.4) : lerp(cord * 0.96, rem, ss(0.4, 0.8, u)) * (1 - 0.18 * ss(0.85, 1, u)));
    const x = u * (s.lame.length - 1);
    const n = Math.min(s.lame.length - 2, Math.floor(x));
    return span * lerp(s.lame[n], s.lame[n + 1], x - n);
  };
  const osso = (u: number): V3 => (u < 0.2 ? mix(S, gomito, u / 0.2) : u < 0.4 ? mix(gomito, polso, (u - 0.2) / 0.2) : mix(polso, fine, (u - 0.4) / 0.6));
  /** Un punto dell'ala sinistra: penna `u`, a `v` della sua lunghezza. */
  const vela = (u: number, v: number): V3 => {
    const g = giro(u);
    const l = lunga(u) * v;
    // Il profilo: appena inarcato, le punte si alzano.
    return add(mad(mad(osso(u), A, -Math.cos(g) * l), N, 0.035 * span * Math.sin(v * 2.6) + (u > 0.4 ? 0.1 * span * v * v * dita * (u - 0.4) : 0)), [0, Math.sin(g) * l, 0]);
  };
  const cop = s.cCop ?? ((u: number, v: number): V3 => s.cAla(u, v * 0.5));
  for (const q of LATI) {
    const bo = q > 0 ? 6 : 9;
    const bp = q > 0 ? 20 : 21;
    const pesi = (u: number): [number, number, number] => (u < 0.14 ? [bo, bo, 0] : u < 0.26 ? [bo, bo + 1, (u - 0.14) / 0.12] : u < 0.34 ? [bo + 1, bo + 1, 0] : u < 0.48 ? [bo + 1, bo + 2, (u - 0.34) / 0.14] : [bo + 2, bo + 2, 0]);
    fogli.push({
      m: 4, nu: 40, nv: 8, n: nd ? 17 : 20, p: (u, v) => spec(vela(u * uf, v), q), c: (u, v) => s.cAla(u * uf, v), b: (u) => pesi(u * uf),
      k: (u) => (nd ? 0 : dita * ss(0.55, 0.75, u)),
    });
    // Le copritrici, sopra e sotto: danno spessore all'ala e nascondono l'attacco delle penne.
    for (const lato of [1, -1]) for (const [fin, nn, alto2] of lato > 0 ? [[0.56, 19, 0.35], [0.34, 24, 0.75]] : [[0.5, 19, -0.5]]) fogli.push({
      m: 4, nu: 26, nv: 4, n: nn,
      p: (u, v) => {
        const w = u * 0.97;
        return spec(mad(vela(w, v * fin * (1 - 0.35 * ss(0.5, 1, w))), N, span * 0.02 * alto2 * (1 - 0.75 * v)), q);
      },
      c: (u, v) => cop(u * 0.97, v * fin, lato), b: (u) => pesi(u * 0.97),
    });
    // Il bordo davanti: braccio e mano, coperti di piume.
    const br2 = span * 0.016;
    tubi.push({
      p: [[spec(S, q), br2 * 1.5, bo], [spec(gomito, q), br2 * 1.15, bo], [spec(gomito, q), br2 * 1.15, bo + 1], [spec(polso, q), br2, bo + 1], [spec(polso, q), br2, bo + 2], [spec(fine, q), br2 * 0.45, bo + 2]],
      c: (t, su) => cop(t, 0.02, su < -0.2 ? -1 : 1), lati: 6,
    });
    for (let i = 0; i < nd; i++) {
      const u0 = lerp(uf + 0.02, 1, i / (nd - 1));
      const g = giro(u0);
      const l = lunga(u0);
      const O = mad(osso(u0), N, span * 0.004 * (i - nd));
      const avanti: V3 = add(mul(A, -Math.cos(g)), [0, Math.sin(g), 0]);
      const fianco: V3 = add(mul(A, Math.sin(g)), [0, Math.cos(g), 0]);
      fogli.push({
        m: 4, nu: 4, nv: 12, n: 1,
        p: (u, v) => {
          // Larga alla base, poi si stringe di colpo: è l'intaglio che apre le dita.
          const w = wd0 * span * lerp(1.35, 0.78, ss(0.3, 0.52, v)) * lerp(1, 0.8, v);
          return spec(add(mad(mad(O, avanti, l * v), fianco, (0.5 - u) * w - 0.05 * l * v * v), mul(N, l * 0.2 * dita * v * v + 0.035 * span * Math.sin(v * 2.6))), q);
        },
        c: (_u, v) => s.cAla(u0, v),
        b: (_u, v) => [bo + 2, bp, ss(0.3, 0.85, v)],
      });
    }
    // L'ala chiusa: una foglia che avvolge il fianco.
    const lw = s.chiusa ? L * 0.92 + r0 * 0.3 + s.coda[0] * s.chiusa : L * 0.82 + r0 + s.coda[0] * 0.3 + rem * span * 0.18;
    const cw = q > 0 ? 12 : 13;
    fogli.push({
      m: 4, nu: 9, nv: 18, n: 9,
      p: (u, v) => {
        const x = L * 0.42 - lw * v;
        const k = (x + L / 2) / L;
        const rr = (k > 0 ? lerp(r0, r1, Math.min(1, k)) : r0 * Math.max(0.24, 1 + k * 2.2)) * 1.04 + 0.008 + s.piuma * 0.75;
        const m = 0.62 + 0.32 * v;
        const wd = 0.78 * Math.pow(Math.sin(Math.PI * (0.1 + 0.88 * Math.pow(v, 0.72))), 0.6);
        const th = m + (u - 0.5) * 2 * wd;
        return add(mad(mad(C, A, x), N, Math.sin(th) * rr - 0.04 * r1), [0, Math.cos(th) * rr * q * (s.spalle ? lerp(s.spalle, 1, ss(0.4, 0.8, v)) : 1), 0]);
      },
      c: (u, v) => s.cAla(0.25 + 0.6 * v * (1 - 0.6 * u), 0.12 + 0.8 * Math.max(v * 0.8, (0.75 - u) * ss(0.12, 0.5, v))),
      b: () => [cw, cw, 0],
    });
    // Le copritrici dell'ala chiusa: la spalla ha le sue penne corte, a scaglie.
    if (s.chiusa) for (const [fin, nn, fuori] of [[0.62, 9, 0.006], [0.4, 12, 0.012]]) fogli.push({
      m: 4, nu: 12, nv: 8, n: nn,
      p: (u, v) => {
        const x = L * 0.44 - lw * v * fin * (0.72 + 0.28 * Math.sin(Math.PI * u));
        const k = (x + L / 2) / L;
        const rr = (k > 0 ? lerp(r0, r1, Math.min(1, k)) : r0 * Math.max(0.24, 1 + k * 2.2)) * 1.04 + 0.008 + s.piuma * 0.75 + fuori * (1 - 0.7 * v);
        const w2 = v * fin;
        const wd = 0.76 * Math.pow(Math.sin(Math.PI * (0.1 + 0.88 * Math.pow(w2, 0.72))), 0.6);
        const th = 0.62 + 0.32 * w2 + (u - 0.5) * 2 * wd;
        return add(mad(mad(C, A, x), N, Math.sin(th) * rr - 0.04 * r1), [0, Math.cos(th) * rr * q * (s.spalle ?? 1), 0]);
      },
      c: (u, v) => cop(0.3 + 0.3 * u, 0.1 + 0.4 * v, 1), b: () => [cw, cw, 0],
    });
  }
  const [cl, cwid, fork, pend] = s.coda;
  const T: V3 = [Math.cos(s.tilt + pend), 0, Math.sin(s.tilt + pend)];
  const TN: V3 = [-T[2], 0, T[0]];
  fogli.push({
    m: 4, nu: 12, nv: 10, n: nd ? 12 : 8,
    p: (u, v) => {
      const e = u * 2 - 1;
      const l = cl * (1 + (fork > 0 ? -fork * (1 - Math.abs(e)) : fork * Math.abs(e) ** 1.5)) * v;
      return add(mad(mad(rad, T, -l), TN, r0 * 0.3 * (1 - v) - 0.12 * cwid * e * e), [0, e * lerp(r0 * 0.55, cwid, Math.pow(v, 0.8)), 0]);
    },
    // Il ventaglio si apre dai lati: le penne di mezzo restano ferme.
    c: s.cCoda, b: (u) => [5, u < 0.5 ? 23 : 22, Math.abs(u * 2 - 1)],
  });
  return {
    ossa, vol, celle: 60, tubi, palle, fogli, lustro: 0, squame: 0, lungo: s.lungo,
    dati: { tilt: s.tilt, alto, muso, gamba: hz, cammina: !!s.cammina, ali: 6, coda: TN },
    colore: (p, n, b) => {
      const h = mul(sub(p, H), 1 / hr);
      const d = sub(p, C);
      const c = s.colore(h, (d[0] * A[0] + d[2] * A[2]) / L + 0.5, n[0] * N[0] + n[2] * N[2], b, p);
      const f = b === 3 ? 0.55 * ss(1.05, 0.7, h[0]) : b > 13 ? 0.6 : 1;
      return [...c, s.piuma * f];
    },
  };
}
const barre = (v: number, n: number): number => ss(0.25, 0.6, Math.sin(v * n * TAU));

const FORME: Partial<Record<Kind, () => Forma>> = {
  cinciallegra: () => uccello({
    tilt: 0.42, corpo: [0.2, 0.075, 0.135], gamba: 0.13, testa: [0.075, 0.115, 0.115, 0.105], becco: [0.07, 0.022, 0.1], coda: [0.38, 0.07, 0.08, -0.12], ala: [0.62, 0.42, 0.5, 0.15],
    zampa: [0.0085, [0.8, 0.78, 0.4], [0.36, 0.42, 0.5]], occhio: [0.017, K], lungo: 0.93, piuma: 0.02, cBecco: [[0.13, 0.12, 0.13], [0.2, 0.19, 0.2]],
    colore: (h, l, su, b, p) => {
      if (b >= 2 && b < 5 && h[2] > -1.15) {
        // Cappuccio nero, guance bianche.
        const guancia = ss(0.62, 0.46, Math.hypot(h[0] + 0.1, (h[2] + 0.2) * 1.15)) * ss(0.3, 0.5, Math.abs(h[1]));
        return mix([0.09, 0.1, 0.14], W, guancia);
      }
      const giallo: V3 = [0.9, 0.79, 0.22];
      const c = mix(giallo, [0.45, 0.53, 0.27], ss(0.05, 0.45, su));
      return mix(c, [0.09, 0.1, 0.13], ss(0.032, 0.02, Math.abs(p[1])) * ss(-0.2, -0.5, su) * ss(0.02, 0.2, l));
    },
    cAla: (u, v) => (v > 0.36 && v < 0.46 && u > 0.1 ? [0.9, 0.92, 0.94] : v < 0.36 ? [0.42, 0.53, 0.62] : mix([0.27, 0.32, 0.4], [0.5, 0.6, 0.72], ss(0.6, 0.2, v))),
    cCoda: (u) => (Math.abs(u - 0.5) > 0.44 ? W : [0.33, 0.42, 0.54]),
  }),
  pettirosso: () => uccello({
    tilt: 0.52, corpo: [0.2, 0.08, 0.15], gamba: 0.16, testa: [0.075, 0.125, 0.12, 0.115], becco: [0.075, 0.018, 0.08], coda: [0.34, 0.06, 0.02, -0.18], ala: [0.62, 0.42, 0.5, 0.15],
    zampa: [0.0085, [0.72, 0.62, 0.48], [0.43, 0.29, 0.2]], occhio: [0.021, K], lungo: 0.92, piuma: 0.022, cBecco: [[0.25, 0.19, 0.15], [0.17, 0.13, 0.11]],
    colore: (h, l, su, b) => {
      const o: V3 = [0.87, 0.41, 0.13];
      const m: V3 = [0.46, 0.38, 0.27];
      if (b >= 3 && b < 5) return mix(m, o, ss(-0.25, 0.25, h[0] - h[2] * 0.9));
      const c = mix([0.9, 0.86, 0.78], m, ss(-0.1, 0.35, su));
      return mix(c, o, ss(0.5, 0.72, l) * ss(0.4, 0, su));
    },
    cAla: (_u, v) => mix([0.47, 0.38, 0.27], [0.36, 0.29, 0.22], v), cCoda: (_u, v) => mix([0.5, 0.37, 0.24], [0.38, 0.29, 0.21], v),
  }),
  cuculo: () => uccello({
    tilt: 0.3, corpo: [0.24, 0.065, 0.1], gamba: 0.075, testa: [0.085, 0.085, 0.078, 0.072], becco: [0.065, 0.016, 0.3], coda: [0.44, 0.095, -0.28, -0.1], ala: [0.68, 0.3, 0.56, 0.25],
    zampa: [0.0085, [0.75, 0.75, 0.74], [0.85, 0.66, 0.22]], occhio: [0.0115, [0.93, 0.7, 0.16]], lungo: 1.02, piuma: 0.015, cBecco: [[0.8, 0.65, 0.25], [0.18, 0.17, 0.18]],
    colore: (_h, l, su, b, p) => {
      const g: V3 = [0.5, 0.54, 0.6];
      if (b > 0 && b < 5) return g;
      return mix(mix(W, [0.24, 0.25, 0.28], barre(p[2] + p[0] * 0.6, 26) * 0.85), g, Math.max(ss(-0.05, 0.3, su), ss(0.72, 0.85, l)));
    },
    cAla: (_u, v) => mix([0.47, 0.5, 0.56], [0.3, 0.32, 0.37], v), cCoda: (_u, v) => (v > 0.93 ? W : mix([0.4, 0.43, 0.5], [0.2, 0.21, 0.25], v)),
  }),
  rondine: () => uccello({
    tilt: 0.12, corpo: [0.26, 0.055, 0.092], gamba: 0.045, testa: [0.095, 0.045, 0.082, 0.078], becco: [0.04, 0.018, 0.1], coda: [0.36, 0.085, 0.32, 0], ala: [1, 0.2, 0.62, 0.04], apre: 1.12, lame: [0.2, 0.2, 0.2, 0.2, 0.2, 0.21, 0.23, 0.27, 0.34, 0.43, 0.53],
    zampa: [0.007, [0.6, 0.5, 0.4], [0.28, 0.2, 0.17]], occhio: [0.0135, K], lungo: 0.92, piuma: 0.014, cBecco: [K, K],
    colore: (h, l, su, b) => {
      const m: V3 = [0.47, 0.38, 0.29];
      if (b >= 3 && b < 5) return mix(W, m, ss(-0.25, 0, h[2]));
      // La rondine riparia ha una fascia bruna sul petto.
      return mix(mix(W, m, ss(0, 0.3, su)), m, ss(0.76, 0.82, l) * ss(0.98, 0.92, l) * 0.9);
    },
    cAla: (_u, v) => mix([0.45, 0.36, 0.28], [0.3, 0.24, 0.2], v), cCoda: () => [0.38, 0.3, 0.24],
  }),
  gruccione: () => uccello({
    tilt: 0.62, corpo: [0.22, 0.055, 0.09], gamba: 0.05, testa: [0.075, 0.1, 0.075, 0.07], becco: [0.15, 0.017, 0.45], coda: [0.4, 0.05, -0.12, 0.05], ala: [0.66, 0.3, 0.55, 0.1],
    zampa: [0.0075, [0.3, 0.6, 0.65], [0.35, 0.25, 0.22]], occhio: [0.0095, [0.72, 0.13, 0.1]], lungo: 0.9, piuma: 0.013, cBecco: [K, K],
    colore: (h, l, su, b) => {
      const rosso: V3 = [0.62, 0.27, 0.11];
      const giallo: V3 = [0.95, 0.77, 0.18];
      const turchese: V3 = [0.17, 0.62, 0.66];
      if (b === 3) {
        const maschera = ss(0.24, 0.12, Math.abs(h[2] - 0.02 + h[0] * 0.1)) * ss(-0.6, -0.3, h[0]);
        const c = h[2] < -0.1 ? giallo : mix(rosso, W, ss(0.55, 0.75, h[0]));
        return mix(c, K, maschera);
      }
      if (b > 0 && b < 5) return mix(giallo, rosso, ss(-0.1, 0.25, su));
      const sotto = mix(turchese, K, ss(0.86, 0.9, l) * ss(0.99, 0.95, l));
      return mix(sotto, mix([0.85, 0.65, 0.24], rosso, ss(0.4, 0.75, l)), ss(0.05, 0.35, su));
    },
    cAla: (u, v) => (v > 0.9 ? K : u < 0.4 ? mix([0.63, 0.3, 0.12], [0.3, 0.55, 0.45], ss(0.35, 0.6, v)) : [0.17, 0.52, 0.6]), cCoda: () => [0.15, 0.46, 0.46],
  }),
  picchio: () => uccello({
    tilt: 0.55, corpo: [0.24, 0.075, 0.115], gamba: 0.07, testa: [0.075, 0.11, 0.098, 0.09], becco: [0.13, 0.024, 0], coda: [0.27, 0.05, -0.35, 0.1], ala: [0.64, 0.42, 0.48, 0.25],
    zampa: [0.0095, [0.7, 0.66, 0.6], [0.36, 0.36, 0.38]], occhio: [0.0145, K], lungo: 0.8, piuma: 0.016, cBecco: [[0.27, 0.27, 0.3], [0.38, 0.38, 0.42]],
    colore: (h, l, su, b, p) => {
      const rosso: V3 = [0.82, 0.13, 0.11];
      if (b >= 2 && b < 5) {
        if (h[0] < -0.55 && h[2] > 0) return rosso;
        const c = h[2] > 0.42 ? K : W;
        return mix(c, K, ss(0.17, 0.08, Math.abs(h[2] + 0.45 + h[0] * 0.25)));
      }
      const c = mix([0.93, 0.89, 0.81], K, ss(0.1, 0.35, su));
      return mix(mix(c, rosso, ss(0.18, 0.02, l) * ss(0.2, -0.2, su)), W, ss(0.62, 0.75, l) * ss(0.25, 0.55, su) * ss(0.03, 0.06, Math.abs(p[1])));
    },
    cAla: (u, v) => (u < 0.3 && v < 0.5 ? W : v > 0.3 && barre(v + u * 0.1, 3.2) > 0.5 ? W : K), cCoda: (u) => (Math.abs(u - 0.5) > 0.4 ? W : K),
  }),
  corvo: () => uccello({
    tilt: 0.26, corpo: [0.27, 0.085, 0.125], gamba: 0.17, testa: [0.12, 0.13, 0.092, 0.085], becco: [0.14, 0.038, 0.3], coda: [0.3, 0.1, -0.25, -0.1], ala: [0.98, 0.36, 0.5, 0.7], dita: [5, 0.06], lame: [0.33, 0.35, 0.355, 0.345, 0.33, 0.335, 0.36, 0.41, 0.44, 0.43, 0.35], cammina: true,
    zampa: [0.0135, [0.13, 0.13, 0.16], [0.13, 0.13, 0.15]], occhio: [0.014, K], lungo: 0.87, piuma: 0.024, cBecco: [[0.12, 0.12, 0.14], [0.17, 0.17, 0.2]],
    colore: (_h, _l, su) => mix([0.12, 0.12, 0.155], [0.17, 0.18, 0.25], ss(0, 0.9, su)), cAla: (_u, v) => mix([0.18, 0.19, 0.27], [0.11, 0.11, 0.15], v), cCoda: () => [0.13, 0.135, 0.18],
  }),
  cicogna: () => uccello({
    tilt: 0.2, corpo: [0.27, 0.085, 0.115], gamba: 0.4, testa: [0.13, 0.27, 0.046, 0.024], collo: [0.115, 0.1], becco: [0.24, 0.02, 0.04], coda: [0.15, 0.075, -0.1, -0.15], ala: [1.06, 0.36, 0.42, 0.9], dita: [6, 0.05], lame: [0.3, 0.31, 0.31, 0.305, 0.3, 0.31, 0.34, 0.39, 0.42, 0.42, 0.35], cammina: true,
    zampa: [0.0105, [0.95, 0.92, 0.86], [0.83, 0.27, 0.16]], occhio: [0.0085, K], lungo: 0.93, piuma: 0.012, cBecco: [[0.87, 0.25, 0.13], [0.92, 0.4, 0.2]],
    colore: (h, _l, _su, b) => (b === 3 ? mix([0.96, 0.94, 0.9], K, ss(0.45, 0.2, Math.hypot(h[0] - 0.55, h[2] - 0.12))) : [0.96, 0.94, 0.9]),
    cAla: (u, v) => mix([0.96, 0.94, 0.9], K, ss(0.3, 0.42, v + ss(0.4, 0.6, u) * 0.25)), cCoda: () => W,
  }),
  aquila: () => uccello({
    tilt: 0.95, corpo: [0.31, 0.064, 0.09], gamba: 0.13, testa: [0.085, 0.15, 0.053, 0.048], cranio: 0.5, becco: [0.072, 0.027, 0.9], coda: [0.37, 0.085, -0.12, 0.02], ala: [1.06, 0.3, 0.44, 0.95],
    dita: [7, 0.052], lame: [0.25, 0.3, 0.335, 0.34, 0.325, 0.33, 0.36, 0.41, 0.455, 0.46, 0.39], chiusa: 0.92, coscia: 0.66, spalle: 1.22,
    zampa: [0.0165, [0.36, 0.25, 0.16], [0.9, 0.69, 0.2]], occhio: [0.0088, [0.86, 0.56, 0.16]], ciglio: [0.25, 0.17, 0.11], lungo: 0.92, piuma: 0.018, cBecco: [[0.93, 0.74, 0.22], [0.13, 0.13, 0.16]],
    colore: (h, l, su, b) => {
      const m: V3 = [0.235, 0.16, 0.105];
      // Nuca e collo dorati, faccia più scura.
      if (b > 0 && b < 5) return mix(m, [0.66, 0.45, 0.2], Math.max(ss(0.35, -0.5, h[0]), ss(0.2, 0.8, h[2]) * 0.6) * ss(-4.2, -1.6, h[2] - h[0] * 0.3));
      return mix(m, [0.31, 0.215, 0.14], ss(0, 0.8, su) * ss(0.2, 0.9, l));
    },
    cAla: (u, v) => mix(mix([0.3, 0.235, 0.18], [0.21, 0.155, 0.115], barre(v + u * 0.07, 7) * 0.7), [0.105, 0.08, 0.07], Math.max(ss(0.72, 0.9, v), ss(0.55, 0.8, u) * ss(0.25, 0.5, v))),
    // La fascia chiara sul braccio, che si vede da lontano quando vira.
    cCop: (u, v, lato) => (lato < 0 ? mix([0.27, 0.18, 0.11], [0.19, 0.13, 0.09], ss(0.2, 0.5, v)) : mix(mix([0.25, 0.17, 0.11], [0.5, 0.36, 0.21], ss(0.1, 0.24, v) * ss(0.45, 0.36, v) * ss(0.6, 0.35, u)), [0.2, 0.14, 0.095], ss(0.45, 0.8, u))),
    cCoda: (_u, v) => mix(mix([0.4, 0.35, 0.29], [0.25, 0.19, 0.14], barre(v, 5) * 0.8), [0.12, 0.09, 0.075], ss(0.7, 0.8, v)),
  }),
  allocco: () => uccello({
    tilt: 1.02, corpo: [0.36, 0.13, 0.2], gamba: 0.05, testa: [0.055, 0.2, 0.198, 0.19], becco: [0.055, 0.022, 0.95], coda: [0.24, 0.1, 0, 0.3], ala: [1.12, 0.42, 0.44, 0.2], lame: [0.36, 0.41, 0.43, 0.43, 0.42, 0.41, 0.41, 0.42, 0.42, 0.39, 0.32],
    zampa: [0.016, [0.72, 0.6, 0.45], [0.66, 0.58, 0.46]], occhio: [0.037, K], lungo: 0.84, piuma: 0.032, cBecco: [[0.72, 0.68, 0.45], [0.6, 0.56, 0.38]], gufo: true,
    colore: (h, _l, su, b, p) => {
      const m: V3 = [0.46, 0.35, 0.25];
      if (b >= 2 && b < 5 && h[0] > 0.1 && h[2] > -0.9) {
        // Il disco facciale: due conche chiare, bordo scuro.
        const d = Math.hypot(Math.abs(h[1]) - 0.4, (h[2] - 0.1) * 0.95);
        const c = mix([0.8, 0.69, 0.53], [0.62, 0.48, 0.34], ss(0.15, 0.5, d));
        return mix(mix(c, [0.24, 0.16, 0.11], ss(0.5, 0.58, d) * ss(0.72, 0.62, d)), m, ss(0.62, 0.72, d));
      }
      const strie = ss(0.35, 0.7, Math.sin(Math.atan2(p[1], p[0] + 0.02) * 16) * Math.sin(p[2] * 60 + Math.sin(p[1] * 40)));
      return mix(mix([0.84, 0.74, 0.59], m, ss(-0.5, 0.15, su)), [0.25, 0.17, 0.12], strie * 0.75);
    },
    cAla: (u, v) => mix(mix([0.47, 0.36, 0.26], [0.7, 0.59, 0.45], barre(v, 3.5) * ss(0.3, 0.5, v)), [0.27, 0.19, 0.13], 0.35 * barre(u, 8)), cCoda: (_u, v) => mix([0.52, 0.37, 0.24], [0.3, 0.21, 0.14], barre(v, 4)),
  }),

  // ------------------------------------------------------------ pipistrello
  /** 0 corpo, 1 testa, 2-4 e 5-7 ali, 8-9 ali chiuse. */
  pipistrello: () => {
    const S: V3 = [0.1, 0.08, 0.02];
    const ossa: Osso[] = [{ su: -1, at: [0, 0, 0] }, { su: 0, at: [0.17, 0, 0.02] }];
    for (const q of LATI) ossa.push({ su: 0, at: spec(S, q) }, { su: q > 0 ? 2 : 5, at: [0.16, 0.42 * q, 0.02] }, { su: q > 0 ? 3 : 6, at: [0.14, 0.7 * q, 0.02] });
    for (const q of LATI) ossa.push({ su: 0, at: [0.08, 0.1 * q, 0] });
    const pelo: V3 = [0.42, 0.33, 0.26];
    const pelle: V3 = [0.29, 0.22, 0.2];
    const fogli: Foglio[] = [];
    for (const q of LATI) {
      const b = q > 0 ? 2 : 5;
      // La membrana: tesa tra il braccio e le dita, con il bordo a festoni.
      fogli.push({
        m: 6, nu: 28, nv: 7, n: 5,
        p: (u, v) => {
          const y = lerp(0.05, 1, u);
          const av = u < 0.4 ? lerp(0.1, 0.19, u / 0.4) : lerp(0.19, -0.1, Math.pow((u - 0.4) / 0.6, 1.6));
          const f = Math.abs(Math.sin(u * Math.PI * 3.5));
          const die = lerp(-0.36, -0.12, Math.pow(u, 1.8)) + 0.07 * f;
          return [lerp(av, Math.min(die, av), v), y * q, 0.02 - 0.05 * Math.sin(v * Math.PI) * (1 - u)];
        },
        c: (u, v) => mix(pelle, [0.47, 0.35, 0.29], ss(0.15, 0.6, v) * (0.5 + 0.5 * Math.abs(Math.sin(u * Math.PI * 3.5)))),
        b: (u) => (u < 0.34 ? [b, b, 0] : u < 0.44 ? [b, b + 1, (u - 0.34) / 0.1] : u < 0.64 ? [b + 1, b + 1, 0] : u < 0.74 ? [b + 1, b + 2, (u - 0.64) / 0.1] : [b + 2, b + 2, 0]),
      });
      // Avvolta intorno al corpo quando dorme.
      fogli.push({
        m: 6, nu: 8, nv: 12, n: 3,
        p: (u, v) => {
          const th = lerp(-1.45, 1.25, u);
          const r = 0.15 * Math.pow(Math.sin(Math.PI * (0.16 + 0.76 * v)), 0.55);
          return [0.2 - 0.56 * v, Math.cos(th) * r * q, Math.sin(th) * r * 0.95];
        },
        c: (u) => mix(pelle, [0.42, 0.32, 0.27], 0.6 * Math.abs(Math.sin(u * Math.PI * 3))), b: () => [q > 0 ? 8 : 9, q > 0 ? 8 : 9, 0],
      });
      // Le orecchie, grandi e a punta.
      fogli.push({
        m: 6, nu: 6, nv: 6, n: 0,
        p: (u, v) => {
          const e = (u * 2 - 1) * 0.05 * Math.pow(Math.max(0, 1 - v), 0.6);
          return [0.24 + Math.abs(e) * 0.7 - 0.02 * v, (0.055 + 0.04 * v) * q + e, 0.07 + v * 0.14];
        },
        c: (_u, v) => mix([0.62, 0.44, 0.38], [0.4, 0.29, 0.25], v), b: () => [1, 1, 0],
      });
    }
    fogli.push({ m: 6, nu: 6, nv: 4, n: 0, p: (u, v) => [-0.2 - 0.14 * v, (u - 0.5) * 0.3 * (1 - 0.6 * v), 0], c: () => pelle, b: () => [0, 0, 0] });
    const tubi: Tubo[] = LATI.flatMap((q) => [
      { p: [[spec(S, q), 0.022, q > 0 ? 2 : 5], [[0.19, 0.42 * q, 0.02], 0.013, q > 0 ? 2 : 5], [[0.17, 0.7 * q, 0.02], 0.009, q > 0 ? 3 : 6], [[-0.1, 1 * q, 0.02], 0.005, q > 0 ? 4 : 7]], c: () => [0.38, 0.28, 0.24] as V3, lati: 5 },
      { p: [[[-0.18, 0.05 * q, 0], 0.016, 0], [[-0.3, 0.07 * q, 0], 0.009, 0], [[-0.35, 0.07 * q, 0], 0.012, 0]], c: () => [0.36, 0.27, 0.24] as V3, lati: 5 },
    ] as Tubo[]);
    return {
      ossa, celle: 60, lustro: 0, squame: 0, lungo: 0.62, fogli, tubi,
      vol: [{ b: 0, a: [-0.13, 0, 0], ra: 0.09, c: [0.1, 0, 0.01], rc: 0.125, k: 0.05 }, { b: 1, a: [0.2, 0, 0.03], ra: 0.082, c: [0.25, 0, 0.025], rc: 0.066, k: 0.05 }, { b: 1, a: [0.25, 0, 0.02], ra: 0.05, c: [0.315, 0, 0.01], rc: 0.034, k: 0.04 }],
      palle: [...LATI.map((q): Palla => ({ at: [0.292, 0.042 * q, 0.05], r: 0.011, c: K, b: 1, m: 1 })), { at: [0.345, 0, 0.02], r: 0.022, c: [0.6, 0.42, 0.37], b: 1, m: 2, sq: [0.4, 1, 1.15] }],
      colore: (p, n, b) => [...mix(pelo, [0.72, 0.62, 0.51], ss(0, -0.6, n[2])), b === 1 ? 0.03 * ss(0.31, 0.24, p[0]) : 0.045],
      dati: { ...nessuno, muso: [0.35, 0, 0.01], ali: 2 },
    };
  },

  // --------------------------------------------------------------- rettili
  /** 0 torace, 1 collo, 2 testa, 3 bacino, 4-8 coda, 9-16 zampe (due ossa ciascuna: davanti sin. e des., dietro). */
  lucertola: () => {
    const z = 0.042;
    const ossa: Osso[] = [{ su: -1, at: [0.16, 0, z] }, { su: 0, at: [0.27, 0, z] }, { su: 1, at: [0.33, 0, z] }, { su: 0, at: [0.04, 0, z] }];
    const cx = [-0.08, -0.18, -0.29, -0.4, -0.5];
    cx.forEach((x, i) => ossa.push({ su: i ? 3 + i : 3, at: [x, 0, z * (1 - i * 0.12)] }));
    const tubi: Tubo[] = [];
    const verde: V3 = [0.42, 0.47, 0.25];
    for (const [x, su] of [[0.24, 0], [-0.04, 3]]) for (const q of LATI) {
      const n = ossa.length;
      const av = su === 0;
      const a: V3 = [x, 0.035 * q, z];
      const g: V3 = [x + (av ? -0.035 : 0.045), 0.098 * q, z + 0.026];
      const p: V3 = [x + (av ? 0.03 : -0.03), 0.135 * q, 0.008];
      ossa.push({ su, at: a }, { su: n, at: g });
      tubi.push({ p: [[a, 0.021, n], [g, 0.015, n], [g, 0.015, n + 1], [p, 0.009, n + 1]], c: () => mul(verde, 0.85), lati: 6 });
      for (const an of [-0.7, -0.25, 0.2, 0.65]) tubi.push({ p: [[p, 0.0065, n + 1], [add(p, [Math.cos(an + q * 0.5) * 0.045, Math.sin(an + q * 0.5) * 0.045, -0.004]), 0.0022, n + 1]], c: () => mul(verde, 0.7), lati: 4 });
    }
    // La coda si stacca: è un tubo a sé.
    const raggi = [0.034, 0.029, 0.023, 0.017, 0.01];
    const cp: Tubo['p'] = cx.map((x, i) => [[x + (i ? 0 : 0.03), 0, z * (1 - i * 0.12)], raggi[i], 4 + i]);
    cp.push([[-0.6, 0, z * 0.42], 0.003, 8]);
    const disegno = (x: number, y: number, n: V3): V3 => {
      const riga = ss(0.35, 0.55, Math.abs(n[1])) * ss(0.95, 0.75, Math.abs(n[1])) * ss(-0.2, 0.1, n[2]);
      const macchie = ss(0.1, 0.6, Math.sin(x * 95) * Math.sin(y * 130 + Math.sin(x * 40)));
      return mix(mix(mix(verde, [0.2, 0.19, 0.12], macchie * 0.7), [0.74, 0.76, 0.5], riga * 0.6), [0.84, 0.82, 0.66], ss(-0.1, -0.5, n[2]));
    };
    tubi.push({ p: cp, c: (t, su, g) => disegno(-t * 0.5, Math.sin(g) * 0.03, [0, Math.cos(g), su]), lati: 10 });
    return {
      ossa, celle: 70, lustro: 0.35, squame: 1, lungo: 1.22, tubi, fogli: [],
      vol: [{ b: 3, a: [-0.06, 0, z], ra: 0.035, c: [0.06, 0, z], rc: 0.043, k: 0.02, sy: 0.88 }, { b: 0, a: [0.06, 0, z], ra: 0.043, c: [0.24, 0, z], rc: 0.038, k: 0.02, sy: 0.88 }, { b: 1, a: [0.24, 0, z], ra: 0.036, c: [0.32, 0, z + 0.003], rc: 0.031, k: 0.02 }, { b: 2, a: [0.32, 0, z + 0.003], ra: 0.036, c: [0.4, 0, z - 0.004], rc: 0.019, k: 0.02, sy: 0.92 }],
      palle: LATI.map((q): Palla => ({ at: [0.352, 0.029 * q, z + 0.014], r: 0.0085, c: K, b: 2, m: 1 })),
      colore: (p, n) => [...disegno(p[0], p[1], n), 0], dati: { ...nessuno, muso: [0.42, 0, z], ali: 0 },
    };
  },
  biscia: () => serpente(false),
  vipera: () => serpente(true),

  // ----------------------------------------------------------------- rana
  /** 0 corpo, 1 testa, 2 gola, 3-4 e 5-6 zampe davanti, 7-9 e 10-12 zampe dietro. */
  rana: () => {
    const verde: V3 = [0.38, 0.55, 0.17];
    const ossa: Osso[] = [{ su: -1, at: [-0.05, 0, 0.16] }, { su: 0, at: [0.16, 0, 0.24] }, { su: 1, at: [0.24, 0, 0.17] }];
    const tubi: Tubo[] = [];
    const zampa = (pts: V3[], r: number[], su: number): void => {
      for (const q of LATI) {
        const n = ossa.length;
        const p: Tubo['p'] = [];
        pts.forEach((at, i) => {
          if (i < pts.length - 1) ossa.push({ su: i ? n + i - 1 : su, at: spec(at, q) });
          if (i) p.push([spec(at, q), r[i], n + i - 1]);
          if (i < pts.length - 1) p.push([spec(at, q), r[i], n + i]);
        });
        tubi.push({ p, c: (t, s2, g) => mix(mix([0.72, 0.72, 0.45], verde, ss(-0.4, 0.1, s2)), [0.2, 0.28, 0.1], ss(0.6, 0.9, Math.sin(t * 24 + g)) * 0.6), lati: 9 });
        const e = spec(pts[pts.length - 1], q);
        const l = pts.length > 3 ? 0.13 : 0.07;
        for (const an of [-0.55, -0.1, 0.4]) tubi.push({ p: [[e, r[r.length - 1], n + pts.length - 2], [add(e, [Math.cos(an + q * 0.35) * l, Math.sin(an + q * 0.35) * l, -r[r.length - 1] * 0.5]), 0.01, n + pts.length - 2]], c: () => mul(verde, 0.85), lati: 5 });
      }
    };
    zampa([[0.14, 0.13, 0.15], [0.09, 0.24, 0.11], [0.2, 0.25, 0.016]], [0.055, 0.038, 0.018], 0);
    zampa([[-0.27, 0.1, 0.13], [-0.02, 0.29, 0.13], [-0.33, 0.27, 0.045], [-0.08, 0.34, 0.016]], [0.085, 0.066, 0.034, 0.02], 0);
    return {
      ossa, celle: 46, lustro: 1, squame: 0, lungo: 0.7, tubi, fogli: [],
      vol: [{ b: 0, a: [-0.24, 0, 0.13], ra: 0.105, c: [0, 0, 0.18], rc: 0.155, k: 0.06, sy: 0.85 }, { b: 0, a: [0, 0, 0.18], ra: 0.15, c: [0.14, 0, 0.21], rc: 0.135, k: 0.06, sy: 0.82 }, { b: 1, a: [0.15, 0, 0.22], ra: 0.125, c: [0.33, 0, 0.21], rc: 0.066, k: 0.05, sy: 0.72 },
        ...LATI.map((q): Volume => ({ b: 1, a: [0.2, 0.085 * q, 0.315], ra: 0.05, c: [0.21, 0.09 * q, 0.32], rc: 0.05, k: 0.025 })), { b: 2, a: [0.24, 0, 0.16], ra: 0.075, c: [0.26, 0, 0.16], rc: 0.075, k: 0.05, sy: 0.8 }],
      palle: LATI.map((q): Palla => ({ at: [0.232, 0.108 * q, 0.335], r: 0.037, c: [0.1, 0.075, 0.03], b: 1, m: 1 })),
      colore: (p, n) => {
        const riga = ss(0.03, 0.014, Math.abs(p[1])) * ss(0.2, 0.5, n[2]);
        const macchie = ss(0.45, 0.7, Math.sin(p[0] * 21 + 1) * Math.sin(p[1] * 27 + p[0] * 9 + 0.7));
        return [...mix(mix(mix(verde, [0.19, 0.26, 0.09], macchie * 0.85), [0.72, 0.8, 0.36], riga), [0.9, 0.89, 0.74], ss(-0.1, -0.5, n[2])), 0];
      },
      dati: { ...nessuno, alto: 0.16, muso: [0.39, 0, 0.2], ali: 0 },
    };
  },
  /** 0 corpo, 1-3 coda, 4 e 5 zampe che spuntano. */
  girino: () => {
    const scuro: V3 = [0.27, 0.24, 0.16];
    return {
      ossa: [{ su: -1, at: [0.25, 0, 0.13] }, { su: 0, at: [0.08, 0, 0.13] }, { su: 1, at: [-0.12, 0, 0.13] }, { su: 2, at: [-0.32, 0, 0.13] }, { su: 0, at: [0.1, 0.08, 0.1] }, { su: 0, at: [0.1, -0.08, 0.1] }],
      celle: 40, lustro: 0.9, squame: 0, lungo: 1.55,
      vol: [{ b: 0, a: [0.2, 0, 0.13], ra: 0.125, c: [0.35, 0, 0.13], rc: 0.12, k: 0.05, sy: 0.95 }],
      tubi: [{ p: [[[0.14, 0, 0.13], 0.065, 0], [[0, 0, 0.13], 0.042, 1], [[-0.2, 0, 0.13], 0.026, 2], [[-0.45, 0, 0.13], 0.006, 3]], c: () => scuro },
        ...LATI.map((q, i): Tubo => ({ p: [[[0.12, 0.09 * q, 0.1], 0.03, 4 + i], [[0, 0.2 * q, 0.1], 0.022, 4 + i], [[-0.12, 0.13 * q, 0.06], 0.012, 4 + i], [[-0.04, 0.2 * q, 0.03], 0.01, 4 + i]], c: () => scuro, lati: 6 }))],
      palle: LATI.map((q): Palla => ({ at: [0.41, 0.075 * q, 0.19], r: 0.022, c: K, b: 0, m: 2 })),
      fogli: [{ m: 5, nu: 14, nv: 4, n: 0, p: (u, v) => [lerp(0.12, -0.52, u), 0, 0.13 + (v * 2 - 1) * 0.115 * Math.sin(Math.PI * (0.12 + 0.86 * Math.pow(u, 0.8)))], c: () => [0.45, 0.4, 0.27], b: (u) => (u < 0.3 ? [1, 1, 0] : u < 0.5 ? [1, 2, (u - 0.3) / 0.2] : u < 0.7 ? [2, 3, (u - 0.5) / 0.2] : [3, 3, 0]), k: () => 0.62 }],
      colore: (_p, n) => [...mix(scuro, [0.6, 0.54, 0.36], ss(0, -0.6, n[2])), 0], dati: { ...nessuno, ali: 0 },
    };
  },

  // ---------------------------------------------------------------- pesci
  scardola: () => pesce({ alto: 0.155, sy: 2.1, muso: 0.06, coda: 0.16, dorso: [0.32, 0.36, 0.22], fianco: [0.8, 0.74, 0.5], pancia: [0.93, 0.9, 0.79], pinne: [0.83, 0.28, 0.16], dorsale: [0.02, -0.14, 0.11], macchie: 0, squame: 1.4 }),
  trota: () => pesce({ alto: 0.105, sy: 1.55, muso: 0.05, coda: 0.14, dorso: [0.35, 0.31, 0.17], fianco: [0.68, 0.56, 0.29], pancia: [0.92, 0.83, 0.62], pinne: [0.62, 0.47, 0.24], dorsale: [0.06, -0.08, 0.075], macchie: 1, squame: 0.4, grassa: true }),
  luccio: () => pesce({ alto: 0.078, sy: 1.3, muso: 0.028, coda: 0.12, dorso: [0.27, 0.33, 0.16], fianco: [0.47, 0.52, 0.25], pancia: [0.89, 0.86, 0.69], pinne: [0.64, 0.45, 0.22], dorsale: [-0.2, -0.33, 0.085], macchie: 2, squame: 0.7, becco: true }),

  // --------------------------------------------------------------- insetti
  ape: () => alveare([0.67, 0.45, 0.17], 0, 1),
  fuco: () => alveare([0.42, 0.29, 0.14], 1, 1),
  regina: () => alveare([0.6, 0.36, 0.15], 2, 0.72),
  vespa: () => insetto({
    testa: [0.36, 0.2, 0.1, 1.05], torace: [0.17, 0.21, 0.125], addome: [[-0.04, 0.2, 0.05], [-0.16, 0.19, 0.125], [-0.46, 0.13, 0.02]], quota: 0.2, zampe: [0.3, 0.016, [0.18, 0.13, 0.1]], piede: [0.86, 0.68, 0.18],
    ali: [{ at: [0.18, 0.06, 0.31], l: 0.6, w: 0.095, an: 1.95, c: [0.55, 0.42, 0.28], k: 0.45 }, { at: [0.12, 0.06, 0.3], l: 0.42, w: 0.07, an: 2.2, c: [0.55, 0.42, 0.28], k: 0.4 }],
    antenne: [0.2, 0.0085, [0.2, 0.13, 0.09]], occhi: [0.05, [0.2, 0.1, 0.06]], lustro: 0.7, lungo: 0.92,
    // Il calabrone asiatico: scuro, con un solo anello arancione.
    colore: (p, _n, b) => (b === 1 ? [...mix([0.14, 0.1, 0.08], [0.92, 0.55, 0.14], ss(0.38, 0.42, p[0])), 0.004] : b === 0 ? [0.13, 0.09, 0.08, 0.014] : [...mix([0.18, 0.11, 0.08], [0.94, 0.6, 0.15], Math.max(ss(-0.3, -0.33, p[0]) * ss(-0.43, -0.4, p[0]), 0.7 * ss(0.015, 0.005, Math.abs(p[0] + 0.12)))), 0.004]),
  }),
  farfalla: () => {
    const base = insetto({
      testa: [0.36, 0.16, 0.055, 1], torace: [0.2, 0.16, 0.075], addome: [[0.1, 0.15, 0.05], [-0.1, 0.13, 0.055], [-0.42, 0.1, 0.02]], quota: 0.15, zampe: [0.2, 0.0095, [0.15, 0.12, 0.1]],
      ali: [], antenne: [0.36, 0.0065, [0.15, 0.12, 0.1], true], occhi: [0.028, [0.12, 0.09, 0.08]], lustro: 0, lungo: 0.95, colore: (_p, n) => [...mix([0.18, 0.14, 0.12], [0.5, 0.42, 0.32], ss(-0.1, -0.6, n[2])), 0.03],
    });
    // Le ali: due ventagli per lato, ognuno col suo contorno.
    for (const q of LATI) for (const av of [true, false]) {
      const o: V3 = av ? [0.24, 0.045 * q, 0.2] : [0.12, 0.045 * q, 0.195];
      const [a0, a1] = av ? [0.55, 1.75] : [1.6, 3.0];
      base.fogli.push({
        m: 6, nu: 22, nv: 12, n: av ? 6 : 7,
        p: (u, v) => {
          const a = lerp(a0, a1, u);
          const r = av ? 0.92 * (1 - 0.34 * Math.pow(u, 1.3)) * (0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, u * 2.4))) : 0.62 * Math.pow(Math.sin(Math.PI * (0.13 + 0.77 * u)), 0.45) + 0.13 * ss(0.12, 0.02, Math.abs(u - 0.78)) + 0.012 * Math.sin(u * 44);
          return add(o, [Math.cos(a) * r * v, Math.sin(a) * r * v * q, 0.02 * Math.sin(v * 3) + (av ? 0.006 : 0)]);
        },
        c: (u, v) => {
          const bordo = ss(0.76, 0.83, v + (av ? 0.12 * ss(0.3, 0, u) : 0));
          const punti = ss(0.045, 0.028, Math.hypot((v - 0.89) * 1.1, ((u * 7) % 1 - 0.5) * 0.14));
          const occhio = av ? 0 : ss(0.1, 0.07, Math.hypot(v - 0.7, (u - 0.72) * 0.8));
          const cella = av ? ss(0.07, 0.04, Math.hypot((v - 0.42) * 0.8, (u - 0.32) * 0.6)) : 0;
          return mix(mix(mix([1, 1, 1], [0.13, 0.1, 0.1], Math.max(bordo, cella * 0.9)), [0.96, 0.93, 0.84], punti * bordo), [0.3, 0.32, 0.75], occhio);
        },
        b: () => [av ? (q > 0 ? 3 : 4) : q > 0 ? 5 : 6, 0, 0],
      });
    }
    return base;
  },
  bruco: () => verme({ n: 8, r: 0.078, colore: (p, n, i) => mix(mix([0.55, 0.72, 0.28], [0.84, 0.86, 0.52], ss(-0.1, -0.6, n[2])), i === 7 ? [0.16, 0.13, 0.1] : [0.12, 0.12, 0.1], i === 7 ? 1 : ss(0.016, 0.008, Math.abs(((p[0] * 8 + 8) % 1) / 8 - 0.0625)) * ss(-0.1, 0.2, n[2])), pelo: 0.012, zampe: 0.05, lungo: 1, peli: true }),
  larva: () => verme({ n: 8, r: 0.085, punta: true, colore: (p, n, i) => (i === 7 ? [0.12, 0.12, 0.14] : mix([0.24, 0.26, 0.32], [0.95, 0.52, 0.12], (i === 6 || i === 3 ? 1 : 0) * ss(0.3, 0.5, Math.abs(n[1])) * ss(-0.2, 0.1, n[2]) + 0 * p[0])), pelo: 0.01, zampe: 0.17, lungo: 0.92, peli: true }),
  crisalide: () => ({
    ossa: [{ su: -1, at: [0, 0, 0.9] }], celle: 40, lustro: 0.35, squame: 0, lungo: 1, fogli: [], tubi: [{ p: [[[0, 0, 0.95], 0.014, 0], [[0, 0, 0.84], 0.02, 0]], c: () => W, lati: 5 }], palle: [],
    vol: [{ b: 0, a: [0, 0, 0.8], ra: 0.03, c: [0, 0, 0.5], rc: 0.15, k: 0.05 }, { b: 0, a: [0, 0, 0.5], ra: 0.15, c: [0, 0, 0.24], rc: 0.12, k: 0.05 }, ...LATI.map((q): Volume => ({ b: 0, a: [0, 0.05 * q, 0.2], ra: 0.05, c: [0.01, 0.075 * q, 0.1], rc: 0.02, k: 0.05 }))],
    colore: (p, n) => [...mix(mix([0.6, 0.66, 0.34], [0.42, 0.45, 0.2], ss(0.3, 0.8, Math.sin(p[2] * 46)) * ss(0.42, 0.52, p[2])), [0.88, 0.8, 0.42], ss(0.75, 0.95, Math.abs(n[1])) * 0.6), 0], dati: { ...nessuno, ali: 0 },
  }),
  pupa: () => ({
    ossa: [{ su: -1, at: [0, 0, 0.05] }], celle: 36, lustro: 0.6, squame: 0, lungo: 0.85, fogli: [], tubi: [], palle: [],
    vol: [{ b: 0, a: [-0.28, 0, 0.13], ra: 0.12, c: [0.02, 0, 0.22], rc: 0.24, k: 0.08, sy: 0.92 }, { b: 0, a: [0.02, 0, 0.22], ra: 0.24, c: [0.3, 0, 0.16], rc: 0.15, k: 0.08, sy: 0.92 }],
    colore: (p, n) => [...mix([0.93, 0.5, 0.15], K, Math.max(ss(0.35, 0.7, Math.sin(p[0] * 24)) * ss(0.25, 0.5, Math.abs(n[1])), ss(0.3, 0.38, p[0]))), 0], dati: { ...nessuno, ali: 0 },
  }),
  coccinella: () => {
    const f = insetto({
      testa: [0.4, 0.17, 0.1, 0.8], torace: [0.27, 0.2, 0.15], addome: [[0.12, 0.17, 0.12], [-0.05, 0.16, 0.2], [-0.32, 0.14, 0.1]], quota: 0.13, zampe: [0.21, 0.02, K], ali: [{ at: [0.18, 0.06, 0.3], l: 0.82, w: 0.15, an: 2.2, c: [0.8, 0.76, 0.66], k: 0.4 }],
      antenne: [0.1, 0.012, K], occhi: [0.028, K], lustro: 1, lungo: 0.72, colore: (p, _n, b) => (b === 0 && p[0] > 0.2 && Math.abs(p[1]) > 0.11 && p[0] > 0.3 ? [0.95, 0.93, 0.88, 0] : [0.08, 0.08, 0.09, 0]),
    });
    // Le elitre: due mezzi gusci che si aprono per lasciar uscire le ali.
    for (const q of LATI) f.fogli.push({
      m: 6, nu: 14, nv: 14, n: 0,
      p: (u, v) => {
        const a = (u * Math.PI) / 2;
        const x = lerp(0.21, -0.47, v);
        const t = (x + 0.12) / 0.36;
        const r = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.3)));
        return [x, 0.335 * r * Math.sin(a) * q + 0.002 * q, 0.1 + 0.29 * r * Math.cos(a)];
      },
      c: (u, v) => {
        const m = [[0, 0.06, 0.13], [0.42, 0.33, 0.1], [0.28, 0.62, 0.1], [0.74, 0.66, 0.09]].reduce((t, [a, b, r]) => Math.max(t, ss(r, r * 0.8, Math.hypot((u - a) * 0.8, v - b))), 0);
        return mix([0.84, 0.13, 0.07], K, m);
      },
      b: () => [q > 0 ? 5 : 6, 0, 0],
    });
    return f;
  },
  formica: () => insetto({
    testa: [0.36, 0.17, 0.095, 0.95], torace: [0.12, 0.17, 0.062], addome: [[-0.05, 0.16, 0.03], [-0.2, 0.18, 0.12], [-0.4, 0.16, 0.055]], quota: 0.165, zampe: [0.33, 0.015, [0.17, 0.12, 0.1]], ali: [], antenne: [0.24, 0.011, [0.2, 0.14, 0.12]],
    occhi: [0.02, K], lustro: 0.8, lungo: 0.92, colore: (_p, _n, b) => (b === 2 ? [0.13, 0.1, 0.095, 0] : [0.2, 0.145, 0.125, 0]), gomito: true,
  }),
  ragno: () => ragno(),
  ninfa: () => insetto({
    testa: [0.36, 0.1, 0.075, 0.8], torace: [0.2, 0.1, 0.07], addome: [[0.08, 0.09, 0.055], [-0.1, 0.09, 0.048], [-0.32, 0.085, 0.026]], quota: 0.1, zampe: [0.3, 0.014, [0.5, 0.45, 0.28]], ali: [], antenne: [0.16, 0.009, [0.5, 0.45, 0.28]], occhi: [0.036, [0.2, 0.17, 0.1]], lustro: 0.4, lungo: 0.95,
    colore: (p, n) => [...mix(mix([0.52, 0.47, 0.28], [0.3, 0.27, 0.16], ss(0.3, 0.7, Math.sin(p[0] * 62))), [0.72, 0.68, 0.46], ss(0, -0.6, n[2])), 0], code: [0.2, 0.03],
  }),
  larvetta: () => insetto({
    testa: [0.36, 0.08, 0.055, 1], torace: [0.24, 0.08, 0.056], addome: [[0.1, 0.075, 0.048], [-0.1, 0.07, 0.04], [-0.3, 0.065, 0.022]], quota: 0.08, zampe: [0.17, 0.014, [0.72, 0.64, 0.42]], ali: [], antenne: [0.16, 0.007, [0.7, 0.62, 0.42]], occhi: [0.018, K], lustro: 0.4, lungo: 0.95,
    colore: (p) => [...mix([0.78, 0.7, 0.47], [0.52, 0.42, 0.26], ss(0.4, 0.8, Math.sin(p[0] * 55))), 0], code: [0.24, 0.008],
  }),
  libellula: () => {
    const f = insetto({
      testa: [0.43, 0.17, 0.05, 0.62], torace: [0.31, 0.17, 0.062], addome: [[0.2, 0.17, 0.028], [-0.1, 0.17, 0.02], [-0.5, 0.165, 0.017]], quota: 0.16, zampe: [0.18, 0.0085, [0.1, 0.12, 0.14]],
      ali: [{ at: [0.33, 0.03, 0.22], l: 0.66, w: 0.105, an: 1.48, c: [1, 1, 1], k: 0.82, vene: 13 }, { at: [0.26, 0.03, 0.215], l: 0.62, w: 0.115, an: 1.74, c: [0.95, 0.95, 0.95], k: 0.82, vene: 13 }], antenne: [0.05, 0.005, K], occhi: [0.034, [0.16, 0.13, 0.12]], lustro: 1.6, lungo: 0.92,
      colore: (p) => [...mix([0.88, 0.9, 0.95], [0.5, 0.52, 0.6], ss(0.75, 0.95, Math.sin(p[0] * 58 + 1)) * ss(0.2, 0.1, p[0])), 0],
    });
    return f;
  },
  effimera: () => insetto({
    testa: [0.38, 0.17, 0.045, 0.9], torace: [0.26, 0.18, 0.062], addome: [[0.15, 0.17, 0.04], [-0.05, 0.17, 0.034], [-0.27, 0.19, 0.018]], quota: 0.17, zampe: [0.24, 0.0095, [0.66, 0.55, 0.34]], ali: [{ at: [0.28, 0.025, 0.24], l: 0.56, w: 0.15, an: 1.75, c: [0.96, 0.9, 0.72], k: 0.5, vene: 9 }, { at: [0.2, 0.025, 0.23], l: 0.24, w: 0.09, an: 2, c: [0.96, 0.9, 0.72], k: 0.45, vene: 5 }],
    antenne: [0.07, 0.005, [0.5, 0.42, 0.3]], occhi: [0.026, [0.2, 0.15, 0.1]], lustro: 0.4, lungo: 0.72, colore: (p) => [...mix([0.88, 0.82, 0.62], [0.5, 0.38, 0.23], ss(0.5, 0.8, Math.sin(p[0] * 50)) * ss(0.15, 0.05, p[0])), 0], code: [0.62, 0.005],
  }),
  cavalletta: () => {
    const f = insetto({
      testa: [0.38, 0.2, 0.082, 1.25], torace: [0.23, 0.21, 0.085], addome: [[0.1, 0.18, 0.075], [-0.1, 0.16, 0.066], [-0.4, 0.14, 0.03]], quota: 0.16, zampe: [0.2, 0.0145, [0.88, 0.84, 0.76]], salta: true,
      ali: [{ at: [0.18, 0.05, 0.25], l: 0.68, w: 0.17, an: 1.72, c: [0.36, 0.62, 0.95], k: 0.85, vene: 9 }], antenne: [0.26, 0.009, [0.7, 0.66, 0.6]], occhi: [0.028, [0.2, 0.16, 0.13]], lustro: 0.15, lungo: 0.95,
      colore: (p, n) => [...mix(mix([0.95, 0.92, 0.86], [0.5, 0.46, 0.42], ss(0.2, 0.7, Math.sin(p[0] * 26 + 1) * Math.sin(p[0] * 9))), [1, 0.98, 0.93], ss(0, -0.6, n[2]) * 0.5), 0],
    });
    // Le tegmine, chiuse a tetto sul dorso.
    for (const q of LATI) f.fogli.push({
      m: 6, nu: 6, nv: 14, n: 4, p: (u, v) => [lerp(0.2, -0.52, v), (0.012 + 0.082 * u * Math.sin(Math.PI * (0.2 + 0.7 * v))) * q, 0.285 - 0.03 * v - 0.12 * u * Math.sin(Math.PI * (0.2 + 0.7 * v))],
      c: (_u, v) => mix([0.72, 0.6, 0.47], [0.36, 0.28, 0.21], ss(0, 0.5, Math.sin(v * 17))), b: () => [q > 0 ? 5 : 6, 0, 0],
    });
    return f;
  },
  gerride: () => insetto({
    testa: [0.32, 0.11, 0.045, 1.2], torace: [0.16, 0.11, 0.052], addome: [[0.05, 0.11, 0.048], [-0.12, 0.11, 0.045], [-0.34, 0.11, 0.022]], quota: 0.11, zampe: [0.62, 0.0105, [0.2, 0.17, 0.14]], ali: [], antenne: [0.14, 0.008, [0.2, 0.17, 0.14]], occhi: [0.022, K], lustro: 0.7, lungo: 0.62,
    colore: (_p, n) => [...mix([0.19, 0.16, 0.13], [0.74, 0.76, 0.76], ss(0, -0.6, n[2])), 0.004], pattina: true,
  }),
};

// ------------------------------------------------------------------- serpenti

export const SPIRE = 26;
/** Una fila di ossa da testa a coda, distesa verso -x a partire da 0. La testa è rigida sul primo. */
function serpente(vipera: boolean): Forma {
  const r = vipera ? 0.036 : 0.0245;
  const ossa: Osso[] = [];
  for (let i = 0; i < SPIRE; i++) ossa.push({ su: -1, at: [-i / (SPIRE - 1), 0, 0] });
  const grigio: V3 = vipera ? [0.57, 0.48, 0.36] : [0.41, 0.44, 0.34];
  const nero: V3 = [0.17, 0.14, 0.12];
  const n = 92;
  const p: Tubo['p'] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.push([[-t, 0, 0], r * (0.62 + 0.38 * ss(0, 0.12, t)) * (1 - Math.pow(t, vipera ? 7 : 3.2) * 0.93), -1]);
  }
  return {
    ossa, celle: vipera ? 150 : 170, lustro: 0.45, squame: 1.2, lungo: 1, fogli: [],
    vol: [{ b: 0, a: [0.005, 0, r * 0.15], ra: r * 0.8, c: [r * (vipera ? 1.5 : 1.9), 0, 0], rc: r * 0.52, k: r * 0.3, sy: 0.86 }, ...(vipera ? LATI.map((q): Volume => ({ b: 0, a: [-0.004, r * 0.45 * q, 0], ra: r * 0.62, c: [r * 0.4, r * 0.35 * q, 0], rc: r * 0.5, k: r * 0.4 })) : [])],
    tubi: [{
      p, lati: 10,
      c: (t, su, g) => {
        const lato = Math.cos(g);
        if (su < -0.45) return vipera ? [0.4, 0.36, 0.31] : [0.85, 0.83, 0.68];
        if (vipera) {
          // Barre alterne lungo il dorso.
          const q = (t * 27) % 1;
          const s = Math.floor(t * 27) % 2 ? 1 : -1;
          return mix(grigio, nero, ss(0.42, 0.3, Math.abs(q - 0.5)) * ss(-0.35, 0.05, lato * s + 0.25) * ss(0.1, 0.5, su) * 0.9);
        }
        // Il collare chiaro bordato di nero.
        if (t < 0.035) return t > 0.018 ? nero : [0.94, 0.85, 0.42];
        return mix(grigio, nero, ss(0.3, 0.7, Math.sin(t * 190)) * ss(0.35, 0.6, Math.abs(lato)) * 0.85);
      },
    }],
    palle: LATI.map((q): Palla => ({ at: [r * 0.85, r * 0.56 * q, r * 0.42], r: r * 0.19, c: vipera ? [0.55, 0.25, 0.08] : K, b: 0, m: 2 })),
    colore: (_p, nn) => [...(vipera ? mix(grigio, nero, ss(0.2, 0.7, nn[2]) * 0.35) : mix(grigio, [0.86, 0.83, 0.68], ss(0, -0.5, nn[2]))), 0],
    dati: { ...nessuno, muso: [r * 2.3, 0, 0], ali: 0 },
  };
}

// ---------------------------------------------------------------------- pesci

/** 0 testa, 1-4 corpo e coda, 5 e 6 pinne pettorali. */
interface Pesce {
  alto: number; sy: number; muso: number; coda: number; dorso: V3; fianco: V3; pancia: V3; pinne: V3; dorsale: [number, number, number]; macchie: number; squame: number; grassa?: boolean; becco?: boolean;
}
export const VERTEBRE = [0.3, 0.12, -0.06, -0.22, -0.34];
function pesce(s: Pesce): Forma {
  const ossa: Osso[] = VERTEBRE.map((x, i) => ({ su: i - 1, at: [x, 0, 0] as V3 }));
  for (const q of LATI) ossa.push({ su: 0, at: [0.2, (s.alto / s.sy) * 0.8 * q, -s.alto * 0.4] });
  const osso = (x: number): [number, number, number] => {
    for (let i = 1; i < 5; i++) if (x > VERTEBRE[i]) return [i, i - 1, ss(VERTEBRE[i], VERTEBRE[i - 1], x) * (i > 1 || x > VERTEBRE[1] ? 1 : 0)];
    return [4, 4, 0];
  };
  const h = s.alto;
  const pinna = (x0: number, x1: number, z: number, l: number, dir: number, back = 0.6): Foglio => ({
    m: 5, nu: 8, nv: 4, n: 8, p: (u, v) => [lerp(x0, x1, u) - v * l * back, 0, z + dir * v * l * (1 - 0.5 * u) * ss(0, 0.12, u + 0.05)], c: (_u, v) => mul(s.pinne, 1 - 0.15 * v), b: (u) => osso(lerp(x0, x1, u)), k: () => 0.85,
  });
  const [d0, d1, dl] = s.dorsale;
  const sch = (x: number): number => h * (x > 0.1 ? lerp(1, 0.55, (x - 0.1) / 0.3) : lerp(0.3, 1, Math.pow(ss(-0.4, 0.1, x), 0.8)));
  const fogli: Foglio[] = [pinna(d0, d1, sch(d0) * 0.9, dl + 0.01, 1), pinna(s.becco ? -0.21 : -0.12, s.becco ? -0.32 : -0.25, -sch(-0.18) * 0.85, dl * 0.8, -1), pinna(0.02, -0.05, -h * 0.9, dl * 0.75, -1, 0.9)];
  if (s.grassa) fogli.push(pinna(-0.24, -0.27, sch(-0.25) * 0.9, 0.03, 1, 1));
  fogli.push({ m: 5, nu: 12, nv: 5, n: 10, p: (u, v) => { const e = u * 2 - 1; return [-0.37 - v * s.coda * (0.62 + 0.38 * Math.abs(e)), 0, e * lerp(h * 0.24, s.coda * 0.78, v)]; }, c: (_u, v) => mul(s.pinne, 1 - 0.2 * v), b: () => [4, 4, 0], k: () => 0.88 });
  for (const q of LATI) fogli.push({ m: 5, nu: 6, nv: 4, n: 6, p: (u, v) => [0.2 - v * dl * 1.05 - u * 0.025, (h / s.sy) * 0.8 * q + v * dl * 0.75 * q, -h * 0.42 - (u * 0.7 + 0.15) * v * dl * 0.6], c: () => s.pinne, b: () => [q > 0 ? 5 : 6, 0, 0], k: () => 0.8 });
  const e: V3 = [s.becco ? 0.35 : 0.39, 0, h * (s.becco ? 0.38 : 0.2)];
  return {
    ossa, celle: 64, tubi: [], fogli, lustro: 0.9, squame: s.squame, lungo: 1.2,
    vol: [{ b: 2, a: [0.1, 0, 0], ra: h, c: [-0.12, 0, 0.004], rc: h * 0.8, k: h * 0.4, sy: s.sy }, { b: 3, a: [-0.12, 0, 0.004], ra: h * 0.78, c: [-0.36, 0, 0.004], rc: h * 0.27, k: h * 0.4, sy: s.sy }, { b: 1, a: [0.1, 0, 0], ra: h, c: [0.28, 0, 0], rc: h * 0.8, k: h * 0.4, sy: s.sy }, { b: 0, a: [0.27, 0, 0], ra: h * 0.8, c: [s.becco ? 0.36 : 0.42, 0, -h * 0.05], rc: s.becco ? h * 0.55 : s.muso, k: h * 0.35, sy: s.sy * 0.88 }, ...(s.becco ? [{ b: 0, a: [0.36, 0, 0] as V3, ra: h * 0.5, c: [0.48, 0, -h * 0.1] as V3, rc: s.muso * 0.8, k: h * 0.2, sy: 0.7 }] : [])],
    palle: LATI.map((q): Palla => ({ at: [e[0], ((h * (s.becco ? 0.66 : 0.56)) / s.sy) * q, e[2]], r: s.becco ? 0.012 : 0.019, c: K, b: 0, m: 2 })),
    colore: (p, n) => {
      const su = p[2] / h;
      let c = mix(mix(s.fianco, s.dorso, ss(0.1, 0.65, su + n[2] * 0.25)), s.pancia, ss(-0.25, -0.75, su));
      if (s.macchie === 1) {
        // Punti rossi e neri cerchiati di chiaro.
        const [u, v] = [p[0] * 22, p[2] * 34 + (Math.floor(p[0] * 22) % 2) * 0.5];
        const d = Math.hypot((u % 1 + 1) % 1 - 0.5, (v % 1 + 1) % 1 - 0.5);
        const rosso = Math.abs(Math.floor(u) * 7 + Math.floor(v) * 3) % 3 === 0;
        if (su > -0.5) c = mix(c, rosso ? [0.76, 0.2, 0.1] : [0.13, 0.1, 0.07], ss(0.27, 0.17, d) * 0.9);
      } else if (s.macchie === 2) c = mix(c, [0.82, 0.8, 0.5], ss(0.35, 0.7, Math.sin(p[0] * 62 + Math.sin(p[2] * 60)) * Math.sin(p[2] * 75 + 1)) * ss(0.95, 0.6, su) * ss(-0.75, -0.4, su) * 0.75);
      return [...c, 0];
    },
    dati: { ...nessuno, muso: [0.47, 0, 0], ali: 5 },
  };
}

// -------------------------------------------------------------------- insetti

/** 0 torace, 1 testa, 2 addome, 3-4 ali davanti, 5-6 ali dietro (o elitre), poi sei zampe da due ossa: sin. e des., dalla prima alla terza. */
interface Insetto {
  /** x, z, raggio, schiacciamento. */
  testa: [number, number, number, number];
  torace: [number, number, number];
  addome: [[number, number, number], [number, number, number], [number, number, number]];
  quota: number;
  zampe: [number, number, V3];
  piede?: V3;
  ali: { at: V3; l: number; w: number; an: number; c: V3; k: number; vene?: number }[];
  antenne: [number, number, V3, boolean?];
  occhi: [number, V3];
  lustro: number;
  lungo: number;
  colore: (p: V3, n: V3, b: number) => Peli;
  code?: [number, number];
  salta?: boolean;
  pattina?: boolean;
  gomito?: boolean;
}
export const ZAMPE = 7;
function insetto(s: Insetto): Forma {
  const [tx, tz, tr] = s.torace;
  const [hx, hz, hr, hs] = s.testa;
  const [a0, a1, a2] = s.addome;
  const ossa: Osso[] = [{ su: -1, at: [tx, 0, tz] }, { su: 0, at: [hx - hr * 0.8, 0, hz] }, { su: 0, at: [a0[0], 0, a0[1]] }];
  for (let i = 0; i < 2; i++) for (const q of LATI) ossa.push({ su: 0, at: s.ali[i] ? spec(s.ali[i].at, q) : [tx, 0.04 * q, tz + tr * 0.8] });
  const tubi: Tubo[] = [];
  const [zl, zr, zc] = s.zampe;
  for (let l = 0; l < 3; l++) for (const q of LATI) {
    const dietro = s.salta && l === 2;
    const n = ossa.length;
    const x = tx + (1 - l) * tr * 0.75;
    const an = s.pattina ? [0.75, 1.75, 2.35][l] : [0.75, 1.6, 2.4][l];
    const lz = zl * (s.pattina && !l ? 0.38 : 1);
    const a: V3 = [x, tr * 0.6 * q, tz - tr * 0.55];
    const g: V3 = dietro ? [x - 0.24, tr * 0.6 * q + 0.075 * q, tz + 0.16] : add(a, [Math.cos(an) * lz * 0.42, Math.sin(an) * lz * 0.42 * q, s.pattina ? 0.03 : s.quota * 0.45]);
    const p: V3 = dietro ? [x - 0.34, tr * 0.6 * q + 0.1 * q, 0.012] : [a[0] + Math.cos(an) * lz, a[1] + Math.sin(an) * lz * q, zr * 0.6];
    const t: V3 = add(p, dietro ? [-0.06, 0, -0.006] : [Math.cos(an) * lz * 0.18, Math.sin(an) * lz * 0.18 * q, -zr * 0.3]);
    ossa.push({ su: 0, at: a }, { su: n, at: g });
    tubi.push({ p: [[a, zr * (dietro ? 2.1 : 1.25), n], [mix(a, g, 0.35), zr * (dietro ? 2.5 : 1.3), n], [g, zr * 0.95, n], [g, zr * 0.95, n + 1], [p, zr * 0.65, n + 1], [t, zr * 0.5, n + 1]], c: (u) => (u > 0.72 && s.piede ? s.piede : zc), lati: 6 });
  }
  const [al, ar, ac, clava] = s.antenne;
  for (const q of LATI) {
    const o: V3 = [hx + hr * 0.7, hr * 0.35 * q, hz + hr * 0.45];
    const m = s.gomito ? add(o, [al * 0.35, al * 0.3 * q, al * 0.25]) : add(o, [al * 0.45, al * 0.22 * q, al * 0.3]);
    const f = s.gomito ? add(m, [al * 0.6, al * 0.05 * q, -al * 0.2]) : add(o, [al * 0.9, al * 0.45 * q, al * 0.42]);
    tubi.push({ p: clava ? [[o, ar, 1], [m, ar, 1], [mix(m, f, 0.85), ar, 1], [f, ar * 2.6, 1]] : [[o, ar, 1], [m, ar, 1], [f, ar * 0.6, 1]], c: () => ac, lati: 5 });
  }
  if (s.code) for (const an of [-0.32, 0, 0.32]) {
    const [cl, cr] = s.code;
    tubi.push({ p: [[[a2[0], 0, a2[1]], cr * 0.7, 2], [[a2[0] - cl * 0.5, Math.sin(an) * cl * 0.55, a2[1] + (s.pattina ? 0 : 0.03)], cr, 2], [[a2[0] - cl, Math.sin(an) * cl, a2[1] + 0.03], cr * 0.3, 2]], c: () => mul(s.zampe[2], 1.05), lati: 5 });
  }
  const fogli: Foglio[] = s.ali.flatMap((w, i) => LATI.map((q): Foglio => ({
    m: 5, nu: 8, nv: 14, n: w.vene ?? 4,
    p: (u, v) => {
      // Una lama: attaccata stretta, larga oltre la metà, tonda in punta.
      const l = w.l * v;
      const e = (u * 2 - 1) * w.w * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.06 + 0.9 * Math.pow(v, 1.25))), 0.62);
      return add(spec(w.at, q), [Math.cos(w.an) * l + Math.sin(w.an) * e, (Math.sin(w.an) * l - Math.cos(w.an) * e) * q, 0.012 * Math.sin(v * 3)]);
    },
    c: () => w.c, b: () => [3 + i * 2 + (q > 0 ? 0 : 1), 0, 0], k: () => w.k,
  })));
  return {
    ossa, celle: 56, tubi, fogli, lustro: s.lustro, squame: 0, lungo: s.lungo, colore: s.colore,
    vol: [{ b: 0, a: [tx - tr * 0.35, 0, tz], ra: tr * 0.92, c: [tx + tr * 0.35, 0, tz], rc: tr * 0.92, k: tr * 0.3, sy: s.lustro === 1 && tr > 0.14 ? 0.8 : 1 }, { b: 1, a: [hx - hr * 0.15, 0, hz], ra: hr, c: [hx + hr * 0.2, 0, hz - hr * 0.15], rc: hr * 0.9, k: hr * 0.2, sy: hs }, { b: 2, a: [a0[0], 0, a0[1]], ra: a0[2], c: [a1[0], 0, a1[1]], rc: a1[2], k: 0.02 }, { b: 2, a: [a1[0], 0, a1[1]], ra: a1[2], c: [a2[0], 0, a2[1]], rc: a2[2], k: 0.02 }],
    palle: LATI.map((q): Palla => ({ at: [hx + hr * 0.25, ((hr * 0.82) / hs) * q, hz + hr * 0.25], r: s.occhi[0], c: s.occhi[1], b: 1, m: 2, sq: [1.1, 0.8, 1.25] })),
    dati: { ...nessuno, alto: s.quota, muso: [hx + hr, 0, hz], ali: 3 },
  };
}
/** Ape operaia, fuco tozzo dagli occhi enormi, regina dall'addome lungo. */
function alveare(c: V3, tipo: number, ala: number): Forma {
  const r = [0.135, 0.17, 0.125][tipo];
  return insetto({
    testa: [0.36, 0.2, tipo === 1 ? 0.125 : 0.105, 0.95], torace: [0.17, 0.22, [0.15, 0.175, 0.14][tipo]], addome: [[0, 0.2, r * 0.7], [-0.16, 0.18, r], [-0.44, 0.13, tipo === 1 ? 0.09 : 0.03]], quota: 0.2, zampe: [0.28, 0.018, [0.19, 0.14, 0.1]],
    ali: [{ at: [0.17, 0.07, 0.35], l: 0.62 * ala, w: 0.12, an: 1.95, c: [0.88, 0.87, 0.82], k: 0.36 }, { at: [0.11, 0.07, 0.34], l: 0.42 * ala, w: 0.085, an: 2.25, c: [0.88, 0.87, 0.82], k: 0.32 }],
    antenne: [0.17, 0.0125, [0.16, 0.12, 0.1]], occhi: [tipo === 1 ? 0.082 : 0.05, [0.13, 0.1, 0.09]], lustro: 0.25, lungo: 0.85, gomito: true,
    colore: (p, _n, b) => {
      if (b < 2) return [...mul(c, b ? 0.75 : 1), b ? 0.018 : 0.045];
      const fascia = ss(0.1, 0.5, Math.sin(p[0] * 48 + 0.6));
      return [...mix(tipo === 2 ? [0.62, 0.34, 0.12] : [0.83, 0.54, 0.16], [0.17, 0.12, 0.09], fascia), 0.014 * (1 - fascia * 0.4)];
    },
  });
}
/** 0 corpo davanti, 1 addome, 2.. otto zampe da due ossa, sin. e des. dalla prima alla quarta. */
export const RAGNO = 2;
function ragno(): Forma {
  const ossa: Osso[] = [{ su: -1, at: [0.12, 0, 0.17] }, { su: 0, at: [0.03, 0, 0.18] }];
  const m: V3 = [0.56, 0.36, 0.2];
  const tubi: Tubo[] = [];
  for (let l = 0; l < 4; l++) for (const q of LATI) {
    const n = ossa.length;
    const an = [0.45, 1.05, 1.85, 2.55][l];
    const zl = [0.56, 0.48, 0.36, 0.52][l];
    const a: V3 = [0.17 - l * 0.035, 0.065 * q, 0.15];
    const g: V3 = add(a, [Math.cos(an) * zl * 0.45, Math.sin(an) * zl * 0.45 * q, 0.17]);
    const p: V3 = [a[0] + Math.cos(an) * zl, a[1] + Math.sin(an) * zl * q, 0.008];
    ossa.push({ su: 0, at: a }, { su: n, at: g });
    // Zampe ad anelli chiari e scuri.
    tubi.push({ p: [[a, 0.024, n], [mix(a, g, 0.5), 0.023, n], [g, 0.018, n], [g, 0.018, n + 1], [mix(g, p, 0.5), 0.013, n + 1], [p, 0.006, n + 1]], c: (t) => mix(m, [0.24, 0.14, 0.09], ss(0.2, 0.6, Math.sin(t * 26))), lati: 6 });
  }
  return {
    ossa, celle: 60, lustro: 0.25, squame: 0, lungo: 0.72, tubi, fogli: [],
    vol: [{ b: 0, a: [0.08, 0, 0.17], ra: 0.08, c: [0.2, 0, 0.16], rc: 0.06, k: 0.03 }, { b: 1, a: [-0.06, 0, 0.2], ra: 0.15, c: [-0.24, 0, 0.18], rc: 0.09, k: 0.03, sy: 0.96 }],
    palle: LATI.flatMap((q): Palla[] => [{ at: [0.258, 0.018 * q, 0.175], r: 0.013, c: K, b: 0, m: 2 }, { at: [0.245, 0.04 * q, 0.19], r: 0.01, c: K, b: 0, m: 2 }]),
    colore: (p, n, b) => {
      if (b !== 1) return [...m, 0.016];
      // La croce bianca del ragno crociato.
      const croce = Math.max(ss(0.024, 0.012, Math.abs(p[1])) * ss(-0.24, -0.2, p[0]) * ss(0.02, -0.01, p[0]), ss(0.024, 0.012, Math.abs(p[0] + 0.07)) * ss(0.085, 0.07, Math.abs(p[1]))) * ss(0.3, 0.6, n[2]);
      return [...mix(mix([0.6, 0.38, 0.2], [0.3, 0.18, 0.11], ss(0.3, 0.8, Math.sin(p[0] * 34 + Math.abs(p[1]) * 40))), [0.97, 0.94, 0.86], croce), 0.016];
    },
    dati: { ...nessuno, alto: 0.17, muso: [0.27, 0, 0.16], ali: 0 },
  };
}
/** Una fila di anelli, con zampette sui primi. L'osso più alto è la testa. */
function verme(s: { n: number; r: number; colore: (p: V3, n: V3, i: number) => V3; pelo: number; zampe: number; lungo: number; punta?: boolean; peli?: boolean }): Forma {
  const x = (i: number): number => -0.42 + (i / (s.n - 1)) * 0.84;
  const r = (i: number): number => s.r * (s.punta ? lerp(0.5, 1, ss(0, 4, i)) * (i === s.n - 1 ? 0.75 : 1) : i === s.n - 1 ? 0.92 : 1);
  const z = s.r + s.zampe * 0.4;
  const ossa: Osso[] = [];
  for (let i = 0; i < s.n; i++) ossa.push({ su: -1, at: [x(i), 0, z] });
  const tubi: Tubo[] = [];
  for (const i of s.punta ? [4, 5, 6] : [1, 2, 3, 5, 6]) for (const q of LATI) tubi.push({ p: [[[x(i), r(i) * 0.6 * q, z - r(i) * 0.4], s.punta ? 0.014 : 0.022, i], ...(s.punta ? [[[x(i), (r(i) + s.zampe * 0.4) * q, z + 0.02], 0.012, i] as [V3, number, number]] : []), [[x(i), (r(i) * 0.7 + s.zampe * (s.punta ? 0.9 : 0.1)) * q, 0.005], s.punta ? 0.007 : 0.016, i]], c: () => (s.punta ? K : [0.5, 0.62, 0.26]), lati: 5 });
  if (s.peli) for (let i = 0; i < s.n - 1; i++) for (const a of [-0.9, -0.3, 0.3, 0.9]) tubi.push({ p: [[[x(i), Math.sin(a) * r(i) * 0.9, z + Math.cos(a) * r(i) * 0.9], 0.005, i], [[x(i) - 0.012, Math.sin(a) * r(i) * 1.45, z + Math.cos(a) * r(i) * 1.45], 0.0015, i]], c: () => [0.2, 0.18, 0.14], lati: 3 });
  return {
    ossa, celle: 60, lustro: 0.3, squame: 0, lungo: s.lungo, tubi, fogli: [],
    vol: ossa.map((o, i) => ({ b: i, a: o.at, ra: r(i), c: add(o.at, [0.012, 0, 0]), rc: r(i), k: 0.03 })),
    palle: LATI.map((q): Palla => ({ at: [x(s.n - 1) + s.r * 0.5, s.r * 0.55 * q, z + s.r * 0.25], r: 0.014, c: K, b: s.n - 1, m: 2 })),
    colore: (p, n, i) => [...s.colore(p, n, i), s.pelo], dati: { ...nessuno, muso: [0.5, 0, z], ali: 0 },
  };
}

// ------------------------------------------------------------------ costruzione

const fatte = new Map<Kind, Forma>();
export const ALTRI = Object.keys(FORME) as Kind[];
export const haForma = (k: Kind): boolean => k in FORME;
export function forma(k: Kind): Forma {
  let f = fatte.get(k);
  if (!f) {
    fatte.set(k, (f = FORME[k]!()));
    f.pelo = Math.max(...f.vol.flatMap((v) => [v.a, v.c].map((p) => f!.colore(p, [0, 0, 1], v.b)[3])));
  }
  return f;
}

export function plasma(kind: Kind, fine: boolean): Pelle {
  const f = forma(kind);
  const h = 1 / (f.celle * (fine ? 1 : 0.5));
  const out: number[] = [];
  const tri: number[] = [];
  const vert = scrivi(out);
  const min = h * 0.72;
  const pr = f.vol.map((v): Prim => {
    const d = sub(v.c, v.a);
    return { b: v.b, a: v.a, c: v.c, ra: Math.max(v.ra, min), rc: Math.max(v.rc, min), k: Math.max(v.k ?? 0.03, h), sy: v.sy ?? 1, d, q: 1 / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9) };
  });
  rivesti(pr, h, tri, vert, f.ossa.map((): V3 => [-1, 0, -0.1]), f.colore, () => 0.02);
  const nudo = tri.length;
  const base = (): number => out.length / PASSO_V;
  const NO: V3 = [0, 0, 0];
  for (const b of f.palle) {
    const o = base();
    const [U, V] = fine ? [10, 7] : [6, 4];
    const q = b.sq ?? [1, 1, 1];
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const [a, e] = [(i / U) * TAU, (j / V) * Math.PI];
      const n: V3 = [Math.sin(e) * Math.cos(a), Math.sin(e) * Math.sin(a), Math.cos(e)];
      vert([b.at[0] + n[0] * b.r * q[0], b.at[1] + n[1] * b.r * q[1], b.at[2] + n[2] * b.r * q[2]], n, b.c, b.m === 1 ? b.r : 0, b.m ?? 2, NO, [b.b, 0, 0, 0], [1, 0, 0, 0]);
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      const a = o + j * (U + 1) + i;
      tri.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2);
    }
  }
  for (const t of f.tubi) {
    const o = base();
    const P = fine || t.p.length < 20 ? t.p : t.p.filter((_, i) => i % 2 === 0 || i === t.p.length - 1);
    const U = fine ? (t.lati ?? 8) : Math.min(5, t.lati ?? 5);
    P.forEach(([p, r, b], j) => {
      let [q0, q1] = [Math.max(0, j - 1), Math.min(P.length - 1, j + 1)];
      // Due punti uguali segnano un'articolazione: la direzione si prende oltre.
      while (q0 > 0 && sub(P[q0][0], p).every((v) => Math.abs(v) < 1e-6)) q0--;
      while (q1 < P.length - 1 && sub(P[q1][0], p).every((v) => Math.abs(v) < 1e-6)) q1++;
      const d = norm(sub(P[q1][0], P[q0][0]));
      const x = norm(cross(Math.abs(d[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1], d));
      const y = cross(d, x);
      let ix = [b, 0, 0, 0];
      let w = [1, 0, 0, 0];
      if (b < 0) {
        const s = -p[0] * (SPIRE - 1);
        const i = Math.min(SPIRE - 2, Math.floor(s));
        ix = [i, i + 1, 0, 0];
        w = [1 - (s - i), s - i, 0, 0];
      } else {
        const g = P.findIndex(([e], i) => i !== j && sub(e, p).every((v) => Math.abs(v) < 1e-6));
        if (g >= 0) [ix, w] = [[b, P[g][2], 0, 0], [0.5, 0.5, 0, 0]];
      }
      const e = j === P.length - 1 || !j ? 0.6 : 1;
      for (let i = 0; i <= U; i++) {
        const a = (i / U) * TAU;
        const n = add(mul(x, Math.cos(a)), mul(y, Math.sin(a)));
        vert(mad(p, n, Math.max(r * e, fine ? 0 : 0.0035)), n, t.c(j / (P.length - 1), n[2], a), 0, 3, NO, ix, w);
      }
    });
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < U; i++) {
      const a = o + j * (U + 1) + i;
      tri.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1);
    }
  }
  // Prima i fogli pieni, poi quelli trasparenti, che lasciano vedere ciò che c'è sotto.
  for (const s of [...f.fogli].sort((a, b) => Number(a.m === 5) - Number(b.m === 5))) {
    const o = base();
    const q = fine ? 1 : 0.5;
    const [U, V] = [Math.max(3, Math.ceil(s.nu * q)), Math.max(3, Math.ceil(s.nv * q))];
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const [u, v] = [i / U, j / V];
      const e = 0.01;
      const du = sub(s.p(Math.min(1, u + e), v), s.p(Math.max(0, u - e), v));
      const vv = Math.max(v, 0.02);
      const dv = sub(s.p(u, Math.min(1, vv + e)), s.p(u, Math.max(0, vv - e)));
      const duv = Math.hypot(...du) < 1e-6 ? sub(s.p(Math.min(1, u + e), 0.1), s.p(Math.max(0, u - e), 0.1)) : du;
      const [b0, b1, k] = s.b(u, v);
      vert(s.p(u, v), norm(cross(duv, dv)), s.c(u, v), s.k ? s.k(u, v) : s.m === 5 ? 0.5 : 0, s.m, [u * s.n, v, 0], [b0, b1, 0, 0], [1 - k, k, 0, 0]);
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      const a = o + j * (U + 1) + i;
      tri.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1);
    }
  }
  return { vertici: new Float32Array(out), indici: new Uint32Array(tri), nudo };
}
