import { expect, test } from 'vitest';
import { prato as nuovoPrato } from '../scripts/scena-volpe-orso.ts';
import { cervello, impara } from '../src/sim/cervello.ts';
import { BECCHI, becco, larve, promette, saDiSe, type Mira } from '../src/sim/cervelli/corvo-cicogna-picchio.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { stimoli } from '../src/sim/stimoli.ts';
import type { Beast } from '../src/sim/species.ts';
import { DT, World, dist, type Animal, type Tree } from '../src/sim/world.ts';

/** Nessuno dice ai tre uccelli cosa fare: si controlla che cambino idea quando cambiano il corpo, il posto e chi c'è intorno. */
/** Fare un mondo costa secondi: si fa una volta, e ogni prova riparte dalla stessa foto. */
let foto: ReturnType<typeof snapshot> | undefined;
const prato = (chi: Chi[]): { w: World; a: Animal[]; x: number; y: number } => {
  foto ??= structuredClone(snapshot(nuovoPrato([['corvo', 0, 0], ['cicogna', 0, 0], ['picchio', 0, 0], ['topo', 0, 0], ...Array.from({ length: 6 }, (): Chi => ['lupo', 0, 0])], 1).w));
  const w = restore(structuredClone(foto));
  const { x, y } = w.animals[0];
  const resta = [...w.animals];
  const a = chi.map(([k, dx, dy, su]) => {
    const o = resta.splice(resta.findIndex((q) => q.kind === k), 1)[0];
    return Object.assign(o, { x: x + dx, y: y + dy }, su);
  });
  for (const o of a) [o.px, o.py] = [o.x, o.y];
  w.animals = [...a];
  w.fauna.census();
  return { w, a, x, y };
};
type Bestia = Animal & { kind: Beast };
type Chi = [Beast, number, number, Partial<Animal>?];
const idee = (w: World, a: Animal): Mira[] => {
  // Il pannello tiene solo le prime cinque: qui bastano nome e valore.
  w.fauna.becchi['pesa'](a as Bestia, becco(a), false);
  return cervello(a).idee as unknown as Mira[];
};
const vale = (w: World, a: Animal, nome: RegExp): number => idee(w, a).find((i) => nome.test(i.nome))?.vale ?? -Infinity;

/** Un corvo, una carcassa e chi ci sta sopra. */
const carcassa = (lupi: number, su: Partial<Animal> = {}): { w: World; corvo: Animal } => {
  const { w, a, x, y } = prato([['corvo', 0, 0, { energy: 0.3, ...su }], ...Array.from({ length: lupi }, (_, i): Chi => ['lupo', 32 + 3 * i, 4, { home: 77, energy: 0.5, state: 'mangia la carcassa' }])]);
  w.corpses.push({ x: x + 34, y, kind: 'capriolo', t: 0, taken: false, meat: 4, full: 5, dir: 0, di: 77 } as never);
  return { w, corvo: a[0] };
};

test('una carcassa senza padrone si mangia; con i lupi sopra si ruba o si aspetta', () => {
  const libera = carcassa(0);
  expect(idee(libera.w, libera.corvo)[0].nome).toMatch(/^mangiare la carcassa/);
  const contesa = carcassa(2);
  const nomi = idee(contesa.w, contesa.corvo).map((i) => i.nome);
  expect(nomi.some((n) => /^rubare un boccone a 2 lupi/.test(n))).toBe(true);
  expect(nomi.some((n) => /^aspettare che 2 lupi/.test(n))).toBe(true);
});

test('più lupi, meno coraggio, più colpi andati male: rubare conviene meno', () => {
  const ruba = (n: number, su: Partial<Animal> = {}, persi = 0): number => {
    const { w, corvo } = carcassa(n, su);
    for (let i = 0; i < persi; i++) impara(corvo, 'lupo', false, 10);
    return vale(w, corvo, /^rubare/);
  };
  expect(ruba(1)).toBeGreaterThan(ruba(5));
  expect(ruba(2)).toBeGreaterThan(ruba(2, {}, 10));
  expect(ruba(2)).toBeGreaterThan(ruba(2, { ferite: 0.8, fear: 0.8 }));
});

