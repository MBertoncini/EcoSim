import { nuovaCasa } from '../src/sim/casa.ts';
import { describe, expect, test } from 'vitest';
import type { Beast } from '../src/sim/species.ts';
import { compie, indole, inesperto, intento, limite, tenacia, vuole, STREMO } from '../src/sim/istinto.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { DT, World, YEAR, hidden, type Animal, type Genes } from '../src/sim/world.ts';

const adult = (w: World, kind: Beast, x: number, y: number): Animal => {
  const a = w.addAnimal(kind, x, y, w.freshGenes());
  a.age = 400;
  a.genes.firm = 1;
  a.thirst = 0;
  return a;
};

describe('proposito', () => {
  const w = new World('proposito');
  const a = adult(w, 'cicogna', 400, 400);
  const blank = (): void => {
    Object.assign(a, { mira: '', compiuto: true, miraDa: 0, pratica: inesperto() });
    a.genes.firm = 1;
  };

  test('chi ha scelto regge più fame di chi deve ancora scegliere, e ancora di più vicino alla meta', () => {
    blank();
    const prima = limite(w, a, 'cova', 0.6, 0.3, 10);
    vuole(w, a, 'cova');
    const lontano = limite(w, a, 'cova', 0.6, 0.3, 500);
    const vicino = limite(w, a, 'cova', 0.6, 0.3, 5);
    expect(prima).toBe(0.6);
    expect(lontano).toBeLessThan(prima);
    expect(vicino).toBeLessThan(lontano);
    // Allo stremo però si mangia, qualunque cosa si stesse facendo.
    expect(limite(w, a, 'cova', 0.6, 0, 0)).toBe(STREMO);
  });

  test('chi è nato tenace regge di più, e la vita insegna', () => {
    blank();
    vuole(w, a, 'cova');
    const tipico = limite(w, a, 'cova', 0.6, 0.3);
    a.genes.firm = 1.25;
    expect(limite(w, a, 'cova', 0.6, 0.3)).toBeLessThan(tipico);
    blank();
    for (let i = 0; i < 5; i++) {
      vuole(w, a, 'cova');
      compie(w, a);
      vuole(w, a, 'fame');
    }
    const esperta = tenacia(a, 'cova');
    expect(esperta).toBeGreaterThan(1.1);
    expect(indole(a)).toContain('espert');
    blank();
    for (let i = 0; i < 5; i++) {
      vuole(w, a, 'cova');
      vuole(w, a, 'fame');
    }
    expect(tenacia(a, 'cova')).toBeLessThan(0.9);
    // Mangiare non è cosa in cui si diventa più ostinati.
    expect(tenacia(a, 'fame')).toBe(1);
  });

  test('la tenacia si eredita', () => {
    const g = (firm: number): Genes => ({ ...w.freshGenes(), firm });
    const mean = (firm: number): number => Array.from({ length: 200 }, () => w.mixGenes(g(firm), g(firm)).firm).reduce((s, v) => s + v, 0) / 200;
    expect(mean(1.3)).toBeGreaterThan(mean(0.7) + 0.4);
  });

  test('i prati salvati prima ricevono il gene e i campi che mancano', () => {
    const s = structuredClone(snapshot(w));
    for (const b of (s.world as { animals: Partial<Animal>[] }).animals) {
      delete (b.genes as Partial<Genes>).firm;
      for (const k of ['mira', 'miraDa', 'compiuto', 'pratica'] as const) delete b[k];
    }
    const again = restore(unpack(pack(s)));
    expect(again.animals.every((b) => Number.isFinite(b.genes.firm) && b.mira === '' && b.pratica.cova === 0)).toBe(true);
    again.step();
  });
});

describe('nel prato', () => {
  /** Una cicogna con le uova, sulla strada del nido, mentre la fame passa la soglia a cui non sarebbe partita. */
  const verso = (energia: number, manca = 40): { w: World; a: Animal; arriva: () => boolean } => {
    const w = new World('verso-il-nido', 1);
    // Niente corvi: se uno razzia le uova mentre lei arriva, giustamente le difende invece di covare.
    w.animals = w.animals.filter((b) => b.kind !== 'corvo');
    w.time = YEAR + YEAR * 0.12 + 35;
    const tree = w.trees.filter((t) => t.state === 'vivo' && t.sp !== 2 && t.x > 300 && t.y > 300).sort((p, q) => q.s - p.s)[0];
    const a = adult(w, 'cicogna', tree.x + manca, tree.y);
    a.female = true;
    const den = nuovaCasa(w.newId(), 'cicogna', tree.x, tree.y, 30, tree.id);
    w.fauna.dens.push(den);
    (w.fauna as unknown as { denById: Map<number, typeof den> }).denById.set(den.id, den);
    a.home = den.id;
    a.sire = { id: 0, name: 'Padre', gen: 1, genes: w.freshGenes() };
    const e = w.lay(a, den.x, den.y, den.z);
    e.home = den.id;
    a.sire = null;
    // Il censimento conta le uova una volta al secondo: si riparte da quando le ha viste.
    for (let i = 0; i < 15; i++) w.step();
    Object.assign(a, { x: den.x + manca, y: den.y, z: 13, energy: energia, thirst: 0, state: 'torna al nido', mira: 'cova', compiuto: false, miraDa: w.time });
    return { w, a, arriva: () => {
      for (let i = 0; i < 40 / DT; i++) {
        w.step();
        if (a.state === 'cova') return true;
        if (a.state !== 'torna al nido') return false;
      }
      return false;
    } };
  };

  test('la cicogna quasi al nido ci arriva, anche con un po’ di fame', () => {
    expect(verso(0.58).arriva()).toBe(true);
    expect(verso(0.25, 20).arriva()).toBe(true);
  });

  test('ma se sta per morire di fame va a mangiare', () => {
    const { a, arriva } = verso(0.1);
    expect(arriva()).toBe(false);
    expect(a.mira).toBe('fame');
    expect(intento(a)).toBe('mangiare');
  });

  test('in una stagione quasi nessuno torna sui suoi passi a pochi metri da casa', () => {
    const w = new World('rientri');
    const back = /^(torna (al nido|alla tana|al covo|al suo|al cunicolo|nel folto|tra i|alla lestra)|corre al(la tana| suo))/;
    const last = new Map<number, string>();
    let trips = 0;
    const vani: string[] = [];
    for (let i = 0; i < (YEAR * 0.25) / DT; i++) {
      w.step();
      for (const a of w.animals) {
        const p = last.get(a.id);
        last.set(a.id, a.state);
        if (!p || p === a.state || !back.test(p)) continue;
        trips++;
        const den = w.fauna.den(a.home);
        const d = den ? Math.hypot(den.x - a.x, den.y - a.y) : 99;
        if (!a.dead && d > 5 && d < 25 && !hidden(a) && (a.mira === 'fame' || a.mira === 'ozio') && a.energy > 0.3) vani.push(`${a.kind}: ${a.state}`);
      }
    }
    expect(trips).toBeGreaterThan(300);
    expect(vani.length / trips, vani.slice(0, 8).join(', ')).toBeLessThan(0.02);
  });
});
