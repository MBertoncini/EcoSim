import { describe, expect, test } from 'vitest';
import { AFFACCIA, ALTROVE, APRE, ASPETTA_DENTRO, CHIUSO, DIETRO, ESCE, FISCHIA, IMMOBILE, MANGIA, PALLA, PICCOLI, QUI, RITTA, SCARTO, SEPPELLISCE, SOCCHIUDE, STATO_PALLA, STATO_TANA, TANA, TRONCO, decide, decideUscita, ghianda, margine, pastoMarmotta, pastoTopo, vigila, type Ripari } from '../src/sim/cervelli/piccoli.ts';
import { CERCA, CONO, INSEGUE, cacciaEco, decideEco, grida, incrocio, sonar, type Eco } from '../src/sim/cervelli/pipistrello.ts';
import { NONFUGGE, PENSA, cervello, percepisce, type Idea } from '../src/sim/cervello.ts';
import { hidden } from '../src/sim/world.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { VERT, type Beast, type Kind } from '../src/sim/species.ts';
import { accese, stimoli } from '../src/sim/stimoli.ts';
import { DT, World, type Animal } from '../src/sim/world.ts';

/** Si cambia una cosa sola del mondo o del corpo, e si guarda se cambia la scelta. */
type Bestia = Animal & { kind: Beast };
const w = new World('vista', 1);
const nuovo = (kind: Beast, x: number, y: number, su: Partial<Animal> = {}): Bestia => {
  const a = w.fauna['arrive'](kind, false) as Bestia;
  Object.assign(a.genes, { bold: 1, firm: 1, sense: 1, size: 1, speed: 1 });
  return Object.assign(a, { x, y, tx: x, ty: y, z: 0, age: VERT[kind].adult + 40, energy: 0.6, breath: 1, thirst: 0, fear: 0, ferite: 0, ill: null, dir: 0, vel: 0, cervello: null }, su);
};
/** Un cacciatore a ovest, a quella distanza, con quella velocità e quella direzione. */
const scelta = (kind: Beast, foe: Beast, d: number, vel: number, r: Ripari = {}, io: Partial<Animal> = {}, verso = 0): { s: Idea; a: Bestia; nomi: string[] } => {
  const a = nuovo(kind, 500, 400, io);
  const b = nuovo(foe, 500 - d, 400, { vel, dir: verso, moving: vel > 0 });
  Object.assign(b, { px: b.x - Math.cos(verso) * vel * DT, py: b.y - Math.sin(verso) * vel * DT });
  percepisce(w, a, b, 'vista', DT);
  const s = decide(w, a, r);
  return { s, a, nomi: a.cervello!.idee.map((i) => i.nome) };
};
const a = (d: number): { x: number; y: number } => ({ x: 500 + d, y: 400 });
const vale = (c: { a: Bestia }, nome: string): number => c.a.cervello!.idee.find((i) => i.nome === nome)?.vale ?? -Infinity;

describe('tutti', () => {
  test('pesano più strade e prendono quella che vale di più; non stanno tra chi caccia ragionando', () => {
    for (const k of PICCOLI) {
      expect(PENSA.has(k)).toBe(false);
      const { a: io, s } = scelta(k as Beast, 'volpe', 8, 9, { tana: a(6), folto: { ...a(9), copre: 0.7 }, tronchi: [{ ...a(7), id: 3, s: 1 }] });
      expect(io.cervello!.idee.length).toBeGreaterThanOrEqual(3);
      expect(s.vale).toBe(Math.max(...io.cervello!.idee.map((i) => i.vale)));
      for (const i of io.cervello!.idee) expect(i.dice).toBeTruthy();
    }
  });
  test('una volpe lontana che passa di traverso non vale una corsa', () => {
    const nome = (k: Beast): string => scelta(k, 'volpe', 38, 4, { tana: a(10), tronchi: [{ ...a(8), id: 3, s: 1 }] }, {}, Math.PI / 2).s.nome;
    expect([nome('topo'), nome('scoiattolo')]).toEqual([NONFUGGE, NONFUGGE]);
    // La marmotta ha l'occhio lungo e la tana vicina: può permettersi di guardare meglio.
    expect([NONFUGGE, RITTA]).toContain(nome('marmotta'));
  });
  test('il vantaggio si conta in secondi, e chi sta in mezzo lo azzera', () => {
    const { a: io } = scelta('marmotta', 'volpe', 30, 12);
    const t = io.cervello!.traccia!;
    expect(margine(io, t, 510, 400, 12)).toBeGreaterThan(margine(io, t, 530, 400, 12));
    expect(margine(io, t, 465, 400, 12)).toBeLessThan(0);
    expect(margine(io, t, 510, 400, 12, 1)).toBeCloseTo(margine(io, t, 510, 400, 12) - 1, 5);
  });
});

