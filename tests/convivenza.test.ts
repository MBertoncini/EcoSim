import { beforeAll, describe, expect, test } from 'vitest';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { DT, World, YEAR } from '../src/sim/world.ts';

/** Paura, frutti, malattie e vita sociale, in un mondo vissuto fino all'autunno del primo anno. */
describe('convivenza', () => {
  const w = new World('convivenza');
  beforeAll(() => {
    for (let i = 0; i < (YEAR * 0.62) / DT; i++) w.step();
  });

  test('chi cammina lascia sentieri, ma non dappertutto', () => {
    const worn = w.paura.trail.filter((v) => v > 0.2).length;
    expect(worn).toBeGreaterThan(300);
    expect(worn).toBeLessThan(w.paura.trail.length * 0.1);
  });

  test('gli inseguimenti lasciano paura, e più spesso la preda scappa', () => {
    expect(Math.max(...w.paura.danger)).toBeGreaterThan(0.2);
    expect(w.paura.catches).toBeGreaterThan(5);
    expect(w.paura.escapes).toBeGreaterThan(w.paura.catches);
  });

  test('nel folto una preda si vede meno che allo scoperto, e ferma meno che in corsa', () => {
    const [fox, hare] = ['volpe', 'lepre'].map((k) => w.animals.find((a) => a.kind === k)!);
    const spots = w.trees.filter((t) => t.state === 'vivo').map((t) => ({ x: t.x, y: t.y, c: w.paura.cover(w, t.x, t.y) }));
    const thick = spots.reduce((a, b) => (b.c > a.c ? b : a));
    let open = { x: 0, y: 0, c: 9 };
    for (let x = 20; x < 2000; x += 40) for (let y = 20; y < 1300; y += 40) if (!w.isWater(x, y) && w.paura.cover(w, x, y) < open.c) open = { x, y, c: w.paura.cover(w, x, y) };
    const seen = (at: { x: number; y: number }, moving: boolean): number => w.paura.shows(w, fox, { ...hare, x: at.x, y: at.y, z: 0, moving, state: 'bruca' });
    expect(seen(thick, true)).toBeLessThan(seen(open, true) * 0.7);
    expect(seen(open, false)).toBeLessThan(seen(open, true));
  });

  test('i cespugli fruttificano e gli animali ne portano i semi', () => {
    expect(w.frutti.bushes.some((b) => b.fruit > 0.1)).toBe(true);
    expect(w.frutti.sown).toBeGreaterThan(5);
  });

  test('chi guarisce dal vaiolo non si riammala', () => {
    const tit = w.animals.find((a) => a.kind === 'cinciallegra' && !a.ill && !a.scars)!;
    for (let i = 0; i < 40 && !tit.ill; i++) w.salute.infect(w, tit, 'vaiolo');
    expect(tit.ill?.of).toBe('vaiolo');
    w.salute.heal(w, tit);
    for (let i = 0; i < 40; i++) expect(w.salute.infect(w, tit, 'vaiolo')).toBe(false);
  });

  test('un prato salvato prima di queste novità si apre e le riceve', () => {
    const old = unpack(pack(snapshot(w)));
    for (const k of ['paura', 'frutti', 'salute'] as const) delete old[k];
    for (const a of old.world.animals as { genes: Record<string, number>; story?: unknown }[]) {
      delete a.genes.immune;
      delete a.genes.bold;
      delete a.story;
    }
    const again = restore(old);
    expect(again.frutti.bushes.length).toBeGreaterThan(100);
    expect(again.animals.every((a) => Number.isFinite(a.genes.immune) && Number.isFinite(a.genes.bold))).toBe(true);
    for (let i = 0; i < 100; i++) again.step();
  });
});
