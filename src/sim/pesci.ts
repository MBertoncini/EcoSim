import { ANIMALS, type Kind } from './species.ts';
import { DT, EDIZIONI, LUCE, YEAR, dist, type Animal, type World } from './world.ts';

/** Chi vive nell'acqua o le vola sopra. Le larve acquatiche sono tipi distinti, come i bruchi. */
export type Aquatic = 'scardola' | 'trota' | 'luccio' | 'ninfa' | 'libellula' | 'larvetta' | 'effimera' | 'gerride';
const AQUATIC = new Set<Kind>(['scardola', 'trota', 'luccio', 'ninfa', 'libellula', 'larvetta', 'effimera', 'gerride']);
export const isAquatic = (k: Kind): k is Aquatic => AQUATIC.has(k);
export type Fish = 'scardola' | 'trota' | 'luccio';

interface FishInfo {
  walk: number;
  run: number;
  adult: number;
  /** Secondi per passare da sazio a morto di fame. */
  drain: number;
  sight: number;
  /** Stagione della riproduzione, in frazione d'anno. */
  breeds: [number, number];
}
export const FISH: Record<Fish, FishInfo> = {
  scardola: { walk: 3, run: 8.5, adult: 130, drain: 300, sight: 10, breeds: [0.1, 0.36] },
  trota: { walk: 4, run: 10, adult: 200, drain: 360, sight: 9, breeds: [0.5, 0.7] },
  luccio: { walk: 2.6, run: 12.5, adult: 260, drain: 520, sight: 14, breeds: [0.02, 0.18] },
};
export const isFish = (k: Kind): k is Fish => k in FISH;
/** Un pesce cresce tutta la vita, in fretta da giovane. */
export const girth = (a: Animal): number => (isFish(a.kind) ? 0.3 + 0.7 * Math.min(1, a.age / FISH[a.kind].adult) ** 0.7 : 1);

/** Le alghe si contano per specchio d'acqua; l'ultima voce vale per tutti i torrenti insieme. */
export const STREAMS = 7;
const STREAM_AREA = 5200;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** In quale acqua si trova: il numero dello stagno, oppure 8 più il corso. */
const body = (w: World, x: number, y: number): number => {
  const { d, level, index } = w.basin(x, y);
  return d < level ? index : 8 + w.acqua.run[w.cell(x, y)];
};
export const sameWater = (w: World, a: Animal, b: Animal): boolean => body(w, a.x, a.y) === body(w, b.x, b.y);
const larder = (b: number): number => (b < 8 ? b : STREAMS);
/** Sulla mappa più grande le acque crescono e i pesci restano gli stessi: ognuno vale per un branco, o le alghe non se ne accorgerebbero. */
const area = (w: World, i: number): number => {
  const branco = Math.min(1, EDIZIONI[1] / w.scale);
  return i === STREAMS ? STREAM_AREA * w.scale * branco : Math.PI * w.ponds[i].rx * w.ponds[i].ry * branco ** 2;
};

/** Una volta al secondo: luce e tepore fanno crescere le alghe, il gelo le ferma. */
export function growAlgae(w: World): void {
  for (let i = 0; i < w.algae.length; i++) {
    const p = w.ponds[i];
    const [x, y] = p ? [p.x, p.y] : [w.acqua.fords[0].x, w.acqua.fords[0].y];
    const g = w.algae[i];
    const full = p ? w.levels[i] : clamp(w.flows[0], 0.3, 1);
    // Le spore arrivano sempre: un'acqua ripulita torna verde.
    w.algae[i] = clamp(g + 0.03 * LUCE * w.light * w.actAt(x, y) * (g * (1 - g / (0.25 + 0.75 * full)) + 0.02) - 0.0006 * g, 0.01, 1);
  }
}
/** Bruca alghe: restituisce quanto è andata bene, 0..1. */
function graze(w: World, a: Animal, rate: number): number {
  const i = larder(body(w, a.x, a.y));
  const got = w.algae[i] / (w.algae[i] + 0.25);
  w.algae[i] = Math.max(0.01, w.algae[i] - (rate * got * DT) / area(w, i));
  return got;
}

