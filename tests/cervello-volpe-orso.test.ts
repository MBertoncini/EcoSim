import { expect, test } from 'vitest';
import { prato } from '../scripts/scena-volpe-orso.ts';
import { cervello, percepisce } from '../src/sim/cervello.ts';
import { ingordigia, menu, serve, spunta, type Menu } from '../src/sim/cervelli/volpe-orso.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { accese, stimoli } from '../src/sim/stimoli.ts';
import type { Beast } from '../src/sim/species.ts';
import { DT, World, YEAR, type Animal } from '../src/sim/world.ts';

/** Nessuno dice a volpe e orso cosa fare: si controlla che cambino idea quando cambiano il corpo, il posto e chi c'è intorno. */
type Bestia = Animal & { kind: Beast };
type Chi = [Beast, number, number, Partial<Animal>?];
const lupi = (n: number, d = 34): Chi[] => Array.from({ length: n }, (_, i) => ['lupo', d + 2 * i, 6 * i, { home: 77, energy: 0.4 }]);
/** Un orso, dei lupi e una carcassa: cosa sceglie, appena la vede. */
const carcassa = (n: number, su: Partial<Animal> = {}, stagione = 140): Menu => {
  const { w, a, x, y } = prato([['orso', 0, 0, { energy: 0.3, ...su }], ...lupi(n)], 1);
  w.time = stagione;
  w.corpses.push({ x: x + 34, y, kind: 'capriolo', t: 0, taken: false, meat: 5, full: 5, dir: 0, di: 77 } as never);
  w.fauna.golosi['pesa'](a[0] as Bestia, menu(a[0]), false);
  return menu(a[0]);
};
/** Una volpe e un topo che fruscia a quella distanza, con quanta sicurezza sa dov'è. */
const topo = (d: number, sicuro: number, su: Partial<Animal> = {}): string => {
  const { w, a } = prato([['volpe', 0, 0, { energy: 0.35, ...su }], ['topo', d, 0, { moving: true }]], 1);
  percepisce(w, a[0], a[1], 'udito', DT);
  const t = cervello(a[0]).traccia!;
  t.sicuro = sicuro;
  return w.fauna.golosi.comePrenderlo(a[0], t, d).nome;
};

test('lo stesso boccone vale di più per chi ha fame, e prima del letargo l’orso non è mai sazio', () => {
  const { w, a } = prato([['orso', 0, 0], ['volpe', 9, 0]]);
  const [orso, volpe] = a;
  const vale = (b: Animal, energy: number): number => serve(w, Object.assign(b, { energy }), 0.2);
  expect(vale(volpe, 0.2)).toBeGreaterThan(2 * vale(volpe, 0.7));
  w.time = 0.3 * YEAR;
  const estate = [ingordigia(w, orso), vale(orso, 0.75)];
  w.time = 0.65 * YEAR;
  const autunno = [ingordigia(w, orso), vale(orso, 0.75)];
  expect(autunno[0]).toBeGreaterThan(estate[0]);
  expect(autunno[1]).toBeGreaterThan(2 * estate[1]);
  expect(ingordigia(w, volpe)).toBe(0);
});

test('la volpe sente il topo che si muove nell’erba, e quello fermo no', () => {
  const sente = (moving: boolean): boolean => {
    const { w, a } = prato([['volpe', 0, 0], ['topo', -48, 0, { moving }]], 1);
    return w.fauna.golosi['prede'](a[0] as Bestia, a[0].genes.sense).some(([b, come]) => b === a[1] && come === 'udito');
  };
  expect(sente(true)).toBe(true);
  expect(sente(false)).toBe(false);
});

test('sul topo non fa sempre la stessa mossa: da lontano si accosta, incerta ascolta, sicura balza', () => {
  expect(topo(9, 1)).toBe('balzargli sopra');
  expect(topo(9, 0.2)).not.toBe('balzargli sopra');
  expect(topo(32, 0.9)).not.toBe('balzargli sopra');
  const mosse = new Set<string>();
  for (const d of [3, 9, 14, 24, 40]) for (const s of [0.25, 0.6, 1]) mosse.add(topo(d, s));
  expect(mosse.size).toBeGreaterThanOrEqual(3);
});

test('in aria comanda la gravità: sale, ricade a terra e non resta mai appesa', () => {
  const { w, a } = prato([['volpe', 0, 0, { energy: 0.35 }], ['topo', 9, 0, { moving: true }]], 1);
  const [volpe, preda] = a as Bestia[];
  percepisce(w, volpe, preda, 'udito', DT);
  cervello(volpe).traccia!.sicuro = 1;
  const quote: number[] = [];
  for (let i = 0; i < 40 && (i === 0 || menu(volpe).salto); i++) {
    w.fauna.golosi.insidia(volpe, preda);
    quote.push(volpe.z);
  }
  expect(w.fauna.golosi.balzi).toBe(1);
  expect(Math.max(...quote)).toBeGreaterThan(2);
  expect(volpe.z).toBe(0);
  expect(menu(volpe).salto).toBeNull();
});

