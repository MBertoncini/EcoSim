import { describe, expect, it } from 'vitest';
import { Moto, posture } from '../src/render/moto.ts';
import { Corpo3D, unita } from '../src/render/moto3d.ts';
import { SIZE, type Beast } from '../src/sim/species.ts';
import type { Animal } from '../src/sim/world.ts';

/** Fa camminare un capriolo e misura quanto gli zoccoli stanno lontani dal terreno, in metri del modello. */
function cammina(pendio: number, traverso: number): { zoccolo: number; sotto: number; inclina: number } {
  const a = { id: 4, kind: 'capriolo', dir: 0, age: 1000, female: false, state: 'esplora', meals: 0, moving: true, z: 0, fear: 0, tail: 1, ill: null, rival: 0, genes: { size: 1, speed: 1 } } as unknown as Animal;
  const m = new Moto(a);
  const c = new Corpo3D('capriolo', m);
  const suolo = (x: number, y: number): number => x * pendio + y * traverso;
  if (pendio || traverso) c.terreno = suolo;
  const u = unita('capriolo', SIZE.capriolo);
  const voglia = { dir: 0, ritta: false, unita: u, testa: 1 };
  let [zoccolo, sotto, inclina] = [0, 9, 0];
  for (let i = 0; i < 300; i++) {
    const x = 100 + (i / 60) * 5;
    const d = m.advance(x, 0, 0, 1 / 60, 1 / 60);
    m.step('capriolo', SIZE.capriolo, d, 1 / 60, false);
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
  for (const [nome, p, t] of [['in piano', 0, 0], ['in salita a 30°', 0.577, 0], ['in discesa a 30°', -0.577, 0], ['di traverso a 25°', 0, 0.466], ['in salita a 50°', 1.19, 0]] as const) {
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

/** Mette un animale fermo col muso a terra e misura il collo: la piega più forte tra un osso e l'altro, l'allungo, quanto manca al suolo. */
function bruca(kind: Beast, pendio: number, state: string): { piega: number; allungo: number; muso: number } {
  const a = { id: 4, kind, dir: 0, age: 1000, female: false, state, meals: 0, moving: false, z: 0, fear: 0, tail: 1, ill: null, rival: 0, genes: { size: 1, speed: 1 } } as unknown as Animal;
  const m = new Moto(a);
  const c = new Corpo3D(kind, m);
  if (pendio) c.terreno = (x) => x * pendio;
  const voglia = { dir: 0, ritta: false, unita: unita(kind, SIZE[kind]), testa: 1 };
  let [piega, allungo, muso] = [0, 1, 9];
  for (let i = 0; i < 420; i++) {
    m.advance(100, 0, 0, 1 / 60, 1 / 60);
    posture(m, { graze: [-0.9, -0.4, 0.2, 0.1], proud: 0.3, tail: 0, sits: 0 }, kind);
    c.avanza(100, 0, 1 / 60, voglia);
    const M = c.posa(voglia);
    if (i < 150) continue;
    const punto = (b: number, e: 0 | 1): number[] => [0, 4, 8].map((r) => { const p = c.B[b][e]; const o = b * 12; return M[o + r] * p[0] + M[o + r + 1] * p[1] + M[o + r + 2] * p[2] + M[o + r + 3]; });
    let prima = 0;
    for (const b of [2, 3, 4, 5]) {
      const [p, q] = [punto(b, 0), punto(b, 1)];
      const l = Math.hypot(...q.map((v, k) => v - p[k]));
      allungo = Math.max(allungo, l / Math.hypot(...c.B[b][1].map((v, k) => v - c.B[b][0][k])));
      const v = Math.atan2(q[2] - p[2], Math.hypot(q[0] - p[0], q[1] - p[1]));
      if (b > 2) piega = Math.max(piega, prima - v);
      prima = v;
    }
    muso = Math.min(muso, (c.muso[2] - c.muso[0] * pendio) / c.H);
  }
  return { piega, allungo, muso };
}
describe('il muso a terra', () => {
  for (const kind of ['capriolo', 'camoscio', 'cinghiale', 'orso', 'lupo', 'volpe', 'lepre'] as Beast[]) for (const p of [0, 0.4, -0.4, -1]) {
    it(`${kind}, pendenza ${p}: il collo non fa un cerchio e non si allunga`, () => {
      const r = bruca(kind, p, 'beve');
      expect(r.piega).toBeLessThan(1);
      expect(r.allungo).toBeLessThan(1.15);
      if (p >= 0) expect(r.muso).toBeLessThan(0.16);
      expect(r.muso).toBeGreaterThan(-0.08);
    });
  }
});
