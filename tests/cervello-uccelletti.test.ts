import { expect, test } from 'vitest';
import { cervello, type Cervello } from '../src/sim/cervello.ts';
import { UCCELLETTI, conArco, credono, penne, spiaNidi, stimoliUccelletti, uccelletto } from '../src/sim/cervelli/uccelletti.ts';
import { RAZZIA } from '../src/sim/razzia.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { VERT, type Beast, type Kind } from '../src/sim/species.ts';
import { stimoli } from '../src/sim/stimoli.ts';
import { DT, H, W, World, dist, type Animal } from '../src/sim/world.ts';

/** Nessuno dice agli uccelli piccoli cosa fare: si controlla che scelgano cose sensate, e diverse quando le cose stanno diversamente. */
type Bestia = Animal & { kind: Beast };
const w = new World('vista', 1);
/** Sempre lo stesso bel giorno di primavera, e nessun altro in giro: conta solo chi si mette in scena. */
const pulisci = (): void => {
  Object.assign(w, { light: 1, rain: 0, nebbia: 0 });
  w.time = 0.2 * 480;
  w.animals.length = 0;
  w.fauna.dens.length = 0;
  w.fauna['denById'].clear();
  w.fauna['kids'].clear();
  w.fauna['grown'].clear();
};
const nuovo = (kind: Beast, x: number, y: number, su: Partial<Animal> = {}): Bestia => {
  const a = w.fauna['arrive'](kind, false) as Bestia;
  return Object.assign(a, { x, y, px: x, py: y, z: 0, age: VERT[kind].adult + 40, energy: 0.4, breath: 1, thirst: 0, fear: 0, ferite: 0, ill: null, dir: 0, vel: 0, timer: 0, target: 0, home: 0, moving: false, cervello: null }, su);
};
const passa = (a: Bestia, secondi: number, porta = false, sazio = false, ogni?: (c: Cervello) => void): void => {
  for (let i = 0; i < secondi / DT; i++) {
    w.tick++;
    w.time += DT;
    a.px = a.x;
    a.py = a.y;
    uccelletto(w, a, porta, sazio);
    ogni?.(a.cervello!);
  }
};
const bosco = ((): [number, number] => {
  let [top, x, y] = [0, 0, 0];
  for (let u = 150; u < W - 150; u += 30) for (let v = 120; v < H - 120; v += 30) {
    let n = 0;
    w.treesNear(u, v, 60, (t) => void (n += w.sturdy(t) ? 1 : 0));
    if (n > top && !w.isWater(u, v)) [top, x, y] = [n, u, v];
  }
  return [x, y];
})();

test('la cincia fruga un ramo finché rende, poi lo lascia per un altro', () => {
  pulisci();
  const a = nuovo('cinciallegra', ...bosco, { z: 14 });
  const alberi = new Set<number>();
  let [fermo, nomi] = [0, new Set<string>()];
  passa(a, 120, false, false, (c) => {
    a.energy = 0.4;
    if (a.perch) alberi.add(a.perch);
    if (!a.moving) fermo++;
    if (c.scelta) nomi.add(c.scelta.nome);
  });
  expect(alberi.size).toBeGreaterThan(3);
  expect(alberi.size).toBeLessThan(25);
  expect(fermo / (120 / DT)).toBeGreaterThan(0.45);
  expect(nomi.has('frugare ancora questo ramo')).toBe(true);
  expect(nomi.has('provare un altro albero')).toBe(true);
});

test('chi sente che il posto rende resta, chi non trova più niente cambia', () => {
  const sceglie = (kind: Beast, resa: number): string => {
    pulisci();
    const a = nuovo(kind, ...bosco, { z: 14 });
    passa(a, 12);
    for (let i = 0; i < 400 && !penne(w, a).qui; i++) passa(a, DT);
    const p = penne(w, a);
    expect(p.qui).not.toBeNull();
    p.resa = resa;
    cervello(a).t = -9;
    passa(a, DT);
    return a.cervello!.scelta!.nome;
  };
  for (const k of ['cinciallegra', 'cuculo', 'gruccione', 'pettirosso'] as const) {
    expect(sceglie(k, 2.5)).toMatch(/ancora|aspettare qui|appendersi/);
    expect(sceglie(k, 0)).not.toMatch(/ancora|aspettare qui/);
  }
});

