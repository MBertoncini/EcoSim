import { expect, test } from 'vitest';
import { misura } from './helpers.ts';

test('le cince prendono soprattutto le farfalle che stonano con i fiori', async () => {
  let eaten = 0;
  let alive = 0;
  for (const m of await misura('colori', ['gamma', 'alfa', 'beta'])) {
    eaten += m.eaten;
    alive += m.alive;
  }
  expect(eaten).toBeGreaterThan(alive);
}, 300000);
