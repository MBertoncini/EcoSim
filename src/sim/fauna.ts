import { ANIMALS, VERT, type Beast } from './species.ts';
import { DT, H, YEAR, dist, hidden, hueDist, mature, type Animal, type Corpse, type Tree, type World } from './world.ts';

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
  capriolo: { inside: 'accucciato nel folto', back: 'torna nel folto', sleep: 'dorme nel folto' },
  lupo: { inside: 'nella tana', back: 'torna alla tana del branco', sleep: 'dorme nella tana' },
  orso: { inside: 'nella tana', back: 'torna alla tana', sleep: 'dorme nella tana' },
  corvo: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme su un ramo alto' },
  picchio: { inside: 'nel nido', back: 'torna al suo cavo', sleep: 'dorme nel cavo di un albero' },
  rondine: { inside: 'nel nido', back: 'torna al cunicolo nella riva', sleep: 'dorme in fondo al cunicolo' },
  cicogna: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme sul nido' },
  lucertola: { inside: 'sotto un sasso', back: 'corre al suo sasso', sleep: 'dorme sotto un sasso' },
  biscia: { inside: 'in un buco tra le radici', back: 'torna al suo buco', sleep: 'dorme tra le radici' },
};

/** Quanti ce ne sono quando il prato si sveglia. */
const START: Record<Beast, number> = { cinciallegra: 14, topo: 34, lepre: 12, riccio: 8, volpe: 4, allocco: 4, capriolo: 9, lupo: 3, orso: 2, corvo: 4, picchio: 6, rondine: 14, cicogna: 4, lucertola: 22, biscia: 8 };

/** Chi fa scappare chi, e da che distanza. Con `sly` solo chi è già stato puntato se ne accorge. */
const FOES: Partial<Record<Beast, { near: number; of: Beast[]; sly: Beast[] }>> = {
  topo: { near: 6.5, of: ['volpe', 'cicogna'], sly: ['allocco', 'biscia', 'corvo'] },
  lepre: { near: 11, of: ['volpe', 'lupo'], sly: [] },
  capriolo: { near: 14, of: ['lupo'], sly: [] },
  volpe: { near: 12, of: ['lupo'], sly: [] },
  lucertola: { near: 4, of: ['cicogna', 'volpe'], sly: ['biscia', 'corvo'] },
  biscia: { near: 6, of: ['cicogna'], sly: ['corvo'] },
};
const HUNTERS = new Set(Object.values(FOES).flatMap((f) => [...f.of, ...f.sly]));
/** Davanti a una carcassa mangia prima il più grosso. */
const RANK: Partial<Record<Beast, number>> = { orso: 3, lupo: 2, volpe: 1, corvo: 0 };
const REPTILE = new Set<Beast>(['lucertola', 'biscia']);

/** Probabilità di prendere una preda raggiunta. */
const CATCH: Partial<Record<Animal['kind'], number>> = { lepre: 0.45, topo: 0.6, farfalla: 0.65, capriolo: 0.3, lucertola: 0.55, biscia: 0.6, rana: 0.5 };
const LABEL: Partial<Record<Beast, string>> = {
  volpe: 'scatta', lupo: 'insegue con il branco', allocco: 'piomba in silenzio', rondine: 'caccia in volo', cicogna: 'affonda il becco', biscia: 'scivola verso una preda', lucertola: 'scatta su un insetto', corvo: 'plana su una preda',
};
const SEEK: Partial<Record<Beast, string>> = {
  volpe: 'segue una traccia', lupo: 'segue una traccia', cicogna: 'passeggia in cerca di rane', biscia: 'esplora la riva', lucertola: 'va a caccia di insetti',
};
const PERCH: Partial<Record<Beast, string>> = { allocco: 'ascolta il buio', cinciallegra: 'cerca insetti tra i rami', picchio: 'cerca larve sotto la corteccia', corvo: 'scruta il prato dall’alto' };
const IDLE: Partial<Record<Beast, string>> = {
  lepre: 'drizza le orecchie', volpe: 'annusa l’aria', capriolo: 'alza la testa e ascolta', lupo: 'annusa l’aria', orso: 'si gratta contro un tronco', cicogna: 'sta ferma su una zampa', lucertola: 'prende il sole', biscia: 'prende il sole',
};

/** Il comportamento dei vertebrati: casa, coppia, piccoli da nutrire, caccia e fuga. */
export class Fauna {
  dens: Den[] = [];
  arrivals = 0;
  outsiders = 0;
  /** Migratori in viaggio: torneranno in primavera. */
  away: Animal[] = [];
  /** Alberi dove un picchio ha scavato: i cavi servono poi ad altri. */
  holes = new Set<number>();
  private w: World;
  private denById = new Map<number, Den>();
  private kids = new Map<number, Animal[]>();
  private warm = new Set<number>();
  /** Nidi con un padre in forze: imbocca la femmina che cova. */
  private fathers = new Set<number>();
  private hunters: Animal[] = [];
  private missing = new Map<string, number>();
  private numbers = new Map<Beast, number>();
  private grown = new Map<Beast, Animal[]>();