test('rubando strappa davvero dei bocconi, e ogni tanto deve saltare via', () => {
  const { w, corvo } = carcassa(3);
  const [c] = w.corpses;
  const prima = c.meat;
  for (let i = 0; i < 900; i++) {
    w.tick++;
    w.time += DT;
    corvo.energy = 0.3;
    corvo.fear = corvo.ferite = 0;
    corvo.memory = [];
    w.fauna.becchi.mangia(corvo as Bestia, false);
  }
  expect(w.fauna.becchi.rubati).toBeGreaterThan(3);
  expect(w.fauna.becchi.respinti).toBeGreaterThan(0);
  expect(c.meat).toBeLessThan(prima);
  expect(cervello(corvo).prove.lupo).toBeDefined();
});

/** Un picchio su un tronco vero della mappa. */
const sulTronco = (scelto: (w: World, t: Tree) => boolean): { w: World; a: Animal; t: Tree } => {
  const { w, a } = prato([['picchio', 0, 0, { energy: 0.4 }]]);
  const t = w.trees.find((o) => w.sturdy(o) && scelto(w, o))!;
  expect(t).toBeDefined();
  Object.assign(a[0], { x: t.x, y: t.y, z: 6, perch: t.id });
  return { w, a: a[0], t };
};
/** Lo fa battere su quel tronco, e dice dopo quanto ne sceglie un altro. */
const quantoInsiste = (scelto: (w: World, t: Tree) => boolean): { resta: number; creduto: number; vero: number } => {
  const { w, a, t } = sulTronco(scelto);
  const b = becco(a);
  const qui: Mira = { fonte: 'tronco', nome: 'provare', id: t.id, x: t.x, y: t.y, z: 6, come: 'vista', forza: 1, resa: 1, riesce: 1, tempo: 1, rischio: 0, vale: 9, dice: '' };
  b.meta = qui;
  b.t = w.time;
  let creduto = 0;
  let arrivo = 0;
  for (let i = 0; i < 1200; i++) {
    w.tick++;
    w.time += DT;
    a.energy = 0.4;
    // Finché non è arrivato non si parla di insistere.
    if (!b.qui) Object.assign(b, { meta: qui, t: w.time });
    w.fauna.becchi.mangia(a as Bestia, false);
    if (b.qui === t.id && !arrivo) arrivo = w.time;
    if (b.qui === t.id) creduto = b.posti.find((p) => p.id === t.id)!.resa;
    if (arrivo && b.meta && (b.meta.id !== t.id || !/^(tronco|qui)$/.test(b.meta.fonte))) return { resta: w.time - arrivo, creduto, vero: larve(w, t) };
  }
  return { resta: 999, creduto, vero: larve(w, t) };
};

test('il picchio non sa cosa c’è nel legno finché non batte: sul tronco vuoto insiste poco, su quello pieno di più', () => {
  const media = (scelto: (w: World, t: Tree) => boolean): { resta: number; errore: number } => {
    const v = [0, 12, 24, 36].map((salta) => {
      let n = 0;
      return quantoInsiste((w, t) => scelto(w, t) && n++ === salta);
    });
    return { resta: v.reduce((p, o) => p + o.resta, 0) / v.length, errore: Math.min(...v.map((o) => Math.abs(o.creduto - o.vero) / o.vero)) };
  };
  const vuoto = media((w, t) => larve(w, t) < 0.5 * promette(t));
  const pieno = media((w, t) => larve(w, t) > 1.5 * promette(t));
  expect(vuoto.resta).toBeGreaterThan(1.5);
  expect(pieno.resta).toBeGreaterThan(1.5 * vuoto.resta);
  expect(pieno.resta).toBeLessThan(100);
  // Battendo, ciò che crede si avvicina a ciò che c'è.
  expect(pieno.errore).toBeLessThan(0.2);
});

