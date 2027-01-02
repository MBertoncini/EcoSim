import { ANIMALS, FLOWERS } from './species.ts';
import { stockHoppers } from './cavallette.ts';
import { LATECOMERS, NEWCOMERS } from './fauna.ts';
import { nuovaCasa, zoneLegna } from './casa.ts';
import { TRACK } from './paura.ts';
import { BUSHES } from './frutti.ts';
import { MALADIES } from './salute.ts';
import { TRAITS, type Sample } from './stirpe.ts';
import { BANDS, EDIZIONI, H, W, World, unmarked, type Counts, type Genes } from './world.ts';

/** Da aumentare quando un vecchio salvataggio non si può più leggere. */
export const SAVE = 4;

type Fields = Record<string, unknown>;
export interface Saved {
  ecosim: number;
  code: string;
  rng: number;
  world: Fields;
  fauna: Fields;
  stirpe: Fields;
  /** Mancano nei prati salvati prima. */
  paura?: Fields;
  frutti?: Fields;
  salute?: Fields;
  mente?: Fields;
  cronaca?: Fields;
  /** Nella mappa più grande, le griglie quasi vuote. */
  griglie?: { shade: Tratti; trail: Tratti };
}

/** Una griglia quasi vuota scritta a tratti: solo dove non è zero. */
type Tratti = { dove: Int32Array; cosa: Float32Array };
function tratti(g: Float32Array): Tratti {
  const dove: number[] = [];
  let n = 0;
  const altro = (k: number): boolean => !Object.is(g[k], 0);
  for (let k = 0; k < g.length; k++) {
    if (!altro(k)) continue;
    const da = k;
    while (k < g.length && altro(k)) k++;
    dove.push(da, k - da);
    n += k - da;
  }
  const cosa = new Float32Array(n);
  for (let i = 0, q = 0; i < dove.length; q += dove[i + 1], i += 2) cosa.set(g.subarray(dove[i], dove[i] + dove[i + 1]), q);
  return { dove: Int32Array.from(dove), cosa };
}
function stendi(t: Tratti, g: Float32Array): void {
  const guasto = (): never => {
    throw new Error('Salvataggio non valido: griglie');
  };
  if (!(t?.dove instanceof Int32Array) || !(t.cosa instanceof Float32Array)) guasto();
  g.fill(0);
  let q = 0;
  for (let i = 0; i < t.dove.length; i += 2) {
    const [da, n] = [t.dove[i], t.dove[i + 1]];
    if (da < 0 || !(n > 0) || da + n > g.length || q + n > t.cosa.length) guasto();
    g.set(t.cosa.subarray(q, q + n), da);
    q += n;
  }
}

/** Lo stato completo del mondo. Contiene riferimenti vivi: va clonato o impacchettato subito. */
export function snapshot(w: World): Saved {
  const { code, rng, fauna, stirpe, paura, frutti, salute, mente, cronaca, actor: _actor, clima: _clima, terra: _terra, acqua: _acqua, pondAt: _near, baseSoil: _soil, patch: _patch, ...world } = w as unknown as Fields & { code: string; rng: { state: number }; fauna: Fields; stirpe: Fields };
  // Nella mappa più grande anche queste due griglie, che rinascono uguali dal codice, peserebbero milioni di byte a ogni salvataggio.
  if (w.scale > 2) for (const k of ['pond', 'baseMoist']) delete (world as Fields)[k];
  const { w: _, posts: _posts, lotta: _lotta, casa: _casa, razzie: _razzie, golosi: _golosi, becchi: _becchi, ...den } = fauna;
  const { brush: _brush, ...fruit } = frutti as Fields;
  const fear = { ...(paura as Fields) };
  let griglie: Saved['griglie'];
  if (w.scale > 3) {
    // L'ombra è solo nel bosco, i sentieri solo dove si passa.
    griglie = { shade: tratti(w.shade), trail: tratti(w.paura.trail) };
    delete (world as Fields).shade;
    delete fear.trail;
  }
  return { ecosim: SAVE, code, rng: rng.state, ...(griglie && { griglie }), world, fauna: den, paura: fear, frutti: fruit, salute: { ...(salute as Fields) }, mente: { ...(mente as Fields) }, cronaca: { ...(cronaca as Fields) }, stirpe: { ...stirpe, forme: { ...(stirpe.forme as Fields) } } };
}

const tag = (v: unknown): string => Object.prototype.toString.call(v);