test('la rondine e il gruccione mirano a dove la preda sarà', () => {
  for (const kind of ['rondine', 'gruccione'] as const) {
    pulisci();
    const a = nuovo(kind, ...bosco, { z: 9, energy: 0.3 });
    const b = nuovo('topo', bosco[0] + 20, bosco[1] + 6);
    Object.assign(b, { kind: kind === 'rondine' ? 'effimera' : 'ape', z: 9, moving: true });
    w.around = ((_x: number, _y: number, _r: number, fn: (q: Animal, d: number) => void) => fn(b, dist(b.x - a.x, b.y - a.y))) as typeof w.around;
    let davanti = 0;
    for (let i = 0; i < 60 && !b.dead; i++) {
      b.px = b.x;
      b.x += 3 * DT;
      b.py = b.y;
      passa(a, DT);
      const s = a.cervello!.scelta;
      if (a.target === b.id && s && dist(b.x - a.x, b.y - a.y) > 6) davanti = Math.max(davanti, s.x - b.x);
    }
    delete (w as Partial<World>).around;
    expect(davanti, kind).toBeGreaterThan(0.5);
  }
});

test('il gruccione batte l’ape sul ramo se ha tempo, e non la porta mai armata ai piccoli', () => {
  const prende = (energy: number, porta: boolean): string[] => {
    for (let prova = 0; prova < 20; prova++) {
      pulisci();
      const a = nuovo('gruccione', ...bosco, { z: 9, energy });
      const b = nuovo('topo', bosco[0] + 0.5, bosco[1], { z: 9 });
      b.kind = 'ape' as never;
      const c = cervello(a);
      penne(w, a);
      a.target = b.id;
      a.timer = 9;
      c.traccia = { id: b.id, kind: 'ape', name: 'un’ape', x: b.x, y: b.y, vx: 0, vy: 0, sicuro: 1, come: 'vista', corre: 0 };
      passa(a, DT, porta);
      if (b.dead) return c.idee.map((i) => i.nome).concat(penne(w, a).ape ? 'batte' : 'ingoia');
    }
    throw new Error('mai presa');
  };
  expect(prende(0.7, false).at(-1)).toBe('batte');
  expect(prende(0.06, false).at(-1)).toBe('ingoia');
  const figli = prende(0.06, true);
  expect(figli.at(-1)).toBe('batte');
  expect(figli).not.toContain('ingoiarla subito');
});

test('il pettirosso scaccia chi è più debole di lui, non chi è più forte', () => {
  const vale = (mia: number, sua: number): number => {
    pulisci();
    const a = nuovo('pettirosso', ...bosco, { female: false, energy: 0.9 });
    const b = nuovo('pettirosso', bosco[0] + 12, bosco[1], { female: false, energy: 0.9 });
    a.genes.size = mia;
    b.genes.size = sua;
    a.genes.bold = 1;
    w.fauna['settle'](a, 'pettirosso');
    const d = w.fauna.den(a.home)!;
    Object.assign(d, { x: bosco[0], y: bosco[1] });
    w.fauna.others = (() => [a, b]) as never;
    passa(a, DT, false, true);
    delete (w.fauna as Partial<typeof w.fauna>).others;
    return a.cervello!.idee.find((i) => i.nome.startsWith('scacciare'))?.riesce ?? 0;
  };
  expect(vale(1.15, 0.9)).toBeGreaterThan(0.7);
  expect(vale(0.9, 1.15)).toBeLessThan(0.5);
});

