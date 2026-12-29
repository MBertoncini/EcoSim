type RGB = [number, number, number];

/** Ciò che chi corre, lotta, scava o si scrolla solleva da terra. Vive solo nel disegno: il prato non ne sa niente. */
export type Schizzo = 'erba' | 'terra' | 'neve' | 'acqua' | 'pelo' | 'penna' | 'fiato';

interface Zolla {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Quanto le resta da vivere, e quanto viveva all'inizio. */
  t: number;
  dura: number;
  w: number;
  h: number;
  rot: number;
  spin: number;
  tinta: RGB;
  frena: number;
  peso: number;
  velo: number;
}

/** Colore, larghezza, altezza, durata, peso, quanto l'aria la frena. */
const FATTE: Record<Schizzo, { tinte: RGB[]; w: number; h: number; dura: number; peso: number; frena: number; velo?: number }> = {
  erba: { tinte: [[0.36, 0.56, 0.16], [0.5, 0.66, 0.22], [0.62, 0.66, 0.3]], w: 0.13, h: 0.85, dura: 0.9, peso: 20, frena: 2.2 },
  terra: { tinte: [[0.33, 0.24, 0.16], [0.42, 0.31, 0.2], [0.25, 0.18, 0.12]], w: 0.42, h: 0.36, dura: 0.8, peso: 34, frena: 0.6 },
  neve: { tinte: [[0.95, 0.97, 1], [0.86, 0.91, 0.98]], w: 0.5, h: 0.5, dura: 0.9, peso: 14, frena: 2.6 },
  acqua: { tinte: [[0.82, 0.91, 0.97], [0.68, 0.82, 0.92]], w: 0.17, h: 0.3, dura: 0.6, peso: 30, frena: 0.8 },
  pelo: { tinte: [[0.52, 0.46, 0.4], [0.36, 0.3, 0.25]], w: 0.12, h: 0.55, dura: 1.6, peso: 4, frena: 3.6 },
  penna: { tinte: [[0.93, 0.92, 0.9], [0.42, 0.37, 0.33]], w: 0.24, h: 0.8, dura: 2.4, peso: 3, frena: 3.8 },
  // Il respiro nell'aria fredda: sale, si allarga e svanisce.
  fiato: { tinte: [[0.93, 0.95, 0.98]], w: 0.95, h: 0.8, dura: 1.1, peso: -1.4, frena: 2.4, velo: 0.2 },
};
const TANTE = 260;

export class Zolle {
  private vive: Zolla[] = [];
  private n = 1;

  /** Un caso qualunque, senza toccare quello della simulazione. */
  private caso(): number {
    this.n = (this.n * 16807) % 2147483647;
    return this.n / 2147483647;
  }

  /** Ne solleva `quante` da un punto, sparse di `largo`, spinte verso `verso` con la forza `via`. */
  alza(cosa: Schizzo, quante: number, x: number, y: number, z: number, largo: number, verso: number, via: number, scala = 1): void {
    const f = FATTE[cosa];
    // Una frazione è una probabilità: così il ritmo non dipende dai fotogrammi.
    let q = Math.floor(quante) + (this.caso() < quante % 1 ? 1 : 0);
    while (q-- > 0 && this.vive.length < TANTE) {
      const a = verso + (this.caso() - 0.5) * 2.2;
      const v = via * (0.4 + this.caso() * 0.9);
      const s = scala * (0.6 + this.caso() * 0.7);
      const dura = f.dura * (0.7 + this.caso() * 0.6);
      this.vive.push({
        x: x + (this.caso() - 0.5) * largo, y: y + (this.caso() - 0.5) * largo, z: z + this.caso() * 0.3,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: via * (0.35 + this.caso() * 0.75), t: dura, dura,
        w: f.w * s, h: f.h * s, rot: this.caso() * 6.28, spin: (this.caso() - 0.5) * 14, tinta: f.tinte[Math.floor(this.caso() * f.tinte.length)], frena: f.frena, peso: f.peso, velo: f.velo ?? 1,
      });
    }
  }

  avanza(dt: number): void {
    if (!dt) return;
    let k = 0;
    for (const p of this.vive) {
      p.t -= dt;
      if (p.t <= 0) continue;
      const f = Math.exp(-p.frena * dt);
      p.vx *= f;
      p.vy *= f;
      p.vz = p.vz * f - p.peso * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.z < 0.05) {
        // A terra si ferma.
        p.z = 0.05;
        p.vx = p.vy = p.vz = p.spin = 0;
      }
      p.rot += p.spin * dt;
      this.vive[k++] = p;
    }
    this.vive.length = k;
  }

  disegna(posa: (x: number, y: number, z: number, w: number, h: number, rot: number, tinta: RGB, alpha: number) => void): void {
    for (const p of this.vive) {
      const k = p.velo < 1 ? 1.9 - 1.2 * (p.t / p.dura) : 1;
      posa(p.x, p.y, p.z, p.w * k, p.h * k, p.rot, p.tinta, p.velo * Math.min(1, (p.t / p.dura) * 2.5));
    }
  }
}
