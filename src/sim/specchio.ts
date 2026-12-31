import type { Form } from './forme.ts';
import { isBeast, type Den } from './fauna.ts';
import type { Bush, Fungus, Seed } from './frutti.ts';
import type { Voglia } from './istinto.ts';
import { intern } from './memoria.ts';
import type { Ricordo } from './mente.ts';
import type { Malady } from './salute.ts';
import type { Kind } from './species.ts';
import type { Kin, Sample } from './stirpe.ts';
import { GH, GW, type Animal, type Corpse, type Counts, type DiaryEntry, type Nest, type Plant, type Scene, type Spray, type Tree, type World } from './world.ts';

/**
 * Il prato vive su un core e si disegna su un altro. Chi lo fa vivere racconta solo ciò che cambia (`Cronista`),
 * chi lo disegna tiene una copia e la aggiorna sul posto (`Specchio`): gli oggetti restano gli stessi, da una notizia all'altra.
 * Le due copie partono uguali. I numeri viaggiano in un blocco di memoria ceduto, non copiato; il resto, che cambia di rado, come oggetti.
 */
export interface Notizie {
  /** Passi trascorsi dalla notizia precedente; 0 se è solo la risposta a un comando. */
  n: number;
  /** Da quale ventesimo di piante e suolo comincia. */
  da: number;
  /** I numeri: `reali` valori a 64 bit, poi le griglie a 32. */
  dati: ArrayBuffer;
  reali: number;
  altro: Altro;
}
interface Altro {
  /** Stati e specie incontrati per la prima volta: da qui in poi viaggiano come numeri. */
  parole?: string[];
  nati?: Animal[];
  /** I migratori di ritorno: riprendono posto in testa alla fila. */
  tornati?: Animal[];
  cambiati?: Animal[];
  piante?: Plant[];
  nidi?: Nest[];
  tane?: Den[];
  capi?: number[];
  via?: Kind[];
  cespugli?: Bush[];
  funghi?: Fungus[];
  semi?: Seed[];
  scene?: Scene[];
  diario?: DiaryEntry[];
  storia?: Counts[];
  spruzzi?: Spray[];
  mangiati?: Map<string, number>;
  salute?: World['salute']['log'];
  forme?: Form[];
  stonature?: World['stirpe']['mismatch'];
  serie?: { kind: Kind; tutta: boolean; voci: Sample[] }[];
  parenti?: Kin[];
  cronaca?: Pick<World['cronaca'], 'storie' | 'nessi' | 'annate'>;
}

type Numbers = Record<string, number | boolean>;
/** I campi che a chi disegna servono e che nel mondo sono privati. */
interface Inside {
  animalById: Map<number, Animal>;
  plantById: Map<number, Plant>;
  nestById: Map<number, Nest>;
  plotTrees(): void;
}
interface Woods {
  denById: Map<number, Den>;
  chiefs: Set<number>;
}
const inside = (w: World): Inside => w as unknown as Inside;
const woods = (w: World): Woods => w.fauna as unknown as Woods;

/** Tutti i numeri sciolti del mondo e delle sue parti: i due lati li elencano allo stesso modo. */
const loose = (w: World): [Numbers, string[]][] =>
  [w, w.fauna, w.frutti, w.salute, w.stirpe, w.paura].map((o) => {
    const t = o as unknown as Numbers;
    return [t, Object.keys(t).filter((k) => typeof t[k] === 'number' || typeof t[k] === 'boolean')];
  });
const gauges = (w: World): Float32Array[] => [w.levels, w.flows, w.brims, w.algae, w.snows, w.paura.danger, w.paura.grass, w.salute.ticks];

const TREE = ['vivo', 'secco', 'tronco'] as const;
const [MOVING, FEMALE, WARY, GONE, DEAD, WARM] = [1, 2, 4, 8, 16, 32];
/** Valori per animale a ogni notizia, e quelli che per gli insetti arrivano una volta su otto. */
const HOT = 10;
const COOL = 24;
/** Piante e suolo si raccontano a turno: a passo normale un ventesimo per volta, di corsa due. */
const TURNS = 20;
const slotsFor = (n: number): number => (n >= TURNS ? TURNS : Math.min(2, n));
const HISTORY = 480;
const DIARY = 120;
/** Le rane mirano: la lingua va disegnata al momento giusto. */
const close = (a: Animal): boolean => isBeast(a) || a.kind === 'rana';

