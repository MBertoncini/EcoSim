import { expect, test } from 'vitest';
import { cervello, percepisce } from '../src/sim/cervello.ts';
import { PICCHIA, PIOMBA, corrente, progettaAgguato, progettaPicchiata, quotaPortata, rapace, stimoliRapaci, vola, type Volo } from '../src/sim/cervelli/rapaci.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { stimoli } from '../src/sim/stimoli.ts';
import { DT, H, W, World, dist, type Animal } from '../src/sim/world.ts';

/** Nessuno dice al rapace cosa fare: si controlla che scelga cose sensate, e diverse quando le cose stanno diversamente. */
type Bestia = Animal & { kind: Beast };
const w = new World('vista', 1);
w.light = 1;
w.rain = 0;
w.nebbia = 0;
const nuovo = (kind: Beast, x: number, y: number, su: Partial<Animal> = {}): Bestia => {
  const a = w.fauna['arrive'](kind, false) as Bestia;
  return Object.assign(a, { x, y, z: 0, age: VERT[kind].adult + 40, energy: 0.4, breath: 1, thirst: 0, fear: 0, ferite: 0, ill: null, dir: 0, vel: 0, timer: 0, cervello: null }, su);
};
/** Il centro del prato più largo, senza folto dove infilarsi: altrimenti a decidere è il cespuglio, non l’aquila. */
const [PX, PY] = ((): [number, number] => {
  let [x, y, top] = [0, 0, Infinity];
  for (let u = 200; u < W - 200; u += 20) for (let v = 160; v < H - 160; v += 20) {
    if (w.isWater(u, v)) continue;
    let s = w.steep(u, v);
    for (let i = 0; i < 24; i++) {
      const k = w.cell(u + Math.cos(i) * (8 + i * 2), v + Math.sin(i) * (8 + i * 2));
      s += Math.max(w.shade[k], w.frutti.brush[k]);
    }
    if (s < top) [x, y, top] = [u, v, s];
  }
  return [x, y];
})();
const attacca = (su: Partial<Animal>, d = 90, preda: Beast = 'marmotta', porta = false): { idea: ReturnType<typeof progettaPicchiata>; a: Bestia } => {
  const a = nuovo('aquila', PX - d, PY, { z: 32, vel: 10, energy: 0.3, ...su });
  const b = nuovo(preda, PX, PY, { state: 'bruca l’erba' });
  percepisce(w, a, b, 'vista', DT);
  return { idea: progettaPicchiata(w, a, b, porta), a };
};
const ascolta = (raggio: number, colpi: number, su: Partial<Animal> = {}, d = 22): { nome: string; riesce: number; a: Bestia } => {
  const a = nuovo('allocco', PX - d, PY, { z: 18, energy: 0.3, ...su });
  const b = nuovo('topo', PX, PY);
  const c = cervello(a);
  c.traccia = { id: b.id, kind: 'topo', name: b.name, x: PX, y: PY, vx: 0, vy: 0, sicuro: 1, come: 'udito', corre: 0, raggio };
  c.ali = { t: w.time, visti: [], meta: null, daQui: w.time, colonna: [0, 0], cade: false, colpi, sentito: w.time };
  const s = progettaAgguato(w, a, false);
  return { nome: s.nome, riesce: c.idee.find((i) => i.nome.startsWith('piombare'))!.riesce, a };
};

