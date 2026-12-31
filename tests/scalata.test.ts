import { describe, expect, it } from 'vitest';
import { C, Moto } from '../src/render/moto.ts';
import { Corpo3D, unita } from '../src/render/moto3d.ts';
import { Scalata } from '../src/render/scalata.ts';
import { isBeast } from '../src/sim/fauna.ts';
import { SIZE } from '../src/sim/species.ts';
import { World, hidden, type Animal } from '../src/sim/world.ts';

/** Uno scoiattolo corre verso un tronco, sale, si ferma, riscende: a ogni fotogramma si guarda dov'è il corpo rispetto alla corteccia. */
function sali(r: number, guarda: (q: { t: number; z: number; schiena: number; piedi: number[]; salto: number }) => void): void {
  const a = { id: 4, kind: 'scoiattolo', dir: 0, age: 1000, female: false, state: 'corre verso un altro albero', meals: 0, moving: true, z: 0, fear: 0, tail: 1, ill: null, rival: 0, genes: { size: 1, speed: 1 } } as unknown as Animal;
  const m = new Moto(a);
  const c = new Corpo3D('scoiattolo', m);
  const size = SIZE.scoiattolo;
  const u = unita('scoiattolo', size);
  const f = { x: 0, y: 0, r };
  const l = size * 0.34;
  let s: Scalata | null = null;
  let prima: number[] | null = null;
  const dt = 1 / 60;
  for (let i = 0; i < 1080; i++) {
    const t = i * dt;
    // Tre secondi di corsa, due di salita, otto di sosta, due di discesa, poi di nuovo sul prato.
    const z = t < 3 ? 0 : t < 5 ? (t - 3) * 5 : t < 13 ? 10 : t < 15 ? (15 - t) * 5 : 0;
    let [x, y] = [-(r + l) - Math.max(0, 3 - t) * 5, 0];
    if (z > 0.02) s ??= new Scalata(1, f, x, y, l, 2, false);
    else if (s) {
      c.trasloca(s.vx, s.vy, s.x, s.y, s.girato);
      [x, y] = [s.x, s.y];
      s = null;
    }
    // La sosta è a testa in su, poi a testa in giù.
    s?.avanza(f, z, 2, t > 9 ? 1 : 0, dt);
    if (t >= 15) [x, y] = prima!.slice(3);
    a.moving = t < 5 || (t > 13 && t < 15);
    m.go = a.moving ? 1 : 0;
    if (s) {
      [x, y] = [s.x, s.y];
      m.aggrappa();
    }
    m.pose[C.crouch] = m.want[C.crouch];
    const w = { dir: s?.dir ?? 0, ritta: false, unita: u, testa: 1 };
    c.piega = s?.piega ?? null;
    const k = s;
    c.terreno = k ? (px, py) => k.corteccia(px * u, -py * u) / u : null;
    if (k) c.avanza(k.vx, k.vy, dt, w);
    else c.avanza(x, y, dt, w);
    const M = c.posa(w);
    const punto = (b: number, e: 0 | 1): number[] => {
      const p = c.B[b][e];
      const q = [0, 4, 8].map((o) => M[b * 12 + o] * p[0] + M[b * 12 + o + 1] * p[1] + M[b * 12 + o + 2] * p[2] + M[b * 12 + o + 3]);
      return [x + q[0] * u, y - q[1] * u, z + q[2] * u];
    };
    const [dietro, avanti] = [punto(0, 0), punto(1, 1)];
    const lungo = Math.hypot(...avanti.map((v, j) => v - dietro[j]));
    const ora = [...avanti, x, y];
    guarda({ t, z, schiena: (avanti[2] - dietro[2]) / lungo, piedi: [13, 17, 21, 25].map((b) => punto(b, 0)).map((p) => Math.hypot(p[0], p[1]) - r * 0.94), salto: prima ? Math.hypot(...avanti.map((v, j) => v - prima![j])) : 0 });
    prima = ora;
  }
}

describe('lo scoiattolo sul tronco', () => {
  for (const r of [0.8, 1.6]) it(`raggio ${r}: sta in verticale anche da fermo, con le quattro zampe sulla corteccia`, () => {
    sali(r, ({ t, z, schiena, piedi, salto }) => {
      // Né scatti né salti, nemmeno quando si stacca dal prato e quando ci torna.
      if (t > 1) expect(salto, `scatto a ${t}`).toBeLessThan(0.75);
      if (z < 3 || t < 4) return;
      if ((t > 5 && t < 9) || (t > 11 && t < 14)) expect(Math.abs(schiena), `schiena a ${t}`).toBeGreaterThan(0.85);
      if (t > 6.5 && t < 9) expect(schiena).toBeGreaterThan(0.9);
      if (t > 11 && t < 13) expect(schiena).toBeLessThan(-0.9);
      if ((t > 6.5 && t < 9) || (t > 11 && t < 13)) for (const p of piedi) expect(Math.abs(p), `zampa a ${t}`).toBeLessThan(0.28);
    });
  });

  it('nella simulazione scende prima di andarsene, e non attraversa l’aria', () => {
    const w = new World('felce-vento-35');
    const prima = new Map<number, [number, number, number]>();
    let saliti = 0;
    for (let i = 0; i < 2000; i++) {
      w.step();
      for (const a of w.animals) {
        if (a.kind !== 'scoiattolo' || !isBeast(a)) continue;
        const p = prima.get(a.id);
        if (p && !hidden(a) && p[2] > 0.3 && a.z > 0.3) {
          expect(Math.hypot(a.x - p[0], a.y - p[1]), a.state).toBeLessThan(1.5);
          expect(Math.abs(a.z - p[2]), a.state).toBeLessThan(1.5);
          if (a.z > 5) saliti++;
        }
        if (hidden(a)) prima.delete(a.id);
        else prima.set(a.id, [a.x, a.y, a.z]);
      }
    }
    expect(saliti).toBeGreaterThan(60);
  });
});
