import { beforeAll, describe, expect, test } from 'vitest';
import { PERDUTO, posti, racconta, vivo } from '../src/sim/mente.ts';
import { pack, restore, snapshot, unpack } from '../src/sim/memoria.ts';
import { DT, World, YEAR, hidden, type Animal } from '../src/sim/world.ts';

describe('memoria individuale', () => {
  const w = new World('mente');
  const { mente } = w;
  const grown = (kind: string): Animal[] => w.animals.filter((a) => a.kind === kind && !a.dead && !hidden(a));
  const blank = (a: Animal, mind = 1): Animal => {
    a.genes = { ...a.genes, mind };
    a.memory = [];
    a.recall = null;
    a.errand = null;
    return a;
  };

  test('quanti ricordi si tengono dipende dalla specie e dal gene', () => {
    const [snake, crow] = [blank(grown('biscia')[0]), blank(grown('corvo')[0])];
    expect(posti(crow)).toBeGreaterThan(posti(snake) * 4);
    const plain = posti(crow);
    crow.genes.mind = 1.3;
    expect(posti(crow)).toBeGreaterThan(plain);
    for (let i = 0; i < 60; i++) mente.remember(w, crow, { of: i % 2 ? 'cibo' : 'pericolo', what: i % 2 ? 'bacche' : 'inseguito', x: 40 * i, y: 100, force: 0.8 });
    expect(crow.memory.length).toBeLessThanOrEqual(posti(crow));
  });

  test('un ricordo sbiadisce, prima in chi ha meno memoria, e una conferma lo rinforza', () => {
    const [a, b] = grown('lepre');
    const make = (h: Animal, mind: number) => mente.remember(w, blank(h, mind), { of: 'pericolo', what: 'inseguito', x: h.x, y: h.y, force: 0.9 })!;
    const [short, long] = [make(a, 0.8), make(b, 1.3)];
    const later = w.time + YEAR / 2;
    expect(vivo(a, short, later)).toBeLessThan(vivo(b, long, later));
    const before = vivo(a, short, later);
    w.time += 30;
    expect(mente.remember(w, a, { of: 'pericolo', what: 'inseguito', x: a.x + 5, y: a.y, force: 0.9 })).toBe(short);
    expect(a.memory.length).toBe(1);
    expect(vivo(a, short, later)).toBeGreaterThan(before);
  });

  test('ognuno ha paura dei posti che ricorda lui, e riconosce prima chi l’ha già inseguito', () => {
    const [a, b] = grown('lepre').map((h) => blank(h));
    const fox = grown('volpe')[0];
    mente.remember(w, a, { of: 'pericolo', what: 'inseguito', x: 700, y: 500, who: fox.id, name: fox.name, kind: 'volpe', force: 0.9 });
    expect(mente.fear(w, a, 700, 500)).toBeGreaterThan(mente.fear(w, b, 700, 500) + 0.5);
    expect(mente.knows(w, a, fox)).toBeGreaterThan(mente.knows(w, b, fox));
  });

  test('il ricordo riaffiora solo quando si torna sul posto', () => {
    const a = blank(grown('capriolo')[0]);
    mente.remember(w, a, { of: 'cibo', what: 'erba', x: a.x + 60, y: a.y, force: 0.9 });
    w.time += 100;
    expect(mente.surface(w, a)).toBeNull();
    a.memory[0].x = a.x;
    expect(mente.surface(w, a)).toBe(a.memory[0]);
    expect(a.recall?.m).toBe(a.memory[0]);
    expect(racconta(a, a.memory[0])).toContain('erba');
  });

  test('si impara dalla madre, e il ricordo dice da chi viene', () => {
    const [mum, cub] = grown('lupo').map((h) => blank(h));
    mente.remember(w, mum, { of: 'pericolo', what: 'confine', x: 900, y: 400, name: 'Altro', kind: 'lupo', force: 0.9 });
    const got = mente.teach(w, mum, cub)!;
    expect(got.from).toBe(mum.name);
    expect(got.force).toBeLessThan(vivo(mum, mum.memory[0], w.time));
    expect(mente.teach(w, mum, cub)).toBeNull();
  });

  test('chi ha perso contro un altro non lo sfida di nuovo', () => {
    const [a, b] = grown('cinghiale').map((h) => blank(h));
    expect(mente.yields(w, a, b)).toBe(false);
    mente.remember(w, a, { of: 'rivale', what: 'sconfitta', x: a.x, y: a.y, who: b.id, name: b.name, kind: b.kind, force: 0.95 });
    expect(mente.yields(w, a, b)).toBe(true);
    expect(mente.yields(w, b, a)).toBe(false);
  });

  test('chi perde un compagno lo veglia e ricorda il posto', () => {
    const [a, b] = grown('lupo').map((h) => blank(h));
    [b.x, b.y] = [a.x + 4, a.y];
    b.genes.mind = 1.2;
    mente.remember(w, b, { of: 'compagno', what: 'fratello', x: a.x, y: a.y, who: a.id, name: a.name, kind: 'lupo', force: 0.9 });
    w.kill(a, 'vecchiaia');
    expect(b.memory.map((m) => m.of)).toEqual(['lutto']);
    expect(b.errand?.why).toBe('veglia');
  });

  test('uno scoiattolo affamato d’inverno torna alla scorta che ricorda, e mangia', () => {
    const v = new World('scorta');
    v.time = YEAR * 0.8;
    const a = v.animals.find((o) => o.kind === 'scoiattolo' && !hidden(o))!;
    a.memory = [];
    v.mente.bury(v, a, 0, a.x + 6, a.y);
    const id = a.memory[0].who;
    a.errand = { why: 'scorta', x: a.x + 6, y: a.y, who: id, name: '', until: v.time + 40, hold: 3, label: '' };
    a.energy = 0.4;
    a.z = 0;
    let top = 0;
    for (let i = 0; i < 300 && a.errand; i++) {
      a.fear = 0;
      (v.fauna as unknown as { errand(o: Animal): boolean }).errand(a);
      top = Math.max(top, a.energy);
    }
    expect(v.mente.found).toBe(1);
    expect(v.mente.larder.has(a.id)).toBe(false);
    expect(top).toBeGreaterThan(0.6);
  });
});