/** Copia solo i campi conosciuti e del tipo giusto; quelli nuovi tengono il valore di un prato appena nato. */
function overlay(target: object, from: Fields, where: string): void {
  const t = target as Fields;
  if (tag(from) !== '[object Object]') throw new Error(`Salvataggio incompleto: ${where}`);
  for (const key of Object.keys(t)) {
    if (!Object.hasOwn(from, key)) continue;
    if (tag(from[key]) !== tag(t[key])) throw new Error(`Salvataggio non valido: ${where}.${key}`);
    t[key] = from[key];
  }
}

/** I prati salvati prima dell'adattamento al clima: ognuno riceve i due geni che gli mancano, i parenti li prendono dai genitori. */
function climateGenes(w: World): void {
  const give = (g: Genes | undefined, mum?: Genes, dad?: Genes): void => {
    if (!g) return;
    // Le difese e l'audacia sono arrivate ancora dopo.
    if (!Number.isFinite(g.immune)) g.immune = w.rng.range(0.8, 1.2);
    if (!Number.isFinite(g.bold)) g.bold = w.rng.range(0.75, 1.25);
    if (!Number.isFinite(g.mind)) g.mind = w.rng.range(0.75, 1.25);
    if (!Number.isFinite(g.firm)) g.firm = w.rng.range(0.75, 1.25);
    if (!Number.isFinite(g.idle)) g.idle = w.rng.range(0.75, 1.25);
    if (Number.isFinite(g.cold)) return;
    const mix = mum && dad && Number.isFinite(mum.cold) && Number.isFinite(dad.cold) ? w.mixGenes(mum, dad) : w.freshGenes();
    g.cold = mix.cold;
    g.dry = mix.dry;
  };
  const { kin, series } = w.stirpe;
  for (const k of kin.values()) give(k.genes, kin.get(k.motherId)?.genes, kin.get(k.fatherId)?.genes);
  for (const a of [...w.animals, ...w.fauna.away]) {
    give(a.genes, kin.get(a.motherId)?.genes, kin.get(a.fatherId)?.genes);
    give(a.sire?.genes);
  }
  for (const n of w.nests) {
    give(n.queen?.genes);
    give(n.queen?.sire);
  }
  // La storia passata non li conosceva: si parte dal valore tipico.
  for (const list of series.values()) for (const s of list) for (const t of TRAITS) (s as Sample)[t] ??= [1, 1, 1];
}

/** La stessa parola, ma nell'unica copia che il motore usa per i nomi dei campi: si confronta e si cerca con un colpo solo, non lettera per lettera. */
export const intern = (s: string): string => Object.keys({ [s]: 0 })[0];

const plain = (v: object): v is Fields => Object.getPrototypeOf(v) === Object.prototype;

/**
 * Chi è riletto dal disco ha in memoria una forma diversa da chi è nato nel prato, e il processore ci mette il doppio a leggerlo.
 * Si rifanno tutti sullo stampo di quelli di un prato appena nato; i riferimenti tra loro restano.
 */
function recast(s: Saved, w: World): void {
  const molds = new Map<string, Fields>();
  const met = new Set<object>();
  const study = (v: unknown): void => {
    if (typeof v !== 'object' || v === null || ArrayBuffer.isView(v) || met.has(v)) return;
    met.add(v);
    if (Array.isArray(v)) return v.forEach(study);
    if (v instanceof Map || v instanceof Set) return [...v.values()].forEach(study);
    if (!plain(v)) return;
    const keys = Object.keys(v);
    if (keys.length > 3 && !molds.has(keys.join())) molds.set(keys.join(), v);
    for (const k of keys) study(v[k]);
  };
  study([w.animals, w.plants, w.trees, w.nests, w.frutti.bushes, w.fauna.dens, w.stirpe.kin]);

  const words = new Map<string, string>();
  const word = (s: string): string => {
    let one = words.get(s);
    if (one === undefined) words.set(s, (one = intern(s)));
    return one;
  };
  const made = new Map<object, object>();
  const remake = (v: unknown): unknown => {
    if (typeof v !== 'object' || v === null || ArrayBuffer.isView(v)) return v;
    const known = made.get(v);
    if (known) return known;
    if (Array.isArray(v)) {
      made.set(v, v);
      for (let i = 0; i < v.length; i++) if (typeof v[i] === 'object') v[i] = remake(v[i]);
      return v;
    }
    if (v instanceof Map) {
      made.set(v, v);
      for (const [k, o] of v) if (typeof o === 'object') v.set(k, remake(o));
      return v;
    }
    if (!plain(v)) return v;
    const keys = Object.keys(v);
    const mold = keys.length > 3 && molds.get(keys.join());
    const o: Fields = mold ? { ...mold } : v;
    made.set(v, o);
    for (const k of keys) {
      const x = v[k];
      o[k] = typeof x === 'string' ? word(x) : remake(x);
    }
    return o;
  };
  for (const part of [s.world, s.fauna, s.stirpe, s.paura, s.frutti, s.salute, s.mente, s.cronaca]) if (part) for (const k of Object.keys(part)) part[k] = remake(part[k]);
}

