import { describe, expect, test } from 'vitest';
import { Rng } from '../src/sim/rng.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { CASA, Forma, MODELLI, type Nome } from '../src/paesaggio/tane.ts';

describe('forme delle tane', () => {
  test.each(Object.keys(MODELLI) as Nome[])('%s è una forma intera e leggera', (nome) => {
    const f = new Forma(new Rng(1));
    MODELLI[nome].fai(f);
    const vertici = f.p.length / 3;
    expect([...f.p, ...f.n, ...f.m].every(Number.isFinite)).toBe(true);
    expect(f.n.length).toBe(f.p.length);
    expect(f.m.length).toBe(f.p.length);
    expect(Math.max(...f.ix)).toBeLessThan(vertici);
    expect(f.ix.length / 3).toBeLessThan(12000);
    // La misura dichiarata serve a scartare chi è fuori vista: non può essere più piccola della forma.
    for (let i = 0; i < f.p.length; i += 3) expect(Math.hypot(f.p[i], f.p[i + 2])).toBeLessThan(MODELLI[nome].r * 1.25);
  });

  test('chi non ha una casa disegnata è chi non se la costruisce', () => {
    const senza = (Object.keys(VERT) as Beast[]).filter((k) => !CASA[k]);
    expect(senza.sort()).toEqual(['camoscio', 'cuculo', 'pipistrello']);
  });
});
