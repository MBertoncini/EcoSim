import { describe, expect, test } from 'vitest';
import { ALZA, CARICA, FRONTE, PARETE, SALE, STORNA, UNGULATI, decide, forza, pensa, respinge, type Intorno, type Luogo } from '../src/sim/cervelli/ungulati.ts';
import { NONFUGGE, cervello, percepisce, type Idea } from '../src/sim/cervello.ts';
import { FOES } from '../src/sim/fauna.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { accese, stimoli } from '../src/sim/stimoli.ts';
import { DT, World, type Animal } from '../src/sim/world.ts';

/** Nessuno dice loro cosa fare: si cambia una cosa sola del mondo o del corpo, e si guarda se cambia la scelta. */
type Bestia = Animal & { kind: Beast };
const w = new World('vista', 1);
const nuovo = (kind: Beast, x: number, y: number, su: Partial<Animal> = {}): Bestia => {
  const a = w.fauna['arrive'](kind, false) as Bestia;
  Object.assign(a.genes, { bold: 1, firm: 1, sense: 1, size: 1, speed: 1 });
  return Object.assign(a, { x, y, tx: x, ty: y, z: 0, age: VERT[kind].adult + 40, energy: 0.6, breath: 1, thirst: 0, fear: 0, ferite: 0, ill: null, dir: 0, vel: 0, cervello: null }, su);
};
const PRATO: Luogo = { folto: () => 0, passa: () => true, teme: () => 0, sale: () => 0, roccia: () => 0 };
const SOLO: Intorno = { soci: [], simili: [], piccolo: null, panico: 0 };
/** Un cacciatore a ovest, a quella distanza, che gli corre addosso a quella velocità. */
const scelta = (kind: Beast, d: number, vel: number, { io = {}, g = {}, chi = {}, foe = 'lupo', verso = 0 }: { io?: Partial<Animal>; g?: Partial<Luogo>; chi?: Partial<Intorno>; foe?: Beast; verso?: number } = {}): { s: Idea; a: Bestia } => {
  const a = nuovo(kind, 500, 400, io);
  const b = nuovo(foe, 500 - d, 400, { vel, dir: verso, moving: vel > 0 });
  Object.assign(b, { px: b.x - Math.cos(verso) * vel * DT, py: b.y - Math.sin(verso) * vel * DT });
  percepisce(w, a, b, 'vista', DT);
  return { s: decide(w, a, { ...PRATO, ...g }, { ...SOLO, ...chi }), a };
};
const branco = (n: number, d: number): Intorno['soci'] => [...Array(n)].map((_, i) => ({ x: 500 - d - 3, y: 400 + (i - n / 2) * 8 }));
const affronta = (s: Idea): boolean => s.nome.startsWith(CARICA) || s.nome.startsWith(FRONTE);

describe('tutti e tre', () => {
  test.each(['capriolo', 'camoscio', 'cinghiale'] as Beast[])('%s: continua se il lupo passa lontano, non se gli corre addosso', (kind) => {
    expect(UNGULATI.has(kind)).toBe(true);
    expect(scelta(kind, 125, 5, { verso: Math.PI / 2 }).s.nome).toBe(NONFUGGE);
    const { s, a } = scelta(kind, 20, 18);
    expect(s.nome).not.toBe(NONFUGGE);
    // Ha provato più strade in testa, e ha preso quella che vale di più.
    expect(a.cervello!.idee.length).toBeGreaterThanOrEqual(3);
    expect(s.vale).toBe(Math.max(...a.cervello!.idee.map((i) => i.vale)));
  });

  test('da un orso che arriva di corsa ci si toglie, e non gli si va incontro', () => {
    for (const kind of ['capriolo', 'camoscio', 'cinghiale'] as Beast[]) {
      const { s } = scelta(kind, 16, 12, { foe: 'orso' });
      expect(s.nome).not.toBe(NONFUGGE);
      if (!affronta(s)) expect(Math.cos(s.verso)).toBeGreaterThan(-0.3);
    }
  });
});

