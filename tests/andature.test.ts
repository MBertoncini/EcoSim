import { describe, expect, it } from 'vitest';
import { Moto } from '../src/render/moto.ts';
import { Corpo3D, unita } from '../src/render/moto3d.ts';
import { SIZE, VERT, type Beast } from '../src/sim/species.ts';
import type { Animal } from '../src/sim/world.ts';

const LATO: Partial<Record<Beast, number>> = Object.fromEntries((['topo', 'lepre', 'riccio', 'volpe', 'capriolo', 'lupo', 'orso', 'camoscio', 'marmotta', 'scoiattolo', 'cinghiale'] as const).map((k) => [k, SIZE[k]]));
const SALTA = new Set<Beast>(['topo', 'lepre', 'scoiattolo', 'marmotta']);

/** Fa correre un animale in piano e guarda le zampe di dietro: quanto sale il garretto rispetto all'anca, e quanto scatta da un fotogramma all'altro. */
function corri(kind: Beast, v: number): { alto: number; scatto: number } {
  const a = { id: 4, kind, dir: 0, age: 1000, female: false, state: 'esplora', meals: 0, moving: true, z: 0, fear: 0, tail: 1, ill: null, rival: 0, genes: { size: 1, speed: 1 } } as unknown as Animal;
  const m = new Moto(a);
  const c = new Corpo3D(kind, m);
  const lato = LATO[kind]!;
  const voglia = { dir: 0, ritta: false, unita: unita(kind, lato), testa: 1 };
  let [alto, scatto] = [-9, 0];
  const prima: number[][] = [];
  for (let i = 0; i < 360; i++) {
    const x = 100 + (i / 60) * v;
    m.step(kind, lato, m.advance(x, 0, 0, 1 / 60, 1 / 60), 1 / 60, SALTA.has(kind) && v > VERT[kind].walk);
    c.avanza(x, 0, 1 / 60, voglia);
    const M = c.posa(voglia);
    for (const j of [18, 22]) {
      const punto = (b: number, e: 0 | 1): number[] => [0, 4, 8].map((r) => { const p = c.B[b][e]; const o = b * 12; return M[o + r] * p[0] + M[o + r + 1] * p[1] + M[o + r + 2] * p[2] + M[o + r + 3]; });
      const [anca, garretto] = [punto(j, 0), punto(j + 1, 1)];
      const q = garretto.map((g, k) => (g - anca[k]) / c.H);
      if (i > 120) {
        alto = Math.max(alto, q[2]);
        scatto = Math.max(scatto, Math.hypot(q[0] - prima[j][0], q[2] - prima[j][2]));
      }
      prima[j] = q;
    }
  }
  return { alto, scatto };
}

describe('le andature', () => {
  for (const kind of Object.keys(LATO) as Beast[]) for (const come of ['walk', 'run'] as const) {
    it(`${kind}, ${come === 'walk' ? 'al passo' : 'di corsa'}: il garretto resta sotto l’anca e non scatta`, () => {
      const r = corri(kind, VERT[kind][come]);
      expect(r.alto).toBeLessThan(0);
      expect(r.scatto).toBeLessThan(kind === 'topo' ? 0.42 : kind === 'marmotta' || kind === 'scoiattolo' || kind === 'lepre' ? 0.32 : 0.2);
    });
  }
});