  constructor(w: World) {
    this.w = w;
  }

  den(id: number): Den | undefined {
    return this.denById.get(id);
  }
  /** Dove sono tutti cugini, prima o poi un vagabondo arriva da lontano: basta lui a ridare forza ai geni. */
  private freshBlood(kind: Beast): void {
    const w = this.w;
    const all = this.others(kind);
    if (w.season > 1 || all.length < 2 || (VERT[kind].migrates && w.yearPhase < 0.08) || !w.rng.chance(0.004)) return;
    let sum = 0;
    for (const a of all) sum += a.inbred;
    if (sum / all.length < 0.1) return;
    this.outsiders++;
    const a = this.arrive(kind, w.rng.chance(0.5));
    w.note(`${a.name}, ${VERT[kind].article}, arriva da un altro territorio: porta geni nuovi dove ormai erano tutti parenti.`, 'nascita');
  }

  /** Chi non dipende più dai genitori, all'ultimo censimento. */
  others(kind: Beast): Animal[] {
    return this.grown.get(kind) ?? [];
  }
  young(den: number): Animal[] {
    return this.kids.get(den) ?? [];
  }

  populate(): void {
    for (const [kind, n] of Object.entries(START) as [Beast, number][]) {
      for (let i = 0; i < n; i++) {
        const a = this.arrive(kind, i % 2 === 0);
        a.age = VERT[kind].adult + this.w.rng.range(0, VERT[kind].life * 0.3);
      }
    }
  }