export function restore(s: Saved): World {
  if (!s || s.ecosim !== SAVE || typeof s.code !== 'string' || !s.code || s.code.length > 40 || !Number.isInteger(s.rng)) throw new Error('Questo non è un salvataggio leggibile');
  // I prati della prima edizione non dicono la loro misura: è 1.
  const scale = Number(s.world?.scale ?? 1);
  if (!EDIZIONI.includes(scale)) throw new Error('Salvataggio non valido: misure');
  const w = new World(s.code, scale);
  const cells = w.pond.length;
  const empty = Object.fromEntries(Object.keys(w.history[0]).map((k) => [k, 0])) as Counts;
  const { heads } = w as unknown as { heads: Int32Array };
  const { fauna, stirpe, rng } = w;
  recast(s, w);
  const world = { ...s.world };
  for (const k of ['code', 'rng', 'fauna', 'stirpe', 'terra', 'acqua', 'pondAt', 'baseSoil', 'patch', 'scale', 'actor', 'clima', 'cronaca']) delete world[k];
  for (const k of ['time', 'tick', 'plants', 'animals', 'nests', 'trees', 'ponds', 'nextId']) if (!Object.hasOwn(world, k)) throw new Error(`Salvataggio incompleto: ${k}`);
  overlay(w, world, 'prato');
  overlay(fauna, Object.fromEntries(Object.entries(s.fauna ?? {}).filter(([k]) => k !== 'w')), 'fauna');
  const { forme, ...kin } = s.stirpe;
  overlay(stirpe, kin, 'stirpe');
  if (forme) overlay(stirpe.forme, forme as Fields, 'forme');
  for (const k of ['paura', 'frutti', 'salute', 'mente', 'cronaca'] as const) if (s[k]) overlay(w[k], s[k], k);
  if (s.griglie) {
    stendi(s.griglie.shade, w.shade);
    stendi(s.griglie.trail, w.paura.trail);
  }
  w.gather();
  rng.state = s.rng;
  climateGenes(w);
  for (const a of [...w.animals, ...fauna.away]) for (const [k, v] of Object.entries(unmarked())) if (!Object.hasOwn(a, k)) (a as unknown as Fields)[k] = v;
  // Le case dei prati salvati prima erano già finite.
  for (const d of fauna.dens) for (const [k, v] of Object.entries(nuovaCasa(d.id, d.kind, d.x, d.y, d.z, d.tree))) if (!Object.hasOwn(d, k)) (d as unknown as Fields)[k] = v;
  for (const t of w.trees) t.nuts ??= 0;
  for (const n of w.nests) n.mites ??= 0;
  // I prati salvati prima dei pesci hanno acque vuote: si popolano adesso.
  const past = w.history[0] ?? empty;
  if (Object.keys(empty).some((k) => !Object.hasOwn(past, k))) w.history = w.history.map((c) => ({ ...empty, ...c }));
  if (!Object.hasOwn(world, 'algae')) w.fillWaters();
  // Lo stesso per chi è arrivato dopo, in grotte, monti, bosco e terra arida.
  if (!Object.hasOwn(past, 'camoscio')) {
    stockHoppers(w, w.season < 3 ? 260 : 0);
    fauna.populate(NEWCOMERS);
  }
  if (!Object.hasOwn(past, 'cinghiale')) fauna.populate(LATECOMERS);
  w.frutti.stamp(w, true);

  const ok = (test: boolean, what: string): void => {
    if (!test) throw new Error(`Salvataggio non valido: ${what}`);
  };
  const spot = (p: { x: number; y: number }): boolean => p.x >= 0 && p.y >= 0 && p.x < W && p.y < H;
  for (const a of [w.pond, w.baseMoist, w.wet, w.soil, w.shade]) ok(a.length === cells, 'terreno');
  ok((w as unknown as { heads: Int32Array }).heads.length === heads.length, 'griglia');
  const zones = w.paura.cols * w.paura.rows;
  ok([w.paura.danger, w.paura.grass, w.salute.ticks].every((g) => g.length === zones) && w.paura.trail.length === w.paura.wide * Math.ceil(H / TRACK), 'territorio');
  ok(w.frutti.bushes.every((b) => spot(b) && !!BUSHES[b.sp]) && w.frutti.funghi.every(spot), 'cespugli');
  ok(w.animals.every((a) => !a.ill || Object.hasOwn(MALADIES, a.ill.of)), 'malattie');
  ok(w.snows.length === BANDS, 'neve');
  ok(fauna.legna.length === zoneLegna(), 'legna');
  ok(w.levels.length === 8 && w.algae.length === 8 && w.algae.every(Number.isFinite) && w.flows.length === 3 && w.brims.length === 3 && w.ponds.length < 8 && [...w.levels, ...w.flows, w.aquifer].every(Number.isFinite), 'acqua');
  ok(Number.isFinite(w.time) && Number.isInteger(w.tick), 'tempo');
  ok(w.ponds.length > 0 && w.trees.length > 0 && w.trees.every(spot), 'bosco');
  ok(w.animals.every((a) => spot(a) && Object.hasOwn(ANIMALS, a.kind) && typeof a.name === 'string' && TRAITS.every((t) => Number.isFinite(a.genes[t]))), 'animali');
  ok(w.plants.every((p) => spot(p) && !!FLOWERS[p.sp]), 'fiori');
  ok(w.nests.every((n) => spot(n) && (n.type === 'alveare' || n.type === 'formicaio')), 'nidi');
  return w;
}

