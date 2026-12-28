import { isBeast } from './fauna.ts';
import { girth as cresce, isFish } from './pesci.ts';
import { ANIMALS, VERT, type Beast, type Kind } from './species.ts';
import { H, W, type Animal, type Tree, type World } from './world.ts';

/**
 * Corpi che occupano spazio: chi cammina gira attorno ai tronchi e non sale addosso agli altri.
 * Vale anche per chi disegna, che con queste misure tiene separate le sagome intere.
 */

/** Mezza larghezza del corpo di un adulto, in unità di mondo. */
export const GIRTH: Partial<Record<Beast, number>> = {
  topo: 0.3, scoiattolo: 0.38, riccio: 0.65, marmotta: 0.65, lepre: 0.5, volpe: 0.75, capriolo: 1.18, camoscio: 1.25, lupo: 1.19, cinghiale: 1.7, orso: 2.23,
};
/** Raggio del tronco a terra, per un albero adulto: quercia, betulla, abete, ginepro. */
const TRUNK = [2.8, 1.7, 2, 1.2];
export const trunk = (t: Tree): number => (t.state === 'tronco' ? 0 : TRUNK[t.sp] * t.s);
/** Il tronco più grosso che si possa incontrare. */
export const WIDEST = 3.2;

export function girth(a: Animal): number {
  const g = GIRTH[a.kind as Beast];
  if (!g) return 0;
  const v = VERT[a.kind as Beast];
  return g * a.genes.size * (a.age < v.adult ? 0.4 + (0.6 * a.age) / v.adult : 1);
}
/** Chi sta a terra e ha un corpo: non chi vola, nuota, striscia o si arrampica. */
export const solid = (a: Animal): boolean => a.z < 1.2 && GIRTH[a.kind as Beast] !== undefined && !ANIMALS[a.kind].flies;

const near: [number, number, number][] = [];
const arcs: [number, number][] = [];
/** I tronchi intorno, con lo spazio che `a` deve lasciare. Se la meta è a ridosso di uno, lì ci si può accostare. */
function trunks(w: World, a: Animal, reach: number, gx: number, gy: number): typeof near {
  near.length = 0;
  const g = girth(a);
  w.treesNear(a.x, a.y, reach + g + WIDEST, (t) => {
    const r = Math.min(trunk(t) + g, Math.hypot(gx - t.x, gy - t.y) - 0.3);
    if (r > 0.1) near.push([t.x, t.y, r]);
  });
  return near;
}

/** Il prossimo passo di chi cammina verso (gx, gy): piega in anticipo e, se tocca un tronco, gli scivola attorno. */
export function around(w: World, a: Animal, heading: number, step: number, gx: number, gy: number): [number, number, number] {
  const look = 5 + 2.2 * girth(a);
  const list = trunks(w, a, look, gx, gy);
  const goal = Math.hypot(gx - a.x, gy - a.y);
  // Ogni tronco nasconde un arco di direzioni; quelli troppo vicini per passarci in mezzo ne fanno uno solo.
  arcs.length = 0;
  let clear = true;
  for (const [tx, ty, r] of list) {
    const dx = tx - a.x;
    const dy = ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d - r > Math.min(look, goal)) continue;
    let mid = Math.atan2(dy, dx) - heading;
    mid -= 2 * Math.PI * Math.round(mid / (2 * Math.PI));
    const wide = d <= r * 1.06 ? 1.5 : Math.asin((r * 1.06) / d);
    arcs.push([mid - wide, mid + wide]);
    if (Math.abs(mid) < wide) clear = false;
  }
  if (!clear) {
    // La direzione libera più vicina a quella voluta; a parità, ognuno ha il suo lato.
    let left = 0;
    let right = 0;
    for (let turn = 0; turn < arcs.length; turn++) for (const [lo, hi] of arcs) {
      if (left > lo && left <= hi) left = lo;
      if (right >= lo && right < hi) right = hi;
    }
    const side = Math.abs(right + left) < 0.05 ? (a.id % 2 ? 1 : -1) : right < -left ? 1 : -1;
    const push = side > 0 ? right : left;
    if (Math.abs(push) < 2.8) heading += push;
  }
  let x = a.x + Math.cos(heading) * step;
  let y = a.y + Math.sin(heading) * step;
  for (const [tx, ty, r] of list) {
    const dx = x - tx;
    const dy = y - ty;
    const d = Math.hypot(dx, dy);
    if (d >= r) continue;
    // Rimasto dentro (l'albero è cresciuto lì): ne esce piano, non di scatto.
    const out = d > 0.01 ? Math.min(r - d, step * 0.9 + 0.02) : step;
    const [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [Math.cos(heading + 1.57), Math.sin(heading + 1.57)];
    const turn = -uy * Math.cos(heading) + ux * Math.sin(heading);
    const way = Math.abs(turn) < 0.08 ? (a.id % 2 ? 1 : -1) : Math.sign(turn);
    x = a.x + ux * out - uy * way * step * 0.75;
    y = a.y + uy * out + ux * way * step * 0.75;
    heading = Math.atan2(y - a.y, x - a.x);
  }
  return [x, y, heading];
}