interface Told {
  recall: unknown;
  errand: unknown;
  ill: unknown;
  seeds: unknown;
  story: number;
  memory: number;
  /** Un ricordo confermato resta lo stesso, ma cambia. */
  what: string | undefined;
}

export class Cronista {
  /** L'animale scelto: di lui si racconta sempre tutto. */
  segui = 0;
  private w: World;
  private tick: number;
  private turn = 0;
  /** Da quale ventesimo riprendere. */
  private slot: number;
  private words = new Map<string, number>();
  private fresh: string[] = [];
  private loose: [Numbers, string[]][];
  private gauges: Float32Array[];
  /** La lista del mondo, e com'era all'ultima notizia: il mondo può cambiarla sul posto. */
  private crowd: Animal[];
  private animals: Animal[];
  private count: number;
  private kinds: Kind[];
  private told = new Map<number, Told>();
  private plants: Plant[];
  private sprouts: number;
  private corpses = new WeakMap<Corpse, number>();
  private lastCorpse = 0;
  private diary: DiaryEntry | undefined;
  private history: Counts | undefined;
  private sprayed = false;
  private versione = -1;
  private series = new Map<Kind, { list: Sample[]; n: number }>();
  private nests: Nest[];

  constructor(w: World) {
    this.w = w;
    this.tick = w.tick;
    this.slot = w.tick % TURNS;
    this.loose = loose(w);
    this.gauges = gauges(w);
    this.crowd = w.animals;
    this.animals = [...w.animals];
    this.count = w.animals.length;
    this.kinds = w.animals.map((a) => a.kind);
    for (const a of w.animals) if (isBeast(a)) this.told.set(a.id, this.mark(a));
    this.plants = w.plants;
    this.sprouts = w.plants.length;
    for (const c of w.corpses) this.corpses.set(c, ++this.lastCorpse);
    this.diary = w.diary.at(-1);
    this.history = w.history.at(-1);
    this.sprayed = w.sprays.length > 0;
    this.nests = [...w.nests];
    for (const [k, list] of w.stirpe.series) this.series.set(k, { list, n: list.length });
    w.stirpe.watch();
  }

  private mark(a: Animal): Told {
    return { recall: a.recall, errand: a.errand, ill: a.ill, seeds: a.seeds, story: a.story.at(-1)?.t ?? 0, memory: a.memory.length, what: a.recall?.m.what };
  }
  private word(s: string): number {
    let i = this.words.get(s);
    if (i === undefined) {
      this.words.set(s, (i = this.words.size + 1));
      this.fresh.push(s);
    }
    return i;
  }

