import type { Beast } from './species.ts';
import { DT, GH, GW, H, W, dist, type Animal, type World } from './world.ts';

/** Lato, in unità di mondo, delle zone in cui si ricorda il pericolo e cresce l'erba. */
export const ZONE = 20;
/** Lato delle celle dove restano i sentieri. */
export const TRACK = 4;

/** Per quanti secondi si corre a pieno fiato. Il lupo vince alla lunga, la volpe allo scatto. */
export const WIND: Partial<Record<Beast, number>> = { lupo: 40, volpe: 13, capriolo: 26, camoscio: 34, lepre: 24, topo: 9, marmotta: 14, scoiattolo: 12, lucertola: 6, biscia: 14, vipera: 6, cinghiale: 30 };
/** Chi, se non è ancora stato visto, si immobilizza invece di scappare. */
export const FREEZES = new Set<Beast>(['lepre', 'topo', 'capriolo', 'lucertola', 'riccio', 'pettirosso']);
export const STILL = 'resta immobile';
export const HIDING = 'si nasconde nel folto';
/** Chi caccia basso e lento, dove la preda non può vederlo. */
export const CREEP = 'si avvicina di soppiatto';
/** Chi sale sui sentieri: solo chi pesa lascia un segno nell'erba. */
const TREAD: Partial<Record<Beast, number>> = { orso: 1.6, lupo: 1, capriolo: 1, camoscio: 1, cinghiale: 1.3, volpe: 0.6, lepre: 0.35, marmotta: 0.35 };

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Ciò che resta nel territorio: dove si è stati inseguiti (ognuno poi ricorda il suo, vedi mente.ts), quanta erba resta, dove passano tutti. */
export class Paura {
  readonly cols = Math.ceil(W / ZONE);
  readonly rows = Math.ceil(H / ZONE);
  /** Quanto un posto fa paura, 0..1: cresce con gli agguati e svanisce in mezzo anno. */
  readonly danger = new Float32Array(this.cols * this.rows);
  /** Erba da brucare, 0..1. */
  readonly grass = new Float32Array(this.cols * this.rows).fill(0.75);
  readonly wide = Math.ceil(W / TRACK);
  /** Sentieri: quanto l'erba è calpestata, 0..1. */
  readonly trail = new Float32Array(this.wide * Math.ceil(H / TRACK));
  /** Cacce finite bene per chi scappava, e per chi inseguiva. */
  escapes = 0;
  catches = 0;

  zone(x: number, y: number): number {
    return clamp(Math.floor(y / ZONE), 0, this.rows - 1) * this.cols + clamp(Math.floor(x / ZONE), 0, this.cols - 1);
  }

  /** Un agguato: la zona e quelle accanto diventano posti da evitare. */
  scare(x: number, y: number, much: number): void {
    const i = clamp(Math.floor(x / ZONE), 0, this.cols - 1);
    const j = clamp(Math.floor(y / ZONE), 0, this.rows - 1);
    for (let v = Math.max(0, j - 1); v <= Math.min(this.rows - 1, j + 1); v++) {
      for (let u = Math.max(0, i - 1); u <= Math.min(this.cols - 1, i + 1); u++) {
        const k = v * this.cols + u;
        this.danger[k] = Math.min(1, this.danger[k] + much * (u === i && v === j ? 1 : 0.4));
      }
    }
  }

  /** Bruca: restituisce quanto è andata bene, 0..1. */
  crop(x: number, y: number, rate: number): number {
    const k = this.zone(x, y);
    const g = this.grass[k];
    this.grass[k] = Math.max(0.02, g - rate * DT);
    return g / (g + 0.25) * 1.33;
  }

  tread(a: Animal & { kind: Beast }): void {
    const m = TREAD[a.kind];
    if (!m) return;
    const k = Math.floor(a.y / TRACK) * this.wide + Math.floor(a.x / TRACK);
    this.trail[k] = Math.min(1, this.trail[k] + 0.008 * m);
  }

  /** Chi cammina piega verso l'erba già calpestata: così nascono sentieri che nessuno ha progettato. */
  follow(a: Animal & { kind: Beast }, heading: number): number {
    if (!TREAD[a.kind]) return heading;
    const at = (h: number): number => this.trail[clamp(Math.floor((a.y + Math.sin(h) * 7) / TRACK), 0, this.trail.length / this.wide - 1) * this.wide + clamp(Math.floor((a.x + Math.cos(h) * 7) / TRACK), 0, this.wide - 1)];
    const [l, c, r] = [at(heading - 0.55), at(heading), at(heading + 0.55)];
    if (l > c && l >= r) return heading - 0.5 * Math.min(1, (l - c) * 5);
    if (r > c) return heading + 0.5 * Math.min(1, (r - c) * 5);
    return heading;
  }

