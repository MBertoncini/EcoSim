import { expect, test } from 'vitest';
import { CREEP } from '../src/sim/paura.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { DT, World, dist, type Animal } from '../src/sim/world.ts';

/** Ci si avvicina di soppiatto solo dove la preda non può vedere. La prima edizione è piccola: basta e avanza. */
type Bestia = Animal & { kind: Beast };
const adulto = (w: World, kind: Beast): Bestia =>
  Object.assign(w.animals.find((o) => o.kind === kind) as Bestia, { age: VERT[kind].adult + 20, energy: 0.6, thirst: 0, breath: 1, fear: 0, sire: null, load: 0, ill: null, timer: 0, target: 0, errand: null, crush: 0, rival: 0, memory: [] });

/** La striscia più piana e sgombra, lunga `l`, da ovest a est. */
function striscia(w: World, l: number): [number, number] {
  let meglio: [number, number] = [0, 0];
  let meno = Infinity;
  for (let y = 60; y < 740; y += 12) for (let x = 60; x < 1140 - l; x += 12) {
    let costo = 0;
    for (let s = -10; s <= l + 10; s += 5) {
      const k = w.cell(x + s, y);
      if (w.isWater(x + s, y)) costo += 9;
      costo += w.shade[k] + w.frutti.brush[k] + Math.abs(w.rilievo.z(x + s, y) - w.rilievo.z(x, y)) * 0.15 + w.steep(x + s, y);
    }
    w.treesNear(x + l / 2, y, l / 2 + 8, (t) => (costo += Math.abs(t.y - y) < 9 ? 5 : 0));
    w.massi.vicini(x + l / 2, y, l / 2, (m) => (costo += Math.abs(m.y - y) < 6 ? 5 : 0));
    if (costo < meno) [meno, meglio] = [costo, [x, y]];
  }
  return meglio;
}

/** Un lupo che ha già scelto il suo capriolo, a `d` unità, in pieno giorno. */
function scena(d: number): { w: World; lupo: Bestia; capriolo: Bestia; x: number; y: number } {
  const w = new World('vista', 1);
  w.paura.grass.fill(0.1);
  const [lupo, capriolo] = [adulto(w, 'lupo'), adulto(w, 'capriolo')];
  for (const a of w.animals) if (a.kind in VERT && a !== lupo && a !== capriolo) a.gone = true;
  w.animals = [lupo, capriolo];
  w.fauna.census();
  const [x, y] = striscia(w, 110);
  w.time = 30;
  Object.assign(w, { light: 1, nebbia: 0, rain: 0 });
  Object.assign(lupo, { x, y, z: 0, dir: 0, state: 'esplora', moving: true, target: capriolo.id, timer: 34 });
  Object.assign(capriolo, { x: x + d, y, z: 0, dir: Math.PI / 2, tx: x + d, ty: y, state: 'esplora', moving: false });
  return { w, lupo, capriolo, x, y };
}
const passo = (w: World): void => {
  Object.assign(w, { nebbia: 0, rain: 0 });
  w.step();
};

test('allo scoperto il lupo non striscia, e il capriolo fugge quando è ancora lontano', () => {
  const { w, lupo, capriolo } = scena(100);
  let fuga = 0;
  for (let i = 0; i < 25 / DT && !fuga; i++) {
    passo(w);
    expect(lupo.state).not.toBe(CREEP);
    if (capriolo.state === 'fugge') fuga = dist(lupo.x - capriolo.x, lupo.y - capriolo.y);
  }
  expect(fuga).toBeGreaterThan(45);
});

test('dietro una macchia fitta il lupo striscia senza farsi vedere, e arriva molto più vicino', () => {
  const { w, lupo, capriolo, x, y } = scena(70);
  // I cespugli arrivano quasi addosso al capriolo.
  for (let s = -12; s < 52; s++) for (let v = -34; v <= 34; v++) w.frutti.brush[w.cell(x + s, y + v)] = 0.95;
  let coperto = 0;
  let visto = 0;
  let fuga = Infinity;
  for (let i = 0; i < 40 / DT && fuga === Infinity; i++) {
    // Il capriolo pascola fermo.
    if (capriolo.state !== 'fugge') Object.assign(capriolo, { x: x + 70, y, tx: x + 70, ty: y });
    passo(w);
    if (lupo.state === CREEP) {
      coperto++;
      if (w.vista.vede(capriolo, lupo)) visto++;
    }
    if (capriolo.state === 'fugge') fuga = dist(lupo.x - capriolo.x, lupo.y - capriolo.y);
  }
  expect(coperto).toBeGreaterThan(20);
  // Decide ogni mezzo secondo: può restare scoperto giusto per un istante.
  expect(visto).toBeLessThan(coperto * 0.15);
  expect(fuga).toBeLessThan(45);
});

test('chi striscia nell’erba bassa si vede benissimo', () => {
  const { w, lupo, capriolo } = scena(30);
  lupo.state = CREEP;
  capriolo.dir = Math.PI;
  expect(w.vista.vede(capriolo, lupo)).toBe(true);
});
