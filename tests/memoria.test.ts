import { describe, expect, test } from 'vitest';
import { pack, restore, snapshot, unpack, type Saved } from '../src/sim/memoria.ts';
import { DT, World, YEAR } from '../src/sim/world.ts';

const run = (w: World, seconds: number): World => {
  for (let i = 0; i < seconds / DT; i++) w.step();
  return w;
};
/** `pack` conserva ordine, riferimenti e ultimo bit di ogni numero: se coincide, è lo stesso mondo. */
const same = (a: World, b: World): boolean => pack(snapshot(a)) === pack(snapshot(b));

describe('salvataggio', () => {
  // Estate del secondo anno, con un calabrone e un po' di pesticida in giro.
  const w = run(new World('memoria'), YEAR * 1.35);
  w.release('vespa', 200, 150);
  w.spray(150, 200);
  run(w, 3.3);
  const text = pack(snapshot(w));
  const clone = structuredClone(snapshot(w));

  test('riaperto, il prato continua identico a quello mai chiuso', () => {
    const fromFile = restore(unpack(text));
    const fromBrowser = restore(clone);
    expect(same(w, fromFile)).toBe(true);
    expect(same(w, fromBrowser)).toBe(true);
    // Attraversa autunno, inverno e primavera.
    for (const a of [w, fromFile, fromBrowser]) run(a, YEAR * 0.8);
    expect(same(w, fromFile)).toBe(true);
    expect(same(w, fromBrowser)).toBe(true);
    expect(w.births).toBeGreaterThan(0);
  });

  test('il salvataggio non resta legato al mondo che lo ha prodotto', () => {
    const a = restore(unpack(text));
    const before = pack(snapshot(a));
    run(restore(unpack(text)), 20);
    expect(pack(snapshot(a))).toBe(before);
  });

  test('i file rovinati o estranei vengono rifiutati', () => {
    const bad = (change: (s: Saved) => void): (() => World) => {
      const s = unpack(text);
      change(s);
      return () => restore(s);
    };
    expect(() => unpack('ciao')).toThrow();
    expect(() => unpack('{"a":1}')).toThrow();
    expect(() => unpack(text.slice(0, 5000))).toThrow();
    expect(() => unpack('[["o",["__proto__"],[[0]]]]')).toThrow();
    expect(() => restore(unpack('[["o",[],[]]]'))).toThrow();
    expect(bad((s) => (s.ecosim = 99))).toThrow();
    expect(bad((s) => delete s.world.animals)).toThrow();
    expect(bad((s) => (s.world.plants = 'tanti'))).toThrow();
    expect(bad((s) => ((s.world.animals as { x: number }[])[0].x = 9999))).toThrow();
    expect(bad((s) => ((s.world.animals as { kind: string }[])[0].kind = 'drago'))).toThrow();
    expect(bad((s) => (s.world.soil = new Float32Array(3)))).toThrow();
  });
});