  /** Una volta al secondo: l'erba ricresce, la paura si dimentica, i sentieri si richiudono. */
  grow(w: World): void {
    const j = w.tick / 10 % 5;
    for (let k = j; k < this.danger.length; k += 5) {
      this.danger[k] *= 0.978;
      const x = (k % this.cols + 0.5) * ZONE;
      const y = (Math.floor(k / this.cols) + 0.5) * ZONE;
      const c = w.cell(x, y);
      const good = clamp(w.wet[c] * 1.7, 0.05, 1) * (1 - 0.9 * w.terra.rock[c]) * (1 - 0.35 * w.shade[c]);
      const g = this.grass[k];
      const pace = w.actAt(x, y) * (1 - w.snowAt(x, y));
      // D'inverno l'erba secca si consuma piano, in primavera riparte dalle radici.
      this.grass[k] = clamp(g + 5 * (0.0085 * pace * (g + 0.06) * (1 - g / (0.25 + 0.75 * good)) - 0.00035 * (1 - pace) * g), 0.02, 1);
    }
    const t = w.tick / 10 % 20;
    for (let k = t; k < this.trail.length; k += 20) if (this.trail[k] > 0) this.trail[k] = this.trail[k] < 0.004 ? 0 : this.trail[k] * (1 - 0.036 * (0.25 + 0.75 * w.act));
  }

  /** Quanto un posto nasconde chi ci sta, 0..1: chiome, cespugli, canne, erba alta. La neve cancella tutto. */
  cover(w: World, x: number, y: number): number {
    const k = w.cell(x, y);
    const snow = w.snowAt(x, y);
    const bare = Math.max(w.terra.arid[k], w.terra.rock[k]);
    const herb = 0.45 * this.grass[this.zone(x, y)] * clamp(w.baseMoist[k] * 1.6, 0, 1) * (1 - bare) * (1 - snow);
    const reeds = w.pond[k] > 0.95 && w.pond[k] < 1.15 ? 0.4 : 0;
    return Math.min(1, Math.max(0.8 * w.shade[k], w.frutti.brush[k], reeds, 0.35 * w.terra.rock[k]) + herb);
  }

  /** Dove correre: lontano da chi insegue, verso il folto, mai in un vicolo cieco. */
  refuge(w: World, a: Animal, fx: number, fy: number): [number, number] {
    const away = Math.atan2(a.y - fy, a.x - fx);
    let top = -Infinity;
    let best: [number, number] = [a.x, a.y];
    for (let i = -3; i <= 3; i++) {
      const h = away + i * 0.42;
      const [c, s] = [Math.cos(h), Math.sin(h)];
      const [x, y] = [a.x + c * 16, a.y + s * 16];
      if (!w.inside(x, y, 9)) continue;
      const water = w.isWater(x, y) || w.isWater(a.x + c * 8, a.y + s * 8) ? 1 : 0;
      const far = w.inside(a.x + c * 34, a.y + s * 34, 9) ? this.cover(w, a.x + c * 34, a.y + s * 34) : -0.3;
      const v = Math.cos(i * 0.42) * 1.1 + this.cover(w, x, y) * 1.3 + far * 0.8 - water * 1.4 - w.mente.fear(w, a, x, y) * 0.3;
      if (v <= top) continue;
      top = v;
      best = [x, y];
    }
    if (top === -Infinity) return [clamp(a.x + (W / 2 - a.x) * 0.1, 10, W - 10), clamp(a.y + (H / 2 - a.y) * 0.1, 10, H - 10)];
    return best;
  }

  /** Quanto spicca una preda, agli occhi o alle orecchie di chi caccia. 1 è allo scoperto e in movimento. */
  shows(w: World, hunter: Animal, b: Animal): number {
    if (b.z > 2) return 1;
    // Dall'alto contano solo le chiome; l'allocco sente i passi anche nell'erba.
    const k = w.cell(b.x, b.y);
    const hid = hunter.kind === 'aquila' ? Math.min(1, 1.1 * Math.max(w.shade[k], w.frutti.brush[k])) : this.cover(w, b.x, b.y) * (hunter.kind === 'allocco' ? 0.6 : 1);
    let v = 1.25 - 0.95 * hid;
    if (!b.moving) v *= 0.6;
    if (b.state === STILL || b.state === HIDING) v *= 0.6;
    // Sulla neve si vede tutto, tranne chi è bianco: qui nessuno lo è.
    return v * (1 + 0.3 * w.snowAt(b.x, b.y));
  }
}

/** Celle della griglia fine: serve a chi disegna. */
export const cells = (): number => GW * GH;
export const apart = (a: Animal, b: Animal): number => dist(a.x - b.x, a.y - b.y);
