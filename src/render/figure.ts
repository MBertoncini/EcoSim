import { ANIMALS, VERT, type Beast } from '../sim/species.ts';
import type { Animal } from '../sim/world.ts';
import { B } from './bosco.ts';
import { IDENT, Mesh, Skin, boxOf, mul, put, shift, stretch, turn, type Bone, type Mat, type Placing, type Pt } from './maglia.ts';
import { LIMB_OF, NUDI, PIEDI, STRISCE, ZAMPE, type Arto, type Box, type Zampe } from './membra.ts';
import { M } from './monti.ts';
import { C, PASSO, drift, glance, newborn, posture, type Habit, type Moto } from './moto.ts';
import { N } from './nuovi.ts';
import { PERSP } from './shaders.ts';
import { S } from './sprites.ts';

/** Gli animali disegnati sul loro scheletro: qui la posa diventa figura. */

type RGB = [number, number, number];
const TAU = Math.PI * 2;
const sat = (v: number): number => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const smooth = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k * 1.02];

/** Come va disegnato: posto, scala, verso, tinta. */
export interface Stage {
  x: number;
  y: number;
  z: number;
  /** Lato della figura in unità di mondo. */
  size: number;
  tint: RGB;
  alpha: number;
  fine: boolean;
  /** Fuori dalla stagione i caprioli non hanno palchi. */
  antlers: boolean;
}

// ------------------------------------------------------------- quadrupedi

interface Rig {
  body: Skin;
  n: number;
  /** Riga dei piedi. */
  ground: number;
  hip: Pt;
  shoulder: Pt;
  mid: Pt;
  neck: Pt;
  poll: Pt;
  nose: Pt;
  /** Riga del ventre: è quella che tocca terra quando si sdraia. */
  keel: number;
  habit: Habit;
  /** Quanto la schiena si piega al galoppo. */
  flex: number;
  /** Corre a balzi, con le zampe di dietro insieme. */
  hops: 'mai' | 'sempre' | 'fuga';
  eye: [number, number, number, RGB];
  tail?: { skin: Skin; at: Pt; w: number; pivot: Pt; tip: Pt };
  /** Quanto si china con le spalle, e non solo col collo, per arrivare a terra. */
  stoops?: number;
}

function rig(box: Box, area: [number, number, number, number], cells: [number, number], ground: number, p: { hip: Pt; shoulder: Pt; rump: Pt; mid: Pt; neck: Pt; poll: Pt; nose: Pt; tail?: Bone }, rest: Omit<Rig, 'body' | 'n' | 'ground' | 'hip' | 'shoulder' | 'mid' | 'neck' | 'poll' | 'nose'>): Rig {
  const bones: Bone[] = [[...p.mid, ...p.rump], [...p.mid, p.shoulder[0], p.neck[1] + 20], [...p.neck, (p.neck[0] + p.poll[0]) / 2, (p.neck[1] + p.poll[1]) / 2], [(p.neck[0] + p.poll[0]) / 2, (p.neck[1] + p.poll[1]) / 2, ...p.poll], [...p.poll, ...p.nose]];
  if (p.tail) bones.push(p.tail);
  return { body: new Skin(box, bones, area, cells), n: box.w, ground, hip: p.hip, shoulder: p.shoulder, mid: p.mid, neck: p.neck, poll: p.poll, nose: p.nose, ...rest };
}
const tailOf = (cell: number, at: Pt, w: number, root: Pt, knee: Pt, tip: Pt): Rig['tail'] => ({
  skin: new Skin(boxOf(cell), [[...root, ...knee], [...knee, ...tip]], [0, 0, boxOf(cell).w, boxOf(cell).w], [8, 6]), at, w, pivot: root, tip: knee,
});

type Corpo = Beast | 'cinghialetto' | 'scoiattoloCorre';
let rigs: Partial<Record<Corpo, Rig>> | null = null;
/** Le figure si costruiscono una volta sola, al primo uso. */
function rigOf(kind: Corpo): Rig | undefined {
  rigs ??= {
    capriolo: rig(boxOf(B.deer), [70, 6, 492, 300], [18, 13], 491, { hip: [138, 200], shoulder: [340, 200], rump: [96, 200], mid: [236, 210], neck: [340, 160], poll: [404, 90], nose: [474, 118] },
      { keel: 278, habit: { graze: [-1.62, 0.5, 1.05, 0.2], proud: 0.24, tail: 0, sits: 0 }, flex: 0.62, hops: 'mai', eye: [424, 92, 10, [0.62, 0.38, 0.2]] }),
    camoscio: rig(boxOf(M.chamois), [70, 4, 492, 304], [18, 13], 491, { hip: [138, 206], shoulder: [338, 206], rump: [94, 210], mid: [232, 214], neck: [334, 160], poll: [396, 108], nose: [470, 140] },
      { keel: 286, habit: { graze: [-1.4, 0.45, 1.25, 0.2], proud: 0.2, tail: 0, sits: 0 }, flex: 0.7, hops: 'mai', eye: [422, 113, 9, [0.17, 0.11, 0.07]] }),
    cinghiale: rig(boxOf(N.boar), [34, 40, 508, 344], [18, 12], 481, { hip: [132, 234], shoulder: [322, 226], rump: [70, 215], mid: [226, 215], neck: [340, 180], poll: [388, 172], nose: [494, 230] },
      { keel: 332, stoops: 0.85, habit: { graze: [-0.3, 0.02, 0.3, 0.16], proud: 0.12, tail: 0, sits: 0 }, flex: 0.5, hops: 'mai', eye: [420, 176, 9, [0.36, 0.28, 0.22]],
        tail: tailOf(N.boarTail, [66, 196], 100, [236, 90], [160, 130], [148, 238]) }),
    cinghialetto: rig(NUDI.piglet, [28, 66, 252, 212], [12, 8], 243, { hip: [80, 150], shoulder: [170, 148], rump: [44, 150], mid: [124, 146], neck: [174, 134], poll: [194, 124], nose: [242, 156] },
      { keel: 200, stoops: 0.6, habit: { graze: [-0.35, 0, 0.4, 0.16], proud: 0.15, tail: 0, sits: 0 }, flex: 0.8, hops: 'mai', eye: [212, 136, 7, [0.66, 0.45, 0.25]] }),
    lupo: rig(boxOf(B.wolf), [70, 62, 512, 318], [18, 11], 476, { hip: [142, 216], shoulder: [342, 218], rump: [98, 222], mid: [242, 222], neck: [346, 176], poll: [398, 146], nose: [500, 178] },
      { keel: 302, habit: { graze: [-1.05, 0.25, 0.85, 0.2], proud: 0.26, tail: 0.5, sits: 0 }, flex: 1, hops: 'mai', eye: [436, 152, 9, [0.52, 0.48, 0.43]],
        tail: tailOf(B.wolfTail, [112, 226], 200, [492, 218], [250, 250], [40, 334]) }),
    volpe: rig(boxOf(B.fox), [84, 74, 512, 344], [18, 11], 471, { hip: [151, 252], shoulder: [342, 252], rump: [110, 260], mid: [240, 260], neck: [346, 212], poll: [392, 172], nose: [498, 201] },
      { keel: 324, habit: { graze: [-1.05, 0.2, 0.6, 0.2], proud: 0.28, tail: 0.2, sits: 0 }, flex: 1.1, hops: 'mai', eye: [436, 180, 9, [0.74, 0.38, 0.17]],
        tail: tailOf(B.foxTail, [122, 252], 262, [490, 246], [270, 250], [30, 312]) }),
    orso: rig(boxOf(B.bear), [44, 104, 512, 366], [18, 11], 486, { hip: [127, 254], shoulder: [332, 240], rump: [70, 250], mid: [232, 240], neck: [344, 190], poll: [386, 180], nose: [490, 212] },
      { keel: 347, stoops: 0.75, habit: { graze: [-0.7, 0.2, 0.7, 0.2], proud: 0.2, tail: 0, sits: 0 }, flex: 0.75, hops: 'mai', eye: [424, 184, 9, [0.42, 0.28, 0.19]] }),
    riccio: rig(NUDI.hedgehog, [40, 190, 512, 456], [14, 9], 456, { hip: [158, 392], shoulder: [344, 392], rump: [80, 400], mid: [240, 370], neck: [330, 380], poll: [384, 372], nose: [488, 406] },
      { keel: 446, habit: { graze: [-0.2, -0.16, 0.2, 0.06], proud: 0.22, tail: 0, sits: 0 }, flex: 0.2, hops: 'mai', eye: [424, 376, 10, [0.6, 0.46, 0.33]] }),
    topo: rig(NUDI.mouse, [2, 206, 512, 456], [16, 9], 454, { hip: [172, 372], shoulder: [322, 380], rump: [124, 390], mid: [232, 360], neck: [326, 350], poll: [366, 340], nose: [480, 380], tail: [112, 402, 20, 304] },
      { keel: 442, habit: { graze: [-0.36, -0.22, 0.2, 0.05], proud: 0.3, tail: 0, sits: 0.32 }, flex: 1.1, hops: 'fuga', eye: [406, 336, 16, [0.72, 0.52, 0.33]] }),
    marmotta: rig(NUDI.marmot, [0, 88, 254, 234], [14, 8], 243, { hip: [78, 180], shoulder: [172, 184], rump: [46, 190], mid: [118, 172], neck: [168, 140], poll: [192, 126], nose: [246, 142], tail: [50, 206, 8, 224] },
      { keel: 225, habit: { graze: [-0.7, -0.1, 0.45, 0.12], proud: 0.3, tail: 0, sits: 0.12 }, flex: 1, hops: 'fuga', eye: [212, 122, 8, [0.63, 0.49, 0.31]] }),
    scoiattolo: rig(NUDI.squirrel, [72, 14, 254, 244], [11, 13], 241, { hip: [120, 192], shoulder: [176, 160], rump: [92, 220], mid: [142, 176], neck: [172, 134], poll: [186, 112], nose: [234, 116] },
      { keel: 236, habit: { graze: [-0.5, -0.4, 0.2, 0.3], proud: 0.2, tail: 0, sits: 0.02 }, flex: 1.3, hops: 'sempre', eye: [208, 104, 10, [0.71, 0.35, 0.12]],
        tail: { skin: new Skin(boxOf(M.squirrelTail), [[176, 232, 112, 150], [112, 150, 60, 50]], [36, 10, 204, 250], [8, 9]), at: [104, 226], w: 243, pivot: [184, 240], tip: [112, 150] } }),
    scoiattoloCorre: rig(NUDI.squirrelRun, [26, 44, 254, 206], [16, 10], 241, { hip: [80, 160], shoulder: [172, 156], rump: [48, 158], mid: [122, 150], neck: [172, 134], poll: [190, 114], nose: [244, 122] },
      { keel: 192, habit: { graze: [-0.5, -0.4, 0.2, 0.3], proud: 0.2, tail: 0, sits: 0 }, flex: 1.2, hops: 'sempre', eye: [214, 107, 10, [0.71, 0.35, 0.12]],
        tail: { skin: new Skin(boxOf(M.squirrelTail), [[176, 232, 112, 150], [112, 150, 60, 50]], [36, 10, 204, 250], [8, 9]), at: [50, 160], w: 205, pivot: [184, 240], tip: [112, 150] } }),
    lepre: rig(NUDI.hareTorso, [40, 196, 420, 360], [15, 9], 442, { hip: [144, 276], shoulder: [352, 272], rump: [90, 286], mid: [240, 276], neck: [340, 246], poll: [384, 232], nose: [478, 236] },
      { keel: 344, habit: { graze: [-0.62, -0.28, 0.2, 0.16], proud: 0.16, tail: 0, sits: 0.5 }, flex: 1.5, hops: 'sempre', eye: [136, 118, 11, [0.69, 0.54, 0.36]] }),
  };
  return rigs[kind];
}
let hareSkins: { head: Skin; ear: Skin } | null = null;
const hareParts = (): { head: Skin; ear: Skin } =>
  (hareSkins ??= {
    head: new Skin(NUDI.hareHead, [[0, 0, 256, 256]], [48, 70, 240, 186], [2, 2]),
    ear: new Skin(NUDI.hareEar, [[128, 236, 128, 150], [128, 150, 128, 30]], [80, 14, 180, 250], [2, 8]),
  });

