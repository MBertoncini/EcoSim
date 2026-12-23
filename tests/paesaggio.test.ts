import { describe, expect, test } from 'vitest';
import { DAY, DT, maxTrees, World, YEAR, hidden, type Animal } from '../src/sim/world.ts';
import { VERT, type Beast } from '../src/sim/species.ts';

/** Due anni di un prato, guardando migrazioni, carcasse, stagni e tane. */
function watch(code: string) {
  const w = new World(code);
  const feeders = new Set<string>();
  const months = { away: 0, homeWinter: 0, back: 0, bearsAwake: 0, bears: 0, reptiles: 0, reptilesOut: 0 };
  const first = new Set(w.animals.filter((a) => a.kind === 'rondine').map((a) => a.id));
  let carcasses = 0;
  let stray = 0;
  for (let i = 0; i < (YEAR * 2) / DT; i++) {
    w.step();
    if (i % 20) continue;
    if (w.corpses.some((c) => c.full > 0 && c.t < 3)) carcasses++;
    for (const a of w.animals) {
      if (a.state === 'mangia una carcassa') feeders.add(a.kind);
      if (a.home && a.kind in VERT && !w.fauna.den(a.home)) stray++;
    }
    const p = w.yearPhase;
    if (p > 0.84 && p < 0.98) {
      months.homeWinter += w.animals.filter((a) => VERT[a.kind as Beast]?.migrates).length;
      months.away = Math.max(months.away, w.fauna.away.length);
      for (const a of w.animals) {
        if (a.kind === 'orso' && a.age > VERT.orso.wean) {
          months.bears++;
          if (!hidden(a)) months.bearsAwake++;
        }
        if (a.kind === 'lucertola' || a.kind === 'biscia') {
          months.reptiles++;
          if (!hidden(a)) months.reptilesOut++;
        }
      }
    }
    if (w.time > YEAR && p > 0.1 && p < 0.3) months.back = Math.max(months.back, w.animals.filter((a) => first.has(a.id)).length);
  }
  return { w, feeders, months, carcasses, stray };
}

const c = watch('gamma');

describe('migratori, letargo, carcasse', () => {
  test('rondini e cicogne passano l’inverno in Africa, e tornano le stesse', () => {
    expect(c.months.homeWinter).toBe(0);
    expect(c.months.away).toBeGreaterThan(10);
    expect(c.months.back).toBeGreaterThan(0);
  });

  test('orsi e rettili passano l’inverno al riparo', () => {
    expect(c.months.bears).toBeGreaterThan(0);
    expect(c.months.bearsAwake / c.months.bears).toBeLessThan(0.1);
    expect(c.months.reptilesOut / c.months.reptiles).toBeLessThan(0.1);
  });

  test('una carcassa sfama più di una specie', () => {
    expect(c.carcasses).toBeGreaterThan(0);
    expect(c.feeders.size).toBeGreaterThan(1);
  });

  test('nessuno resta legato a una tana che non c’è più', () => {
    expect(c.stray).toBe(0);
  });
});

describe('alberi e stagni', () => {
  test('un albero caduto lascia un tronco e chi ci abitava trasloca', () => {
    const w = new World('caduta');
    for (let i = 0; i < (DAY * 3) / DT; i++) w.step();
    const den = w.fauna.dens.find((d) => d.tree && d.z > 3 && w.animals.some((a) => a.home === d.id))!;
    const tree = w.tree(den.tree)!;
    w['fell'](tree, true);
    expect(tree.state).toBe('tronco');
    expect(w.sturdy(tree)).toBe(false);
    expect(w.fauna.den(den.id)).toBeUndefined();
    expect(w.animals.filter((a) => !a.dead && a.home === den.id)).toEqual([]);
    const before = w.trees.length;
    for (let i = 0; i < (YEAR * 3) / DT / 100; i++) {
      w.time += 10;
      w['updateWood']();
    }
    expect(w.trees.includes(tree)).toBe(false);
    expect(before).toBeGreaterThan(400);
  });

  test('il bosco invecchia, ma in quarant’anni si rinnova da solo', () => {
    const w = new World('bosco');
    const old = new Set(w.trees.map((t) => t.id));
    const mice = w.animals.filter((a) => a.kind === 'topo');
    for (let i = 0; i < (YEAR * 40) / 10; i++) {
      w.time += 10;
      w['updateWood']();
      // Le ghiande che i topi dimenticano in autunno.
      if (w.yearPhase > 0.45 && w.yearPhase < 0.75) for (let k = 0; k < 2500; k++) w.fauna['bury'](mice[k % mice.length]);
      if (i % 5 === 0) for (const m of mice) [m.x, m.y] = w.dryPlace();
    }
    const live = w.trees.filter((t) => t.state === 'vivo');
    expect(live.filter((t) => t.s > 0.5).length).toBeGreaterThan(300);
    expect(live.some((t) => !old.has(t.id))).toBe(true);
    expect(new Set(live.map((t) => t.sp)).size).toBe(4);
    expect(w.trees.length).toBeLessThanOrEqual(maxTrees(w.scale));
  });

  test('la siccità abbassa gli stagni, la pioggia li riempie', () => {
    const w = new World('stagni');
    const start = w.level;
    w.makeDrought();
    for (let i = 0; i < DAY / DT; i++) w.step();
    const low = w.level;
    expect(low).toBeLessThan(start);
    w.drought = 0;
    for (let k = 0; k < 6; k++) {
      w.makeRain();
      for (let i = 0; i < 100; i++) w.step();
    }
    expect(w.level).toBeGreaterThan(low);
  });
});

describe('consanguineità', () => {
  const w = new World('cugini');
  const { stirpe } = w;
  const child = (mum: Animal, dad: Animal): Animal => {
    const a = w.addAnimal('lepre', mum.x, mum.y, mum.genes, mum, dad);
    a.motherId = mum.id;
    a.fatherId = dad.id;
    stirpe.observe(w);
    return a;
  };
  const hares = w.animals.filter((a) => a.kind === 'lepre');
  stirpe.observe(w);
  const [a, b, d] = hares;
  const s1 = child(a, b);
  const s2 = child(a, b);
  const half = child(a, d);

  test('la parentela segue la genealogia', () => {
    expect(stirpe.kinship(a.id, b.id)).toBe(0);
    expect(stirpe.kinship(a.id, s1.id)).toBe(0.25);
    expect(stirpe.kinship(s1.id, s2.id)).toBe(0.25);
    expect(stirpe.kinship(s1.id, half.id)).toBe(0.125);
  });

  test('i figli di fratelli nascono più deboli', () => {
    let weak = 0;
    let life = 0;
    let healthy = 0;
    for (let i = 0; i < 400; i++) {
      const kid = { ...s1, maxAge: 100, inbred: 0 };
      if (w.heir(kid, s1.id, s2.id, s1.genes, s1.genes) === false || kid.state === 'debole') weak++;
      life += kid.maxAge;
      const other = { ...s1, maxAge: 100, inbred: 0 };
      w.heir(other, a.id, b.id, a.genes, a.genes);
      if (other.state !== 'debole') healthy++;
      expect(other.maxAge).toBe(100);
    }
    expect(healthy).toBe(400);
    expect(weak).toBeGreaterThan(50);
    expect(life / 400).toBeLessThan(100);
  });
});
