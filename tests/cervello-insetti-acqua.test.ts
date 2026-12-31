import { expect, test } from 'vitest';
import { cervello } from '../src/sim/cervello.ts';
import { gerride, incontro, libellula, ninfa, PENSA_ACQUA } from '../src/sim/cervelli/insetti-acqua.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import type { Kind } from '../src/sim/species.ts';
import { accese, stimoli } from '../src/sim/stimoli.ts';
import { DT, World, dist, type Animal } from '../src/sim/world.ts';

/**
 * Nessuno dice a questi insetti cosa fare. Si mette ognuno davanti a una situazione e si guarda cosa sceglie più spesso:
 * deve cambiare quando cambiano la fame, le onde, il freddo o chi ha intorno.
 */
const w = new World('lenza', 1);
/** Acqua aperta: un punto con acqua ferma tutto intorno. */
const [X, Y] = ((): [number, number] => {
  let meglio: [number, number, number] = [0, 0, 0];
  for (const a of w.animals.filter((o) => ['gerride', 'ninfa', 'scardola', 'luccio'].includes(o.kind))) {
    if (w.inStream(a.x, a.y)) continue;
    let r = 0;
    while (r < 12 && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => w.isWater(a.x + Math.cos((i * Math.PI) / 4) * (r + 1), a.y + Math.sin((i * Math.PI) / 4) * (r + 1)))) r++;
    if (r > meglio[2]) meglio = [a.x, a.y, r];
  }
  return [meglio[0], meglio[1]];
})();
/** Intorno a chi si prova c'è solo chi decide la prova. */
let intorno: Animal[] = [];
w.around = (x, y, r, fn) => {
  for (const b of intorno) if (dist(b.x - x, b.y - y) < r) fn(b, dist(b.x - x, b.y - y));
};
const nuovo = (kind: Kind, dx = 0, dy = 0, su: Partial<Animal> = {}): Animal => {
  const a = w.addAnimal(kind, X + dx, Y + dy, { ...w.freshGenes(), size: 1, speed: 1, sense: 1, cold: 1, bold: 1, firm: 1 });
  // `px` è dov'era un passo fa: da lì gli altri capiscono quanto corre e verso dove.
  return Object.assign(a, { x: X + dx, y: Y + dy, px: X + dx, py: Y + dy, z: 0, age: 200, energy: 0.6, dir: 0, vel: 0, moving: false, cooldown: 0, female: true, cervello: null }, su);
};
const corre = (a: Animal, vx: number, vy: number): Animal => Object.assign(a, { moving: true, px: a.x - vx * DT, py: a.y - vy * DT });
const AGISCE = { gerride, libellula, ninfa } as Record<string, (w: World, a: Animal) => void>;
interface Quadro { attorno?: Animal[]; pioggia?: number; luce?: number; resa?: number; caldo?: number }
/** Lo rimette quaranta volte nella stessa situazione e conta cosa sceglie. */
function sceglie(a: Animal, { attorno = [], pioggia = 0, luce = 1, resa = 0.5, caldo = 1 }: Quadro = {}): { spesso: string; quota: (nome: string) => number } {
  Object.assign(w, { rain: pioggia, light: luce, here: 1, nebbia: 0 });
  intorno = [a, ...attorno];
  const fermo = { ...a };
  const conta = new Map<string, number>();
  for (let i = 0; i < 40; i++) {
    Object.assign(a, fermo, { cervello: null });
    Object.assign(cervello(a), { casaX: a.x, casaY: a.y, resa, caldo });
    // Il gesto può già concludersi in questo passo: conta l'idea che ha pesato, non ciò che resta dopo.
    AGISCE[a.kind](w, a);
    const n = cervello(a).idee[0].nome;
    conta.set(n, (conta.get(n) ?? 0) + 1);
  }
  Object.assign(a, fermo);
  return { spesso: [...conta].sort((p, q) => q[1] - p[1])[0][0], quota: (n) => (conta.get(n) ?? 0) / 40 };
}

test('il gerride aspetta fermo dove il posto rende, e corre quando qualcosa si dibatte', () => {
  const a = nuovo('gerride');
  expect(sceglie(a, { resa: 0.9 }).spesso).toBe('ascoltare fermo');
  expect(sceglie(a, { attorno: [nuovo('effimera', 2.5)] }).spesso).toBe('correre dove si dibatte');
});

