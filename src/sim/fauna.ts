import { ANIMALS, VERT, type Beast } from './species.ts';
import { girth, isFish } from './pesci.ts';
import { DT, H, W, YEAR, dist, hidden, hueDist, mature, type Animal, type Corpse, type Tree, type World } from './world.ts';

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
  pipistrello: { inside: 'appeso nella grotta', back: 'torna alla grotta', sleep: 'dorme a testa in giù nella grotta' },
  camoscio: { inside: 'accucciato tra le rocce', back: 'risale verso le rocce', sleep: 'riposa su una cengia' },
  marmotta: { inside: 'nella tana', back: 'corre alla tana', sleep: 'dorme nella tana' },
  aquila: { inside: 'nel nido', back: 'torna alla parete', sleep: 'dorme sulla parete' },
  gruccione: { inside: 'nel nido', back: 'torna al cunicolo', sleep: 'dorme in fondo al cunicolo' },
  vipera: { inside: 'in una crepa tra i sassi', back: 'torna tra i suoi sassi', sleep: 'dorme tra i sassi' },
  scoiattolo: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme nel nido di rametti' },
};

/** Quanti ce ne sono quando il prato si sveglia. */
const START: Record<Beast, number> = { cinciallegra: 34, topo: 84, lepre: 30, riccio: 20, volpe: 9, allocco: 9, capriolo: 24, lupo: 6, orso: 4, corvo: 10, picchio: 14, rondine: 32, cicogna: 8, lucertola: 54, biscia: 18, pipistrello: 46, camoscio: 22, marmotta: 40, aquila: 5, gruccione: 22, vipera: 18, scoiattolo: 34 };
/** Chi è arrivato dopo gli altri: mancano nei prati salvati prima. */
export const NEWCOMERS: Beast[] = ['pipistrello', 'camoscio', 'marmotta', 'aquila', 'gruccione', 'vipera', 'scoiattolo'];

/** Chi fa scappare chi, e da che distanza. Con `sly` solo chi è già stato puntato se ne accorge. */
const FOES: Partial<Record<Beast, { near: number; of: Beast[]; sly: Beast[] }>> = {
  topo: { near: 6.5, of: ['volpe', 'cicogna'], sly: ['allocco', 'biscia', 'corvo', 'vipera'] },
  lepre: { near: 11, of: ['volpe', 'lupo'], sly: ['aquila'] },
  capriolo: { near: 14, of: ['lupo'], sly: [] },
  volpe: { near: 12, of: ['lupo'], sly: [] },
  lucertola: { near: 4, of: ['cicogna', 'volpe'], sly: ['biscia', 'corvo', 'vipera'] },
  biscia: { near: 6, of: ['cicogna'], sly: ['corvo'] },
  camoscio: { near: 17, of: ['lupo'], sly: ['aquila'] },
  marmotta: { near: 15, of: ['aquila', 'volpe', 'lupo'], sly: [] },
  vipera: { near: 5, of: ['cicogna'], sly: ['aquila', 'corvo'] },
  scoiattolo: { near: 7, of: ['volpe'], sly: ['aquila'] },
};
/** I mammiferi più grandi bevono ogni giorno; agli altri basta l'acqua del cibo e della rugiada. */
const DRINKERS = new Set<Beast>(['capriolo', 'lupo', 'orso', 'volpe']);
/** Chi preferisce una grotta alle radici di un albero. */
const CAVERS = new Set<Beast>(['orso', 'lupo', 'volpe']);
const HUNTERS = new Set(Object.values(FOES).flatMap((f) => [...f.of, ...f.sly]));
/** Davanti a una carcassa mangia prima il più grosso. */
const RANK: Partial<Record<Beast, number>> = { orso: 3, lupo: 2, aquila: 1.5, volpe: 1, corvo: 0 };
const REPTILE = new Set<Beast>(['lucertola', 'biscia', 'vipera']);
/** I viaggiatori: chi parte, chi torna, chi si perde. */
const VOYAGE: Partial<Record<Beast, { off: string; lost: string; back: (name: string) => string }>> = {
  rondine: { off: 'Le rondini partono: passeranno l’inverno in Africa, dove gli insetti volano ancora.', lost: 'la rondine', back: (n) => `È tornata la prima rondine: ${n}. Ha attraversato il Sahara per ritrovare la sua riva.` },
  cicogna: { off: 'Le cicogne salgono in cerchio nell’aria calda e prendono la via dell’Africa.', lost: 'la cicogna', back: (n) => `La cicogna ${n} è tornata dall’Africa al suo nido.` },
  gruccione: { off: 'I gruccioni si chiamano alti nel cielo e partono: li aspetta la savana.', lost: 'il gruccione', back: (n) => `I gruccioni sono tornati: ${n} è già davanti al suo cunicolo, nella terra arida.` },
};

