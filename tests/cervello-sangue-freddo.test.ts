import { expect, test } from 'vitest';
import { nuovaCasa } from '../src/sim/casa.ts';
import { cervello, type Cervello } from '../src/sim/cervello.ts';
import { PENSA_FREDDO, acquattato, allerta, lasciaCoda, rana, rettile, siVede, sole, type Rettile } from '../src/sim/cervelli/sangue-freddo.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import type { Kind } from '../src/sim/species.ts';
import { accese, stimoli } from '../src/sim/stimoli.ts';
import { DT, World, dist, type Animal } from '../src/sim/world.ts';
import { aSangueFreddo, credeFreddo, saFreddo } from '../src/ui/cervello-freddo.ts';

/** Nessuno dice a questi animali cosa fare: si cambia una cosa per volta, il caldo, la fame, chi arriva, e si guarda cosa scelgono più spesso. */
const w = new World('lenza', 1);
w.light = 1;
/** Un punto asciutto e aperto, al sole, e uno sulla riva. */
const cerca = (bene: (x: number, y: number) => number): [number, number] => {
  let m: [number, number, number] = [0, 0, -Infinity];
  for (let x = 40; x < 400; x += 3) for (let y = 40; y < 400; y += 3) if (w.inside(x, y, 20) && !w.isWater(x, y)) {
    const v = bene(x, y);
    if (v > m[2]) m = [x, y, v];
  }
  return [m[0], m[1]];
};
const PRATO = cerca((x, y) => sole(w, x, y) + Math.min(1, Math.max(0, w.basin(x, y).d - w.basin(x, y).level) / 60) - w.paura.cover(w, x, y));
const RIVA = ((): [number, number] => {
  // Sul bordo, con l'acqua fonda a un salto verso il centro.
  for (let i = 0; i < w.ponds.length; i++) for (let g = 0; g < 6.3; g += 0.2) for (let m = 0; m < 2; m += 0.2) {
    const q = w.bank(i, g, m);
    if (!q || w.isWater(q[0], q[1])) continue;
    const { pond, d, level } = w.basin(q[0], q[1]);
    const h = Math.atan2(pond.y - q[1], pond.x - q[0]);
    const f = w.basin(q[0] + Math.cos(h) * 7, q[1] + Math.sin(h) * 7);
    if (level > 0.35 && d < level + 0.5 && f.d < f.level * 0.88) return q;
  }
  throw new Error('nessuna riva');
})();
let qui = PRATO;
let intorno: Animal[] = [];
w.around = (x, y, r, fn) => {
  for (const b of intorno) if (dist(b.x - x, b.y - y) < r) fn(b, dist(b.x - x, b.y - y));
};
w.vista.vede = () => true;
const nuovo = (kind: Kind, dx = 0, dy = 0, su: Partial<Animal> = {}): Animal => {
  const [x, y] = [qui[0] + dx, qui[1] + dy];
  const a = w.addAnimal(kind, x, y, { ...w.freshGenes(), size: 1, speed: 1, sense: 1, cold: 1, bold: 1, firm: 1 });
  return Object.assign(a, { x, y, px: x, py: y, z: 0, age: 900, energy: 0.6, breath: 1, fear: 0, tail: 1, dir: 0, tx: x, ty: y, vel: 0, moving: false, cooldown: 0, timer: 0, target: 0, home: 0, state: 'esplora', female: true, cervello: null }, su);
};
const corre = (a: Animal, vx: number, vy: number): Animal => Object.assign(a, { moving: true, px: a.x - vx * DT, py: a.y - vy * DT });
type Quadro = { attorno?: Animal[]; caldo?: number; ama?: boolean; fuga?: boolean } & Partial<Cervello>;
/** Lo rimette quaranta volte nella stessa situazione e conta cosa sceglie. */
function sceglie(a: Animal, { attorno = [], caldo = 0.9, ama = false, fuga = false, ...mente }: Quadro = {}): { spesso: string; quota: (n: string) => number } {
  Object.assign(w, { rain: 0, light: 1, here: 1, nebbia: 0 });
  intorno = [a, ...attorno];
  const fermo = { ...a };
  const altri = attorno.map((b) => ({ ...b }));
  const conta = new Map<string, number>();
  for (let i = 0; i < 40; i++) {
    Object.assign(a, fermo, { cervello: null });
    attorno.forEach((b, j) => Object.assign(b, altri[j]));
    Object.assign(cervello(a), { caldo, scaldato: w.time, resa: 0.5, ...mente });
    if (a.kind === 'rana') rana(w, a);
    else if (fuga) allerta(w, a as Rettile);
    else rettile(w, a as Rettile, ama);
    const n = cervello(a).idee[0]?.nome ?? '-';
    conta.set(n, (conta.get(n) ?? 0) + 1);
  }
  Object.assign(a, fermo);
  return { spesso: [...conta].sort((p, q) => q[1] - p[1])[0][0], quota: (n) => (conta.get(n) ?? 0) / 40 };
}

