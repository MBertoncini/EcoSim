import { VERT, type Beast } from './species.ts';
import { DT, YEAR, dist, hidden, hueDist, mature, type Animal, type World } from './world.ts';

/** Nido, tana o covo. Resta finché qualcuno ci abita. */
export interface Den {
  id: number;
  kind: Beast;
  x: number;
  y: number;
  z: number;
  tree: number;
}

export const isBeast = (a: Animal): a is Animal & { kind: Beast } => a.kind in VERT;
/** Nutrito dai genitori, non esce ancora. */
export const dependent = (a: Animal): boolean => isBeast(a) && a.age < VERT[a.kind].wean;

const inWindow = (t: number, [from, to]: [number, number]): boolean => (from < to ? t >= from && t <= to : t >= from || t <= to);
const SLEEP = /^(dorme|cova|riposa)/;

const HOME: Record<Beast, { inside: string; back: string; sleep: string }> = {
  cinciallegra: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme nel cavo di un albero' },
  topo: { inside: 'nella tana', back: 'corre alla tana', sleep: 'dorme nella tana' },
  lepre: { inside: 'nel covo', back: 'torna al covo', sleep: 'riposa nel covo' },
  riccio: { inside: 'sotto le foglie', back: 'torna al suo mucchio di foglie', sleep: 'dorme sotto le foglie' },
  volpe: { inside: 'nella tana', back: 'torna alla tana', sleep: 'dorme nella tana' },
  allocco: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme su un ramo' },
};

/** Il comportamento dei vertebrati: casa, coppia, piccoli da nutrire, caccia e fuga. */
export class Fauna {
  dens: Den[] = [];
  arrivals = 0;
  private w: World;
  private denById = new Map<number, Den>();
  private kids = new Map<number, Animal[]>();
  private warm = new Set<number>();
  private hunters: Animal[] = [];
  private missing = new Map<string, number>();
  private numbers = new Map<Beast, number>();

  constructor(w: World) {
    this.w = w;
  }

  den(id: number): Den | undefined {
    return this.denById.get(id);
  }
  young(den: number): Animal[] {
    return this.kids.get(den) ?? [];
  }

  populate(): void {
    const start: [Beast, number][] = [['cinciallegra', 10], ['topo', 24], ['lepre', 8], ['riccio', 6], ['volpe', 2], ['allocco', 2]];
    for (const [kind, n] of start) {
      for (let i = 0; i < n; i++) {
        const a = this.arrive(kind, i % 2 === 0);
        a.age = VERT[kind].adult + this.w.rng.range(0, VERT[kind].life * 0.3);
      }
    }
  }

  private arrive(kind: Beast, female: boolean): Animal {
    const w = this.w;
    const t = w.rng.pick(w.trees);
    const [x, y] = kind === 'lepre' || kind === 'topo' ? w.dryPlace() : [t.x + 2, t.y + 1.5];
    const a = w.addAnimal(kind, x, y, w.freshGenes());
    a.female = female;
    w.rename(a);
    a.age = VERT[kind].adult;
    return a;
  }

  /** Conta piccoli e tane; se manca un sesso, prima o poi arriva qualcuno da fuori. */
  census(): void {
    const w = this.w;
    this.kids.clear();
    this.warm.clear();
    this.hunters = [];
    this.numbers.clear();
    const lived = new Set<number>();
    const sexes = new Set<string>();
    for (const a of w.animals) {
      if (a.dead) continue;
      if (a.kind === 'uovo') {
        if (!a.home) continue;
      } else if (!isBeast(a)) continue;
      if (a.home) lived.add(a.home);
      if (!isBeast(a) || dependent(a)) {
        const list = this.kids.get(a.home);
        if (list) list.push(a);
        else this.kids.set(a.home, [a]);
        continue;
      }
      if (a.state === 'cova') this.warm.add(a.home);
      if (a.kind === 'volpe' || a.kind === 'allocco') this.hunters.push(a);
      sexes.add(a.kind + a.female);
      this.numbers.set(a.kind, (this.numbers.get(a.kind) ?? 0) + 1);
    }
    if (this.dens.some((d) => !lived.has(d.id))) {
      this.dens = this.dens.filter((d) => lived.has(d.id));
      this.denById = new Map(this.dens.map((d) => [d.id, d]));
    }
    for (const kind of Object.keys(VERT) as Beast[]) {
      for (const female of [true, false]) {
        const key = kind + female;
        const t = sexes.has(key) ? 0 : (this.missing.get(key) ?? 0) + 1;
        this.missing.set(key, t);
        if (t < 70 || w.season === 3) continue;
        this.missing.set(key, 0);
        this.arrivals++;
        const a = this.arrive(kind, female);
        w.note(`Da oltre il bosco arriva ${VERT[kind].article}: ${a.name}, ${female ? 'femmina' : 'maschio'}.`, 'nascita');
      }
    }
  }

