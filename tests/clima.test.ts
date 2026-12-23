import { describe, expect, test } from 'vitest';
import { Clima, FIRST, LAST, parseCode } from '../src/sim/clima.ts';
import { DATI } from '../src/sim/clima-dati.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { DAY, DT, World, YEAR } from '../src/sim/world.ts';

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
    while (w.time < DAY * 2) w.step();
    const from = w.time;
    while (w.time < from + YEAR) {
      w.step();
      copy?.step();
      heat += w.temp - c.temp(w.time / DAY);
      if (w.rain > 0) wet += DT;
      due += c.wet(Math.floor(w.time / DAY), DAY) * DT;
      if (++n === 3600) copy = restore(unpack(pack(snapshot(w))));
    }
    expect(Math.abs(heat / n)).toBeLessThan(0.3);
    expect(Math.abs(wet - due)).toBeLessThan(15);
    expect(pack(snapshot(copy!)) === pack(snapshot(w))).toBe(true);
  });
});