test('la rana lancia la lingua a ciò che passa, se ha fame; sazia lo lascia andare', () => {
  qui = RIVA;
  const mosca = corre(nuovo('effimera', 1.5, 0, { z: 1 }), 0, 1);
  // Non tutto ciò che passa lo vede: conta quante volte ci prova, affamata e sazia.
  const affamata = sceglie(nuovo('rana', 0, 0, { energy: 0.25 }), { attorno: [mosca] }).quota('scattare con la lingua');
  const sazia = sceglie(nuovo('rana', 0, 0, { energy: 0.97 }), { attorno: [mosca] }).quota('scattare con la lingua');
  expect(affamata).toBeGreaterThan(0.05);
  expect(sazia).toBe(0);
});

test('la rana vede chi le attraversa davanti molto prima di chi le viene dritto e piano', () => {
  qui = RIVA;
  const a = nuovo('rana');
  const dritta = corre(nuovo('cicogna', 5, 0), -1, 0);
  const traverso = corre(nuovo('cicogna', 5, 0), 0, 3);
  expect(siVede(nuovo('cicogna', 5, 0), a, 5)).toBe(0);
  expect(siVede(dritta, a, 5)).toBeLessThan(0.2);
  expect(siVede(traverso, a, 5)).toBeGreaterThan(0.8);
  expect(sceglie(a, { attorno: [corre(nuovo('cicogna', 2.5, 0, { target: a.id }), -2, 4)] }).spesso).toBe('tuffarsi in acqua');
});

test('fredda la lucertola si scalda, calda va a cercare da mangiare, e se scotta si leva dal sole', () => {
  qui = PRATO;
  const a = nuovo('lucertola', 0, 0, { energy: 0.45 });
  expect(sceglie(a, { caldo: 0.15 }).spesso).toBe('scaldarsi al sole');
  expect(sceglie(a, { caldo: 0.95 }).spesso).toBe('frugare tra i sassi');
  // Scotta: va dove rinfresca davvero, e se un riparo non c'è non resta a cuocere aspettandolo.
  const { cover } = w.paura;
  const nudo = PRATO;
  w.paura.cover = (_, x, y) => (dist(x - nudo[0], y - nudo[1]) > 2 ? 0.9 : 0);
  expect(sceglie(Object.assign(a, { energy: 0.95 }), { caldo: 1.2, visto: -1 }).spesso).toBe('mettersi all’ombra');
  a.cervello = null;
  Object.assign(cervello(a), { caldo: 1.2, scaldato: w.time, resa: 0.5 });
  rettile(w, a as Rettile, false);
  expect(acquattato(w, a.cervello!.casaX!, a.cervello!.casaY!)).toBeLessThan(0.3);
  const { vicini } = w.massi;
  w.paura.cover = () => 0;
  w.massi.vicini = () => {};
  const chiome = w.shade.slice();
  w.shade.fill(0);
  expect(sceglie(Object.assign(a, { energy: 0.4 }), { caldo: 1.2, visto: -1 }).spesso).not.toBe('mettersi all’ombra');
  w.paura.cover = cover;
  w.massi.vicini = vicini;
  w.shade.set(chiome);
});

test('il freddo toglie fiducia nello scatto: la stessa cavalletta vale meno', () => {
  qui = PRATO;
  const a = nuovo('lucertola', 0, 0, { energy: 0.4 });
  const cavalletta = corre(nuovo('cavalletta', 1.8, 0), 0, 1);
  const stima = (caldo: number): number => {
    sceglie(a, { attorno: [cavalletta], caldo });
    Object.assign(a, { cervello: null });
    Object.assign(cervello(a), { caldo, scaldato: w.time, resa: 0.5 });
    rettile(w, a as Rettile, false);
    return cervello(a).idee.find((i) => i.nome === 'scattare sulla preda')?.vale ?? 0;
  };
  expect(stima(0.95)).toBeGreaterThan(stima(0.1) + 0.02);
  // Presa una cavalletta, serve la prossima.
  let scatti = 0;
  for (let i = 0; i < 20; i++) {
    const preda = corre(nuovo('cavalletta', 1.8, 0), 0, 1);
    Object.assign(a, { cervello: null, energy: 0.4, x: qui[0], y: qui[1] });
    Object.assign(cervello(a), { caldo: 0.95, scaldato: w.time, resa: 0.5 });
    intorno = [a, preda];
    rettile(w, a as Rettile, false);
    if (cervello(a).idee[0].nome === 'scattare sulla preda') scatti++;
  }
  expect(scatti).toBeGreaterThan(14);
});

