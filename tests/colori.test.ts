import { expect, test } from 'vitest';
import { World, YEAR } from '../src/sim/world.ts';
import { run } from './helpers.ts';

function mismatch(code: string) {
  const w = new World(code);
  run(w, 2 * YEAR);
  return w.stirpe.mismatch;
}

test('le cince prendono soprattutto le farfalle che stonano con i fiori', () => {
  let eaten = 0;
  let alive = 0;
  for (const m of ['gamma', 'alfa', 'beta'].map(mismatch)) {
    eaten += m.eaten / m.n;
    alive += m.alive / m.n;
  }
  expect(eaten).toBeGreaterThan(alive);
});
