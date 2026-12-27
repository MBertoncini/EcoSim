import { describe, expect, it } from 'vitest';
import { Moto } from '../src/render/moto.ts';
import { Corpo3D, unita } from '../src/render/moto3d.ts';
import type { Animal } from '../src/sim/world.ts';

/** Fa camminare un capriolo e misura quanto gli zoccoli stanno lontani dal terreno, in metri del modello. */
function cammina(pendio: number, traverso: number): { zoccolo: number; sotto: number; inclina: number } {
  const a = { id: 4, kind: 'capriolo', dir: 0, age: 1000, female: false, state: 'esplora', meals: 0, moving: true, z: 0, fear: 0, tail: 1, ill: null, rival: 0, genes: { size: 1, speed: 1 } } as unknown as Animal;
  const m = new Moto(a);
  const c = new Corpo3D('capriolo', m);
  const suolo = (x: number, y: number): number => x * pendio + y * traverso;
  if (pendio || traverso) c.terreno = suolo;
  const u = unita('capriolo', 21);
  const voglia = { dir: 0, ritta: false, unita: u, testa: 1 };
  let [zoccolo, sotto, inclina] = [0, 9, 0];
  for (let i = 0; i < 300; i++) {
    const x = 100 + (i / 60) * 5;
    const d = m.advance(x, 0, 0, 1 / 60, 1 / 60);
    m.step('capriolo', 21, d, 1 / 60, false);
    c.avanza(x, 0, 1 / 60, voglia);
    const M = c.posa(voglia);
    if (i < 90) continue;
    // La pianta di ogni zoccolo, a riposo e poi posata: l'osso 13 è quello davanti a sinistra, poi ogni quattro.
    const alti = [0, 1, 2, 3].map((k) => {
      const [p] = c.B[13 + k * 4];
      const o = (13 + k * 4) * 12;
      const q = [0, 4, 8].map((r) => M[o + r] * p[0] + M[o + r + 1] * p[1] + M[o + r + 2] * p[2] + M[o + r + 3]);
      return q[2] - p[2] - suolo(q[0], q[1]);
    });
    // Al passo ci sono sempre almeno due zampe a terra.
    zoccolo = Math.max(zoccolo, [...alti].sort((p, q) => Math.abs(p) - Math.abs(q))[1]);
    sotto = Math.min(sotto, ...alti);
    const punto = (b: number, e: 0 | 1): number[] => [0, 4, 8].map((r) => { const p = c.B[b][e]; const o = b * 12; return M[o + r] * p[0] + M[o + r + 1] * p[1] + M[o + r + 2] * p[2] + M[o + r + 3]; });
    const [b, t] = [punto(0, 0), punto(1, 1)];
    inclina = Math.atan2(t[2] - b[2], t[0] - b[0]);
  }
  return { zoccolo, sotto, inclina };
}

describe('il capriolo sul pendio', () => {
  for (const [nome, p, t] of [['in piano', 0, 0], ['in salita a 30°', 0.577, 0], ['in discesa a 30°', -0.577, 0], ['di traverso a 25°', 0, 0.466]] as const) {
    it(`${nome}: gli zoccoli toccano terra senza affondare`, () => {
      const r = cammina(p, t);
      expect(r.zoccolo).toBeLessThan(0.03);
      expect(r.sotto).toBeGreaterThan(-0.03);
    });
  }
  it('inclina il corpo con il terreno, ma un po’ meno', () => {
    const piano = cammina(0, 0).inclina;
    const su = cammina(0.577, 0).inclina - piano;
    expect(su).toBeGreaterThan(0.3);
    expect(su).toBeLessThan(0.53);
    expect(cammina(-0.577, 0).inclina - piano).toBeLessThan(-0.3);
  });
});