/** Le andature: quota di appoggio, sfasamento delle zampe (dietro lontana, dietro vicina, davanti lontana, davanti vicina), ampiezza, alzata. */
const GAITS = [
  { on: 0.64, off: [0, 0.5, 0.25, 0.75], sweep: 0.24, lift: 0.07, curl: 0.62 },
  { on: 0.48, off: [0, 0.5, 0.5, 1], sweep: 0.26, lift: 0.12, curl: 0.85 },
  { on: 0.36, off: [0, 0.11, 0.44, 0.56], sweep: 0.36, lift: 0.17, curl: 1.05 },
  { on: 0.36, off: [0, 0.04, 0.48, 0.56], sweep: 0.36, lift: 0.17, curl: 1 },
] as const;
const frac = (v: number): number => v - Math.floor(v);
const INKED: RGB = [0.2, 0.145, 0.105];
const spin = (v: Pt, a: number): Pt => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

/**
 * Le cinque articolazioni di una zampa, dati l'attacco, la punta del piede e quanto è raccolta.
 * `roll` negativo alza il tallone. Se l'attacco si abbassa la zampa si piega da sola, se è troppo lontano si distende.
 */
function reachOut(z: Arto, hind: boolean, hang: Pt, toe: Pt, L: number, roll: number, curl: number): Pt[] {
  const R = z.rest;
  const from = (i: number): Pt => [R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]];
  const [upper, fore, shank, foot] = [from(0), from(1), from(2), from(3)];
  const side = hind ? 1 : -1;
  const f = spin(foot, roll);
  // Dall'attacco al nodello, con la y verso l'alto.
  let v: Pt = [(toe[0] - hang[0]) / L - f[0], (hang[1] - toe[1]) / L - f[1]];
  let d = Math.hypot(...v) || 0.001;
  const rest = Math.hypot(R[3][0] - R[0][0], R[3][1] - R[0][1]);
  const h = Math.hypot(...upper);
  let bent = Math.min(1.55, curl + 1.5 * Math.max(0, 1 - d / rest));
  let e: Pt = [0, 0];
  let l = 0;
  const chain = (b: number): void => {
    const k = spin(shank, side * z.fold * b);
    e = [fore[0] + k[0], fore[1] + k[1]];
    l = Math.hypot(...e);
  };
  chain(bent);
  if (h + l < d * 1.012) {
    // Per arrivarci si distende quel che basta: cercato per dimezzamento, così non scatta mai.
    let lo = hind ? -0.42 : 0;
    let hi = bent;
    for (let i = 0; i < 12; i++) {
      bent = (lo + hi) / 2;
      chain(bent);
      if (h + l < d * 1.012) hi = bent;
      else lo = bent;
    }
  }
  const keep = Math.min((h + l) * 0.996, Math.max(Math.abs(h - l) * 1.03 + 0.01, d));
  if (keep !== d) {
    // Non ci arriva: il piede si stacca, o scivola in fuori.
    v = [(v[0] * keep) / d, (v[1] * keep) / d];
    d = keep;
  }
  const open = Math.acos(Math.min(1, Math.max(-1, (h * h + d * d - l * l) / (2 * h * d))));
  const a = Math.atan2(v[1], v[0]) + side * open;
  const p1: Pt = [Math.cos(a) * h, Math.sin(a) * h];
  const p2 = spin(fore, Math.atan2(v[1] - p1[1], v[0] - p1[0]) - Math.atan2(e[1], e[0]));
  const at = (x: number, y: number): Pt => [hang[0] + x * L, hang[1] - y * L];
  return [hang, at(...p1), at(p1[0] + p2[0], p1[1] + p2[1]), at(...v), at(v[0] + f[0], v[1] + f[1])];
}

/** La zampa di chi è accovacciato: chi ha gli zoccoli piega i carpi sotto il petto, chi ha le dita stende le zampe davanti a sé. */
function couch(z: Arto, hind: boolean, hoofs: boolean, hang: Pt, ground: number, L: number): Pt[] {
  const R = z.rest;
  const long = (i: number): number => Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]);
  const at = (x: number, y: number): Pt => [hang[0] + x * L, ground - y * L];
  const [, r1, r2, r3] = z.r;
  const [, b, c, d] = [0, 1, 2, 3].map(long);
  const toe = R[4][0] - R[3][0];
  if (hind) {
    // Più l'anca è alta, come in chi sta seduto, più il ginocchio punta in su.
    const y = Math.max(r1 * 1.15, ((ground - hang[1]) / L) * 0.72);
    const x = 0.27 - Math.sqrt(Math.max(0.01, b * b * 0.94 - (y - r2 * 1.1) ** 2));
    return [hang, at(0.27, y), at(x, r2 * 1.1), at(x + c * 0.98, r3), at(x + c * 0.98 + toe, 0)];
  }
  const x = -0.15;
  if (hoofs) return [hang, at(x, r1), at(x + b * 0.98, r2), at(x + b * 0.98 - c * 0.96, r3), at(x + b * 0.98 - c * 0.96 - d * 0.7, 0.03)];
  return [hang, at(x, r1 * 0.95), at(x + b * 0.98, r2), at(x + b * 0.98 + c * 0.98, r3), at(x + b * 0.98 + c * 0.98 + toe, 0)];
}

/** Sul fianco le zampe si stendono verso chi guarda: davanti in avanti, dietro all'indietro. */
function fallen(z: Arto, hind: boolean, hang: Pt, L: number, near: boolean): Pt[] {
  const R = z.rest;
  const way: Pt[] = hind ? [[0.5, 0.42], [-0.86, 0.3], [-0.7, 0.42], [-0.6, 0.4]] : [[0.45, 0.6], [0.93, 0.22], [0.95, 0.12], [0.95, 0.16]];
  const out: Pt[] = [hang];
  way.forEach(([x, y], i) => {
    const l = Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]) * L;
    // Quella lontana sta appena più in alto, dietro l'altra.
    out.push([out[i][0] + x * l + (near || i ? 0 : L * 0.08), out[i][1] + y * l * (near ? 1 : 0.6)]);
  });
  return out;
}

/** Riveste una zampa: prima tutti i contorni, poi tutto il pelo, così le articolazioni non hanno giunture. */
function clothe(mesh: Mesh, set: Zampe, z: Arto, hind: boolean, j: Pt[], L: number, roll: number, near: boolean, n: number, place: Placing, tint: RGB): void {
  const r = z.r.map((v) => v * L);
  const [f0, b0, f1, b1] = z.swell.map((v) => v * L);
  const col = set.coat.map((c) => [c[0] * tint[0] * 1.04, c[1] * tint[1] * 1.04, c[2] * tint[2] * 1.04] as RGB);
  const ink = shadeAll(INKED, tint);
  const line = n * 0.0062;
  const [wide, tall] = z.foot;
  // La punta del calcagno: l'osso sotto il garretto sporge un po' all'indietro.
  const heel: Pt = hind ? [j[2][0] - (j[3][0] - j[2][0]) * 0.13, j[2][1] - (j[3][1] - j[2][1]) * 0.13] : j[2];
  const fade = near ? 0 : 1;
  // Il piede: suola a terra, ruota sulla punta.
  const tip = j[4];
  const w = (wide * L * 256) / 232;
  const h = (tall * L * 256) / 216;
  const sole = (): void => mesh.stick(set.hoof ? PIEDI.zoccolo : PIEDI.zampa, IDENT, tip[0] + w * 0.16, tip[1], w, h, 0.92, 0.94, roll, place, [set.toe[0] * tint[0], set.toe[1] * tint[1], set.toe[2] * tint[2]]);
  // Il pastorale finisce dentro il piede, non sulla punta.
  const up = spin([-w * (set.hoof ? 0.34 : 0.46), tall * L * 0.55], roll);
  const end: Pt = [tip[0] + w * 0.16 + up[0], tip[1] - up[1]];
  for (const pass of [0, 1]) {
    const box = pass ? STRISCE.pelo : STRISCE.liscio;
    const g = pass ? 0 : line;
    const c = pass ? col : col.map(() => ink);
    const a = pass ? 1 : 0.86;
    if (!pass && !place.fine) continue;
    mesh.bone(box, j[3], end, r[3] + g, r[4] + g, 0, 0, place, c[3], c[4], 1, a);
    if (pass) sole();
    mesh.bone(box, heel, j[3], r[2] + g, r[3] + g, 0, 0, place, c[2], c[3], 1, a);
    mesh.bone(box, j[1], j[2], r[1] * 0.94 + g, r[2] + g, f1, b1, place, c[1], c[2], 1, near && !pass ? a * 0.8 : a);
    mesh.bone(box, j[0], j[1], r[0] + g, r[1] + g, f0, b0, place, c[0], c[1], fade, near && !pass ? 0.42 : a);
  }
}
const shadeAll = (c: RGB, t: RGB): RGB => [c[0] * t[0], c[1] * t[1], c[2] * t[2]];