test('con la pioggia il gerride sente meno: la stessa effimera, più lontana, gli sfugge', () => {
  const preda = nuovo('effimera', 5);
  const a = nuovo('gerride', 0, 0, { energy: 0.3 });
  const asciutto = sceglie(a, { attorno: [preda] }).quota('correre dove si dibatte');
  const bagnato = sceglie(a, { attorno: [preda], pioggia: 4 }).quota('correre dove si dibatte');
  expect(asciutto).toBeGreaterThan(0.9);
  expect(bagnato).toBeLessThan(asciutto - 0.3);
});

test('un’onda lunga da sotto vale più di un pasto, se il gerride non è affamato', () => {
  const trota = corre(nuovo('trota', 1.2, 0, { age: 400, load: 1 }), -4, 0);
  const a = nuovo('gerride', 0, 0, { energy: 0.8 });
  expect(sceglie(a, { attorno: [trota], resa: 0.9 }).spesso).toBe('schizzare via');
});

test('il gerride difende l’acqua che rende, e se è debole cede il posto', () => {
  const rivale = (energy: number): Animal => corre(nuovo('gerride', 1.4, 0, { energy }), -2, 0);
  const forte = nuovo('gerride', 0, 0, { energy: 0.95 });
  expect(sceglie(forte, { attorno: [rivale(0.3)], resa: 1 }).spesso).toBe('scacciare il rivale');
  const debole = nuovo('gerride', 0, 0, { energy: 0.1 });
  const lui = rivale(1);
  lui.target = debole.id;
  lui.genes.size = 1.25;
  expect(sceglie(debole, { attorno: [lui], resa: 0.1 }).quota('scacciare il rivale')).toBeLessThan(0.2);
});

test('la libellula punta dove la preda sarà, non dov’è', () => {
  const t = incontro(6, 0, 0, 3, 5);
  expect(t).toBeCloseTo(1.5, 5);
  expect(dist(6, 3 * t)).toBeCloseTo(5 * t, 5);
  expect(incontro(6, 0, 9, 0, 5)).toBe(Infinity);
  const preda = corre(nuovo('effimera', 5, 0, { z: 2 }), 0, 2);
  const a = nuovo('libellula', 0, 0, { energy: 0.3, z: 2 });
  expect(sceglie(a, { attorno: [preda] }).spesso).toBe('tagliarle la strada');
  AGISCE.libellula(w, Object.assign(a, { cervello: null }));
  expect(cervello(a).scelta!.y).toBeGreaterThan(preda.y + 0.5);
});

test('la libellula fredda si scalda, sazia non rincorre, e davanti a un gruccione scarta', () => {
  const a = nuovo('libellula', 0, 0, { z: 2 });
  expect(sceglie(a, { caldo: 0.1 }).spesso).toBe('scaldarsi al sole');
  expect(sceglie(a, { caldo: 1 }).spesso).not.toBe('scaldarsi al sole');
  const preda = corre(nuovo('effimera', 4, 0, { z: 2 }), 0, 1);
  const affamata = sceglie(Object.assign(a, { energy: 0.2 }), { attorno: [preda] }).quota('tagliarle la strada');
  const sazia = sceglie(Object.assign(a, { energy: 1 }), { attorno: [preda] }).quota('tagliarle la strada');
  expect(affamata).toBeGreaterThan(0.9);
  expect(sazia).toBeLessThan(0.1);
  const gruccione = corre(nuovo('gruccione', 3, 0, { z: 2 }), -8, 0);
  expect(sceglie(Object.assign(a, { energy: 0.4 }), { attorno: [preda, gruccione] }).spesso).toBe('scartare di lato');
});

test('la ninfa scatta solo se la maschera ci arriva; se no si avvicina o aspetta', () => {
  const a = nuovo('ninfa', 0, 0, { energy: 0.3, load: 0.9 });
  expect(sceglie(a).spesso).not.toBe('scattare con la maschera');
  expect(sceglie(a, { attorno: [nuovo('girino', 0.8)] }).spesso).toBe('scattare con la maschera');
  expect(sceglie(a, { attorno: [nuovo('girino', 1.9)], resa: 0.15 }).spesso).toBe('avvicinarsi di un passo');
  // Dove passa sempre qualcuno conviene lasciarlo venire.
  expect(sceglie(Object.assign(a, { energy: 0.8 }), { attorno: [nuovo('girino', 1.9)], resa: 1 }).spesso).toBe('restare immobile');
  Object.assign(a, { energy: 0.3 });
  // Con la maschera da ricaricare lo stesso girino a tiro resta dov'è.
  expect(sceglie(Object.assign(a, { cooldown: 8 }), { attorno: [nuovo('girino', 0.8)] }).quota('scattare con la maschera')).toBe(0);
  // Un luccio lontano non deve notarla; uno addosso l'ha già fatto.
  const luccio = (d: number): Animal => corre(nuovo('luccio', d, 0, { age: 400, load: 1 }), -3, 0);
  Object.assign(a, { cooldown: 0, energy: 0.9 });
  expect(sceglie(a, { attorno: [luccio(1.9)] }).spesso).toBe('restare immobile');
  expect(sceglie(a, { attorno: [luccio(0.5)] }).spesso).toBe('schizzare via');
});

