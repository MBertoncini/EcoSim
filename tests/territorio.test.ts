import { describe, expect, test } from 'vitest';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { TREELINE, type Biome } from '../src/sim/terra.ts';
import { DT, H, W, World, YEAR } from '../src/sim/world.ts';
import { misura } from './helpers.ts';

const top = (w: World): [number, number] => {
  let best = 0;
  w.terra.height.forEach((v, k) => {
    if (v > w.terra.height[best]) best = k;
  });
  return [(best % (W / 2)) * 2 + 1, Math.floor(best / (W / 2)) * 2 + 1];
};

describe('territorio', () => {
  test('ogni prato ha tutti gli ambienti', () => {
    for (const code of ['uno', 'due', 'tre', 'quattro']) {
      const w = new World(code);
      const seen: Record<Biome, number> = { prato: 0, bosco: 0, arido: 0, pascolo: 0, roccia: 0, carso: 0 };
      for (let y = 10; y < H; y += 20) for (let x = 10; x < W; x += 20) seen[w.biome(x, y)]++;
      const all = Object.values(seen).reduce((a, b) => a + b);
      for (const [name, n] of Object.entries(seen)) expect(n / all, `${name} in «${code}»`).toBeGreaterThan(0.02);
      expect(seen.prato / all).toBeGreaterThan(0.3);
      expect(seen.bosco / all).toBeGreaterThan(0.15);
    }
  });

  test('salendo fa più freddo, e la terra arida è calda di giorno', () => {
    const w = new World('quota');
    const [x, y] = top(w);
    expect(w.tempAt(x, y)).toBeLessThan(w.temp - 10);
    const k = w.terra.arid.findIndex((v) => v > 0.95);
    w.light = 1;
    expect(w.tempAt((k % (W / 2)) * 2 + 1, Math.floor(k / (W / 2)) * 2 + 1)).toBeGreaterThan(w.temp + 2);
  });

  test('ogni specie sta nel suo clima', () => {
    const w = new World('clima');
    for (let i = 0; i < YEAR / DT; i++) w.step();
    const { heat, height, arid } = w.terra;
    const of = (sp: number): number[] => w.plants.filter((p) => p.sp === sp).map((p) => w.cell(p.x, p.y));
    expect(of(6).length).toBeGreaterThan(20);
    expect(of(7).length).toBeGreaterThan(20);
    expect(of(6).every((k) => heat[k] <= -4)).toBe(true);
    expect(of(7).every((k) => arid[k] > 0.2)).toBe(true);
    // Sopra il limite degli alberi il bosco non sale.
    const born = w.trees.filter((t) => height[w.cell(t.x, t.y)] > TREELINE + 0.06);
    expect(born.length).toBe(0);
  });

  test('la neve scende con l’inverno e in estate resta solo in alto', () => {
    const w = new World('neve');
    let summer = 0;
    let deep = 0;
    for (let i = 0; i < YEAR / DT; i++) {
      w.step();
      // Mai meno neve in alto che in basso, a parte differenze minime.
      if (i % 50 === 0) for (let b = 1; b < w.snows.length; b++) expect(w.snows[b]).toBeGreaterThanOrEqual(w.snows[b - 1] - 0.02);
      if (w.yearPhase > 0.4 && w.yearPhase < 0.45) summer = Math.max(summer, w.snows[1]);
      if (w.season === 3) deep = Math.max(deep, w.snows[4]);
    }
    expect(summer).toBeLessThan(0.05);
    expect(deep).toBeGreaterThan(0.5);
  });

  test('i caprioli salgono in quota d’estate e svernano a valle', async () => {
    let [up, down, summer, winter] = [0, 0, 0, 0];
    for (const r of await misura('transumanza', ['transumanza', 'alfa'])) {
      up += r.up;
      down += r.down;
      summer += r.summer;
      winter += r.winter;
    }
    console.log('caprioli in quota', { estate: up / summer, inverno: down / winter });
    expect(up / summer).toBeGreaterThan((down / winter) * 1.5);
  }, 900000);

  test('il rilievo non si salva: rinasce uguale dal codice', () => {
    const w = new World('carta');
    const s = snapshot(w);
    expect(s.world.terra).toBeUndefined();
    const again = restore(unpack(pack(s)));
    expect(again.terra).toEqual(w.terra);
    expect(again.shade).toEqual(w.shade);
    // Suolo e umidità cambiano ovunque e si salvano per intero: crescono con la terra. Su disco poi si comprime.
    expect(pack(snapshot(again)).length).toBeLessThan(70_000_000);
  });
});