test('se l’aquila viene verso di lui gira dietro al tronco, se è lontana e se ne va continua', () => {
  const { w, a, t } = sulTronco((_, o) => o.s > 0.9);
  const scelta = (d: number, vx: number): string => w.fauna.becchi.ripari(a as Bestia, { id: 9, kind: 'aquila', name: 'Ala', x: a.x + d, y: a.y, vx, vy: 0, sicuro: 1, come: 'vista', corre: 0 })[0].nome;
  expect(scelta(28, -14)).toBe('gira dietro al tronco');
  expect(scelta(88, 14)).toMatch(/continua|nonfugge|niente/i);
  // Dall'altra parte vuol dire che il fusto resta in mezzo.
  const riparo = w.fauna.becchi.ripari(a as Bestia, { id: 9, kind: 'aquila', name: 'Ala', x: t.x + 30, y: t.y, vx: -14, vy: 0, sicuro: 1, come: 'vista', corre: 0 }).find((i) => i.nome === 'gira dietro al tronco')!;
  expect(riparo.x).toBeLessThan(t.x);
});

/** Una cicogna su una riva che le ha reso così. */
const sullaRiva = (resa: number): { w: World; a: Animal } => {
  const { w, a } = prato([['cicogna', 0, 0, { energy: 0.45 }]]);
  const [x, y] = w.shore(a[0].x, a[0].y);
  Object.assign(a[0], { x, y });
  const qui = w.basin(x, y).index + 1;
  Object.assign(becco(a[0]), { qui, da: w.time, posti: [{ id: qui, x, y, resa, preso: 0, t: w.time }] });
  return { w, a: a[0] };
};
test('dove l’erba è piena la cicogna cammina, dove non si muove niente si alza in volo', () => {
  const ricca = sullaRiva(1.8);
  const magra = sullaRiva(0.05);
  const volo = /^volare a una riva/;
  const qui = /^cercare ancora qui/;
  expect(vale(ricca.w, ricca.a, qui)).toBeGreaterThan(vale(ricca.w, ricca.a, volo));
  expect(vale(magra.w, magra.a, volo)).toBeGreaterThan(vale(magra.w, magra.a, qui));
});

test('chi parte per un’altra riva ci arriva, si posa e ricomincia a cercare lì', () => {
  const { w, a } = sullaRiva(0.05);
  a.thirst = 0;
  const b = becco(a);
  const da = b.qui;
  let quota = 0;
  let meta = 0;
  for (let i = 0; i < 60 / DT && !w.fauna.becchi.voli; i++) {
    w.step();
    quota = Math.max(quota, a.z);
    // Arrivata vicino non deve girarsi verso un'altra riva.
    if (b.meta?.fonte === 'prato') {
      expect(meta || b.meta.id).toBe(b.meta.id);
      meta = b.meta.id;
    }
  }
  expect(w.fauna.becchi.voli).toBe(1);
  expect(quota).toBeGreaterThan(5);
  expect(b.qui).toBe(meta);
  expect(b.qui).not.toBe(da);
  for (let i = 0; i < 10 / DT && a.z > 0.5; i++) w.step();
  expect(a.z).toBeLessThanOrEqual(0.5);
  expect(w.basin(a.x, a.y).index + 1).toBe(meta);
});

