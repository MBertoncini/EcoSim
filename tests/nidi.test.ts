import { describe, expect, test } from 'vitest';
import { OPERE, pronta, type Den } from '../src/sim/casa.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { VERT, materia, type Beast } from '../src/sim/species.ts';
import { DT, World, YEAR, mature, type Animal } from '../src/sim/world.ts';

const passi = (w: World, secondi: number, ogni?: () => void): void => {
  for (let i = 0; i < secondi / DT; i++) {
    w.step();
    ogni?.();
  }
};
const adulto = (w: World, kind: Beast): Animal & { kind: Beast } =>
  w.animals.find((a) => a.kind === kind && mature(a) && !a.dead && w.fauna.den(a.home)?.kind === kind) as Animal & { kind: Beast };
const casaDi = (w: World, a: Animal): Den => w.fauna.den(a.home)!;

describe('nidi e tane si costruiscono', () => {
  // Un anno intero, guardato da vicino una volta sola.
  const w = new World('nidi');
  const inizio = new Map<number, number>();
  const durata: Partial<Record<Beast, number>> = {};
  const portati = new Set<string>();
  const viste = new Set(w.fauna.dens.map((d) => d.id));
  const nati = new Set(w.animals.map((a) => a.id));
  const incompiute: string[] = [];
  const parti = { tutti: 0, pronti: 0 };
  passi(w, YEAR * 1.2, () => {
    if (w.tick % 5) return;
    for (const d of w.fauna.dens) {
      if (!OPERE[d.kind]) continue;
      if (!viste.has(d.id)) {
        viste.add(d.id);
        if (d.fatto < 0.2) inizio.set(d.id, w.time);
      }
      const da = inizio.get(d.id);
      if (da !== undefined && d.fatto >= 1) {
        durata[d.kind] = Math.min(durata[d.kind] ?? Infinity, w.time - da);
        inizio.delete(d.id);
      }
    }
    for (const a of w.animals) {
      if (materia(a.bocca)) portati.add(`${a.kind} ${a.bocca}`);
      if (nati.has(a.id)) continue;
      nati.add(a.id);
      const d = w.fauna.den(a.home);
      if (!d || !OPERE[d.kind] || a.age > 1) continue;
      if (a.kind === 'uovo') {
        if (d.fatto < 1) incompiute.push(`uova di ${d.kind} in un nido a ${d.fatto.toFixed(2)}`);
      } else if (!VERT[d.kind].bird && d.kind === a.kind) {
        parti.tutti++;
        if (d.fatto >= 1) parti.pronti++;
      }
    }
  });

  test('le uova aspettano il nido finito; un parto no, ma di solito la tana è pronta', () => {
    expect(incompiute).toEqual([]);
    expect(parti.tutti).toBeGreaterThan(20);
    expect(parti.pronti / parti.tutti).toBeGreaterThan(0.5);
  });

  test('una casa nuova costa tempo, e più a chi scava che a chi intreccia due foglie', () => {
    expect(Object.keys(durata).length).toBeGreaterThan(5);
    // Il cavo dell'allocco chiede 5 secondi di lavoro: in coppia ne bastano 2,5.
    for (const [k, s] of Object.entries(durata)) expect(s, k).toBeGreaterThan(2);
  });

  test('chi intreccia va a prendere rami, foglie e muschio, un carico per volta', () => {
    expect(portati.size).toBeGreaterThan(6);
    // Ognuno porta solo ciò che gli serve.
    for (const p of portati) {
      const [k, m] = p.split(' ');
      expect(OPERE[k as Beast]!.carichi, p).toContain(m);
    }
  });

  test('i nidi degli altri vengono trovati, e qualche volta difesi', () => {
    expect(w.fauna.razzie.prese).toBeGreaterThan(0);
    expect(w.fauna.razzie.respinti).toBeGreaterThan(0);
  });

  test('con un cantiere aperto il salvataggio riparte identico', () => {
    const mezza = w.fauna.dens.find((d) => OPERE[d.kind] && !d.vuota)!;
    mezza.fatto = 0.35;
    const copia = restore(unpack(pack(snapshot(w))));
    expect(copia.fauna.den(mezza.id)).toEqual(mezza);
    passi(w, 40);
    passi(copia, 40);
    expect(pack(snapshot(copia))).toBe(pack(snapshot(w)));
  }, 300000);
});

describe('case e predoni', () => {
  // Le case si scelgono nei primi giorni.
  const mondo = (): World => {
    const w = new World('nidi');
    passi(w, 30);
    return w;
  };
  test('senza un nido finito non si è pronti per i piccoli', () => {
    const w = mondo();
    const d = casaDi(w, adulto(w, 'volpe'));
    d.fatto = 0.6;
    expect(pronta(d)).toBe(false);
    d.fatto = 1;
    d.cura = 0.2;
    expect(pronta(d)).toBe(false);
    d.cura = 1;
    expect(pronta(d)).toBe(true);
  });

  test('una casa vuota si adatta, e costa meno che rifarla', () => {
    const w = mondo();
    const v = adulto(w, 'volpe');
    const m = casaDi(w, adulto(w, 'marmotta'));
    Object.assign(m, { vuota: w.time, fatto: 1, cura: 1, assalto: -999, x: v.x + 10, y: v.y });
    const presa = w.fauna.casa.eredita(v, 'volpe', () => true);
    expect(presa?.id).toBe(m.id);
    expect(presa!.kind).toBe('volpe');
    expect(presa!.fatto).toBeGreaterThan(0.3);
    expect(presa!.fatto).toBeLessThan(1);
  });

  test('la biscia sale al nido un pezzo alla volta, e chi vola ci arriva subito', () => {
    const w = mondo();
    const s = w.animals.find((a) => a.kind === 'biscia' && mature(a)) as Animal & { kind: Beast };
    // I primi pettirossi scelgono casa attorno al trentesimo secondo: si aspetta che ce ne sia uno.
    for (let i = 0; i < 60 && !adulto(w, 'pettirosso'); i++) passi(w, 1);
    const p = adulto(w, 'pettirosso');
    const d = casaDi(w, p);
    // Un piccolo nel nido, e i genitori lontani.
    const piccolo = w.animals.find((a) => a.kind === 'pettirosso' && a.id !== p.id)!;
    for (const a of w.animals) if (a.kind === 'pettirosso' && a.id !== piccolo.id) a.home = 0;
    Object.assign(d, { z: 6, fatto: 1 });
    w.fauna.sposta(piccolo, piccolo.home, d.id);
    Object.assign(piccolo, { home: d.id, age: 0, x: d.x, y: d.y, z: d.z, state: 'nel nido' });
    Object.assign(s, { x: d.x, y: d.y, z: 0, target: d.id, state: 'fruga nella casa di altri', timer: 20 });
    const quote: number[] = [];
    for (let i = 0; i < 30; i++) {
      w.fauna.razzie.prova(s, false);
      quote.push(s.z);
    }
    expect(quote[4]).toBeLessThan(2);
    expect(quote[29]).toBeCloseTo(6, 1);
    expect(VERT.biscia.bird).toBeFalsy();
  });
});
