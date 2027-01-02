import type { Beast } from './species.ts';
import { CELL, DT, GH, GW, H, W, YEAR, LUCE, dist, perScala, type Animal, type Tree, type World } from './world.ts';

/** Un cespuglio da frutto: fiorisce, gli insetti lo impollinano, matura, e chi mangia le bacche ne porta in giro i semi. */
export interface Bush {
  id: number;
  sp: number;
  x: number;
  y: number;
  /** Grandezza, 0..1. */
  s: number;
  /** Con che grandezza sta sulla mappa dei nascondigli, che si ridisegna ogni tanto: un salvataggio riaperto deve ritrovare la stessa. */
  disegno?: number;
  full: number;
  age: number;
  maxAge: number;
  bloom: number;
  nectar: number;
  /** Quanti fiori sono stati impollinati quest'anno, 0..1. */
  set: number;
  /** Bacche sul ramo, 0..1. */
  fruit: number;
  /** Quanto sono mature, 0 verdi, 1 mature. */
  ripe: number;
  /** Chi ne ha portato il seme fin qui. */
  by: string;
}

export interface BushInfo {
  name: string;
  one: string;
  berry: string;
  latin: string;
  /** Larghezza e altezza da adulto. */
  size: number;
  /** Centro e semiampiezza della fioritura; inizio e fine della maturazione. */
  bloom: [number, number];
  ripe: [number, number];
  /** Quanto nasconde chi ci si infila. */
  hides: number;
}
export const BUSHES: readonly BushInfo[] = [
  { name: 'Rovo', one: 'un rovo', berry: 'more', latin: 'Rubus ulmifolius', size: 11, bloom: [0.26, 0.09], ripe: [0.4, 0.62], hides: 0.95 },
  { name: 'Mirtillo', one: 'un mirtillo', berry: 'mirtilli', latin: 'Vaccinium myrtillus', size: 6.5, bloom: [0.18, 0.08], ripe: [0.34, 0.56], hides: 0.55 },
  { name: 'Rosa canina', one: 'una rosa canina', berry: 'cinorrodi', latin: 'Rosa canina', size: 10, bloom: [0.22, 0.08], ripe: [0.5, 0.97], hides: 0.75 },
  { name: 'Sambuco', one: 'un sambuco', berry: 'bacche di sambuco', latin: 'Sambucus nigra', size: 15, bloom: [0.2, 0.07], ripe: [0.39, 0.56], hides: 0.7 },
];

/** Chi mangia bacche, e quanto gli rendono. */
export const BERRY: Partial<Record<Beast, number>> = { orso: 0.05, volpe: 0.03, corvo: 0.04, cinciallegra: 0.06, topo: 0.05, riccio: 0.035, pettirosso: 0.07, cinghiale: 0.035, picchio: 0.04, marmotta: 0.03 };

export interface Fungus {
  x: number;
  y: number;
  sp: number;
  t: number;
  /** L'albero con cui è in società, o 0 se cresce nel prato. */
  tree: number;
}
/** Un seme in viaggio nell'aria: serve solo a vederlo. */
export interface Seed {
  x: number;
  y: number;
  tx: number;
  ty: number;
  born: number;
}

