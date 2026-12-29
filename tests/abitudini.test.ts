import { expect, test } from 'vitest';
import { actOf } from '../src/render/moto.ts';
import { Zolle } from '../src/render/zolle.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { DT, World } from '../src/sim/world.ts';

/** Ciò che si fa quando non c'è niente da fare, e la posa che ne viene. */
const POSE: Record<string, string> = {
  'si gratta dietro l’orecchio': 'orecchio',
  'si stira e sbadiglia': 'stira',
  'si lecca il pelo': 'pulisce',
  'si lecca il fianco': 'pulisce',
  'si lava il muso': 'lava',
  'si rotola nel fango': 'rotola',
  'si rotola sull’erba': 'rotola',
  'si alza in piedi ad annusare': 'ritto',
  'si liscia le penne': 'liscia',
};

test('ogni abitudine ha la sua posa, senza rubarla a chi si cura o si gratta contro un tronco', () => {
  for (const [stato, posa] of Object.entries(POSE)) expect(actOf(stato), stato).toBe(posa);
  expect(actOf('si lecca le ferite')).toBe('cura');
  expect(actOf('si lecca il muso accanto alla preda')).toBe('lecca');
  expect(actOf('si gratta contro un tronco')).toBe('gratta');
});

test('chi è tranquillo si prende cura di sé, da fermo, e chi ha paura no', () => {
  const w = new World('abitudini', 1);
  const viste = new Set<string>();
  for (let i = 0; i < 90 / DT; i++) {
    w.step();
    if (i % 5) continue;
    for (const a of w.animals) {
      if (!(a.kind in VERT) || !(a.state in POSE)) continue;
      viste.add(a.state);
      expect(a.fear, `${a.kind as Beast} ${a.state}`).toBeLessThan(0.5);
      expect(a.moving, `${a.kind as Beast} ${a.state}`).toBe(false);
    }
  }
  expect(viste.size).toBeGreaterThan(2);
});

test('le zolle ricadono, si fermano a terra e spariscono', () => {
  const z = new Zolle();
  z.alza('terra', 5000, 0, 0, 1, 2, 0, 8);
  const viste: number[] = [];
  const conta = (): number => {
    let n = 0;
    z.disegna((_x, _y, q, _w, _h, _r, _c, al) => {
      n++;
      viste.push(q);
      expect(al).toBeGreaterThan(0);
    });
    return n;
  };
  const prima = conta();
  expect(prima).toBeGreaterThan(50);
  expect(prima).toBeLessThan(400);
  for (let i = 0; i < 90; i++) {
    z.avanza(0.03);
    conta();
  }
  expect(Math.min(...viste)).toBeGreaterThan(0);
  expect(conta()).toBe(0);
});
