import { expect, test } from 'vitest';
import { AZZANNA, CEDE, FERITO, assalito } from '../src/sim/lotta.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { DT, World, type Animal } from '../src/sim/world.ts';

/** La caccia grossa, dal primo morso al pasto dei cuccioli. La prima edizione è piccola: basta e avanza. */
type Bestia = Animal & { kind: Beast };

/** Le porte di servizio: far arrivare qualcuno, trovare la sua tana. */
const fuori = (w: World): { arrive: (k: Beast, giovane: boolean) => Animal; denById: Map<number, { id: number; x: number; y: number; z: number }> } => w.fauna as never;

/** Un prato con soltanto questi animali, su terreno asciutto. */
function scena(preda: Beast, quanti: number, ferite = 0): { w: World; p: Bestia; lupi: Bestia[] } {
  const w = new World('lotta', 1);
  const lupi = Array.from({ length: quanti }, () => fuori(w).arrive('lupo', true) as Bestia);
  const p = fuori(w).arrive(preda, false) as Bestia;
  for (const a of w.animals) if (a.kind in VERT && a !== p && !lupi.includes(a as Bestia)) a.gone = true;
  w.animals = [...lupi, p];
  const [x, y] = w.dryPlace();
  Object.assign(p, { x, y, z: 0, energy: 0.7, thirst: 0, breath: 1, ferite, age: 500, errand: null, ill: null, home: 0 });
  lupi.forEach((l, i) => Object.assign(l, { x: x - 16 - i * 3, y: y + i * 4 - 4, z: 0, energy: 0.4, thirst: 0, breath: 1, target: p.id, timer: 30, state: 'insegue con il branco', home: lupi[0].home, age: 400, errand: null, ill: null, sire: null, cooldown: 99 }));
  w.fauna.census();
  return { w, p, lupi };
}
/** Fa vivere il prato finché succede qualcosa, o finché scade il tempo. */
const finche = (w: World, s: number, ok: () => boolean): boolean => {
  for (let i = 0; i < s / DT; i++) {
    if (ok()) return true;
    w.step();
  }
  return ok();
};

test('un cinghiale non muore al primo contatto: lo mordono, si difende, cede e poi il branco mangia', () => {
  let prese = 0;
  for (let prova = 0; prova < 4 && !prese; prova++) {
    const { w, p, lupi } = scena('cinghiale', 4);
    for (let i = 0; i < prova * 7; i++) w.rng.next();
    expect(finche(w, 20, () => lupi.some((l) => l.state === AZZANNA))).toBe(true);
    expect(p.dead).toBe(false);
    let ceduto = false;
    let lotta = 0;
    finche(w, 90, () => {
      if (assalito(p)) lotta += DT;
      ceduto ||= p.state === CEDE;
      return p.dead;
    });
    if (!p.dead) continue;
    prese++;
    expect(ceduto).toBe(true);
    expect(lotta).toBeGreaterThan(4);
    const c = w.corpses.find((o) => o.kind === 'cinghiale')!;
    expect(lupi.map((l) => l.home)).toContain(c.di ?? 0);
    // Restano lì a mangiare, più di uno insieme.
    let insieme = 0;
    finche(w, 15, () => {
      insieme = Math.max(insieme, lupi.filter((l) => l.state === 'mangia una carcassa').length);
      return false;
    });
    expect(insieme).toBeGreaterThan(1);
    expect(c.meat).toBeLessThan(c.full * 0.9);
  }
  expect(prese).toBe(1);
});

test('chi è forte e contro un lupo solo si libera, e scappa ferito', () => {
  const { w, p, lupi } = scena('cinghiale', 1);
  expect(finche(w, 60, () => p.ferite > 0.05)).toBe(true);
  finche(w, 60, () => !assalito(p));
  expect(p.dead).toBe(false);
  expect(p.ferite).toBeGreaterThan(0);
  expect(w.fauna.lotta.scampati + (lupi[0].state === FERITO ? 1 : 0)).toBeGreaterThan(0);
  // Le ferite si chiudono col tempo.
  const prima = p.ferite;
  lupi[0].gone = true;
  w.animals = [p];
  finche(w, 20, () => false);
  expect(p.ferite).toBeLessThan(prima);
});

