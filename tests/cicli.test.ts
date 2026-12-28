import { describe, expect, test } from 'vitest';
import { DT, World, YEAR, type Animal } from '../src/sim/world.ts';

/** Segue ogni individuo e annota i cambi di stadio e le cause di morte. */
function observe(code: string, seconds: number) {
  const w = new World(code);
  const stage = new Map<Animal, string>();
  const changes = new Set<string>();
  const born: Animal[] = [];
  const dead: Animal[] = [];
  const known = new Map<number, Animal>(w.animals.map((a) => [a.id, a]));
  for (const a of w.animals) stage.set(a, a.kind);
  for (let i = 0; i < seconds / DT; i++) {
    const before = w.animals;
    w.step();
    for (const a of before) if (a.dead) dead.push(a);
    for (const a of w.animals) {
      const was = stage.get(a);
      if (was === a.kind) continue;
      if (was) changes.add(`${was}>${a.kind}`);
      else {
        born.push(a);
        known.set(a.id, a);
      }
      stage.set(a, a.kind);
    }
  }
  return { w, changes, born, dead, known };
}

describe('cicli vitali', () => {
  const { w, changes, born, dead, known } = observe('gamma', YEAR * 2);

  test('la metamorfosi attraversa ogni stadio, nell’ordine giusto', () => {
    expect([...changes].sort()).toEqual(['bruco>crisalide', 'crisalide>farfalla', 'girino>rana', 'larva>pupa', 'larvetta>effimera', 'ninfa>libellula', 'pupa>coccinella']);
  });

  test('i piccoli nascono solo da uova, deposte da una madre fecondata da un padre', () => {
    const young = born.filter((a) => ['bruco', 'larva', 'girino'].includes(a.kind) || (a.gen > 1 && a.kind !== 'ape' && a.kind !== 'formica' && a.kind !== 'fuco' && a.kind !== 'regina'));
    expect(young.length).toBeGreaterThan(50);
    for (const a of young) {
      expect(a.father, a.kind).not.toBe('');
      const mum = known.get(a.motherId);
      expect(mum?.female).toBe(true);
    }
    for (const of of ['farfalla', 'coccinella', 'ragno', 'rana']) expect(born.some((a) => a.of === of), of).toBe(true);
  });

  test('i fuchi sono maschi senza padre e non passano l’inverno', () => {
    const drones = born.filter((a) => a.kind === 'fuco');
    expect(drones.length).toBeGreaterThan(0);
    for (const d of drones) expect([d.female, d.father]).toEqual([false, '']);
    expect(w.season === 0 || w.count('fuco') === 0).toBe(true);
  });

  test('chi è predato ha un predatore, e ogni cattura è contata', () => {
    const eaten = dead.filter((a) => a.state === 'predato');
    expect(eaten.length).toBeGreaterThan(20);
    for (const a of eaten) expect(a.killer).not.toBeNull();
    const total = [...w.eaten].filter(([k]) => !k.endsWith('>afidi') && !k.startsWith('formica>uova')).reduce((s, [, n]) => s + n, 0);
    expect(total).toBe(eaten.filter((a) => !(a.kind === 'uovo' && a.killer === 'formica')).length);
  });
});

test('una colonia che perde la regina ne alleva un’altra e la fa fecondare in volo', () => {
  // Il volo può finire male: misurato su dodici prati (r1-r12), riesce in dieci: non in r4 e r8. Qui conta come va quando riesce.
  const w = new World('r5');
  for (let i = 0; i < 20 / DT; i++) w.step();
  const hive = w.nests[0];
  const old = hive.queen!.name;
  expect(hive.brood.length).toBeGreaterThan(0);
  hive.queen = null;
  for (let i = 0; i < 200 / DT && !hive.queen; i++) w.step();
  expect(hive.queen).not.toBeNull();
  expect(hive.queen!.name).not.toBe(old);
});
