import { Rng, hashCode, makeNoise } from './rng.ts';
import { ANIMALS, FLOWERS, SEASONS, makeName, type Kind } from './species.ts';

export const W = 200;
export const H = 130;
export const CELL = 2;
export const GW = W / CELL;
export const GH = H / CELL;
export const DT = 0.1;
export const DAY = 40;
export const SEASON = DAY * 3;
export const YEAR = SEASON * 4;

const BUCKET = 6;
const BW = Math.ceil(W / BUCKET);
const BH = Math.ceil(H / BUCKET);

export interface Genes {
  hue: number;
  size: number;
  speed: number;
  sense: number;
}

export interface Plant {
  id: number;
  sp: number;
  x: number;
  y: number;
  age: number;
  maxAge: number;
  /** Crescita 0..1. */
  size: number;
  health: number;
  bloom: number;
  nectar: number;
  aphids: number;
  /** Formiche che stanno proteggendo gli afidi di questa pianta. */
  guards: number;
  pollinated: boolean;
  hue: number;
  tall: number;
  gen: number;
  /** Tratti del polline ricevuto. */
  pollenHue: number;
  pollenTall: number;
  dead: boolean;
}

export interface Animal {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  dir: number;
  age: number;
  maxAge: number;
  energy: number;
  /** Avanzamento di stadio (bruco, crisalide), carico trasportato (ape, formica). */
  load: number;
  state: string;
  target: number;
  tx: number;
  ty: number;
  timer: number;
  cooldown: number;
  genes: Genes;
  female: boolean;
  mother: string;
  father: string;
  children: number;
  gen: number;
  name: string;
  home: number;
  moving: boolean;
  dead: boolean;
  pollen: { sp: number; hue: number; tall: number } | null;
}

export interface Nest {
  id: number;
  type: 'alveare' | 'formicaio';
  x: number;
  y: number;
  food: number;
  /** Ultima fonte di cibo segnalata: danza delle api, pista delle formiche. */
  tip: number;
  timer: number;
  genes: Genes;
  gen: number;
}

export interface Corpse {
  x: number;
  y: number;
  kind: Kind;
  t: number;
  taken: boolean;
}

export interface Spray {
  x: number;
  y: number;
  r: number;
  t: number;
}

export interface BirdStrike {
  t: number;
  x: number;
  y: number;
  dir: number;
  hit: boolean;
  target: number;
}

export type Tone = 'nota' | 'nascita' | 'morte' | 'pericolo' | 'stagione';

export interface DiaryEntry {
  time: number;
  text: string;
  tone: Tone;
}

export interface Counts {
  fiori: number;
  afidi: number;
  ape: number;
  bruco: number;
  crisalide: number;
  farfalla: number;
  coccinella: number;
  formica: number;
  ragno: number;
  vespa: number;
}

export const BIRD_TIME = 2.6;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hueMix = (a: number, b: number, k: number): number => {
  const d = ((b - a + 1.5) % 1) - 0.5;
  return (a + d * k + 1) % 1;
};
export const hueDist = (a: number, b: number): number => Math.abs(((a - b + 1.5) % 1) - 0.5) * 2;

export class World {
  readonly code: string;
  readonly rng: Rng;
  time = DAY * 1.27;
  tick = 0;
  /** Forma dello stagno: < 1 è acqua. */
  readonly pond = new Float32Array(GW * GH);
  readonly baseMoist = new Float32Array(GW * GH);
  readonly wet = new Float32Array(GW * GH);
  readonly soil = new Float32Array(GW * GH);
  plants: Plant[] = [];
  animals: Animal[] = [];
  nests: Nest[] = [];
  corpses: Corpse[] = [];
  sprays: Spray[] = [];
  bird: BirdStrike | null = null;
  diary: DiaryEntry[] = [];
  history: Counts[] = [];
  rain = 0;
  drought = 0;
  snow = 0;
  rescues = 0;
  births = 0;
  readonly pondX: number;
  readonly pondY: number;
  temp = 15;
  light = 1;
  /** Attività degli insetti, 0 = letargo. */
  act = 1;

  /** Frazione di piante con una colonia di afidi. */
  private infested = 0;
  private nextId = 1;
  private buckets: Plant[][] = Array.from({ length: BW * BH }, () => []);
  private plantById = new Map<number, Plant>();
  private animalById = new Map<number, Animal>();
  private absent: Partial<Record<Kind | 'afidi', number>> = {};
  private lastNote = new Map<string, number>();
  private birdTimer = 30;
  private rainTimer = 45;
  private seasonSeen = 0;
  private genSeen = 0;
  private hueStart = -1;