/** Un quadrupede intero. Restituisce la matrice della testa, per chi vi appende qualcosa. */
function quadruped(mesh: Mesh, r: Rig, m: Moto, s: Stage, kind: Beast, limb: Zampe): Mat {
  const n = r.n;
  const g = m.gait;
  const go = m.go;
  const len = r.ground - r.shoulder[1];
  const back = r.ground - r.hip[1];
  const dead = m.get(C.dead);
  const lie = m.get(C.lie);
  const sit = m.get(C.sit);
  const rear = sat(m.get(C.rear));
  const crouch = m.get(C.crouch);
  const spread = m.get(C.spread);
  const breath = Math.sin(m.t * (2.1 + 4 * go)) * (1 - dead);

  // ---- il tronco
  const p = m.phase;
  const w1 = Math.cos(TAU * 2 * p);
  const gallop = g[2];
  const hop = g[3];
  const rise =
    go * (g[0] * 0.006 * w1 + g[1] * 0.018 * Math.cos(TAU * (2 * p - 0.5)) + gallop * 0.026 * (1 - Math.cos(TAU * 2 * (p - 0.13))) + hop * 0.1 * Math.max(0, Math.sin(TAU * (p - 0.2))) );
  const rock = go * (g[0] * 0.012 * Math.cos(TAU * 2 * p + 1) + gallop * 0.1 * Math.cos(TAU * (p - 0.14)) + hop * 0.19 * Math.cos(TAU * (p - 0.16)));
  const arch = m.get(C.arch) + go * r.flex * (gallop * 0.24 + hop * 0.32) * Math.cos(TAU * (p - 0.94)) + 0.07 * go * r.flex * gallop;
  const pitch = m.get(C.pitch) + rock;
  const belly = r.ground - r.keel;
  const down = crouch * 0.6 * belly + lie * belly * (1 - dead) + dead * belly * 1.12 - (rise + m.get(C.dz)) * n;
  const seek = m.get(C.nose) * (1 - dead) * (1 - go * 0.5);
  let sink = 0;
  let bow = 0;
  let pelvis = IDENT;
  let chest = IDENT;
  let nape = IDENT;
  let neck = IDENT;
  let head = IDENT;
  const [mx, my] = r.mid;
  const nod = go * (g[0] * 0.055 * Math.cos(TAU * 2 * p + 2.2) + g[1] * 0.025 * w1 + gallop * 0.1 * Math.cos(TAU * (p + 0.32)));
  // Chi mangia o beve deve arrivare a terra col muso: collo e spalle si aggiustano finché ci arriva.
  for (let turnNo = 0; turnNo < (seek > 0.02 ? 4 : 1); turnNo++) {
  let root = shift(m.get(C.dx) * n, down);
  if (sit) root = mul(root, turn(r.shoulder[0], r.shoulder[1], sit * (kind === 'lupo' || kind === 'volpe' ? 0.8 : 0.62)));
  root = mul(root, turn(r.hip[0], r.hip[1], pitch - sink - dead * 0.05));
  if (dead) root = mul(root, [1, 0, 0, 1 - 0.16 * dead, 0, r.mid[1] * 0.16 * dead]);
  // La cassa toracica si gonfia piano.
  const lungs: Mat = [1, 0, 0, 1 + breath * 0.009, 0, -breath * 0.009 * r.neck[1]];
  pelvis = mul(root, turn(mx, my, arch));
  chest = mul(mul(root, turn(mx, my, -arch * 0.8)), lungs);
  const steady = -pitch * 0.72 + arch * 0.55 - sit * 0.5;
  const na = (m.get(C.neck) - bow) * (1 - dead) + nod + steady * (1 - dead) * (1 - rear * 0.4) - dead * 0.95;
  // Il collo si incurva: metà della piega alla base, metà più su.
  nape = mul(chest, turn(r.neck[0], r.neck[1], na * 0.55));
  const reach = 1 + m.get(C.reach) * (1 - dead * 0.6);
  if (reach !== 1) nape = mul(nape, stretch(r.neck[0], r.neck[1], r.poll[0], r.poll[1], reach));
  neck = mul(nape, turn((r.neck[0] + r.poll[0]) / 2, (r.neck[1] + r.poll[1]) / 2, na * 0.45));
  const tip = put(neck, ...r.poll);
  // La testa segue il collo ma non si allunga con lui.
  const ha = (m.get(C.head) + bow * 0.7 + sink * 0.5) * (1 - dead) - nod * 0.6 + dead * 0.62;
  const base = Math.atan2(-chest[1], chest[0]) + na + ha;
  head = mul(shift(tip[0] - r.poll[0], tip[1] - r.poll[1]), turn(r.poll[0], r.poll[1], base));
  if (seek > 0.02) {
    const at = put(head, ...r.nose);
    // Gli strappi del muso sollevano la testa di quel poco.
    const lift = Math.max(0, m.quick[C.neck] * 0.5 + m.quick[C.head] * 0.35) * (r.nose[0] - r.neck[0]);
    const gap = (r.ground - n * 0.025 - lift - at[1]) * seek * 0.7;
    const share = lie > 0.5 ? 0 : r.stoops ?? 0.55;
    const from = put(chest, ...r.neck);
    sink = Math.min(0.34, Math.max(0, sink + (gap * share) / Math.max(n * 0.3, at[0] - r.hip[0])));
    bow = Math.min(0.5, Math.max(-0.5, bow + (gap * (1 - share)) / Math.max(n * 0.16, at[0] - from[0])));
  }
  }
  const pose = [pelvis, chest, nape, neck, head];
  const wag = m.get(C.tail);
  if (r.body.grid(true).bones.length > 5) {
    const b = r.body.grid(true).bones[5];
    pose.push(mul(pelvis, turn(b[0], b[1], Math.sin(m.t * 3 + go * p * 6) * 0.14 + wag)));
  }

  const place: Placing = { x: s.x, y: s.y, z: s.z, ux: (s.size / n) * m.yaw, uy: s.size / n, cx: n / 2, gy: r.ground, tint: s.tint, alpha: s.alpha, fine: s.fine };
  const dark = shade(s.tint, 0.7);

  // ---- le zampe
  const wsum = g[0] + g[1] + g[2] + g[3] || 1;
  const blend = (k: 'on' | 'sweep' | 'lift' | 'curl'): number => (GAITS[0][k] * g[0] + GAITS[1][k] * g[1] + GAITS[2][k] * g[2] + GAITS[3][k] * g[3]) / wsum;
  const on = blend('on');
  const sweep = blend('sweep') * n * 0.5 * (PASSO[kind] ?? 1);
  const narrow = 0.6 + 0.4 * Math.abs(Math.cos(m.a.dir));
  const hoofs = limb.hoof;
  const leg = (i: number): void => {
    const hind = i < 2;
    const near = i % 2 === 1;
    const z = hind ? limb.hind : limb.fore;
    const at = hind ? r.hip : r.shoulder;
    const L = hind ? back : len;
    const hang = put(hind ? pelvis : chest, at[0] + (near ? 0 : n * 0.028), at[1]);
    let off = 0;
    for (let q = 0; q < 4; q++) off += GAITS[q].off[i] * g[q];
    const f = frac(p - off / wsum + 4);
    const amp = go * sweep * narrow;
    let x: number;
    let up = 0;
    // Quanto il tallone è alzato, e quanto la zampa è raccolta.
    let roll = 0;
    let curl = 0;
    if (f < on) {
      const q = f / on;
      x = amp * (1 - 2 * q);
      // A fine appoggio il tallone si alza e spinge.
      roll = -go * 0.62 * smooth(0.62, 1, q);
    } else {
      const q = (f - on) / (1 - on);
      const e = q * q * (3 - 2 * q);
      x = amp * (2 * e - 1);
      const arc = Math.sin(Math.PI * Math.pow(q, 0.8));
      up = go * blend('lift') * L * arc * (hind ? 0.8 : 1);
      curl = go * blend('curl') * Math.sin(Math.PI * Math.min(1, Math.pow(q, 0.75) * 1.08)) * (hind ? 0.62 : 0.72);
      // Il piede penzola appena staccato, poi si distende in avanti prima di posarsi.
      roll = -go * (0.62 * (1 - smooth(0, 0.5, q)) + (hind ? 0.55 : 0.95) * Math.sin(Math.PI * Math.min(1, q * 1.2)));
    }
    // Il piede cerca il punto a terra sotto l'attacco, non segue le oscillazioni del corpo.
    const rest = at[0] + (near ? 0 : n * 0.034) + m.get(C.dx) * n * 0.2 + z.rest[4][0] * L;
    let toe: Pt = [rest + x + spread * n * 0.045 * (near ? 1 : -1), r.ground - up - (near ? 0 : n * 0.012)];
    // In aria i piedi salgono col corpo.
    const fly = Math.max(0, (m.quick[C.dz] + m.pose[C.dz]) * n) + go * hop * 0.07 * n * Math.max(0, Math.sin(TAU * (p - 0.2)));
    toe[1] -= fly;
    if (kindScrapes(m) && !hind && near) {
      // Raspa il terreno con la zampa davanti.
      const q = frac(m.t * 1.25);
      const k = m.get(C.kick);
      const air = q < 0.55 ? 0 : Math.sin(((q - 0.55) / 0.45) * Math.PI);
      toe[0] += k * n * 0.09 * (q < 0.55 ? 1 - q * 3.2 : -0.76 + (q - 0.55) * 3.9);
      toe[1] -= k * n * 0.06 * air;
      curl += k * air * 0.6;
      roll -= k * air * 0.8;
    }
    if (rear > 0.01 && !hind) {
      // Zampe davanti libere: raccolte sul petto, a stringere o a tirar pugni.
      const jab = kind === 'lepre' && m.act === 'pugni' ? Math.max(0, Math.sin(m.t * 21 + (near ? 0 : Math.PI))) : 0;
      const eat = m.act === 'sgranocchia' ? 1 : 0;
      const a = put(chest, at[0] + L * (0.4 + jab * 0.5 + eat * 0.12), at[1] + L * (0.5 - jab * 0.5 - eat * 0.3));
      toe = [mix(toe[0], a[0], rear), mix(toe[1], a[1], rear)];
      roll = mix(roll, jab * 0.9 - 0.35 + eat * 0.5, rear);
      curl = mix(curl, 0.25 * (1 - jab), rear);
    }
    const j = reachOut(z, hind, hang, toe, L, roll, curl);
    const calm = Math.max(lie, hind ? sat(sit * 1.3) * (1 - go) : 0) * (1 - dead);
    if (calm > 0.01) {
      const rest = couch(z, hind, hoofs, hang, r.ground, L);
      for (let q = 1; q < 5; q++) j[q] = [mix(j[q][0], rest[q][0], calm), mix(j[q][1], rest[q][1], calm)];
      if (!hind && hoofs) roll = mix(roll, -1.9, calm);
    }
    if (dead > 0.01) {
      const rest = fallen(z, hind, hang, L, near);
      for (let q = 1; q < 5; q++) j[q] = [mix(j[q][0], rest[q][0], dead), mix(j[q][1], rest[q][1], dead)];
      roll = mix(roll, hind ? -1.75 : 0.25, dead);
    }
    clothe(mesh, limb, z, hind, j, L, roll, near, n, place, near ? s.tint : dark);
  };

  leg(0);
  leg(2);
  const squirrel = kind === 'scoiattolo';
  if (r.tail) {
    const t = r.tail;
    const k = t.w / t.skin.n;
    const at = put(pelvis, ...t.at);
    const lean = -Math.atan2(pelvis[1], pelvis[0]);
    // La coda sta in un foglio suo: si scala, si aggancia e si piega in due.
    const sway = Math.sin(m.t * 2.3 + m.a.id) * 0.07 + go * 0.1 * Math.sin(TAU * p + 1);
    let a = lean + wag * (squirrel ? 1 : -1) * -1 + sway - (squirrel ? 0 : sit * 0.95);
    let b = sway * 1.6 + go * gallop * 0.2 * Math.sin(TAU * p - 0.6);
    if (squirrel) {
      // Lo scoiattolo la tiene alta da fermo e distesa in corsa.
      a = lean * 0.5 + go * 1.05 + sway + dead * 1.3;
      b = -go * 0.5 + sway * 1.4 + go * 0.3 * Math.sin(TAU * p - 0.6);
    } else a = mix(a, lean + 0.5, dead);
    const hook: Mat = [k, 0, 0, k, at[0] - t.pivot[0] * k, at[1] - t.pivot[1] * k];
    const first = mul(hook, turn(t.pivot[0], t.pivot[1], a));
    mesh.skin(t.skin, [first, mul(first, turn(t.tip[0], t.tip[1], b))], place);
  }
  mesh.skin(r.body, pose, place);
  leg(1);
  leg(3);
  if (kind === 'lepre') {
    // Testa e orecchie a parte: le orecchie raccontano tutto.
    const h = hareParts();
    const fit = mul(head, [0.92, 0, 0, 0.92, r.poll[0] - 78 * 0.92, r.poll[1] - 148 * 0.92]);
    const flat = Math.max(go * 0.95, m.act === 'gela' || m.act === 'dorme' ? 1.25 : 0, dead * 1.4, m.act === 'accoppia' ? 0.8 : 0);
    const alert = m.act === 'allerta' ? 0.12 : 0;
    const ear = (q: number, tint: RGB): void => {
      const flick = Math.pow(Math.max(0, drift(m.a.id + q * 3, m.t * 1.3)), 3) * 0.3;
      m.pose[C.wing] += (flat - m.pose[C.wing]) * 0.06;
      const e = 0.2 - alert + m.pose[C.wing] + flick + q * 0.17;
      const root0 = mul(fit, mul(shift(108 - 128 * 0.92 - q * 8, 96 - 236 * 0.92), [0.92, 0, 0, 0.92, 0, 0]));
      const a = mul(root0, turn(128, 236, e));
      mesh.skin(h.ear, [a, mul(a, turn(128, 150, go * 0.16 * Math.sin(TAU * p) + 0.05))], place, tint);
    };
    ear(1, shade(s.tint, 0.78));
    mesh.skin(h.head, [fit], place);
    ear(0, s.tint);
    lids(mesh, r, m, fit, place, dead);
    return fit;
  }
  lids(mesh, r, m, head, place, dead);
  return head;
}
const kindScrapes = (m: Moto): boolean => m.get(C.kick) > 0.02 && m.act !== 'pugni';

