import { describe, expect, it } from 'vitest';
import { Corpo3D, unita } from '../src/render/moto3d.ts';
import { C, Moto, posture } from '../src/render/moto.ts';
import { PASSO_V, modella } from '../src/render/pelle3d.ts';
import { SPECIE } from '../src/render/specie3d.ts';
import { around, girth, outline, settle, trunk, unclip } from '../src/sim/ostacoli.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { World, hidden, type Animal, type Tree } from '../src/sim/world.ts';

const KINDS = Object.keys(SPECIE) as Beast[];
const beast = (kind: Beast, x: number, y: number, id = 1): Animal =>
  ({ id, kind, x, y, z: 0, px: x, py: y, pz: 0, dir: 0, age: 1e3, state: 'gironzola', moving: true, target: 0, partner: 0, rival: 0, meals: 0, fear: 0, breath: 1, ferite: 0, energy: 0.6, female: id % 2 === 0, ill: null, genes: { size: 1, speed: 1, sense: 1, cold: 1, dry: 1, hue: 0 } }) as unknown as Animal;
/** Un prato vuoto con gli alberi e gli animali che si vogliono. */
const field = (trees: Tree[], animals: Animal[] = []): World =>
  ({ trees, animals, inside: () => true, isWater: () => false, treesNear: (x: number, y: number, r: number, fn: (t: Tree, d: number) => void) => trees.forEach((t) => Math.hypot(t.x - x, t.y - y) < r && fn(t, Math.hypot(t.x - x, t.y - y))) }) as unknown as World;
const oak = (x: number, y: number): Tree => ({ id: 1, sp: 0, x, y, s: 1, state: 'vivo' }) as Tree;

describe('ostacoli', () => {
  it('chi cammina gira attorno ai tronchi e arriva lo stesso', () => {
    for (const kind of KINDS) for (const off of [0, 0.4, -1.5]) {
      const trees = [oak(130, 100 + off), oak(150, 104), oak(150, 94)];
      const w = field(trees);
      const a = beast(kind, 100, 100);
      let n = 0;
      while (Math.hypot(180 - a.x, 100 - a.y) > 1 && n++ < 800) {
        const [x, y] = around(w, a, Math.atan2(100 - a.y, 180 - a.x), 0.4, 180, 100);
        a.x = x;
        a.y = y;
        for (const t of trees) expect(Math.hypot(a.x - t.x, a.y - t.y), `${kind} nel tronco`).toBeGreaterThan(trunk(t) + girth(a) - 0.45);
      }
      expect(n, `${kind} bloccato`).toBeLessThan(400);
    }
  });
  it('due corpi sovrapposti si separano, il più leggero di più', () => {
    const bear = beast('orso', 100, 100, 1);
    const fox = beast('volpe', 101, 101, 2);
    const w = field([], [bear, fox]);
    for (let i = 0; i < 120; i++) settle(w, hidden);
    expect(Math.hypot(bear.x - fox.x, bear.y - fox.y)).toBeGreaterThan(girth(bear) + girth(fox) - 0.1);
    expect(Math.hypot(fox.x - 101, fox.y - 101)).toBeGreaterThan(Math.hypot(bear.x - 100, bear.y - 100) * 2);
  });
  it('predatore e preda possono toccarsi', () => {
    const fox = beast('volpe', 100, 100, 1);
    const hare = beast('lepre', 100.5, 100, 2);
    fox.target = hare.id;
    settle(field([], [fox, hare]), hidden);
    expect([fox.x, hare.x]).toEqual([100, 100.5]);
  });
  it('nel disegno nessuno resta dentro un tronco', () => {
    const t = oak(100, 100);
    const s = outline(beast('capriolo', 101, 100.5), 101, 100.5, 0.4);
    unclip(field([t]), [s]);
    expect(Math.hypot(s.ox, s.oy)).toBeGreaterThan(1);
  });
});

/** Come `think` nel gioco, senza passare dai disegni, che vogliono un browser. */
const think = (m: Moto, kind: Beast, size: number, moved: number, dt: number): void => {
  posture(m, { graze: [-1, 0.2, 0.6, 0.2], proud: 0.2, tail: 0.2, sits: 0 }, kind);
  m.step(kind, size, moved, dt, kind === 'lepre' || kind === 'scoiattolo');
};

describe('corpi in tre dimensioni', () => {
  it('ogni specie ha una pelle intera', () => {
    for (const kind of KINDS) {
      const { pelle } = modella(kind, false);
      expect(pelle.vertici.every(Number.isFinite), kind).toBe(true);
      expect(Math.max(...pelle.indici), kind).toBeLessThan(pelle.vertici.length / PASSO_V);
      expect(pelle.vertici.length / PASSO_V).toBeGreaterThan(600);
    }
  });
  const live = (kind: Beast, state: string, v: number, turn = 0): { m: Moto; b: Corpo3D } => {
    const a = beast(kind, 50, 50, 7);
    a.state = state;
    a.moving = v > 0;
    const m = new Moto(a);
    const b = new Corpo3D(kind, m);
    const size = 15;
    const wish = { dir: 0, ritta: false, unita: unita(kind, size), testa: 1 };
    for (let i = 0; i < 300; i++) {
      wish.dir = a.dir += turn / 60;
      a.x += (Math.cos(a.dir) * v) / 60;
      a.y += (Math.sin(a.dir) * v) / 60;
      think(m, kind, size, m.advance(a.x, a.y, 0, 1 / 60, 1 / 60), 1 / 60);
      b.avanza(a.x, a.y, 1 / 60, wish);
      expect(b.posa(wish).every(Number.isFinite), `${kind} ${state}`).toBe(true);
    }
    return { m, b };
  };
  it('ogni posa ha ossa sensate, da fermi, in corsa e in curva', () => {
    for (const kind of KINDS) {
      const s = SPECIE[kind]!;
      const long = s.naso[0] - s.corpo[0][1] + s.spina[2][1];
      for (const [state, v, turn] of [['gironzola', VERT[kind].walk, 0.5], ['fugge', VERT[kind].run, 0], ['insegue', VERT[kind].run, 2], ['dorme', 0, 0], ['ulula', 0, 0], ['si accoppia', 0, 0], ['gironzola', 0, 3]] as const) {
        const { b } = live(kind, state, v, turn);
        expect(Math.hypot(...b.muso), `${kind} ${state}`).toBeLessThan(long * 1.6);
        expect(b.muso[2], `${kind} ${state} sotto terra`).toBeGreaterThan(-0.02);
      }
    }
  });
  it('chi bruca arriva con il muso a terra', () => {
    for (const kind of ['capriolo', 'camoscio', 'volpe', 'orso', 'cinghiale'] as Beast[]) {
      const { b, m } = live(kind, 'bruca l’erba', 0);
      const low = Math.min(...Array.from({ length: 500 }, () => {
        think(m, kind, 15, m.advance(50, 50, 0, 1 / 30, 1 / 30), 1 / 30);
        const wish = { dir: 0, ritta: false, unita: unita(kind, 15), testa: 1 };
        b.avanza(50, 50, 1 / 30, wish);
        b.posa(wish);
        return b.muso[2];
      }));
      expect(low, kind).toBeLessThan(SPECIE[kind]!.spina[2][1] * 0.2);
      expect(m.pose[C.dead]).toBe(0);
    }
  });
});