const nido = (custode: boolean): { a: Bestia; d: ReturnType<typeof w.fauna.den>; uova: () => Animal } => {
  pulisci();
  const mamma = nuovo('pettirosso', ...bosco, { female: true });
  w.fauna['settle'](mamma, 'pettirosso');
  const d = w.fauna.den(mamma.home)!;
  mamma.sire = { id: 0, name: 'Bo', gen: 1, genes: { ...mamma.genes } };
  const uovo = w.lay(mamma, d.x, d.y, d.z);
  uovo.home = d.id;
  w.fauna['kids'].set(d.id, [uovo]);
  Object.assign(mamma, custode ? { x: d.x, y: d.y } : { x: d.x + 120, y: d.y });
  const a = nuovo('cuculo', d.x + 18, d.y, { z: 14, female: true, energy: 0.9, load: 1 });
  penne(w, a).nidi = [{ id: d.id, x: d.x, y: d.y, t: w.time, padrone: custode, no: 0 }];
  w.fauna.others = ((k: Kind) => (k === 'pettirosso' ? [mamma] : [])) as never;
  return { a, d, uova: () => uovo };
};
test('il cuculo entra se il padrone è via; se c’è pesa il rischio e aspetta', () => {
  const via = nido(false);
  spiaNidi(w, via.a, via.uova);
  expect(via.a.cervello!.scelta!.nome).toBe('infilarsi nel nido del pettirosso');
  let dentro = null;
  for (let i = 0; i < 60 && !dentro; i++) {
    w.time += DT;
    dentro = spiaNidi(w, via.a, via.uova);
  }
  expect(dentro).not.toBeNull();
  expect(dentro!.visto).toBe(false);
  const c = nido(true);
  spiaNidi(w, c.a, c.uova);
  const entra = c.a.cervello!.idee.find((i) => i.nome.startsWith('infilarsi'))!;
  expect(entra.rischio).toBeGreaterThan(0.1);
  expect(entra.vale).toBeLessThan(via.a.cervello!.idee.find((i) => i.nome.startsWith('infilarsi'))?.vale ?? 1);
  expect(c.a.cervello!.idee.some((i) => i.nome.startsWith('aspettare'))).toBe(true);
  delete (w.fauna as Partial<typeof w.fauna>).others;
});
test('chi è sul nido può scacciare il cuculo, che per un po’ non ci riprova', () => {
  let scacciata = 0;
  for (let prova = 0; prova < 40 && !scacciata; prova++) {
    const { a, uova } = nido(true);
    for (let i = 0; i < 400; i++) {
      w.time += DT;
      if (spiaNidi(w, a, uova)) break;
      if (a.state === 'scappa dal padrone del nido') {
        scacciata++;
        expect(penne(w, a).nidi[0].no).toBeGreaterThan(w.time);
        break;
      }
    }
  }
  delete (w.fauna as Partial<typeof w.fauna>).others;
  expect(scacciata).toBe(1);
});

test('con un ladro vicino ai piccoli la cincia grida o tace, e il nido si nota meno', () => {
  pulisci();
  const a = nuovo('cinciallegra', ...bosco, { z: 12, energy: 0.8 });
  w.fauna['settle'](a, 'cinciallegra');
  const d = w.fauna.den(a.home)!;
  Object.assign(a, { x: d.x + 6, y: d.y });
  d.odore = 0.8;
  a.sire = { id: 0, name: 'Bo', gen: 1, genes: { ...a.genes } };
  const uovo = w.lay(a, d.x, d.y, d.z);
  w.fauna['kids'].set(d.id, [uovo, uovo, uovo]);
  const b = nuovo('scoiattolo', d.x + 8, d.y + 3, { state: [...RAZZIA][0], target: d.id });
  Object.defineProperty(w.fauna, 'cacciatori', { value: [b], configurable: true });
  const odore = d.odore;
  passa(a, 2);
  expect(a.state).toMatch(/allarme|tace/);
  expect(a.cervello!.idee.length).toBe(3);
  expect(d.odore).toBeLessThan(odore);
  delete (w.fauna as unknown as Record<string, unknown>).cacciatori;
});

test('nel pannello arrivano stimoli, strade spiegate e archi da disegnare; il mondo si salva e si riprende uguale', () => {
  const m = new World('gamma', 1);
  const visti = new Set<string>();
  for (let i = 0; i < 130; i++) {
    m.step();
    for (const a of m.animals) {
      const c = a.cervello;
      if (!UCCELLETTI.has(a.kind) || !c?.penne || m.time - c.penne.t > 1) continue;
      visti.add(a.kind);
      for (const q of c.idee) {
        expect(Number.isFinite(q.vale + q.riesce + q.x + q.y), q.nome).toBe(true);
        expect(q.dice).toBeTruthy();
      }
      if (i % 40 === 0) {
        for (const q of conArco(a)) if (q.via) expect(q.via.flat().every(Number.isFinite)).toBe(true);
        expect(credono(a)).not.toContain('undefined');
        for (const q of stimoliUccelletti(m, a)) expect(stimoli(m, a).some((s) => s.nome === q.nome)).toBe(true);
      }
    }
  }
  expect(visti.size).toBeGreaterThan(2);
  const foto = structuredClone(snapshot(m));
  const n = restore(structuredClone(foto));
  for (let i = 0; i < 20; i++) {
    m.step();
    n.step();
  }
  // La griglia dei cespugli rinasce un po’ diversa a ogni ripresa: si confronta chi sceglie cosa, non l’ultimo decimale.
  const dove = (o: World): string => o.animals.filter((a) => UCCELLETTI.has(a.kind)).map((a) => `${a.id} ${a.state} ${a.cervello?.scelta?.nome} ${a.x.toFixed(1)}`).join('\n');
  expect(dove(n)).toBe(dove(m));
});