function lids(mesh: Mesh, r: Rig, m: Moto, head: Mat, place: Placing, dead: number): void {
  const shut = Math.max(m.pose[C.lid], dead > 0.8 ? 0.75 : 0);
  if (shut < 0.12 || !place.fine) return;
  const [x, y, e, c] = r.eye;
  const t = place.tint;
  mesh.stick(NUDI.lid, head, x, y - e * (1 - shut) * 0.9, e * 2.5, e * 2.4 * shut, 0.5, 0.5, 0, place, [c[0] * t[0], c[1] * t[1], c[2] * t[2]]);
}

// ---------------------------------------------------------------- uccelli

interface Bird {
  /** Posato: corpo, riga dei piedi, attacco del collo, testa. */
  sit: Skin;
  ground: number;
  neck: Pt;
  poll: Pt;
  /** Quanto è grande il posato rispetto al lato. */
  k?: number;
  /** Zampe: colore delle piume e del tarso, attacchi, spessore rispetto all'altezza. */
  legs?: { col: [RGB, RGB]; at: [Pt, Pt]; wide: number; walks: boolean };
  /** In volo: figura, perno, rotazione. */
  fly: Box;
  at: Pt;
  tilt?: number;
  squash?: number;
  wing: Box;
  /** Ali: quota dell'attacco, apertura e corda, battiti al secondo, ampiezza. */
  span: [number, number, number];
  rate: number;
  sweep: number;
  /** Quota di tempo in cui batte le ali: gli altri istanti plana o si lascia cadere. */
  beats: number;
  wingTint?: RGB;
  root: Pt;
}
const perched = (box: Box, neck: Pt, poll: Pt, nose: Pt, tail: Pt, cells: [number, number] = [10, 10]): Skin =>
  new Skin(box, [[neck[0], neck[1] + box.w * 0.12, ...tail], [...neck, ...poll], [...poll, ...nose]], [0, 0, box.w, box.w], cells);
let birds: Partial<Record<Beast, Bird>> | null = null;
function birdOf(kind: Beast): Bird | undefined {
  birds ??= {
    pettirosso: { sit: perched(NUDI.robin, [150, 130], [180, 96], [238, 85], [20, 196]), ground: 243, neck: [150, 130], poll: [176, 100], legs: { col: [[0.72, 0.62, 0.48], [0.43, 0.29, 0.2]], at: [[122, 190], [146, 190]], wide: 0.036, walks: false },
      fly: boxOf(N.robinFly), at: [0.5, 0.5], wing: boxOf(N.robinWing), span: [0.05, 0.85, 0.9], rate: 13, sweep: 1.05, beats: 0.78, root: [0.58, 0.06] },
    cuculo: { sit: perched(NUDI.cuckoo, [150, 120], [182, 84], [244, 82], [12, 232]), ground: 243, neck: [150, 120], poll: [180, 88], legs: { col: [[0.8, 0.8, 0.78], [0.82, 0.63, 0.23]], at: [[134, 188], [154, 188]], wide: 0.036, walks: false },
      fly: boxOf(N.cuckooFly), at: [0.5, 0.5], wing: boxOf(N.cuckooWing), span: [0.05, 0.85, 0.9], rate: 6, sweep: 0.8, beats: 0.96, root: [0.58, 0.06] },
    corvo: { sit: perched(NUDI.crow, [320, 200], [362, 154], [486, 184], [80, 350]), ground: 448, neck: [318, 205], poll: [358, 158], legs: { col: [[0.17, 0.18, 0.22], [0.13, 0.13, 0.16]], at: [[262, 322], [298, 322]], wide: 0.036, walks: true },
      fly: NUDI.crow, at: [0.5, 0.5], tilt: -0.34, squash: 0.82, wing: boxOf(B.owlWing), span: [0.05, 1, 1.05], rate: 4, sweep: 0.86, beats: 0.8, wingTint: [0.26, 0.28, 0.4], root: [0.58, 0.06] },
    cicogna: { sit: perched(NUDI.stork, [262, 200], [298, 92], [490, 128], [60, 312], [14, 14]), ground: 497, neck: [262, 208], poll: [290, 104], legs: { col: [[0.95, 0.92, 0.86], [0.78, 0.27, 0.18]], at: [[204, 296], [242, 296]], wide: 0.022, walks: true },
      fly: boxOf(B.storkFly), at: [0.5, 0.48], wing: boxOf(B.storkWing), span: [0.03, 1, 1], rate: 2.1, sweep: 0.82, beats: 0.62, root: [0.57, 0.06] },
    allocco: { sit: perched(boxOf(B.owl), [256, 214], [256, 160], [256, 60], [256, 500]), ground: 461, neck: [256, 214], poll: [256, 150],
      fly: boxOf(B.owlFly), at: [0.5, 0.45], wing: boxOf(B.owlWing), span: [0.06, 1, 1.05], rate: 3, sweep: 0.86, beats: 0.6, root: [0.59, 0.07] },
    aquila: { sit: perched(boxOf(M.eagle), [150, 100], [168, 64], [224, 70], [46, 236]), ground: 241, neck: [146, 104], poll: [166, 66], k: 0.8,
      fly: boxOf(M.eagleFly), at: [0.5, 0.5], wing: boxOf(M.eagleWing), span: [0.03, 1, 1.05], rate: 2, sweep: 0.8, beats: 0.4, root: [0.6, 0.06] },
    gruccione: { sit: perched(boxOf(M.beeEater), [140, 104], [156, 78], [222, 84], [56, 248]), ground: 205, neck: [138, 108], poll: [154, 80],
      fly: boxOf(M.beeEaterFly), at: [0.5, 0.5], wing: boxOf(M.beeEaterWing), span: [0, 0.85, 0.95], rate: 7, sweep: 0.9, beats: 0.55, root: [0.58, 0.05] },
    picchio: { sit: perched(boxOf(B.pecker), [138, 112], [144, 84], [222, 84], [104, 240]), ground: 154, neck: [134, 118], poll: [140, 92],
      fly: boxOf(B.peckerFly), at: [0.5, 0.5], wing: boxOf(B.peckerWing), span: [0, 0.8, 0.85], rate: 11, sweep: 1, beats: 0.55, root: [0.55, 0.05] },
    rondine: { sit: perched(boxOf(B.swallow), [180, 122], [208, 116], [252, 126], [14, 130]), ground: 128, neck: [180, 122], poll: [205, 118],
      fly: boxOf(B.swallow), at: [0.5, 0.5], wing: boxOf(B.swallowWing), span: [0.02, 0.8, 0.95], rate: 8, sweep: 0.9, beats: 0.56, root: [0.65, 0.06] },
    cinciallegra: { sit: perched(boxOf(S.birdBody), [172, 132], [194, 124], [248, 125], [8, 128]), ground: 200, neck: [168, 134], poll: [186, 126],
      fly: boxOf(S.birdBody), at: [0.5, 0.45], wing: boxOf(S.birdWing), span: [0, 0.88, 0.95], rate: 15, sweep: 1.05, beats: 0.62, root: [0.56, 0.07] },
  };
  return birds[kind];
}