/** Mezza lunghezza della schiena, oltre la quale c'è solo la rotondità del corpo. */
const BACK: Partial<Record<Beast, number>> = {
  topo: 0.79, scoiattolo: 1.15, riccio: 1.3, marmotta: 1.3, lepre: 1.68, volpe: 2.73, capriolo: 3.35, camoscio: 3.17, lupo: 3.7, cinghiale: 3.67, orso: 4.34,
};

/** Un corpo visto dall'alto: un segmento con uno spessore. */
export interface Sagoma {
  a: Animal;
  x: number;
  y: number;
  ux: number;
  uy: number;
  half: number;
  r: number;
  /** Dove il contatto lo spinge. */
  ox: number;
  oy: number;
}
export function outline(a: Animal, x: number, y: number, dir: number): Sagoma {
  const r = girth(a);
  return { a, x, y, ux: Math.cos(dir), uy: Math.sin(dir), half: (r / GIRTH[a.kind as Beast]!) * BACK[a.kind as Beast]!, r, ox: 0, oy: 0 };
}

/** Chi non sposta nessuno nella simulazione, ma ha un corpo da disegnare: mezza larghezza e mezza lunghezza. */
const LIEVI: Partial<Record<Kind, [number, number]>> = {
  cinciallegra: [0.39, 0.66], pettirosso: [0.39, 0.62], rondine: [0.35, 0.81], picchio: [0.41, 0.7], gruccione: [0.39, 0.99], cuculo: [0.5, 1.1], corvo: [0.7, 1.28], allocco: [0.78, 0.48], aquila: [1.37, 1.87], cicogna: [1.05, 1.86],
  pipistrello: [0.43, 0.37], lucertola: [0.23, 0.78], scardola: [0.32, 1.28], trota: [0.4, 1.6], luccio: [0.46, 2.77],
};
/** Come `outline`, per chi vola, striscia o nuota: serve solo a chi disegna. */
export function lieve(a: Animal, x: number, y: number, dir: number): Sagoma | null {
  const m = LIEVI[a.kind];
  if (!m) return null;
  const v = isFish(a.kind) ? null : VERT[a.kind as Beast];
  const k = a.genes.size * (v ? (v.bird ? 1 : 0.4 + 0.6 * Math.min(1, a.age / v.adult)) : cresce(a));
  return { a, x, y, ux: Math.cos(dir), uy: Math.sin(dir), half: m[1] * k, r: m[0] * k, ox: 0, oy: 0 };
}

