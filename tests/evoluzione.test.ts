import { describe, expect, test } from 'vitest';
import { speciesOf } from '../src/sim/stirpe.ts';
import { DT, World, YEAR } from '../src/sim/world.ts';

function grow(code: string, years: number): World {
  const w = new World(code);
  for (let i = 0; i < (years * YEAR) / DT; i++) w.step();
  return w;
}

describe('evoluzione', () => {
  const w = grow('gamma', 2);
  const s = w.stirpe;
  const kin = [...s.kin.values()];

  test('ogni parentela è scritta da entrambe le parti', () => {
    const born = kin.filter((k) => k.motherId);
    expect(born.length).toBeGreaterThan(100);
    for (const k of born) {
      const mum = s.kin.get(k.motherId)!;
      const dad = s.kin.get(k.fatherId)!;
      expect(mum.female, k.kind).toBe(true);
      expect(dad.female, k.kind).toBe(false);
      expect(mum.kids).toContain(k.id);
      expect(dad.kids).toContain(k.id);
      expect(speciesOf(mum.kind)).toBe(speciesOf(k.kind));
      expect(speciesOf(dad.kind)).toBe(speciesOf(k.kind));
      expect(k.gen).toBe(Math.max(mum.gen, dad.gen) + 1);
    }
  });

  test('chi è in vita e chi è morto coincide con il prato', () => {
    const alive = new Set(w.animals.map((a) => a.id));
    for (const k of kin) expect(k.died < 0, `${k.name} ${k.kind} ${k.fate}`).toBe(alive.has(k.id));
    for (const k of kin) if (k.died >= 0) expect(k.fate).not.toBe('');
  });

  test('i conti dei discendenti tornano', () => {
    const id = s.founder(w, 'farfalla');
    const all = s.descendants(id);
    expect(all.total).toBeGreaterThan(s.kin.get(id)!.kids.length);
    expect(all.alive).toBeLessThanOrEqual(all.total);
    expect(all.alive).toBeGreaterThan(0);
  });

  test('la storia dei geni è ordinata, completa e di misura limitata', () => {
    for (const [kind, list] of s.series) {
      expect(list.length, kind).toBeLessThanOrEqual(480);
      list.forEach((p, i) => {
        if (i) expect(p.time).toBeGreaterThan(list[i - 1].time);
        for (const t of ['size', 'speed', 'sense'] as const) {
          expect(p[t][1]).toBeLessThanOrEqual(p[t][2]);
          expect(p[t][0]).toBeGreaterThan(0.5);
        }
        if (kind === 'farfalla') expect(p.hues!.reduce((a, b) => a + b, 0)).toBe(p.n);
      });
    }
  });

  test('le cince prendono soprattutto le farfalle che stonano con i fiori', () => {
    let eaten = 0;
    let alive = 0;
    for (const m of [s.mismatch, grow('alfa', 2).stirpe.mismatch, grow('beta', 2).stirpe.mismatch]) {
      eaten += m.eaten / m.n;
      alive += m.alive / m.n;
    }
    expect(eaten).toBeGreaterThan(alive);
  });
});