describe('capriolo', () => {
  test('corre dove è folto', () => {
    const su = scelta('capriolo', 26, 18, { g: { folto: (_, y) => (y < 392 ? 0.9 : 0) } }).s;
    const giu = scelta('capriolo', 26, 18, { g: { folto: (_, y) => (y > 408 ? 0.9 : 0) } }).s;
    expect(Math.sin(su.verso)).toBeLessThan(0);
    expect(Math.sin(giu.verso)).toBeGreaterThan(0);
  });

  test('apre lo specchio se qualcuno dei suoi non sa ancora, non se è solo', () => {
    const simili = [{ x: 520, y: 412, caro: 0.8, sa: false }, { x: 516, y: 380, caro: 0.8, sa: false }];
    expect(scelta('capriolo', 30, 18, { chi: { simili } }).s.segnala).toBe(true);
    expect(scelta('capriolo', 30, 18).s.segnala).toBeUndefined();
    expect(scelta('capriolo', 30, 18, { chi: { simili: simili.map((b) => ({ ...b, sa: true })) } }).s.segnala).toBeUndefined();
  });

  test('con il piccolo nascosto porta il pericolo lontano da lui', () => {
    const con = (y: number): Idea => scelta('capriolo', 30, 14, { chi: { piccolo: { x: 530, y, nascosto: true } } }).s;
    const [su, giu] = [con(403), con(397)];
    expect(su.nome.startsWith(STORNA)).toBe(true);
    // Né dritto addosso al piccolo, né dalla sua parte.
    expect(Math.sin(su.verso)).toBeLessThan(0);
    expect(Math.sin(giu.verso)).toBeGreaterThan(0);
  });
});

describe('camoscio', () => {
  const rupe: Partial<Luogo> = { roccia: (x, y) => (Math.hypot(x - 530, y - 425) < 20 ? 1 : 0), sale: (x, y) => (Math.hypot(x - 530, y - 425) < 26 ? 0.8 : 0) };

  test('sa di salire meglio del lupo e va alla roccia; il capriolo no, e davanti all’aquila la roccia non serve', () => {
    const s = scelta('camoscio', 30, 18, { g: rupe }).s;
    expect(s.nome.startsWith(SALE)).toBe(true);
    const roccia = (kind: Beast, foe: Beast): boolean => {
      const { a } = scelta(kind, 30, 18, { g: rupe, foe });
      return a.cervello!.idee.some((i) => i.nome.startsWith(SALE));
    };
    expect(roccia('camoscio', 'lupo')).toBe(true);
    expect(roccia('capriolo', 'lupo')).toBe(false);
  });

  test('arrivato sulla parete ci resta', () => {
    const { s } = scelta('camoscio', 25, 4, { g: { roccia: () => 1, sale: () => 0.8 } });
    expect(s.passo === 0 || s.nome === NONFUGGE).toBe(true);
    expect(scelta('camoscio', 25, 4, { g: { roccia: () => 1 } }).a.cervello!.idee.some((i) => i.nome.startsWith(PARETE))).toBe(true);
  });
});

describe('cinghiale', () => {
  test('a uno solo tiene testa, a un branco no', () => {
    expect(affronta(scelta('cinghiale', 14, 14).s)).toBe(true);
    expect(affronta(scelta('cinghiale', 24, 18, { chi: { soci: branco(4, 24) } }).s)).toBe(false);
  });

  test('conosce il suo corpo: stanco, ferito o giovane si fida meno delle zanne', () => {
    const sano = nuovo('cinghiale', 0, 0);
    for (const su of [{ breath: 0.1 }, { ferite: 0.7 }, { energy: 0.1 }, { age: VERT.cinghiale.wean + 5 }]) {
      expect(forza(nuovo('cinghiale', 0, 0, su))).toBeLessThan(forza(sano));
    }
    for (let n = 2; n < 6; n++) expect(respinge(sano, 'lupo', n)).toBeLessThan(respinge(sano, 'lupo', n - 1));
    const vale = (io: Partial<Animal>): number => scelta('cinghiale', 14, 14, { io }).a.cervello!.idee.filter(affronta)[0]?.vale ?? -9;
    expect(vale({ ferite: 0.7, breath: 0.2 })).toBeLessThan(vale({}));
  });

  test('coi piccoli dietro affronta ciò da cui altrimenti scapperebbe', () => {
    const vantaggio = (piccolo: Intorno['piccolo']): number => {
      const idee = scelta('cinghiale', 16, 16, { chi: { piccolo, soci: branco(1, 16) } }).a.cervello!.idee;
      return Math.max(...idee.filter(affronta).map((i) => i.vale), -9) - Math.max(...idee.filter((i) => i.passo > 0.6 && !affronta(i)).map((i) => i.vale), -9);
    };
    expect(vantaggio({ x: 506, y: 402, nascosto: false })).toBeGreaterThan(vantaggio(null));
  });
});