/** Un'ala aperta: si incurva lungo l'apertura, la punta arriva in ritardo, e quella vicina scende verso chi guarda. */
export function flapWing(mesh: Mesh, box: Box, place: Placing, root: Pt, dx: number, dz: number, chord: number, span: number, phase: number, sweep: number, power: number, near: boolean, open: number, tint: RGB): void {
  const swing = Math.sin(phase);
  const lag = Math.sin(phase - 1.15);
  const a0 = 0.16 + power * sweep * swing * 0.92 + (1 - power) * 0.08;
  let a1 = power * sweep * lag * 0.85 + (1 - power) * 0.26;
  if (Math.abs(a1) < 0.02) a1 = 0.02;
  // Salendo l'ala si richiude: meno resistenza all'aria.
  const fold = power * Math.max(0, Math.cos(phase)) * 0.36 + (1 - open) * 0.7;
  const side = near ? -0.5 : 0.5;
  const f = Math.sign(place.ux) || 1;
  const face = Math.abs(place.ux);
  mesh.warp(box, 6, 7, place, (u, v, out) => {
    const up = Math.max(0, 1 - v - root[1]);
    const b = a0 + a1 * up;
    const rise = (Math.cos(a0) - Math.cos(b)) / a1;
    const away = (Math.sin(b) - Math.sin(a0)) / a1;
    const shrink = 1 - fold * 0.45;
    const x = (u - root[0]) * chord * (1 - fold * 0.25) - fold * up * up * chord * 0.42;
    out[0] = f * face * (dx + x);
    out[1] = dz + span * open * shrink * (rise + side * away);
  }, tint);
}

