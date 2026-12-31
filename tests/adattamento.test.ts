import { describe, expect, test } from 'vitest';
import { Forme } from '../src/sim/forme.ts';
import { attraction, clashing, frost, parched, toll, upkeep } from '../src/sim/geni.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { Rng } from '../src/sim/rng.ts';
import { TRAITS } from '../src/sim/stirpe.ts';
import { DT, World, YEAR, type Genes } from '../src/sim/world.ts';

const typical: Genes = { hue: 0, size: 1, speed: 1, sense: 1, cold: 1, dry: 1, immune: 1, bold: 1, mind: 1, firm: 1, idle: 1 };
const g = (change: Partial<Genes>): Genes => ({ ...typical, ...change });

describe('costo dei geni', () => {
  test('ogni gene più forte consuma di più, e un animale tipico consuma quanto prima', () => {
    expect(upkeep('farfalla', typical)).toBe(1);
    // L'audacia non pesa sul corpo: si paga quando il predatore è più svelto.
    for (const t of TRAITS) if (t !== 'bold' && t !== 'firm' && t !== 'idle') expect(upkeep('lepre', g({ [t]: 1.3 })), t).toBeGreaterThan(1.03);
    // In acqua gelo e siccità non contano, quindi non costano.
    expect(upkeep('trota', g({ cold: 1.4, dry: 1.4 }))).toBe(1);
  });

  test('chi è adatto a un posto lì spende meno, ma altrove paga', () => {
    const [plain, furry, frugal] = [typical, g({ cold: 1.35 }), g({ dry: 1.35 })];
    expect(toll('topo', furry, -14, 0, true)).toBeLessThan(toll('topo', plain, -14, 0, true));
    expect(toll('topo', furry, 27, 0, true)).toBeGreaterThan(toll('topo', plain, 27, 0, true));
    expect(toll('farfalla', frugal, 20, 0.7, false)).toBeLessThan(toll('farfalla', plain, 20, 0.7, false));
    expect(toll('farfalla', frugal, 20, 0, false)).toBeGreaterThan(toll('farfalla', plain, 20, 0, false));
    expect(frost(furry, -8)).toBeLessThan(frost(plain, -8));
    expect(parched('vipera', plain, 0.6)).toBe(0);
  });

  test('ci si cerca tra simili, e i figli di genitori troppo diversi spesso non nascono', () => {
    const [cold, dry] = [g({ cold: 1.35, dry: 0.85 }), g({ cold: 0.8, dry: 1.3 })];
    expect(attraction('farfalla', cold, cold, false)).toBe(1);
    expect(attraction('farfalla', cold, dry, false)).toBeLessThan(0.05);
    expect(clashing('farfalla', cold, cold)).toBe(0);
    expect(clashing('farfalla', cold, dry)).toBeGreaterThan(0.4);
  });
});

describe('nascita delle specie', () => {
  const r = new Rng(7);
  type Group = { genes: Genes }[];
  const cloud = (n: number, cold: number, dry: number, sd = 0.06): Group => Array.from({ length: n }, () => ({ genes: g({ cold: cold + r.gauss() * sd, dry: dry + r.gauss() * sd }) }));
  const watch = (f: Forme, make: () => { piano: Group; monti?: Group; arido?: Group }, times: number, from = 0): string => {
    const news: string[] = [];
    for (let i = 0; i < times; i++) f.check('farfalla', { monti: [], arido: [], ...make() }, from + i * 20, (t) => news.push(t));
    return news.join(' ');
  };
  const split = () => ({ piano: cloud(90, 1, 1), monti: cloud(30, 1.35, 1) });

  test('una popolazione varia ma uguale dappertutto resta una specie sola', () => {
    const f = new Forme();
    expect(watch(f, () => ({ piano: cloud(200, 1, 1, 0.12), monti: cloud(20, 1.05, 1, 0.12), arido: cloud(20, 1, 1.05, 0.12) }), 80)).toBe('');
    expect(f.of('farfalla')).toEqual([]);
  });

  test('due popolazioni diverse sono varietà, e specie solo se non si accoppiano più tra loro', () => {
    const f = new Forme();
    expect(watch(f, split, 30)).toContain('varietà «dei monti»');
    expect(f.of('farfalla').length).toBe(2);
    const [a, b] = [typical, g({ cold: 1.35 })];
    const court = (cross: number, make = split) => () => {
      for (let i = 0; i < 6; i++) f.mated('farfalla', a, r.chance(cross) ? b : a), f.mated('farfalla', b, r.chance(cross) ? a : b);
      return make();
    };
    watch(f, court(0.5), 60, 600);
    expect(f.of('farfalla').every((o) => o.split < 0)).toBe(true);
    // Nemmeno se non si accoppiano, finché ci sono tanti animali a metà strada.
    watch(f, court(0, () => ({ piano: [...cloud(90, 1, 1), ...cloud(60, 1.175, 1, 0.02)], monti: cloud(30, 1.35, 1) })), 120, 1800);
    expect(f.of('farfalla').every((o) => o.split < 0)).toBe(true);
    // Una varietà vale solo nel suo clima, una specie ovunque vada.
    expect(f.member('farfalla', b, 'monti')!.zone).toBe('monti');
    expect(f.member('farfalla', b, 'piano')!.zone).toBe('piano');
    expect(watch(f, court(0), 120, 4200)).toContain('Papilio monticola');
    expect(f.member('farfalla', b, 'piano')!.zone).toBe('monti');
  });

  test('quando d’inverno restano solo le uova la varietà non è estinta', () => {
    const f = new Forme();
    watch(f, split, 30);
    expect(watch(f, () => ({ piano: [] }), 40, 600)).toBe('');
    expect(f.of('farfalla').length).toBe(2);
  });

  test('chi si rimescola o sparisce viene tolto, e la sua fine resta scritta', () => {
    for (const [make, end] of [[() => ({ piano: cloud(90, 1, 1) }), 'estinta'], [() => ({ piano: cloud(90, 1, 1), monti: cloud(30, 1.03, 1) }), 'rimescolata']] as const) {
      const f = new Forme();
      watch(f, split, 30);
      expect(watch(f, make, 40, 600)).toContain(end);
      expect(f.of('farfalla')).toEqual([]);
      expect(f.all.map((o) => o.end)).toEqual([end]);
    }
  });
});

test('un prato salvato prima dei geni del clima li riceve e continua', () => {
  const w = new World('antico');
  for (let i = 0; i < (YEAR * 0.3) / DT; i++) w.step();
  const s = unpack(pack(snapshot(w)));
  const seen = new Set<object>();
  const strip = (v: unknown): void => {
    if (!v || typeof v !== 'object' || ArrayBuffer.isView(v) || seen.has(v)) return;
    seen.add(v);
    if (v instanceof Map || v instanceof Set) for (const x of v) strip(x);
    else {
      const o = v as Record<string, unknown>;
      if ('cold' in o && 'dry' in o) delete o.cold, delete o.dry;
      Object.values(o).forEach(strip);
    }
  };
  strip(s);
  delete s.stirpe.forme;
  const old = restore(s);
  for (const a of old.animals) for (const t of TRAITS) expect(Number.isFinite(a.genes[t]), `${a.kind} ${t}`).toBe(true);
  for (let i = 0; i < 400; i++) old.step();
  expect(old.animals.length).toBeGreaterThan(500);
  expect(old.animals.every((a) => Number.isFinite(a.energy) && Number.isFinite(a.x))).toBe(true);
  for (const list of old.stirpe.series.values()) for (const p of list) expect(p.cold.every(Number.isFinite)).toBe(true);
}, 900000);