test('la vipera aspetta, morde chi arriva a tiro, e con poco veleno ne risparmia', () => {
  qui = PRATO;
  const a = nuovo('vipera', 0, 0, { energy: 0.45 });
  expect(sceglie(Object.assign(a, { energy: 0.7 }), { resa: 0.9 }).spesso).toBe('restare in agguato');
  Object.assign(a, { energy: 0.45 });
  const topo = nuovo('topo', 1.2, 0);
  const s = sceglie(a, { attorno: [topo] });
  expect(s.quota('mordere a fondo') + s.quota('mordere risparmiando veleno')).toBeGreaterThan(0.9);
  // Una ghiandola quasi vuota non uccide: il morso vale meno.
  const vale = (veleno: number): number => {
    Object.assign(a, { cervello: null });
    Object.assign(cervello(a), { caldo: 0.9, scaldato: w.time, resa: 0.5, veleno });
    Object.assign(topo, { dead: false, x: a.x + 1.2, y: a.y, px: a.x + 1.2, py: a.y });
    intorno = [a, topo];
    rettile(w, a as Rettile, false);
    return Math.max(...cervello(a).idee.filter((i) => i.nome.startsWith('mordere')).map((i) => i.riesce), 0);
  };
  expect(vale(1)).toBeGreaterThan(vale(0.1) + 0.2);
});

test('affamata in un posto che non rende, la vipera va ad aspettare davanti alla tana di topi che sente, non a una vuota', () => {
  qui = PRATO;
  const case_ = w.fauna.dens;
  const tana = nuovaCasa(900001, 'topo', qui[0] + 24, qui[1], 0, -1);
  const vuota = { ...nuovaCasa(900002, 'topo', qui[0], qui[1] + 12, 0, -1), vuota: 1 };
  const verso = (dens: typeof case_): number => {
    w.fauna.dens = dens;
    const a = nuovo('vipera', 0, 0, { energy: 0.15 }) as Rettile;
    Object.assign(cervello(a), { caldo: 0.9, resa: 0.02, scaldato: w.time });
    intorno = [];
    rettile(w, a, false);
    return Math.hypot(a.cervello!.giroX! - tana.x, a.cervello!.giroY! - tana.y);
  };
  expect(verso([vuota, tana])).toBeLessThan(2.5);
  expect(verso([vuota])).toBeGreaterThan(8);
  w.fauna.dens = case_;
});

test('dopo il morso la vipera lascia andare il topo, e poi ne segue l’odore', () => {
  qui = PRATO;
  const a = nuovo('vipera', 0, 0, { energy: 0.3 }) as Rettile;
  for (let prova = 0; prova < 30 && !a.cervello?.morsa; prova++) {
    const topo = nuovo('topo', 1, 0);
    intorno = [a, topo];
    Object.assign(a, { cervello: null, x: qui[0], y: qui[1], timer: 0, target: 0, state: 'esplora' });
    Object.assign(cervello(a), { caldo: 0.9, scaldato: w.time, resa: 0.5 });
    rettile(w, a, false);
    if (a.cervello!.morsa) {
      expect(topo.dead).toBe(false);
      expect(a.cervello!.veleno!).toBeLessThan(1);
    }
  }
  expect(a.cervello!.morsa).toBeDefined();
  rettile(w, a, false);
  expect(cervello(a).idee[0].nome).toBe('seguire la preda morsa');
  expect(a.state).toBe('segue la preda morsa');
  expect(credeFreddo(a)).toMatch(/Ha morso/);
});

test('chi scappa pesa le sue armi: la vipera soffia o morde solo da vicino, la biscia ha l’acqua e la finzione', () => {
  qui = PRATO;
  const a = nuovo('vipera');
  const nemico = (d: number): Animal => nuovo('corvo', d, 0, { target: a.id });
  const idee = (b: Animal, chi: Animal): string[] => {
    Object.assign(chi, { cervello: null, state: 'fugge', dead: false });
    Object.assign(cervello(chi), { caldo: 0.9, scaldato: w.time });
    intorno = [chi, b];
    allerta(w, chi as Rettile);
    return cervello(chi).idee.map((i) => i.nome);
  };
  expect(idee(nemico(1.5), a).some((n) => n.startsWith('mordere') || n === 'soffiare')).toBe(true);
  expect(idee(nemico(6), a).some((n) => n.startsWith('mordere') || n === 'soffiare')).toBe(false);
  qui = RIVA;
  const s = nuovo('biscia');
  const i = idee(nuovo('cicogna', 2, 0, { target: s.id }), s);
  expect(i).toContain('tuffarsi in acqua');
  expect(i).toContain('fingersi morta');
});