  isWarm(den: number): boolean {
    return this.warm.has(den);
  }

  // ------------------------------------------------------------------ casa

  private settle(a: Animal, kind: Beast): Den {
    const w = this.w;
    const r = w.rng;
    let x = a.x;
    let y = a.y;
    let z = 0;
    let tree = 0;
    const gap = VERT[kind].gap;
    const free = (px: number, py: number): boolean => !this.dens.some((d) => d.kind === kind && dist(d.x - px, d.y - py) < gap);
    if (kind === 'topo' || kind === 'lepre') {
      for (let i = 0; i < 20; i++) {
        const px = a.x + r.gauss() * 16;
        const py = a.y + r.gauss() * 12;
        if (w.inside(px, py, 10) && !w.isWater(px, py) && free(px, py)) {
          x = px;
          y = py;
          break;
        }
      }
    } else {
      let best = Infinity;
      for (const t of w.trees) {
        // Gli uccelli usano un cavo nel tronco, gli altri le radici.
        const d = dist(t.x - a.x, t.y - a.y) * r.range(0.8, 1.3) + (free(t.x, t.y) ? 0 : 1000);
        if (d >= best) continue;
        best = d;
        tree = t.id;
        const bird = VERT[kind].bird;
        x = t.x + (bird ? 0 : 3.2);
        y = t.y + (bird ? 0.2 : 1.4);
        z = bird ? (kind === 'allocco' ? 19 : 12) * t.s : 0;
      }
    }
    const den: Den = { id: w.newId(), kind, x, y, z, tree };
    this.dens.push(den);
    this.denById.set(den.id, den);
    a.home = den.id;
    return den;
  }

  private goHome(a: Animal & { kind: Beast }, label: string, speed = VERT[a.kind].walk * 1.3): boolean {
    const den = this.denById.get(a.home) ?? this.settle(a, a.kind);
    if (a.state === label) return true;
    if (!hidden(a)) a.state = HOME[a.kind].back;
    if (this.move(a, den.x, den.y, den.z, speed) > 1) return false;
    a.x = den.x;
    a.y = den.y;
    a.z = den.z;
    a.state = label;
    a.moving = false;
    return true;
  }

  /** In viaggio gli uccelli tengono quota, poi scendono sulla meta. */
  private move(a: Animal & { kind: Beast }, x: number, y: number, z: number, speed: number): number {
    const far = dist(x - a.x, y - a.y) > 9;
    return this.w.go(a, x, y, VERT[a.kind].bird && far ? Math.max(13, z) : z, speed);
  }

  // ------------------------------------------------------------- vita di uno