/** Le stesse cose viste da fuori: un mondo lasciato vivere fino all'autunno. */
describe('memoria in un mondo che vive', () => {
  const w = new World('ricordi');
  beforeAll(() => {
    for (let i = 0; i < (YEAR * 0.66) / DT; i++) w.step();
  });

  test('i ricordi nascono da soli, e nessuno ne tiene più di quanti può', () => {
    const all = w.animals.flatMap((a) => a.memory);
    for (const of of ['pericolo', 'cibo', 'scorta', 'compagno']) expect(all.some((m) => m.of === of), of).toBe(true);
    for (const a of w.animals) expect(a.memory.filter((m) => vivo(a, m, w.time) >= PERDUTO).length).toBeLessThanOrEqual(posti(a));
    expect(all.every((m) => Number.isFinite(m.x + m.y + m.force + m.t))).toBe(true);
    expect(w.mente.taught).toBeGreaterThan(0);
    expect(w.fauna.greetings).toBeGreaterThan(0);
  });

  test('un figlio che segue la madre non continua a cambiare tana', () => {
    const dens = new Set<number>();
    const kids = w.animals.filter((a) => ['riccio', 'volpe', 'orso', 'capriolo'].includes(a.kind) && a.age < 60);
    const change = new Map<number, number>();
    const home = new Map(kids.map((a) => [a.id, a.home]));
    for (let i = 0; i < 300; i++) {
      w.step();
      for (const a of kids) if (a.home !== home.get(a.id)) home.set(a.id, a.home), change.set(a.id, (change.get(a.id) ?? 0) + 1), dens.add(a.home);
    }
    for (const n of change.values()) expect(n).toBeLessThan(5);
  });

  test('un prato salvato conserva i ricordi e riprende identico', () => {
    const back = restore(unpack(pack(snapshot(w))));
    expect(back.mente.larder.size).toBe(w.mente.larder.size);
    for (let i = 0; i < 100; i++) w.step(), back.step();
    const sum = (o: World): number => o.animals.reduce((s, a) => s + a.x + a.memory.length, 0);
    expect(sum(back)).toBe(sum(w));
  });

  test('un prato salvato prima della memoria si apre, e gli animali cominciano a ricordare', () => {
    const old = unpack(pack(snapshot(w)));
    delete old.mente;
    for (const a of old.world.animals as { genes: Record<string, number>; memory?: unknown; recall?: unknown; errand?: unknown }[]) {
      delete a.genes.mind;
      delete a.genes.idle;
      delete a.memory;
      delete a.recall;
      delete a.errand;
    }
    const again = restore(old);
    expect(again.animals.every((a) => Number.isFinite(a.genes.mind) && Array.isArray(a.memory))).toBe(true);
    for (let i = 0; i < 300; i++) again.step();
    expect(again.animals.some((a) => a.memory.length > 0)).toBe(true);
  });
});
