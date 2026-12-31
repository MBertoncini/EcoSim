import { VERT, type Beast, type Materia } from '../sim/species.ts';
import { forma, haForma } from './forme3d.ts';
import { OSSA, PASSO_V, add, cross, dot, mad, mix, mul, norm, rivesti, scheletro, scrivi, sub, type Modello, type Pelle, type Prim, type Segmento } from './pelle3d.ts';
import { SPECIE, lunghezza, type Specie, type V3 } from './specie3d.ts';

/**
 * Ciò che la pelle nasconde: carne e scheletro di chi lascia una carcassa.
 * Stesse ossa e stesso formato della pelle, così la posa del corpo a terra vale per tutti e tre.
 */

/** Chi lascia un corpo grande abbastanza da essere spolpato. */
export const CARCASSE = (Object.keys(VERT) as Beast[]).filter((k) => VERT[k].mass > 0.5);
/** Materia della carne: si ritira verso l'osso man mano che la si mangia. */
export const CARNE = 3.3;
/** Osso: si vede solo dove la pelle si è aperta. */
const NUDA = 3.1;
const NO: V3 = [0, 0, 0];
const OSSO: V3 = [0.86, 0.8, 0.67];
const CAVO: V3 = [0.13, 0.095, 0.075];
const LATI = [1, -1];
const sat = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const TAU = Math.PI * 2;

type Pesi = [number[], number[]];
type Nodo = [p: V3, r: number];

/** Raccoglie tubi, sfere e volumi fusi in un modello solo. */
class Banco {
  out: number[] = [];
  tri: number[] = [];
  private v = scrivi(this.out);
  constructor(readonly fine: boolean, private min: number) {}

  /** Un osso lungo: raggio che varia, estremi chiusi. `piatto` lo schiaccia nel verso di `asse`. */
  tubo(n: Nodo[], w: (p: V3) => Pesi, colore: V3 = OSSO, piatto = 1, asse: V3 = [0, 1, 0]): void {
    const U = this.fine ? 7 : 4;
    const o = this.out.length / PASSO_V;
    const P: Nodo[] = [[n[0][0], 0], ...n, [n[n.length - 1][0], 0]];
    let x: V3 = NO;
    P.forEach(([p, r0], j) => {
      // I due estremi sono ripetuti per chiudere il tubo: la direzione si prende dal punto dopo.
      const d = norm(sub(P[Math.min(P.length - 1, Math.max(j + 1, 2))][0], P[Math.max(0, Math.min(j - 1, P.length - 3))][0]));
      // Il riferimento scorre lungo il tubo, così non si attorciglia.
      x = j ? norm(mad(x, d, -dot(x, d))) : norm(cross(d, Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0]));
      const y = cross(d, x);
      const r = r0 && Math.max(r0, this.min);
      const [ix, we] = w(p);
      for (let i = 0; i <= U; i++) {
        const a = (i / U) * TAU;
        const N = add(mul(x, Math.cos(a)), mul(y, Math.sin(a)));
        const q = mad(N, asse, dot(N, asse) * (piatto - 1));
        this.v(mad(p, q, r), j === 0 ? mul(d, -1) : j === P.length - 1 ? d : norm(mad(N, asse, dot(N, asse) * (1 / piatto - 1))), colore, 0, NUDA, NO, ix, we);
      }
    });
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < U; i++) {
      const a = o + j * (U + 1) + i;
      const b = a + U + 1;
      this.tri.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  uovo(c: V3, r: V3, w: Pesi, colore: V3 = OSSO): void {
    const [U, W] = this.fine ? [8, 6] : [5, 3];
    const o = this.out.length / PASSO_V;
    for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
      const [a, b] = [(i / U) * TAU, (j / W) * Math.PI];
      const n: V3 = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)];
      this.v([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], norm([n[0] / r[0], n[1] / r[1], n[2] / r[2]]), colore, 0, NUDA, NO, w[0], w[1]);
    }
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) {
      const a = o + j * (U + 1) + i;
      this.tri.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2);
    }
  }
  /** Un osso lungo, più grosso alle due estremità. */
  lungo(a: V3, b: V3, r: number, i: number): void {
    const T: [number, number][] = this.fine ? [[0, 1.15], [0.07, 1.6], [0.2, 1], [0.5, 0.82], [0.8, 0.95], [0.93, 1.5], [1, 1.1]] : [[0, 1.4], [0.25, 0.95], [0.75, 0.95], [1, 1.4]];
    this.tubo(T.map(([t, k]) => [mix(a, b, t), r * k]), () => [[i, 0, 0, 0], [1, 0, 0, 0]]);
  }
  /** Volumi fusi. `ritiro` dice di quanto la carne può calare in quel punto; senza, è osso. */
  massa(pr: Prim[], h: number, morbido: (b: number) => number, colore: (p: V3, n: V3) => V3, ritiro?: (p: V3, b: number) => number): void {
    const o = this.out.length / PASSO_V;
    const tri: number[] = [];
    rivesti(pr, h, tri, (p, n, c, _f, _m, _fl, ix, w) => this.v(p, n, c, ritiro ? ritiro(p, ix[0]) : 0, ritiro ? CARNE : NUDA, NO, ix, w), Array.from({ length: OSSA }, () => NO), (p, n) => [...colore(p, n), 0], morbido);
    for (const i of tri) this.tri.push(o + i);
  }
  fatto(nudo: number): Pelle {
    return { vertici: new Float32Array(this.out), indici: new Uint32Array(this.tri), nudo };
  }
}