test('un lupo addosso fa scappare la volpe, uno lontano che dorme no', () => {
  const con = (d: number, su: Partial<Animal>): Animal => {
    const { w, a } = prato([['volpe', 0, 0, { dir: 0 }], ['lupo', d, 0, { dir: Math.PI, moving: true, vel: 12, ...su }]], 1);
    for (let i = 0; i < 20; i++) {
      const l = a[1];
      [l.px, l.py] = [l.x, l.y];
      if (l.moving) l.x -= l.vel * DT * 0.3;
      w.tick++;
      w.time += DT;
      w.fauna.golosi.allerta(a[0] as Bestia);
    }
    return a[0];
  };
  const vicino = con(16, {});
  expect(menu(vicino).pericolo?.kind).toBe('lupo');
  expect(vicino.cervello!.idee.length).toBeGreaterThanOrEqual(3);
  expect(menu(vicino).fuga!.nome).not.toBe('continuare');
  expect(menu(con(100, { state: 'dorme', moving: false })).pericolo).toBeNull();
});

test('l’orso affamato contende la carcassa a un lupo, a un branco la lascia', () => {
  expect(carcassa(0).meta!.fonte).toBe('carcassa');
  expect(carcassa(1).meta!.fonte).toBe('contesa');
  expect(carcassa(6).meta!.fonte).not.toBe('contesa');
  const { a } = prato([['orso', 0, 0], ...lupi(5)]);
  const p = [1, 2, 3, 5].map((n) => spunta(a[0], a.slice(1, n + 1)));
  for (let i = 1; i < p.length; i++) expect(p[i]).toBeLessThan(p[i - 1]);
  // Ferito si fida meno di sé.
  a[0].ferite = 0.8;
  expect(spunta(a[0], a.slice(1, 3))).toBeLessThan(p[1]);
});

test('la madre si mette in mezzo quando un lupo punta il piccolo; senza piccoli lo ignora', () => {
  const con = (figlio: boolean): { nome?: string; vinte: number } => {
    const { w, a } = prato([['orso', 0, 0, { female: true }], ['orso', 6, 5, { age: 160 }], ['lupo', 18, 0, { energy: 0.3 }]], 2);
    if (figlio) a[1].motherId = a[0].id;
    a[2].target = a[1].id;
    w.tick = 2 * a[0].id;
    w.fauna.golosi.allerta(a[0] as Bestia);
    return { nome: menu(a[0]).fuga?.nome, vinte: w.fauna.golosi.vinte };
  };
  expect(['caricare', 'mettersi davanti al piccolo', 'portare via i piccoli']).toContain(con(true).nome);
  expect(con(false).nome).toBeUndefined();
});

test('guardare cosa sentono non cambia il mondo, e il pannello ha strade da mostrare', () => {
  const { w, a } = prato([['volpe', 0, 0], ['topo', 14, 0, { moving: true }]], 1);
  w.fauna.golosi['pesa'](a[0] as Bestia, menu(a[0]), false);
  const prima = JSON.stringify(snapshot(w));
  const s = stimoli(w, a[0]);
  accese(a[0], s);
  expect(JSON.stringify(snapshot(w))).toBe(prima);
  expect(s.some((o) => /topo/.test(o.nome))).toBe(true);
  expect(a[0].cervello!.idee.length).toBeGreaterThanOrEqual(2);
  expect(a[0].cervello!.scelta).toBe(a[0].cervello!.idee[0]);
});

test('un mondo vero: scelgono entrambi, e il salvataggio riprende identico, anche da uno vecchio', () => {
  const m = new World('vista', 1);
  const scelte = new Set<string>();
  for (let i = 0; i < 600; i++) {
    m.step();
    for (const a of m.animals) if ((a.kind === 'volpe' || a.kind === 'orso') && a.cervello?.scelta) scelte.add(`${a.kind} ${a.cervello.scelta.nome}`);
  }
  for (const k of ['volpe', 'orso']) expect([...scelte].filter((s) => s.startsWith(k)).length).toBeGreaterThanOrEqual(3);
  const n = restore(structuredClone(snapshot(m)));
  const vecchio = restore(structuredClone(snapshot(m)));
  for (const a of vecchio.animals) if (a.kind === 'volpe' || a.kind === 'orso') delete (a as { cervello?: unknown }).cervello;
  for (let i = 0; i < 150; i++) for (const o of i < 40 ? [m, n, vecchio] : [m, n]) o.step();
  const dove = (o: World): string => o.animals.map((a) => `${a.id} ${a.x} ${a.y} ${a.state} ${a.cervello?.scelta?.nome}`).join('\n');
  expect(dove(n)).toBe(dove(m));
  expect(vecchio.animals.some((a) => a.kind === 'orso' && a.cervello)).toBe(true);
});
