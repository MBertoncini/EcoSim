import { expect, test } from 'vitest';
import { World, YEAR } from '../src/sim/world.ts';
import { run } from './helpers.ts';

test('il calabrone asiatico svuota l’alveare che attacca e muore in inverno', () => {
  // Tre mondi insieme: in uno solo il caso pesa troppo.
  let bees = 0;
  let hunted = 0;
  for (const code of ['vespa', 'alfa', 'beta']) {
    const a = new World(code);
    const b = new World(code);
    run(a, 60);
    run(b, 60);
    b.release('vespa', b.nests[0].x, b.nests[0].y);
    run(a, 200, () => (bees += a.nests[0].workers));
    run(b, 200, () => (hunted += b.nests[0].workers));
    run(b, YEAR / 2);
    expect(b.count('vespa')).toBe(0);
  }
  expect(hunted).toBeLessThan(bees * 0.85);
});