const inside = (v: number, a: number, b: number): boolean => v >= a && v <= b;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export class Frutti {
  bushes: Bush[] = [];
  funghi: Fungus[] = [];
  seeds: Seed[] = [];
  /** Quanto è stata ricca l'annata di ghiande, 0..1. Ogni tanto le querce esagerano tutte insieme. */
  mast = 0.4;
  /** L'annata precedente: è quella che si vede nei topi. */
  lastMast = 0.4;
  /** Cespugli nati da semi portati da animali. */
  sown = 0;
  private next = -1;
  private year = 1;
  /** Riparo offerto dai cespugli, cella per cella. */
  brush = new Float32Array(GW * GH);

  found(w: World): void {
    const r = w.rng;
    const want = perScala(w.scale, [80, 55, 45, 26], [190, 130, 110, 60], [310, 210, 175, 95], [560, 380, 300, 170]);
    want.forEach((n, sp) => {
      let made = 0;
      for (let i = 0; i < 40000 && made < n; i++) {
        const x = r.range(12, W - 12);
        const y = r.range(16, H - 12);
        if (!this.fits(w, sp, x, y)) continue;
        // I rovi crescono in macchie.
        for (let k = sp === 0 || sp === 1 ? r.int(1, 4) : 1; k > 0 && made < n; k--) {
          const b = this.add(w, sp, x + r.gauss() * 8 * (k - 1), y + r.gauss() * 6 * (k - 1));
          if (!b) continue;
          b.s = r.range(0.45, 1) * b.full;
          b.age = r.range(0.1, 0.6) * b.maxAge;
          made++;
        }
      }
    });
    this.stamp(w);
  }

  fits(w: World, sp: number, x: number, y: number): boolean {
    if (!w.inside(x, y, 11) || !w.firm(x, y, sp === 3 ? 1.8 : 2.6)) return false;
    const k = w.cell(x, y);
    const { heat, arid, rock, height } = w.terra;
    const shade = w.shade[k];
    if (rock[k] > 0.35 || shade > 0.72) return false;
    if (sp === 0) return heat[k] > -4 && arid[k] < 0.4 && w.baseMoist[k] > 0.28 && w.terra.forest[k] > 0.06;
    if (sp === 1) return heat[k] < -2.5 && height[k] < 0.56 && w.terra.forest[k] > 0.08;
    if (sp === 2) return heat[k] > -6 && shade < 0.35 && arid[k] > 0.05 && arid[k] < 0.75;
    return heat[k] > -5 && arid[k] < 0.4 && (w.acqua.stream[k] < 11 || w.pond[k] < 1.6);
  }

  add(w: World, sp: number, x: number, y: number, by = ''): Bush | null {
    if (this.bushes.length >= perScala(w.scale, 330, 760, 1150, 1900) || !this.fits(w, sp, x, y)) return null;
    const r = BUSHES[sp].size * 0.55;
    if (this.bushes.some((b) => dist(b.x - x, (b.y - y) * 1.3) < r + BUSHES[b.sp].size * 0.2)) return null;
    if (w.nests.some((n) => dist(n.x - x, n.y - y) < 8) || w.nearestTree(x, y, 4)) return null;
    const b: Bush = { id: this.next--, sp, x, y, s: 0.08, disegno: 0, full: w.rng.range(0.75, 1.15), age: 0, maxAge: YEAR * w.rng.range(5, 11), bloom: 0, nectar: 0, set: 0, fruit: 0, ripe: 0, by };
    this.bushes.push(b);
    return b;
  }

  /** Ridisegna la mappa dei nascondigli; `riapre`: com'era quando il mondo è stato salvato. */
  stamp(w: World, riapre = false): void {
    this.brush.fill(0);
    for (const b of this.bushes) {
      const s = riapre ? (b.disegno ?? b.s) : b.s;
      b.disegno = s;
      const r = BUSHES[b.sp].size * 0.5 * s;
      const j0 = Math.max(0, Math.floor((b.y - r) / CELL));
      const j1 = Math.min(GH - 1, Math.floor((b.y + r) / CELL));
      for (let j = j0; j <= j1; j++) {
        for (let i = Math.max(0, Math.floor((b.x - r) / CELL)); i <= Math.min(GW - 1, Math.floor((b.x + r) / CELL)); i++) {
          const d = dist((i + 0.5) * CELL - b.x, (j + 0.5) * CELL - b.y);
          if (d > r) continue;
          const k = j * GW + i;
          this.brush[k] = Math.max(this.brush[k], BUSHES[b.sp].hides * Math.min(1, s * 1.3) * (1 - 0.4 * (d / r)));
        }
      }
    }
    void w;
  }

  /** Una volta al secondo. */
  grow(w: World): void {
    const r = w.rng;
    const p = w.yearPhase;
    if (w.year !== this.year) {
      this.year = w.year;
      this.lastMast = this.mast;
      // Pasciona: dopo un'annata ricca le querce restano senza riserve.
      this.mast = this.mast > 0.75 ? r.range(0.05, 0.2) : r.chance(0.36) ? r.range(0.85, 1) : r.range(0.2, 0.55);
      for (const b of this.bushes) b.set = 0;
    }
    for (const b of this.bushes) {
      const f = BUSHES[b.sp];
      const act = w.actAt(b.x, b.y);
      b.age++;
      b.s += (b.full - b.s) * 0.0022 * act * (1 - 0.5 * w.shade[w.cell(b.x, b.y)]);
      // Il mirtillo è di casa in quota: lì le sue date sono quelle giuste.
      const q = w.plantPhase(b.x, b.y, b.sp === 1 ? -6 : 0);
      const open = b.s > 0.35 ? clamp(1.4 - Math.abs(q - f.bloom[0]) / f.bloom[1], 0, 1) : 0;
      b.bloom += (open - b.bloom) * 0.12;
      b.nectar = b.bloom > 0.3 ? Math.min(1, b.nectar + 0.05 * LUCE * w.light) : 0;
      // Oltre alle api, qualche moscerino ci passa sempre.
      if (b.bloom > 0.4 && w.light > 0.5) b.set = Math.min(1, b.set + 0.011 * LUCE * act);
      if (inside(q, f.bloom[0] + f.bloom[1], f.ripe[1])) {
        // Prima verdi, poi colorate, infine nere.
        if (q < f.ripe[0]) b.fruit = Math.max(b.fruit, b.set * Math.min(1, (q - f.bloom[0] - f.bloom[1]) / (f.ripe[0] - f.bloom[0] - f.bloom[1]) + 0.1));
        b.ripe = clamp((q - f.ripe[0] + 0.05) / 0.05, 0, 1);
      } else if (b.fruit > 0) {
        b.fruit = Math.max(0, b.fruit - 0.02);
        if (b.fruit === 0) b.ripe = 0;
      }
    }
    for (let i = this.bushes.length - 1; i >= 0; i--) {
      const b = this.bushes[i];
      const k = w.cell(b.x, b.y);
      if (b.age > b.maxAge || w.shade[k] > 0.86 || w.isWater(b.x, b.y) || (b.s < 0.2 && r.chance(0.0006))) this.bushes.splice(i, 1);
    }
    // Ghiande e pigne: maturano in autunno, spariscono piano entro la primavera.
    if (w.tick % 100 === 0) for (const t of w.trees) {
      if (t.state !== 'vivo' || t.s < 0.6 || (t.sp !== 0 && t.sp !== 2)) t.nuts = 0;
      else if (inside(p, 0.48, 0.6)) t.nuts = Math.min(1, t.nuts + 0.16 * (t.sp === 0 ? this.mast : 0.35));
      else t.nuts = Math.max(0, t.nuts - (p < 0.4 ? 0.03 : 0.004));
    }
    this.mushrooms(w);
    if (this.seeds.length && this.seeds[0].born < w.time - 9) this.seeds = this.seeds.filter((s) => s.born >= w.time - 9);
  }

  /** Dopo la pioggia d'autunno. Quasi tutti sono legati alle radici di un albero. */
  private mushrooms(w: World): void {
    const r = w.rng;
    for (const f of this.funghi) f.t++;
    if (this.funghi.length && this.funghi.some((f) => f.t > 75)) this.funghi = this.funghi.filter((f) => f.t <= 75);
    if (!(w.yearPhase > 0.4 && w.yearPhase < 0.76) || w.temp < 5 || w.rain <= 0 || this.funghi.length > perScala(w.scale, 160, 330, 480)) return;
    for (let i = 0; i < 9; i++) {
      const t = r.pick(w.trees);
      if (t.state === 'vivo' && t.s < 0.6) continue;
      const a = r.range(0, Math.PI * 2);
      const d = r.range(2.5, 8);
      const [x, y] = [t.x + Math.cos(a) * d, t.y + Math.sin(a) * d * 0.7];
      if (!w.inside(x, y, 9) || !w.firm(x, y)) continue;
      this.funghi.push({ x, y, sp: t.state !== 'vivo' ? 2 : t.sp === 2 || t.sp === 1 ? 1 : 0, t: r.int(0, 20), tree: t.id });
      w.noteOnce('funghi', YEAR, 'Dopo la pioggia spuntano i funghi. Sotto terra sono fili sottilissimi, intrecciati alle radici: danno acqua agli alberi e ricevono zucchero.', 'nota', { x, y });
    }
    if (r.chance(0.02)) {
      // Il cerchio delle streghe: un micelio che si allarga ogni anno.
      const [x, y] = w.dryPlace();
      if (w.shade[w.cell(x, y)] > 0.1 || w.terra.arid[w.cell(x, y)] > 0.4) return;
      const n = r.int(9, 15);
      const ray = r.range(4, 7);
      for (let i = 0; i < n; i++) this.funghi.push({ x: x + Math.cos((i / n) * 6.283) * ray, y: y + Math.sin((i / n) * 6.283) * ray * 0.8, sp: 3, t: 0, tree: 0 });
      w.noteOnce('cerchio', YEAR, 'Nel prato è comparso un cerchio delle streghe: è un solo fungo, che cresce in tondo sotto terra.', 'nota', { x, y });
    }
  }

  bush(id: number): Bush | undefined {
    // I numeri scendono di uno a ogni cespuglio nuovo, che va sempre in coda: si cerca a metà per volta.
    const { bushes } = this;
    let from = 0;
    let to = id < 0 ? bushes.length - 1 : -1;
    while (from <= to) {
      const k = (from + to) >> 1;
      const b = bushes[k];
      if (b.id === id) return b;
      if (b.id > id) from = k + 1;
      else to = k - 1;
    }
    return undefined;
  }

  nearest(x: number, y: number, r: number, ok: (b: Bush) => boolean): Bush | undefined {
    let best: Bush | undefined;
    for (const b of this.bushes) {
      const dx = b.x - x;
      if (dx > r || dx < -r) continue;
      const d = dist(dx, b.y - y);
      if (d >= r || !ok(b)) continue;
      r = d;
      best = b;
    }
    return best;
  }

  /** Un'ape senza fiori in vista prova i cespugli. Vero se ne ha trovato uno. */
  sip(w: World, a: Animal, sense: number, speed: number): boolean {
    let b = this.bush(a.target);
    if (!b || b.bloom < 0.3 || b.nectar < 0.05) {
      if ((w.tick + a.id) % 5) return false;
      b = this.nearest(a.x, a.y, sense, (o) => o.bloom > 0.35 && o.nectar > 0.2);
      if (!b) return false;
      a.target = b.id;
    }
    const h = BUSHES[b.sp].size * 0.5 * b.s;
    a.state = `vola verso ${BUSHES[b.sp].one}`;
    if (w.go(a, b.x + ((a.id % 7) - 3) * 0.5 * b.s, b.y + 0.4, h * (0.4 + (a.id % 5) * 0.12), speed) > 0.5) return true;
    a.state = 'raccoglie nettare';
    const got = Math.min(b.nectar, 0.4 * DT);
    b.nectar -= got;
    a.load = Math.min(1, a.load + got * 0.9);
    a.energy = Math.min(1, a.energy + got);
    b.set = Math.min(1, b.set + 0.09 * DT);
    return true;
  }

  /** Bacche mature nei dintorni: chi ha fame le mangia, e se ne porta via i semi. Vero se è occupato. */
  snack(w: World, a: Animal & { kind: Beast }, reach: number): boolean {
    const gain = BERRY[a.kind];
    if (!gain) return false;
    let b = a.perch < 0 ? this.bush(a.perch) : undefined;
    if (!b || b.fruit < 0.04 || b.ripe < 0.8) {
      if (a.perch < 0) a.perch = 0;
      if (w.yearPhase < 0.33 || (w.tick + a.id) % 12) return false;
      b = this.nearest(a.x, a.y, reach, (o) => o.fruit > 0.12 && o.ripe > 0.8 && w.steep(o.x, o.y) < 1.5 && w.mente.fear(w, a, o.x, o.y) < 0.6 / a.genes.bold);
      if (!b) return false;
      a.perch = b.id;
    }
    const f = BUSHES[b.sp];
    const bird = a.kind === 'corvo' || a.kind === 'cinciallegra' || a.kind === 'pettirosso' || a.kind === 'picchio';
    const side = ((a.id % 5) - 2) * 0.17 * f.size * b.s;
    // Chi mangia da terra si dispone tutto attorno al cespuglio, ognuno dal suo lato.
    const h = a.id * 2.4;
    const r = 0.35 * f.size * b.s + 1.2;
    const free = !bird && !w.isWater(b.x + Math.cos(h) * r, b.y + Math.sin(h) * r);
    const [bx, by] = free ? [b.x + Math.cos(h) * r, b.y + Math.sin(h) * r] : [b.x + side, b.y + (bird ? 0.3 : 1)];
    // Chi è già arrivato non si rimette in marcia.
    const stays = a.state.startsWith('mangia') && Math.hypot(bx - a.x, by - a.y) < 1.8;
    if (!stays && w.go(a, bx, by, bird ? f.size * 0.42 * b.s : 0, a.kind === 'orso' ? 4.5 : bird ? 10 : 4.4) > 1.2) {
      a.state = `va a cercare ${f.berry}`;
      return true;
    }
    a.moving = false;
    a.state = `mangia ${f.berry}`;
    if (free) a.dir = h + Math.PI;
    if ((w.tick + a.id) % 30 === 0) w.mente.remember(w, a, { of: 'cibo', what: 'bacche', x: b.x, y: b.y, force: 0.6 });
    const bite = Math.min(b.fruit, (a.kind === 'orso' ? 0.05 : a.kind === 'volpe' || a.kind === 'cinghiale' ? 0.03 : 0.012) * DT);
    b.fruit -= bite;
    a.energy = Math.min(1, a.energy + gain * DT);
    if (!a.seeds) a.seeds = { sp: b.sp, t: w.rng.range(18, 60) };
    if (a.energy >= 0.98) a.perch = 0;
    if (a.kind === 'volpe') w.noteOnce('volpe-more', YEAR, `La volpe ${a.name} si serve di ${f.berry}: in autunno la frutta è metà della sua dieta. I semi viaggeranno con lei.`, 'nota');
    return true;
  }

  /** I semi mangiati escono altrove, con un po' di concime. */
  carry(w: World, a: Animal): void {
    const s = a.seeds!;
    s.t -= DT;
    if (s.t > 0) return;
    a.seeds = null;
    if (!w.rng.chance(0.55)) return;
    const b = this.add(w, s.sp, a.x + w.rng.gauss() * 3, a.y + w.rng.gauss() * 2, a.name);
    if (!b) return;
    this.sown++;
    w.tell(a, `ha seminato ${BUSHES[s.sp].one} senza saperlo`);
    w.noteOnce(`semina-${s.sp}`, YEAR, `È spuntato ${BUSHES[s.sp].one}: ${a.name} ne aveva mangiato le bacche altrove, e ha lasciato qui i semi.`, 'nascita', b);
  }

  /** Un albero con ghiande o pigne a terra, nei dintorni. */
  nutTree(w: World, x: number, y: number, r: number, pines: boolean): Tree | undefined {
    let best: Tree | undefined;
    w.treesNear(x, y, r, (t, d) => {
      if (d >= r || t.nuts < 0.06 || (t.sp !== 0 && !pines)) return;
      r = d;
      best = t;
    });
    return best;
  }

  fly(w: World, x: number, y: number, tx: number, ty: number): void {
    if (this.seeds.length < 160) this.seeds.push({ x, y, tx, ty, born: w.time });
  }
}