  update(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    if (a.age < v.wean) return this.child(a);
    const asleep = SLEEP.test(a.state);
    // Il riccio è l'unico che va in letargo: il corpo si raffredda e consuma pochissimo.
    if (v.hibernates && (w.yearPhase > 0.73 || w.yearPhase < 0.03)) {
      a.energy -= DT / (v.drain * 25);
      if (a.energy <= 0) return w.kill(a, 'fame');
      if (this.goHome(a, 'in letargo')) w.noteOnce('letargo', YEAR, `${a.name} il riccio si è chiuso a palla sotto le foglie: dormirà fino a primavera.`, 'stagione');
      return;
    }
    a.energy -= (DT / v.drain) * (asleep ? 0.35 : 1);
    if (a.energy <= 0) return w.kill(a, 'fame');

    if (this.escape(a)) return;

    if (a.cargo > 0) {
      const den = this.denById.get(a.home);
      const mouths = this.young(a.home).filter((k) => k.kind !== 'uovo' && !k.dead);
      if (!den || !mouths.length) {
        a.energy = Math.min(1, a.energy + a.cargo * v.meal);
        a.cargo = 0;
      } else {
        a.state = 'porta cibo ai piccoli';
        if (this.move(a, den.x, den.y, den.z, v.run * 0.85) < 1) {
          const k = mouths.reduce((p, q) => (q.energy < p.energy ? q : p));
          k.energy = Math.min(1, k.energy + a.cargo * 0.6);
          a.cargo = 0;
          a.state = 'esplora';
          a.timer = 0;
        }
        return;
      }
    }

    // Gravidanza, parto o deposizione.
    if (a.sire) {
      a.load = Math.min(1, a.load + DT / v.gestation);
      if (a.load >= 1) {
        if (this.goHome(a, HOME[a.kind].inside)) this.birth(a);
        return;
      }
    }

    const brood = a.home ? this.young(a.home) : [];
    if (v.bird && a.female && brood.some((k) => k.kind === 'uovo' && !k.dead)) {
      if (a.energy > (a.state === 'cova' ? 0.3 : 0.6)) {
        this.goHome(a, 'cova');
        return;
      }
    }

    const night = w.light < 0.35;
    const awake = v.night ? w.light < (a.kind === 'lepre' ? 0.92 : 0.7) : !night && w.rain <= 0.5;
    let hungriest = 1;
    for (const k of brood) if (k.kind !== 'uovo' && !k.dead) hungriest = Math.min(hungriest, k.energy);
    if (!v.carries && a.female && hungriest < (a.state === 'allatta' ? 0.92 : 0.6) && a.energy > 0.25) {
      if (this.goHome(a, 'allatta')) {
        for (const k of brood) k.energy = Math.min(1, k.energy + 0.09 * DT);
        a.energy -= 0.008 * DT * brood.length;
      }
      return;
    }
    if (!awake && a.energy > 0.22) {
      if (a.kind === 'allocco') return this.perch(a, HOME.allocco.sleep);
      this.goHome(a, HOME[a.kind].sleep);
      return;
    }
    if (hidden(a) || SLEEP.test(a.state)) {
      a.state = 'esplora';
      a.timer = 0;
    }
    const provide = v.carries && hungriest < 0.8 && a.energy > 0.4;
    if (provide || a.energy < 0.5) return this.forage(a, provide);
    // Nella stagione giusta l'amore viene prima della fame, se non è troppa.
    if (inWindow(w.yearPhase, v.breeds) && !brood.length && w.courtship(a, v.range, v.walk * 1.7)) return;
    if (a.energy < 0.75) return this.forage(a, false);
    this.idle(a);
  }

  private child(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    a.state = HOME[a.kind].inside;
    a.energy -= DT / (v.drain * 0.9);
    if (a.energy <= 0) return w.kill(a, 'fame');
    if (a.age + DT < v.wean) return;
    // Cresciuto: se il territorio è pieno parte, altrimenti resta.
    const n = this.numbers.get(a.kind) ?? 0;
    if (w.rng.chance(1 - 1 / (1 + (n / v.cap) ** 3))) {
      a.dead = true;
      a.state = 'partito';
      return;
    }
    a.home = 0;
    a.age = v.wean;
    a.energy = Math.max(a.energy, 0.7);
    a.state = 'esplora';
    a.cooldown = 20;
    w.noteOnce(`svezzati-${a.kind}`, YEAR, v.fledge, 'nascita');
  }

  private birth(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    a.load = 0;
    a.cooldown = v.wean + 40;
    if (v.bird) {
      const den = this.denById.get(a.home)!;
      const e = w.lay(a, den.x, den.y, den.z);
      e.home = den.id;
      this.kids.set(den.id, [...this.young(den.id), e]);
      w.noteOnce(`uova-${a.kind}`, YEAR, v.birthNote, 'nascita');
      return;
    }
    const dad = a.sire!;
    const n = w.rng.int(...v.litter);
    this.bear(a.kind, n, a, dad.genes, { mother: a.name, motherId: a.id, father: dad.name, fatherId: dad.id, gen: Math.max(a.gen, dad.gen) + 1, home: a.home });
    a.children += n;
    const p = w.animal(dad.id);
    if (p) p.children += n;
    a.sire = null;
    a.energy -= 0.12;
    w.noteOnce(`parto-${a.kind}`, YEAR, v.birthNote, 'nascita');
  }