  private arrive(kind: Beast, female: boolean): Animal {
    const w = this.w;
    const t = w.rng.pick(w.trees);
    const wet = kind === 'biscia' || kind === 'rondine' || kind === 'cicogna';
    const [x, y] = wet ? w.shore() : kind === 'lepre' || kind === 'topo' || kind === 'lucertola' ? w.dryPlace() : [t.x + 2, t.y + 1.5];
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
    this.fathers.clear();
    this.hunters = [];
    this.numbers.clear();
    this.grown.clear();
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
      if (!a.female && a.home && a.energy > 0.35) this.fathers.add(a.home);
      if (HUNTERS.has(a.kind)) this.hunters.push(a);
      sexes.add(a.kind + a.female);
      const same = this.grown.get(a.kind);
      if (same) same.push(a);
      else this.grown.set(a.kind, [a]);
      this.numbers.set(a.kind, (this.numbers.get(a.kind) ?? 0) + 1);
    }
    for (const a of this.away) {
      // Il nido li aspetta.
      if (a.home) lived.add(a.home);
      sexes.add(a.kind + a.female);
    }
    if (this.dens.some((d) => !lived.has(d.id))) {
      this.dens = this.dens.filter((d) => lived.has(d.id));
      this.denById = new Map(this.dens.map((d) => [d.id, d]));
    }
    for (const kind of Object.keys(VERT) as Beast[]) {
      this.freshBlood(kind);
      for (const female of [true, false]) {
        const key = kind + female;
        const t = sexes.has(key) ? 0 : (this.missing.get(key) ?? 0) + 1;
        this.missing.set(key, t);
        if (t < 70 || w.season === 3 || (VERT[kind].migrates && (w.yearPhase < 0.08 || w.yearPhase > 0.45))) continue;
        this.missing.set(key, 0);
        this.arrivals++;
        const a = this.arrive(kind, female);
        w.note(`Da oltre il bosco arriva ${VERT[kind].article}: ${a.name}, ${female ? 'femmina' : 'maschio'}.`, 'nascita');
      }
    }
  }

  // ----------------------------------------------------------------- viaggi

  /** Vero se sta partendo: in autunno i migratori lasciano il prato. */
  private leave(a: Animal & { kind: Beast }, busy: boolean): boolean {
    const w = this.w;
    const day = 0.6 + ((a.id % 13) / 13) * 0.07;
    if (w.yearPhase < day || (busy && w.yearPhase < 0.72)) return false;
    a.state = 'parte verso sud';
    a.partner = 0;
    a.sire = null;
    a.load = a.cargo = 0;
    if (a.y < H - 8) {
      w.go(a, a.x + 6, H + 4, 26, VERT[a.kind].run);
      return true;
    }
    a.gone = true;
    a.state = 'in viaggio';
    a.stay = w.time;
    a.timer = (Math.floor(w.time / YEAR) + 1.035 + ((a.id % 17) / 17) * 0.035) * YEAR;
    this.away.push(a);
    w.noteOnce(`parte-${a.kind}`, YEAR / 2, a.kind === 'rondine' ? 'Le rondini partono: passeranno l’inverno in Africa, dove gli insetti volano ancora.' : 'Le cicogne salgono in cerchio nell’aria calda e prendono la via dell’Africa.', 'stagione');
    return true;
  }

  /** A ogni passo: chi è lontano torna, se il viaggio non se l'è portato via. */
  travel(): void {
    if (!this.away.length) return;
    const w = this.w;
    let done = false;
    for (const a of this.away) {
      if (w.time < a.timer) continue;
      done = true;
      a.gone = false;
      a.age += w.time - a.stay;
      a.px = a.x;
      a.y = a.py = H - 9;
      a.z = a.pz = 26;
      a.timer = a.stay = a.target = 0;
      a.energy = 0.75;
      if (a.age > a.maxAge || !w.rng.chance(0.84)) {
        a.state = 'disperso';
        w.stirpe.bury(a, w.time);
        w.noteOnce(`disperso-${a.kind}`, YEAR / 2, `${a.name} ${a.kind === 'rondine' ? 'la rondine' : 'la cicogna'} non è tornata dal viaggio.`, 'morte');
        a.gone = true;
        continue;
      }
      a.state = 'è appena tornata dal viaggio';
      w.welcome(a);
      w.noteOnce(`torna-${a.kind}`, YEAR / 2, a.kind === 'rondine' ? `È tornata la prima rondine: ${a.name}. Ha attraversato il Sahara per ritrovare la sua riva.` : `La cicogna ${a.name} è tornata dall’Africa al suo nido.`, 'nascita');
    }
    if (done) this.away = this.away.filter((a) => w.time < a.timer);
  }

  /** Un albero è caduto: chi ci abitava perde la casa, e chi non sa volare la vita. */
  fallen(tree: number): string {
    this.holes.delete(tree);
    const w = this.w;
    let lost = '';
    for (const d of this.dens) {
      if (d.tree !== tree || !VERT[d.kind].bird) continue;
      let young = 0;
      for (const k of this.young(d.id)) {
        if (k.dead) continue;
        young++;
        w.kill(k, 'caduto');
      }
      for (const list of [w.animals, this.away]) for (const a of list) if (a.home === d.id) a.home = 0;
      lost = `${d.kind === 'cinciallegra' || d.kind === 'picchio' ? 'il cavo' : 'il nido'} di ${VERT[d.kind].article}${young ? ', con i piccoli' : ''}`;
      d.tree = -1;
      this.denById.delete(d.id);
    }
    if (lost) this.dens = this.dens.filter((d) => d.tree >= 0);
    return lost;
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
    // I lupi vivono in branco: una tana sola per tutti.
    const pack = kind === 'lupo' ? this.dens.find((d) => d.kind === 'lupo') : undefined;
    if (pack) {
      a.home = pack.id;
      return pack;
    }
    if (kind === 'rondine') {
      // In colonia, nella riva scoscesa: vicini, ma ognuna col suo cunicolo.
      let best = Infinity;
      for (let i = 0; i < 26; i++) {
        const [px, py] = w.shore();
        if (w.pond[w.cell(px, py)] > 1.16 || w.isWater(px, py)) continue;
        let d = dist(px - a.x, py - a.y) * 0.3 + (free(px, py) ? 0 : 500);
        for (const o of this.dens) if (o.kind === 'rondine') d = Math.min(d, dist(o.x - px, o.y - py) * 0.3 + (free(px, py) ? 0 : 500));
        if (d >= best) continue;
        best = d;
        x = px;
        y = py;
        z = 0.8;
      }
    } else if (kind === 'topo' || kind === 'lepre' || kind === 'capriolo' || kind === 'lucertola') {
      for (let i = 0; i < 24; i++) {
        const px = a.x + r.gauss() * 16;
        const py = a.y + r.gauss() * 12;
        const dark = w.shade[w.cell(px, py)];
        // Il capriolo cerca l'ombra del folto, la lucertola un sasso al sole.
        if (i < 18 && ((kind === 'capriolo' && dark < 0.2) || (kind === 'lucertola' && dark > 0.2))) continue;
        if (w.inside(px, py, 10) && !w.isWater(px, py) && free(px, py)) {
          x = px;
          y = py;
          break;
        }
      }
    } else {
      let best = Infinity;
      for (const t of w.trees) {
        if (!w.sturdy(t)) continue;
        // Gli uccelli usano un cavo nel tronco o la cima, gli altri le radici.
        const d = dist(t.x - a.x, t.y - a.y) * r.range(0.8, 1.3) + (free(t.x, t.y) ? 0 : 1000) + this.unfit(kind, t);
        if (d >= best) continue;
        best = d;
        tree = t.id;
        const bird = VERT[kind].bird;
        x = t.x + (bird ? 0 : 3.2);
        y = t.y + (bird ? 0.2 : 1.4);
        z = bird ? NEST[kind]! * t.s : 0;
      }
      if (kind === 'picchio' && tree) this.holes.add(tree);
    }
    const den: Den = { id: w.newId(), kind, x, y, z, tree };
    this.dens.push(den);
    this.denById.set(den.id, den);
    a.home = den.id;
    return den;
  }

  /** Quanto un albero è inadatto a fare da casa. */
  private unfit(kind: Beast, t: Tree): number {
    const old = t.age / t.maxAge;
    switch (kind) {
      // Solo il picchio sa scavare, e nel legno vecchio o morto. Gli altri usano i suoi cavi o quelli delle vecchie piante.
      case 'picchio': return t.state === 'secco' ? 0 : old > 0.5 ? 25 : 90;
      case 'cinciallegra': return this.holes.has(t.id) ? 0 : old > 0.45 || t.state === 'secco' ? 20 : 130;
      case 'allocco': return t.s > 0.8 && (old > 0.5 || t.state === 'secco') ? 0 : 130;
      case 'corvo': return t.s > 0.85 ? 0 : 150;
      case 'cicogna': {
        const p = this.w.nearestPond(t.x, t.y);
        return (t.s > 0.85 && t.sp !== 2 ? 0 : 200) + dist(p.x - t.x, p.y - t.y) + this.w.shade[this.w.cell(t.x + 8, t.y)] * 40;
      }
      default: return 0;
    }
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
    if (a.tail < 1) a.tail = Math.min(1, a.tail + DT / 260);
    // In letargo il corpo si raffredda e consuma pochissimo.
    if (v.sleeps && inWindow(w.yearPhase, v.sleeps)) return this.hibernate(a);
    a.energy -= (DT / v.drain) * (asleep ? 0.35 : 1);
    if (a.energy <= 0) return w.kill(a, 'fame');

    if (this.escape(a)) return;
    if (v.migrates && this.leave(a, this.young(a.home).some((k) => !k.dead))) return;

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

    // Gravidanza, parto o deposizione. L'orsa aspetta il letargo.
    if (a.sire && a.kind !== 'orso') {
      a.load = Math.min(1, a.load + DT / v.gestation);
      if (a.load >= 1) {
        if (REPTILE.has(a.kind) || this.goHome(a, HOME[a.kind].inside)) this.birth(a);
        return;
      }
    }

    const brood = a.home ? this.young(a.home) : [];
    if (v.bird && a.female && brood.some((k) => k.kind === 'uovo' && !k.dead)) {
      const fed = this.fathers.has(a.home);
      if (a.energy > (a.state === 'cova' ? 0.3 : fed ? 0.42 : 0.6)) {
        if (this.goHome(a, 'cova') && fed) a.energy = Math.min(0.9, a.energy + 0.009 * DT);
        return;
      }
    }

    const night = w.light < 0.35;
    const awake = REPTILE.has(a.kind)
      ? !night && w.act > 0.3 && w.rain <= 0
      : v.night
        ? w.light < (a.kind === 'lepre' ? 0.92 : 0.7) || (a.kind === 'lupo' && a.energy < 0.45)
        : !night && w.rain <= (ANIMALS[a.kind].flies ? 0.5 : 99);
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
      // Chi cerca una compagna lontano non torna indietro ogni sera.
      const far = this.denById.get(a.home);
      if (!v.bird && !a.female && v.range >= 480 && !brood.length && far && dist(far.x - a.x, far.y - a.y) > 50 && inWindow(w.yearPhase, v.breeds)) {
        a.state = 'dorme all’aperto';
        return;
      }
      if (a.kind === 'allocco' || a.kind === 'corvo') return this.perch(a, HOME[a.kind].sleep);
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

  private hibernate(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    a.energy -= DT / (v.drain * 25);
    if (a.energy <= 0) return w.kill(a, 'fame');
    a.cargo = 0;
    if (!this.goHome(a, 'in letargo')) return;
    if (a.kind === 'orso') {
      // Partorisce nel sonno e allatta senza svegliarsi.
      for (const k of this.young(a.home)) k.energy = Math.min(1, k.energy + 0.02 * DT);
      if (a.sire) {
        a.load += DT / v.gestation;
        if (a.load >= 1) {
          this.birth(a);
          a.state = 'in letargo';
        }
      }
    }
    const what = { riccio: 'il riccio si è chiuso a palla sotto le foglie: dormirà', orso: 'l’orso è entrato nella tana: dormirà, leggero,', lucertola: '', biscia: '' }[a.kind as string];
    if (what) w.noteOnce(`letargo-${a.kind}`, YEAR, `${a.name} ${what} fino a primavera.`, 'stagione');
    else w.noteOnce('letargo-rettili', YEAR, 'Lucertole e bisce sono scese sotto terra: il loro corpo è freddo quanto il suolo.', 'stagione');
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
    if (REPTILE.has(a.kind)) {
      w.lay(a, a.x, a.y, 0);
      a.cooldown = a.kind === 'lucertola' ? 110 : 170;
      a.state = 'ha deposto le uova';
      w.noteOnce(`uova-${a.kind}`, YEAR, v.birthNote, 'nascita');
      return;
    }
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
      if (!w.heir(k, from.motherId, from.fatherId)) continue;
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
    const foes = FOES[a.kind];
    if (!foes) return false;
    if (hidden(a)) {
      if (a.state !== 'trattiene il fiato nella tana' && a.state !== HOME.lucertola.inside) return false;
      a.timer -= DT;
      if (a.timer > 0) return true;
      a.state = 'esplora';
      return false;
    }
    const v = VERT[a.kind];
    let near = a.state === 'fugge' ? foes.near * 1.7 + 6 : foes.near * a.genes.sense;
    let foe: Animal | undefined;
    for (const b of this.hunters) {
      const k = b.kind as Beast;
      if (b.dead || b.gone || hidden(b) || !(foes.of.includes(k) || (b.target === a.id && foes.sly.includes(k)))) continue;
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
    if (a.kind === 'biscia' && foe.kind === 'cicogna' && near < 3 && foe.target === a.id && w0(this.w, 0.35)) {
      // Pancia all'aria e lingua fuori: finge di essere morta.
      foe.target = 0;
      foe.timer = 12;
      a.state = 'si finge morta';
      this.w.noteOnce('finta', YEAR, `La biscia ${a.name} si è rovesciata a pancia in su, con la lingua fuori: si finge morta, e la cicogna ci è cascata.`, 'nota');
      return true;
    }
    if ((a.kind === 'topo' || a.kind === 'lucertola') && den && dist(den.x - a.x, den.y - a.y) < 40) {
      if (this.w.go(a, den.x, den.y, 0, v.run) < 1) {
        a.state = a.kind === 'topo' ? 'trattiene il fiato nella tana' : HOME.lucertola.inside;
        a.timer = 7;
      }
      return true;
    }
    // La lepre corre a zigzag, gli altri quasi dritti.
    const zig = Math.sin(this.w.time * 3 + a.id) * (a.kind === 'lepre' ? 0.9 : 0.3);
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
    if (a.kind in RANK && this.scavenge(a, provide)) return;
    switch (a.kind) {
      case 'lepre':
      case 'topo':
      case 'capriolo':
        return this.graze(a);
      case 'orso':
        return this.feast(a);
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

  /** Una carcassa sfama molti: prima i grossi, poi volpi e corvi. */
  private scavenge(a: Animal & { kind: Beast }, provide: boolean): boolean {
    const w = this.w;
    let c: Corpse | undefined;
    let near = a.kind === 'corvo' ? 260 : ANIMALS[a.kind].sense * 1.6;
    for (const o of w.corpses) {
      if (o.meat <= 0) continue;
      const d = dist(o.x - a.x, o.y - a.y);
      if (d < near) {
        near = d;
        c = o;
      }
    }
    if (!c) return false;
    const v = VERT[a.kind];
    const mine = RANK[a.kind]!;
    const boss = near < 14 && a.energy > 0.12 && this.hunters.concat(w.animals.filter((b) => b.kind === 'orso')).some((b) => !b.dead && b !== a && RANK[b.kind as Beast]! > mine && dist(b.x - c!.x, b.y - c!.y) < 5);
    const side = a.id % 2 ? 1 : -1;
    const off = boss ? 9 + (a.id % 3) * 2 : 1.6;
    if (this.move(a, c.x + side * off, c.y + (a.id % 3) - 0.6, 0, v.walk * 1.4) > 1) {
      a.state = a.kind === 'corvo' ? 'ha visto una carcassa' : 'fiuta una carcassa';
      return true;
    }
    a.moving = false;
    if (boss) {
      a.state = 'aspetta il suo turno';
      return true;
    }
    a.state = 'mangia una carcassa';
    const bite = 0.05 * DT;
    c.meat -= bite * (0.35 + v.mass * 0.25);
    if (!provide) a.energy = Math.min(1, a.energy + bite);
    else if ((a.stay = Math.max(0, a.stay) + bite) > 0.25) {
      a.cargo = 0.7;
      a.stay = 0;
    }
    if (a.kind === 'corvo') w.noteOnce('corvi', YEAR, 'I corvi hanno trovato una carcassa e chiamano gli altri: nulla va sprecato.', 'nota');
    return true;
  }
  /** L'orso mangia di tutto: bacche, radici, larve, e se trova un alveare anche miele. */
  private feast(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    const hive = w.season < 3 && a.energy < 0.6 ? w.nests.find((n) => n.type === 'alveare' && n.food > 22 && dist(n.x - a.x, n.y - a.y) < 70) : undefined;
    if (hive) {
      a.state = 'segue l’odore del miele';
      if (w.go(a, hive.x + 3, hive.y + 0.6, 0, v.walk) > 1) return;
      hive.food -= 9;
      a.energy = Math.min(1, a.energy + 0.45);
      a.state = 'ruba il miele';
      w.noteOnce('miele', YEAR / 2, `L’orso ${a.name} ha infilato la zampa in un alveare. Le api pungono, ma la pelliccia è spessa.`, 'pericolo');
      return;
    }
    a.state = w.season === 2 ? 'fa scorta di ghiande e bacche' : w.season === 0 ? 'scava radici e larve' : 'cerca bacche';
    a.energy = Math.min(1, a.energy + 0.0085 * DT);
    if ((w.tick + a.id) % 10 === 0) {
      let prey: Animal | undefined;
      w.around(a.x, a.y, 4, (b) => {
        if (!hidden(b) && (b.kind === 'rana' || b.kind === 'larva' || b.kind === 'topo')) prey = b;
      });
      if (prey && w.rng.chance(0.3)) {
        w.eat('orso', prey, a);
        this.gain(a, 0.08, false);
      }
    }
    w.wander(a, v.walk * 0.7, 0);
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
      if (mouse) this.bury(a);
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
    if (mouse) this.bury(a);
    if (a.timer > 0 && a.energy < 1) return;
    a.target = 0;
    a.tx = a.x;
    a.ty = a.y;
    if (mouse && w.rng.chance(0.06)) {
      // Una scorta dimenticata germoglia lontano dalla pianta madre.
      w.plantSeed(p, a.x + w.rng.gauss() * 8, a.y + w.rng.gauss() * 7);
    }
  }

  /** In autunno il topo nasconde ghiande lontano dalla quercia. Quelle che dimentica diventano alberi. */
  private bury(a: Animal): void {
    const w = this.w;
    if (w.yearPhase < 0.45 || w.yearPhase > 0.75 || !w.rng.chance(ACORN * DT)) return;
    if (!w.trees.some((t) => t.sp === 0 && t.state === 'vivo' && t.s > 0.6 && dist(t.x - a.x, t.y - a.y) < 45)) return;
    const [x, y] = [a.x + w.rng.gauss() * 16, a.y + w.rng.gauss() * 13];
    if (w.sprout(0, x, y)) a.state = 'seppellisce una ghianda';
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
        a.timer = a.kind === 'lupo' ? 26 : a.kind === 'volpe' ? 11 : 9;
      }
    }
    if (!prey) {
      a.target = 0;
      const spot = PERCH[a.kind];
      if (spot) this.perch(a, spot);
      else if (a.kind === 'rondine') this.swoop(a, 'caccia moscerini in volo');
      else {
        a.state = SEEK[a.kind]!;
        const t = a.timer;
        this.stroll(a);
        a.timer = t;
      }
      // Bacche, lombrichi, bruchi dei rami: il cibo che la simulazione non mostra.
      a.energy = Math.min(1, a.energy + v.scraps * DT * (a.energy < 0.5 ? 1 : 0.4) * (a.kind === 'picchio' && w.tree(a.perch)?.state === 'secco' ? 2 : 1));
      if (provide && w.rng.chance(v.scraps * DT * 4)) a.cargo = 0.5;
      return;
    }
    const d0 = dist(prey.x - a.x, prey.y - a.y);
    const cat = a.kind === 'volpe' || a.kind === 'lupo' || a.kind === 'biscia';
    const stalking = cat && d0 > (a.kind === 'lupo' ? 17 : a.kind === 'biscia' ? 3 : 10) && prey.state !== 'fugge';
    a.state = stalking ? 'si avvicina di soppiatto' : LABEL[a.kind] ?? 'punta una preda';
    const d = w.go(a, prey.x, prey.y, ANIMALS[a.kind].flies && (a.kind !== 'cicogna' || d0 > 14) ? prey.z + (d0 > 8 ? 6 : 0.4) : 0, stalking || a.kind === 'cicogna' ? v.walk * 0.9 : v.run);
    if (d > 1.3 || Math.abs(a.z - prey.z) > 3) return;
    a.target = 0;
    let fast = CATCH[prey.kind] ?? 0.85;
    // Il branco chiude la fuga: più lupi, più probabilità.
    if (a.kind === 'lupo') for (const b of this.hunters) if (b !== a && b.kind === 'lupo' && dist(b.x - prey.x, b.y - prey.y) < 18) fast += 0.2;
    if (prey.kind === 'lucertola' && prey.tail > 0.9 && w.rng.chance(0.55)) {
      prey.tail = 0;
      a.timer = 5;
      this.gain(a, 0.06, false);
      a.state = 'si ritrova in bocca solo una coda';
      w.noteOnce('coda', YEAR, `La lucertola ${prey.name} ha lasciato la coda ${KEEP[a.kind] ?? 'al predatore'} ed è scappata. Le ricrescerà.`, 'nota');
      return;
    }
    if (w.rng.chance(clampP(fast * (1.6 - 0.6 * prey.genes.speed)))) {
      if (a.kind === 'cinciallegra' && prey.kind === 'farfalla') w.stirpe.taken(w, prey);
      w.eat(a.kind, prey, a);
      if (prey.kind === 'capriolo') w.carcass(prey, 0.85);
      this.gain(a, MEAL[prey.kind] ?? 0.2, provide);
      a.timer = 2;
      if (prey.kind === 'capriolo') w.noteOnce('capriolo', YEAR / 3, `Il branco di ${a.name} ha preso il capriolo ${prey.name}. Dopo i lupi mangeranno volpi, corvi, insetti e terra.`, 'morte');
      if (prey.kind === 'lepre') w.noteOnce('lepre', YEAR / 2, `${a.kind === 'lupo' ? 'Il lupo' : 'La volpe'} ${a.name} ha preso la lepre ${prey.name}.`, 'morte');
      if (prey.kind === 'topo' && (a.kind === 'allocco' || a.kind === 'volpe')) w.noteOnce(`topo-${a.kind}`, YEAR, a.kind === 'allocco' ? `Un’ombra senza rumore: l’allocco ${a.name} ha preso un topo.` : `La volpe ${a.name} ha preso un topo.`, 'morte');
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
      return (0.1 + (h < 0 ? 0.5 : hueDist(h, b.genes.hue))) * b.genes.size * 1.1;
    }
    if (kind === 'allocco') return b.kind === 'topo' ? 1 : b.kind === 'rana' ? 0.15 : 0;
    if (kind === 'volpe') return b.kind === 'lepre' ? (mature(b) ? 0.8 : 1.4) : b.kind === 'topo' ? 0.8 : b.kind === 'rana' ? 0.3 : b.kind === 'lucertola' ? 0.2 : 0;
    switch (kind) {
      case 'lupo': return b.kind === 'capriolo' ? (this.chased(b) ? 5 : 2) * (mature(b) ? 1 : 1.5) : b.kind === 'lepre' ? 0.35 : 0;
      case 'corvo': return b.kind === 'lucertola' || b.kind === 'rana' ? 0.2 : b.kind === 'bruco' || b.kind === 'larva' ? 0.1 : b.kind === 'topo' ? 0.1 : 0;
      case 'picchio': return b.kind === 'larva' ? 0.1 : 0;
      case 'rondine': return b.z < 1.5 || !b.moving ? 0 : b.kind === 'vespa' ? 0.6 : b.kind === 'farfalla' || b.kind === 'fuco' ? 0.025 : b.kind === 'coccinella' ? 0.03 : b.kind === 'ape' ? 0.006 : 0;
      case 'cicogna': return b.kind === 'rana' ? 0.4 : b.kind === 'biscia' ? 0.6 : b.kind === 'topo' || b.kind === 'lucertola' ? 0.5 : b.kind === 'larva' || b.kind === 'bruco' ? 0.12 : 0;
      case 'lucertola': return b.z > 2.5 ? 0 : b.kind === 'formica' ? 0.25 : b.kind === 'ragno' || b.kind === 'bruco' || b.kind === 'larva' ? 0.2 : 0;
      case 'biscia': return b.kind === 'rana' ? 0.5 : b.kind === 'girino' ? 0.3 : b.kind === 'topo' || b.kind === 'lucertola' ? 0.3 : 0;
      default: return 0;
    }
  }
  private chased(b: Animal): boolean {
    return this.hunters.some((h) => h.kind === 'lupo' && h.target === b.id);
  }

  private perch(a: Animal & { kind: Beast }, label: string): void {
    const w = this.w;
    if (a.state === label) {
      a.stay -= DT;
      if (a.stay > 0) return;
      if (label === HOME.allocco.sleep || label === HOME.corvo.sleep) return;
      a.state = 'cambia posatoio';
      a.perch = 0;
    }
    let t = w.tree(a.perch);
    if (!t || !w.sturdy(t)) {
      let best = Infinity;
      for (const o of w.trees) {
        if (!w.sturdy(o)) continue;
        // Il legno morto è pieno di larve: il picchio lo cerca.
        const d = Math.abs(dist(o.x - a.x, o.y - a.y) - 12) + w.rng.range(0, 45) - (a.kind === 'picchio' && o.state === 'secco' ? 50 : 0);
        if (d < best) {
          best = d;
          t = o;
        }
      }
      if (!t || !w.sturdy(t)) return;
      a.perch = t.id;
    }
    const side = a.id % 2 ? 1 : -1;
    const pecker = a.kind === 'picchio';
    const z = (pecker ? 7 + (a.id % 9) : a.kind === 'allocco' ? 20 : a.kind === 'corvo' ? 31 : 15 + (a.id % 7)) * t.s;
    a.state = 'vola tra gli alberi';
    if (this.move(a, t.x + side * (pecker ? 1.5 : 1.5 + (a.id % 5) * 1.6) * t.s, t.y + 1.2, z, VERT[a.kind].walk) < 0.8) {
      a.state = label;
      a.stay = w.rng.range(4, 10);
      a.moving = false;
    }
  }

  /** Vola basso e a zigzag sopra il prato e sull'acqua. */
  private swoop(a: Animal & { kind: Beast }, label: string): void {
    const w = this.w;
    a.state = label;
    const t = a.timer;
    if ((w.tick + a.id) % 90 === 0 && w.rng.chance(0.6)) {
      const p = w.nearestPond(a.x, a.y);
      a.tx = p.x + w.rng.gauss() * p.rx;
      a.ty = p.y + w.rng.gauss() * p.ry;
    }
    a.timer = 1;
    w.wander(a, VERT[a.kind].walk, 6 + 4 * Math.sin(w.time * 0.9 + a.id));
    a.timer = t;
  }

  /** A zonzo, ma ognuno nel suo ambiente: biscia e cicogna non si allontanano dall'acqua. */
  private stroll(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if ((a.kind === 'biscia' || a.kind === 'cicogna') && dist(a.tx - a.x, a.ty - a.y) < 1.3) {
      [a.tx, a.ty] = w.rng.chance(a.kind === 'biscia' ? 0.3 : 0.1) ? w.water(a.x, a.y) : w.shore(a.x, a.y);
      a.timer = 12;
    }
    w.wander(a, VERT[a.kind].walk * (a.kind === 'cicogna' ? 0.7 : 1), 0);
  }

  private idle(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if (a.kind === 'rondine') return this.swoop(a, 'volteggia sull’acqua');
    if (a.kind === 'lupo' && a.stay > 0 && w.light < 0.25) {
      a.stay -= DT;
      a.state = 'ulula';
      w.noteOnce('ululato', YEAR, `${a.name} ulula, e dal buio il branco risponde.`, 'nota');
      return;
    }
    if (VERT[a.kind].bird && a.kind !== 'cicogna') {
      const sings = w.season < 2 && !a.female;
      return this.perch(a, a.kind === 'allocco' ? 'ascolta il buio' : a.kind === 'corvo' ? 'gracchia' : a.kind === 'picchio' && sings ? 'tambura sul tronco' : sings && a.kind === 'cinciallegra' ? 'canta' : 'si guarda intorno');
    }
    a.stay -= DT;
    if (a.stay > 0) {
      a.state = IDLE[a.kind] ?? 'si ferma ad ascoltare';
      return;
    }
    if (a.stay < -6) a.stay = REPTILE.has(a.kind) ? w.rng.range(12, 30) : w.rng.range(2, 6);
    a.state = 'gironzola';
    // Non si allontana troppo da casa.
    const den = this.denById.get(a.home);
    if (den && dist(den.x - a.x, den.y - a.y) > VERT[a.kind].range * 0.6) {
      a.tx = den.x;
      a.ty = den.y;
      a.timer = 6;
    }
    this.stroll(a);
  }
}

const w0 = (w: World, p: number): boolean => w.rng.chance(p);
/** Ghiande sepolte al secondo da ogni topo, in autunno. */
const ACORN = 0.018;
/** Altezza del nido, per un albero di grandezza 1. */
const NEST: Partial<Record<Beast, number>> = { cinciallegra: 12, allocco: 19, picchio: 15, corvo: 33, cicogna: 41 };
const KEEP: Partial<Record<Beast, string>> = { biscia: 'alla biscia', corvo: 'al corvo', cicogna: 'alla cicogna', volpe: 'alla volpe' };
const clampP = (p: number): number => Math.min(0.95, Math.max(0.05, p));
const RICCIO = new Set(['larva', 'bruco', 'formica', 'uovo', 'rana', 'coccinella']);
const MEAL: Partial<Record<Animal['kind'], number>> = { lepre: 0.9, topo: 0.42, rana: 0.25, bruco: 0.3, farfalla: 0.3, crisalide: 0.3, ragno: 0.2, capriolo: 0.5, girino: 0.15, larva: 0.12, formica: 0.06, coccinella: 0.12, vespa: 0.15, ape: 0.12, fuco: 0.14, lucertola: 0.3, biscia: 0.45 };