const volume = (b: number, a: V3, ra: number, c: V3, rc: number, k: number, sy: number, min: number): Prim => {
  const d = sub(c, a);
  return { b, a, c, ra: Math.max(ra, min), rc: Math.max(rc, min), k, sy, d, q: 1 / (dot(d, d) || 1e-9) };
};
/** Muscolo scuro con velature di grasso: colori da tavola di anatomia, senza sangue. */
const muscolo = (passo: number) => (p: V3, n: V3): V3 => {
  const fibra = 0.5 + 0.5 * Math.sin((p[0] * 0.8 + p[2]) * passo + Math.sin(p[0] * passo * 0.31) * 2);
  const grasso = sat(Math.sin(p[0] * passo * 0.23 + 1.3) * Math.sin(p[2] * passo * 0.31 + p[1] * passo * 0.2) * 1.6 - 0.75);
  return mix(mix([0.25, 0.125, 0.105], [0.37, 0.205, 0.17], fibra * 0.8), [0.58, 0.46, 0.37], grasso * (0.6 + 0.2 * n[2]));
};

/** Altezza, fianco e quota del tronco a una certa `x`. */
function tronco(s: Specie, x: number): { su: number; giu: number; lato: number } {
  let [su, giu, lato] = [-9, 9, 0];
  for (const [b, x0, z0, r0, x1, z1, r1] of s.corpo) {
    if (b > 2) continue;
    const t = sat((x - x0) / (x1 - x0));
    const [z, r, via] = [lerp(z0, z1, t), lerp(r0, r1, t), x - lerp(x0, x1, t)];
    const c = Math.sqrt(Math.max(0, r * r - via * via));
    if (!c) continue;
    su = Math.max(su, z + c);
    giu = Math.min(giu, z - c);
    lato = Math.max(lato, c / s.sy);
  }
  return { su, giu, lato };
}