test('cadendo si accelera e la quota si spende; planando nell’aria calda si sale gratis', () => {
  const s: Volo = { x: PX - 60, y: PY, z: 45, v: 8, dir: 0 };
  let v = 0;
  for (let i = 0; i < 25; i++) {
    vola(w, s, PX, PY, 0, true, 8, DT);
    if (i > 2) expect(s.v).toBeGreaterThan(v);
    v = s.v;
  }
  expect(s.v).toBeGreaterThan(15);
  expect(s.z).toBeLessThan(40);
  // Tra tutti i punti, quello dove l'aria sale di più e quello dove non sale: si parte bassi e si gira in cerchio.
  const sale = (x: number, y: number): { z: number; costo: number } => {
    const q: Volo = { x, y, z: 12, v: 7, dir: 0 };
    let costo = 0;
    for (let i = 0; i < 120; i++) costo += vola(w, q, x + Math.cos(i * 0.09) * 10, y + Math.sin(i * 0.09) * 10, 40, false, 7, DT);
    return { z: q.z, costo };
  };
  const punti: [number, number, number][] = [];
  for (let u = 150; u < W - 150; u += 25) for (let q = 120; q < H - 120; q += 25) punti.push([corrente(w, u, q), u, q]);
  punti.sort((p, q) => q[0] - p[0]);
  const [forte, fiacca] = [punti[0], punti[punti.length - 1]];
  expect(forte[0]).toBeGreaterThan(fiacca[0] + 0.3);
  expect(sale(forte[1], forte[2]).costo).toBeLessThan(sale(fiacca[1], fiacca[2]).costo * 0.6);
});

test('di notte e sotto la pioggia l’aria non porta', () => {
  const giorno = corrente(w, PX, PY);
  w.light = 0;
  const notte = corrente(w, PX, PY);
  Object.assign(w, { light: 1, rain: 2 });
  const pioggia = corrente(w, PX, PY);
  w.rain = 0;
  expect(giorno).toBeGreaterThan(notte);
  expect(giorno).toBeGreaterThan(pioggia);
});

test('l’aquila affamata attacca, quella sazia non rischia la risalita', () => {
  expect(attacca({ energy: 0.25 }).idea).not.toBeNull();
  expect(attacca({ energy: 0.99 }).idea).toBeNull();
});

test('non attacca sempre allo stesso modo: dipende da quota, distanza e preda', () => {
  const nomi = new Set<string>();
  for (const z of [4, 14, 30, 45]) for (const d of [35, 90, 160]) for (const preda of ['marmotta', 'lepre'] as Beast[]) nomi.add(attacca({ z }, d, preda).idea?.nome ?? '-');
  expect(nomi.size).toBeGreaterThanOrEqual(3);
});

test('immagina la strada con la quota, e finisce a terra', () => {
  const { a } = attacca({});
  const via = cervello(a).idee.find((i) => i.nome === 'buttarsi da qui')!.via!;
  expect(via[0][2]).toBeGreaterThan(25);
  expect(via.at(-1)![2]).toBeLessThan(3);
});

test('di una preda pesante al nido ne porta un pezzo, e sotto le chiome non ci crede', () => {
  const b = nuovo('marmotta', PX, PY);
  expect(quotaPortata(b)).toBeLessThan(1);
  expect(quotaPortata(nuovo('scoiattolo', PX, PY))).toBe(1);
  expect(quotaPortata(nuovo('marmotta', PX, PY, { age: 5 }))).toBeGreaterThan(quotaPortata(b));
  const migliore = (x: Bestia): number => Math.max(...cervello(x).idee.map((i) => i.riesce));
  const aperto = migliore(attacca({}).a);
  const k = [...w.shade];
  w.shade.fill(0.95);
  const chiuso = migliore(attacca({}).a);
  w.shade.set(k);
  expect(chiuso).toBeLessThan(aperto * 0.7);
});

test('l’allocco si fida di un fruscio preciso, e aspetta se è vago', () => {
  const preciso = ascolta(0.7, 5);
  const vago = ascolta(5, 1);
  expect(preciso.nome).toMatch(/^piombare/);
  expect(vago.nome).not.toMatch(/^piombare/);
  expect(preciso.riesce).toBeGreaterThan(vago.riesce * 2);
});

test('la pioggia copre i rumori: sa che aspettare rende meno', () => {
  const vale = (): number => cervello(ascolta(4, 3).a).idee.find((i) => i.nome.startsWith('aspettare'))!.vale;
  const asciutto = vale();
  w.rain = 2;
  const bagnato = vale();
  w.rain = 0;
  expect(bagnato).toBeLessThan(asciutto);
});