function bird(mesh: Mesh, b: Bird, m: Moto, s: Stage, kind: Beast): void {
  const { a, t } = m;
  const n = b.sit.n;
  const air = m.pose[C.air];
  const size = s.size;
  const tint = s.tint;
  const wt = b.wingTint ? ([b.wingTint[0] * tint[0], b.wingTint[1] * tint[1], b.wingTint[2] * tint[2]] as RGB) : tint;
  const wu: RGB = [wt[0] * 0.74, wt[1] * 0.75, wt[2] * 0.8];
  const dead = m.get(C.dead);
  if (air > 0.5) {
    const power = m.pose[C.wing];
    const phase = m.flap;
    // Il corpo sale quando le ali spingono giù.
    const bob = -Math.sin(phase + 0.5) * power * 0.045 * size;
    const climb = Math.max(-0.75, Math.min(0.55, m.climb * 0.09)) + (1 - sat((air - 0.5) * 2)) * 0.5;
    const stoop = a.state === 'scende in picchiata' && m.climb < -1 ? 1 : 0;
    const roll = Math.sin(t * 1.3 + a.id) * 0.06;
    const place: Placing = { x: s.x, y: s.y, z: s.z + bob, ux: m.yaw, uy: 1, cx: 0, gy: 0, tint, alpha: s.alpha, fine: s.fine };
    const open = 1 - 0.6 * stoop - (kind === 'cinciallegra' || kind === 'picchio' || kind === 'pettirosso' ? (1 - power) * 0.6 : 0);
    const [dz, w, h] = b.span;
    const tail = Math.sin(phase - 1.6) * power * 0.06;
    const rot = (b.tilt ?? 0) + climb * 0.7 + roll * 0.5;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    flapWing(mesh, b.wing, place, b.root, 0, dz * size, w * size * 0.92, h * size * 0.94, phase, b.sweep, power, false, open, wu);
    const height = size * (b.squash ?? 1);
    mesh.warp(b.fly, 8, 4, place, (u, v, out) => {
      const x = (u - b.at[0]) * size;
      // La coda ondeggia, la testa resta ferma sull'orizzonte.
      const behind = Math.max(0, 0.45 - u);
      const y = (1 - b.at[1] - v) * height + behind * tail * size * 2 + Math.max(0, u - 0.72) * (bob * -0.9);
      out[0] = (cs * x - sn * y) * m.yaw;
      out[1] = sn * x + cs * y;
    });
    flapWing(mesh, b.wing, place, b.root, 0, dz * size, w * size, h * size, phase, b.sweep, power, true, open, wt);
    if (m.prey) carry(mesh, m.prey, place, 0.05 * size, -0.2 * size, size / place.uy, t);
    return;
  }

  // ---- posato
  const k = (size * (b.k ?? 1)) / n;
  const place: Placing = { x: s.x, y: s.y, z: s.z, ux: k * m.yaw, uy: k, cx: n / 2, gy: b.ground, tint, alpha: s.alpha, fine: s.fine };
  const go = m.go;
  const legs = b.legs;
  const p = m.phase;
  let lift = 0;
  let pitch = kind === 'cinciallegra' ? 0.3 : 0;
  let neck = glance(a.id, t * 1.1) * 0.13 * (1 - go);
  let head = glance(a.id + 3, t * 1.4) * 0.14 * (1 - go);
  let reach = 1;
  let flutter = Math.max(0, air * 2);
  let one = 0;
  const hopping = go > 0.05 && !legs?.walks;
  if (hopping) {
    const q = frac(p * 2);
    lift = go * Math.sin(Math.PI * Math.min(1, q * 1.5)) * 0.13 * n;
    pitch += go * (q < 0.66 ? Math.cos(q * 1.5 * Math.PI) * 0.18 : 0);
  } else if (go > 0.05) {
    // La testa scatta avanti a ogni passo e poi aspetta il corpo.
    const q = frac(p * 2);
    neck += go * (q < 0.35 ? mix(0.1, -0.12, q / 0.35) : mix(-0.12, 0.1, (q - 0.35) / 0.65));
    lift = go * Math.cos(TAU * 2 * p) * 0.008 * n;
    pitch += go * Math.sin(TAU * p) * 0.03;
  }
  switch (m.act) {
    case 'canta': {
      const c = frac(t * 0.31 + a.id * 0.2) < 0.72 ? 1 : 0;
      const trill = Math.sin(t * (kind === 'corvo' ? 11 : kind === 'cuculo' ? 6 : 26));
      if (kind === 'corvo') {
        // Il corvo si sporge in avanti e gonfia il collo a ogni «cra».
        const caw = Math.pow(Math.max(0, Math.sin(t * 4.2 + a.id)), 2) * c;
        pitch -= caw * 0.24;
        neck -= caw * 0.16;
        head += caw * 0.34;
        flutter = Math.max(flutter, caw * 0.12);
      } else {
        neck += c * (0.26 + trill * 0.03);
        head += c * (0.24 + trill * 0.09);
        pitch += c * 0.07;
      }
      break;
    }
    case 'strappa':
    case 'sgranocchia':
    case 'bruca':
    case 'fiuta':
    case 'toglie':
    case 'attende': {
      const c = frac(t * (kind === 'corvo' ? 0.62 : 0.9) + a.id * 0.3);
      const peck = m.act === 'attende' ? 0 : Math.pow(Math.max(0, Math.sin(c * TAU)), 1.5);
      pitch -= peck * 0.62;
      neck -= peck * 0.6;
      reach = 1 + peck * 0.25;
      head += peck * (0.1 + Math.sin(t * 24) * 0.06);
      break;
    }
    case 'tambura': {
      const drums = /^tambura/.test(a.state);
      const on = frac(t * (drums ? 0.42 : 0.3) + a.id * 0.17) < (drums ? 0.4 : 0.28);
      const hit = on ? Math.abs(Math.sin(t * (drums ? 46 : 15))) : 0;
      // Prende la rincorsa col collo e colpisce col becco.
      neck += on ? 0.32 - hit * 0.42 : glance(a.id, t) * 0.3;
      head -= hit * 0.1;
      pitch += on ? 0.05 : 0;
      break;
    }
    case 'affonda': {
      const q = frac(t * 0.9);
      const stab = q < 0.16 ? q / 0.16 : Math.max(0, 1 - (q - 0.16) / 0.5);
      pitch -= 0.34 + stab * 0.2;
      neck -= 0.5 + stab * 1.05;
      head -= 0.2 + stab * 0.2;
      reach = 1 + stab * 0.4;
      break;
    }
    case 'batte':
    case 'corteggia': {
      if (kind === 'cicogna') {
        // Testa rovesciata sul dorso, poi giù, battendo il becco.
        const c = 0.5 + 0.5 * Math.sin(t * 1.5 + a.id);
        neck += mix(-0.2, 0.9, c);
        head += mix(-0.3, 1.5, c) + Math.sin(t * 40) * 0.05;
      } else {
        neck += Math.sin(t * 5) * 0.2 - 0.1;
        pitch += Math.sin(t * 5 + 1) * 0.12;
        flutter = Math.max(flutter, 0.22 + 0.16 * Math.sin(t * 19));
      }
      break;
    }
    case 'accoppia':
      if (a.female) {
        pitch -= 0.2;
        neck += 0.12;
        flutter = Math.max(flutter, 0.1);
      } else {
        flutter = 0.62;
        pitch += 0.12 + Math.sin(t * 11) * 0.05;
        neck -= 0.32;
      }
      break;
    case 'zampa':
      one = 1;
      neck -= 0.18;
      head -= 0.3;
      reach = 0.86;
      break;
    case 'dorme':
      neck -= 0.12;
      head -= 0.16;
      reach = 0.9;
      lift -= 0.03 * n + Math.sin(t * 1.5 + a.id) * 0.004 * n;
      break;
    default:
      if (kind === 'cicogna' && go > 0.2) neck -= 0.28;
  }
  if (m.shot === 'morso') {
    const q = m.blow('morso');
    pitch -= 0.3 * q;
    neck += (-0.4 + Math.sin(t * 19) * 0.2) * q;
  }
  // L'allocco è disegnato di fronte: per giacere deve coricarsi tutto.
  pitch = mix(pitch, kind === 'allocco' ? -1.4 : -0.12, dead);
  // Da morto il collo si stende a terra davanti al corpo, col becco in linea.
  const limp = -Math.min(1.3, Math.atan2(b.neck[1] - b.poll[1], b.poll[0] - b.neck[0]) + 0.1) * (kind === 'allocco' ? 0.12 : 1);
  neck = mix(neck, limp, dead);
  head = mix(head, -limp - 0.06, dead);
  const puff = Math.sin(t * 2.6 + a.id) * 0.006 + (m.act === 'dorme' ? 0.03 : 0);
  const drop = dead * (b.ground - n * 0.86 + n * 0.2);
  const pivot: Pt = [n * 0.52, b.ground - n * 0.22];
  let root = mul(shift(0, -lift + drop), turn(pivot[0], pivot[1], pitch));
  root = mul(root, [1 + puff, 0, 0, 1 + puff - dead * 0.28, -puff * pivot[0], -(puff - dead * 0.28) * pivot[1]]);
  const flick = Math.pow(Math.max(0, Math.sin(t * 1.7 + a.id * 2)), 12) * 0.22;
  const body = mul(root, turn(b.neck[0], b.neck[1], -flick * 0.4));
  const nk = mul(mul(root, turn(b.neck[0], b.neck[1], neck - pitch * 0.55)), stretch(b.neck[0], b.neck[1], b.poll[0], b.poll[1], reach));
  const tip = put(nk, ...b.poll);
  const hd = mul(shift(tip[0] - b.poll[0], tip[1] - b.poll[1]), turn(b.poll[0], b.poll[1], pitch * 0.45 + neck + head));
  const walk = (i: 0 | 1): void => {
    if (!legs) return;
    const near = i === 1;
    const at = legs.at[i];
    const L = b.ground - at[1];
    const hang = put(root, ...at);
    let x = at[0] + n * 0.012;
    let y = b.ground;
    // Quanto le dita penzolano.
    let droop = 0;
    if (legs.walks && go > 0.02) {
      const f = frac(p + (near ? 0.5 : 0));
      const amp = go * L * 0.34;
      if (f < 0.6) {
        x += amp * (1 - (2 * f) / 0.6);
        droop = go * 0.5 * smooth(0.45, 0.6, f);
      } else {
        const q = (f - 0.6) / 0.4;
        const e = q * q * (3 - 2 * q);
        x += amp * (2 * e - 1);
        y -= go * L * 0.36 * Math.sin(Math.PI * q);
        droop = go * (0.5 * (1 - q) + Math.sin(Math.PI * q) * 0.6);
      }
    } else if (lift > 0) {
      y -= lift;
      droop = Math.min(0.7, lift / (n * 0.1));
    }
    if (one && near) {
      y -= L * 0.55;
      x += L * 0.08;
      droop = 1.1;
    }
    x += dead * L * 0.5;
    y -= dead * L * 0.2;
    // Negli uccelli quello che pare un ginocchio è la caviglia: piega all'indietro.
    const la = L * 0.5;
    const lb = L * 0.54;
    let dx = x - hang[0];
    let dy = y - hang[1];
    let d = Math.hypot(dx, dy) || 1;
    if (d > (la + lb) * 0.998) {
      const k = ((la + lb) * 0.998) / d;
      dx *= k;
      dy *= k;
      d *= k;
    }
    const along = (la * la - lb * lb + d * d) / (2 * d);
    const out = Math.sqrt(Math.max(0, la * la - along * along));
    const ankle: Pt = [hang[0] + (dx * along - dy * out) / d, hang[1] + (dy * along + dx * out) / d];
    const foot: Pt = [hang[0] + dx, hang[1] + dy];
    const w = legs.wide * L;
    const tone = near ? tint : shade(tint, 0.7);
    const [plume, shin] = legs.col.map((c) => shadeAll(c, tone));
    const ink = shadeAll(INKED, tone);
    for (const g of place.fine ? [n * 0.006, 0] : [0]) {
      const box = STRISCE.liscio;
      mesh.bone(box, ankle, [foot[0], foot[1] - w], w * 1.15 + g, w * 0.9 + g, 0, 0, place, g ? ink : shin, g ? ink : shin);
      mesh.bone(box, hang, [mix(hang[0], ankle[0], 0.5), mix(hang[1], ankle[1], 0.5)], w * 3.4 + g, w * 1.3 + g, 0, 0, place, g ? ink : plume, g ? ink : plume);
      mesh.bone(box, [mix(hang[0], ankle[0], 0.5), mix(hang[1], ankle[1], 0.5)], ankle, w * 1.1 + g, w * 1.15 + g, 0, 0, place, g ? ink : shin, g ? ink : shin);
    }
    const toes = Math.max(L * 0.34, w * 7);
    mesh.stick(PIEDI.dita, IDENT, foot[0], foot[1], toes, toes * 0.8, 0.36, 0.86, -droop, place, shin);
  };
  const spread = Math.min(1, flutter);
  const beat = t * b.rate * (m.act === 'accoppia' ? 5 : TAU * 0.6);
  const open: Placing = { ...place, ux: m.yaw, uy: 1, cx: 0, gy: 0 };
  const shoulder = put(root, b.neck[0] - n * 0.06, b.neck[1] + n * 0.02);
  const sx = (shoulder[0] - n / 2) * k;
  const sz = (b.ground - shoulder[1]) * k;
  if (spread > 0.08) flapWing(mesh, b.wing, open, b.root, sx, sz, b.span[1] * size * 0.8, b.span[2] * size * 0.8, beat, 0.8, 0.8, false, spread, wu);
  walk(0);
  walk(1);
  mesh.skin(b.sit, [body, nk, hd], place);
  if (kind === 'allocco') {
    // Di giorno sonnecchia: le palpebre calano, ogni tanto una si socchiude.
    const blink = frac(t * 0.21 + a.id * 0.37) < 0.04 ? 1 : 0;
    for (const q of [-1, 1]) {
      const peep = m.act === 'dorme' ? 1 - 0.6 * smooth(0.8, 1, drift(a.id + q, t * 0.4)) : blink;
      const shut = Math.max(peep, dead);
      if (shut > 0.1) mesh.stick(NUDI.lid, hd, 256 + q * 43, 148 - 21 * (1 - shut), 54, 52 * shut, 0.5, 0.5, 0, place, [0.72 * tint[0], 0.6 * tint[1], 0.45 * tint[2]]);
    }
  }
  if (spread > 0.08) flapWing(mesh, b.wing, open, b.root, sx, sz, b.span[1] * size * 0.8, b.span[2] * size * 0.8, beat, 0.8, 0.8, true, spread, wt);
  else if (kind === 'cinciallegra') {
    // L'ala chiusa sul fianco.
    mesh.stick(b.wing, body, 122, 134, 128, 84, 0.6, 0.5, -1.45, place);
  }
  if (m.prey) {
    const q = put(hd, b.poll[0] + n * 0.2, b.poll[1] + n * 0.02);
    carry(mesh, m.prey, open, (q[0] - n / 2) * k, (b.ground - q[1]) * k, size, t);
  }
}

// ------------------------------------------------------------ prede in bocca

/** Una preda inerte che pende: si riconosce chi era. */
function carry(mesh: Mesh, prey: Animal, place: Placing, dx: number, dz: number, room: number, t: number): void {
  const look = CARRIED[prey.kind];
  if (!look) return;
  const [box, scale] = look;
  const size = Math.min(scale * prey.genes.size, room * 0.8);
  const f = Math.sign(place.ux) || 1;
  const hang = -1.25 + Math.sin(t * 6) * 0.12;
  const cs = Math.cos(hang);
  const sn = Math.sin(hang);
  mesh.warp(box(), 5, 5, { ...place, uy: 1 }, (u, v, out) => {
    const x = (u - 0.3) * size;
    // Il peso lo incurva.
    const y = (0.66 - v) * size - (u - 0.3) ** 2 * size * 0.5;
    out[0] = dx * (Math.abs(place.ux) > 0.99 ? f : place.ux) + (cs * x - sn * y) * f * 0.9;
    out[1] = dz + sn * x + cs * y;
  });
}
const CARRIED: Partial<Record<Animal['kind'], [() => Box, number]>> = {
  topo: [() => boxOf(B.mouse), 5.2], lepre: [() => boxOf(B.hareRun), 10.5], marmotta: [() => boxOf(M.marmot), 6.8], scoiattolo: [() => boxOf(M.squirrel), 7],
  lucertola: [() => boxOf(B.lizard), 3.4], rana: [() => boxOf(S.frogLeap), 3.6], trota: [() => boxOf(S.trout), 4.2], scardola: [() => boxOf(S.rudd), 3.4], luccio: [() => boxOf(S.pike), 6],
  ape: [() => boxOf(S.bee), 1.6], vespa: [() => boxOf(S.hornet), 1.9], bruco: [() => boxOf(S.grub), 1.6], farfalla: [() => boxOf(S.wing), 1.9], larva: [() => boxOf(S.grub), 1.5],
  cavalletta: [() => boxOf(M.hopper), 1.9], libellula: [() => boxOf(S.dragonBody), 2.6], effimera: [() => boxOf(S.mayfly), 1.7], pettirosso: [() => boxOf(N.robinFly), 4.6], cinciallegra: [() => boxOf(S.birdBody), 5],
};