describe('topo', () => {
  test('al buco se è vicino; con l’allocco addosso e il buco lontano si ferma', () => {
    expect(scelta('topo', 'allocco', 16, 12, { tana: a(2) }).s.nome).toBe(TANA);
    const lontano = scelta('topo', 'allocco', 12, 9, { tana: a(60), folto: { ...a(30), copre: 0.2 } });
    expect(lontano.s.nome).toBe(IMMOBILE);
    expect(lontano.nomi).toContain(TANA);
  });
  test('restare fermi serve contro chi ascolta, non contro chi guarda allo scoperto', () => {
    const gufo = scelta('topo', 'allocco', 14, 9);
    const cicogna = scelta('topo', 'cicogna', 14, 9);
    expect(gufo.a.cervello!.idee.find((i) => i.nome === IMMOBILE)!.rischio).toBeLessThan(cicogna.a.cervello!.idee.find((i) => i.nome === IMMOBILE)!.rischio / 2);
  });
  test('all’ultimo momento scarta di lato', () => {
    expect(scelta('topo', 'volpe', 4.5, 15, { tana: a(50), folto: { ...a(40), copre: 0.1 } }).s.nome).toBe(SCARTO);
  });
  test('affamato rischia di più allo scoperto; sazio cerca il coperto o ascolta', () => {
    const pancia = (energy: number): { s: Idea; qui: number } => {
      const io = nuovo('topo', 500, 400, { energy, fear: 0.4 });
      const s = pastoTopo(w, io);
      return { s, qui: io.cervello!.idee.find((i) => i.nome === QUI)!.vale };
    };
    expect(pancia(0.15).qui).toBeGreaterThan(pancia(0.9).qui);
    expect(pancia(0.1).s.nome).toBe(QUI);
    expect(pancia(0.97).s.nome).not.toBe(QUI);
  });
});

describe('riccio', () => {
  test('la volpe vicina: si arrotola. Lontana e distratta: tira dritto', () => {
    expect(scelta('riccio', 'volpe', 5, 8).s.nome).toBe(PALLA);
    expect(scelta('riccio', 'volpe', 22, 3, {}, {}, Math.PI / 2).s.nome).toBe(NONFUGGE);
  });
  test('con il folto a un passo e la volpe ancora lontana può filarsela: dipende da quanto è vicina', () => {
    const folto = { ...a(3), copre: 0.9 };
    const filare = (d: number): number => vale(scelta('riccio', 'volpe', d, 6, { folto }), 'filarsela piano') - vale(scelta('riccio', 'volpe', d, 6, { folto }), PALLA);
    expect(filare(20)).toBeGreaterThan(filare(6));
  });
  test('resta chiuso finché il dubbio pesa, poi annusa, e si riapre quando la fame conta di più', () => {
    const dopo = (da: number, energy: number): string => decideUscita(w, scelta('riccio', 'volpe', 3, 6, {}, { energy, fear: 0.6 }).a, da).nome;
    expect(dopo(0.5, 0.7)).toBe(CHIUSO);
    expect([SOCCHIUDE, APRE]).toContain(dopo(20, 0.7));
    expect(dopo(60, 0.3)).toBe(APRE);
  });
  test('non si riapre davanti al naso della volpe', () => {
    const [x, y] = [700, 400];
    const io = nuovo('riccio', x, y, { energy: 0.3, state: STATO_PALLA });
    const v = nuovo('volpe', x - 3, y, { state: 'esplora' });
    w.fauna['hunters'].push(v);
    for (let i = 0; i < 300; i++) {
      w.tick++;
      w.time += DT;
      expect(vigila(w, io, w.fauna)).toBe(true);
    }
    expect(io.cervello!.traccia?.id).toBe(v.id);
    w.fauna['hunters'].splice(w.fauna['hunters'].indexOf(v), 1);
    let chiuso = true;
    for (let i = 0; i < 900 && chiuso; i++) {
      w.tick++;
      w.time += DT;
      chiuso = vigila(w, io, w.fauna);
    }
    expect(chiuso).toBe(false);
  });
});

