import { describe, expect, test } from 'vitest';
import { dependent, haSete, isBeast } from '../src/sim/fauna.ts';
import type { Beast } from '../src/sim/species.ts';
import { DT, World, hidden, type Animal } from '../src/sim/world.ts';
import { run } from './helpers.ts';

const steps = (w: World, seconds: number, each: () => void): void => {
  for (let i = 0; i < seconds / DT; i++) {
    w.step();
    each();
  }
};
const far = (a: Animal, b: Animal): number => Math.hypot(a.x - b.x, a.y - b.y);
/** Per ogni rana, quanto è lontana la più vicina. */
const apart = (w: World): number[] => {
  const all = w.animals.filter((a) => a.kind === 'rana' && !a.partner);
  return all.map((a) => Math.min(...all.map((b) => (a === b ? Infinity : far(a, b))))).sort((p, q) => p - q);
};

describe('spazio', () => {
  test('le rane si dividono le rive invece di ammucchiarsi', () => {
    const w = new World('gracidio');
    run(w, 80);
    const d = apart(w);
    expect(d.length).toBeGreaterThan(30);
    expect(d[d.length >> 1]).toBeGreaterThan(7);
    expect(d.filter((v) => v < 3).length / d.length).toBeLessThan(0.15);
    // E non tutte nello stesso stagno.
    const ponds = new Set(w.animals.filter((a) => a.kind === 'rana').map((a) => w.basin(a.x, a.y).index));
    expect(ponds.size).toBeGreaterThan(3);
  });

  test('una rana si tuffa quando le arriva addosso un animale grosso', () => {
    const w = new World('tuffo');
    const spot = w.bank(0, 0.4, 0.6)!;
    const frog = w.addAnimal('rana', ...spot, w.freshGenes());
    frog.tx = frog.x;
    frog.ty = frog.y;
    const deer = w.addAnimal('capriolo', frog.x + 7, frog.y + 2, w.freshGenes());
    deer.age = 300;
    const seen = new Set<string>();
    steps(w, 4, () => {
      seen.add(frog.state);
      w.go(deer, frog.x + 2, frog.y, 0, 5);
    });
    expect([...seen].some((s) => s === 'si tuffa in acqua' || s === 'sta sott’acqua')).toBe(true);
  });

  test('chi arriva assetato insieme agli altri beve in un posto suo', () => {
    const w = new World('abbeverata');
    const [x, y] = w.bank(0, 0.6, 30)!;
    const herd = Array.from({ length: 6 }, (_, i) => {
      const a = w.addAnimal('capriolo', x + i * 0.5, y, w.freshGenes());
      a.age = 300;
      a.energy = 0.9;
      a.thirst = 0.95;
      return a;
    });
    const drank = new Set<number>();
    let close = Infinity;
    steps(w, 40, () => {
      const now = herd.filter((a) => a.state === 'beve');
      for (const a of now) {
        drank.add(a.id);
        expect(w.edge(a.x, a.y, a.dir)).not.toBeNull();
        for (const b of now) if (a !== b) close = Math.min(close, far(a, b));
      }
    });
    expect(drank.size).toBeGreaterThan(3);
    expect(close).toBeGreaterThan(2.5);
  });
});

describe('sete', () => {
  test('la conoscono mammiferi e uccelli, non topi e rettili', () => {
    for (const k of ['lepre', 'camoscio', 'riccio', 'marmotta', 'scoiattolo', 'cinciallegra', 'corvo', 'aquila', 'rondine', 'lupo'] as const) expect(haSete(k), k).toBe(true);
    for (const k of ['topo', 'lucertola', 'vipera', 'rana', 'ape', 'trota'] as const) expect(haSete(k), k).toBe(false);
  });

  test('sale col tempo, e anche le nuove specie vanno a bere', () => {
    const w = new World('sorso');
    run(w, 20);
    const kinds: Beast[] = ['lepre', 'camoscio', 'scoiattolo', 'cinciallegra', 'corvo', 'rondine'];
    const dry = w.animals.filter((a) => isBeast(a) && kinds.includes(a.kind) && !dependent(a));
    for (const a of dry) {
      a.thirst = 0.9;
      a.energy = Math.max(a.energy, 0.7);
    }
    const drank = new Set<string>();
    const before = new Map(dry.map((a) => [a.id, a.thirst]));
    let rose = 0;
    steps(w, 70, () => {
      w.rain = 0;
      for (const a of dry) {
        if (a.thirst > before.get(a.id)!) rose++;
        before.set(a.id, a.thirst);
        if (a.state.startsWith('beve')) drank.add(a.kind);
      }
    });
    expect(rose).toBeGreaterThan(50);
    for (const k of kinds) expect(drank, k).toContain(k);
    const eased = dry.filter((a) => !a.dead && a.thirst < 0.6).length;
    expect(eased / dry.length).toBeGreaterThan(0.4);
  });

  test('chi non trova acqua ne muore', () => {
    const w = new World('arsura');
    const a = w.animals.find((o) => o.kind === 'capriolo' && !hidden(o))!;
    a.thirst = 1.3;
    a.energy = 0.05;
    steps(w, 12, () => {
      if (!a.dead) a.thirst = Math.max(a.thirst, 1.29);
    });
    expect(a.dead).toBe(true);
    expect(a.state).toBe('sete');
  });
});
