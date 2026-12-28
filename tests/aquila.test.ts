import { describe, expect, it } from 'vitest';
import { forma, plasma } from '../src/render/forme3d.ts';
import { battitoAquila as battito } from '../src/render/gesti.ts';
import { C, Moto } from '../src/render/moto.ts';
import { PASSO_V } from '../src/render/pelle3d.ts';
import { Vivente } from '../src/render/vivi3d.ts';
import type { Beast } from '../src/sim/species.ts';
import type { Animal, World } from '../src/sim/world.ts';
import { volaAquila } from '../src/sim/volo.ts';

const finta = (id: number, state: string): Animal => ({ id, kind: 'aquila', dir: 0, age: 1e4, female: false, state, meals: 0, moving: true, x: 0, y: 0, z: 25, fear: 0, tail: 1, ill: null, rival: 0, genes: { size: 1, speed: 1 } }) as unknown as Animal;

/** Vola dritta per `s` secondi e dà le misure prese negli ultimi: quanto batte, quanti colpi, ingombro a metà volo. */
function vola(state: string, s: number): { batte: number; colpi: number; aperta: number; lunga: number } {
  const a = finta(4, state);
  const m = new Moto(a);
  const v = new Vivente('aquila', m);
  const p = plasma('aquila', false);
  const voglia = { dir: 0, ritta: false, unita: 1, testa: 1 };
  let batte = 0;
  let M = new Float32Array();
  const f0 = m.flap;
  for (let i = 0; i < s * 60; i++) {
    m.advance(i * 0.2, 0, 25, 1 / 60, 1 / 60);
    m.want[C.air] = 1;
    battito(m, true, 1 / 60);
    v.avanza(i * 0.2, 0, 1 / 60, voglia);
    if (m.pose[C.wing] > 0.4) batte++;
    else if (m.pose[C.wing] < 0.02 && i > 60) M = v.posa(voglia).slice();
  }
  const lo = [9, 9, 9];
  const hi = [-9, -9, -9];
  for (let i = 0; i < p.vertici.length; i += PASSO_V) for (let r = 0; r < 3; r++) {
    let q = 0;
    for (let k = 0; k < 4; k++) {
      const o = p.vertici[i + 14 + k] * 12 + r * 4;
      q += p.vertici[i + 18 + k] * (M[o] * p.vertici[i] + M[o + 1] * p.vertici[i + 1] + M[o + 2] * p.vertici[i + 2] + M[o + 3]);
    }
    lo[r] = Math.min(lo[r], q);
    hi[r] = Math.max(hi[r], q);
  }
  return { batte: batte / (s * 60), colpi: (m.flap - f0) / (Math.PI * 2) / s, aperta: hi[1] - lo[1], lunga: hi[0] - lo[0] };
}

describe('l’aquila', () => {
  it('ha un’apertura più che doppia del corpo e veleggia quasi sempre', () => {
    const r = vola('volteggia sopra le cime', 40);
    expect(r.aperta / r.lunga).toBeGreaterThan(2.05);
    expect(r.aperta / r.lunga).toBeLessThan(2.45);
    expect(r.batte).toBeLessThan(0.15);
  });

  it('in viaggio alterna pochi colpi lenti e lunghe planate', () => {
    const r = vola('torna alla parete', 40);
    expect(r.batte).toBeGreaterThan(0.12);
    expect(r.batte).toBeLessThan(0.45);
    expect(r.colpi).toBeLessThan(2.5);
  });

  it('vira larga, arriva dove vuole e non cade di colpo', () => {
    const a = finta(1, 'torna alla parete');
    a.x = a.y = 300;
    let gira = 0;
    let scende = 0;
    let manca = 99;
    for (let i = 0; i < 400 && manca > 0.8; i++) {
      const [d, z] = [a.dir, a.z];
      manca = volaAquila({ rilievo: { sopra: () => 0 } } as unknown as World, a, 240, 340, 7.5, 12, 0.1, 1200, 800);
      if (manca > 12) gira = Math.max(gira, Math.abs(a.dir - d) / 0.1);
      scende = Math.max(scende, (z - a.z) / 0.1);
    }
    expect(manca).toBeLessThanOrEqual(0.8);
    expect(gira).toBeLessThan(2.7);
    expect(scende).toBeLessThan(7.1);
  });
});

/** Un lato di triangolo che appartiene a una faccia sola è l'orlo di un buco. */
it('la pelle degli uccelli non ha buchi', () => {
  for (const kind of ['aquila', 'allocco', 'corvo', 'cicogna', 'rondine', 'pettirosso'] as Beast[]) {
    expect(forma(kind).ossa.length).toBeLessThanOrEqual(28);
    const p = plasma(kind, true);
    const lati = new Map<number, number>();
    const n = p.vertici.length / PASSO_V;
    for (let i = 0; i < p.nudo; i += 3) for (let j = 0; j < 3; j++) {
      const [a, b] = [p.indici[i + j], p.indici[i + ((j + 1) % 3)]];
      const k = Math.min(a, b) * n + Math.max(a, b);
      lati.set(k, (lati.get(k) ?? 0) + 1);
    }
    expect([...lati.values()].filter((v) => v === 1).length, kind).toBe(0);
  }
});