  /** Racconta ciò che è cambiato. `vecchio` è un blocco già usato, da riempire di nuovo. */
  racconta(vecchio?: ArrayBuffer): Notizie {
    const { w } = this;
    const was = this.tick;
    const n = w.tick - was;
    this.tick = w.tick;
    this.turn++;
    /** Se in questi passi è capitato quello che cade ogni `p`, con quel resto. */
    const every = (p: number, at = 0): boolean => Math.floor((w.tick - at) / p) > Math.floor((was - at) / p);
    const altro: Altro = {};
    const list = w.animals;
    const wood = every(100, 50);
    const slots = slotsFor(n);
    const rows = Math.ceil(GH / TURNS) * slots;
    const { trail, wide } = w.paura;
    const paths = Math.ceil(trail.length / wide / TURNS) * slots;

    // Quanto spazio serve al massimo: meglio qualcosa in più che ricominciare.
    const reals = 400 + this.gauges.reduce((s, g) => s + g.length, 0) + this.loose.reduce((s, [, k]) => s + k.length, 0)
      + list.length * (HOT + COOL) + this.count * 9 + w.plants.length * 9 + this.sprouts + w.corpses.length * 10 + (wood ? w.trees.length * 11 : 0);
    const bytes = reals * 8 + (rows * GW * 2 + paths * wide) * 4;
    const dati = vecchio && vecchio.byteLength >= bytes ? vecchio : new ArrayBuffer(Math.ceil(bytes * 1.15 / 8) * 8);
    const d = new Float64Array(dati);
    const da = (this.slot + 1) % TURNS;
    let p = 0;

    for (const [o, keys] of this.loose) for (const k of keys) d[p++] = +o[k];
    for (const g of this.gauges) {
      d.set(g, p);
      p += g.length;
    }

    p = this.beasts(d, p, altro);
    p = this.flowers(d, p, altro, slots);

    // Ciò che resta a terra non ha un nome: gliene diamo uno noi.
    d[p++] = w.corpses.length;
    for (const c of w.corpses) {
      let id = this.corpses.get(c);
      if (!id) this.corpses.set(c, (id = ++this.lastCorpse));
      d[p] = id;
      d[p + 1] = c.x;
      d[p + 2] = c.y;
      d[p + 3] = this.word(c.kind);
      d[p + 4] = c.t;
      d[p + 5] = +c.taken;
      d[p + 6] = c.meat;
      d[p + 7] = c.full;
      d[p + 8] = c.dir;
      d[p + 9] = c.di ?? 0;
      p += 10;
    }
    d[p++] = wood ? w.trees.length : -1;
    if (wood) for (const t of w.trees) {
      d[p] = t.id;
      d[p + 1] = t.sp;
      d[p + 2] = t.x;
      d[p + 3] = t.y;
      d[p + 4] = t.s;
      d[p + 5] = t.full;
      d[p + 6] = t.age;
      d[p + 7] = t.maxAge;
      d[p + 8] = TREE.indexOf(t.state);
      d[p + 9] = t.t;
      d[p + 10] = t.nuts;
      p += 11;
    }

    const f = new Float32Array(dati, p * 8);
    let q = 0;
    for (let i = 0; i < slots; i++) {
      const slot = (this.slot + 1 + i) % TURNS;
      for (let j = slot; j < GH; j += TURNS) {
        f.set(w.wet.subarray(j * GW, (j + 1) * GW), q);
        f.set(w.soil.subarray(j * GW, (j + 1) * GW), q + GW);
        q += GW * 2;
      }
      for (let j = slot; j * wide < trail.length; j += TURNS) {
        f.set(trail.subarray(j * wide, (j + 1) * wide), q);
        q += wide;
      }
    }

    this.slot = (this.slot + slots) % TURNS;
    this.slowly(altro, every);
    if (this.fresh.length) {
      altro.parole = this.fresh;
      this.fresh = [];
    }
    return { n, da, dati, reali: p, altro };
  }

