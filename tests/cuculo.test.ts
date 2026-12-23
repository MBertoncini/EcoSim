import { expect, test } from 'vitest';
import { DT, World, YEAR } from '../src/sim/world.ts';

test('il cuculo depone nei nidi degli altri', () => {
  let laid = 0;
  for (const code of ['gamma', 'delta']) {
    const w = new World(code);
    for (let i = 0; i < (YEAR * 0.36) / DT; i++) w.step();
    laid += w.fauna.cuckoo.laid;
  }
  expect(laid).toBeGreaterThan(0);
});
