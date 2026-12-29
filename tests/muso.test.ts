import { describe, expect, it } from 'vitest';
import { C, Moto, posture } from '../src/render/moto.ts';
import { Corpo3D, unita } from '../src/render/moto3d.ts';
import { LABBRO, MANDIBOLA, PUNTA, dentro } from '../src/render/muso.ts';
import { PASSO_V, modella } from '../src/render/pelle3d.ts';
import { smorfia } from '../src/render/smorfie.ts';
import { SPECIE, type V3 } from '../src/render/specie3d.ts';
import type { Animal } from '../src/sim/world.ts';

const MUSO = SPECIE.lupo!.muso!;
const lupo = (state: string, altro: Partial<Animal> = {}): { m: Moto; c: Corpo3D; vai: (s: number, ogni?: () => void) => void; punto: (b: number, e: 0 | 1) => V3 } => {
  const a = { id: 4, kind: 'lupo', x: 0, y: 0, dir: 0, age: 1e4, female: false, state, meals: 0, moving: false, z: 0, fear: 0, breath: 1, ferite: 0, ill: null, rival: 0, genes: { size: 1, speed: 1 }, ...altro } as unknown as Animal;
  const m = new Moto(a);
  const c = new Corpo3D('lupo', m);
  const w = { dir: 0, ritta: false, unita: unita('lupo', 20), testa: 1 };
  const vai = (s: number, ogni?: () => void): void => {
    for (let i = 0; i < s * 60; i++) {
      m.step('lupo', 20, m.advance(0, 0, 0, 1 / 60, 1 / 60), 1 / 60, false);
      posture(m, { graze: [-1.05, 0.25, 0.85, 0.2], proud: 0.26, tail: 0.5, sits: 0 }, 'lupo');
      c.avanza(0, 0, 1 / 60, w);
      expect(c.posa(w).every(Number.isFinite)).toBe(true);
      ogni?.();
    }
  };
  const punto = (b: number, e: 0 | 1): V3 => {
    const p = c.B[b][e];
    return [0, 4, 8].map((r) => { const o = b * 12 + r; return c.M[o] * p[0] + c.M[o + 1] * p[1] + c.M[o + 2] * p[2] + c.M[o + 3]; }) as V3;
  };
  return { m, c, vai, punto };
};
/** Quanto è larga la bocca: dalla punta del labbro a quella della mandibola. */
const bocca = (l: ReturnType<typeof lupo>): number => Math.hypot(...l.punto(MANDIBOLA, 1).map((v, i) => v - l.punto(LABBRO, 1)[i]));

describe('la testa del lupo', () => {
  it('ha pesi che sommano a uno, e denti nascosti a bocca chiusa', () => {
    const { vertici: v, indici } = modella('lupo', true).pelle;
    expect(v.every(Number.isFinite)).toBe(true);
    expect(v.length / PASSO_V).toBeLessThan(40000);
    expect(indici.every((i) => i < v.length / PASSO_V)).toBe(true);
    const ossa = new Set<number>();
    for (let o = 0; o < v.length; o += PASSO_V) {
      expect(Math.abs(v[o + 18] + v[o + 19] + v[o + 20] + v[o + 21] - 1)).toBeLessThan(1e-4);
      for (let k = 0; k < 4; k++) if (v[o + 18 + k] > 0.01) ossa.add(v[o + 14 + k]);
      // A bocca chiusa i denti di sopra non bucano il mento.
      if (v[o + 6] > 0.9 && v[o + 10] === 2 && v[o + 14] === 5) expect(dentro(MUSO, [v[o], v[o + 1], v[o + 2]])[2]).toBeGreaterThan(-0.048);
    }
    for (const b of [MANDIBOLA, PUNTA, LABBRO, 26, 27]) expect(ossa.has(b)).toBe(true);
  });
  it('apre la bocca per sbadigliare, la richiude, e da lontano non ne ha bisogno', () => {
    const l = lupo('esplora');
    l.vai(1);
    const chiusa = bocca(l);
    l.m.a.state = 'si stira e sbadiglia';
    let larga = 0;
    l.vai(4.8, () => (larga = Math.max(larga, bocca(l))));
    expect(larga).toBeGreaterThan(chiusa + 0.09);
    l.m.a.state = 'dorme';
    l.vai(2);
    expect(bocca(l)).toBeLessThan(chiusa + 0.01);
    const lontano = modella('lupo', false).pelle.vertici;
    for (let o = 0; o < lontano.length; o += PASSO_V) for (let k = 0; k < 4; k++) if (lontano[o + 18 + k] > 0) expect(lontano[o + 14 + k]).toBeLessThan(MANDIBOLA);
  });
  it('ringhia a orecchie dritte, le schiaccia se ha paura, ansima se è sfinito', () => {
    const faccia = (state: string, altro?: Partial<Animal>): ReturnType<typeof smorfia> => {
      const l = lupo(state, altro);
      l.vai(0.5);
      return smorfia(l.m);
    };
    const ringhia = faccia('ringhia a chi si avvicina');
    expect(ringhia.ringhio).toBeGreaterThan(0.8);
    expect(ringhia.orecchie[0].dietro).toBeLessThan(0);
    expect(faccia('fugge').orecchie[0].dietro).toBeGreaterThan(0.9);
    expect(faccia('riprende fiato', { breath: 0.1 }).lingua).toBeGreaterThan(0.5);
    expect(faccia('esplora', { breath: 0.2 }).lingua).toBeGreaterThan(0.5);
    expect(faccia('esplora').ringhio).toBe(0);
  });
  it('muove le orecchie una per volta', () => {
    const l = lupo('drizza le orecchie');
    let diverse = 0;
    l.vai(12, () => {
      const [a, b] = smorfia(l.m).orecchie;
      if (Math.abs(a.gira - b.gira) > 0.3) diverse++;
    });
    expect(diverse).toBeGreaterThan(60);
    expect(l.m.pose[C.dead]).toBe(0);
  });
});