  bear(kind: Beast, n: number, at: Animal, dad: Animal['genes'], from: Pick<Animal, 'mother' | 'motherId' | 'father' | 'fatherId' | 'gen' | 'home'>): void {
    const w = this.w;
    for (let i = 0; i < n; i++) {
      const k = w.addAnimal(kind, at.x, at.y, w.mixGenes(at.genes, dad));
      Object.assign(k, from);
      k.z = k.pz = at.z;
      k.energy = 0.8;
      k.state = HOME[kind].inside;
      const list = this.kids.get(k.home);
      if (list) list.push(k);
      else this.kids.set(k.home, [k]);
    }
    w.births += n;
  }

  /** Le coppie di uccelli e volpi restano insieme e allevano i piccoli in due. */
  mated(f: Animal, m: Animal): void {
    if (!isBeast(f) || !VERT[f.kind].carries) return;
    const den = this.denById.get(f.home) ?? this.settle(f, f.kind);
    m.home = den.id;
    f.load = 0;
  }

  // ------------------------------------------------------------------ fuga

  private escape(a: Animal & { kind: Beast }): boolean {
    if (a.kind !== 'topo' && a.kind !== 'lepre') return false;
    if (hidden(a)) {
      if (a.state !== 'trattiene il fiato nella tana') return false;
      a.timer -= DT;
      if (a.timer > 0) return true;
      a.state = 'esplora';
      return false;
    }
    const v = VERT[a.kind];
    let near = a.state === 'fugge' ? 24 : (a.kind === 'lepre' ? 11 : 6.5) * a.genes.sense;
    let foe: Animal | undefined;
    for (const b of this.hunters) {
      if (b.dead || hidden(b) || (b.kind === 'allocco' && (a.kind === 'lepre' || b.target !== a.id))) continue;
      const d = dist(b.x - a.x, b.y - a.y);
      if (d < near) {
        near = d;
        foe = b;
      }
    }
    if (!foe) return false;
    a.state = 'fugge';
    a.energy -= DT / 160;
    const den = this.denById.get(a.home);
    if (a.kind === 'topo' && den) {
      if (this.w.go(a, den.x, den.y, 0, v.run) < 1) {
        a.state = 'trattiene il fiato nella tana';
        a.timer = 7;
      }
      return true;
    }
    // La lepre corre a zigzag.
    const zig = Math.sin(this.w.time * 3 + a.id) * 0.9;
    const dir = Math.atan2(a.y - foe.y, a.x - foe.x) + zig;
    this.w.go(a, a.x + Math.cos(dir) * 9, a.y + Math.sin(dir) * 9, 0, v.run);
    return true;
  }

  // ------------------------------------------------------------------ cibo

  private gain(a: Animal & { kind: Beast }, amount: number, provide: boolean): void {
    if (provide) a.cargo = Math.min(1, amount * 2);
    else a.energy = Math.min(1, a.energy + amount);
  }

  private forage(a: Animal & { kind: Beast }, provide: boolean): void {
    const w = this.w;
    switch (a.kind) {
      case 'lepre':
      case 'topo':
        return this.graze(a);
      case 'riccio': {
        // Setaccia il terreno col naso: quasi tutto ciò che mangia non si vede.
        if ((w.tick + a.id) % 5 === 0) {
          let prey: Animal | undefined;
          w.around(a.x, a.y, 2.6, (b) => {
            if (!hidden(b) && b.z < 3 && RICCIO.has(b.kind)) prey = b;
          });
          if (prey && w.rng.chance(0.5)) {
            w.eat('riccio', prey, a);
            this.gain(a, prey.kind === 'rana' ? 0.4 : 0.14, false);
          }
        }
        a.state = 'fiuta tra l’erba';
        a.energy = Math.min(1, a.energy + 0.009 * DT);
        return w.wander(a, VERT.riccio.walk, 0);
      }
      default:
        return this.hunt(a, provide);
    }
  }