// ------------------------------------------------------------------- file

/** Un grafo di oggetti in JSON: ogni oggetto è una riga, i riferimenti sono numeri di riga. */
type Cell = number | string | boolean | null | [string | number];
type Row = ['o', string[], Cell[]] | ['a', Cell[]] | ['m', Cell[]] | ['s', Cell[]] | ['f' | 'i', string];

function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
function fromBase64(s: string): ArrayBuffer {
  const t = atob(s);
  const b = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  return b.buffer;
}

export function pack(s: Saved): string {
  const rows: Row[] = [];
  const seen = new Map<object, number>();
  const cell = (v: unknown): Cell => {
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : [Object.is(v, -0) ? '-0' : String(v)];
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (v === undefined) return ['undefined'];
    if (typeof v !== 'object') throw new Error(`Non so salvare ${typeof v}`);
    let id = seen.get(v);
    if (id === undefined) {
      id = rows.length;
      seen.set(v, id);
      rows.push(['a', []]);
      if (Array.isArray(v)) rows[id] = ['a', v.map(cell)];
      else if (v instanceof Map) rows[id] = ['m', [...v].flat(1).map(cell)];
      else if (v instanceof Set) rows[id] = ['s', [...v].map(cell)];
      else if (v instanceof Float32Array || v instanceof Int32Array) rows[id] = [v instanceof Float32Array ? 'f' : 'i', toBase64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))];
      else if (Object.getPrototypeOf(v) === Object.prototype) rows[id] = ['o', Object.keys(v), Object.values(v).map(cell)];
      else throw new Error(`Non so salvare ${tag(v)}`);
    }
    return [id];
  };
  cell(s);
  return JSON.stringify(rows);
}

export function unpack(text: string): Saved {
  const rows = JSON.parse(text) as Row[];
  if (!Array.isArray(rows) || rows[0]?.[0] !== 'o') throw new Error('Questo non è un prato di EcoSim');
  const made = rows.map((r) => {
    switch (r[0]) {
      case 'o': return {} as Fields;
      case 'a': return [];
      case 'm': return new Map();
      case 's': return new Set();
      case 'f': return new Float32Array(fromBase64(r[1]));
      case 'i': return new Int32Array(fromBase64(r[1]));
      default: throw new Error('Il file è rovinato');
    }
  });
  const value = (c: Cell): unknown => {
    if (!Array.isArray(c)) return c;
    const k = c[0];
    if (k === 'undefined') return undefined;
    if (typeof k === 'string') return Number(k);
    if (!(k in made)) throw new Error('Il file è rovinato');
    return made[k];
  };
  rows.forEach((r, i) => {
    const t = made[i];
    if (r[0] === 'o') {
      r[1].forEach((key, j) => {
        if (key === '__proto__') throw new Error('Il file è rovinato');
        (t as Fields)[key] = value(r[2][j]);
      });
    } else if (r[0] === 'a') for (const c of r[1]) (t as unknown[]).push(value(c));
    else if (r[0] === 'm') for (let j = 0; j < r[1].length; j += 2) (t as Map<unknown, unknown>).set(value(r[1][j]), value(r[1][j + 1]));
    else if (r[0] === 's') for (const c of r[1]) (t as Set<unknown>).add(value(c));
  });
  return made[0] as unknown as Saved;
}
