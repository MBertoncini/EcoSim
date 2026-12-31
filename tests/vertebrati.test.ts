import { describe, expect, test } from 'vitest';
import { dependent, isBeast } from '../src/sim/fauna.ts';
import { VERT } from '../src/sim/species.ts';
import { DT, World, YEAR, hidden, type Animal } from '../src/sim/world.ts';

/** Un anno e mezzo, annotando tutto quello che capita ai vertebrati. */
function chronicle(code: string) {
  const w = new World(code);
  const born: Animal[] = [];
  const known = new Map(w.animals.map((a) => [a.id, a]));
  const kills = new Set<string>();
  const mice = { out: 0, night: 0 };
  const winter = { awake: new Set<string>(), seen: 0, flying: 0, clustered: 0, ladybugs: 0, hedgehogs: 0, asleep: 0 };
  const denless: string[] = [];
  for (let i = 0; i < (YEAR * 1.5) / DT; i++) {
    const before = w.animals;
    w.step();
    if (w.animals !== before) for (const a of before) if (a.dead && a.killer && isBeast({ kind: a.killer } as Animal)) kills.add(`${a.killer}>${a.kind}`);
    for (const a of w.animals) {
      if (known.has(a.id)) continue;
      known.set(a.id, a);
      if (isBeast(a) && a.motherId) born.push(a);
    }
    if (i % 20) continue;
    for (const a of w.animals) {
      if (dependent(a) && !w.fauna.den(a.home)) denless.push(a.kind);
      if (a.kind === 'topo' && !dependent(a) && !hidden(a)) {
        mice.out++;
        if (w.light < 0.7) mice.night++;
      }
      // Dal secondo giorno d'inverno ognuno deve aver trovato riparo.
      if (w.yearPhase < 0.84) continue;
      winter.seen++;
      if ((a.kind === 'ape' || a.kind === 'farfalla') && a.moving) winter.flying++;
      if (a.kind === 'coccinella') {
        winter.ladybugs++;
        if (a.state === 'sverna in gruppo sulla corteccia') winter.clustered++;
      }
      if (a.kind === 'riccio' && !dependent(a)) {
        winter.hedgehogs++;
        if (a.state === 'in letargo') winter.asleep++;
      }
      if (isBeast(a) && !hidden(a)) winter.awake.add(a.kind);
    }
  }
  return { w, born, known, kills, mice, winter, denless };
}

const c = chronicle('delta');

describe('vertebrati', () => {
  test('i piccoli hanno due genitori e crescono in una tana', () => {
    expect(c.born.length).toBeGreaterThan(20);
    for (const a of c.born) {
      expect(a.father, a.kind).not.toBe('');
      expect(c.known.get(a.motherId)?.female, a.kind).toBe(true);
    }
    expect(c.denless).toEqual([]);
  });

  test('gli uccelli nascono da uova, i mammiferi no', () => {
    const eggs = new Set([...c.known.values()].filter((a) => a.of).map((a) => a.of));
    expect(eggs.has('cinciallegra')).toBe(true);
    for (const kind of ['topo', 'lepre', 'riccio', 'volpe', 'capriolo', 'lupo', 'orso']) expect(eggs.has(kind as never), kind).toBe(false);
  });

  test('la cinciallegra vive qui: ha un nido in un albero e caccia farfalle e bruchi', () => {
    const tit = c.w.animals.find((a) => a.kind === 'cinciallegra' && a.home)!;
    const den = c.w.fauna.den(tit.home)!;
    expect(c.w.trees.some((t) => t.id === den.tree)).toBe(true);
    expect(c.kills.has('cinciallegra>farfalla') || c.kills.has('cinciallegra>bruco')).toBe(true);
  });

  test('volpe e allocco cacciano davvero', () => {
    expect([...c.kills].some((k) => k.startsWith('volpe>'))).toBe(true);
    expect([...c.kills].some((k) => k === 'allocco>topo' || k === 'allocco>rana')).toBe(true);
  });

  test('i topi escono di notte', () => {
    // Da un mondo all’altro la quota va da 0,74 a 0,79: la soglia sta sotto quel ballo.
    expect(c.mice.night / c.mice.out).toBeGreaterThan(0.72);
  });

  test('nessuna specie si riproduce prima dello svezzamento', () => {
    for (const [kind, v] of Object.entries(VERT)) expect(v.wean, kind).toBeLessThan(v.adult);
  });
});

describe('inverno', () => {
  test('nessuna ape e nessuna farfalla vola', () => {
    expect(c.winter.seen).toBeGreaterThan(1000);
    expect(c.winter.flying / c.winter.seen).toBeLessThan(0.002);
  });

  test('le coccinelle si raccolgono sulla corteccia', () => {
    expect(c.winter.clustered / c.winter.ladybugs).toBeGreaterThan(0.85);
  });

  test('i ricci vanno in letargo, volpi e topi no', () => {
    expect(c.winter.asleep / c.winter.hedgehogs).toBeGreaterThan(0.85);
    expect(c.winter.awake).toContain('topo');
    expect(c.winter.awake).toContain('volpe');
  });
});