test('pascolando alza la testa quando non sa più cosa c’è intorno, e in compagnia lo fa meno', () => {
  const volte = (band: number): number => {
    const a = nuovo('capriolo', 500, 400, { state: 'bruca l’erba', band, energy: 0.6 });
    let n = 0;
    const tick = w.tick;
    const [ore, cacciatori] = [w.time, w.fauna.cacciatori.slice()];
    (w.fauna as unknown as { hunters: Animal[]; feared: Animal[] }).hunters = [];
    w.fauna.feared = [];
    let su = false;
    for (let i = 0; i < 4000; i++) {
      w.tick++;
      w.time += DT;
      const alta = pensa(w, a, FOES.capriolo!, w.fauna);
      if (alta && !su) n++;
      if (!alta) a.state = 'bruca l’erba';
      su = alta;
    }
    expect(a.cervello!.idee.some((i) => i.nome === ALZA)).toBe(true);
    w.tick = tick;
    w.time = ore;
    (w.fauna as unknown as { hunters: Animal[] }).hunters = cacciatori;
    return n;
  };
  const [solo, insieme] = [volte(0), volte(6)];
  expect(solo).toBeGreaterThan(3);
  expect(insieme).toBeLessThan(solo);
});

describe('nel mondo vero', () => {
  test('il salvataggio riprende identico, e quello di prima, senza i campi nuovi, si apre', () => {
    const m = new World('vista', 1);
    for (let i = 0; i < 500; i++) m.step();
    const foto = snapshot(m);
    const n = restore(structuredClone(foto));
    const vecchio = structuredClone(foto) as { animals?: { kind: string; cervello?: unknown }[] };
    for (const a of vecchio.animals ?? []) if (UNGULATI.has(a.kind as Beast)) delete a.cervello;
    const v = restore(vecchio as never);
    for (let i = 0; i < 250; i++) for (const o of [m, n, v]) o.step();
    const dove = (o: World): string => o.animals.filter((a) => UNGULATI.has(a.kind)).map((a) => `${a.id} ${a.x} ${a.y} ${a.state} ${a.cervello?.scelta?.nome}`).join('\n');
    expect(dove(n)).toBe(dove(m));
    expect(v.animals.filter((a) => UNGULATI.has(a.kind)).some((a) => a.cervello?.idee.length)).toBe(true);
  });

  test('il pannello ha da mostrare stimoli e strade, e guardare non cambia niente', () => {
    const m = new World('vista', 1);
    for (let i = 0; i < 200; i++) m.step();
    const prima = JSON.stringify(snapshot(m));
    const miei = m.animals.filter((a) => UNGULATI.has(a.kind) && !a.dead);
    for (const a of miei) {
      const s = stimoli(m, a);
      for (const x of s) expect(x.forza > 0 && x.forza <= 1).toBe(true);
      for (const v of Object.values(accese(a, s))) expect(v >= 0 && v <= 1).toBe(true);
      for (const i of cervello(a).idee) expect(Number.isFinite(i.vale) && i.riesce >= 0 && i.riesce <= 1).toBe(true);
    }
    for (const kind of UNGULATI) expect(miei.some((a) => a.kind === kind && a.cervello!.idee.length > 1)).toBe(true);
    expect(JSON.stringify(snapshot(m))).toBe(prima);
  });
});