// ---------------------------------------------------------------- pipistrello

function bat(mesh: Mesh, m: Moto, s: Stage): void {
  const size = s.size;
  const place: Placing = { x: s.x, y: s.y, z: s.z, ux: m.yaw, uy: 1, cx: 0, gy: 0, tint: s.tint, alpha: s.alpha, fine: s.fine };
  if (m.pose[C.air] < 0.5) {
    // Appeso a testa in giù, avvolto nelle ali; ogni tanto si scuote.
    const swing = Math.sin(m.t * 1.1 + m.a.id) * 0.05 + Math.pow(Math.max(0, drift(m.a.id, m.t * 0.7)), 6) * Math.sin(m.t * 30) * 0.2;
    const limp = m.get(C.dead);
    const a = mix(-Math.PI / 2 + swing, 0.1, limp);
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const breath = 1 + Math.sin(m.t * 2 + m.a.id) * 0.015;
    mesh.warp(boxOf(M.bat), 4, 4, place, (u, v, out) => {
      const x = (u - 0.5) * size * 0.9;
      const y = (0.5 - v) * size * 0.9 * breath;
      out[0] = (cs * x - sn * y) * m.yaw;
      out[1] = (sn * x + cs * y) * (1 - 0.3 * limp) + limp * size * 0.12;
    });
    mesh.warp(boxOf(M.batWing), 3, 4, place, (u, v, out) => {
      out[0] = (0.05 * size - (u - 0.5) * size * 0.55 * breath) * m.yaw + swing * size * (v - 0.9) * 0.6;
      out[1] = mix(0.32 * size - (0.94 - v) * size * 0.8, (0.94 - v) * size * 0.3, limp);
    });
    return;
  }
  const bob = -Math.sin(m.flap + 0.4) * 0.07 * size;
  place.z += bob;
  const tint: RGB = [s.tint[0] * 1.1, s.tint[1] * 1.05, s.tint[2] * 1.05];
  const roll = Math.sin(m.t * 3 + m.a.id) * 0.2;
  flapWing(mesh, boxOf(M.batWing), place, [0.58, 0.06], 0, 0.02 * size, size * 0.92, size * 0.98, m.flap, 1.15, 1, false, 1, shade(tint, 0.76));
  mesh.warp(boxOf(M.bat), 4, 4, place, (u, v, out) => {
    const x = (u - 0.5) * size * 0.8;
    const y = (0.5 - v) * size * 0.8;
    out[0] = (x * Math.cos(roll) - y * Math.sin(roll)) * m.yaw;
    out[1] = x * Math.sin(roll) + y * Math.cos(roll);
  });
  flapWing(mesh, boxOf(M.batWing), place, [0.58, 0.06], 0, 0.02 * size, size, size * 1.05, m.flap, 1.15, 1, true, 1, tint);
}

// ----------------------------------------------------------------- rettili

function lizard(mesh: Mesh, m: Moto, s: Stage): void {
  const a = m.a;
  const size = s.size;
  const go = m.go;
  const w = TAU * m.run * 0.34;
  const dead = m.get(C.dead);
  const c = Math.cos(a.dir);
  const sn = Math.sin(a.dir);
  const place: Placing = { x: s.x, y: s.y, z: s.z + 0.35, ux: 1, uy: 1, cx: 0, gy: 0, tint: s.tint, alpha: s.alpha, fine: s.fine };
  // Il corpo serpeggia: un'onda che va dalla testa alla coda; le zampe si alternano in diagonale.
  const wave = (d: number): number => Math.sin(w - d * 2.7) * (0.05 + 0.055 * Math.max(0, d)) * size * go + drift(a.id, m.t * 0.5 - d * 0.3) * 0.03 * size * Math.max(0, d) * (1 - go);
  const lay = (along: number, side: number, out: Pt): void => {
    out[0] = c * along - sn * side;
    out[1] = -(sn * along + c * side) * PERSP;
  };
  // Da ferma alza la testa a scatti e fa le flessioni al sole.
  const press = go < 0.2 && m.act === 'sole' ? Math.pow(Math.max(0, Math.sin(m.t * 5)), 2) * (frac(m.t * 0.11 + a.id * 0.3) > 0.75 ? 0.12 : 0) : 0;
  place.z += press * size;
  const tail = 0.15 + 0.85 * a.tail;
  mesh.warp(boxOf(B.lizardTail), 2, 9, place, (u, v, out) => {
    const d = 0.24 + v * tail;
    lay(-d * size, (u - 0.5) * size * 0.8 + wave(d * 1.6) * 1.5, out);
    out[1] -= press * size * v;
  });
  mesh.warp(boxOf(B.lizard), 10, 10, place, (u, v, out) => {
    const d = v - 0.3;
    const off = u - 0.5;
    const limb = smooth(0.08, 0.2, Math.abs(off)) * (1 - dead);
    const pair = Math.sign(off) * (v < 0.53 ? 1 : -1);
    const stride = limb * pair * Math.sin(w * 1) * 0.13 * go;
    const lift = limb * Math.max(0, pair * Math.cos(w)) * 0.05 * go;
    lay((0.5 - v + stride) * size, off * size * (1 - 0.12 * limb * go) + wave(d) - glance(a.id, m.t * 0.6) * (1 - go) * Math.max(0, 0.3 - v) * 0.4 * size, out);
    out[1] += lift * size;
    if (dead) out[1] = mix(out[1], out[1] * 0.8, dead);
  });
}

function snake(mesh: Mesh, m: Moto, s: Stage, viper: boolean, unit: number): void {
  const a = m.a;
  const { t } = m;
  const len = (viper ? 7.6 : 9.8) * unit;
  const n = s.fine ? 34 : 16;
  const step = len / n;
  const sham = m.act === 'morta';
  const dead = m.get(C.dead);
  // La scia: il corpo passa esattamente dove è passata la testa.
  const trail = m.trail;
  if (!trail.length || Math.hypot(trail[0][0] - s.x, trail[0][1] - s.y) > 12) {
    trail.length = 0;
    for (let i = 0; i <= 24; i++) trail.push([s.x - Math.cos(a.dir) * i * (len / 20), s.y - Math.sin(a.dir) * i * (len / 20)]);
  }
  if (Math.hypot(trail[0][0] - s.x, trail[0][1] - s.y) > 0.25) trail.unshift([s.x, s.y]);
  const path: Pt[] = [];
  let j = 0;
  let from: Pt = [s.x, s.y];
  let left = 0;
  for (let i = 0; i <= n && j <= trail.length; i++) {
    let need = i ? step : 0;
    while (j < trail.length) {
      const to = trail[j];
      const d = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (d >= need) {
        if (d > 0) from = [from[0] + ((to[0] - from[0]) * need) / d, from[1] + ((to[1] - from[1]) * need) / d];
        need = 0;
        break;
      }
      need -= d;
      from = [to[0], to[1]];
      j++;
    }
    left = need;
    path.push([from[0], from[1]]);
    if (left > 0) break;
  }
  while (path.length <= n) {
    const q = path[path.length - 1];
    path.push([q[0] - Math.cos(a.dir) * step, q[1] - Math.sin(a.dir) * step]);
  }
  if (trail.length > 90) trail.length = 90;

  const coil = Math.max(0, m.pose[C.coil]) * (1 - dead);
  const strike = m.shot === 'morso' ? Math.sin(m.part('morso') * Math.PI) : 0;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const q = Math.min(n, i + 1);
    const b = Math.max(0, i - 1);
    const dx = path[b][0] - path[q][0];
    const dy = path[b][1] - path[q][1];
    const l = Math.hypot(dx, dy) || 1;
    const u = i / n;
    // L'onda è ferma rispetto al terreno: il serpente vi scorre dentro, come su un binario.
    const amp = (viper ? 0.62 : 0.72) * unit * (0.25 + 0.75 * sat(u * 5)) * (1 - 0.35 * u);
    const lat = Math.sin(((m.run - i * step) * TAU) / (3.6 * unit)) * amp + dead * Math.sin(i * 0.5) * 0.3 * unit;
    const x = path[i][0] - s.x + (-dy / l) * lat;
    const y = path[i][1] - s.y + (dx / l) * lat;
    // Arrotolato, con la testa appoggiata sulle spire.
    const turnA = u * 13.5 + a.id;
    const rad = (0.35 + u * 1.75) * unit * (1 + 0.012 * Math.sin(t * 1.6));
    const cx = Math.cos(turnA) * rad;
    const cy = Math.sin(turnA) * rad;
    const h = coil * (1 - u) * 0.55 * unit;
    pts.push([mix(x, cx, coil), -mix(y, cy, coil) * PERSP + h]);
  }
  // Pronta a colpire: la testa si alza e ondeggia.
  const raise = Math.max(m.act === 'insegue' || m.act === 'striscia' || m.act === 'allerta' ? 0.7 : 0, strike);
  for (let i = 0; i < 5; i++) pts[i][1] += (1 - i / 5) ** 2 * raise * unit * 1.1;
  if (strike) for (let i = 0; i < 6; i++) pts[i][0] += Math.sign(m.yaw) * strike * (1 - i / 6) * 1.2 * unit;
  const pale = sham || dead > 0.4;
  const tint: RGB = pale ? [s.tint[0] * 1.6, s.tint[1] * 1.6, s.tint[2] * 1.5] : s.tint;
  const place: Placing = { x: s.x, y: s.y, z: s.z + 0.3, ux: 1, uy: 1, cx: 0, gy: 0, tint, alpha: s.alpha, fine: s.fine };
  mesh.ribbon(viper ? STRISCE.vipera : STRISCE.biscia, pts, (viper ? 0.62 : 0.5) * unit, place, PERSP);
  // La testa, e la lingua che assaggia l'aria.
  const h = Math.atan2(pts[2][0] - pts[0][0], pts[0][1] - pts[2][1]);
  const cs = Math.cos(h);
  const sn = Math.sin(h);
  const flick = frac(t * 0.55 + a.id * 0.4) < 0.2 || sham;
  const at = (x: number, y: number): Pt => [pts[0][0] + cs * x - sn * y, pts[0][1] + sn * x + cs * y];
  if (flick) {
    const l = (0.75 + 0.3 * Math.sin(t * 34)) * unit;
    mesh.warp(boxOf(S.tongue), 1, 1, place, (u, v, out) => {
      const q = at((u - 0.5) * 0.24 * unit, 0.45 * unit + (1 - v) * l);
      out[0] = q[0];
      out[1] = q[1];
    }, [0.6, 0.12, 0.14]);
  }
  mesh.warp(boxOf(viper ? M.viperHead : B.snakeHead), 2, 2, place, (u, v, out) => {
    const q = at((u - 0.5) * 1.2 * unit, (0.62 - v) * 1.45 * unit);
    out[0] = q[0];
    out[1] = q[1];
  });
}