function mammifero(s: Specie, fine: boolean): Pelle {
  const B = scheletro(s);
  const len = lunghezza(s);
  const min = fine ? 0 : len * 0.0045;
  const K = new Banco(fine, min);
  const [S0, S1, S2] = s.spina;
  const L = S2[0] - S0[0];
  const uno = (i: number): Pesi => [[i, 0, 0, 0], [1, 0, 0, 0]];
  /** I pesi di ciò che segue la schiena: sfumano da un osso all'altro. */
  const schiena = (p: V3): Pesi => {
    const d = B.slice(0, 6).map(([a, c]: Segmento) => {
      const e = sub(c, a);
      const q = sub(p, a);
      const t = sat((q[0] * e[0] + q[2] * e[2]) / (e[0] ** 2 + e[2] ** 2));
      return Math.hypot(q[0] - e[0] * t, q[2] - e[2] * t);
    });
    const m = Math.min(...d);
    const w = d.map((v) => Math.exp(-(v - m) / (len * 0.03)));
    const o = [0, 1, 2, 3, 4, 5].sort((i, j) => w[j] - w[i]).slice(0, 4);
    const t = o.reduce((q, i) => q + w[i], 0);
    return [o, o.map((i) => w[i] / t)];
  };
  const r = Math.min(s.ant[2][3] * 0.6, len * 0.02);

  // ---- cranio
  const [c0, c1] = s.testa;
  const g = s.guance;
  const testa = [
    volume(5, [c0[0], 0, c0[1]], c0[2] * 0.84, [c0[3], 0, c0[4]], c0[5] * 0.76, c0[2] * 0.4, 1.12, 0),
    volume(5, [c1[0], 0, c1[1]], c1[2] * 0.7, [c1[3], 0, c1[4]], c1[5] * 0.7, c1[2] * 0.6, 1.1, 0),
    ...LATI.map((y) => volume(5, [g[0] - g[3] * 0.3, g[1] * y * 1.1, g[2] + g[3] * 0.1], g[3] * 0.42, [s.occhio[0], y * c0[5] * 0.62, s.occhio[1] - s.occhio[2] * 1.8], g[3] * 0.3, g[3] * 0.4, 1, 0)),
  ];
  const lt = c1[3] - c0[0] + c0[2];
  K.massa(testa, lt / (fine ? 26 : 13), () => 1, (_p, n) => mix(OSSO, [0.62, 0.53, 0.4], sat(-n[2]) * 0.5));
  const via = norm(sub([c1[3], 0, c1[4]], [c1[0], 0, c1[1]]));
  const giu: V3 = [via[2], 0, -via[0]];
  for (const y of LATI) {
    // Orbite, narici, mandibola con la sua fila di denti.
    K.uovo([s.occhio[0] - s.occhio[2] * 0.3, y * c0[5] * 0.62, s.occhio[1]], [s.occhio[2] * 1.5, c0[5] * 0.16, s.occhio[2] * 1.35], uno(5), CAVO);
    const m0: V3 = [g[0] - g[3] * 0.35, y * (g[1] + g[3] * 0.5), g[2] + g[3] * 0.1];
    const m1 = add(m0, [g[3] * 0.1, 0, -g[3] * 0.85]);
    const m2 = mad([c1[3], y * c1[5] * 0.3, c1[4]], giu, c1[5] * 0.95);
    const rm = c1[5] * 0.27;
    K.tubo([[m0, rm * 0.9], [m1, rm * 1.4], [mix(m1, m2, 0.35), rm * 1.25], [mix(m1, m2, 0.7), rm], [m2, rm * 0.8]], () => uno(5), mul(OSSO, 0.95), 0.7);
    if (fine) for (let i = 0; i < 6; i++) {
      const p = mad(mix(m1, m2, 0.4 + i * 0.11), giu, -rm * 1.1);
      K.uovo(p, [rm * 0.5, rm * 0.42, rm * 0.75], uno(5), [0.93, 0.89, 0.78]);
    }
  }
  K.uovo([s.naso[0] - s.nasoR * 0.9, 0, s.naso[1] + s.nasoR * 0.1], [c1[5] * 0.4, c1[5] * 0.4, c1[5] * 0.36], uno(5), CAVO);

  // ---- colonna: segue il dorso, non il centro del corpo
  const dorso = (x: number): V3 => {
    const t = tronco(s, x);
    return [x, 0, lerp(t.su, t.giu, 0.2)];
  };
  const N = s.collo;
  const nodi: V3[] = [mix(B[6][0], dorso(S0[0]), 0.25), dorso(S0[0]), dorso(lerp(S0[0], S1[0], 0.5)), dorso(S1[0]), dorso(lerp(S1[0], S2[0], 0.5)), dorso(lerp(S1[0], S2[0], 0.95)), [N[0][0], 0, N[0][1] + c0[2] * 0.12], [N[1][0], 0, N[1][1]], [c0[0] - c0[2] * 0.45, 0, c0[1]]];
  const curva = (u: number): V3 => {
    const i = Math.min(nodi.length - 2, Math.floor(u));
    const t = u - i;
    const [a, b, c, d] = [nodi[Math.max(0, i - 1)], nodi[i], nodi[i + 1], nodi[Math.min(nodi.length - 1, i + 2)]];
    return [0, 1, 2].map((k) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))) as V3;
  };
  const quante = fine ? 27 : 12;
  const rv = r * 1.05;
  const perle: Nodo[] = [];
  for (let i = 0; i <= quante * 2; i++) perle.push([curva((i / (quante * 2)) * (nodi.length - 1)), rv * (i % 2 ? 1.35 : 0.8)]);
  K.tubo(perle, schiena);
  if (fine) for (let i = 1; i < perle.length; i += 2) {
    const [p] = perle[i];
    if (p[0] > N[0][0]) break;
    // Le spine delle vertebre, più alte al garrese.
    const h = len * (0.018 + 0.026 * Math.exp(-(((p[0] - S2[0] + L * 0.1) / (L * 0.3)) ** 2)));
    K.tubo([[p, rv * 0.6], [add(p, [-h * 0.55, 0, h + rv]), rv * 0.42]], schiena);
  }
  for (let i = 0; i < 4; i++) {
    const [a, b] = B[6 + i];
    const q = rv * (1 - i * 0.2);
    K.tubo([[a, q], [mix(a, b, 0.25), q * 0.65], [mix(a, b, 0.5), q], [mix(a, b, 0.75), q * 0.6], [b, q * 0.8]], () => uno(6 + i));
  }

  // ---- gabbia toracica
  const [davanti, dietro] = [lerp(S2[0], s.spina[3][0], 0.35), lerp(S1[0], S0[0], 0.22)];
  const coste = fine ? 12 : 7;
  const rc = len * 0.0062;
  const sterno: Nodo[] = [];
  for (let i = 0; i < coste; i++) {
    const t = i / (coste - 1);
    const x = lerp(davanti, dietro, t);
    const q = tronco(s, Math.min(x, S2[0]));
    const su = dorso(Math.min(x, S2[0] - L * 0.02));
    su[0] = x;
    const alto = su[2] - q.giu;
    // Strette davanti, larghe in mezzo; le ultime non arrivano allo sterno.
    const lato = q.lato * lerp(0.62, 0.95, sat(t * 3));
    const fino = t < 0.62 ? 1 : lerp(1, 0.55, (t - 0.62) / 0.38);
    const punti = fine ? 9 : 5;
    for (const y of LATI) {
      const n: Nodo[] = [];
      for (let j = 0; j <= punti; j++) {
        const a = (j / punti) * fino * Math.PI * 0.96;
        const sn = Math.sin(a);
        n.push([[x - L * 0.17 * Math.sin(a * 0.72) * (0.6 + 0.4 * t), y * Math.max(rv * 0.5, lato * Math.pow(sn, 0.75)), su[2] - alto * 0.93 * (1 - Math.cos(a)) * 0.5], rc * (1.1 - 0.35 * (j / punti))]);
      }
      K.tubo(n, schiena);
      if (y > 0 && fino === 1) sterno.push([[n[punti][0][0], 0, n[punti][0][2]], rc * 1.3]);
    }
  }
  if (sterno.length > 1) K.tubo(sterno, schiena);

  // ---- bacino e scapole
  for (const y of LATI) {
    const [hx, hy, hz] = s.post[0];
    const anca: V3 = [hx, hy * y * 0.75, hz + s.post[0][3] * 0.2];
    const q = dorso(S0[0]);
    const ala: V3 = [Math.max(hx, S0[0]) + L * 0.2, y * hy * 0.75, q[2] + r * 0.4];
    K.tubo([[ala, r * 1.5], [mix(ala, anca, 0.3), r * 2], [mix(ala, anca, 0.7), r], [anca, r * 1.6]], schiena, OSSO, 0.5);
    const ischio: V3 = [hx - L * 0.17, hy * y * 0.55, hz + s.post[0][3] * 0.1];
    K.tubo([[anca, r * 1.4], [mix(anca, ischio, 0.5), r * 0.8], [ischio, r * 1.3]], () => uno(0));
    K.tubo([[anca, r * 1.2], [[hx + L * 0.03, 0, hz - s.post[0][3] * 0.35], r * 0.9]], () => uno(0));
    const [ax, ay, az] = s.ant[0];
    const spalla: V3 = [ax, ay * y, az];
    const t = tronco(s, S2[0] - L * 0.05);
    const cima: V3 = [ax - L * 0.17, y * t.lato * 0.62, lerp(t.su, t.giu, 0.14)];
    K.tubo([[spalla, r * 1.2], [mix(spalla, cima, 0.2), r * 1.1], [mix(spalla, cima, 0.65), r * 2.6], [mix(spalla, cima, 0.95), r * 3.2], [cima, r * 2.4]], () => uno(1), OSSO, 0.22);
  }

  // ---- zampe
  for (let l = 0; l < 4; l++) {
    const j = 10 + l * 4;
    const q = l < 2 ? s.ant : s.post;
    for (let i = 0; i < 3; i++) K.lungo(B[j + i][0], B[j + i][1], Math.min(q[i][3], Math.max(r, q[2][3] * 0.6)) * (i < 2 ? 1.1 : 0.95), j + i);
    const [p, d] = B[j + 3];
    if (s.zoccoli) for (const y of [0.35, -0.35]) K.tubo([[add(p, [0, y * q[3][3], q[3][3] * 0.8]), r * 0.7], [add(p, [s.piede * 0.4, y * q[3][3] * 1.3, 0]), r * 0.85], [add(d, [0, y * q[3][3], -p[2] * 0.7]), r * 0.4]], () => uno(j + 3), [0.2, 0.16, 0.14]);
    else for (const y of fine ? [-0.75, -0.25, 0.25, 0.75] : [-0.5, 0.5]) K.tubo([[add(p, [-q[3][3] * 0.5, y * q[3][3] * 0.6, q[3][3] * 0.4]), r * 0.4], [add(p, [s.piede * 0.5, y * q[3][3], q[3][3] * 0.15]), r * 0.46], [add(d, [q[3][3] * 0.4, y * q[3][3] * 1.15, -p[2] * 0.6]), r * 0.3]], () => uno(j + 3));
  }
  const nudo = K.tri.length;

  // ---- carne: gli stessi volumi, appena sotto la pelle
  const h = len / (fine ? 52 : 26);
  const m2 = h * 0.72;
  const pr = s.corpo.map((c) => volume(c[0], [c[1], 0, c[2]], c[3] * 0.88, [c[4], 0, c[5]], c[6] * 0.88, Math.min(c[3], c[6]) * 0.55, s.sy, m2));
  for (let l = 0; l < 4; l++) {
    const q = l < 2 ? s.ant : s.post;
    for (let i = 0; i < 2; i++) pr.push(volume(10 + l * 4 + i, B[10 + l * 4 + i][0], q[i][3] * 0.84, B[10 + l * 4 + i][1], q[i + 1][3] * 0.8, q[i + 1][3] * 0.6, 1, Math.min(m2, r * 1.6)));
  }
  const sc = len * 0.022;
  K.massa(pr, h, (b) => sc * (b < 6 ? 1.5 : 0.8), muscolo(95 / len), (p, b) => {
    if (b > 9) return s[b < 18 ? 'ant' : 'post'][(b - 10) % 4][3] * 0.5;
    if (b > 2) return c0[2] * 0.4;
    const t = tronco(s, Math.max(S0[0], Math.min(S2[0], p[0])));
    return t.lato * 0.42;
  });
  return K.fatto(nudo);
}