/** Una cicogna a quella quota e una rana a quella distanza. La scena sa fare solo i vertebrati di terra: la rana prende il posto di un topo. */
const sopraLaRana = (z: number, d: number): { w: World; a: Animal } => {
  const { w, a, x, y } = prato([['cicogna', 0, 0], ['topo', d, 0, { kind: 'rana', home: 0 }]]);
  // Chi c'è intorno si conta a ogni passo: dopo averlo fatto, ognuno torna al suo posto.
  w.step();
  Object.assign(a[0], { x, y, z, energy: 0.45 });
  Object.assign(a[1], { x: x + d, y, z: 0, state: 'esplora' });
  return { w, a: a[0] };
};
test('chi atterra su una preda alla riva scelta ci è arrivato lo stesso', () => {
  const { w, a } = sopraLaRana(12, 3);
  const b = becco(a);
  const verso = (d: number): void => {
    b.meta = { fonte: 'prato', id: 99, x: a.x + d, y: a.y } as unknown as typeof b.meta;
    w.fauna.becchi['pesa'](a as Bestia, b, false);
  };
  verso(150);
  expect(w.fauna.becchi.voli).toBe(0);
  verso(15);
  expect(w.fauna.becchi.voli).toBe(1);
  expect(b.qui).toBe(99);
});

test('dall’alto la cicogna nota solo la rana che ha quasi sotto', () => {
  const affonda = (z: number, d: number): number => {
    const { w, a } = sopraLaRana(z, d);
    return vale(w, a, /^affondare il becco/);
  };
  expect(affonda(0, 4)).toBeGreaterThan(0);
  expect(affonda(12, 4)).toBeGreaterThan(0);
  expect(affonda(12, 20)).toBe(-Infinity);
});

test('le strade di chi vola hanno una quota, e finiscono dove dicono', () => {
  const { w, a } = sullaRiva(0.05);
  const i = idee(w, a).find((o) => /^volare/.test(o.nome)) as unknown as { x: number; y: number; via: [number, number, number][] };
  expect(Math.max(...i.via.map((p) => p[2]))).toBeGreaterThan(5);
  const [x, y, z] = i.via.at(-1)!;
  expect(dist(x - i.x, y - i.y)).toBeLessThan(0.01);
  expect(z).toBeLessThan(0.01);
});

test('vita vera: pensano, guardarli non cambia il mondo, e il salvataggio riprende identico', () => {
  const m = new World('vista', 1);
  for (const k of ['corvo', 'cicogna', 'picchio'] as const) for (let i = 0; i < 3; i++) m.animals.push(Object.assign(m.fauna['arrive'](k, true), { energy: 0.4, age: 700 }));
  const scelte = new Set<string>();
  const loro = (o: World): Animal[] => o.animals.filter((a) => BECCHI.has(a.kind));
  for (let i = 0; i < 300; i++) {
    m.step();
    for (const a of loro(m)) {
      if (a.cervello?.becco?.meta) scelte.add(`${a.kind} ${a.cervello.becco.meta.fonte}`);
      expect(Number.isFinite(a.x + a.y + a.z + a.energy + a.vel)).toBe(true);
    }
  }
  expect(new Set([...scelte].map((s) => s.split(' ')[0])).size).toBe(3);
  expect(scelte.size).toBeGreaterThan(5);
  const foto = structuredClone(snapshot(m));
  const prima = JSON.stringify(snapshot(m));
  for (const a of loro(m)) {
    for (const s of stimoli(m, a)) expect(s.forza).toBeGreaterThan(0);
    expect(typeof saDiSe(a)).toBe('string');
  }
  expect(JSON.stringify(snapshot(m))).toBe(prima);
  const n = restore(structuredClone(foto));
  const dove = (o: World): string => loro(o).map((a) => `${a.id} ${a.x} ${a.y} ${a.z} ${a.state} ${a.cervello?.scelta?.nome}`).join('\n');
  for (let i = 0; i < 100; i++) {
    m.step();
    n.step();
  }
  expect(dove(n)).toBe(dove(m));
  // Un prato salvato prima che avessero un cervello si apre lo stesso.
  for (const a of (foto as { animals?: Record<string, unknown>[] }).animals ?? []) delete a.cervello;
  const v = restore(foto as never);
  for (let i = 0; i < 40; i++) v.step();
  expect(loro(v).length).toBeGreaterThan(0);
});
