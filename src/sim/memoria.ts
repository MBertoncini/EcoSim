import { ANIMALS, FLOWERS } from './species.ts';
import { H, W, World } from './world.ts';

/** Da aumentare quando un vecchio salvataggio non si può più leggere. */
export const SAVE = 2;

type Fields = Record<string, unknown>;
export interface Saved {
  ecosim: number;
  code: string;
  rng: number;
  world: Fields;
  fauna: Fields;
  stirpe: Fields;
}

/** Lo stato completo del mondo. Contiene riferimenti vivi: va clonato o impacchettato subito. */
export function snapshot(w: World): Saved {
  const { code, rng, fauna, stirpe, ...world } = w as unknown as Fields & { code: string; rng: { state: number }; fauna: Fields; stirpe: Fields };
  const { w: _, ...den } = fauna;
  return { ecosim: SAVE, code, rng: rng.state, world, fauna: den, stirpe: { ...stirpe } };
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

export function restore(s: Saved): World {
  if (!s || s.ecosim !== SAVE || typeof s.code !== 'string' || !s.code || s.code.length > 40 || !Number.isInteger(s.rng)) throw new Error('Questo non è un salvataggio leggibile');
  const w = new World(s.code);
  const cells = w.pond.length;
  const { heads } = w as unknown as { heads: Int32Array };
  const { fauna, stirpe, rng } = w;
  const world = { ...s.world };
  for (const k of ['code', 'rng', 'fauna', 'stirpe']) delete world[k];
  for (const k of ['time', 'tick', 'plants', 'animals', 'nests', 'trees', 'ponds', 'nextId']) if (!Object.hasOwn(world, k)) throw new Error(`Salvataggio incompleto: ${k}`);
  overlay(w, world, 'prato');
  overlay(fauna, Object.fromEntries(Object.entries(s.fauna ?? {}).filter(([k]) => k !== 'w')), 'fauna');
  overlay(stirpe, s.stirpe, 'stirpe');
  rng.state = s.rng;

  const ok = (test: boolean, what: string): void => {
    if (!test) throw new Error(`Salvataggio non valido: ${what}`);
  };
  const spot = (p: { x: number; y: number }): boolean => p.x >= 0 && p.y >= 0 && p.x < W && p.y < H;
  for (const a of [w.pond, w.baseMoist, w.wet, w.soil, w.shade]) ok(a.length === cells, 'terreno');
  ok((w as unknown as { heads: Int32Array }).heads.length === heads.length, 'griglia');
  ok(Number.isFinite(w.time) && Number.isInteger(w.tick), 'tempo');
  ok(w.ponds.length > 0 && w.trees.length > 0 && w.trees.every(spot), 'bosco');
  ok(w.animals.every((a) => spot(a) && Object.hasOwn(ANIMALS, a.kind) && typeof a.name === 'string' && Number.isFinite(a.genes.size)), 'animali');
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