  private graze(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const mouse = a.kind === 'topo';
    let p = w.plant(a.target);
    if (!p) {
      // Il topo cerca corolle sfiorite, piene di semi; la lepre foglie, e trifoglio più di tutto.
      p = w.bestPlant(a, mouse ? 20 : 26, (o, d) =>
        mouse ? (o.size > 0.5 && o.bloom < 0.12 ? 1 / (3 + d) : 0) : o.size > 0.45 ? ((o.sp === 3 ? 3 : 1) * o.size) / (6 + d) : 0) ?? undefined;
      a.target = p ? p.id : 0;
      a.timer = 4;
    }
    if (!p) {
      a.state = mouse ? 'cerca ghiande e semi' : 'bruca l’erba';
      a.energy = Math.min(1, a.energy + 0.011 * DT);
      return w.wander(a, VERT[a.kind].walk * 0.7, 0);
    }
    if (w.go(a, p.x + 0.8, p.y + 0.4, 0, VERT[a.kind].walk) > 0.8) {
      a.state = mouse ? 'segue l’odore dei semi' : 'saltella verso una pianta';
      return;
    }
    a.moving = false;
    a.state = mouse ? 'sgranocchia semi' : 'bruca le foglie';
    a.energy = Math.min(1, a.energy + 0.06 * DT);
    a.timer -= DT;
    if (!mouse) {
      p.size = Math.max(0.15, p.size - 0.035 * DT);
      p.health -= 0.012 * DT;
    }
    if (a.timer > 0 && a.energy < 1) return;
    a.target = 0;
    a.tx = a.x;
    a.ty = a.y;
    if (mouse && w.rng.chance(0.06)) {
      // Una scorta dimenticata germoglia lontano dalla pianta madre.
      w.plantSeed(p, a.x + w.rng.gauss() * 8, a.y + w.rng.gauss() * 7);
    }
  }

  private hunt(a: Animal & { kind: Beast }, provide: boolean): void {
    const w = this.w;
    const v = VERT[a.kind];
    let prey = a.target ? w.animal(a.target) : undefined;
    if (prey && (prey.dead || hidden(prey))) prey = undefined;
    a.timer -= DT;
    if (prey && a.timer <= 0) {
      // Troppo lontana o troppo veloce: rinuncia e riprende fiato.
      prey = undefined;
      a.target = 0;
      a.timer = 3;
    }
    if (!prey && a.timer <= 0 && (w.tick + a.id) % 8 === 0) {
      let top = 0;
      w.around(a.x, a.y, v.sight * a.genes.sense, (b, d) => {
        if (hidden(b) || b === a) return;
        const s = this.appetite(a.kind, b) / (8 + d);
        if (s > top) {
          top = s;
          prey = b;
        }
      });
      const found = prey as Animal | undefined;
      if (found) {
        a.target = found.id;
        a.timer = a.kind === 'volpe' ? 11 : 9;
      }
    }
    if (!prey) {
      a.target = 0;
      if (a.kind === 'allocco') this.perch(a, 'ascolta il buio');
      else if (a.kind === 'cinciallegra') this.perch(a, 'cerca insetti tra i rami');
      else {
        a.state = 'segue una traccia';
        const t = a.timer;
        w.wander(a, v.walk, 0);
        a.timer = t;
      }
      // Bacche, lombrichi, bruchi dei rami: il cibo che la simulazione non mostra.
      a.energy = Math.min(1, a.energy + v.scraps * DT * (a.energy < 0.5 ? 1 : 0.4));
      if (provide && w.rng.chance(v.scraps * DT * 4)) a.cargo = 0.5;
      return;
    }
    const d0 = dist(prey.x - a.x, prey.y - a.y);
    const stalking = a.kind === 'volpe' && d0 > 10 && prey.state !== 'fugge';
    a.state = a.kind === 'volpe' ? (stalking ? 'si avvicina di soppiatto' : 'scatta') : a.kind === 'allocco' ? 'piomba in silenzio' : 'punta una preda';
    const d = w.go(a, prey.x, prey.y, VERT[a.kind].bird ? prey.z + (d0 > 8 ? 6 : 0.4) : 0, stalking ? v.walk * 0.9 : v.run);
    if (d > 1.3 || Math.abs(a.z - prey.z) > 3) return;
    a.target = 0;
    const fast = prey.kind === 'lepre' ? 0.45 : prey.kind === 'topo' ? 0.6 : prey.kind === 'farfalla' ? 0.65 : 0.85;
    if (w.rng.chance(clampP(fast * (1.6 - 0.6 * prey.genes.speed)))) {
      if (a.kind === 'cinciallegra' && prey.kind === 'farfalla') w.stirpe.taken(w, prey);
      w.eat(a.kind, prey, a);
      this.gain(a, MEAL[prey.kind] ?? 0.2, provide);
      a.timer = 2;
      if (prey.kind === 'lepre') w.noteOnce('lepre', YEAR / 2, `La volpe ${a.name} ha preso la lepre ${prey.name}.`, 'morte');
      if (prey.kind === 'topo') w.noteOnce(`topo-${a.kind}`, YEAR, a.kind === 'allocco' ? `Un’ombra senza rumore: l’allocco ${a.name} ha preso un topo.` : `La volpe ${a.name} ha preso un topo.`, 'morte');
    } else {
      a.state = 'manca la preda';
      a.timer = 4;
    }
  }