  constructor(code: string) {
    this.code = code;
    const seed = hashCode(code);
    this.rng = new Rng(seed);
    const r = this.rng;
    const n1 = makeNoise(seed);
    const n2 = makeNoise(seed ^ 0x5bd1e995);
    this.pondX = r.chance(0.5) ? r.range(52, 72) : r.range(128, 148);
    this.pondY = r.range(56, 82);
    const rx = r.range(22, 28);
    const ry = r.range(15, 20);
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < GW; i++) {
        const x = (i + 0.5) * CELL;
        const y = (j + 0.5) * CELL;
        const k = j * GW + i;
        const d = Math.hypot((x - this.pondX) / rx, (y - this.pondY) / ry) + (n1(x * 0.06, y * 0.06) - 0.5) * 0.9;
        this.pond[k] = d;
        const m = 0.22 + n1(x * 0.03 + 50, y * 0.03) * 0.5 + 0.5 * Math.exp(-Math.max(0, d - 1) * 2.2);
        this.baseMoist[k] = clamp(m, 0.05, 1);
        this.wet[k] = this.baseMoist[k];
        this.soil[k] = clamp(0.35 + n2(x * 0.045, y * 0.045) * 0.6, 0.2, 1);
      }
    }
    this.updateSky();
    this.populate();
    this.reindex();
    this.record();
    this.note('Si apre la tavola. È una mattina di primavera, il prato si sveglia.', 'stagione');
  }

  // ---------------------------------------------------------------- terreno

  cell(x: number, y: number): number {
    const i = clamp(Math.floor(x / CELL), 0, GW - 1);
    const j = clamp(Math.floor(y / CELL), 0, GH - 1);
    return j * GW + i;
  }
  isWater(x: number, y: number): boolean {
    return this.pond[this.cell(x, y)] < 1;
  }
  inside(x: number, y: number, m = 7): boolean {
    return x > m && y > m && x < W - m && y < H - m;
  }

  // ----------------------------------------------------------------- tempo

  get yearPhase(): number {
    return (this.time % YEAR) / YEAR;
  }
  get season(): number {
    return Math.floor(this.yearPhase * 4);
  }
  get year(): number {
    return Math.floor(this.time / YEAR) + 1;
  }
  get day(): number {
    return Math.floor(this.time / DAY) + 1;
  }
  /** Ora del giorno, 0..24. */
  get hour(): number {
    return ((this.time % DAY) / DAY) * 24;
  }

  private updateSky(): void {
    const sun = Math.sin(((this.hour - 6) / 12) * Math.PI);
    this.light = smooth(-0.12, 0.35, sun);
    const seasonal = 13 + 11 * Math.sin((this.yearPhase + 0.02) * Math.PI * 2 - 0.35);
    this.temp = seasonal + sun * 4 + (this.rain > 0 ? -3 : 0) + (this.drought > 0 ? 4 : 0);
    this.act = smooth(4, 12, this.temp);
  }

  // ---------------------------------------------------------- popolamento

  private freshGenes(hue = 0): Genes {
    const r = this.rng;
    return { hue, size: r.range(0.85, 1.15), speed: r.range(0.85, 1.15), sense: r.range(0.85, 1.15) };
  }

  private mixGenes(a: Genes, b: Genes): Genes {
    const r = this.rng;
    const mix = (p: number, q: number): number => clamp((r.chance(0.5) ? p : q) + r.gauss() * 0.045, 0.6, 1.6);
    return {
      hue: (hueMix(a.hue, b.hue, r.next()) + r.gauss() * 0.035 + 1) % 1,
      size: mix(a.size, b.size),
      speed: mix(a.speed, b.speed),
      sense: mix(a.sense, b.sense),
    };
  }

  private dryPlace(cx = W / 2, cy = H / 2, rx = W / 2 - 10, ry = H / 2 - 10): [number, number] {
    for (let i = 0; i < 60; i++) {
      const x = cx + this.rng.range(-rx, rx);
      const y = cy + this.rng.range(-ry, ry);
      if (this.inside(x, y, 9) && this.pond[this.cell(x, y)] > 1.12) return [x, y];
    }
    return [W / 2, 12];
  }

  private addPlant(sp: number, x: number, y: number, size: number, from?: Plant): Plant {
    const r = this.rng;
    const p: Plant = {
      id: this.nextId++,
      sp,
      x,
      y,
      age: 0,
      maxAge: YEAR * r.range(1.1, 2.6),
      size,
      health: 1,
      bloom: 0,
      nectar: 0,
      aphids: 0,
      guards: 0,
      pollinated: false,
      hue: from ? hueMix(from.hue, from.pollenHue, r.next()) + r.gauss() * 0.012 : FLOWERS[sp].hue + r.gauss() * 0.012,
      tall: clamp((from ? (from.tall + from.pollenTall) / 2 : 1) + r.gauss() * 0.06, 0.65, 1.45),
      gen: from ? from.gen + 1 : 1,
      pollenHue: 0,
      pollenTall: 1,
      dead: false,
    };
    p.hue = (p.hue + 1) % 1;
    p.pollenHue = p.hue;
    p.pollenTall = p.tall;
    this.plants.push(p);
    this.plantById.set(p.id, p);
    return p;
  }

  addAnimal(kind: Kind, x: number, y: number, genes: Genes, mum?: Animal, dad?: Animal): Animal {
    const r = this.rng;
    const id = this.nextId++;
    const female = kind === 'ape' || kind === 'formica' ? true : r.chance(0.5);
    const a: Animal = {
      id,
      kind,
      x,
      y,
      z: 0,
      px: x,
      py: y,
      pz: 0,
      dir: r.range(0, Math.PI * 2),
      age: 0,
      maxAge: ANIMALS[kind].life * r.range(0.8, 1.25),
      energy: 0.7,
      load: 0,
      state: 'esplora',
      target: 0,
      tx: x,
      ty: y,
      timer: 0,
      cooldown: r.range(5, 25),
      genes,
      female,
      mother: mum ? mum.name : '',
      father: dad ? dad.name : '',
      children: 0,
      gen: mum ? mum.gen + 1 : 1,
      name: makeName(id, female),
      home: 0,
      moving: false,
      dead: false,
      pollen: null,
    };
    this.animals.push(a);
    this.animalById.set(id, a);
    return a;
  }

  private addNest(type: Nest['type'], x: number, y: number, food: number, genes: Genes, gen = 1): Nest {
    const n: Nest = { id: this.nextId++, type, x, y, food, tip: 0, timer: 0, genes, gen };
    this.nests.push(n);
    return n;
  }

  private worker(n: Nest): Animal {
    const kind: Kind = n.type === 'alveare' ? 'ape' : 'formica';
    const a = this.addAnimal(kind, n.x, n.y, this.mixGenes(n.genes, n.genes));
    a.home = n.id;
    a.gen = n.gen;
    a.mother = 'la regina';
    return a;
  }

  private populate(): void {
    const r = this.rng;
    // I fiori nascono in macchie, come in un prato vero.
    for (let c = 0; c < 46; c++) {
      const [cx, cy] = this.dryPlace();
      let best = 0;
      let score = -9;
      const m = this.baseMoist[this.cell(cx, cy)];
      FLOWERS.forEach((f, i) => {
        const s = -Math.abs(f.moist - m) * 3 + r.range(0, 0.9);
        if (s > score) {
          score = s;
          best = i;
        }
      });
      const n = r.int(5, 11);
      for (let i = 0; i < n; i++) {
        const x = cx + r.gauss() * 5.5;
        const y = cy + r.gauss() * 4.5;
        if (this.canRoot(x, y, best)) {
          const p = this.addPlant(best, x, y, r.range(0.5, 1));
          p.age = r.range(0, p.maxAge * 0.6);
          p.bloom = this.bloomWindow(best) * 0.8;
          p.nectar = 0.5;
          if (r.chance(0.12)) p.aphids = r.range(3, 9);
          this.bucketOf(x, y).push(p);
        }
      }
    }
    const [hx, hy] = this.dryPlace(this.pondX > W / 2 ? 66 : 134, 48, 26, 20);
    const hive = this.addNest('alveare', hx, hy, 22, this.freshGenes());
    for (let i = 0; i < 18; i++) this.worker(hive);
    for (let i = 0; i < 2; i++) {
      const [ax, ay] = this.dryPlace();
      const nest = this.addNest('formicaio', ax, ay, 6, this.freshGenes());
      for (let k = 0; k < 11; k++) this.worker(nest);
    }
    this.settle('farfalla', 14);
    this.settle('coccinella', 12);
    this.settle('ragno', 7);
    for (const a of this.animals) a.age = r.range(0, a.maxAge * 0.5);
  }

  private settle(kind: Kind, n: number, x?: number, y?: number): void {
    const hue = this.rng.next();
    for (let i = 0; i < n; i++) {
      const [ax, ay] = x === undefined || y === undefined ? this.dryPlace() : [x + this.rng.gauss() * 2, y + this.rng.gauss() * 2];
      this.addAnimal(kind, ax, ay, this.freshGenes(kind === 'farfalla' ? (hue + this.rng.gauss() * 0.16 + 1) % 1 : 0));
    }
  }

  // ------------------------------------------------------- indice spaziale

  private bucketOf(x: number, y: number): Plant[] {
    return this.buckets[clamp(Math.floor(y / BUCKET), 0, BH - 1) * BW + clamp(Math.floor(x / BUCKET), 0, BW - 1)];
  }
  private reindex(): void {
    for (const b of this.buckets) b.length = 0;
    for (const p of this.plants) this.bucketOf(p.x, p.y).push(p);
  }

  /** Visita le piante entro un raggio. */
  near(x: number, y: number, r: number, fn: (p: Plant, d: number) => void): void {
    const x0 = Math.max(0, Math.floor((x - r) / BUCKET));
    const x1 = Math.min(BW - 1, Math.floor((x + r) / BUCKET));
    const y0 = Math.max(0, Math.floor((y - r) / BUCKET));
    const y1 = Math.min(BH - 1, Math.floor((y + r) / BUCKET));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        for (const p of this.buckets[j * BW + i]) {
          if (p.dead) continue;
          const d = Math.hypot(p.x - x, p.y - y);
          if (d <= r) fn(p, d);
        }
      }
    }
  }

  private bestPlant(a: Animal, r: number, score: (p: Plant, d: number) => number): Plant | null {
    let best: Plant | null = null;
    let top = 0;
    this.near(a.x, a.y, r, (p, d) => {
      const s = score(p, d);
      if (s > top) {
        top = s;
        best = p;
      }
    });
    return best;
  }

  plant(id: number): Plant | undefined {
    return this.plantById.get(id);
  }
  animal(id: number): Animal | undefined {
    return this.animalById.get(id);
  }
  nest(id: number): Nest | undefined {
    return this.nests.find((n) => n.id === id);
  }
  plantTop(p: Plant): number {
    return FLOWERS[p.sp].height * p.tall * (0.25 + 0.75 * p.size);
  }

  // ----------------------------------------------------------------- passo

  step(): void {
    this.tick++;
    this.time += DT;
    this.updateSky();
    this.updateWeather();
    // Le piante cambiano lentamente: se ne aggiorna un decimo per volta.
    const slot = this.tick % 10;
    for (let i = slot; i < this.plants.length; i += 10) this.updatePlant(this.plants[i], DT * 10);
    if (slot === 0) {
      this.sweepPlants();
      this.updateSoil();
      this.updateNests();
      this.updateSprays();
    }
    const n = this.animals.length;
    for (let i = 0; i < n; i++) this.updateAnimal(this.animals[i]);
    this.updateBird();
    if (this.animals.some((a) => a.dead)) {
      for (const a of this.animals) if (a.dead) this.animalById.delete(a.id);
      this.animals = this.animals.filter((a) => !a.dead);
    }
    for (const c of this.corpses) {
      c.t += DT;
      if (c.t > 45 && !c.taken) {
        c.taken = true;
        this.feedSoil(c.x, c.y, 0.12);
      }
    }
    if (this.corpses.length) this.corpses = this.corpses.filter((c) => !c.taken);
    if (this.tick % 40 === 0) this.census();
  }

  private updateWeather(): void {
    const r = this.rng;
    if (this.rain > 0) {
      this.rain -= DT;
      if (this.rain <= 0) this.note(this.season === 3 ? 'Smette di nevicare.' : 'Spiove. Il prato luccica.', 'nota');
    }
    if (this.drought > 0) {
      this.drought -= DT;
      if (this.drought <= 0) this.note('La siccità è finita, l’aria torna mite.', 'stagione');
    }
    this.rainTimer -= DT;
    if (this.rainTimer <= 0) {
      this.rainTimer = r.range(45, 110);
      if (this.drought <= 0) this.rain = r.range(10, 20);
    }
    const snowing = this.rain > 0 && this.temp < 4;
    this.snow = clamp(this.snow + (snowing ? 0.012 : this.temp > 3 ? -0.006 : -0.0004) * DT * 10, 0, 1);
  }

  private updateSoil(): void {
    const raining = this.rain > 0;
    const dry = this.drought > 0;
    for (let k = 0; k < this.wet.length; k++) {
      const goal = raining ? Math.min(1, this.baseMoist[k] + 0.4) : dry ? this.baseMoist[k] * 0.25 : this.baseMoist[k];
      this.wet[k] += (goal - this.wet[k]) * (raining ? 0.08 : dry ? 0.03 : 0.012);
      this.soil[k] += (0.55 - this.soil[k]) * 0.0009;
    }
  }

  private feedSoil(x: number, y: number, amount: number): void {
    const k = this.cell(x, y);
    this.soil[k] = Math.min(1, this.soil[k] + amount);
  }

  // ---------------------------------------------------------------- piante

  bloomWindow(sp: number): number {
    const [c, w] = FLOWERS[sp].bloom;
    return 1 - smooth(w * 0.7, w, Math.abs(this.yearPhase - c));
  }

  private canRoot(x: number, y: number, sp: number): boolean {
    if (!this.inside(x, y, 8)) return false;
    const d = this.pond[this.cell(x, y)];
    if (d < (sp === 4 ? 1.02 : 1.14)) return false;
    let crowd = 0;
    let kin = 0;
    let touching = false;
    this.near(x, y, 5.5, (o, dist) => {
      crowd++;
      if (o.sp === sp) kin++;
      if (dist < 1.5) touching = true;
    });
    // Troppi parenti vicini attirano gli stessi parassiti: è ciò che tiene vario il prato.
    if (touching || crowd > 4 || kin > 2) return false;
    return !this.nests.some((n) => Math.hypot(n.x - x, n.y - y) < 4.5);
  }

  private updatePlant(p: Plant, dt: number): void {
    if (p.dead) return;
    const r = this.rng;
    const f = FLOWERS[p.sp];
    const k = this.cell(p.x, p.y);
    const fit = clamp(1.25 - Math.abs(this.wet[k] - f.moist) * 2.1, 0, 1);
    const warm = smooth(3, 13, this.temp);
    const grow = this.light * warm * fit * smooth(0.05, 0.4, this.soil[k]);
    p.age += dt;
    p.size = clamp(p.size + grow * 0.022 * dt, 0.05, 1);
    // Il trifoglio fissa l'azoto: arricchisce il suolo invece di impoverirlo.
    this.soil[k] = clamp(this.soil[k] + (p.sp === 3 ? 0.0012 : -0.0011) * grow * dt, 0, 1);

    // Afidi: crescita logistica, più veloce se le formiche li proteggono.
    if (p.aphids > 0) {
      const cap = 3 + 13 * p.size;
      // Più colonie ci sono, più trovano nemici: parassitoidi, funghi, sirfidi.
      const rate = (0.036 - 0.055 * this.infested) * this.act * (p.guards > 0 ? 1.35 : 1);
      p.aphids += p.aphids * rate * (1 - p.aphids / cap) * dt;
      if (this.act < 0.2) p.aphids = Math.max(0.6, p.aphids * (1 - 0.018 * dt));
      if (p.aphids < 0.35 || (this.act < 0.2 && r.chance(0.0045 * dt))) p.aphids = 0;
      if (p.aphids > 7 && r.chance(0.011 * dt * this.act)) {
        const q = this.bestPlant({ x: p.x, y: p.y } as Animal, 16, (o) => (o.aphids === 0 && o.size > 0.3 ? r.next() : 0));
        if (q) q.aphids = 1.5;
      }
    }
    p.guards = Math.max(0, p.guards - dt * 0.5);

    p.health = clamp(p.health + (0.005 + 0.016 * grow - 0.00075 * p.aphids - (fit < 0.15 && warm > 0.3 ? 0.012 : 0)) * dt, 0, 1);

    const goal = p.size > 0.55 ? this.bloomWindow(p.sp) * smooth(0.15, 0.5, p.health) : 0;
    p.bloom += (goal - p.bloom) * 0.06 * dt;
    if (p.bloom > 0.4) p.nectar = Math.min(1, p.nectar + 0.03 * this.light * p.bloom * dt);
    else p.nectar *= 0.95;

    // Semi: molti se impollinata, pochissimi da sola.
    if (p.bloom > 0.5 && r.chance((p.pollinated ? 0.028 : 0.0022) * dt)) {
      const kid = p.pollinated ? p : { ...p, pollenHue: p.hue, pollenTall: p.tall };
      for (let i = 0; i < 2; i++) {
        const a = r.range(0, Math.PI * 2);
        const d = r.chance(0.12) ? r.range(12, 45) : r.range(2, 9);
        const x = p.x + Math.cos(a) * d;
        const y = p.y + Math.sin(a) * d * 0.8;
        if (this.canRoot(x, y, p.sp) && Math.abs(this.wet[this.cell(x, y)] - f.moist) < 0.42) {
          this.bucketOf(x, y).push(this.addPlant(p.sp, x, y, 0.08, kid));
        }
      }
      p.pollinated = false;
      p.pollenHue = p.hue;
      p.pollenTall = p.tall;
    }
    if (p.health <= 0 || p.age > p.maxAge) {
      p.dead = true;
      this.feedSoil(p.x, p.y, 0.25 * p.size);
    }
  }

  private sweepPlants(): void {
    if (this.plants.some((p) => p.dead)) {
      for (const p of this.plants) if (p.dead) this.plantById.delete(p.id);
      this.plants = this.plants.filter((p) => !p.dead);
    }
    let sick = 0;
    for (const p of this.plants) if (p.aphids > 1) sick++;
    this.infested = this.plants.length ? sick / this.plants.length : 0;
    this.reindex();
  }

  // ------------------------------------------------------------------ nidi

  private updateNests(): void {
    const r = this.rng;
    for (const n of this.nests) {
      const kind: Kind = n.type === 'alveare' ? 'ape' : 'formica';
      let size = 0;
      for (const a of this.animals) if (a.home === n.id) size++;
      n.food = Math.max(0, n.food - size * 0.0016 * (0.25 + 0.75 * this.act));
      n.timer -= 1;
      const cap = kind === 'ape' ? 30 : 20;
      if (n.timer <= 0 && this.act > 0.5 && size < cap && n.food > (kind === 'ape' ? 3 : 1)) {
        this.worker(n);
        n.food -= kind === 'ape' ? 0.75 : 0.5;
        n.timer = 3.2;
        // La regina viene sostituita di tanto in tanto: la colonia evolve lentamente.
        if (r.chance(0.04)) {
          n.genes = this.mixGenes(n.genes, n.genes);
          n.gen++;
        }
      }
      if (size === 0 && n.food < 1) {
        n.food = -1;
        this.note(kind === 'ape' ? 'Un alveare è rimasto muto: la colonia è crollata.' : 'Un formicaio è stato abbandonato.', 'morte');
      }
      if (kind === 'ape' && n.food > 34 && size > 24 && this.season < 2 && this.nests.filter((o) => o.type === 'alveare').length < 3) {
        const [x, y] = this.dryPlace(n.x, n.y, 55, 40);
        const far = this.nests.every((o) => Math.hypot(o.x - x, o.y - y) > 22);
        if (far) {
          const born = this.addNest('alveare', x, y, 13, this.mixGenes(n.genes, n.genes), n.gen + 1);
          n.food -= 15;
          let moved = 0;
          for (const a of this.animals) {
            if (a.home === n.id && moved < 12) {
              a.home = born.id;
              a.state = 'sciama';
              a.target = 0;
              moved++;
            }
          }
          this.note('Sciamatura! Mezza colonia parte con la vecchia regina e fonda un nuovo alveare.', 'nascita');
          break;
        }
      }
    }
    this.nests = this.nests.filter((n) => n.food >= 0);
  }

  private updateSprays(): void {
    for (const s of this.sprays) {
      s.t += 1;
      const power = 0.14 * (1 - s.t / 50);
      for (const a of this.animals) {
        if (Math.hypot(a.x - s.x, a.y - s.y) < s.r && this.rng.chance(power)) this.kill(a, 'veleno');
      }
      this.near(s.x, s.y, s.r, (p) => {
        p.aphids *= 1 - power * 1.4;
      });
    }
    this.sprays = this.sprays.filter((s) => s.t < 50);
  }

  // --------------------------------------------------------------- animali

  private kill(a: Animal, how: string): void {
    if (a.dead) return;
    a.dead = true;
    a.state = how;
    if (how !== 'predato' && a.kind !== 'crisalide') this.corpses.push({ x: a.x, y: a.y, kind: a.kind, t: 0, taken: false });
    if (a.kind === 'ragno') this.feedSoil(a.x, a.y, 0.05);
  }

  /** Muove verso un punto; restituisce la distanza rimasta. */
  private go(a: Animal, x: number, y: number, z: number, speed: number): number {
    const dx = x - a.x;
    const dy = y - a.y;
    const d = Math.hypot(dx, dy);
    const v = speed * a.genes.speed * DT;
    a.z += (z - a.z) * (d < 2 ? 0.3 : 0.08);
    if (d < 0.02) return d;
    let heading = Math.atan2(dy, dx);
    const flies = ANIMALS[a.kind].flies;
    if (d > 1.5) {
      const wob = a.kind === 'farfalla' ? 0.95 : flies ? 0.35 : 0.3;
      heading += Math.sin(this.time * (flies ? 5 : 2.4) + a.id * 1.7) * wob;
    }
    const m = Math.min(v, d);
    let nx = a.x + Math.cos(heading) * m;
    let ny = a.y + Math.sin(heading) * m;
    if (!flies && this.isWater(nx, ny)) {
      // Chi cammina costeggia lo stagno, sempre dallo stesso lato.
      heading = Math.atan2(a.y - this.pondY, a.x - this.pondX) + (a.id % 2 ? 1.45 : -1.45);
      nx = a.x + Math.cos(heading) * v;
      ny = a.y + Math.sin(heading) * v;
    }
    a.x = clamp(nx, 5, W - 5);
    a.y = clamp(ny, 5, H - 5);
    const turn = ((heading - a.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.dir += turn * 0.35;
    a.moving = true;
    return Math.hypot(x - a.x, y - a.y);
  }

  private wander(a: Animal, speed: number, z: number): void {
    a.timer -= DT;
    if (a.timer <= 0 || Math.hypot(a.tx - a.x, a.ty - a.y) < 1.2) {
      a.timer = this.rng.range(3, 8);
      const ang = a.dir + this.rng.gauss() * 1.1;
      const d = this.rng.range(8, 22);
      a.tx = a.x + Math.cos(ang) * d;
      a.ty = a.y + Math.sin(ang) * d;
      if (!this.inside(a.tx, a.ty, 10)) {
        a.tx = W / 2 + this.rng.range(-50, 50);
        a.ty = H / 2 + this.rng.range(-30, 30);
      }
    }
    this.go(a, a.tx, a.ty, z, speed);
  }

  /** Di notte, col freddo o con la pioggia ci si ripara su una pianta. */
  private shelter(a: Animal, label: string): void {
    if (a.state !== label) {
      a.state = label;
      const p = this.bestPlant(a, 14, (o, d) => (o.size > 0.4 ? 1 / (1 + d) : 0));
      a.target = p ? p.id : 0;
    }
    const p = this.plant(a.target);
    if (p) {
      const side = a.id % 2 ? 0.35 : -0.35;
      if (Math.hypot(p.x + side - a.x, p.y + 0.15 - a.y) > 0.1) this.go(a, p.x + side, p.y + 0.15, this.plantTop(p) * 0.6, ANIMALS[a.kind].speed * 0.6);
      else a.z += (this.plantTop(p) * 0.6 - a.z) * 0.1;
    } else a.z *= 0.95;
  }

  private findMate(a: Animal, r: number): Animal | null {
    let best: Animal | null = null;
    let bd = r;
    for (const b of this.animals) {
      if (b.kind !== a.kind || b.female === a.female || b.dead || b.cooldown > 0 || b.energy < 0.5) continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /** Quanti piccoli sopravvivono: meno, se la specie è già fitta nei dintorni. */
  private brood(n: number, kind: Kind, x: number, y: number, half: number): number {
    let near = 0;
    for (const b of this.animals) if (b.kind === kind && Math.hypot(b.x - x, b.y - y) < 24) near++;
    const p = 1 / (1 + (near / half) ** 1.5);
    let alive = 0;
    for (let i = 0; i < n; i++) if (this.rng.chance(p)) alive++;
    return alive;
  }

  private updateAnimal(a: Animal): void {
    if (a.dead) return;
    a.px = a.x;
    a.py = a.y;
    a.pz = a.z;
    a.moving = false;
    const info = ANIMALS[a.kind];
    const flyer = info.flies;
    const night = this.light < 0.25;
    const cold = this.act < 0.25;
    const resting = cold || (flyer && (night || (this.rain > 0 && a.kind !== 'vespa')));
    const pace = cold ? 0.06 : resting ? 0.3 : 1;
    a.age += DT * pace;
    a.cooldown = Math.max(0, a.cooldown - DT * pace);
    if (a.age > a.maxAge) {
      this.kill(a, 'vecchiaia');
      return;
    }
    if (cold && (a.kind === 'farfalla' || a.kind === 'coccinella' || a.kind === 'bruco') && this.rng.chance(0.0035 * DT)) {
      this.kill(a, 'gelo');
      return;
    }
    switch (a.kind) {
      case 'ape':
        this.bee(a, resting);
        break;
      case 'farfalla':
        this.butterfly(a, resting, cold, pace);
        break;
      case 'bruco':
        this.caterpillar(a, cold);
        break;
      case 'crisalide':
        this.chrysalis(a);
        break;
      case 'coccinella':
        this.ladybug(a, resting, cold, pace);
        break;
      case 'formica':
        this.ant(a, cold);
        break;
      case 'ragno':
        this.spider(a, cold, pace);
        break;
      case 'vespa':
        this.hornet(a, resting);
        break;
    }
  }

  private bee(a: Animal, resting: boolean): void {
    const speed = ANIMALS.ape.speed;
    const hive = this.nest(a.home);
    if (!hive) {
      a.energy -= DT / 40;
      a.state = 'senza alveare';
      if (a.energy <= 0) this.kill(a, 'fame');
      else this.wander(a, speed * 0.6, 3);
      return;
    }
    if (resting || a.load >= 1 || a.state === 'torna all’alveare' || a.state === 'sciama') {
      if (a.state !== 'sciama' && a.state !== 'nell’alveare') a.state = 'torna all’alveare';
      if (a.state === 'nell’alveare') {
        if (resting) return;
      } else if (this.go(a, hive.x, hive.y + 0.4, 2.2, speed) < 0.7) {
        hive.food = Math.min(46, hive.food + a.load * 0.55);
        // La danza: chi torna carica indica dove ha trovato da bere.
        if (a.load > 0.5 && a.target) hive.tip = a.target;
        a.load = 0;
        a.target = 0;
        a.state = resting ? 'nell’alveare' : 'esplora';
        a.timer = 0;
        return;
      } else return;
    }
    let p = this.plant(a.target);
    if (!p || p.bloom < 0.35 || (p.nectar < 0.08 && a.state === 'cerca nettare')) {
      const last = a.pollen?.sp ?? -1;
      p = this.bestPlant(a, ANIMALS.ape.sense * a.genes.sense, (o, d) => (o.bloom > 0.4 && o.nectar > 0.25 ? (o.nectar * (o.sp === last ? 2 : 1)) / (3 + d) : 0)) ?? undefined;
      a.target = p ? p.id : 0;
      if (p) a.state = 'cerca nettare';
    }
    if (!p) {
      const tip = this.plant(hive.tip);
      if (tip && tip.bloom > 0.4 && Math.hypot(tip.x - a.x, tip.y - a.y) > 8) {
        a.state = 'segue la danza';
        this.go(a, tip.x, tip.y, 5, speed);
      } else {
        a.state = 'esplora';
        this.wander(a, speed * 0.8, 5);
        a.energy -= DT / 60;
        if (a.energy < 0.2) {
          a.energy = 0.7;
          a.state = 'torna all’alveare';
        }
      }
      return;
    }
    const top = this.plantTop(p);
    if (this.go(a, p.x, p.y + 0.2, top + 0.25, speed) < 0.35) {
      a.state = 'raccoglie nettare';
      const sip = Math.min(p.nectar, 0.45 * DT);
      p.nectar -= sip;
      a.load = Math.min(1, a.load + sip * 0.9);
      a.energy = Math.min(1, a.energy + sip);
      if (p.nectar < 0.05) {
        this.pollinate(a, p);
        a.target = 0;
      } else if (a.load >= 1) this.pollinate(a, p);
    }
  }

  private pollinate(a: Animal, p: Plant): void {
    if (a.pollen && a.pollen.sp === p.sp) {
      p.pollinated = true;
      p.pollenHue = a.pollen.hue;
      p.pollenTall = a.pollen.tall;
    }
    a.pollen = { sp: p.sp, hue: p.hue, tall: p.tall };
  }

  private butterfly(a: Animal, resting: boolean, cold: boolean, pace: number): void {
    const speed = ANIMALS.farfalla.speed;
    a.energy -= (DT / 85) * pace * (0.5 + 0.5 * a.genes.size * a.genes.speed);
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (resting) return this.shelter(a, cold ? 'sverna' : 'dorme');
    if (a.energy > 0.62 && a.cooldown <= 0 && this.season < 3) {
      const mate = this.findMate(a, 40 * a.genes.sense);
      if (mate) {
        a.state = 'corteggia';
        if (this.go(a, mate.x, mate.y, mate.z + 0.5, speed) < 0.9) {
          const [mum, dad] = a.female ? [a, mate] : [mate, a];
          const leaf = this.bestPlant(mum, 12, (o, d) => (o.size > 0.4 ? o.health / (1 + d) : 0));
          if (leaf) {
            // Dove i bruchi sono fitti, le vespe parassitoidi ne trovano di più.
            const n = this.brood(this.rng.int(2, 4), 'bruco', leaf.x, leaf.y, 4);
            for (let i = 0; i < n; i++) {
              const kid = this.addAnimal('bruco', leaf.x + this.rng.gauss() * 0.4, leaf.y + 0.2, this.mixGenes(mum.genes, dad.genes), mum, dad);
              kid.gen = Math.max(mum.gen, dad.gen) + 1;
              kid.target = leaf.id;
            }
            mum.children += n;
            dad.children += n;
            this.births += n;
          }
          mum.energy -= 0.28;
          dad.energy -= 0.14;
          mum.cooldown = 38;
          dad.cooldown = 26;
        }
        return;
      }
    }
    let p = this.plant(a.target);
    if (!p || p.bloom < 0.35 || p.nectar < 0.06) {
      p = a.energy < 0.92 ? (this.bestPlant(a, ANIMALS.farfalla.sense * a.genes.sense, (o, d) => (o.bloom > 0.4 && o.nectar > 0.2 ? o.nectar / (4 + d) : 0)) ?? undefined) : undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'vola in cerca di fiori';
      return this.wander(a, speed * 0.85, 5.5);
    }
    a.state = 'vola verso un fiore';
    if (this.go(a, p.x, p.y + 0.2, this.plantTop(p) + 0.2, speed) < 0.35) {
      a.state = 'beve nettare';
      const sip = Math.min(p.nectar, 0.16 * DT);
      p.nectar -= sip;
      a.energy = Math.min(1, a.energy + sip * 0.85);
      if (p.nectar < 0.07 || a.energy >= 1) {
        this.pollinate(a, p);
        a.target = 0;
      }
    }
  }

  private caterpillar(a: Animal, cold: boolean): void {
    if (cold) return this.shelter(a, 'sverna sotto una foglia');
    a.energy -= DT / 70;
    if (a.energy <= 0) return this.kill(a, 'fame');
    let p = this.plant(a.target);
    if (!p || p.health < 0.22) {
      p = this.bestPlant(a, ANIMALS.bruco.sense, (o, d) => (o.health > 0.4 && o.size > 0.25 ? o.health / (1 + d) : 0)) ?? undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'cerca una pianta';
      return this.wander(a, 0.7, 0);
    }
    const h = this.plantTop(p) * (0.25 + 0.3 * ((a.id % 7) / 7));
    if (this.go(a, p.x + (a.id % 2 ? 0.2 : -0.2), p.y + 0.12, h, 0.8) < 0.4) {
      a.state = 'mastica foglie';
      p.health -= 0.0065 * DT;
      a.energy = Math.min(1, a.energy + 0.05 * DT);
      a.load += DT / 55;
      if (a.load >= 1) {
        a.kind = 'crisalide';
        a.state = 'si trasforma';
        a.load = 0;
        a.age = 0;
        a.maxAge = 99999;
      }
    } else a.state = 'striscia verso una foglia';
  }

  private chrysalis(a: Animal): void {
    const p = this.plant(a.target);
    if (!p) a.z *= 0.98;
    // Fuori stagione aspetta: sboccerà con il caldo.
    a.state = this.act > 0.5 && this.season < 3 ? 'si trasforma' : 'aspetta la primavera';
    if (this.act > 0.5 && this.season < 3) a.load += DT / 26;
    if (a.load >= 1) {
      a.kind = 'farfalla';
      a.state = 'spiega le ali';
      a.load = 0;
      a.age = 0;
      a.maxAge = ANIMALS.farfalla.life * this.rng.range(0.8, 1.25);
      a.energy = 0.65;
      a.cooldown = 12;
      a.target = 0;
    }
  }

  private ladybug(a: Animal, resting: boolean, cold: boolean, pace: number): void {
    const speed = ANIMALS.coccinella.speed;
    a.energy -= (DT / 95) * pace;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (resting) return this.shelter(a, cold ? 'sverna' : 'dorme');
    if (a.energy > 0.72 && a.cooldown <= 0 && this.season < 3) {
      const mate = this.findMate(a, 45 * a.genes.sense);
      if (mate) {
        a.state = 'cerca un compagno';
        if (this.go(a, mate.x, mate.y, mate.z, speed) < 0.6) {
          const [mum, dad] = a.female ? [a, mate] : [mate, a];
          // Le larve di coccinella affollate si mangiano tra loro.
          const n = this.brood(this.rng.int(2, 3), 'coccinella', mum.x, mum.y, 6);
          for (let i = 0; i < n; i++) {
            const kid = this.addAnimal('coccinella', mum.x, mum.y, this.mixGenes(mum.genes, dad.genes), mum, dad);
            kid.gen = Math.max(mum.gen, dad.gen) + 1;
            kid.energy = 0.5;
            kid.cooldown = 45;
          }
          mum.children += n;
          dad.children += n;
          this.births += n;
          mum.energy -= 0.3;
          dad.energy -= 0.15;
          mum.cooldown = 50;
          dad.cooldown = 35;
        }
        return;
      }
    }
    let p = this.plant(a.target);
    if (!p || p.aphids < 0.6) {
      p =
        a.energy < 0.9
          ? (this.bestPlant(a, ANIMALS.coccinella.sense * a.genes.sense, (o, d) => (o.aphids > 1.4 && (o.guards < 1 || a.energy < 0.3) ? Math.min(o.aphids, 9) / (4 + d) : 0)) ?? undefined)
          : undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'perlustra il prato';
      return this.wander(a, speed, 3);
    }
    a.state = 'punta gli afidi';
    if (this.go(a, p.x, p.y + 0.2, this.plantTop(p) * 0.55, speed) < 0.4) {
      if (p.guards > 1 && this.rng.chance(0.12 * DT)) {
        a.state = 'scacciata dalle formiche';
        a.target = 0;
        a.tx = a.x + this.rng.gauss() * 14;
        a.ty = a.y + this.rng.gauss() * 14;
        a.timer = 4;
        return;
      }
      a.state = 'divora afidi';
      const bite = Math.min(p.aphids, 0.42 * DT);
      p.aphids -= bite;
      a.energy = Math.min(1, a.energy + bite * 0.11);
      if (a.energy >= 1) a.target = 0;
    }
  }

  private ant(a: Animal, cold: boolean): void {
    const speed = ANIMALS.formica.speed;
    const nest = this.nest(a.home);
    if (!nest) {
      a.energy -= DT / 50;
      a.state = 'senza formicaio';
      if (a.energy <= 0) return this.kill(a, 'fame');
      return this.wander(a, speed * 0.7, 0);
    }
    if (cold || a.load >= 1) {
      if (a.state === 'nel formicaio' && cold) return;
      a.state = a.load >= 1 ? 'porta cibo a casa' : 'rientra nel formicaio';
      if (this.go(a, nest.x, nest.y + 0.3, 0, speed) < 0.6) {
        if (a.load >= 1) {
          nest.food = Math.min(24, nest.food + 0.3);
          if (a.target) nest.tip = a.target;
        }
        a.load = 0;
        a.state = cold ? 'nel formicaio' : 'esplora';
      }
      return;
    }
    // Pulizia: gli insetti morti diventano cibo e, alla fine, terra.
    if (!a.target) {
      for (const c of this.corpses) {
        if (!c.taken && Math.hypot(c.x - a.x, c.y - a.y) < ANIMALS.formica.sense) {
          a.state = 'recupera un insetto morto';
          if (this.go(a, c.x, c.y, 0, speed) < 0.5) {
            c.taken = true;
            a.load = 1;
            this.feedSoil(nest.x, nest.y, 0.06);
          }
          return;
        }
      }
    }
    let p = this.plant(a.target);
    if (!p || p.aphids < 1.5) {
      const tip = this.plant(nest.tip);
      p =
        (tip && tip.aphids > 2.5 && this.rng.chance(0.8) ? tip : null) ??
        this.bestPlant(a, ANIMALS.formica.sense * a.genes.sense, (o, d) => (o.aphids > 2.5 ? o.aphids / (4 + d) : 0)) ??
        undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'esplora';
      if (Math.hypot(a.x - nest.x, a.y - nest.y) > 38) {
        a.tx = nest.x;
        a.ty = nest.y;
        a.timer = 8;
      }
      return this.wander(a, speed * 0.8, 0);
    }
    a.state = 'segue la pista';
    const goalZ = Math.hypot(p.x - a.x, p.y - a.y) < 0.8 ? this.plantTop(p) * (0.3 + 0.25 * ((a.id % 5) / 5)) : 0;
    if (this.go(a, p.x + (a.id % 2 ? 0.15 : -0.15), p.y + 0.15, goalZ, speed) < 0.5) {
      a.state = 'munge gli afidi';
      p.guards = Math.min(4, p.guards + 0.12);
      a.load = Math.min(1, a.load + DT / 9);
    }
  }

  private spider(a: Animal, cold: boolean, pace: number): void {
    // Oltre alle prede grandi, la rete raccoglie sempre qualche moscerino.
    a.energy -= (DT / 330) * pace * a.genes.size;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (cold) {
      a.state = 'sverna';
      return;
    }
    if (a.state !== 'in agguato' && a.state !== 'avvolge la preda' && a.state !== 'sverna') {
      // Sceglie dove tessere: tra fiori frequentati e lontano dai rivali.
      if (!a.target) {
        const p = this.bestPlant(a, 26, (o) => {
          if (o.size < 0.5) return 0;
          for (const b of this.animals) if (b.kind === 'ragno' && b !== a && Math.hypot(b.x - o.x, b.y - o.y) < 17) return 0;
          return this.rng.next() + o.bloom;
        });
        if (!p) {
          a.state = 'cerca un posto';
          return this.wander(a, 1.6, 0);
        }
        a.target = p.id;
        a.tx = p.x + 1.3;
        a.ty = p.y + 0.3;
      }
      a.state = 'cerca un posto';
      if (this.go(a, a.tx, a.ty, 0, 1.8) < 0.4) {
        a.state = 'in agguato';
        a.timer = 60;
      }
      return;
    }
    a.z += (2.6 - a.z) * 0.05;
    a.timer -= DT * pace;
    if (a.state === 'sverna') a.state = 'in agguato';
    if (a.state === 'avvolge la preda') {
      a.energy = Math.min(1, a.energy + DT * 0.05);
      if (a.timer <= 0) {
        a.state = 'in agguato';
        a.timer = 60;
      }
      return;
    }
    if (a.energy < 0.85) {
      for (const b of this.animals) {
        if (b.dead || !b.moving || !ANIMALS[b.kind].flies || b.kind === 'vespa') continue;
        if (Math.abs(b.x - a.x) < 1.7 && Math.abs(b.y - a.y) < 1.5 && b.z < 6 && this.rng.chance((b.kind === 'coccinella' ? 0.12 : 0.42) * DT)) {
          this.kill(b, 'predato');
          a.state = 'avvolge la preda';
          a.timer = 6;
          return;
        }
      }
    }
    if (a.energy > 0.8 && a.cooldown <= 0 && this.season < 3 && this.act > 0.5) {
      const dad = this.animals.find((b) => b.kind === 'ragno' && b !== a && b.female !== a.female && !b.dead);
      const n = this.brood(3, 'ragno', a.x, a.y, 2);
      for (let i = 0; i < n; i++) {
        // I piccoli si lasciano trasportare dal vento appesi a un filo.
        const kid = this.addAnimal('ragno', clamp(a.x + this.rng.gauss() * 26, 8, W - 8), clamp(a.y + this.rng.gauss() * 20, 8, H - 8), this.mixGenes(a.genes, (dad ?? a).genes), a, dad);
        kid.energy = 0.55;
        kid.cooldown = 90;
      }
      a.children += n;
      this.births += n;
      a.energy -= 0.35;
      a.cooldown = 110;
    }
    if (a.timer <= 0 && a.energy < 0.45) {
      a.state = 'trasloca';
      a.target = 0;
      a.z = 0;
    }
  }

  private hornet(a: Animal, resting: boolean): void {
    if (this.season === 3 || this.temp < 6) return this.kill(a, 'freddo');
    a.energy -= DT / 75;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (resting) return this.shelter(a, 'dorme');
    let prey = this.animal(a.target);
    if (!prey || prey.dead || prey.state === 'nell’alveare') {
      let bd = 60;
      prey = undefined;
      for (const b of this.animals) {
        if ((b.kind !== 'ape' && b.kind !== 'farfalla') || b.state === 'nell’alveare') continue;
        const d = Math.hypot(b.x - a.x, b.y - a.y) * (b.kind === 'ape' ? 1 : 2);
        if (d < bd) {
          bd = d;
          prey = b;
        }
      }
      a.target = prey ? prey.id : 0;
    }
    if (!prey || a.energy > 0.95) {
      a.state = 'pattuglia';
      return this.wander(a, 5, 5);
    }
    a.state = prey.kind === 'ape' ? 'caccia un’ape' : 'caccia una farfalla';
    if (this.go(a, prey.x, prey.y, prey.z, ANIMALS.vespa.speed) < 0.7 && this.rng.chance(0.09)) {
      this.kill(prey, 'predato');
      a.energy = Math.min(1, a.energy + 0.35);
      a.target = 0;
      a.load++;
      if (a.load % 4 === 0 && this.count('vespa') < 12) {
        this.addAnimal('vespa', a.x, a.y, this.mixGenes(a.genes, a.genes), a).female = true;
        a.children++;
        this.births++;
      }
    }
  }

  // ---------------------------------------------------------------- uccello

  /** Colore medio dei fiori attorno a un punto, o -1 se non ce ne sono. */
  private localHue(x: number, y: number): number {
    let sx = 0;
    let sy = 0;
    this.near(x, y, 10, (p) => {
      if (p.bloom < 0.4) return;
      const w = FLOWERS[p.sp].sat;
      sx += Math.cos(p.hue * Math.PI * 2) * w;
      sy += Math.sin(p.hue * Math.PI * 2) * w;
    });
    return sx === 0 && sy === 0 ? -1 : (Math.atan2(sy, sx) / (Math.PI * 2) + 1) % 1;
  }

  /** La cinciallegra vede meglio chi stona con i fiori: è la pressione che fa evolvere i colori. */
  private updateBird(): void {
    if (this.bird) {
      const b = this.bird;
      b.t += DT;
      const prey = this.animal(b.target);
      if (!b.hit && b.t < BIRD_TIME / 2 && prey) {
        b.x = prey.x;
        b.y = prey.y;
      }
      if (!b.hit && b.t >= BIRD_TIME / 2) {
        b.hit = true;
        if (prey) this.kill(prey, 'predato');
      }
      if (b.t > BIRD_TIME) this.bird = null;
      return;
    }
    if (this.light < 0.4 || this.rain > 0) return;
    let prey = 0;
    for (const a of this.animals) if (a.kind === 'farfalla' || a.kind === 'bruco') prey++;
    this.birdTimer -= DT * Math.max(0, prey - 7) * 0.07;
    if (this.birdTimer > 0) return;
    this.birdTimer = this.rng.range(7, 13);
    let best: Animal | null = null;
    let top = -1;
    for (const a of this.animals) {
      if (a.kind !== 'farfalla' && a.kind !== 'bruco') continue;
      let seen = 0.35;
      if (a.kind === 'farfalla') {
        const h = this.localHue(a.x, a.y);
        seen = (0.08 + (h < 0 ? 0.5 : hueDist(h, a.genes.hue))) * a.genes.size;
      }
      const s = seen * this.rng.range(0.3, 1);
      if (s > top) {
        top = s;
        best = a;
      }
    }
    if (best) this.bird = { t: 0, x: best.x, y: best.y, dir: this.rng.chance(0.5) ? 1 : -1, hit: false, target: best.id };
  }

  // ---------------------------------------------------- censimento e diario

  count(kind: Kind): number {
    let n = 0;
    for (const a of this.animals) if (a.kind === kind) n++;
    return n;
  }

  counts(): Counts {
    const c: Counts = { fiori: this.plants.length, afidi: 0, ape: 0, bruco: 0, crisalide: 0, farfalla: 0, coccinella: 0, formica: 0, ragno: 0, vespa: 0 };
    for (const a of this.animals) c[a.kind]++;
    for (const p of this.plants) c.afidi += p.aphids;
    c.afidi = Math.round(c.afidi);
    return c;
  }

  private record(): Counts {
    const c = this.counts();
    this.history.push(c);
    if (this.history.length > 480) this.history.shift();
    return c;
  }

  note(text: string, tone: Tone): void {
    this.diary.push({ time: this.time, text, tone });
    if (this.diary.length > 120) this.diary.shift();
  }

  private noteOnce(key: string, every: number, text: string, tone: Tone): void {
    const last = this.lastNote.get(key);
    if (last !== undefined && this.time - last < every) return;
    this.lastNote.set(key, this.time);
    this.note(text, tone);
  }

  private census(): void {
    const c = this.record();
    const s = this.season;
    if (s !== this.seasonSeen) {
      this.seasonSeen = s;
      const lines = [
        `Primavera dell’anno ${this.year}. Chi ha superato l’inverno si rimette in volo.`,
        'Estate. Le notti si riempiono di lucciole.',
        'Autunno. Restano gli astri: è l’ultima dispensa prima del freddo.',
        'Inverno. Il prato trattiene il fiato sotto la brina.',
      ];
      this.note(lines[s], 'stagione');
      if (s === 0) this.seedBank();
    }
    // Un prato non è un'isola: se una specie manca a lungo, qualcuno arriva da fuori.
    const butterflies = c.farfalla + c.bruco + c.crisalide;
    this.rescue('farfalla', butterflies < 2, 'le farfalle');
    this.rescue('coccinella', c.coccinella < 2, 'le coccinelle');
    this.rescue('ragno', c.ragno < 1, 'i ragni');
    this.rescue('ape', !this.nests.some((n) => n.type === 'alveare'), 'le api');
    this.rescue('formica', !this.nests.some((n) => n.type === 'formicaio'), 'le formiche');
    this.rescue('afidi', c.afidi < 2, 'gli afidi');

    const past = this.history[Math.max(0, this.history.length - 11)];
    if (c.afidi > 1100 && c.afidi > past.afidi * 1.15) this.noteOnce('afidi+', YEAR / 2, 'Esplosione di afidi: gli steli ne sono coperti. Le coccinelle hanno di che festeggiare.', 'pericolo');
    if (c.coccinella > 30 && c.coccinella > past.coccinella * 1.4) this.noteOnce('cocc+', YEAR, 'Le coccinelle si moltiplicano, sazie di afidi.', 'nascita');
    if (c.farfalla > 26) this.noteOnce('farf+', YEAR, 'Il prato è pieno d’ali: è una grande annata per le farfalle.', 'nascita');
    if (past.ape > 14 && c.ape < past.ape * 0.55) this.noteOnce('api-', YEAR / 2, 'Le api calano in fretta. Senza di loro molti fiori non daranno semi.', 'morte');
    if (past.fiori > 80 && c.fiori < past.fiori * 0.75) this.noteOnce('fiori-', YEAR / 2, 'Il prato si dirada: i fiori muoiono più in fretta di quanto nascano.', 'morte');

    let gen = 0;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const a of this.animals) {
      if (a.kind !== 'farfalla') continue;
      gen = Math.max(gen, a.gen);
      sx += Math.cos(a.genes.hue * Math.PI * 2);
      sy += Math.sin(a.genes.hue * Math.PI * 2);
      n++;
    }
    if (n > 6) {
      const hue = (Math.atan2(sy, sx) / (Math.PI * 2) + 1) % 1;
      if (this.hueStart < 0) this.hueStart = hue;
      else if (hueDist(hue, this.hueStart) > 0.3) {
        this.note(`Le ali stanno cambiando colore: ora domina ${hueName(hue)}. Chi si confonde tra i fiori sfugge alla cinciallegra.`, 'nota');
        this.hueStart = hue;
      }
    }
    if (gen >= this.genSeen + 5) {
      this.genSeen = gen - (gen % 5);
      this.note(`È nata la ${this.genSeen}ª generazione di farfalle.`, 'nascita');
    }
  }

  /** I semi restano vivi nel terreno per anni: le specie rare rispuntano in primavera. */
  private seedBank(): void {
    FLOWERS.forEach((f, sp) => {
      let n = 0;
      for (const p of this.plants) if (p.sp === sp) n++;
      for (let i = 0; i < 400 && n < 16; i++) {
        const x = this.rng.range(10, W - 10);
        const y = this.rng.range(10, H - 10);
        if (Math.abs(this.baseMoist[this.cell(x, y)] - f.moist) < 0.16 && this.canRoot(x, y, sp)) {
          this.bucketOf(x, y).push(this.addPlant(sp, x, y, 0.3));
          n++;
        }
      }
    });
  }

  private rescue(key: Kind | 'afidi', missing: boolean, label: string): void {
    if (!missing) {
      this.absent[key] = 0;
      return;
    }
    const t = (this.absent[key] ?? 0) + 4;
    this.absent[key] = t;
    if (t === 4) this.noteOnce(`via-${key}`, 60, `Dal prato sono scomparse ${label}.`.replace('scomparse gli', 'scomparsi gli').replace('scomparse i ', 'scomparsi i '), 'morte');
    if (t < 50 || this.season === 3 || this.act < 0.6 || this.light < 0.5) return;
    this.absent[key] = 0;
    this.rescues++;
    if (key === 'ape' || key === 'formica') {
      const [x, y] = this.dryPlace();
      const n = this.addNest(key === 'ape' ? 'alveare' : 'formicaio', x, y, key === 'ape' ? 16 : 6, this.freshGenes());
      for (let i = 0; i < 12; i++) this.worker(n);
      this.note(key === 'ape' ? 'Uno sciame arrivato da lontano ha scelto questo prato.' : 'Una regina ha fondato un nuovo formicaio.', 'nascita');
    } else if (key === 'afidi') {
      for (let i = 0; i < 6 && this.plants.length; i++) this.rng.pick(this.plants).aphids = 3;
      this.note('Il vento ha portato afidi alati.', 'nota');
    } else {
      this.settle(key, key === 'ragno' ? 3 : 8);
      this.note(`Dal bosco vicino tornano ${label}.`, 'nascita');
    }
  }

  // ------------------------------------------------- interventi del giocatore

  makeRain(): void {
    this.drought = 0;
    this.rain = 18;
    this.rainTimer = 70;
    this.note(this.temp < 4 ? 'Hai chiamato la neve.' : 'Hai chiamato la pioggia.', 'nota');
  }
  makeDrought(): void {
    this.rain = 0;
    this.drought = 80;
    this.note('Hai chiuso il cielo: comincia la siccità.', 'pericolo');
  }
  sow(x: number, y: number): boolean {
    let n = 0;
    const sp = this.rng.int(0, FLOWERS.length - 1);
    for (let i = 0; i < 16; i++) {
      const px = x + this.rng.gauss() * 4;
      const py = y + this.rng.gauss() * 3.4;
      const kind = this.rng.chance(0.6) ? sp : this.rng.int(0, FLOWERS.length - 1);
      if (this.canRoot(px, py, kind)) {
        this.bucketOf(px, py).push(this.addPlant(kind, px, py, 0.12));
        n++;
      }
    }
    if (n) this.note(`Hai seminato ${n === 1 ? 'un fiore' : `${n} fiori`}.`, 'nascita');
    return n > 0;
  }
  release(kind: 'coccinella' | 'farfalla' | 'vespa', x: number, y: number): void {
    this.settle(kind, kind === 'vespa' ? 4 : 8, clamp(x, 8, W - 8), clamp(y, 8, H - 8));
    const text = {
      coccinella: 'Hai liberato otto coccinelle.',
      farfalla: 'Hai liberato otto farfalle di un nuovo colore.',
      vespa: 'È arrivata Vespa velutina. Caccia le api in volo, davanti all’alveare.',
    };
    this.note(text[kind], kind === 'vespa' ? 'pericolo' : 'nascita');
  }
  spray(x: number, y: number): void {
    this.sprays.push({ x, y, r: 17, t: 0 });
    this.note('Hai spruzzato un pesticida. Non distingue gli afidi da chi li mangia.', 'pericolo');
  }
}

export function hueName(h: number): string {
  const names: [number, string][] = [
    [0.04, 'il rosso'],
    [0.11, 'l’arancio'],
    [0.19, 'il giallo'],
    [0.44, 'il verde'],
    [0.54, 'il turchese'],
    [0.69, 'il blu'],
    [0.82, 'il viola'],
    [0.95, 'il rosa'],
    [1.01, 'il rosso'],
  ];
  return names.find(([m]) => h < m)![1];
}

export { SEASONS };