test('la carne arriva ai cuccioli, che la mangiano davanti alla tana', () => {
  const { w, p, lupi } = scena('cinghiale', 3, 0.7);
  finche(w, 25, () => false);
  const casa = fuori(w).denById.get(lupi[0].home);
  expect(casa).toBeTruthy();
  const den = casa!;
  const da = { mother: lupi[0].name, motherId: lupi[0].id, father: lupi[1].name, fatherId: lupi[1].id, gen: 1, home: den.id };
  w.fauna.bear('lupo', 3, Object.assign(lupi[0], { x: den.x, y: den.y, z: den.z }), lupi[1].genes, da);
  const piccoli = w.animals.filter((a) => a.motherId === lupi[0].id);
  expect(piccoli.length).toBeGreaterThan(0);
  for (const k of piccoli) Object.assign(k, { energy: 0.35, age: VERT.lupo.wean * 0.5 });
  w.corpses = [];
  w.carcass({ ...p, x: den.x + 40, y: den.y + 10, z: 0 }, 1, den.id);
  for (const l of lupi) Object.assign(l, { x: den.x + 42, y: den.y + 14, z: 0, energy: 0.9, thirst: 0, target: 0, errand: null, ferite: 0, state: 'esplora' });
  let inBocca = false;
  let usciti = false;
  finche(w, 60, () => {
    inBocca ||= lupi.some((l) => l.state === 'porta cibo ai piccoli' && l.bocca === 'carne');
    usciti ||= piccoli.some((k) => k.state === 'mangia la carne portata dai grandi' && k.bocca === 'carne');
    return false;
  });
  expect(inBocca).toBe(true);
  expect(usciti).toBe(true);
  expect(Math.max(...piccoli.map((k) => k.energy))).toBeGreaterThan(0.5);
});

test('un prato salvato nel mezzo della lotta riprende uguale', () => {
  const { w, p } = scena('cinghiale', 3);
  expect(finche(w, 20, () => assalito(p) && p.ferite > 0.1)).toBe(true);
  const altro = restore(unpack(pack(snapshot(w))));
  for (let i = 0; i < 200; i++) {
    w.step();
    altro.step();
  }
  const come = (o: World): unknown[] => o.animals.filter((a) => a.kind in VERT).map((a) => [a.id, a.state, a.x, a.y, a.ferite, a.bocca, a.energy]);
  expect(come(altro)).toEqual(come(w));
  expect(altro.corpses).toEqual(w.corpses);
});

test('nelle tane grandi si entra dalla bocca, e da lì si vede chi mangia', () => {
  const w = new World('soglie', 1);
  const scava = w.fauna as unknown as { settle: (a: Bestia, k: Beast) => Parameters<World['fauna']['soglia']>[0] };
  for (const k of ['lupo', 'volpe', 'orso'] as Beast[]) for (let n = 0; n < 3; n++) {
    const a = fuori(w).arrive(k, false) as Bestia;
    const d = scava.settle(a, k);
    const s = w.fauna.soglia(d);
    expect(s.vy, `${k} ${d.id} dà le spalle`).toBeGreaterThan(0.2);
    // Chi arriva da dietro ci gira attorno e alla fine entra.
    Object.assign(a, { x: d.x - s.vx * 30, y: d.y - s.vy * 30, z: 0 });
    const cammina = w.fauna as unknown as { move: (a: Bestia, x: number, y: number, z: number, v: number) => number };
    let lontano = Infinity;
    for (let i = 0; i < 600 && lontano > 1; i++) lontano = cammina.move(a, d.x, d.y, d.z, 10);
    expect(lontano, `${d.kind} ${d.id} non entra`).toBeLessThan(1);
  }
});

test('l’aquila resta sul nido a fare a pezzi la preda', () => {
  const w = new World('nido', 1);
  const nidi = w.fauna as unknown as { settle: (a: Bestia, k: Beast) => { id: number; x: number; y: number; z: number } };
  const a = fuori(w).arrive('aquila', false) as Bestia;
  const p = fuori(w).arrive('aquila', false) as Bestia;
  w.animals = [a, p];
  const d = nidi.settle(a, 'aquila');
  Object.assign(p, { home: d.id, age: 10, energy: 0.3, x: d.x, y: d.y, z: d.z });
  Object.assign(a, { x: d.x - 12, y: d.y, z: 12, energy: 0.8, cargo: 0.7, bocca: 'lepre', errand: null, thirst: 0 });
  w.time = 27;
  w.fauna.census();
  expect(finche(w, 40, () => a.state === 'imbecca i piccoli')).toBe(true);
  expect(a.bocca).toBe('lepre');
  expect(p.energy).toBeGreaterThan(0.4);
  expect(finche(w, 8, () => a.state !== 'imbecca i piccoli')).toBe(true);
  expect(a.bocca).toBe('');
});