  /** Quanto una preda è invitante, e quanto si fa notare. */
  private appetite(kind: Beast, b: Animal): number {
    if (kind === 'cinciallegra') {
      if (b.kind === 'bruco') return 0.7 + b.load * 0.5;
      if (b.kind === 'crisalide') return this.w.season === 3 ? 0.4 : 0.15;
      if (b.kind === 'ragno') return 0.05;
      if (b.kind !== 'farfalla') return 0;
      // Vede meglio chi stona con i fiori: è la pressione che fa evolvere i colori delle ali.
      const h = this.w.localHue(b.x, b.y);
      return (0.1 + (h < 0 ? 0.5 : hueDist(h, b.genes.hue))) * b.genes.size * 1.5;
    }
    if (kind === 'allocco') return b.kind === 'topo' ? 1 : b.kind === 'rana' ? 0.35 : 0;
    if (kind === 'volpe') return b.kind === 'lepre' ? (mature(b) ? 0.8 : 1.4) : b.kind === 'topo' ? 0.8 : b.kind === 'rana' ? 0.3 : 0;
    return 0;
  }

  private perch(a: Animal & { kind: Beast }, label: string): void {
    const w = this.w;
    if (a.state === label) {
      a.stay -= DT;
      if (a.stay > 0) return;
      if (label === HOME.allocco.sleep) return;
      a.state = 'cambia posatoio';
      a.perch = 0;
    }
    let t = w.trees.find((o) => o.id === a.perch);
    if (!t) {
      let best = Infinity;
      for (const o of w.trees) {
        const d = Math.abs(dist(o.x - a.x, o.y - a.y) - 12) + w.rng.range(0, 45);
        if (d < best) {
          best = d;
          t = o;
        }
      }
      a.perch = t!.id;
    }
    const side = a.id % 2 ? 1 : -1;
    const z = (a.kind === 'allocco' ? 20 : 15 + (a.id % 7)) * t!.s;
    a.state = 'vola tra gli alberi';
    if (this.move(a, t!.x + side * (1.5 + (a.id % 5) * 1.6) * t!.s, t!.y + 1.2, z, VERT[a.kind].walk) < 0.8) {
      a.state = label;
      a.stay = w.rng.range(4, 10);
      a.moving = false;
    }
  }

  private idle(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if (VERT[a.kind].bird) return this.perch(a, a.kind === 'allocco' ? 'ascolta il buio' : w.season < 2 && !a.female ? 'canta' : 'si guarda intorno');
    a.stay -= DT;
    if (a.stay > 0) {
      a.state = a.kind === 'lepre' ? 'drizza le orecchie' : a.kind === 'volpe' ? 'annusa l’aria' : 'si ferma ad ascoltare';
      return;
    }
    if (a.stay < -6) a.stay = w.rng.range(2, 6);
    a.state = 'gironzola';
    // Non si allontana troppo da casa.
    const den = this.denById.get(a.home);
    if (den && dist(den.x - a.x, den.y - a.y) > VERT[a.kind].range * 0.6) {
      a.tx = den.x;
      a.ty = den.y;
      a.timer = 6;
    }
    w.wander(a, VERT[a.kind].walk, 0);
  }
}

const clampP = (p: number): number => Math.min(0.95, Math.max(0.05, p));
const RICCIO = new Set(['larva', 'bruco', 'formica', 'uovo', 'rana', 'coccinella']);
const MEAL: Partial<Record<Animal['kind'], number>> = { lepre: 0.9, topo: 0.42, rana: 0.25, bruco: 0.3, farfalla: 0.3, crisalide: 0.3, ragno: 0.2 };