  private beasts(d: Float64Array, p: number, altro: Altro): number {
    const list = this.w.animals;
    const { told, turn } = this;
    // La lista nuova è quella vecchia senza chi se n'è andato, più i nuovi in coda e chi torna da un viaggio in testa.
    const lost = p++;
    let kept = 0;
    if (list !== this.crowd || list.length !== this.count) {
      const kinds: Kind[] = [];
      while (kept < list.length && isBeast(list[kept]) && !told.has(list[kept].id)) {
        kinds.push(list[kept].kind);
        told.set(list[kept].id, this.mark(list[kept++]));
      }
      const back = kept;
      if (back) altro.tornati = list.slice(0, back);
      for (let j = 0; j < this.count; j++) {
        const a = this.animals[j];
        if (a === list[kept]) {
          kinds.push(this.kinds[j]);
          kept++;
          continue;
        }
        told.delete(a.id);
        d[p] = a.id;
        d[p + 1] = a.x;
        d[p + 2] = a.y;
        d[p + 3] = a.z;
        d[p + 4] = this.word(a.kind);
        d[p + 5] = this.word(a.state);
        d[p + 6] = a.killer ? this.word(a.killer) : 0;
        d[p + 7] = +a.dead;
        d[p + 8] = +a.gone;
        p += 9;
      }
      d[lost] = this.count - (kept - back);
      if (kept < list.length) altro.nati = list.slice(kept);
      for (let i = kept; i < list.length; i++) {
        kinds.push(list[i].kind);
        if (isBeast(list[i])) told.set(list[i].id, this.mark(list[i]));
      }
      this.crowd = list;
      this.animals = list.slice();
      this.kinds = kinds;
      this.count = list.length;
    } else {
      d[lost] = 0;
      kept = list.length;
    }

    const { kinds } = this;
    const changed: Animal[] = [];
    d[p++] = list.length;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const near = close(a);
      const warm = near || ((i + turn) & 7) === 0 || a.id === this.segui;
      d[p] = a.x;
      d[p + 1] = a.y;
      d[p + 2] = a.z;
      d[p + 3] = a.dir;
      d[p + 4] = a.age;
      d[p + 5] = a.load;
      d[p + 6] = a.home;
      d[p + 7] = this.word(a.kind);
      d[p + 8] = this.word(a.state);
      d[p + 9] = (a.moving ? MOVING : 0) | (a.female ? FEMALE : 0) | (a.wary ? WARY : 0) | (a.gone ? GONE : 0) | (a.dead ? DEAD : 0) | (warm ? WARM : 0);
      p += HOT;
      if (warm) {
        d[p] = a.energy;
        d[p + 1] = a.timer;
        d[p + 2] = a.tx;
        d[p + 3] = a.ty;
        d[p + 4] = a.target;
        d[p + 5] = a.partner;
        d[p + 6] = a.rival;
        d[p + 7] = a.cargo;
        d[p + 8] = a.fear;
        d[p + 9] = a.breath;
        d[p + 10] = a.tail;
        d[p + 11] = a.ticks;
        d[p + 12] = a.clutch;
        d[p + 13] = a.children;
        d[p + 14] = a.meals;
        d[p + 15] = a.thirst;
        d[p + 16] = a.ill ? this.word(a.ill.of) : 0;
        d[p + 17] = a.ill ? a.ill.load : 0;
        d[p + 18] = a.ill ? a.ill.t : 0;
        d[p + 19] = a.ill ? a.ill.force : 0;
        d[p + 20] = a.ferite;
        d[p + 21] = a.bocca ? this.word(a.bocca) : 0;
        d[p + 22] = a.pasto;
        d[p + 23] = a.mira ? this.word(a.mira) : 0;
        p += COOL;
      }
      if (i >= kept) continue;
      if (kinds[i] !== a.kind || a.id === this.segui) {
        kinds[i] = a.kind;
        changed.push(a);
      } else if (near && isBeast(a)) {
        // Ricordi e biografia pesano: si mandano quando ne arriva uno, e ogni tanto per tenerli freschi.
        const t = told.get(a.id);
        if (!t || (a.id + turn) % 40 === 0 || t.recall !== a.recall || t.errand !== a.errand || t.ill !== a.ill || t.seeds !== a.seeds || t.memory !== a.memory.length || t.what !== a.recall?.m.what || t.story !== (a.story.length ? a.story[a.story.length - 1].t : 0)) {
          told.set(a.id, this.mark(a));
          changed.push(a);
        }
      }
    }
    if (changed.length) altro.cambiati = changed;
    return p;
  }

  private flowers(d: Float64Array, p: number, altro: Altro, slots: number): number {
    const { plants } = this.w;
    const lost = p++;
    let kept = 0;
    if (plants !== this.plants || plants.length !== this.sprouts) {
      for (let j = 0; j < this.sprouts; j++) {
        if (this.plants[j] === plants[kept]) kept++;
        else d[p++] = this.plants[j].id;
      }
      d[lost] = this.sprouts - kept;
      if (kept < plants.length) altro.piante = plants.slice(kept);
      this.plants = plants;
      this.sprouts = plants.length;
    } else d[lost] = 0;
    d[p++] = plants.length;
    d[p++] = slots;
    for (let s = 0; s < slots; s++) for (let i = (this.slot + 1 + s) % TURNS; i < plants.length; i += TURNS) {
      const f = plants[i];
      d[p] = f.age;
      d[p + 1] = f.size;
      d[p + 2] = f.health;
      d[p + 3] = f.bloom;
      d[p + 4] = f.nectar;
      d[p + 5] = f.aphids;
      d[p + 6] = f.guards;
      d[p + 7] = +f.pollinated + 2 * +f.dead;
      p += 8;
    }
    return p;
  }

  /** Ciò che cambia di rado: ogni cosa ha il suo momento, così non arriva mai tutto insieme. */
  private slowly(altro: Altro, every: (p: number, at?: number) => boolean): void {
    const { w } = this;
    const { fauna, frutti, stirpe } = w;
    if (every(20, 10) || w.nests.length !== this.nests.length || w.nests.some((n, i) => n !== this.nests[i])) {
      altro.nidi = w.nests;
      this.nests = [...w.nests];
    }
    if (every(10, 2)) altro.scene = w.scenes;
    if (every(10, 4)) altro.semi = frutti.seeds;
    if (every(20, 6)) altro.tane = fauna.dens;
    if (every(20, 8)) altro.salute = w.salute.log;
    if (every(40, 12)) altro.cespugli = frutti.bushes;
    if (every(40, 14)) altro.funghi = frutti.funghi;
    if (every(40, 16)) altro.mangiati = w.eaten;
    if (every(40, 18)) {
      altro.capi = [...woods(w).chiefs];
      altro.via = fauna.away.map((a) => a.kind);
    }
    if (every(200, 102)) {
      altro.forme = stirpe.forme.all;
      altro.stonature = stirpe.mismatch;
    }
    if (w.sprays.length || this.sprayed) altro.spruzzi = w.sprays;
    this.sprayed = w.sprays.length > 0;
    const { cronaca } = w;
    if (cronaca.versione !== this.versione && every(10, 7)) {
      this.versione = cronaca.versione;
      altro.cronaca = { storie: cronaca.storie, nessi: cronaca.nessi, annate: cronaca.annate };
    }
    const last = w.diary.at(-1);
    if (last !== this.diary) {
      altro.diario = w.diary.slice(w.diary.lastIndexOf(this.diary!) + 1);
      this.diary = last;
    }
    const count = w.history.at(-1);
    if (count !== this.history) {
      altro.storia = w.history.slice(w.history.lastIndexOf(this.history!) + 1);
      this.history = count;
    }
    for (const [kind, all] of stirpe.series) {
      const s = this.series.get(kind);
      if (s && s.list === all && s.n === all.length) continue;
      const tutta = s?.list !== all;
      (altro.serie ??= []).push({ kind, tutta, voci: tutta ? all : all.slice(s!.n) });
      this.series.set(kind, { list: all, n: all.length });
    }
    const kin = stirpe.heard();
    // I figli li aggiunge chi riceve, man mano che nascono.
    if (kin.length) altro.parenti = kin.map((k) => ({ ...k, kids: [] }));
  }
}