// ------------------------------------------------------------------ ingresso

/** Disegna un vertebrato qualunque nella sua posa di adesso. */
export function drawFigure(mesh: Mesh, m: Moto, s: Stage, unit: number, marmotUp: boolean): void {
  const kind = m.a.kind as Beast;
  if (kind === 'lucertola') return lizard(mesh, m, s);
  if (kind === 'biscia' || kind === 'vipera') return snake(mesh, m, s, kind === 'vipera', unit);
  if (kind === 'pipistrello') return bat(mesh, m, s);
  const b = birdOf(kind);
  if (b) return bird(mesh, b, m, s, kind);
  if (kind === 'marmotta' && marmotUp) {
    // Ritta di sentinella: gira la testa e, quando fischia, si scuote tutta.
    const skin = (upright ??= new Skin(boxOf(M.marmotUp), [[130, 240, 140, 120], [146, 96, 160, 40]], [0, 0, 256, 256], [8, 10]));
    const k = s.size / 256;
    const place: Placing = { x: s.x, y: s.y, z: s.z, ux: k * m.yaw, uy: k, cx: 128, gy: 243, tint: s.tint, alpha: s.alpha, fine: s.fine };
    const breath = Math.sin(m.t * 2.4) * 0.008;
    const body = mul(turn(130, 240, glance(m.a.id, m.t * 0.35) * 0.05), [1 + breath, 0, 0, 1, -breath * 130, 0]);
    mesh.skin(skin, [body, mul(body, turn(146, 96, glance(m.a.id + 2, m.t * 0.7) * 0.2))], place);
    return;
  }
  const pig = kind === 'cinghiale' && m.a.age < VERT.cinghiale.adult * 0.5;
  const r = rigOf(pig ? 'cinghialetto' : kind === 'scoiattolo' && (m.go > 0.35 || m.pose[C.dead] > 0.3) ? 'scoiattoloCorre' : kind);
  const of = pig ? 'cinghialetto' : LIMB_OF[kind];
  if (!r || !of) return;
  const head = quadruped(mesh, r, m, s, kind, ZAMPE[of]);
  const place: Placing = { x: s.x, y: s.y, z: s.z, ux: (s.size / r.n) * m.yaw, uy: s.size / r.n, cx: r.n / 2, gy: r.ground, tint: s.tint, alpha: s.alpha, fine: s.fine };
  if (kind === 'capriolo' && s.antlers) mesh.stick(boxOf(B.antler), head, 394, 64, 102, 122, 0.55, 0.95, 0, place);
  if (m.prey) {
    const q = kind === 'lepre' ? put(head, 186, 140) : put(head, r.nose[0] - r.n * 0.03, r.nose[1] + r.n * 0.02);
    carry(mesh, m.prey, { ...place, ux: m.yaw }, (q[0] - r.n / 2) * place.uy, (r.ground - q[1]) * place.uy, s.size * 0.75, m.t);
  }
}
let upright: Skin | null = null;

/** Aggiorna passo e posa prima di disegnare. `moved` è la strada fatta in questo fotogramma. */
export function think(m: Moto, kind: Beast, size: number, moved: number, dt: number, sleeping: boolean): void {
  const pig = kind === 'cinghiale' && m.a.age < VERT.cinghiale.adult * 0.5;
  const r = rigOf(pig ? 'cinghialetto' : kind);
  if (r) {
    if (sleeping) m.act = 'dorme';
    posture(m, r.habit, kind);
    newborn(m);
    m.step(kind, size, moved, dt, r.hops === 'sempre' || (r.hops === 'fuga' && m.speed > VERT[kind].walk * 1.5));
    return;
  }
  m.want.fill(0);
  m.quick.fill(0);
  if (sleeping) m.act = 'dorme';
  const b = birdOf(kind);
  const flying = !sleeping && m.a.moving && (m.a.z > 0.4 || Math.abs(m.climb) > 0.6) && ANIMALS[kind].flies;
  m.want[C.air] = flying || (kind === 'rondine' && !sleeping) ? 1 : 0;
  if (kind === 'biscia' || kind === 'vipera') m.want[C.coil] = !m.a.moving && (m.act === 'sole' || m.act === 'dorme' || m.act === 'gela') ? 1 : 0;
  if (kind === 'pipistrello') {
    m.flap += dt * TAU * (2.6 + drift(m.a.id, m.t) * 0.6);
    return;
  }
  if (!b) return;
  m.phase += Math.min(moved / (size * 0.34), 2.6 * dt);
  // Batte quando sale, plana quando scende; i piccoli alternano raffiche e tuffi.
  const soars = m.a.state === 'volteggia sopra le cime' || m.a.state === 'parte verso sud';
  const wave = frac(m.t * (size > 9 ? 0.16 : 0.62) + m.a.id * 0.37);
  let power = wave < b.beats ? 1 : 0;
  if (m.climb > 0.8) power = 1;
  else if (soars) power = wave < 0.06 ? 0.7 : 0;
  else if (m.climb < -3 && size > 7) power = 0.15;
  m.want[C.wing] = power;
  m.flap += dt * TAU * b.rate * 0.62 * (0.35 + 0.65 * Math.max(m.pose[C.wing], power)) * (1 + Math.max(0, Math.min(0.5, m.climb * 0.08)));
}

// ----------------------------------------------------------- piccoli animali

/** Come si muovono le zampe di chi si vede dall'alto. */
const CRAWL: Partial<Record<Animal['kind'], { body: number; first: number; gap: number; reach: number; row?: boolean }>> = {
  formica: { body: 0.1, first: 0.36, gap: 0.12, reach: 0.12 },
  ragno: { body: 0.14, first: 0.28, gap: 0.12, reach: 0.12 },
  coccinella: { body: 0.36, first: 0.3, gap: 0.2, reach: 0.07 },
  larva: { body: 0.16, first: 0.3, gap: 0.14, reach: 0.08 },
  ninfa: { body: 0.12, first: 0.3, gap: 0.14, reach: 0.09 },
  cavalletta: { body: 0.1, first: 0.3, gap: 0.18, reach: 0.08 },
  gerride: { body: 0.06, first: 0.3, gap: 0.2, reach: 0.16, row: true },
  larvetta: { body: 0.1, first: 0.3, gap: 0.14, reach: 0.06 },
};

/** Un insetto dall'alto con le zampe che lavorano davvero, a tripodi alterni. */
export function crawl(mesh: Mesh, kind: Animal['kind'], cell: number, place: Placing, size: number, rot: number, phase: number, go: number, curl: number): void {
  const k = CRAWL[kind]!;
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  const sway = Math.sin(phase) * 0.05 * go;
  mesh.warp(boxOf(cell), 10, 10, place, (u, v, out) => {
    const off = u - 0.5;
    const side = Math.sign(off);
    const limb = smooth(k.body, k.body + 0.12, Math.abs(off));
    const row = Math.cos((Math.PI * (v - k.first)) / k.gap);
    const beat = k.row ? 1 : side * row;
    const swing = limb * beat * Math.sin(phase) * k.reach * go;
    // Chi è in avanti stende la zampa, chi spinge la raccoglie.
    const tuck = limb * beat * Math.cos(phase) * 0.12 * go;
    let x = off * (1 - tuck) + sway * (v - 0.4);
    let y = 0.5 - v + swing;
    if (curl > 0) {
      // Morto: le zampe si chiudono sul ventre.
      x *= 1 - limb * curl * 0.5;
      y *= 1 - limb * curl * 0.35;
    }
    x *= size;
    y *= size;
    out[0] = cs * x - sn * y;
    out[1] = sn * x + cs * y;
  });
}
export const crawls = (kind: Animal['kind']): boolean => kind in CRAWL;

/** Un pesce: il corpo è un'onda sola che cresce verso la coda. */
export function swim(mesh: Mesh, body: number, tail: number, fin: RGB, place: Placing, size: number, rot: number, phase: number, strength: number): void {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  const wave = (d: number): number => Math.sin(phase - d * 3.4) * strength * (0.012 + 0.1 * d * d);
  const slope = (d: number): number => (wave(d + 0.02) - wave(d - 0.02)) / 0.04;
  const lay = (d: number, off: number, out: Pt): void => {
    // `d` è la distanza dal muso, in lunghezze di corpo.
    const s = slope(d);
    const l = Math.hypot(1, s);
    const x = (wave(d) + off / l) * size;
    const y = (0.5 - d + (off * s) / l) * size;
    out[0] = cs * x - sn * y;
    out[1] = sn * x + cs * y;
  };
  mesh.warp(boxOf(tail), 2, 5, place, (u, v, out) => lay(0.925 + v * 0.36, (u - 0.5) * 0.42, out), fin);
  mesh.warp(boxOf(body), 4, 10, place, (u, v, out) => lay(v, u - 0.5, out));
}
