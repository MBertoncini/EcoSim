import { describe, expect, it } from 'vitest';
import { isBeast } from '../src/sim/fauna.ts';
import { GAMBE, resa } from '../src/sim/passo.ts';
import type { Beast } from '../src/sim/species.ts';
import { DT, World, type Animal } from '../src/sim/world.ts';

const w = new World('passo');
const { rilievo } = w;
/** Un adulto preso dal prato e messo dove serve. */
function posa(kind: Beast, x: number, y: number, dir = 0): Animal & { kind: Beast } {
  const a = w.animals.find((b) => b.kind === kind && !b.dead)! as Animal & { kind: Beast };
  Object.assign(a, { x, y, z: 0, px: x, py: y, dir, vel: 0, breath: 1, ill: null, age: 1000, state: 'fugge', moving: true });
  a.genes.speed = a.genes.size = 1;
  return a;
}
/** Un posto senz'acqua né tronchi attorno, con la pendenza voluta. */
function cerca(da: number, a: number, r = 30): [number, number, number, number] {
  for (let y = 60; y < 1300; y += 9) for (let x = 60; x < 2000; x += 9) {
    let ok = true;
    for (let i = 0; i < 12 && ok; i++) for (const d of [0, r / 2, r]) {
      const [px, py] = [x + Math.cos(i * 0.52) * d, y + Math.sin(i * 0.52) * d];
      const s = Math.hypot(...rilievo.pendio(px, py));
      if (s < da || s > a || w.isWater(px, py) || w.inStream(px, py)) ok = false;
    }
    if (ok) w.treesNear(x, y, r + 6, () => (ok = false));
    if (ok) return [x, y, ...rilievo.pendio(x, y)];
  }
  throw new Error('nessun posto adatto');
}

describe('la fisica del passo', () => {
  const [px, py] = cerca(0, 0.3, 40);
  it('si parte e si prende velocità poco per volta', () => {
    const a = posa('lupo', px - 30, py);
    const v: number[] = [];
    for (let i = 0; i < 12; i++) {
      const x = a.x;
      w.go(a, px + 40, py, 0, 14);
      v.push((a.x - x) / DT);
    }
    expect(v[0]).toBeLessThan(4);
    expect(v[2]).toBeGreaterThan(v[0]);
    expect(v[11]).toBeGreaterThan(11);
  });
  it('in corsa la lepre gira più stretto del lupo, e nessuno sul posto', () => {
    const svolta = (kind: Beast): number => {
      const a = posa(kind, px, py);
      a.vel = 13;
      w.go(a, px, py + 30, 0, 13);
      return Math.abs(a.dir);
    };
    expect(svolta('lupo')).toBeLessThan(0.5);
    expect(svolta('lepre')).toBeGreaterThan(svolta('lupo') * 1.3);
    expect(svolta('orso')).toBeLessThan(svolta('lupo'));
  });
  it('tutti arrivano alla meta, anche lanciati dalla parte sbagliata, senza girarle attorno', () => {
    for (const kind of Object.keys(GAMBE) as Beast[]) for (const da of [2, 6, 18]) {
      const a = posa(kind, px, py, Math.PI);
      if (!isBeast(a)) continue;
      a.vel = 12;
      let n = 0;
      while (w.go(a, px + da, py + 1, 0, 12) > 0.5 && n < 120) n++;
      expect(n, `${kind} da ${da}`).toBeLessThan(80);
    }
  });
  it('la salita rallenta, la discesa dolce aiuta, quella ripida frena', () => {
    expect(resa(1.2, 0.6)).toBeLessThan(0.75);
    expect(resa(3.4, 0.6)).toBeGreaterThan(resa(1.2, 0.6));
    expect(resa(1.2, -0.2)).toBeGreaterThan(1);
    expect(resa(1.2, -1.5)).toBeLessThan(0.7);
  });
  it('chi non è fatto per la roccia sale più piano del camoscio, ma nessuno resta bloccato', () => {
    const [x, y, gx, gy] = cerca(0.7, 2.6, 16);
    const g = Math.hypot(gx, gy);
    const [tx, ty] = [x + (gx / g) * 14, y + (gy / g) * 14];
    const passi = (kind: Beast): number => {
      const a = posa(kind, x - (gx / g) * 8, y - (gy / g) * 8, Math.atan2(gy, gx));
      let n = 0;
      while (w.go(a, tx, ty, 0, 8) > 1 && n < 900) n++;
      return n;
    };
    const camoscio = passi('camoscio');
    expect(passi('cinghiale')).toBeGreaterThan(camoscio * 1.2);
    for (const kind of Object.keys(GAMBE) as Beast[]) expect(passi(kind), kind).toBeLessThan(900);
  });
  it('chi si ferma riparte da fermo', () => {
    const v = new World('passo-b');
    for (let i = 0; i < 60; i++) v.step();
    for (const a of v.animals) if (isBeast(a) && !a.moving) {
      const { id } = a;
      v.step();
      const b = v.animal(id);
      if (b && !b.moving) expect(b.vel).toBe(0);
      break;
    }
    expect(v.animals.every((a) => Number.isFinite(a.x + a.y + a.vel + a.dir))).toBe(true);
  });
});
