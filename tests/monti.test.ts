import { describe, expect, test } from 'vitest';
import { NEWCOMERS, dependent } from '../src/sim/fauna.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import type { Beast } from '../src/sim/species.ts';
import { DT, World, YEAR, hidden, type Animal } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** Porta un animale in un punto, sveglio e in forze. */
const put = (a: Animal, x: number, y: number): Animal => Object.assign(a, { x, y, px: x, py: y, z: 0, pz: 0, state: 'esplora', energy: 0.7, timer: 0, target: 0, partner: 0, sire: null, cargo: 0 });
const only = (w: World, kinds: string[]): void => {
  w.animals = w.animals.filter((a) => kinds.includes(a.kind));
};

describe('grotte, monti, terra arida e cime degli alberi', () => {
  test('un anno: ognuno nel suo ambiente e nella sua stagione', () => {
    const w = new World('delta');
    const { height, arid } = w.terra;
    const bats = { out: 0, night: 0, winter: 0, asleep: 0 };
    const place: Record<string, [number, number]> = { camoscio: [0, 0], marmotta: [0, 0], gruccione: [0, 0] };
    const seen = { hoppersWinter: Infinity, eggsWinter: 0, hoppersSpring: 0, birdsWinter: Infinity, pups: new Set<number>(), vipers: 0 };
    const start = new Set(w.animals.filter((a) => a.kind === 'vipera').map((a) => a.id));
    for (let i = 0; i < (YEAR * 1.05) / DT; i++) {
      w.step();
      if (i % 20) continue;
      const late = w.yearPhase > 0.92;
      if (late) {
        seen.hoppersWinter = Math.min(seen.hoppersWinter, w.count('cavalletta'));
        seen.eggsWinter = Math.max(seen.eggsWinter, w.animals.filter((a) => a.of === 'cavalletta').length);
        seen.birdsWinter = Math.min(seen.birdsWinter, w.count('gruccione'));
      }
      if (w.year === 2) seen.hoppersSpring = Math.max(seen.hoppersSpring, w.count('cavalletta'));
      for (const a of w.animals) {
        const k = w.cell(a.x, a.y);
        if (a.kind === 'pipistrello') {
          if (dependent(a)) seen.pups.add(a.id);
          else if (late) {
            bats.winter++;
            if (a.state === 'in letargo' && w.site(a.x, a.y, 5)?.kind === 'grotta') bats.asleep++;
          } else if (!hidden(a) && w.yearPhase < 0.7) {
            bats.out++;
            if (w.light < 0.75) bats.night++;
          }
        } else if (a.kind === 'vipera' && !start.has(a.id)) seen.vipers++;
        else if (place[a.kind]) {
          place[a.kind][0]++;
          if (a.kind === 'gruccione' ? arid[k] > 0.3 : height[k] > 0.3) place[a.kind][1]++;
        }
      }
    }
    expect(bats.night / bats.out).toBeGreaterThan(0.85);
    expect(bats.asleep / bats.winter).toBeGreaterThan(0.95);
    expect(seen.pups.size).toBeGreaterThan(3);
    for (const [kind, [all, home]] of Object.entries(place)) expect(home / all, kind).toBeGreaterThan(kind === 'gruccione' ? 0.5 : 0.8);
    // Le cavallette passano l'inverno solo come uova.
    expect(seen.hoppersWinter).toBeLessThan(5);
    expect(seen.eggsWinter).toBeGreaterThan(5);
    expect(seen.hoppersSpring).toBeGreaterThan(30);
    expect(seen.birdsWinter).toBe(0);
    expect(seen.vipers).toBeGreaterThan(0);
    expect(w.animals.some((a) => a.of === ('vipera' as never))).toBe(false);
  });

  test('il fischio di una marmotta mette in salvo anche chi non ha visto l’aquila', () => {
    const w = new World('fischio');
    run(w, 12);
    only(w, ['marmotta', 'aquila']);
    const [lookout, far] = w.animals.filter((a) => a.kind === 'marmotta');
    const eagle = w.animals.find((a) => a.kind === 'aquila')!;
    w.animals = [lookout, far, eagle];
    // Due tane a trenta passi l'una dall'altra.
    const settle = (a: Animal) => (w.fauna as unknown as { settle(a: Animal, kind: Beast): { x: number; y: number } }).settle(a, 'marmotta');
    const den = settle(lookout);
    Object.assign(settle(far), { x: den.x + 32, y: den.y });
    put(lookout, den.x + 3, den.y);
    put(far, den.x + 35, den.y);
    put(eagle, den.x - 9, den.y);
    w.fauna.alarm.t = -99;
    let hid = false;
    for (let i = 0; i < 60 && !hid; i++) {
      w.step();
      hid = !far.dead && far.state === 'trattiene il fiato nella tana';
    }
    expect(w.fauna.alarm.t).toBeGreaterThan(0);
    expect(hid).toBe(true);
  });

  test('inseguito dal lupo, il camoscio sale verso le rocce', () => {
    let [before, after, n] = [0, 0, 0];
    for (const code of ['rupe', 'cengia', 'guglia']) {
      const w = new World(code);
      run(w, 12);
      only(w, ['camoscio', 'lupo']);
      const { rock, height } = w.terra;
      const wolf = w.animals.find((a) => a.kind === 'lupo')!;
      const goat = w.animals.find((a) => a.kind === 'camoscio' && rock[w.cell(a.x, a.y)] < 0.45);
      if (!goat) continue;
      w.animals = [goat, wolf];
      put(goat, goat.x, goat.y);
      put(wolf, goat.x, goat.y + 11);
      const from = w.cell(goat.x, goat.y);
      run(w, 8);
      const to = w.cell(goat.x, goat.y);
      before += rock[from] + height[from];
      after += rock[to] + height[to];
      n++;
    }
    expect(n).toBeGreaterThan(0);
    expect(after / n).toBeGreaterThan(before / n);
  });

  test('lo scoiattolo pianta querce e abeti', () => {
    const w = new World('ghianda');
    // Autunno, con qualche radura in cui possa nascere qualcosa.
    w.time = YEAR * 0.55;
    w.trees = w.trees.filter((_, i) => i % 2 === 0);
    run(w, 1);
    const squirrels = w.animals.filter((a) => a.kind === 'scoiattolo');
    const planted = new Set<number>();
    const sprout = w.sprout.bind(w);
    w.sprout = (sp, x, y) => {
      const ok = sprout(sp, x, y);
      if (ok) planted.add(sp);
      return ok;
    };
    const bury = (w.fauna as unknown as { bury(a: Animal): void }).bury.bind(w.fauna);
    for (let i = 0; i < 40000 && planted.size < 2; i++) bury(squirrels[i % squirrels.length]);
    expect([...planted].sort()).toEqual([0, 2]);
  });

  test('un prato salvato prima di queste specie le riceve alla riapertura', () => {
    const w = new World('antico');
    run(w, 30);
    const s = unpack(pack(snapshot(w)));
    const gone = new Set<string>([...NEWCOMERS, 'cavalletta']);
    s.world.animals = (s.world.animals as World['animals']).filter((a) => !gone.has(a.kind));
    for (const c of s.world.history as Record<string, number>[]) for (const k of Object.keys(c)) if (gone.has(k.replace(/^(uova|piccoli)_/, ''))) delete c[k];
    delete s.fauna.alarm;
    const fish = (s.world.animals as World['animals']).filter((a) => a.kind === 'scardola').length;
    const back = restore(s);
    for (const k of NEWCOMERS as Beast[]) expect(back.count(k), k).toBeGreaterThan(3);
    expect(back.count('cavalletta')).toBeGreaterThan(200);
    // I pesci c'erano già: non vanno aggiunti due volte.
    expect(back.count('scardola')).toBe(fish);
    expect(back.history.every((c) => Object.values(c).every(Number.isFinite))).toBe(true);
    run(back, 20);
    expect(back.count('camoscio')).toBeGreaterThan(10);
  });
});
