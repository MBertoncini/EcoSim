import { describe, expect, test } from 'vitest';
import { Clima, FIRST, LAST, parseCode } from '../src/sim/clima.ts';
import { DATI } from '../src/sim/clima-dati.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { DT, MONTH, World, YEAR } from '../src/sim/world.ts';

describe('clima vero', () => {
  test('il codice dice luogo e anno, tutto il resto è un prato inventato', () => {
    expect(parseCode('salvia-miele@carso-2003')).toEqual({ land: 'salvia-miele', place: 'carso', start: 2003 });
    for (const c of ['salvia-miele', 'a@atlantide-2003', `a@carso-${FIRST - 1}`, `a@carso-${LAST + 1}`, '@carso-2003', 'a@constructor-2003']) expect(parseCode(c)).toEqual({ land: c, place: null, start: 0 });
  });

  test('i dati sono interi e credibili', () => {
    for (const d of Object.values(DATI)) {
      for (const v of [d.t, d.p, d.e]) expect(v.length).toBe((LAST - FIRST + 1) * 12);
      expect(d.t.every((t) => t > -150 && t < 350)).toBe(true);
      expect([...d.p, ...d.e].every((v) => v >= 0 && v < 1000)).toBe(true);
    }
    const c = new Clima('carso', 2003);
    expect(c.report(1)).toContain('estate 2003');
    expect(c.date(0)).toEqual({ month: 'marzo', year: 2003, again: false });
    expect(c.date(10)).toEqual({ month: 'gennaio', year: 2004, again: false });
  });

  test('finiti i dati si ripetono gli ultimi dieci anni', () => {
    const c = new Clima('carso', LAST);
    expect(c.date(12)).toEqual({ month: 'marzo', year: LAST - 9, again: true });
    expect(c.date(12 + 120).year).toBe(LAST - 9);
  });

  test('la terra è la stessa sotto ogni clima', () => {
    const a = new World('gemelli');
    const b = new World('gemelli@maremma-1990');
    expect(b.terra.height).toEqual(a.terra.height);
    expect(b.trees.length).toBe(a.trees.length);
    expect(b.animals.map((x) => x.name)).toEqual(a.animals.map((x) => x.name));
  });

  test('nel prato arrivano la temperatura e la pioggia misurate, e il salvataggio riprende identico', () => {
    const w = new World('misura@dolomiti-2003', 1);
    const c = w.clima!;
    // Il clima non dipende dalla misura della mappa: quella piccola basta.
    let copy: World | null = null;
    let heat = 0;
    let wet = 0;
    let due = 0;
    let n = 0;
    while (w.time < MONTH * 2) w.step();
    const from = w.time;
    while (w.time < from + YEAR) {
      w.step();
      copy?.step();
      heat += w.temp - c.temp(w.time / MONTH);
      if (w.rain > 0) wet += DT;
      due += c.wet(Math.floor(w.time / MONTH), MONTH) * DT;
      if (++n === 3600) copy = restore(unpack(pack(snapshot(w))));
    }
    expect(Math.abs(heat / n)).toBeLessThan(0.3);
    expect(Math.abs(wet - due)).toBeLessThan(15);
    expect(pack(snapshot(copy!)) === pack(snapshot(w))).toBe(true);
  });
});

describe('fioriture', () => {
  test('sbocciano prima dove e quando fa più caldo', () => {
    const mean = (place: 'dolomiti' | 'carso' | 'maremma', from: number, to: number): number => {
      const c = new Clima(place, from);
      let sum = 0;
      for (let y = 0; y <= to - from; y++) sum += c.early(y, 0.055);
      return sum / (to - from + 1);
    };
    for (const p of ['dolomiti', 'carso', 'maremma'] as const) {
      expect(Math.abs(mean(p, 1961, 1990))).toBeLessThan(2);
      expect(mean(p, 2011, 2025)).toBeGreaterThan(3);
    }
    const days = (p: 'dolomiti' | 'maremma'): number => new Clima(p, 1975).lead(1, true) * 365;
    expect(days('maremma') - days('dolomiti')).toBeGreaterThan(10);
  });

  test('salendo si ritarda, l’astro resta fermo, e il prato inventato segue il calendario', () => {
    const w = new World('quote@dolomiti-1990', 1);
    const heat = (o: { x: number; y: number }): number => w.terra.heat[w.cell(o.x, o.y)];
    let top = { x: 600, y: 700 };
    for (let x = 10; x < 1200; x += 20) for (let y = 10; y < 800; y += 20) if (heat({ x, y }) < heat(top)) top = { x, y };
    expect(heat(top)).toBeLessThan(-10);
    expect(w.plantPhase(top.x, top.y)).toBeLessThan(w.plantPhase(600, 700) - 0.05);
    w.time = YEAR * 0.55;
    expect(w.bloomWindow(5, top.x, top.y)).toBe(1);
    const plain = new World('quote', 1);
    expect(plain.plantPhase(top.x, top.y)).toBe(plain.yearPhase);
  });
});
