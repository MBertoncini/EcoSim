import { expect, test } from 'vitest';
import { trunk } from '../src/sim/ostacoli.ts';
import { HIDING } from '../src/sim/paura.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { DT, World, type Animal } from '../src/sim/world.ts';
import { chiaro } from '../src/sim/vista.ts';

/** Chi vede chi, e cosa ne fa. La prima edizione è piccola: basta e avanza. */
type Bestia = Animal & { kind: Beast };
const adulto = (w: World, kind: Beast, n = 0): Bestia => {
  const a = w.animals.filter((o) => o.kind === kind)[n] as Bestia;
  return Object.assign(a, { age: VERT[kind].adult + 20, energy: 0.6, thirst: 0, breath: 1, sire: null, load: 0, ill: null, timer: 0, target: 0, errand: null, home: a.home });
};
const metti = (a: Animal, x: number, y: number, dir = 0): void => void Object.assign(a, { x, y, z: 0, dir, tx: x, ty: y, state: 'esplora', moving: true });
/** Una striscia piana e sgombra, lunga `l`, da ovest a est. */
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
const mondo = (): World => {
  const w = new World('vista', 1);
  Object.assign(w, { light: 1, nebbia: 0, rain: 0 });
  w.paura.grass.fill(0.1);
  return w;
};
/** Resta solo chi serve. */
const soli = (w: World, ...chi: Animal[]): void => {
  for (const a of w.animals) if (a.kind in VERT && !chi.includes(a)) a.gone = true;
  w.step();
};

test('un lupo vede il capriolo da lontano, davanti a sé ma non alle spalle', () => {
  const w = mondo();
  const [x, y] = striscia(w, 100);
  const [lupo, capriolo] = [adulto(w, 'lupo'), adulto(w, 'capriolo')];
  metti(lupo, x, y, 0);
  metti(capriolo, x + 100, y);
  expect(w.vista.vede(lupo, capriolo)).toBe(true);
  lupo.dir = Math.PI;
  expect(w.vista.vede(lupo, capriolo)).toBe(false);
  // Da vicino bastano il naso e le orecchie.
  metti(capriolo, x + 5, y);
  expect(w.vista.vede(lupo, capriolo)).toBe(true);
});

test('la nebbia, il buio e la pioggia accorciano la vista', () => {
  const w = mondo();
  const [x, y] = striscia(w, 100);
  const [lupo, capriolo] = [adulto(w, 'lupo'), adulto(w, 'capriolo')];
  metti(lupo, x, y);
  metti(capriolo, x + 100, y);
  const sereno = w.vista.portata(lupo, capriolo);
  w.light = 0;
  expect(w.vista.portata(lupo, capriolo)).toBeLessThan(sereno);
  w.light = 1;
  w.rain = 5;
  expect(w.vista.portata(lupo, capriolo)).toBeLessThan(sereno);
  Object.assign(w, { rain: 0, nebbia: 1 });
  expect(w.vista.portata(lupo, capriolo)).toBeLessThan(sereno / 2);
  expect(chiaro(1)).toBeLessThan(chiaro(0.5));
  expect(chiaro(0)).toBe(Infinity);
});

test('tronchi, massi, cespugli, erba alta e dossi nascondono', () => {
  const w = mondo();
  const [x, y] = striscia(w, 100);
  const [lupo, lepre] = [adulto(w, 'lupo'), adulto(w, 'lepre')];
  metti(lupo, x, y);
  metti(lepre, x + 100, y);
  const libero = w.vista.scoperto(lupo, lepre);
  expect(libero).toBeGreaterThan(0.5);

  // Un tronco accanto alla lepre la copre tutta.
  const t = w.trees.find((o) => o.state === 'vivo' && o.sp === 0 && trunk(o) > 1.5)!;
  const [tx, ty] = [t.x, t.y];
  const plots = (w as unknown as { plotTrees(): void });
  Object.assign(t, { x: x + 95, y });
  plots.plotTrees();
  expect(w.vista.scoperto(lupo, lepre)).toBeLessThan(libero * 0.4);
  Object.assign(t, { x: tx, y: ty });
  plots.plotTrees();

  w.paura.grass.fill(1);
  expect(w.vista.scoperto(lupo, lepre)).toBeLessThan(libero);
  w.paura.grass.fill(0.1);

  for (let s = 40; s < 60; s += 1) for (let v = -4; v <= 4; v += 2) w.frutti.brush[w.cell(x + s, y + v)] = 0.95;
  expect(w.vista.scoperto(lupo, lepre)).toBeLessThan(libero * 0.4);
  w.frutti.stamp(w);

  // Un dosso in mezzo.
  for (let s = 45; s < 55; s += 1) w.rilievo.pelo[w.cell(x + s, y)] += 20;
  expect(w.vista.scoperto(lupo, lepre)).toBe(0);
});

