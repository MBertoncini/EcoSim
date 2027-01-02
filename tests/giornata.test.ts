import { describe, expect, test } from 'vitest';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { ALOOF } from '../src/sim/fauna.ts';
import { DAY, DT, EDIZIONI, MONTH, World, YEAR, hidden, measure, oraDi, type Animal } from '../src/sim/world.ts';
import { STILL } from '../src/sim/paura.ts';
import type { Beast } from '../src/sim/species.ts';

const adulto = (w: World, kind: Beast): Animal => w.animals.find((a) => a.kind === kind && a.age > 270 && !hidden(a))!;
/** Mette un animale in un punto, sveglio e senza niente per la testa. */
const metti = (a: Animal, x: number, y: number): void => {
  Object.assign(a, { x, y, px: x, py: y, tx: x, ty: y, z: 0, pz: 0, target: 0, errand: null, crush: 0, energy: 0.9, thirst: 0, fear: 0, state: 'esplora', vel: 0 });
};
/** Un punto asciutto, piano e aperto, con prato intorno. */
const aperto = (w: World): [number, number] => {
  for (let i = 0; i < 20000; i++) {
    const [x, y] = [w.rng.range(150, 1050), w.rng.range(250, 650)];
    let ok = w.paura.cover(w, x, y) < 0.45;
    for (let k = 0; k < 24 && ok; k++) for (const r of [15, 35, 60]) if (w.isWater(x + Math.cos(k / 3.8) * r, y + Math.sin(k / 3.8) * r) || w.steep(x + Math.cos(k / 3.8) * r, y + Math.sin(k / 3.8) * r) > 0.5) ok = false;
    if (ok) return [x, y];
  }
  throw new Error('nessun posto aperto');
};

describe('la giornata', () => {
  test('le ore scorrono sempre avanti, e il sole sta su per due terzi del tempo', () => {
    let su = 0;
    for (let i = 0; i < 1000; i++) {
      const [a, b] = [oraDi((i / 1000) * DAY), oraDi(((i + 0.99) / 1000) * DAY)];
      expect(b).toBeGreaterThan(a);
      if (a > 6 && a < 18) su++;
    }
    expect(oraDi(DAY / 2)).toBeCloseTo(12, 6);
    expect(oraDi(DAY * 3)).toBeCloseTo(0, 6);
    expect(su / 1000).toBeCloseTo(2 / 3, 2);
    // Il calendario non dipende dalla durata del giorno.
    expect(MONTH * 12).toBe(YEAR);
  });

  test('si riaprono i prati di ogni edizione', () => {
    for (const scala of EDIZIONI) {
      const w = new World('edizioni', scala);
      const copia = restore(unpack(pack(snapshot(w))));
      expect(copia.scale).toBe(scala);
      expect(copia.animals.length).toBe(w.animals.length);
    }
    measure(1);
  });
});

describe('paura innata', () => {
  test.each([['capriolo', 'lupo'], ['capriolo', 'orso'], ['lepre', 'volpe'], ['volpe', 'lupo']] as [Beast, Beast][])('%s non resta accanto a %s, anche se non caccia', (preda, chi) => {
    // Qualcuno invece di andarsene resta immobile, ed è una difesa anche quella: conta che i più si facciano da parte.
    const fa = ['paura', 'paura-2', 'paura-3', 'paura-4'].map((seme) => siScosta(seme, preda, chi));
    // La lepre spesso si acquatta: si scosta circa due volte su cinque (17 su 40), quindi per lei vale anche quello. Ignorarla no.
    if (preda === 'lepre') expect(fa.filter((f) => f !== 'niente').length, fa.join(', ')).toBeGreaterThanOrEqual(3);
    else expect(fa.filter((f) => f === 'via').length, fa.join(', ')).toBeGreaterThanOrEqual(2);
  });

  const siScosta = (seme: string, preda: Beast, chi: Beast): 'via' | 'immobile' | 'niente' => {
    const w = new World(seme, 1);
    const [x, y] = aperto(w);
    const [a, b] = [adulto(w, preda), adulto(w, chi)];
    if (!a || !b) return 'niente';
    // Resta solo chi serve: nessun altro deve spaventarlo.
    for (const o of w.animals) if (o !== a && o !== b && ['lupo', 'orso', 'volpe', 'aquila'].includes(o.kind)) metti(o, 20, 20);
    metti(a, x, y);
    let vicino = Infinity;
    let largo = false;
    for (let i = 0; i < 100; i++) {
      // Il predatore passa e basta: sta fermo lì, sazio.
      metti(b, x + 24, y);
      w.step();
      const d = Math.hypot(a.x - x - 24, a.y - y);
      vicino = Math.min(vicino, d);
      if (a.state === ALOOF || a.state === 'fugge') largo = true;
    }
    // Nessuno, comunque, gli va incontro.
    expect(vicino).toBeGreaterThan(19);
    if (largo && Math.hypot(a.x - x - 24, a.y - y) > 28) return 'via';
    return a.state === STILL ? 'immobile' : 'niente';
  };
});

test('chi finisce in un lago nuota dritto a riva', () => {
  const w = new World('nuoto', 1);
  const lago = w.ponds.reduce((a, b) => (a.rx * a.ry > b.rx * b.ry ? a : b));
  for (const kind of ['capriolo', 'lupo', 'cinghiale', 'lepre'] as Beast[]) {
    const a = adulto(w, kind);
    metti(a, lago.x + lago.rx * 0.3, lago.y);
    expect(w.isWater(a.x, a.y)).toBe(true);
    let passi = 0;
    while (w.isWater(a.x, a.y) && passi++ < 60 / DT) w.go(a, lago.x - lago.rx * 3, lago.y, 0, 6);
    expect(w.isWater(a.x, a.y)).toBe(false);
    // La via più corta, non il giro del lago.
    expect(passi * DT).toBeLessThan((lago.rx * 1.2) / (6 * 0.42 * a.genes.speed * 0.6));
  }
});

test('il maschio di coccinella appena adulto si allontana da dove è nato, la femmina no', () => {
  const w = new World('dispersione', 1);
  for (let i = 0; i < 100; i++) w.step();
  const viaggio = (female: boolean): number => {
    const tutti = w.animals.filter((a) => a.kind === 'coccinella' && a.female === female).slice(0, 12);
    const da = tutti.map((a) => {
      Object.assign(a, { kind: 'pupa', load: 0.9999, target: 0 });
      return [a, a.x, a.y] as const;
    });
    let lontano = 0;
    for (let i = 0; i < 25 / DT; i++) {
      w.time = DAY * 1.45;
      w.step();
      // Dalla pupa esce un adulto che deve ancora indurire le elitre.
      for (const [a] of da) if (a.kind === 'coccinella') Object.assign(a, { cooldown: 0, energy: Math.max(a.energy, 0.5) });
    }
    for (const [a, x, y] of da) lontano += Math.hypot(a.x - x, a.y - y) / da.length;
    return lontano;
  };
  const [maschi, femmine] = [viaggio(false), viaggio(true)];
  expect(maschi).toBeGreaterThan(70);
  expect(maschi).toBeGreaterThan(femmine * 1.4);
});