/** Il vettore più corto da un corpo all'altro: si cerca lungo la prima schiena, che basta e avanza. */
const gap: [number, number, number] = [0, 0, 0];
function between(p: Sagoma, q: Sagoma): number {
  let best = Infinity;
  for (let i = -2; i <= 2; i++) {
    const x = p.x + (p.ux * p.half * i) / 2;
    const y = p.y + (p.uy * p.half * i) / 2;
    const t = Math.max(-q.half, Math.min(q.half, (x - q.x) * q.ux + (y - q.y) * q.uy));
    const dx = q.x + q.ux * t - x;
    const dy = q.y + q.uy * t - y;
    const d = Math.hypot(dx, dy);
    if (d >= best) continue;
    best = d;
    gap[0] = dx;
    gap[1] = dy;
  }
  if (best < 0.05) {
    // Incrociati: ci si separa lungo la linea dei centri, o di lato se coincidono.
    gap[0] = q.x - p.x;
    gap[1] = q.y - p.y;
    if (Math.hypot(gap[0], gap[1]) < 0.05) [gap[0], gap[1]] = [-p.uy, p.ux];
  }
  const l = Math.hypot(gap[0], gap[1]);
  gap[0] /= l;
  gap[1] /= l;
  return best;
}
/** Spinta fuori da un tronco, se il corpo lo tocca. */
function offTrunk(p: Sagoma, tx: number, ty: number, r: number): number {
  const t = Math.max(-p.half, Math.min(p.half, (tx - p.x) * p.ux + (ty - p.y) * p.uy));
  gap[0] = p.x + p.ux * t - tx;
  gap[1] = p.y + p.uy * t - ty;
  const d = Math.hypot(gap[0], gap[1]);
  if (d < 0.05) [gap[0], gap[1]] = [-p.uy, p.ux];
  else {
    gap[0] /= d;
    gap[1] /= d;
  }
  return r + p.r - d;
}

/** Chi si sta toccando apposta: predatore e preda, compagni, rivali. */
export const bound = (a: Animal, b: Animal): boolean =>
  a.target === b.id || b.target === a.id || a.partner === b.id || b.partner === a.id || a.rival === b.id || b.rival === a.id;
/** Chi è fermo a fare qualcosa non si fa spostare: è l'altro a girargli attorno. */
const BUSY = /^(mangia|allatta|si accoppia|gioca|saluta|veglia|dorme|riposa|in letargo|accucciat|beve|scava|sgranocchia|bruca)/;

const SIDE = 18;
/** Chi c'è in ogni casella, come liste concatenate: il primo, e chi viene dopo ognuno. */
let firsts = new Int32Array(0);
let after = new Int32Array(256);
/** Una volta per passo: chi si ritrova addosso a un altro si scosta, il più leggero di più. È una spinta lieve: non sbarra la strada a nessuno. */
export function settle(w: World, hidden: (a: Animal) => boolean): void {
  const all: Sagoma[] = [];
  for (const a of w.animals) {
    if (!isBeast(a) || a.dead || a.gone || !solid(a) || a.age < VERT[a.kind].wean || hidden(a)) continue;
    const s = outline(a, a.x, a.y, a.dir);
    all.push(s);
  }
  const wide = Math.floor(W / SIDE) + 1;
  const rows = Math.floor(H / SIDE) + 1;
  if (firsts.length !== wide * rows) firsts = new Int32Array(wide * rows);
  else firsts.fill(0);
  if (after.length <= all.length) after = new Int32Array(all.length * 2);
  // Al contrario, così ogni lista resta nell'ordine degli animali.
  for (let i = all.length; i > 0; i--) {
    const { a } = all[i - 1];
    const k = Math.floor(a.y / SIDE) * wide + Math.floor(a.x / SIDE);
    after[i] = firsts[k];
    firsts[k] = i;
  }
  for (const p of all) {
    const { a } = p;
    const cx = Math.floor(a.x / SIDE);
    const cy = Math.floor(a.y / SIDE);
    const right = Math.min(wide - 1, cx + 1);
    const low = Math.min(rows - 1, cy + 1);
    for (let j = Math.max(0, cy - 1); j <= low; j++) for (let i = Math.max(0, cx - 1); i <= right; i++) {
      for (let n = firsts[j * wide + i]; n; n = after[n]) {
        const q = all[n - 1];
        if (q.a.id <= a.id || bound(a, q.a)) continue;
        if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > (p.half + q.half + p.r + q.r) * 1.42) continue;
        const over = p.r + q.r - between(p, q);
        if (over <= 0) continue;
        const move = Math.min(over, 0.2);
        const share = q.r ** 2 / (p.r ** 2 + q.r ** 2);
        const [gx, gy] = gap;
        nudge(w, a, -gx * move * share, -gy * move * share);
        nudge(w, q.a, gx * move * (1 - share), gy * move * (1 - share));
      }
    }
  }
}
function nudge(w: World, a: Animal, dx: number, dy: number): void {
  if (BUSY.test(a.state)) return;
  const [x, y] = [a.x + dx, a.y + dy];
  if (!w.inside(x, y, 5) || w.isWater(x, y)) return;
  const g = girth(a);
  let free = true;
  w.treesNear(x, y, g + WIDEST, (t, d) => {
    if (d < trunk(t) + g && d < Math.hypot(a.x - t.x, a.y - t.y)) free = false;
  });
  if (!free) return;
  a.x = x;
  a.y = y;
}

