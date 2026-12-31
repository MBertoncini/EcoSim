import { describe, expect, test } from 'vitest';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { isAquatic, isFish } from '../src/sim/pesci.ts';
import { ANIMALS } from '../src/sim/species.ts';
import { DT, MONTH, World, YEAR } from '../src/sim/world.ts';
import { run } from './helpers.ts';

describe('vita acquatica', () => {
  // In un mondo solo le trote depongono da una a nove volte l'anno: se ne guardano tre insieme.
  test('le trote depongono, e lo fanno sulla ghiaia dei torrenti', () => {
    let trout = 0;
    let gravel = 0;
    for (const code of ['lenza', 'valle', 'orso']) {
      const w = new World(code);
      const lay = w.lay.bind(w);
      w.lay = (mum, x, y, z, plant) => {
        const e = lay(mum, x, y, z, plant);
        if (e.of === 'trota') {
          trout++;
          if (w.inStream(x, y)) gravel++;
        }
        return e;
      };
      for (let i = 0; i < (YEAR * 0.98) / DT; i++) w.step();
    }
    expect(trout).toBeGreaterThan(4);
    expect(gravel / trout).toBeGreaterThan(0.9);
  }, 900000);

  test('un anno nell’acqua: nessuno ne esce, si mangiano e depongono al posto giusto', () => {
    const w = new World('lenza');
    let wet = 0;
    let all = 0;
    let swarm = 0;
    const born = new Map<number, number>();
    let oldest = 0;
    for (let i = 0; i < (YEAR * 0.98) / DT; i++) {
      w.step();
      if (i % 10) continue;
      swarm = Math.max(swarm, w.count('effimera'));
      for (const a of w.animals) {
        if (a.kind === 'effimera') {
          if (!born.has(a.id)) born.set(a.id, w.time);
          oldest = Math.max(oldest, w.time - born.get(a.id)!);
        }
        if (!ANIMALS[a.kind].fins) continue;
        all++;
        if (w.isWater(a.x, a.y)) wet++;
      }
    }
    expect(wet / all).toBeGreaterThan(0.99);
    expect(swarm).toBeGreaterThan(20);
    // Le effimere adulte vivono poco più di un giorno.
    expect(oldest).toBeLessThan(MONTH * 2.5);
    for (const link of ['luccio>scardola', 'trota>larvetta', 'ninfa>girino']) expect(w.eaten.get(link) ?? 0, link).toBeGreaterThan(0);
    for (const k of ['uova_scardola', 'uova_libellula', 'uova_effimera', 'uova_gerride'] as const) expect(w.history.some((c) => c[k] > 0), k).toBe(true);
  });

  test('senza scardole le alghe riprendono il lago', () => {
    const algae = (fish: boolean): number => {
      const w = new World('verde');
      for (let t = 0; t < 17; t++) {
        // Dopo un po' ne tornerebbero altre con la corrente: si tolgono anche quelle.
        if (!fish) w.animals = w.animals.filter((a) => a.kind !== 'scardola' && a.of !== 'scardola');
        run(w, 10);
      }
      return w.algae[1] + w.algae[2] + w.algae[3];
    };
    expect(algae(false)).toBeGreaterThan(algae(true) * 1.15);
  });

  test('un prato salvato prima dei pesci si riapre con le acque popolate', () => {
    const w = new World('antico');
    run(w, 30);
    const s = unpack(pack(snapshot(w)));
    delete s.world.algae;
    s.world.animals = (s.world.animals as World['animals']).filter((a) => !isAquatic(a.kind));
    for (const c of s.world.history as Record<string, number>[]) for (const k of Object.keys(c)) if (isAquatic(k as never)) delete c[k];
    const back = restore(s);
    expect(back.animals.filter((a) => isFish(a.kind)).length).toBeGreaterThan(100);
    expect(back.history.every((c) => c.scardola === 0 && Number.isFinite(c.fiori))).toBe(true);
    run(back, 20);
    expect(back.count('scardola')).toBeGreaterThan(80);
  });
});
