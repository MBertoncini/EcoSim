import { describe, expect, it } from 'vitest';
import { isBeast } from '../src/sim/fauna.ts';
import { pack, restore, snapshot } from '../src/sim/memoria.ts';
import { Cronista, Specchio } from '../src/sim/specchio.ts';
import { World, type Animal } from '../src/sim/world.ts';

/** Le notizie passano da un core all'altro come copie, mai come oggetti in comune. */
function lontano(w: World, copia: World): { c: Cronista; passa: (n: number) => void } {
  const c = new Cronista(w);
  const s = new Specchio(copia);
  let vecchio: ArrayBuffer | undefined;
  return {
    c,
    passa: (n) => {
      for (let i = 0; i < n; i++) w.step();
      const q = c.racconta(vecchio);
      s.aggiorna(structuredClone(q));
      vecchio = q.dati;
    },
  };
}

const HOT = ['id', 'kind', 'x', 'y', 'z', 'dir', 'age', 'load', 'home', 'state', 'moving', 'female', 'dead'] as const;
const WARM = ['energy', 'timer', 'target', 'partner', 'rival', 'cargo', 'fear', 'breath', 'ferite', 'bocca', 'pasto', 'tail', 'ticks', 'clutch', 'meals', 'children', 'thirst', 'gen', 'name', 'mother', 'motherId'] as const;
const some = (a: Animal, keys: readonly (keyof Animal)[]): unknown[] => keys.map((k) => a[k]);

function uguali(w: World, m: World): void {
  expect([m.tick, m.time, m.rain, m.temp, m.light, m.act, m.season]).toEqual([w.tick, w.time, w.rain, w.temp, w.light, w.act, w.season]);
  expect(m.animals.map((a) => some(a, HOT))).toEqual(w.animals.map((a) => some(a, HOT)));
  const beasts = (o: World): unknown[] => o.animals.filter(isBeast).map((a) => [...some(a, WARM), a.ill, a.genes, a.recall?.m.what, a.errand?.why, a.story, a.memory.length]);
  expect(beasts(m)).toEqual(beasts(w));
  expect(m.plants.map((p) => [p.id, p.sp, p.x, p.y, p.hue])).toEqual(w.plants.map((p) => [p.id, p.sp, p.x, p.y, p.hue]));
  expect(m.corpses).toEqual(w.corpses);
  expect(m.trees.map((t) => t.id)).toEqual(w.trees.map((t) => t.id));
  expect(m.diary).toEqual(w.diary);
  expect(m.history).toEqual(w.history);
  expect([...m.levels, ...m.snows, ...m.algae]).toEqual([...w.levels, ...w.snows, ...w.algae]);
  expect([...m.stirpe.kin]).toEqual([...w.stirpe.kin]);
  expect([...m.stirpe.series]).toEqual([...w.stirpe.series]);
  expect(m.counts().lupo).toBe(w.counts().lupo);
  expect(m.sprays).toEqual(w.sprays);
}

describe('il prato su un altro core', () => {
  it('la copia segue il prato, passo dopo passo e di corsa', () => {
    const w = new World('ponte');
    const m = new World('ponte');
    const solo = new World('ponte');
    const { c, passa } = lontano(w, m);
    const lupo = m.animals.find((a) => a.kind === 'lupo')!;
    c.segui = lupo.id;
    let passi = 0;
    for (const n of [...new Array<number>(60).fill(1), ...new Array<number>(140).fill(3), 100, 1, 3]) {
      passa(n);
      passi += n;
    }
    uguali(w, m);
    if (!lupo.dead) expect(m.animal(lupo.id)).toBe(lupo);
    // Raccontare non cambia ciò che succede.
    for (let i = 0; i < passi; i++) solo.step();
    expect(pack(snapshot(w)) === pack(snapshot(solo))).toBe(true);
    // Dopo un giro completo anche suolo, piante e boschi sono gli stessi.
    for (let i = 0; i < 100; i++) passa(1);
    expect(m.trees).toEqual(w.trees);
    // Il suolo si racconta a turni: può restare indietro di un giro, che cambia pochissimo.
    expect(m.wet.every((v, k) => Math.abs(v - w.wet[k]) < 0.08)).toBe(true);
    expect(Math.max(...m.plants.map((p, i) => Math.abs(p.size - w.plants[i].size)))).toBeLessThan(0.08);
  });

  it('i comandi arrivano anche in pausa, e un prato salvato riparte uguale', () => {
    const a = new World('ponte-due');
    for (let i = 0; i < 300; i++) a.step();
    const w = restore(structuredClone(snapshot(a)));
    const m = restore(structuredClone(snapshot(a)));
    const { passa } = lontano(w, m);
    const spot = w.nests[0];
    const before = w.plants.length;
    for (let i = 0; i < 9 && w.plants.length === before; i++) w.sow(spot.x + 14 + i * 6, spot.y + 12);
    w.release('farfalla', spot.x, spot.y);
    w.spray(spot.x + 60, spot.y);
    w.makeRain();
    expect(w.plants.length).toBeGreaterThan(before);
    const px = m.animals.map((o) => o.px);
    passa(0);
    uguali(w, m);
    expect(m.animals.slice(0, px.length).map((o) => o.px)).toEqual(px);
    for (let i = 0; i < 250; i++) passa(3);
    uguali(w, m);
  });

  it('i migratori di ritorno riprendono il loro posto', () => {
    const w = new World('ponte-quattro');
    const m = new World('ponte-quattro');
    const { passa } = lontano(w, m);
    passa(3);
    const birds = w.animals.filter((a) => a.kind === 'rondine' && !a.dead).slice(0, 6);
    expect(birds.length).toBeGreaterThan(2);
    for (const a of birds) {
      a.gone = true;
      a.stay = w.time;
      a.timer = w.time + 2;
      w.fauna.away.push(a);
    }
    passa(3);
    const names = birds.map((a) => a.id);
    expect(names.some((id) => m.animal(id))).toBe(false);
    for (let i = 0; i < 40; i++) passa(3);
    expect(names.some((id) => m.animal(id))).toBe(true);
    uguali(w, m);
  });

  it('chi se ne va resta riconoscibile, e i ricordi sono sempre gli stessi oggetti', () => {
    const w = new World('ponte-tre');
    const m = new World('ponte-tre');
    const { passa } = lontano(w, m);
    const known = new Map(m.animals.map((a) => [a.id, a]));
    for (let i = 0; i < 200; i++) passa(3);
    const here = new Set(w.animals.map((a) => a.id));
    const gone = [...known.values()].filter((a) => !here.has(a.id));
    expect(gone.length).toBeGreaterThan(0);
    expect(gone.every((a) => (a.dead || a.gone) && m.animal(a.id) === undefined)).toBe(true);
    const wise = m.animals.filter((a) => a.memory.length);
    expect(wise.length).toBeGreaterThan(0);
    const was = wise.map((a) => a.memory[0]);
    for (let i = 0; i < 60; i++) passa(1);
    const kept = wise.filter((a, i) => a.memory.includes(was[i]));
    expect(kept.length).toBeGreaterThan(wise.length * 0.5);
    for (const a of m.animals) if (a.recall && a.memory.some((o) => o.what === a.recall!.m.what && o.born === a.recall!.m.born && o.who === a.recall!.m.who)) expect(a.memory).toContain(a.recall.m);
  });
});