test('la coda si lascia una volta sola', () => {
  qui = PRATO;
  let lasciate = 0;
  for (let i = 0; i < 60; i++) {
    const a = nuovo('lucertola');
    const b = nuovo('biscia', -1, 0);
    if (!lasciaCoda(w, a, b)) continue;
    lasciate++;
    expect(a.tail).toBe(0);
    expect(a.cervello!.idee.map((x) => x.nome)).toContain('divincolarsi');
    expect(lasciaCoda(w, a, b)).toBe(false);
  }
  expect(lasciate).toBeGreaterThan(25);
  expect(lasciate).toBeLessThan(60);
});

const noi = (o: World): Animal[] => o.animals.filter((a) => PENSA_FREDDO.has(a.kind));
/** Una primavera: i quattro sono svegli. */
const sveglio = (passi: number): World => {
  const m = new World('lenza', 1);
  for (let i = 0; i < passi; i++) m.step();
  return m;
};
const insieme = (o: World): string => noi(o).map((a) => `${a.id} ${a.x} ${a.y} ${a.energy} ${a.state} ${JSON.stringify(a.cervello)}`).join('\n');

test('nel mondo ognuno pesa più di una possibilità, la scelta è la migliore, e il pannello la sa dire', () => {
  const m = sveglio(500);
  const nomi = new Map<Kind, Set<string>>();
  for (let i = 0; i < 300; i++) {
    m.step();
    if (i % 10) continue;
    for (const a of noi(m)) {
      const c = a.cervello;
      if (!c?.scelta || !c.idee.length) continue;
      expect(c.idee.length).toBeGreaterThan(1);
      expect(c.idee.length).toBeLessThanOrEqual(5);
      for (let k = 1; k < c.idee.length; k++) expect(c.idee[k].vale).toBeLessThanOrEqual(c.idee[k - 1].vale);
      for (const x of c.idee) expect(x.dice).toBeTruthy();
      expect(Number.isFinite(a.x + a.y + a.z + a.energy + c.caldo! + c.idee[0].vale)).toBe(true);
      expect(aSangueFreddo(a)).toBe(true);
      expect(saFreddo(a).length).toBeGreaterThan(5);
      expect(`${credeFreddo(a)}${saFreddo(a)}`).not.toMatch(/undefined|NaN/);
      (nomi.get(a.kind) ?? nomi.set(a.kind, new Set()).get(a.kind)!).add(c.scelta.nome);
    }
  }
  for (const k of PENSA_FREDDO) expect(nomi.get(k)?.size ?? 0, k).toBeGreaterThanOrEqual(3);
});

test('un salvataggio riaperto continua identico; uno di prima si apre lo stesso; guardare non cambia niente', () => {
  const m = sveglio(600);
  const prima = JSON.stringify(snapshot(m));
  for (const a of noi(m)) {
    const s = stimoli(m, a);
    for (const x of s) expect(x.forza > 0 && x.forza <= 1, x.nome).toBe(true);
    for (const v of Object.values(accese(a, s))) expect(v >= 0 && v <= 1).toBe(true);
  }
  expect(JSON.stringify(snapshot(m))).toBe(prima);
  const n = restore(structuredClone(snapshot(m)));
  // Chi cerca riparo legge la mappa dei cespugli: riaperta dev'essere la stessa, non quella ridisegnata con le misure di adesso.
  expect(n.frutti.brush.every((b, k) => b === m.frutti.brush[k])).toBe(true);
  const vecchio = structuredClone(snapshot(m)) as unknown as { world: { animals: Record<string, unknown>[] } };
  vecchio.world.animals.forEach((a, i) => {
    if (i % 2) delete a.cervello;
    else if (a.cervello) for (const k of ['casaX', 'casaY', 'resa', 'giroX', 'giroY', 'caldo', 'scaldato', 'veleno', 'morsa', 'nonAma']) delete (a.cervello as Record<string, unknown>)[k];
  });
  const v = restore(vecchio as never);
  for (let i = 0; i < 150; i++) for (const o of [m, n, v]) o.step();
  expect(insieme(n)).toBe(insieme(m));
  for (const a of noi(v)) expect(Number.isFinite(a.x + a.y + a.z + a.energy + (a.cervello?.caldo ?? 0))).toBe(true);
});