/** Ossa d'uccello: cranio tondo, collo, sterno a carena, ali e cosce. Becco e zampe li ha già la pelle. */
function pennuto(kind: Beast, fine: boolean): Pelle {
  const f = forma(kind);
  const K = new Banco(fine, fine ? 0 : 0.004);
  const { tilt } = f.dati;
  const A: V3 = [Math.cos(tilt), 0, Math.sin(tilt)];
  const N: V3 = [-A[2], 0, A[0]];
  const [tr, , , collo, capo] = f.vol;
  const [R, C, r0, r1] = [tr.a, tr.c, tr.ra, tr.rc];
  const uno = (i: number) => (): Pesi => [[i, 0, 0, 0], [1, 0, 0, 0]];
  const o = f.ossa.map((q) => q.at);
  const r = Math.max(0.0075, r1 * 0.075);
  const H = collo.c;
  K.massa([volume(3, capo.a, capo.ra * 0.8, capo.c, capo.rc * 0.72, capo.ra * 0.4, 1.1, 0), volume(3, capo.c, capo.rc * 0.6, add(H, [capo.ra * 0.95, 0, -capo.ra * 0.1]), capo.ra * 0.32, capo.ra * 0.4, 1, 0)], capo.ra / (fine ? 7 : 4), () => 1, () => OSSO);
  for (const y of LATI) K.uovo(add(H, [capo.ra * 0.32, y * capo.ra * 0.62, capo.ra * 0.12]), [capo.ra * 0.34, capo.ra * 0.24, capo.ra * 0.32], uno(3)(), CAVO);
  const dorso = (t: number): V3 => mad(mix(R, C, t), N, lerp(r0, r1, t) * 0.62);
  const fila = (P: V3[], q: number, n: number): Nodo[] => {
    const v: Nodo[] = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (P.length - 1);
      const k = Math.min(P.length - 2, Math.floor(u));
      v.push([mix(P[k], P[k + 1], u - k), q * (i % 2 ? 1.3 : 0.8)]);
    }
    return v;
  };
  K.tubo(fila([mad(dorso(0), A, -r0 * 1.2), dorso(0), dorso(0.5), dorso(1)], r * 1.1, fine ? 24 : 10), uno(0));
  K.tubo(fila([dorso(0.95), o[2]], r, fine ? 12 : 4), uno(1));
  K.tubo(fila([o[2], mad(H, [1, 0, 0], -capo.ra * 0.4)], r * 0.95, fine ? 12 : 4), uno(2));
  // La carena dello sterno, e le coste che la tengono.
  const sotto = (t: number): V3 => mad(mix(R, C, t), N, -lerp(r0, r1, t) * 0.8);
  K.tubo([[sotto(0.35), r], [sotto(0.7), r * 3], [sotto(1), r * 3.6], [mad(sotto(1.1), N, r1 * 0.3), r * 1.6]], uno(0), OSSO, 0.3);
  const coste = fine ? 7 : 4;
  for (let i = 0; i < coste; i++) for (const y of LATI) {
    const t = lerp(0.98, 0.35, i / (coste - 1));
    const [a, b] = [dorso(t), sotto(Math.min(1, t + 0.05))];
    const n: Nodo[] = [];
    for (let j = 0; j <= 6; j++) n.push([add(mix(a, b, (1 - Math.cos((j / 6) * Math.PI)) / 2), add([0, y * lerp(r0, r1, t) * 0.84 * Math.sin((j / 6) * Math.PI), 0], mul(A, -r1 * 0.35 * Math.sin((j / 6) * Math.PI)))), r * 0.5]);
    K.tubo(n, uno(0));
  }
  LATI.forEach((y, i) => {
    const b = 6 + i * 3;
    const z = 14 + i * 3;
    // Bacino, coracoide, ali, coscia e tibia.
    K.tubo([[mad(dorso(0.3), [0, y, 0], r0 * 0.3), r * 1.6], [mix(dorso(0.1), o[z], 0.5), r * 1.9], [mad(R, A, -r0 * 0.7), r]], uno(0), OSSO, 0.5);
    K.tubo([[o[b], r * 1.2], [mix(sotto(1), o[b], 0.25), r]], uno(0));
    K.lungo(o[b], o[b + 1], r * 1.15, b);
    for (const q of [0.4, -0.4]) K.lungo(mad(o[b + 1], A, q * r * 2), mad(o[b + 2], A, q * r * 2), r * (q > 0 ? 0.65 : 0.9), b + 1);
    const punta = mad(o[b + 2], sub(o[b + 2], o[b + 1]), 0.7);
    K.tubo([[o[b + 2], r], [mix(o[b + 2], punta, 0.5), r * 0.7], [punta, r * 0.35]], uno(b + 2));
    const ginocchio = add(mix(o[z], o[z + 1], 0.35), [r1 * 0.35, 0, 0]);
    K.lungo(o[z], ginocchio, r, z);
    K.lungo(ginocchio, o[z + 1], r * 0.95, z);
  });
  const nudo = K.tri.length;
  const h = 1 / (fine ? 60 : 30);
  const pr = [volume(0, R, r0 * 0.86, C, r1 * 0.86, r1 * 0.5, 1, h), ...f.vol.slice(5).map((v) => volume(v.b, v.a, v.ra * 0.85, v.c, v.rc, r1 * 0.3, 1, h * 0.72))];
  K.massa(pr, h, () => 0.02, muscolo(95), (_p, b) => (b ? r1 * 0.2 : r1 * 0.6));
  return K.fatto(nudo);
}