test('ognuno pesa più di una possibilità, e la scelta è la migliore', () => {
  const m = new World('lenza', 1);
  for (let i = 0; i < 300; i++) m.step();
  const nomi = new Set<string>();
  let svegli = 0;
  for (const a of m.animals) {
    const c = a.cervello;
    if (!PENSA_ACQUA.has(a.kind) || !c?.scelta) continue;
    svegli++;
    expect(c.idee.length).toBeGreaterThan(1);
    expect(c.idee.length).toBeLessThanOrEqual(5);
    // La libellula ritocca la mira della sua scelta, non il peso: l'ordine resta.
    for (let i = 1; i < c.idee.length; i++) expect(c.idee[i].vale).toBeLessThanOrEqual(c.idee[i - 1].vale);
    nomi.add(`${a.kind}: ${c.scelta.nome}`);
  }
  expect(svegli).toBeGreaterThan(20);
  expect(nomi.size).toBeGreaterThanOrEqual(4);
});

const insieme = (o: World): string => o.animals.filter((a) => PENSA_ACQUA.has(a.kind)).map((a) => `${a.id} ${a.x} ${a.y} ${a.energy} ${a.state} ${a.cervello?.scelta?.nome} ${a.cervello?.resa} ${a.cervello?.caldo}`).join('\n');

test('un salvataggio riaperto continua identico, e ciò che hanno in mente resta', () => {
  const m = new World('lenza', 1);
  for (let i = 0; i < 400; i++) m.step();
  const n = restore(structuredClone(snapshot(m)));
  expect(insieme(n)).toBe(insieme(m));
  for (let i = 0; i < 300; i++) {
    m.step();
    n.step();
  }
  expect(insieme(n)).toBe(insieme(m));
});

test('un salvataggio di prima si apre: senza cervello, o col cervello che non conosceva questi ricordi', () => {
  const m = new World('lenza', 1);
  for (let i = 0; i < 100; i++) m.step();
  const vecchio = structuredClone(snapshot(m)) as unknown as { world: { animals: Record<string, unknown>[] } };
  expect(vecchio.world.animals.some((a) => a.cervello)).toBe(true);
  vecchio.world.animals.forEach((a, i) => {
    if (i % 2) delete a.cervello;
    else if (a.cervello) for (const k of ['casaX', 'casaY', 'resa', 'giroX', 'giroY', 'caldo', 'nonAma']) delete (a.cervello as Record<string, unknown>)[k];
  });
  const n = restore(vecchio as never);
  for (let i = 0; i < 200; i++) n.step();
  for (const a of n.animals) if (PENSA_ACQUA.has(a.kind)) expect(Number.isFinite(a.x + a.y + a.z + a.energy + (a.cervello?.resa ?? 0) + (a.cervello?.caldo ?? 0))).toBe(true);
});

test('guardare gli stimoli non cambia niente, e ogni insetto ne ha di suoi', () => {
  const m = new World('lenza', 1);
  for (let i = 0; i < 200; i++) m.step();
  const prima = JSON.stringify(snapshot(m));
  const visti = new Map<Kind, Set<string>>();
  for (const a of m.animals) {
    if (!PENSA_ACQUA.has(a.kind)) continue;
    const s = stimoli(m, a);
    for (const x of s) {
      expect(x.forza).toBeGreaterThan(0);
      expect(x.forza).toBeLessThanOrEqual(1);
      (visti.get(a.kind) ?? visti.set(a.kind, new Set()).get(a.kind)!).add(x.nome);
    }
    for (const v of Object.values(accese(a, s))) expect(v >= 0 && v <= 1).toBe(true);
  }
  expect(JSON.stringify(snapshot(m))).toBe(prima);
  for (const k of PENSA_ACQUA) expect(visti.get(k)?.size ?? 0).toBeGreaterThan(1);
});