test('di ciò che sente ha un posto incerto, che i fruscii stringono e il silenzio allarga', () => {
  const m = new World('vista', 1);
  const a = m.fauna['arrive']('allocco', false) as Bestia;
  const b = m.fauna['arrive']('topo', false) as Bestia;
  Object.assign(b, { x: PX, y: PY, z: 0, age: 90, energy: 0.5 });
  Object.assign(a, { x: PX - 24, y: PY, z: 18, age: 900, energy: 0.3, perch: m.trees[0].id, timer: 0, cervello: null });
  m.animals = [a, b];
  m.fauna.census();
  m.around = (x, y, r, fn): void => {
    if (dist(b.x - x, b.y - y) <= r) fn(b, dist(b.x - x, b.y - y));
  };
  m.light = 0;
  const raggi: number[] = [];
  const passo = (muove: boolean): void => {
    m.tick++;
    m.time += DT;
    b.moving = muove;
    Object.assign(a, { x: PX - 24, y: PY, z: 18, perch: m.trees[0].id, moving: false });
    const c = cervello(a);
    // Qui interessa cosa sente, non cosa decide.
    if (c.ali) Object.assign(c.ali, { meta: null, cade: false });
    c.no = 0;
    rapace(m, a, false);
    if (c.traccia?.raggio) raggi.push(c.traccia.raggio);
  };
  for (let i = 0; i < 80; i++) passo(true);
  expect(raggi.length).toBeGreaterThan(5);
  expect(Math.min(...raggi)).toBeLessThan(raggi[0] * 0.8);
  const prima = raggi.at(-1)!;
  for (let i = 0; i < 20; i++) passo(false);
  expect(raggi.at(-1)!).toBeGreaterThan(prima);
});

test('vita vera: pensano, il salvataggio riprende identico, e uno vecchio senza cervello si apre', () => {
  const m = new World('vista', 1);
  for (const k of ['aquila', 'allocco'] as const) for (let i = 0; i < 2; i++) m.animals.push(Object.assign(m.fauna['arrive'](k, true), { energy: 0.35, age: 900 }));
  const stati = new Set<string>();
  for (let i = 0; i < 450; i++) {
    m.step();
    for (const a of m.animals) if (a.kind === 'aquila' || a.kind === 'allocco') {
      stati.add(a.state);
      expect(Number.isFinite(a.x + a.y + a.z + a.energy + a.vel)).toBe(true);
    }
  }
  expect(m.animals.some((a) => (a.kind === 'aquila' || a.kind === 'allocco') && a.cervello?.ali)).toBe(true);
  expect(stati.size).toBeGreaterThan(3);
  const foto = structuredClone(snapshot(m));
  const n = restore(structuredClone(foto));
  const dove = (o: World): string => o.animals.filter((a) => a.kind === 'aquila' || a.kind === 'allocco').map((a) => `${a.id} ${a.x} ${a.y} ${a.z} ${a.state} ${a.cervello?.scelta?.nome}`).join('\n');
  for (let i = 0; i < 150; i++) {
    m.step();
    n.step();
  }
  expect(dove(n)).toBe(dove(m));
  for (const a of (foto as { animals?: Record<string, unknown>[] }).animals ?? []) delete a.cervello;
  const v = restore(foto as never);
  for (let i = 0; i < 50; i++) v.step();
  expect(v.animals.every((a) => a.cervello !== undefined)).toBe(true);
});

test('gli stimoli di chi vola parlano di aria e di rumori, e guardarli non cambia il mondo', () => {
  const m = new World('vista', 1);
  for (const k of ['aquila', 'allocco'] as const) m.animals.push(Object.assign(m.fauna['arrive'](k, true), { energy: 0.35, age: 900 }));
  for (let i = 0; i < 60; i++) m.step();
  const prima = JSON.stringify(snapshot(m));
  for (const a of m.animals.filter((o) => o.kind === 'aquila' || o.kind === 'allocco')) for (const s of stimoli(m, a)) expect(s.forza).toBeGreaterThan(0);
  expect(JSON.stringify(snapshot(m))).toBe(prima);
  expect(stimoliRapaci).toBeTypeOf('function');
});

test('le parole di chi piomba restano quelle che il disegno conosce', () => {
  expect([PICCHIA, PIOMBA]).toEqual(['scende in picchiata', 'piomba in silenzio']);
});