export function spolpa(kind: Beast, fine: boolean): Modello {
  return { kind, fine, resti: true, pelle: haForma(kind) ? pennuto(kind, fine) : mammifero(SPECIE[kind]!, fine) };
}

/** Un pezzo di carne strappato, da portare via tra i denti: un osso di traverso, il muscolo intorno e un lembo che pende. Misure in metri. */
export function boccone(fine: boolean): Pelle {
  const K = new Banco(fine, fine ? 0 : 0.005);
  K.lungo([-0.2, 0.01, -0.015], [0.21, -0.01, -0.03], 0.0135, 0);
  const h = fine ? 0.011 : 0.022;
  K.massa([
    volume(0, [-0.1, 0, -0.02], 0.05, [0.07, 0, -0.035], 0.068, 0.03, 1, h),
    volume(0, [0.05, 0.02, -0.06], 0.05, [0.12, 0.01, -0.13], 0.026, 0.035, 1.3, h),
    volume(0, [-0.08, -0.02, -0.05], 0.036, [-0.1, -0.01, -0.12], 0.016, 0.03, 1.5, h),
  ], h, () => 0.02, muscolo(70), () => 0);
  return K.fatto(K.tri.length);
}

/** Ciò che si porta a casa per costruirla: un carico di traverso nel becco o tra i denti. */
export function fascio(m: Materia, fine: boolean): Pelle {
  const K = new Banco(fine, fine ? 0 : 0.004);
  const w = (): Pesi => [[0, 0, 0, 0], [1, 0, 0, 0]];
  const caso = (i: number): number => {
    const s = Math.sin(i * 12.9898 + m.length * 7.1) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const LEGNA: V3 = [0.33, 0.22, 0.13];
  if (m === 'rami') {
    K.tubo([[[-0.52, 0.03, -0.03], 0.017], [[-0.1, 0, 0], 0.015], [[0.28, -0.02, 0.01], 0.012], [[0.6, 0.03, -0.02], 0.004]], w, LEGNA);
    K.tubo([[[0.16, -0.01, 0], 0.009], [[0.36, 0.09, 0.09], 0.003]], w, LEGNA);
    K.tubo([[[-0.2, 0.01, 0], 0.01], [[-0.36, -0.08, 0.1], 0.003]], w, LEGNA);
  } else if (m === 'stecchi') {
    for (let i = 0; i < 4; i++) K.tubo([[[-0.3 + 0.06 * caso(i), 0.02 * caso(i + 9), 0.05 * caso(i + 5)], 0.008], [[0.32 + 0.06 * caso(i + 3), 0.02 * caso(i + 7), 0.06 * caso(i + 2)], 0.005]], w, mix(LEGNA, [0.45, 0.33, 0.2], 0.5 + 0.5 * caso(i)));
  } else if (m === 'fieno') {
    for (let i = 0; i < (fine ? 16 : 9); i++) {
      const l = 0.26 + 0.08 * caso(i);
      K.tubo([[[-l, 0.05 * caso(i + 3), -0.07 + 0.05 * caso(i + 1)], 0.0035], [[0, 0.012 * caso(i + 6), 0.01 * caso(i + 8)], 0.004], [[l, 0.05 * caso(i + 4), -0.08 + 0.05 * caso(i + 2)], 0.002]], w, mix([0.6, 0.47, 0.23], [0.75, 0.63, 0.36], 0.5 + 0.5 * caso(i + 11)));
    }
  } else {
    // Un batuffolo di muschio, un mazzo di foglie secche, qualche piuma.
    const [n, largo, r, a, b]: [number, number, V3, V3, V3] = m === 'muschio' ? [8, 0.09, [0.055, 0.05, 0.045], [0.17, 0.25, 0.06], [0.31, 0.38, 0.11]]
      : m === 'foglie' ? [7, 0.12, [0.09, 0.05, 0.008], [0.36, 0.19, 0.07], [0.6, 0.37, 0.14]]
        : [4, 0.09, [0.1, 0.022, 0.012], [0.8, 0.78, 0.72], [0.93, 0.92, 0.88]];
    for (let i = 0; i < n; i++) K.uovo([largo * caso(i), 0.04 * caso(i + 4), -0.01 + 0.05 * caso(i + 8)], [r[0] * (1 + 0.3 * caso(i + 2)), r[1], r[2] * (1 + 0.3 * caso(i + 5))], w(), mix(a, b, 0.5 + 0.5 * caso(i + 13)));
  }
  return K.fatto(K.tri.length);
}

/** Dove comincia ad aprirsi la pelle, nel corpo a riposo: il ventre, dal lato rivolto al cielo. */
export function ventre(kind: Beast): V3 {
  if (haForma(kind)) {
    const { a, c, rc } = forma(kind).vol[0];
    const m = mix(a, c, 0.55);
    return [m[0], rc * 0.8, m[2] - rc * 0.35];
  }
  const s = SPECIE[kind]!;
  const x = lerp(s.spina[1][0], s.spina[2][0], 0.15);
  const t = tronco(s, x);
  return [x, t.lato * 0.85, lerp(t.giu, t.su, 0.36)];
}