describe('scoiattolo', () => {
  test('sceglie il tronco che raggiunge prima, non quello più vicino alla volpe', () => {
    const { s } = scelta('scoiattolo', 'volpe', 16, 14, { tronchi: [{ x: 490, y: 400, id: 1, s: 1 }, { x: 512, y: 404, id: 2, s: 1 }] });
    expect(s.nome).toBe(TRONCO);
    expect(s.albero).toBe(2);
  });
  test('accanto al tronco ci gira dietro: dalla parte opposta al pericolo', () => {
    const { s } = scelta('scoiattolo', 'aquila', 20, 18, { tronchi: [{ x: 501.5, y: 400, id: 1, s: 1 }] });
    expect(s.nome).toBe(DIETRO);
    expect(s.x).toBeGreaterThan(501.5);
  });
  test('affamato mangia, sazio seppellisce, guardato cerca un altro posto', () => {
    const prima = w.tick;
    const anno = w.time;
    while (w.yearPhase < 0.62 || w.yearPhase > 0.7) w.time += 5;
    const con = (energy: number, x = 300): Bestia => {
      const io = nuovo('scoiattolo', x, 300, { energy });
      ghianda(w, io);
      return io;
    };
    expect(con(0.15).cervello!.scelta!.nome).toBe(MANGIA);
    expect([SEPPELLISCE, ALTROVE]).toContain(con(0.95).cervello!.scelta!.nome);
    const calmo = con(0.95);
    calmo.cervello = null;
    const ladri = w.around.bind(w);
    w.around = ((_x, _y, _r, fn) => fn(nuovo('corvo', 302, 300, { z: 0 }), 2)) as typeof w.around;
    w.vista.vede = () => true;
    const io = con(0.95);
    w.around = ladri;
    delete (w.vista as { vede?: unknown }).vede;
    expect(io.cervello!.scelta!.nome).toBe(ALTROVE);
    w.tick = prima;
    w.time = anno;
  });
});

describe('marmotta', () => {
  test('vicina al buco si drizza a guardare, lontana parte subito', () => {
    expect(scelta('marmotta', 'lupo', 42, 6, { tana: a(2) }).s.nome).toBe(RITTA);
    expect(scelta('marmotta', 'lupo', 42, 14, { tana: a(30) }).s.nome).toBe(TANA);
  });
  test('fischia se qualcuno dei suoi non sa ancora', () => {
    expect(scelta('marmotta', 'aquila', 30, 16, { tana: a(6), ignari: 2.5 }).s).toMatchObject({ nome: TANA + FISCHIA, segnala: true });
    expect(scelta('marmotta', 'aquila', 30, 16, { tana: a(6), ignari: 0 }).s.segnala).toBeUndefined();
  });
  test('più è lontana dalla tana e più brucare lì le pare rischioso', () => {
    const den = w.fauna['settle'](nuovo('marmotta', 400, 300), 'marmotta');
    const qui = (d: number): number => {
      const io = nuovo('marmotta', den.x + d, den.y, { home: den.id });
      pastoMarmotta(w, io, w.fauna);
      return io.cervello!.idee.find((i) => i.nome === QUI)!.rischio;
    };
    expect(qui(40)).toBeGreaterThan(qui(5));
  });
  test('dentro aspetta, poi mette fuori il muso, poi esce', () => {
    const dopo = (da: number, energy: number): string => decideUscita(w, scelta('marmotta', 'aquila', 20, 16, {}, { energy, fear: 0.5 }).a, da).nome;
    expect(dopo(0.5, 0.7)).toBe(ASPETTA_DENTRO);
    expect([AFFACCIA, ESCE]).toContain(dopo(16, 0.7));
    expect(dopo(80, 0.2)).toBe(ESCE);
  });
});