test('chi si acquatta nel folto sfugge a chi non gli passa proprio addosso', () => {
  const w = mondo();
  const [x, y] = striscia(w, 100);
  const [lupo, lepre] = [adulto(w, 'lupo'), adulto(w, 'lepre')];
  metti(lupo, x, y);
  metti(lepre, x + 80, y);
  const allo = w.vista.portata(lupo, lepre);
  lepre.state = HIDING;
  lepre.moving = false;
  expect(w.vista.portata(lupo, lepre)).toBeLessThan(allo * 0.5);
});

test('un lupo che si trova davanti un capriolo lo caccia, anche se non era uscito per mangiare', () => {
  const w = mondo();
  const [x, y] = striscia(w, 100);
  const [lupo, capriolo] = [adulto(w, 'lupo'), adulto(w, 'capriolo')];
  soli(w, lupo, capriolo);
  w.time = 17.5 / 24 * 60;
  for (const d of [8, 60, 100]) {
    let caccia = false;
    metti(lupo, x, y);
    lupo.target = 0;
    lupo.energy = 0.75;
    for (let i = 0; i < 3 / DT && !caccia; i++) {
      metti(capriolo, x + d, y);
      Object.assign(w, { nebbia: 0, rain: 0 });
      w.step();
      caccia = lupo.target === capriolo.id;
    }
    expect(caccia, `a ${d} unità`).toBe(true);
  }
});

test('la preda dipende dalla fame e dal branco', () => {
  const w = mondo();
  const gola = (fame: number, branco: number, b: Animal): number => (w.fauna as unknown as { gola(f: number, n: number, b: Animal): number }).gola(fame, branco, b);
  const [topo, capriolo, orso, lepre] = (['topo', 'capriolo', 'orso', 'lepre'] as Beast[]).map((k) => adulto(w, k));
  expect(gola(0.4, 2, topo)).toBe(0);
  expect(gola(0.8, 2, topo)).toBeGreaterThan(0);
  expect(gola(0.8, 2, capriolo)).toBeGreaterThan(gola(0.8, 2, lepre));
  expect(gola(0.8, 2, lepre)).toBeGreaterThan(gola(0.8, 2, topo) * 5);
  expect(gola(0.6, 2, orso)).toBe(0);
  expect(gola(0.6, 5, orso)).toBeGreaterThan(0);
  expect(gola(0.1, 5, orso)).toBe(0);
});

test('un mammifero attraversa a nuoto un’acqua stretta, invece di girarle attorno', () => {
  const w = mondo();
  // Uno specchio stretto e lungo: a piedi sarebbe un giro enorme.
  const i = w.ponds.reduce((m, p, k) => (p.kind !== 'temporaneo' && p.rx * p.ry > w.ponds[m].rx * w.ponds[m].ry ? k : m), 0);
  const p = w.ponds[i];
  for (const kind of ['capriolo', 'lupo', 'cinghiale'] as Beast[]) {
    const a = adulto(w, kind);
    metti(a, p.x, p.y - p.ry * 1.8, Math.PI / 2);
    let bagnato = 0;
    let largo = 0;
    for (let k = 0; k < 90 / DT && a.y < p.y + p.ry * 1.5; k++) {
      w.time += DT;
      w.tick++;
      a.state = 'esplora';
      w.go(a, p.x, p.y + p.ry * 2, 0, VERT[kind].walk * 1.5);
      if (w.isWater(a.x, a.y)) bagnato++;
      largo = Math.max(largo, Math.abs(a.x - p.x));
    }
    expect(a.y, kind).toBeGreaterThan(p.y + p.ry * 0.9);
    expect(bagnato, kind).toBeGreaterThan(20);
    expect(largo, kind).toBeLessThan(p.rx);
  }
});

test('gli occhi prestati mostrano solo chi l’animale vede davvero, dal più vicino', () => {
  const w = mondo();
  const [x, y] = striscia(w, 100);
  const [a, vicino, lontano, dietro] = [adulto(w, 'lupo'), adulto(w, 'capriolo'), adulto(w, 'capriolo', 1), adulto(w, 'capriolo', 2)];
  soli(w, a, vicino, lontano, dietro);
  metti(a, x, y);
  metti(vicino, x + 40, y);
  metti(lontano, x + 80, y);
  metti(dietro, x - 40, y);
  expect(w.vista.intorno(a, () => false).map((b) => b.id)).toEqual([vicino.id, lontano.id]);
  expect(w.vista.intorno(a, (b) => b === vicino).map((b) => b.id)).toEqual([lontano.id]);
  // Nella nebbia fitta resta solo chi è a pochi passi.
  w.nebbia = 1;
  expect(chiaro(1)).toBeLessThan(80);
  expect(w.vista.intorno(a, () => false).map((b) => b.id)).toEqual([vicino.id]);
});