export class Specchio {
  private w: World;
  private words: string[] = [''];
  private loose: [Numbers, string[]][];
  private gauges: Float32Array[];
  private corpses = new Map<number, Corpse>();

  constructor(w: World) {
    this.w = w;
    this.loose = loose(w);
    this.gauges = gauges(w);
    w.corpses.forEach((c, i) => this.corpses.set(i + 1, c));
  }

  /** Porta la copia al momento della notizia. */
  aggiorna({ n, da, dati, reali, altro }: Notizie): void {
    const { w, words } = this;
    if (altro.parole) words.push(...altro.parole.map(intern));
    const was = w.tick;
    const d = new Float64Array(dati, 0, reali);
    let p = 0;
    for (const [o, keys] of this.loose) for (const k of keys) {
      const v = d[p++];
      o[k] = typeof o[k] === 'boolean' ? v === 1 : v;
    }
    for (const g of this.gauges) {
      g.set(d.subarray(p, p + g.length));
      p += g.length;
    }
    p = this.beasts(d, p, altro, n > 0);
    p = this.flowers(d, p, altro, da);

    const left = new Map<number, Corpse>();
    w.corpses = [];
    for (let i = d[p++]; i > 0; i--, p += 10) {
      const c = this.corpses.get(d[p]) ?? ({} as Corpse);
      c.x = d[p + 1];
      c.y = d[p + 2];
      c.kind = words[d[p + 3]] as Kind;
      c.t = d[p + 4];
      c.taken = d[p + 5] === 1;
      c.meat = d[p + 6];
      c.full = d[p + 7];
      c.dir = d[p + 8];
      if (d[p + 9]) c.di = d[p + 9];
      left.set(d[p], c);
      w.corpses.push(c);
    }
    this.corpses = left;
    p = this.trees(d, p);

    const f = new Float32Array(dati, reali * 8);
    const { trail, wide } = w.paura;
    let q = 0;
    for (let i = 0; i < slotsFor(n); i++) {
      const slot = (da + i) % TURNS;
      for (let j = slot; j < GH; j += TURNS) {
        w.wet.set(f.subarray(q, q + GW), j * GW);
        w.soil.set(f.subarray(q + GW, q + GW * 2), j * GW);
        q += GW * 2;
      }
      for (let j = slot; j * wide < trail.length; j += TURNS) {
        trail.set(f.subarray(q, q + wide), j * wide);
        q += wide;
      }
    }
    this.slowly(altro, was);
  }