describe('pipistrello', () => {
  const eco = (id: number, x: number, y: number, su: Partial<Eco> = {}): Eco => ({ id, kind: 'effimera' as Kind, x, y, z: 5, vx: 0, vy: 0, sicuro: 1, volte: 3, ...su });
  const notte = (echi: Eco[], rami: [number, number][] = [], su: Partial<Animal> = {}): { s: Idea; a: Bestia } => {
    const io = nuovo('pipistrello', 500, 400, { z: 6, energy: 0.4, ...su });
    const so = Object.assign(sonar(cervello(io)), { echi, rami });
    return { s: decideEco(w, io, so), a: io };
  };
  test('mira a dove l’insetto sarà, non a dove l’ha sentito', () => {
    const io = nuovo('pipistrello', 500, 400);
    const p = incrocio(io, eco(1, 512, 400, { vy: 5 }), 14);
    expect(p.y).toBeGreaterThan(402);
    expect(p.secs).toBeGreaterThan(12 / 14);
  });
  test('di due insetti sceglie quello davanti, e un ramo in mezzo gli fa cambiare idea', () => {
    const davanti = eco(1, 510, 400);
    const dietro = eco(2, 492, 400);
    expect(notte([davanti, dietro]).s).toMatchObject({ nome: `${INSEGUE}un’effimera`, albero: 1 });
    expect(notte([eco(1, 510, 403), eco(2, 510, 396)], [[505, 401.5]]).s.albero).toBe(2);
  });
  test('un’eco vecchia e lontana non vale l’inseguimento', () => {
    expect(notte([eco(1, 524, 410, { sicuro: 0.2, vx: 6 })], [], { energy: 0.9 }).s.nome).toBe(CERCA);
  });
  test('sente solo chi batte le ali, e solo davanti a sé', () => {
    const io = nuovo('pipistrello', 300, 300, { z: 5, dir: 0 });
    const falena = (x: number, moving: boolean): Animal => Object.assign(w.animals.find((b) => b.kind === 'farfalla') ? { ...w.animals.find((b) => b.kind === 'farfalla')! } : nuovo('topo', x, 300), { kind: 'farfalla' as Kind, id: 9000 + x + (moving ? 0 : 500), x, y: 300, px: x, py: 300, z: 4, moving, state: 'vola', dead: false }) as Animal;
    const tutti = [falena(306, true), falena(294, true), falena(308, false)];
    const vero = w.around.bind(w);
    w.around = ((x, _y, _r, fn) => tutti.forEach((b) => fn(b, Math.abs(b.x - x)))) as typeof w.around;
    const s = grida(w, io);
    w.around = vero;
    expect(s.echi.map((e) => e.id)).toEqual([9306]);
    expect(CONO).toBeLessThan(Math.PI / 2);
  });
  test('più stringe, più grida', () => {
    const io = nuovo('pipistrello', 500, 400, { z: 5, timer: 0 });
    const so = sonar(cervello(io));
    const passo = (d: number): number => {
      Object.assign(so, { grido: w.time, ogni: 1, echi: [eco(-7, io.x + d, io.y)] });
      io.cervello!.scelta = { nome: 'x', verso: 0, passo: 1, x: 0, y: 0, vale: 1, riesce: 1, costo: 0, rischio: 0, albero: -7 };
      expect(cacciaEco(w, io)).toBe(true);
      return so.ogni;
    };
    expect(passo(18)).toBeGreaterThan(passo(9));
    expect(passo(9)).toBeGreaterThan(passo(3.5));
  });
});

describe('nel mondo', () => {
  const m = new World('vista', 1);
  for (let i = 0; i < 500; i++) m.step();
  const miei = (): Animal[] => m.animals.filter((b) => (PICCOLI.has(b.kind) || b.kind === 'pipistrello') && !b.dead);

  test('tutti finiscono per pensare, e nessuno resta rintanato per sempre', () => {
    const chi = new Set(miei().filter((b) => b.cervello?.idee.length).map((b) => b.kind));
    expect(chi.size).toBeGreaterThanOrEqual(3);
    for (const b of miei()) if (b.state === STATO_TANA) expect(m.time - (b.cervello?.guarda ?? 0)).toBeLessThan(120);
  });
  test('salvato e ripreso fa le stesse cose, anche da un salvataggio senza cervello', () => {
    const copia = restore(structuredClone(snapshot(m)));
    for (let i = 0; i < 60; i++) {
      m.step();
      copia.step();
    }
    const firma = (o: World): string => o.animals.filter((b) => PICCOLI.has(b.kind) || b.kind === 'pipistrello').map((b) => `${b.id} ${b.x.toFixed(4)} ${b.y.toFixed(4)} ${b.state}`).join('|');
    expect(firma(copia)).toBe(firma(m));
    const vecchio = structuredClone(snapshot(m));
    const nudo = restore(vecchio);
    for (const b of nudo.animals) delete (b as { cervello?: unknown }).cervello;
    for (let i = 0; i < 30; i++) nudo.step();
    expect(nudo.animals.length).toBeGreaterThan(0);
  });
  test('guardarli nel pannello non li cambia', () => {
    const prima = JSON.stringify(miei().map((b) => b.cervello));
    for (const b of miei()) if (!hidden(b)) accese(b, stimoli(m, b));
    expect(JSON.stringify(miei().map((b) => b.cervello))).toBe(prima);
  });
});
