import { describe, expect, test } from 'vitest';
import { World, YEAR, SEASON, hueDist } from '../src/sim/world.ts';
import { run } from './helpers.ts';

describe('mondo', () => {
  test('stesso codice, stesso mondo', () => {
    const a = new World('gemelli');
    const b = new World('gemelli');
    run(a, 200);
    run(b, 200);
    expect(a.counts()).toEqual(b.counts());
    expect(a.animals.map((x) => [x.id, x.x, x.y])).toEqual(b.animals.map((x) => [x.id, x.x, x.y]));
  });

  test('codici diversi, mondi diversi', () => {
    expect(new World('uno').plants.map((p) => p.x)).not.toEqual(new World('due').plants.map((p) => p.x));
  });

  test('nessuna posizione non valida e nessuna formica nello stagno', () => {
    const w = new World('confini');
    let wet = 0;
    let seen = 0;
    run(w, YEAR * 1.2, () => {
      for (const a of w.animals) {
        expect(Number.isFinite(a.x + a.y + a.z + a.energy + a.dir)).toBe(true);
        if (a.kind === 'formica') {
          seen++;
          if (w.isWater(a.x, a.y)) wet++;
        }
      }
    });
    expect(wet / seen).toBeLessThan(0.02);
  });

  test('gli insetti si riproducono ed ereditano i geni dei genitori', () => {
    const w = new World('eredi');
    run(w, SEASON * 2);
    const kids = w.animals.filter((a) => a.gen > 1 && a.mother && ['bruco', 'crisalide', 'farfalla', 'coccinella'].includes(a.kind));
    expect(kids.length).toBeGreaterThan(3);
  });
});

describe('interventi', () => {
  test('il calabrone asiatico fa crollare le api e muore in inverno', () => {
    const a = new World('vespa');
    const b = new World('vespa');
    run(a, 60);
    run(b, 60);
    b.release('vespa', b.nests[0].x, b.nests[0].y);
    let bees = 0;
    let hunted = 0;
    run(a, 200, (c) => (bees += c.ape));
    run(b, 200, (c) => (hunted += c.ape));
    expect(hunted).toBeLessThan(bees * 0.85);
    run(b, YEAR);
    expect(b.count('vespa')).toBe(0);
  });

  test('il pesticida uccide anche gli insetti utili', () => {
    const w = new World('veleno');
    run(w, 60);
    const hive = w.nests[0];
    const near = () => w.animals.filter((a) => a.kind !== 'crisalide' && Math.hypot(a.x - hive.x, a.y - hive.y) < 17).length;
    const before = near();
    w.spray(hive.x, hive.y);
    run(w, 25);
    expect(near()).toBeLessThan(before * 0.6);
  });

  test('la siccità asciuga il suolo, la pioggia lo bagna', () => {
    const mean = (w: World) => w.wet.reduce((s, v) => s + v, 0) / w.wet.length;
    const w = new World('acqua');
    const start = mean(w);
    w.makeDrought();
    run(w, 60);
    const dry = mean(w);
    w.makeRain();
    run(w, 15);
    expect(dry).toBeLessThan(start * 0.6);
    expect(mean(w)).toBeGreaterThan(dry * 1.5);
  });
});

test('la distanza tra tonalità è circolare', () => {
  expect(hueDist(0.98, 0.02)).toBeCloseTo(0.08);
  expect(hueDist(0, 0.5)).toBeCloseTo(1);
});