  private beasts(d: Float64Array, p: number, altro: Altro, moved: boolean): number {
    const { w, words } = this;
    const byId = inside(w).animalById;
    const lost = d[p++];
    for (let i = 0; i < lost; i++, p += 9) {
      const a = byId.get(d[p]);
      if (!a) continue;
      // Chi cade va disegnato proprio dov'era.
      a.x = d[p + 1];
      a.y = d[p + 2];
      a.z = d[p + 3];
      a.kind = words[d[p + 4]] as Kind;
      a.state = words[d[p + 5]];
      a.killer = d[p + 6] ? (words[d[p + 6]] as Kind) : null;
      a.dead = d[p + 7] === 1;
      a.gone = d[p + 8] === 1;
      byId.delete(a.id);
    }
    if (lost) w.animals = w.animals.filter((a) => !a.dead && !a.gone);
    for (const a of altro.nati ?? []) {
      w.animals.push(a);
      byId.set(a.id, a);
    }
    if (altro.tornati) {
      w.animals = [...altro.tornati, ...w.animals];
      for (const a of altro.tornati) byId.set(a.id, a);
    }
    for (const a of altro.cambiati ?? []) {
      const old = byId.get(a.id);
      if (old) this.renew(old, a);
    }
    const list = w.animals;
    if (d[p] !== list.length) throw new Error(`Le due copie del prato non coincidono: ${list.length} animali invece di ${d[p]}`);
    p++;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (moved) {
        a.px = a.x;
        a.py = a.y;
        a.pz = a.z;
      }
      a.x = d[p];
      a.y = d[p + 1];
      a.z = d[p + 2];
      a.dir = d[p + 3];
      a.age = d[p + 4];
      a.load = d[p + 5];
      a.home = d[p + 6];
      a.kind = words[d[p + 7]] as Kind;
      a.state = words[d[p + 8]];
      const flags = d[p + 9];
      a.moving = (flags & MOVING) !== 0;
      a.female = (flags & FEMALE) !== 0;
      a.wary = (flags & WARY) !== 0;
      a.gone = (flags & GONE) !== 0;
      a.dead = (flags & DEAD) !== 0;
      p += HOT;
      if (!(flags & WARM)) continue;
      a.energy = d[p];
      a.timer = d[p + 1];
      a.tx = d[p + 2];
      a.ty = d[p + 3];
      a.target = d[p + 4];
      a.partner = d[p + 5];
      a.rival = d[p + 6];
      a.cargo = d[p + 7];
      a.fear = d[p + 8];
      a.breath = d[p + 9];
      a.tail = d[p + 10];
      a.ticks = d[p + 11];
      a.clutch = d[p + 12];
      a.children = d[p + 13];
      a.meals = d[p + 14];
      a.thirst = d[p + 15];
      if (!d[p + 16]) a.ill = null;
      else {
        a.ill ??= { of: 'rogna', t: 0, load: 0, force: 1 };
        a.ill.of = words[d[p + 16]] as Malady;
        a.ill.load = d[p + 17];
        a.ill.t = d[p + 18];
        a.ill.force = d[p + 19];
      }
      a.ferite = d[p + 20];
      a.bocca = d[p + 21] ? (words[d[p + 21]] as Animal['bocca']) : '';
      a.pasto = d[p + 22];
      a.mira = d[p + 23] ? (words[d[p + 23]] as Voglia) : '';
      p += COOL;
    }
    return p;
  }

  /** Rinfresca un animale senza sostituirlo: anche i suoi ricordi restano gli stessi oggetti, perché le nuvolette li riconoscono così. */
  private renew(old: Animal, a: Animal): void {
    const known = old.recall && !old.memory.includes(old.recall.m) ? [...old.memory, old.recall.m] : [...old.memory];
    const same = (m: Ricordo): Ricordo => {
      const i = known.findIndex((o) => o.born === m.born && o.who === m.who && o.of === m.of);
      return i < 0 ? m : Object.assign(known.splice(i, 1)[0], m);
    };
    const { x, y, z, px, py, pz, genes } = old;
    const recall = a.recall;
    const at = recall ? a.memory.indexOf(recall.m) : -1;
    a.memory = a.memory.map(same);
    if (recall) recall.m = at >= 0 ? a.memory[at] : same(recall.m);
    Object.assign(old, a, { x, y, z, px, py, pz, genes: Object.assign(genes, a.genes) });
  }

  private flowers(d: Float64Array, p: number, altro: Altro, da: number): number {
    const { w } = this;
    const byId = inside(w).plantById;
    const lost = d[p++];
    if (lost) {
      const dead = new Set<Plant>();
      for (let i = 0; i < lost; i++) {
        const f = byId.get(d[p++]);
        if (!f) continue;
        f.dead = true;
        dead.add(f);
        byId.delete(f.id);
      }
      w.plants = w.plants.filter((f) => !dead.has(f));
    }
    for (const f of altro.piante ?? []) {
      w.plants.push(f);
      byId.set(f.id, f);
    }
    const { plants } = w;
    if (d[p] !== plants.length) throw new Error(`Le due copie del prato non coincidono: ${plants.length} piante invece di ${d[p]}`);
    p++;
    const slots = d[p++];
    for (let s = 0; s < slots; s++) for (let i = (da + s) % TURNS; i < plants.length; i += TURNS) {
      const f = plants[i];
      f.age = d[p];
      f.size = d[p + 1];
      f.health = d[p + 2];
      f.bloom = d[p + 3];
      f.nectar = d[p + 4];
      f.aphids = d[p + 5];
      f.guards = d[p + 6];
      f.pollinated = (d[p + 7] & 1) === 1;
      f.dead = d[p + 7] >= 2;
      p += 8;
    }
    return p;
  }

  private trees(d: Float64Array, p: number): number {
    const { w } = this;
    const many = d[p++];
    if (many < 0) return p;
    const known = new Map(w.trees.map((t) => [t.id, t]));
    w.trees = [];
    for (let i = 0; i < many; i++, p += 11) {
      const t = known.get(d[p]) ?? ({ id: d[p] } as Tree);
      t.sp = d[p + 1];
      t.x = d[p + 2];
      t.y = d[p + 3];
      t.s = d[p + 4];
      t.full = d[p + 5];
      t.age = d[p + 6];
      t.maxAge = d[p + 7];
      t.state = TREE[d[p + 8]];
      t.t = d[p + 9];
      t.nuts = d[p + 10];
      w.trees.push(t);
    }
    inside(w).plotTrees();
    return p;
  }

  private slowly(o: Altro, was: number): void {
    const { w } = this;
    const { fauna, frutti, stirpe } = w;
    if (o.nidi) {
      const byId = inside(w).nestById;
      w.nests = o.nidi.map((n) => {
        const old = byId.get(n.id);
        return old ? Object.assign(old, n) : n;
      });
      byId.clear();
      for (const n of w.nests) byId.set(n.id, n);
    }
    if (o.scene) w.scenes = o.scene;
    if (o.semi) frutti.seeds = o.semi;
    if (o.cespugli) frutti.bushes = o.cespugli;
    if (o.funghi) frutti.funghi = o.funghi;
    if (o.salute) w.salute.log = o.salute;
    if (o.spruzzi) w.sprays = o.spruzzi;
    if (o.tane) {
      fauna.dens = o.tane;
      woods(w).denById = new Map(o.tane.map((t) => [t.id, t]));
    }
    if (o.capi) woods(w).chiefs = new Set(o.capi);
    // Di chi è in viaggio qui serve solo sapere quanti sono.
    if (o.via) fauna.away = o.via.map((kind) => ({ kind }) as Animal);
    if (o.mangiati) {
      w.eaten.clear();
      for (const [k, v] of o.mangiati) w.eaten.set(k, v);
    }
    if (o.forme) stirpe.forme.all = o.forme;
    if (o.stonature) stirpe.mismatch = o.stonature;
    if (o.cronaca) Object.assign(w.cronaca, o.cronaca, { versione: w.cronaca.versione + 1 });
    if (o.diario) w.diary = [...w.diary, ...o.diario].slice(-DIARY);
    if (o.storia) w.history = [...w.history, ...o.storia].slice(-HISTORY);
    for (const { kind, tutta, voci } of o.serie ?? []) {
      const list = stirpe.series.get(kind);
      if (tutta || !list) stirpe.series.set(kind, voci);
      else list.push(...voci);
    }
    for (const k of o.parenti ?? []) {
      const old = stirpe.kin.get(k.id);
      if (old) Object.assign(old, k, { kids: old.kids });
      else stirpe.introduce(k);
    }
    if (Math.floor(w.tick / 4800) > Math.floor(was / 4800)) stirpe.forget(w.time);
  }
}