/** Nuota verso un punto senza mai uscire dall'acqua; restituisce la distanza rimasta. */
export function swim(w: World, a: Animal, x: number, y: number, speed: number): number {
  const d = dist(x - a.x, y - a.y);
  if (d < 0.05) return d;
  const v = Math.min(speed * a.genes.speed * DT, d);
  const straight = Math.atan2(y - a.y, x - a.x) + (d > 2 ? Math.sin(w.time * 2.6 + a.id * 1.7) * 0.16 : 0);
  const side = a.id % 2 ? 1 : -1;
  const nose = isFish(a.kind) ? 1.1 : 0.3;
  for (const t of [0, 0.7, -0.7, 1.4, -1.4]) {
    const h = straight + t * side;
    const [c, s] = [Math.cos(h), Math.sin(h)];
    const [nx, ny] = [a.x + c * v, a.y + s * v];
    if (!w.inside(nx, ny, 6) || !w.isWater(nx, ny) || !w.isWater(nx + c * nose, ny + s * nose)) continue;
    a.x = nx;
    a.y = ny;
    const turn = ((h - a.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.dir += turn * 0.3;
    a.moving = true;
    return dist(x - nx, y - ny);
  }
  // Davanti c'è la riva: ci ripensa.
  a.timer = 0;
  return d;
}

/** Un punto dentro uno specchio d'acqua; `from` e `to` dicono quanto vicino alla riva, 1 è il bordo. */
function pondSpot(w: World, i: number, from: number, to: number, x?: number, y?: number, r = 0): [number, number] | null {
  const p = w.ponds[i];
  for (let n = 0; n < 30; n++) {
    const px = x !== undefined && r ? x + w.rng.range(-r, r) : p.x + w.rng.range(-1.35, 1.35) * p.rx;
    const py = y !== undefined && r ? y + w.rng.range(-r, r) : p.y + w.rng.range(-1.35, 1.35) * p.ry;
    if (!w.inside(px, py, 9)) continue;
    const b = w.basin(px, py);
    if (b.index === i && b.d >= from * b.level && b.d < to * b.level) return [px, py];
  }
  return null;
}
/** Un altro tratto dello stesso corso, a poche bracciate. Con `up` risale la corrente. */
function reach(w: World, a: Animal, up = false): [number, number] | null {
  const near = w.acqua.fords.filter((f) => {
    const d = dist(f.x - a.x, f.y - a.y);
    return d > 4 && d < 28 && w.isWater(f.x, f.y);
  });
  if (!near.length) return null;
  if (!up) {
    const f = w.rng.pick(near);
    return [f.x, f.y];
  }
  const k = w.cell(a.x, a.y);
  const climb = (f: { x: number; y: number }): number => -(w.acqua.fx[k] * (f.x - a.x) + w.acqua.fy[k] * (f.y - a.y));
  const f = near.reduce((p, q) => (climb(q) > climb(p) ? q : p));
  return climb(f) > 3 ? [f.x, f.y] : null;
}

const pop = (w: World, k: Kind): number => (k === 'uovo' ? 0 : (w.history[w.history.length - 1]?.[k] ?? 0));
const within = (w: World, [a, b]: [number, number]): boolean => w.yearPhase > a && w.yearPhase < b;

/** Dove può cominciare a vivere ogni specie. */
function habitat(w: World, kind: Kind): [number, number] {
  const r = w.rng;
  const live = (kinds: string[]): number[] => w.ponds.flatMap((p, i) => (kinds.includes(p.kind) && w.levels[i] > 0.5 ? [i] : []));
  const brook = (): [number, number] | null => {
    const f = w.acqua.fords.filter((o) => w.inStream(o.x, o.y) && w.inside(o.x, o.y, 9));
    if (!f.length) return null;
    const o = r.pick(f);
    return [o.x, o.y];
  };
  const pond = (list: number[], from: number, to: number): [number, number] | null => (list.length ? pondSpot(w, r.pick(list), from, to) : null);
  const spot =
    kind === 'trota' ? (r.chance(0.6) ? brook() : pond(live(['quota', 'lago']), 0, 0.85))
    : kind === 'larvetta' ? (r.chance(0.65) ? brook() : pond(live(['lago', 'stagno']), 0.6, 0.92))
    : kind === 'scardola' ? pond(r.chance(0.6) ? [0] : live(['stagno']), 0, 0.85)
    : kind === 'luccio' ? pond(r.chance(0.6) ? [0] : live(['stagno']), 0.6, 0.9)
    : pond(r.chance(0.4) ? [0] : live(['stagno', 'pozza']), 0.6, 0.92);
  return spot ?? [w.ponds[0].x, w.ponds[0].y];
}

/** Quanti ne arrivano quando il prato nasce, e quanti ne tornano se una specie sparisce. */
export const STOCK: [Kind, number, number][] = [
  ['scardola', 130, 24], ['trota', 46, 12], ['luccio', 10, 4], ['ninfa', 110, 30], ['larvetta', 300, 80], ['gerride', 80, 30],
];
export function stock(w: World, kind: Kind, n: number, adults = false): void {
  for (let i = 0; i < n; i++) {
    const [x, y] = habitat(w, kind);
    const a = w.addAnimal(kind, x, y, w.freshGenes(kind === 'ninfa' ? w.rng.next() : 0));
    a.female = i % 2 === 0;
    w.rename(a);
    if (isFish(kind)) a.age = adults ? FISH[kind].adult : w.rng.range(20, a.maxAge * 0.5);
    else if (kind === 'ninfa' || kind === 'larvetta') a.load = w.rng.range(adults ? 0.7 : 0.1, 1);
  }
}

// ----------------------------------------------------------- comportamento

export function liveInWater(w: World, a: Animal, cold: boolean): void {
  switch (a.kind) {
    case 'scardola':
    case 'trota':
    case 'luccio':
      return fish(w, a as Animal & { kind: Fish }, cold);
    case 'ninfa':
      return nymph(w, a, cold);
    case 'libellula':
      return dragonfly(w, a, cold);
    case 'larvetta':
      return mayflyLarva(w, a, cold);
    case 'effimera':
      return mayfly(w, a, cold);
    case 'gerride':
      return strider(w, a, cold);
  }
}

/** L'acqua si è ritirata: striscia verso quella più vicina, ma non può metterci molto. Vero se è all'asciutto. */
function stranded(w: World, a: Animal): boolean {
  if (w.isWater(a.x, a.y)) {
    a.perch = 0;
    return false;
  }
  a.perch += DT;
  a.state = 'boccheggia nel fango';
  if (a.perch > 25) {
    w.kill(a, 'secca');
    return true;
  }
  const [x, y] = w.drink(a.x, a.y);
  const d = dist(x - a.x, y - a.y) || 1;
  a.x += ((x - a.x) / d) * 1.2 * DT;
  a.y += ((y - a.y) / d) * 1.2 * DT;
  a.moving = true;
  return true;
}

function fish(w: World, a: Animal & { kind: Fish }, cold: boolean): void {
  const f = FISH[a.kind];
  if (stranded(w, a)) return;
  a.energy -= (DT / f.drain) * (cold ? 0.12 : 1) * w.toll;
  if (a.energy <= 0) return w.kill(a, 'fame');
  a.z *= 0.8;
  if (a.state === 'salta fuori dall’acqua') {
    a.timer -= DT;
    a.z = Math.sin(clamp(a.timer / 0.8, 0, 1) * Math.PI) * 2.6;
    if (a.timer > 0) return;
    a.state = 'nuota';
  }
  const inBrook = w.inStream(a.x, a.y);
  if (cold && a.kind !== 'trota') {
    // Sotto il ghiaccio l'acqua sul fondo resta a quattro gradi.
    a.state = 'sverna sul fondo';
    a.stay = 0;
    if (w.basin(a.x, a.y).d > 0.7 && (w.tick + a.id) % 40 === 0) {
      const s = pondSpot(w, w.basin(a.x, a.y).index, 0, 0.65);
      if (s) [a.tx, a.ty] = s;
    }
    if (dist(a.tx - a.x, a.ty - a.y) > 2) swim(w, a, a.tx, a.ty, f.walk * 0.4);
    return;
  }
  if (a.kind !== 'luccio' && flee(w, a, f)) return;
  if (a.sire) return spawn(w, a, f, inBrook);
  if (within(w, f.breeds) && (a.kind !== 'trota' || inBrook) && w.here > (a.kind === 'scardola' ? 0.5 : 0.12) && w.courtship(a, a.kind === 'luccio' ? 90 : 34, f.walk * 1.5)) return;
  if (a.energy < 0.86 && chase(w, a, f)) return;
  if (a.kind === 'scardola') return school(w, a, f);
  if (a.kind === 'luccio') return lurk(w, a, f);
  return hold(w, a, f, inBrook);
}

/** Davanti al luccio il banco esplode in tutte le direzioni. */
function flee(w: World, a: Animal, f: FishInfo): boolean {
  if (a.stay <= 0 && (w.tick + a.id) % 3 === 0) {
    let foe: Animal | undefined;
    w.around(a.x, a.y, 5.5 * a.genes.sense, (b) => {
      if (b.kind === 'luccio' && b !== a && (b.state === 'scatta dal folto' || b.moving) && girth(b) > girth(a) * 0.7) foe = b;
    });
    if (foe) {
      a.stay = 1.4;
      const h = Math.atan2(a.y - foe.y, a.x - foe.x) + w.rng.gauss() * 0.5;
      a.tx = a.x + Math.cos(h) * 15;
      a.ty = a.y + Math.sin(h) * 15;
    }
  }
  if (a.stay <= 0) return false;
  a.stay -= DT;
  a.state = 'guizza via';
  a.target = 0;
  swim(w, a, a.tx, a.ty, f.run);
  if (a.stay <= 0) a.timer = 0;
  return true;
}

/** Depone tra le piante della riva, o nella ghiaia del torrente. */
function spawn(w: World, a: Animal & { kind: Fish }, f: FishInfo, inBrook: boolean): void {
  if (a.kind !== 'trota' || !inBrook) {
    if (a.state !== 'cerca dove deporre') {
      a.state = 'cerca dove deporre';
      a.timer = 25;
      const s = pondSpot(w, w.basin(a.x, a.y).index, 0.72, 0.95, a.x, a.y, 40);
      [a.tx, a.ty] = s ?? [a.x, a.y];
    }
    const left = a.timer - DT;
    const d = swim(w, a, a.tx, a.ty, f.walk);
    a.timer = left;
    if (d > 1 && left > 0) return;
  }
  w.lay(a, a.x, a.y, 0);
  a.state = 'ha deposto le uova';
  a.timer = 0;
  if (a.kind === 'trota') w.noteOnce('fregola', YEAR, `La trota ${a.name} ha scavato una buca nella ghiaia del torrente e vi ha nascosto le uova: si schiuderanno in primavera.`, 'nascita');
  if (a.kind === 'luccio') w.noteOnce('uova-luccio', YEAR * 2, 'Tra le canne ancora secche i lucci hanno deposto le uova, primi fra tutti i pesci.', 'nascita');
}

/** Quanto una preda è invitante per un pesce di questa taglia. */
function taste(w: World, a: Animal & { kind: Fish }, b: Animal): number {
  const small = girth(b) < girth(a) * 0.62;
  const afloat = b.z < 1.3 && w.isWater(b.x, b.y);
  switch (a.kind) {
    case 'luccio':
      if (a.age < 70) return b.kind === 'larvetta' || b.kind === 'girino' || b.kind === 'ninfa' ? 0.5 : 0;
      if (b.kind === 'scardola') return 1;
      if (b.kind === 'trota') return small ? 0.9 : 0.3;
      if (b.kind === 'luccio') return small ? 0.35 : 0;
      return b.kind === 'rana' ? (afloat ? 0.3 : 0) : b.kind === 'girino' ? 0.15 : 0;
    case 'trota':
      if (b.kind === 'effimera') return b.z < 3.4 && w.isWater(b.x, b.y) ? 1.4 : 0;
      if (b.kind === 'scardola' || b.kind === 'trota') return small && girth(a) > 0.8 ? 0.35 : 0;
      return b.kind === 'larvetta' ? 0.13 : b.kind === 'ninfa' ? 0.08 : b.kind === 'girino' ? 0.3 : b.kind === 'gerride' ? (afloat ? 0.3 : 0) : 0;
    default:
      return b.kind === 'effimera' ? (afloat ? 0.8 : 0) : b.kind === 'larvetta' ? 0.02 : 0;
  }
}
const FILL: Partial<Record<Kind, number>> = { scardola: 0.5, trota: 0.55, luccio: 0.4, rana: 0.35, girino: 0.12, ninfa: 0.12, larvetta: 0.07, effimera: 0.07, gerride: 0.06 };

function chase(w: World, a: Animal & { kind: Fish }, f: FishInfo): boolean {
  let prey = a.target ? w.animal(a.target) : undefined;
  if (prey && (prey.dead || a.timer <= 0 || !w.isWater(prey.x, prey.y))) {
    prey = undefined;
    a.target = 0;
    a.cargo = 5;
  }
  // Dopo un attacco, riuscito o no, riprende fiato.
  a.cargo = Math.max(0, a.cargo - DT);
  if (!prey && a.cargo <= 0 && (w.tick + a.id) % 6 === 0) {
    let top = 0;
    const here = body(w, a.x, a.y);
    w.around(a.x, a.y, f.sight * a.genes.sense, (b, d) => {
      if (b === a) return;
      const s = taste(w, a, b) / (3 + d);
      if (s <= top || body(w, b.x, b.y) !== here) return;
      top = s;
      prey = b;
    });
    const found = prey as Animal | undefined;
    if (found) {
      a.target = found.id;
      a.timer = a.kind === 'luccio' ? 3 : 2.4;
    }
  }
  if (!prey) return false;
  const left = a.timer - DT;
  a.state = a.kind === 'luccio' ? 'scatta dal folto' : 'insegue una preda';
  const d = swim(w, a, prey.x, prey.y, f.run);
  a.timer = left;
  if (d > 1.1) return true;
  a.target = 0;
  a.cargo = a.kind === 'luccio' ? 12 : 4;
  const leap = a.kind === 'trota' && prey.z > 0.3;
  const dodge = isFish(prey.kind) ? 0.5 : prey.kind === 'rana' ? 0.6 : 0.85;
  if (w.rng.chance(clamp(dodge * (1.6 - 0.6 * prey.genes.speed), 0.05, 0.95))) {
    a.energy = Math.min(1, a.energy + (FILL[prey.kind] ?? 0.1) * (isFish(prey.kind) ? girth(prey) : 1));
    w.eat(a.kind, prey, a);
    if (a.kind === 'luccio' && prey.kind === 'scardola') w.noteOnce('luccio', YEAR, `Un lampo tra le canne: il luccio ${a.name} ha preso una scardola.`, 'morte');
    if (leap) w.noteOnce('salto', YEAR, `La trota ${a.name} è saltata fuori dall’acqua per prendere un’effimera al volo.`, 'nota');
  }
  a.state = leap ? 'salta fuori dall’acqua' : 'nuota';
  a.timer = leap ? 0.8 : 0;
  return true;
}

/** Le scardole vanno in banco: ognuna segue la compagna più anziana che vede. */
function school(w: World, a: Animal, f: FishInfo): void {
  a.energy = Math.min(1, a.energy + 0.0115 * DT * graze(w, a, 0.55 * girth(a)) * (0.25 + 0.75 * w.here));
  a.state = a.energy < 0.6 ? 'bruca alghe' : 'nuota in banco';
  a.timer -= DT;
  if (a.timer <= 0 || dist(a.tx - a.x, a.ty - a.y) < 1) {
    a.timer = w.rng.range(1.5, 4);
    let lead: Animal = a;
    w.around(a.x, a.y, 15 * a.genes.sense, (b) => {
      if (b.kind === 'scardola' && b.id < lead.id && b.stay <= 0) lead = b;
    });
    const s = lead !== a ? null : pondSpot(w, w.basin(a.x, a.y).index, 0, 0.88, a.x, a.y, 34);
    if (lead !== a) [a.tx, a.ty] = [lead.tx + Math.cos(a.id * 2.4) * (2 + (a.id % 5)), lead.ty + Math.sin(a.id * 2.4) * (1.5 + (a.id % 4))];
    else if (s) {
      [a.tx, a.ty] = s;
      a.timer = 9;
    } else [a.tx, a.ty] = w.water(a.x, a.y);
  }
  const t = a.timer;
  swim(w, a, a.tx, a.ty, f.walk * (0.6 + 0.4 * w.here));
  a.timer = Math.min(t, a.timer);
}

/** Il luccio resta immobile tra le canne e aspetta. */
function lurk(w: World, a: Animal, f: FishInfo): void {
  // Vermi, sanguisughe e avannotti che la simulazione non mostra.
  if (a.energy < 0.4) a.energy += (a.age < 120 ? 0.003 : 0.0011) * DT;
  a.timer -= DT;
  if (a.timer <= 0) {
    a.timer = w.rng.range(18, 45);
    const s = pondSpot(w, w.basin(a.x, a.y).index, 0.5, 0.9, a.x, a.y, 45);
    if (s) [a.tx, a.ty] = s;
    else [a.tx, a.ty] = w.water(a.x, a.y);
  }
  const t = a.timer;
  if (dist(a.tx - a.x, a.ty - a.y) > 1.5) {
    a.state = 'cambia nascondiglio';
    swim(w, a, a.tx, a.ty, f.walk);
    a.timer = Math.min(t, a.timer);
  } else a.state = 'immobile tra le canne';
}

/** La trota tiene la corrente col muso a monte e lascia che il cibo arrivi. In autunno risale a deporre. */
function hold(w: World, a: Animal, f: FishInfo, inBrook: boolean): void {
  if (a.energy < 0.8) a.energy += 0.0026 * DT * (inBrook ? graze(w, a, 0.02) : 0.7) * (0.3 + 0.7 * w.here);
  const run = within(w, FISH.trota.breeds) && a.age > f.adult;
  a.timer -= DT;
  if (a.timer <= 0) {
    a.timer = run ? w.rng.range(5, 10) : w.rng.range(8, 24);
    const { index } = w.basin(a.x, a.y);
    let to: [number, number] | null = null;
    if (inBrook) to = reach(w, a, run && w.rng.chance(0.65));
    else if (run || w.rng.chance(0.12)) {
      // Dal lago cerca la bocca di un torrente.
      let bd = run ? 130 : 45;
      for (const o of w.acqua.fords) {
        const d = dist(o.x - a.x, o.y - a.y);
        if (d >= bd || !w.inStream(o.x, o.y)) continue;
        bd = d;
        to = [o.x, o.y];
        a.timer = 30;
      }
    }
    to ??= inBrook ? null : pondSpot(w, index, 0, 0.85, a.x, a.y, 30);
    if (to) [a.tx, a.ty] = to;
    else [a.tx, a.ty] = [a.x, a.y];
    if (run && inBrook && to && w.flows[0] > 0.3) w.noteOnce('risalita', YEAR, 'Le trote lasciano il lago e risalgono i torrenti: è tempo di deporre. L’orso lo sa.', 'stagione');
  }
  if (dist(a.tx - a.x, a.ty - a.y) > 1) {
    a.state = run ? 'risale la corrente' : 'nuota';
    const t = a.timer;
    swim(w, a, a.tx, a.ty, f.walk);
    a.timer = Math.min(t, a.timer);
  } else if (inBrook) {
    a.state = 'tiene la corrente';
    const k = w.cell(a.x, a.y);
    const turn = ((Math.atan2(-w.acqua.fy[k], -w.acqua.fx[k]) - a.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.dir += turn * 0.2;
  } else a.state = 'incrocia a mezz’acqua';
}

// ---------------------------------------------------------------- insetti

const NYMPH_FOOD = new Set<Kind>(['girino', 'larvetta', 'scardola', 'trota', 'ninfa']);
/** Due anni in uno: la ninfa di libellula caccia sul fondo per mesi prima di mettere le ali. */
function nymph(w: World, a: Animal, cold: boolean): void {
  if (stranded(w, a)) return;
  if (cold) {
    a.state = 'sverna nel fango del fondo';
    return;
  }
  a.state = 'in agguato sul fondo';
  a.load = Math.min(1, a.load + (DT * w.here) / 200);
  if (a.load >= 1 && within(w, [0.05, 0.5]) && w.here > 0.6 && w.light > 0.6 && w.rain <= 0 && w.rng.chance(0.05 * DT)) {
    w.turn(a, 'libellula');
    a.state = 'esce dalla vecchia pelle';
    a.timer = 6;
    a.cooldown = 14;
    a.energy = 0.7;
    w.noteOnce('libellule', YEAR, 'Una ninfa si è arrampicata su una canna e la pelle si è aperta sul dorso: ne è uscita una libellula.', 'nascita');
    return;
  }
  if (a.cooldown <= 0 && (w.tick + a.id) % 8 === 0) {
    let prey: Animal | undefined;
    w.around(a.x, a.y, 2.4 * a.genes.sense, (b) => {
      if (b === a || !NYMPH_FOOD.has(b.kind) || (isFish(b.kind) && b.age > 25) || (b.kind === 'ninfa' && b.load > a.load - 0.4)) return;
      prey = b;
    });
    if (prey) {
      a.cooldown = 12;
      a.state = 'proietta la mascella';
      a.dir = Math.atan2(prey.y - a.y, prey.x - a.x);
      if (w.rng.chance(0.45)) {
        w.eat('ninfa', prey, a);
        a.load = Math.min(1, a.load + 0.05);
      }
    }
  }
  a.timer -= DT;
  if (a.timer <= 0) {
    a.timer = w.rng.range(6, 18);
    a.tx = a.x + w.rng.gauss() * 4;
    a.ty = a.y + w.rng.gauss() * 3;
  }
  const t = a.timer;
  if (dist(a.tx - a.x, a.ty - a.y) > 0.5) swim(w, a, a.tx, a.ty, ANIMALS.ninfa.speed);
  a.timer = t;
}

function dragonfly(w: World, a: Animal, cold: boolean): void {
  const speed = ANIMALS.libellula.speed;
  if (w.season === 3 && w.rng.chance(0.03 * DT)) return w.kill(a, 'gelo');
  if (a.state === 'esce dalla vecchia pelle') {
    a.z += (2.4 - a.z) * 0.1;
    a.timer -= DT;
    if (a.timer <= 0) a.state = 'esplora';
    return;
  }
  const rest = cold || w.light < 0.25 || w.rain > 0;
  a.energy -= (DT / 170) * (rest ? 0.12 : 1) * w.toll;
  if (a.energy <= 0) return w.kill(a, 'fame');
  if (rest) return w.shelter(a, w.light < 0.25 ? 'dorme aggrappata a uno stelo' : 'aspetta il sole');
  const { index, d, level } = w.basin(a.x, a.y);
  // Sull'acqua l'aria è piena di moscerini.
  if (d < level + 0.5 || w.acqua.stream[w.cell(a.x, a.y)] < 4) a.energy = Math.min(1, a.energy + 0.0085 * DT * w.here);
  if (a.sire) {
    if (a.state !== 'cerca acqua calma') {
      a.state = 'cerca acqua calma';
      [a.tx, a.ty] = pondSpot(w, index, 0.6, 0.92) ?? w.water(a.x, a.y);
    }
    if (w.go(a, a.tx, a.ty, 0.5, speed) > 0.8) return;
    w.lay(a, a.x, a.y, 0);
    a.state = 'depone sfiorando l’acqua';
    a.timer = 0;
    return;
  }
  if (a.energy > 0.5 && w.courtship(a, 55 * a.genes.sense, speed * 1.1)) return;
  let prey = a.target ? w.animal(a.target) : undefined;
  if (prey && (prey.dead || a.timer <= 0)) {
    prey = undefined;
    a.target = 0;
  }
  if (!prey && a.energy < 0.9 && (w.tick + a.id) % 8 === 0) {
    w.around(a.x, a.y, 9 * a.genes.sense, (b) => {
      if (b.kind === 'effimera' || (b.kind === 'farfalla' && b.moving && b.genes.size < 0.95 && w.rng.chance(0.05))) prey = b;
    });
    const found = prey as Animal | undefined;
    if (found) {
      a.target = found.id;
      a.timer = 4;
    }
  }
  if (prey) {
    a.state = 'caccia in volo';
    a.timer -= DT;
    if (w.go(a, prey.x, prey.y, prey.z, speed * 1.3) > 0.9) return;
    a.target = 0;
    a.timer = 0;
    if (!w.rng.chance(0.55)) return;
    w.eat('libellula', prey, a);
    a.energy = Math.min(1, a.energy + 0.16);
    return;
  }
  a.state = 'pattuglia la riva';
  a.timer -= DT;
  if (a.timer <= 0 || dist(a.tx - a.x, a.ty - a.y) < 1.5) {
    a.timer = w.rng.range(3, 9);
    const f = w.rng.chance(0.2) ? reach(w, a) : null;
    [a.tx, a.ty] = f ?? pondSpot(w, index, 0.6, 1.5, a.x, a.y, 30) ?? w.shore(a.x, a.y);
  }
  w.go(a, a.tx, a.ty, 2.6 + 1.6 * Math.sin(w.time * 0.8 + a.id), speed);
}

function mayflyLarva(w: World, a: Animal, cold: boolean): void {
  if (stranded(w, a)) return;
  if (cold) {
    a.state = 'sverna sotto un sasso';
    return;
  }
  a.state = 'raschia alghe dai sassi';
  const got = graze(w, a, 0.05);
  a.load = Math.min(1, a.load + (DT * w.here * (0.3 + got)) / 150);
  // Più sono, meno ne resta: le ultime arrivate muoiono di fame.
  if (w.rng.chance(0.0012 * (pop(w, 'larvetta') / 450) ** 2 * DT)) return w.kill(a, 'fame');
  // Escono tutte insieme, nelle mattine tiepide: così i predatori non riescono a prenderle tutte.
  if (a.load >= 1 && within(w, [0.08, 0.46]) && w.hour > 8 && w.hour < 11 && w.rain <= 0 && w.here > 0.6) {
    w.turn(a, 'effimera');
    a.cooldown = 0;
    a.energy = 0.9;
    a.state = 'si alza dall’acqua';
    w.noteOnce('effimere', YEAR / 2, 'Schiusa! Le effimere si alzano dall’acqua tutte insieme. Hanno un giorno solo per trovarsi, e non hanno nemmeno la bocca per mangiare.', 'nascita');
    return;
  }
  a.timer -= DT;
  if (a.timer <= 0) {
    a.timer = w.rng.range(8, 20);
    a.tx = a.x + w.rng.gauss() * 2.5;
    a.ty = a.y + w.rng.gauss() * 2;
  }
  const t = a.timer;
  if (dist(a.tx - a.x, a.ty - a.y) > 0.4) swim(w, a, a.tx, a.ty, ANIMALS.larvetta.speed);
  a.timer = t;
}

function mayfly(w: World, a: Animal, cold: boolean): void {
  if (cold && w.rng.chance(0.2 * DT)) return w.kill(a, 'gelo');
  const speed = ANIMALS.effimera.speed;
  if (a.state === 'si posa sull’acqua') {
    a.z *= 0.9;
    return;
  }
  if (a.sire) {
    if (a.state !== 'porta le uova all’acqua') {
      a.state = 'porta le uova all’acqua';
      const s = pondSpot(w, w.basin(a.x, a.y).index, 0.55, 0.92);
      const f = reach(w, a, true) ?? s;
      [a.tx, a.ty] = f ?? w.water(a.x, a.y);
    }
    if (w.go(a, a.tx, a.ty, 0.3, speed) > 0.8) return;
    if (w.isWater(a.x, a.y)) w.lay(a, a.x, a.y, 0);
    else a.sire = null;
    a.state = 'si posa sull’acqua';
    a.maxAge = Math.min(a.maxAge, a.age + 4);
    return;
  }
  if (w.courtship(a, 34, speed * 1.4)) return;
  a.state = 'danza sull’acqua';
  if (a.timer <= 0 || dist(a.tx - a.x, a.ty - a.y) < 1) {
    a.timer = w.rng.range(1, 3);
    // Lo sciame si tiene insieme attorno a un vicino.
    let c: Animal = a;
    w.around(a.x, a.y, 40, (b) => {
      if (b.kind === 'effimera' && b.id < c.id) c = b;
    });
    a.tx = c.x + w.rng.gauss() * 3.5;
    a.ty = c.y + w.rng.gauss() * 2.5;
    if (!w.inside(a.tx, a.ty, 9)) [a.tx, a.ty] = w.water(a.x, a.y);
  }
  a.timer -= DT;
  // Su a scatti, giù planando.
  w.go(a, a.tx, a.ty, 3.4 + 2.2 * Math.sin(w.time * 2.2 + a.id * 0.9), speed);
}

function strider(w: World, a: Animal, cold: boolean): void {
  if (cold) {
    const label = 'sverna tra le foglie secche';
    if (a.state === label) return;
    if (a.state !== 'lascia l’acqua per l’inverno') {
      a.state = 'lascia l’acqua per l’inverno';
      [a.tx, a.ty] = w.shore(a.x, a.y);
      a.timer = 40;
    }
    a.timer -= DT;
    if (w.go(a, a.tx, a.ty, 0, 2.4) < 0.8 || a.timer <= 0) a.state = label;
    return;
  }
  a.energy = Math.min(1, a.energy + (0.0062 * w.here - 1 / 300) * DT);
  if (a.energy <= 0) return w.kill(a, 'fame');
  // Rientrato di un soffio non ricomincia subito a pattinare: sul bordo andrebbe avanti e indietro.
  if (!w.isWater(a.x, a.y) || (a.state === 'torna sull’acqua' && !w.isWater(a.x + Math.cos(a.dir) * 3, a.y + Math.sin(a.dir) * 3))) {
    a.state = 'torna sull’acqua';
    const [x, y] = w.drink(a.x, a.y);
    w.go(a, x, y, 0, 2.4);
    [a.tx, a.ty] = [a.x, a.y];
    a.timer = 0;
    return;
  }
  if (a.sire) {
    w.lay(a, a.x, a.y, 0);
    a.state = 'ha deposto le uova';
    return;
  }
  if (w.season < 2 && w.courtship(a, 45, 3.4)) return;
  if ((w.tick + a.id) % 10 === 0) {
    let prey: Animal | undefined;
    w.around(a.x, a.y, 2.6, (b) => {
      if (b.kind === 'effimera' && b.z < 0.5) prey = b;
    });
    if (prey) {
      w.eat('gerride', prey, a);
      a.energy = Math.min(1, a.energy + 0.2);
    }
  }
  a.state = 'pattina sull’acqua';
  a.timer -= DT;
  if (a.timer <= 0) {
    a.timer = w.rng.range(0.6, 2.6);
    const h = a.dir + w.rng.gauss() * 1.2;
    const [x, y] = [a.x + Math.cos(h) * 4.5, a.y + Math.sin(h) * 3.5];
    if (w.isWater(x, y) && w.isWater(x + Math.cos(h) * 1.5, y + Math.sin(h) * 1.5) && w.isWater((x + a.x) / 2, (y + a.y) / 2)) [a.tx, a.ty] = [x, y];
    else a.dir += 1.9;
  }
  // Uno scatto, poi scivola.
  if (dist(a.tx - a.x, a.ty - a.y) > 0.3) w.go(a, a.tx, a.ty, 0, ANIMALS.gerride.speed);
}