/** Probabilità di prendere una preda raggiunta. */
const CATCH: Partial<Record<Animal['kind'], number>> = { lepre: 0.45, topo: 0.6, farfalla: 0.65, capriolo: 0.3, lucertola: 0.55, biscia: 0.6, rana: 0.5, scardola: 0.45, trota: 0.35, luccio: 0.25, libellula: 0.3, effimera: 0.8, marmotta: 0.42, camoscio: 0.28, scoiattolo: 0.4, vipera: 0.5, pipistrello: 0.35, cavalletta: 0.6 };
const LABEL: Partial<Record<Beast, string>> = {
  volpe: 'scatta', lupo: 'insegue con il branco', allocco: 'piomba in silenzio', rondine: 'caccia in volo', cicogna: 'affonda il becco', biscia: 'scivola verso una preda', lucertola: 'scatta su un insetto', corvo: 'plana su una preda',
  pipistrello: 'insegue l’eco di una preda', aquila: 'scende in picchiata', gruccione: 'caccia in volo', vipera: 'scatta e morde',
};
const SEEK: Partial<Record<Beast, string>> = {
  volpe: 'segue una traccia', lupo: 'segue una traccia', cicogna: 'passeggia in cerca di rane e pesci', biscia: 'esplora la riva', lucertola: 'va a caccia di insetti',
  vipera: 'striscia tra i sassi',
};
const PERCH: Partial<Record<Beast, string>> = { allocco: 'ascolta il buio', cinciallegra: 'cerca insetti tra i rami', picchio: 'cerca larve sotto la corteccia', corvo: 'scruta il prato dall’alto', gruccione: 'sta di vedetta su un ramo', scoiattolo: 'sgranocchia una pigna' };
const IDLE: Partial<Record<Beast, string>> = {
  lepre: 'drizza le orecchie', volpe: 'annusa l’aria', capriolo: 'alza la testa e ascolta', lupo: 'annusa l’aria', orso: 'si gratta contro un tronco', cicogna: 'sta ferma su una zampa', lucertola: 'prende il sole', biscia: 'prende il sole',
  camoscio: 'scruta la valle da una roccia', marmotta: 'fa la sentinella', vipera: 'prende il sole',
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
  /** L'ultimo fischio di una marmotta: dove e quando. */
  alarm = { x: 0, y: 0, t: -99 };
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

  populate(kinds = Object.keys(START) as Beast[]): void {
    for (const kind of kinds) {
      const n = START[kind];
      // Se è inverno i migratori sono già lontani: arriveranno in primavera, quando ne mancherà uno.
      if (VERT[kind].migrates && this.w.yearPhase > 0.55) continue;
      for (let i = 0; i < n; i++) {
        const a = this.arrive(kind, i % 2 === 0);
        a.age = VERT[kind].adult + this.w.rng.range(0, VERT[kind].life * 0.3);
      }
    }
  }

  private arrive(kind: Beast, female: boolean): Animal {
    const w = this.w;
    let t = w.rng.pick(w.trees);
    for (let i = 0; i < 12 && (!w.sturdy(t) || w.terra.heat[w.cell(t.x, t.y)] < -5); i++) t = w.rng.pick(w.trees);
    const wet = kind === 'biscia' || kind === 'rondine' || kind === 'cicogna';
    const [x, y] = this.habitat(kind) ?? (wet ? w.shore() : kind === 'lepre' || kind === 'topo' || kind === 'lucertola' ? w.dryPlace() : [t.x + 2, t.y + 1.5]);
    const a = w.addAnimal(kind, x, y, w.freshGenes(0, x, y));
    a.female = female;
    w.rename(a);
    a.age = VERT[kind].adult;
    return a;
  }

  /** Dove si stabilisce chi ha un ambiente tutto suo. */
  private habitat(kind: Beast, x?: number, y?: number, r = 200): [number, number] | null {
    const w = this.w;
    const { height, rock, arid } = w.terra;
    const { karst, sites } = w.acqua;
    if (kind === 'pipistrello') {
      const s = w.rng.pick(sites.filter((o) => o.kind === 'grotta'));
      return [s.x + w.rng.gauss(), s.y + 2];
    }
    const fit: Partial<Record<Beast, (k: number) => boolean>> = {
      camoscio: (k) => height[k] > 0.42 && height[k] < 0.82 && rock[k] > 0.1,
      marmotta: (k) => height[k] > 0.4 && height[k] < 0.64 && rock[k] < 0.3 && w.shade[k] < 0.4,
      aquila: (k) => height[k] > 0.62 && rock[k] > 0.5,
      gruccione: (k) => arid[k] > 0.6 && w.shade[k] < 0.3,
      vipera: (k) => (arid[k] > 0.5 || karst[k] > 0.6) && w.shade[k] < 0.3,
    };
    const ok = fit[kind];
    if (!ok) return null;
    let last: [number, number] | null = null;
    for (let i = 0; i < 400; i++) {
      const px = x === undefined ? w.rng.range(12, W - 12) : x + w.rng.gauss() * r;
      const py = y === undefined ? w.rng.range(12, H - 12) : y + w.rng.gauss() * r;
      if (!w.inside(px, py, 12) || !w.firm(px, py) || !ok(w.cell(px, py))) continue;
      last = [px, py];
      // La tana ha bisogno di spazio, il punto d'arrivo no.
      if (x === undefined || !this.dens.some((d) => d.kind === kind && dist(d.x - px, d.y - py) < VERT[kind].gap)) return last;
    }
    return last;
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
    w.noteOnce(`parte-${a.kind}`, YEAR / 2, VOYAGE[a.kind]!.off, 'stagione');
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
        w.noteOnce(`disperso-${a.kind}`, YEAR / 2, `Del viaggio non si è più saputo nulla: ${VOYAGE[a.kind as Beast]!.lost} ${a.name} non è tra chi è tornato.`, 'morte');
        a.gone = true;
        continue;
      }
      a.state = 'è appena tornata dal viaggio';
      w.welcome(a);
      w.noteOnce(`torna-${a.kind}`, YEAR / 2, VOYAGE[a.kind as Beast]!.back(a.name), 'nascita');
    }
    if (done) this.away = this.away.filter((a) => w.time < a.timer);
  }

  /** Un albero è caduto: chi ci abitava perde la casa, e chi non sa volare la vita. */
  fallen(tree: number): string {
    this.holes.delete(tree);
    const w = this.w;
    let lost = '';
    for (const d of this.dens) {
      if (d.tree !== tree || !(VERT[d.kind].bird || d.kind === 'scoiattolo')) continue;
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
    // I lupi vivono in branco: una tana sola per tutti, ma il territorio basta per due branchi.
    const packs = kind === 'lupo' ? this.dens.filter((d) => d.kind === 'lupo') : [];
    const near = packs.reduce<Den | undefined>((p, q) => (!p || dist(q.x - a.x, q.y - a.y) < dist(p.x - a.x, p.y - a.y) ? q : p), undefined);
    const pack = near && (packs.length > 1 || dist(near.x - a.x, near.y - a.y) < 420) ? near : undefined;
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
    } else if (kind === 'pipistrello') {
      // Tutti nella stessa grotta, ognuno appeso al suo posto.
      const s = w.acqua.sites.filter((o) => o.kind === 'grotta').reduce((p, q) => (dist(q.x - a.x, q.y - a.y) < dist(p.x - a.x, p.y - a.y) ? q : p));
      x = s.x + r.range(-1.6, 1.6);
      y = s.y + r.range(0, 1);
      z = 2.4;
    } else if (kind === 'gruccione' || kind === 'marmotta' || kind === 'camoscio' || kind === 'aquila' || kind === 'vipera') {
      // Gruccioni e marmotte si stabiliscono vicino ai loro simili, gli altri dove capita.
      const mates = kind === 'gruccione' || kind === 'marmotta' ? this.dens.filter((d) => d.kind === kind && (kind === 'gruccione' || dist(d.x - a.x, d.y - a.y) < 90)) : [];
      const by = mates.length ? r.pick(mates) : a;
      const spot = this.habitat(kind, by.x, by.y, mates.length ? 9 : kind === 'aquila' ? 160 : 40) ?? this.habitat(kind);
      if (spot) [x, y] = spot;
      z = kind === 'aquila' ? 7.5 : kind === 'gruccione' ? 0.5 : 0;
    } else if (kind === 'topo' || kind === 'lepre' || kind === 'capriolo' || kind === 'lucertola') {
      for (let i = 0; i < 24; i++) {
        const px = a.x + r.gauss() * 16;
        const py = a.y + r.gauss() * 12;
        const dark = w.shade[w.cell(px, py)];
        // Il capriolo cerca l'ombra del folto, la lucertola un sasso al sole.
        if (i < 18 && ((kind === 'capriolo' && dark < 0.2) || (kind === 'lucertola' && dark > 0.2))) continue;
        if (w.inside(px, py, 10) && w.firm(px, py) && free(px, py)) {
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
        const bird = VERT[kind].bird || kind === 'scoiattolo';
        x = t.x + (bird ? 0 : 3.2);
        y = t.y + (bird ? 0.2 : 1.4);
        z = bird ? NEST[kind]! * t.s : 0;
      }
      if (CAVERS.has(kind)) {
        for (const s of w.acqua.sites) {
          if (s.kind !== 'grotta' || this.dens.some((d) => d.kind !== 'pipistrello' && dist(d.x - s.x, d.y - s.y) < 4)) continue;
          const d = dist(s.x - a.x, s.y - a.y) * 0.35;
          if (d >= Math.max(best, 90)) continue;
          best = d;
          tree = 0;
          x = s.x;
          y = s.y + 1;
          w.noteOnce(`grotta-${kind}`, YEAR, `${a.name}, ${VERT[kind].article}, ha preso casa in una grotta: dentro la temperatura non cambia mai.`, 'nota');
        }
      }
      if (kind === 'picchio' && tree) this.holes.add(tree);
    }
    const den: Den = { id: w.newId(), kind, x, y, z, tree };
    this.dens.push(den);
    this.denById.set(den.id, den);
    a.home = den.id;
    return den;
  }

  /** Metà dei caprioli segue le stagioni: d'estate si stabilisce in quota, al fresco, e prima della neve torna a valle. */
  private transhume(a: Animal): void {
    const w = this.w;
    const den = this.denById.get(a.home);
    if (!den) return;
    const { height, rock } = w.terra;
    const up = w.yearPhase > 0.22 && w.yearPhase < 0.56;
    const now = height[w.cell(den.x, den.y)];
    if (up ? now > 0.2 : now < 0.16) return;
    let best = Infinity;
    let spot: [number, number] | undefined;
    for (let i = 0; i < 30; i++) {
      const x = a.x + w.rng.gauss() * 170;
      const y = a.y + w.rng.gauss() * 140;
      if (!w.inside(x, y, 12) || !w.firm(x, y)) continue;
      const k = w.cell(x, y);
      const d = dist(x - a.x, y - a.y);
      if (rock[k] > 0.3 || (up ? height[k] < 0.24 || height[k] > 0.52 : height[k] > 0.12) || d >= best) continue;
      best = d;
      spot = [x, y];
    }
    if (!spot) return;
    const fresh: Den = { id: w.newId(), kind: 'capriolo', x: spot[0], y: spot[1], z: 0, tree: 0 };
    this.dens.push(fresh);
    this.denById.set(fresh.id, fresh);
    a.home = fresh.id;
    w.noteOnce(up ? 'sale' : 'scende', YEAR / 2, up ? `Il capriolo ${a.name} lascia la valle: in quota l’erba è ancora tenera e l’aria fresca.` : `Il capriolo ${a.name} scende a valle, prima che la neve copra i pascoli.`, 'stagione');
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
      case 'scoiattolo': return (t.s > 0.7 ? 0 : 60) + (t.sp === 3 ? 200 : 0);
      default: return 0;
    }
  }

  private goHome(a: Animal & { kind: Beast }, label: string, speed = VERT[a.kind].walk * (a.kind === 'pipistrello' ? 1.8 : 1.3)): boolean {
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
    const d = dist(x - a.x, y - a.y);
    const far = d > 9;
    // Lo scoiattolo scende, attraversa di corsa e risale sul tronco.
    if (a.kind === 'scoiattolo') return this.w.go(a, x, y, d > 2.4 ? 0 : z, speed);
    if (a.kind === 'pipistrello' && far) z = Math.max(9, z);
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
    // I geni e il posto fissano il conto: in quota il gelo costa, nell'arido costa la sete.
    a.energy -= (DT / v.drain) * (asleep ? 0.35 : 1) * w.toll;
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
      // Il pipistrello si accoppia in autunno, ma la gravidanza comincia solo al risveglio.
      if (a.kind !== 'pipistrello' || (w.yearPhase > 0.05 && w.yearPhase < 0.45)) a.load = Math.min(1, a.load + DT / v.gestation);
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

    if (a.kind === 'capriolo' && a.id % 2 && !brood.length && (w.tick + a.id) % 50 === 0) this.transhume(a);
    const night = w.light < 0.35;
    const awake = REPTILE.has(a.kind)
      ? !night && w.here > 0.3 && w.rain <= 0
      : v.night
        ? w.light < (a.kind === 'lepre' ? 0.92 : a.kind !== 'pipistrello' ? 0.7 : w.hour < 12 ? 0.02 : 0.5) || (a.kind === 'lupo' && a.energy < 0.45)
          ? a.kind !== 'pipistrello' || w.rain <= 0.5
          : false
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
    if (DRINKERS.has(a.kind) && this.drink(a)) return;
    const provide = v.carries && hungriest < 0.8 && a.energy > 0.4;
    if (provide || a.energy < 0.5) return this.forage(a, provide);
    // Nella stagione giusta l'amore viene prima della fame, se non è troppa.
    if (inWindow(w.yearPhase, v.breeds) && !brood.length && w.courtship(a, v.range, v.walk * 1.7)) return;
    if (a.energy < 0.75) return this.forage(a, false);
    this.idle(a);
  }

  /** Vero se è occupato a bere o a raggiungere l'acqua. D'inverno basta la neve. */
  private drink(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if (a.state === 'beve') {
      a.timer -= DT;
      if (a.timer > 0) return true;
      a.thirst = 0;
      a.timer = 0;
      a.state = 'esplora';
      return false;
    }
    a.thirst = Math.min(1.3, a.thirst + (DT / 130) * (1 + Math.max(0, w.hereTemp - 18) * 0.06));
    if (a.thirst > 0.4 && w.snowAt(a.x, a.y) > 0.25) a.thirst = 0.1;
    if (a.thirst > 1) a.energy -= DT / 900;
    const label = 'va a bere';
    if (a.state !== label) {
      if (a.thirst < 0.8 || a.energy < 0.3) return false;
      a.state = label;
      [a.tx, a.ty] = w.drink(a.x, a.y);
    }
    const d = this.move(a, a.tx, a.ty, 0, VERT[a.kind].walk * 1.3);
    const dir = Math.atan2(a.ty - a.y, a.tx - a.x);
    if (d < 2 || w.isWater(a.x + Math.cos(dir) * 2.6, a.y + Math.sin(dir) * 2.6)) {
      a.state = 'beve';
      a.dir = dir;
      a.timer = 5;
      a.moving = false;
    }
    return true;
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
    const what = { riccio: 'il riccio si è chiuso a palla sotto le foglie: dormirà', orso: 'l’orso è entrato nella tana: dormirà, leggero,', marmotta: 'la marmotta ha tappato la tana con il fieno: con la famiglia dormirà', pipistrello: 'il pipistrello si è avvolto nelle ali, in fondo alla grotta: dormirà' }[a.kind as string];
    if (what) w.noteOnce(`letargo-${a.kind}`, YEAR, `${a.name} ${what} fino a primavera.`, 'stagione');
    else w.noteOnce('letargo-rettili', YEAR, 'Lucertole, bisce e vipere sono scese sotto terra: il loro corpo è freddo quanto il suolo.', 'stagione');
  }

  private child(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    a.state = HOME[a.kind].inside;
    a.energy -= (DT / (v.drain * 0.9)) * w.toll;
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
    if (a.kind === 'vipera') {
      const dad = a.sire!;
      const n = Math.round(w.rng.int(...v.litter) / (1 + ((this.numbers.get('vipera') ?? 0) / v.cap) ** 3));
      this.bear('vipera', n, a, dad.genes, { mother: a.name, motherId: a.id, father: dad.name, fatherId: dad.id, gen: Math.max(a.gen, dad.gen) + 1, home: 0 });
      a.children += n;
      a.sire = null;
      a.cooldown = 260;
      a.energy -= 0.15;
      a.state = 'ha partorito tra i sassi';
      w.noteOnce('parto-vipera', YEAR, v.birthNote, 'nascita');
      return;
    }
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
      if (!w.heir(k, from.motherId, from.fatherId, at.genes, dad)) continue;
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
    if (hidden(a) || a.state === UP) {
      if (a.state !== 'trattiene il fiato nella tana' && a.state !== HOME.lucertola.inside && a.state !== UP) return false;
      a.timer -= DT;
      if (a.timer > 0) return true;
      a.state = 'esplora';
      return false;
    }
    const v = VERT[a.kind];
    // Chi fa la sentinella vede arrivare il pericolo da più lontano.
    let near = a.state === 'fugge' ? foes.near * 1.7 + 6 : foes.near * a.genes.sense * (a.state === IDLE.marmotta ? 1.7 : 1);
    let foe: Animal | undefined;
    for (const b of this.hunters) {
      // Prima il conto più economico: quasi tutti i cacciatori sono lontani.
      const dx = b.x - a.x;
      if (dx > near || dx < -near) continue;
      const d = dist(dx, b.y - a.y);
      if (d >= near) continue;
      const k = b.kind as Beast;
      // Un'aquila posata non spaventa nessuno.
      if (b.dead || b.gone || (k === 'aquila' && !b.moving) || !(foes.of.includes(k) || (b.target === a.id && foes.sly.includes(k))) || hidden(b)) continue;
      near = d;
      foe = b;
    }
    const whistle = this.alarm;
    // Chi si è messo a correre al fischio non si ferma a metà strada.
    const warned = a.kind === 'marmotta' && !foe && a.home > 0 && this.w.time - whistle.t < (a.state === 'fugge' ? 10 : 2.5) && dist(whistle.x - a.x, whistle.y - a.y) < 50;
    if (!foe && !warned) return false;
    if (a.kind === 'marmotta' && foe && this.w.time - whistle.t > 3) {
      // Il fischio salva tutta la colonia, anche chi non ha visto niente.
      this.alarm = { x: a.x, y: a.y, t: this.w.time };
      this.w.noteOnce('fischio', YEAR, `Un fischio acuto: la marmotta ${a.name} ha visto ${VERT[foe.kind as Beast].article}. In un attimo il pascolo è vuoto.`, 'pericolo');
    }
    a.state = 'fugge';
    a.energy -= DT / 160;
    const den = this.denById.get(a.home);
    if (a.kind === 'biscia' && foe && foe.kind === 'cicogna' && near < 3 && foe.target === a.id && w0(this.w, 0.35)) {
      // Pancia all'aria e lingua fuori: finge di essere morta.
      foe.target = 0;
      foe.timer = 12;
      a.state = 'si finge morta';
      this.w.noteOnce('finta', YEAR, `La biscia ${a.name} si è rovesciata a pancia in su, con la lingua fuori: si finge morta, e la cicogna ci è cascata.`, 'nota');
      return true;
    }
    if ((a.kind === 'topo' || a.kind === 'lucertola' || a.kind === 'marmotta') && den && dist(den.x - a.x, den.y - a.y) < (warned ? 80 : 40)) {
      if (this.w.go(a, den.x, den.y, 0, v.run) < 1) {
        a.state = a.kind === 'lucertola' ? HOME.lucertola.inside : 'trattiene il fiato nella tana';
        a.timer = 7;
      }
      return true;
    }
    if (!foe) return false;
    if (a.kind === 'scoiattolo') {
      const t = this.w.nearestTree(a.x, a.y, 40);
      if (t) {
        if (this.move(a, t.x + (a.id % 2 ? 1.4 : -1.4), t.y + 0.8, 13 * t.s, v.run) < 0.8 && a.z > 4) {
          a.state = UP;
          a.timer = 6;
          a.moving = false;
        }
        return true;
      }
    }
    if (a.kind === 'camoscio') {
      // Fugge verso le pareti, dove i lupi non sanno seguirlo.
      const w = this.w;
      let top = -Infinity;
      let to = 0;
      for (let i = 0; i < 8; i++) {
        const h = (i / 8) * Math.PI * 2;
        const [x, y] = [a.x + Math.cos(h) * 16, a.y + Math.sin(h) * 16];
        if (!w.inside(x, y, 8)) continue;
        const s = w.terra.rock[w.cell(x, y)] * 1.6 + w.terra.height[w.cell(x, y)] * 1.2 + Math.cos(h - Math.atan2(a.y - foe.y, a.x - foe.x));
        if (s <= top) continue;
        top = s;
        to = h;
      }
      if (w.terra.rock[w.cell(a.x, a.y)] > CLIFF && near > 5) {
        a.state = 'al sicuro sulla parete';
        w.noteOnce('parete', YEAR, `Il camoscio ${a.name} è salito sulla roccia nuda, e il lupo si è fermato sotto.`, 'nota');
        return true;
      }
      w.go(a, a.x + Math.cos(to) * 9, a.y + Math.sin(to) * 9, 0, v.run);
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
      case 'camoscio':
      case 'marmotta':
        return this.graze(a);
      case 'orso':
        return this.feast(a);
      case 'riccio': {
        // Setaccia il terreno col naso: quasi tutto ciò che mangia non si vede.
        if ((w.tick + a.id) % 5 === 0) {
          let prey: Animal | undefined;
          w.around(a.x, a.y, 2.6, (b) => {
            if (!hidden(b) && b.z < 3 && RICCIO.has(b.kind) && (b.kind !== 'vipera' || w.rng.chance(0.1))) prey = b;
          });
          if (prey && w.rng.chance(0.5)) {
            w.eat('riccio', prey, a);
            this.gain(a, prey.kind === 'rana' ? 0.4 : 0.14, false);
            if (prey.kind === 'vipera') w.noteOnce('veleno', YEAR, `Il riccio ${a.name} ha mangiato una vipera: tra gli aculei il veleno non lo ferma.`, 'nota');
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
    if (this.angle(a)) return;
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

  /** Quando le trote risalgono, l'orso si mette in mezzo al torrente e aspetta. */
  private angle(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if (w.yearPhase < 0.47 || w.yearPhase > 0.75 || a.energy > 0.95) return false;
    a.stay -= DT;
    let t = a.target ? w.animal(a.target) : undefined;
    if (t && (t.dead || t.kind !== 'trota' || !w.inStream(t.x, t.y))) t = undefined;
    if (!t && (w.tick + a.id) % 10 === 0) {
      let near = 260;
      w.around(a.x, a.y, near, (b, d) => {
        if (b.kind !== 'trota' || girth(b) < 0.6 || d >= near || !w.inStream(b.x, b.y)) return;
        near = d;
        t = b;
      });
    }
    a.target = t ? t.id : 0;
    if (!t) return false;
    a.state = 'pesca le trote nel torrente';
    if (w.go(a, t.x, t.y, 0, VERT.orso.walk) > 2.2 || a.stay > 0) return true;
    a.stay = 6;
    if (!w.rng.chance(0.4)) return true;
    a.target = 0;
    w.eat('orso', t, a);
    this.gain(a, 0.3, false);
    w.noteOnce('pesca', YEAR, `L’orso ${a.name} aspetta in mezzo al torrente e prende al volo le trote che risalgono. Ingrassa per l’inverno.`, 'nota');
    return true;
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
    // Il topo raccoglie ghiande; lo scoiattolo anche le pigne degli abeti.
    const squirrel = a.kind === 'scoiattolo';
    let seed = -1;
    let near = 45;
    w.treesNear(a.x, a.y, 45, (t) => {
      const d = dist(t.x - a.x, t.y - a.y);
      if (d >= near || !(t.sp === 0 || (squirrel && t.sp === 2)) || t.state !== 'vivo' || t.s <= 0.6) return;
      near = d;
      seed = t.sp;
    });
    if (seed < 0) return;
    const [x, y] = [a.x + w.rng.gauss() * 16, a.y + w.rng.gauss() * 13];
    if (!w.sprout(seed, x, y)) return;
    a.state = seed === 2 ? 'seppellisce una pigna' : 'seppellisce una ghianda';
    if (squirrel) w.noteOnce('scorte', YEAR, `Lo scoiattolo ${a.name} nasconde ghiande e pigne nel terreno. Non ricorderà dove sono tutte.`, 'nota');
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
        const s = this.appetite(a.kind, b) / (8 + d);
        if (s <= top || b === a || hidden(b)) return;
        if (s > 0 && b.kind === 'camoscio' && w.terra.rock[w.cell(b.x, b.y)] > CLIFF && a.kind === 'lupo') return;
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
      if (spot) {
        this.perch(a, spot);
        if (a.kind === 'scoiattolo') this.bury(a);
      } else if (a.kind === 'rondine') this.swoop(a, 'caccia moscerini in volo');
      else if (a.kind === 'pipistrello') this.swoop(a, 'caccia zanzare con l’eco');
      else if (a.kind === 'aquila') this.soar(a);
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
    const cat = a.kind === 'volpe' || a.kind === 'lupo' || a.kind === 'biscia' || a.kind === 'vipera';
    const stalking = cat && d0 > (a.kind === 'lupo' ? 17 : a.kind === 'biscia' || a.kind === 'vipera' ? 3 : 10) && prey.state !== 'fugge';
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
      if (prey.kind === 'capriolo' || prey.kind === 'camoscio') w.carcass(prey, 0.85);
      this.gain(a, MEAL[prey.kind] ?? 0.2, provide);
      a.timer = 2;
      if (prey.kind === 'capriolo') w.noteOnce('capriolo', YEAR / 3, `Il branco di ${a.name} ha preso il capriolo ${prey.name}. Dopo i lupi mangeranno volpi, corvi, insetti e terra.`, 'morte');
      if (prey.kind === 'camoscio' && a.kind === 'lupo') w.noteOnce('camoscio', YEAR / 3, `Il branco di ${a.name} ha sorpreso il camoscio ${prey.name} lontano dalle rocce.`, 'morte');
      if (a.kind === 'aquila') w.noteOnce(`aquila-${prey.kind}`, YEAR, `Un’ombra corre sul pendio: l’aquila ${a.name} ha preso ${VERT[prey.kind as Beast]?.article ?? 'una preda'}.`, 'morte');
      if (a.kind === 'gruccione' && (prey.kind === 'ape' || prey.kind === 'vespa')) w.noteOnce(`pungiglione-${prey.kind}`, YEAR, prey.kind === 'ape' ? `Il gruccione ${a.name} batte un’ape sul ramo per toglierle il pungiglione, poi la mangia.` : `Il gruccione ${a.name} ha preso un calabrone asiatico: è uno dei pochi che ci riescono.`, 'nota');
      if (prey.kind === 'lepre' && a.kind !== 'aquila') w.noteOnce('lepre', YEAR / 2, `${a.kind === 'lupo' ? 'Il lupo' : 'La volpe'} ${a.name} ha preso la lepre ${prey.name}.`, 'morte');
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
      if (b.kind === 'cavalletta') return b.z < 1 ? 0.06 : 0;
      if (b.kind !== 'farfalla') return 0;
      // Vede meglio chi stona con i fiori: è la pressione che fa evolvere i colori delle ali.
      const h = this.w.localHue(b.x, b.y);
      return (0.1 + (h < 0 ? 0.5 : hueDist(h, b.genes.hue))) * b.genes.size * 1.1;
    }
    if (kind === 'allocco') return b.kind === 'topo' ? 1 : b.kind === 'rana' ? 0.15 : b.kind === 'pipistrello' ? 0.06 : 0;
    if (kind === 'volpe') return b.kind === 'lepre' ? (mature(b) ? 0.8 : 1.4) : b.kind === 'topo' ? 0.8 : b.kind === 'rana' ? 0.3 : b.kind === 'lucertola' ? 0.2 : b.kind === 'marmotta' ? 0.5 : b.kind === 'scoiattolo' && b.z < 2 ? 0.4 : 0;
    switch (kind) {
      case 'lupo': return b.kind === 'capriolo' ? (this.chased(b) ? 5 : 2) * (mature(b) ? 1 : 1.5) : b.kind === 'lepre' ? 0.35 : b.kind === 'camoscio' ? (this.chased(b) ? 3 : 1.1) * (mature(b) ? 1 : 1.5) : 0;
      case 'corvo': return b.kind === 'lucertola' || b.kind === 'rana' ? 0.2 : b.kind === 'bruco' || b.kind === 'larva' ? 0.1 : b.kind === 'topo' ? 0.1 : b.kind === 'cavalletta' ? 0.04 : 0;
      case 'aquila': return b.kind === 'marmotta' ? 1 : b.kind === 'lepre' ? 0.7 : b.kind === 'camoscio' ? (b.age < 200 ? 0.7 : 0) : b.kind === 'scoiattolo' ? 0.2 : b.kind === 'vipera' || b.kind === 'biscia' ? 0.15 : 0;
      // Le api sono tante ma piccole: il conto per l'alveare resta sopportabile.
      case 'gruccione': return b.kind === 'vespa' ? 1.2 : b.kind === 'cavalletta' ? 0.16 : b.kind === 'ape' && b.moving ? 0.035 : b.kind === 'fuco' ? 0.08 : b.kind === 'libellula' ? 0.05 : b.kind === 'farfalla' && b.moving ? 0.03 : 0;
      case 'pipistrello': return b.z < 0.8 ? 0 : b.kind === 'effimera' ? 0.6 : b.kind === 'cavalletta' ? 0.2 : b.kind === 'farfalla' && b.moving ? 0.05 : 0;
      case 'vipera': return b.kind === 'topo' ? 0.7 : b.kind === 'lucertola' ? 0.5 : b.kind === 'cavalletta' && b.age > 60 ? 0.05 : 0;
      case 'picchio': return b.kind === 'larva' ? 0.1 : 0;
      // La coccinella è amara: la rondine la prende di rado.
      case 'rondine': return b.z < 1.5 || !b.moving ? 0 : b.kind === 'vespa' ? 0.6 : b.kind === 'farfalla' || b.kind === 'fuco' ? 0.025 : b.kind === 'coccinella' ? 0.003 : b.kind === 'ape' ? 0.006 : b.kind === 'effimera' ? 0.5 : b.kind === 'libellula' ? 0.012 : 0;
      case 'cicogna': return b.kind === 'rana' ? 0.4 : b.kind === 'biscia' ? 0.6 : b.kind === 'topo' || b.kind === 'lucertola' ? 0.5 : b.kind === 'larva' || b.kind === 'bruco' || b.kind === 'cavalletta' ? 0.12 : isFish(b.kind) && girth(b) < 0.95 && b.z < 0.5 && this.w.shallow(b.x, b.y) ? 0.8 : 0;
      case 'lucertola': return b.z > 2.5 ? 0 : b.kind === 'formica' ? 0.25 : b.kind === 'cavalletta' ? 0.22 : b.kind === 'ragno' || b.kind === 'bruco' || b.kind === 'larva' ? 0.2 : 0;
      case 'biscia': return b.kind === 'rana' ? 0.5 : b.kind === 'girino' ? 0.3 : b.kind === 'topo' || b.kind === 'lucertola' ? 0.3 : isFish(b.kind) && girth(b) < 0.75 && this.w.shallow(b.x, b.y) ? 0.3 : 0;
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
      const look = (o: Tree): void => {
        if (!w.sturdy(o)) return;
        // Il legno morto è pieno di larve: il picchio lo cerca.
        const d = Math.abs(dist(o.x - a.x, o.y - a.y) - 12) + w.rng.range(0, 45) - (a.kind === 'picchio' && o.state === 'secco' ? 50 : 0);
        if (d < best) {
          best = d;
          t = o;
        }
      };
      w.treesNear(a.x, a.y, 110, look);
      if (!t || !w.sturdy(t)) w.trees.forEach(look);
      if (!t || !w.sturdy(t)) return;
      a.perch = t.id;
    }
    const side = a.id % 2 ? 1 : -1;
    const pecker = a.kind === 'picchio' || a.kind === 'scoiattolo';
    const z = (pecker ? 7 + (a.id % 9) : a.kind === 'allocco' ? 20 : a.kind === 'corvo' ? 31 : 15 + (a.id % 7)) * t.s;
    a.state = a.kind === 'scoiattolo' ? 'corre verso un altro albero' : 'vola tra gli alberi';
    if (this.move(a, t.x + side * (pecker ? 1.5 : 1.5 + (a.id % 5) * 1.6) * t.s, t.y + 1.2, z, VERT[a.kind].walk) < 0.8) {
      a.state = label;
      a.stay = w.rng.range(4, 10);
      a.moving = false;
    }
  }

  /** L'aquila gira in cerchio nell'aria che sale lungo i pendii, senza battere le ali. */
  private soar(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const den = this.denById.get(a.home) ?? this.settle(a, a.kind);
    a.state = 'volteggia sopra le cime';
    a.stay -= DT;
    if (a.stay <= 0) {
      a.stay = w.rng.range(25, 50);
      a.tx = Math.min(W - 45, Math.max(45, den.x + w.rng.gauss() * 130));
      a.ty = Math.min(H - 45, Math.max(45, den.y + w.rng.gauss() * 80));
    }
    const t = w.time * 0.36 * (a.id % 2 ? 1 : -1) + a.id;
    w.go(a, a.tx + Math.cos(t) * 32, a.ty + Math.sin(t) * 26, 25, VERT.aquila.walk);
  }

  /** Vola basso e a zigzag sopra il prato e sull'acqua. */
  private swoop(a: Animal & { kind: Beast }, label: string): void {
    const w = this.w;
    a.state = label;
    const t = a.timer;
    if ((w.tick + a.id) % 90 === 0 && w.rng.chance(0.6)) {
      const den = a.kind === 'pipistrello' ? this.denById.get(a.home) : undefined;
      const p = w.nearestPond(den?.x ?? a.x, den?.y ?? a.y);
      if (den && dist(p.x - den.x, p.y - den.y) > 130) {
        // Il pipistrello deve tornare prima dell'alba: resta nei dintorni della grotta.
        a.tx = Math.min(W - 20, Math.max(20, den.x + w.rng.gauss() * 45));
        a.ty = Math.min(H - 20, Math.max(20, den.y + w.rng.gauss() * 45));
      } else {
        a.tx = p.x + w.rng.gauss() * p.rx;
        a.ty = p.y + w.rng.gauss() * p.ry;
      }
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
    if (a.kind === 'pipistrello') return this.swoop(a, 'vola a zigzag nel buio');
    if (a.kind === 'aquila') return this.soar(a);
    if (a.kind === 'scoiattolo') {
      this.bury(a);
      return this.perch(a, 'si guarda intorno');
    }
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

/** Sopra questa quota di roccia nuda un lupo non sale. */
const CLIFF = 0.5;
const UP = 'al sicuro su un tronco';
const w0 = (w: World, p: number): boolean => w.rng.chance(p);
/** Ghiande sepolte al secondo da ogni topo, in autunno. */
const ACORN = 0.018;
/** Altezza del nido, per un albero di grandezza 1. */
const NEST: Partial<Record<Beast, number>> = { cinciallegra: 12, allocco: 19, picchio: 15, corvo: 33, cicogna: 41, scoiattolo: 21 };
const KEEP: Partial<Record<Beast, string>> = { biscia: 'alla biscia', corvo: 'al corvo', cicogna: 'alla cicogna', volpe: 'alla volpe', vipera: 'alla vipera' };
const clampP = (p: number): number => Math.min(0.95, Math.max(0.05, p));
const RICCIO = new Set(['larva', 'bruco', 'formica', 'uovo', 'rana', 'coccinella', 'cavalletta', 'vipera']);
const MEAL: Partial<Record<Animal['kind'], number>> = { lepre: 0.9, topo: 0.42, rana: 0.25, bruco: 0.3, farfalla: 0.3, crisalide: 0.3, ragno: 0.2, capriolo: 0.5, girino: 0.15, larva: 0.12, formica: 0.06, coccinella: 0.12, vespa: 0.15, ape: 0.12, fuco: 0.14, lucertola: 0.3, biscia: 0.45, scardola: 0.4, trota: 0.45, luccio: 0.5, ninfa: 0.1, libellula: 0.16, effimera: 0.07, gerride: 0.05, cavalletta: 0.12, marmotta: 0.7, camoscio: 0.6, scoiattolo: 0.4, vipera: 0.35, pipistrello: 0.25 };
