import { expect, test } from 'vitest';
import { misura } from './helpers.ts';

test('il calabrone asiatico svuota l’alveare che attacca e muore in inverno', async () => {
  // Tre mondi insieme: in uno solo il caso pesa troppo.
  let bees = 0;
  let hunted = 0;
  for (const r of await misura('calabrone', ['vespa', 'alfa', 'beta'])) {
    expect(r.left).toBe(0);
    bees += r.bees;
    hunted += r.hunted;
  }
  expect(hunted).toBeLessThan(bees * 0.85);
}, 300000);
