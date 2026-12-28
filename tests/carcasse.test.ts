import { describe, expect, it } from 'vitest';
import { CARCASSE, spolpa, ventre } from '../src/render/carcasse.ts';
import { C, Moto } from '../src/render/moto.ts';
import { Corpo3D, unita as unitaMammifero } from '../src/render/moto3d.ts';
import { PASSO_V, type Pelle } from '../src/render/pelle3d.ts';
import { Vivente } from '../src/render/vivi3d.ts';
import type { Beast } from '../src/sim/species.ts';
import type { Animal } from '../src/sim/world.ts';

/** L'aquila e la cicogna sono modelli lunghi uno. */
const unita = (kind: Beast, size: number): number => (kind === 'cicogna' || kind === 'aquila' ? size : unitaMammifero(kind, size));
const MAMMIFERI: Beast[] = CARCASSE.filter((k) => k !== 'cicogna' && k !== 'aquila');
/** Un corpo già a terra, su un piano con quella pendenza (verso est e verso nord). */
function morto(kind: Beast, gx = 0, gy = 0): Float32Array {
  const a = { id: 4, kind, dir: 0.6, age: 1e4, female: true, state: '', meals: 0, moving: false, z: 0, fear: 0, tail: 1, ill: null, rival: 0, genes: { size: 1, speed: 1 } } as unknown as Animal;
  const m = new Moto(a);
  m.pose[C.dead] = 1;
  const alato = !MAMMIFERI.includes(kind);
  const c = alato ? new Vivente(kind, m) : new Corpo3D(kind, m);
  if (c instanceof Vivente) c.suolo = [gx, gy];
  else c.terreno = (x, y) => x * gx + y * gy;
  const voglia = { dir: 0.6, ritta: false, unita: alato ? 12 : unita(kind, 12), testa: 1 };
  for (let i = 0; i < 60; i++) c.avanza(100, 100, 1 / 30, voglia);
  return c.posa(voglia).slice();
}
/** Quota di ogni vertice dell'osso sopra il piano del terreno. */
function quote({ vertici: v, indici, nudo }: Pelle, M: Float32Array, gx: number, gy: number): number[] {
  const g = Math.hypot(gx, gy, 1);
  return [...new Set(indici.subarray(0, nudo))].map((i) => {
    const o = i * PASSO_V;
    const p = [0, 0, 0];
    for (let k = 0; k < 4; k++) for (let r = 0; r < 3; r++) {
      const j = v[o + 14 + k] * 12 + r * 4;
      p[r] += v[o + 18 + k] * (M[j] * v[o] + M[j + 1] * v[o + 1] + M[j + 2] * v[o + 2] + M[j + 3]);
    }
    return (p[2] - p[0] * gx - p[1] * gy) / g;
  });
}

describe('carcasse', () => {
  it('ossa e carne sono intere, con pesi che sommano a uno', () => {
    for (const kind of CARCASSE) for (const fine of [false, true]) {
      const { vertici: v, indici, nudo } = spolpa(kind, fine).pelle;
      const n = v.length / PASSO_V;
      expect(v.every(Number.isFinite), kind).toBe(true);
      expect(nudo).toBeGreaterThan(500);
      expect(indici.length, `${kind} senza carne`).toBeGreaterThan(nudo + 500);
      expect(indici.every((i) => i < n), kind).toBe(true);
      expect(n, `${kind} troppo pesante`).toBeLessThan(fine ? 26000 : 7000);
      for (let o = 0; o < v.length; o += PASSO_V) expect(Math.abs(v[o + 18] + v[o + 19] + v[o + 20] + v[o + 21] - 1)).toBeLessThan(1e-4);
      expect(ventre(kind).every(Number.isFinite)).toBe(true);
    }
  });
  it('lo scheletro giace a terra, in piano e sul pendio', () => {
    for (const kind of CARCASSE) for (const [gx, gy] of [[0, 0], [0.45, 0], [-0.2, 0.4]]) {
      const q = quote(spolpa(kind, false).pelle, morto(kind, gx, gy), gx, gy).sort((a, b) => a - b);
      const lungo = MAMMIFERI.includes(kind) ? unita(kind, 1) ** -1 : 1;
      expect(q[0], `${kind} sotto terra`).toBeGreaterThan(-0.05 * lungo);
      expect(q[Math.floor(q.length * 0.02)], `${kind} a mezz'aria`).toBeLessThan(0.05 * lungo);
      expect(q[q.length - 1], `${kind} ritto`).toBeLessThan(0.36 * lungo);
    }
  });
});
