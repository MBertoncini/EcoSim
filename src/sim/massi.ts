import { hashCode, Rng } from './rng.ts';
import { H, W, perScala, type World } from './world.ts';

/** Un masso del prato: lo stesso per chi lo disegna e per chi ci si nasconde dietro. */
export interface Masso {
  x: number;
  y: number;
  /** Quota del centro. */
  z: number;
  /** Raggio. */
  s: number;
  giro: number;
  tinta: number;
  /** Quanto è alto rispetto a quanto è largo. */
  piatto: number;
}

/** Sotto questa misura un sasso non copre nessuno. */
const COPRE = 1.1;
const CASA = 60;

/** I massi nascono dal codice del prato e non cambiano mai: non serve salvarli. */
export class Massi {
  readonly tutti: Masso[] = [];
  private readonly case_ = new Map<number, Masso[]>();

  constructor(w: World) {
    const r = new Rng(hashCode(`massi-${w.code}`));
    const { rilievo: rl } = w;
    const quanti = perScala(w.scale, 2100, 2100, 3400, 5600);
    for (let i = 0; i < 160000 && this.tutti.length < quanti; i++) {
      const x = r.range(10, W - 10);
      const y = r.range(10, H - 10);
      const k = w.cell(x, y);
      const st = w.acqua.stream[k];
      const riva = w.pond[k] > 0.93 && w.pond[k] < 1.16;
      const f = Math.max(st > -1.5 && st < 3 ? 0.5 : 0, riva ? 0.3 : 0, w.terra.rock[k] * 0.3, w.terra.height[k] > 0.22 ? 0.05 : 0.004);
      if (!r.chance(f)) continue;
      const ripido = Math.hypot(...rl.pendio(x, y));
      const s = (0.7 + 3.4 * r.next() ** 3.2) * (w.terra.rock[k] > 0.4 ? 1.5 : 1);
      // Sulle pareti i sassi rotolano via; dove restano, affondano nel pendio.
      if (ripido > 1.15) continue;
      this.tutti.push({ x, y, z: rl.z(x, y) + s * (0.12 - 0.45 * ripido), s, giro: r.range(0, 6.28), tinta: r.next(), piatto: r.range(0.55, 0.95) });
    }
    for (const m of this.tutti) {
      if (m.s < COPRE) continue;
      const c = Math.floor(m.y / CASA) * 1000 + Math.floor(m.x / CASA);
      const l = this.case_.get(c);
      if (l) l.push(m);
      else this.case_.set(c, [m]);
    }
  }

  /** I massi che possono coprire qualcuno, entro `r` da un punto. */
  vicini(x: number, y: number, r: number, f: (m: Masso) => void): void {
    for (let j = Math.floor((y - r) / CASA); j <= Math.floor((y + r) / CASA); j++) {
      for (let i = Math.floor((x - r) / CASA); i <= Math.floor((x + r) / CASA); i++) this.case_.get(j * 1000 + i)?.forEach(f);
    }
  }
}