/**
 * Solo per chi disegna: di quanto spostare ogni figura perché nessuna entri in un tronco o in un'altra.
 * La simulazione non ne sa nulla. `fusto` è quanto resta del tronco alla quota di chi vola.
 */
export function unclip(w: World, list: Sagoma[], fixed: Sagoma[] = [], fusto = 1, massi?: (x: number, y: number, f: (m: { x: number; y: number; s: number }) => void) => void): void {
  const start = list.map((p) => [p.x, p.y]);
  for (let turn = 0; turn < 4; turn++) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const q = list[j];
        if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > (p.half + q.half + p.r + q.r) * 1.42) continue;
        // Compagni e rivali si toccano apposta; chi caccia arriva addosso alla preda, ma non dentro.
        const preda = p.a.target === q.a.id || q.a.target === p.a.id;
        if (!preda && bound(p.a, q.a)) continue;
        const over = (p.r + q.r) * (preda ? 0.82 : 1.05) - between(p, q);
        if (over <= 0) continue;
        const share = q.r ** 2 / (p.r ** 2 + q.r ** 2);
        p.x -= gap[0] * over * share;
        p.y -= gap[1] * over * share;
        q.x += gap[0] * over * (1 - share);
        q.y += gap[1] * over * (1 - share);
      }
      for (const q of fixed) {
        const over = (p.r + q.r) * 0.85 - between(p, q);
        if (over <= 0) continue;
        p.x -= gap[0] * over;
        p.y -= gap[1] * over;
      }
      massi?.(p.x, p.y, (m) => {
        const over = offTrunk(p, m.x, m.y, m.s * 0.82);
        if (over <= 0) return;
        p.x += gap[0] * over;
        p.y += gap[1] * over;
      });
      w.treesNear(p.x, p.y, p.half + p.r + WIDEST, (t) => {
        const r = trunk(t) * fusto;
        const over = r ? offTrunk(p, t.x, t.y, r) : 0;
        if (over <= 0) return;
        p.x += gap[0] * over;
        p.y += gap[1] * over;
      });
    }
  }
  list.forEach((p, i) => {
    const [dx, dy] = [p.x - start[i][0], p.y - start[i][1]];
    const k = Math.min(1, (p.r * 2.2 + p.half * 0.4 + 1) / (Math.hypot(dx, dy) || 1));
    p.ox = dx * k;
    p.oy = dy * k;
  });
}
