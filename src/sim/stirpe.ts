import { Forme, type Zone } from './forme.ts';
import { onLand } from './geni.ts';
import { VERT, type Beast, type Kind } from './species.ts';
import { YEAR, hueDist, type Animal, type Genes, type Hunter, type World } from './world.ts';

/** Gli stadi di vita di una specie condividono gli stessi geni: si contano insieme. */
const ADULT: Partial<Record<Kind, Kind>> = { bruco: 'farfalla', crisalide: 'farfalla', larva: 'coccinella', pupa: 'coccinella', girino: 'rana', ninfa: 'libellula', larvetta: 'effimera' };
export const speciesOf = (k: Kind): Kind => ADULT[k] ?? k;
/** Nelle colonie si riproduce solo la regina: niente alberi genealogici per le operaie. */
const COLONY = new Set<Kind>(['ape', 'fuco', 'regina', 'formica', 'vespa', 'uovo']);

export const TRAITS = ['size', 'speed', 'sense', 'cold', 'dry', 'immune', 'bold', 'mind', 'firm', 'idle'] as const;
export type Trait = (typeof TRAITS)[number];
export const HUES = 24;

/** I tratti che contano per una specie: chi vive in acqua non conosce né gelo né sete. */
export const traitsOf = (k: Kind): readonly Trait[] => (k in VERT ? TRAITS : k === 'rana' ? TRAITS.slice(0, 6) : onLand(k) ? TRAITS.slice(0, 5) : TRAITS.slice(0, 3));

/** Media, decimo e novantesimo percentile. */
export type Spread = [number, number, number];
export interface Sample {
  time: number;
  n: number;
  gen: number;
  size: Spread;
  speed: Spread;
  sense: Spread;
  cold: Spread;
  dry: Spread;
  immune: Spread;
  bold: Spread;
  mind: Spread;
  firm: Spread;
  idle: Spread;
  /** Quante farfalle per ciascuna di 24 tonalità. */
  hues: number[] | null;
  /** Nello stesso momento, le tonalità dei fiori aperti. */
  flowers: number[] | null;
}

export interface Kin {
  id: number;
  name: string;
  kind: Kind;
  female: boolean;
  gen: number;
  genes: Genes;
  motherId: number;
  fatherId: number;
  mother: string;
  father: string;
  born: number;
  /** -1 finché è in vita. */
  died: number;
  fate: string;
  killer: Hunter | null;
  kids: number[];
}

const MAX = 480;

/** Memoria del prato: chi è nato da chi, e come cambiano i geni. Osserva soltanto, non usa il caso. */
export class Stirpe {
  kin = new Map<number, Kin>();
  series = new Map<Kind, Sample[]>();
  /** Piccoli nati troppo deboli perché figli di parenti. */
  frail = 0;
  /** Non nati perché figli di genitori troppo diversi. */
  hybrids = 0;
  readonly forme = new Forme();
  /** Quanto stonano con i fiori le farfalle prese dalle cince, e quelle in vita negli stessi momenti. */
  mismatch = { eaten: 0, alive: 0, sq: 0, n: 0 };
  /** Quando il prato si è svegliato. */
  start = -1;
  private last = 0;
  private every = 100;
  /** Chi è nato o morto da poco, per chi tiene una copia. Non si salva. */
  #news: Kin[] | null = null;

  /** Va chiamato a ogni passo, prima di togliere i morti. */
  observe(w: World): void {
    if (this.start < 0) this.start = w.time;
    const list = w.animals;
    let i = list.length;
    while (i > 0 && list[i - 1].id > this.last) i--;
    for (; i < list.length; i++) {
      this.last = list[i].id;
      if (!COLONY.has(list[i].kind)) this.enroll(list[i], w.time);
    }
    if (w.tick % this.every === 1) this.sample(w);
    if (w.tick % 200 === 101) for (const [kind, g] of this.groups(w)) {
      if (COLONY.has(kind)) continue;
      const homes: Record<Zone, Animal[]> = { piano: [], monti: [], arido: [] };
      for (const a of g) homes[w.zone(a.x, a.y)].push(a);
      this.forme.check(kind, homes, w.time, (text) => w.note(text, 'nascita'));
    }
    if (w.tick % 4800 === 0) this.forget(w.time);
  }
  /** Chi è morto da otto anni esce dalla memoria. */
  forget(time: number): void {
    for (const [id, k] of this.kin) if (k.died >= 0 && time - k.died > 8 * YEAR) this.kin.delete(id);
  }
  /** Da qui in poi tiene nota di nascite e morti, finché qualcuno non le chiede. */
  watch(): void {
    this.#news = [];
  }
  heard(): Kin[] {
    const news = this.#news ?? [];
    if (news.length) this.#news = [];
    return news;
  }

  bury(a: Animal, time: number): void {
    const k = this.kin.get(a.id);
    if (!k) return;
    k.died = time;
    k.kind = a.kind;
    k.fate = a.state;
    k.killer = a.killer;
    this.#news?.push(k);
  }

  private enroll(a: Animal, time: number): void {
    this.introduce({
      id: a.id, name: a.name, kind: a.kind, female: a.female, gen: a.gen, genes: a.genes,
      motherId: a.motherId, fatherId: a.fatherId, mother: a.mother, father: a.father,
      born: time, died: -1, fate: '', killer: null, kids: [],
    });
  }
  /** Un nuovo nato entra in famiglia. */
  introduce(k: Kin): void {
    this.kin.set(k.id, k);
    this.kin.get(k.motherId)?.kids.push(k.id);
    this.kin.get(k.fatherId)?.kids.push(k.id);
    this.#news?.push(k);
  }

  /** Di quanti errori standard le farfalle prese stonano più delle altre: sopra 2 è difficile che sia un caso. */
  camouflage(): number {
    const m = this.mismatch;
    if (m.n < 2) return 0;
    const mean = (m.eaten - m.alive) / m.n;
    const sd = Math.sqrt(Math.max(1e-9, (m.sq - m.n * mean * mean) / (m.n - 1)));
    return mean / (sd / Math.sqrt(m.n));
  }

  /** Una cincia ha preso una farfalla: stonava più delle altre? */
  taken(w: World, prey: Animal): void {
    const clash = (a: Animal): number => {
      const h = w.localHue(a.x, a.y);
      return h < 0 ? -1 : hueDist(h, a.genes.hue);
    };
    const mine = clash(prey);
    if (mine < 0) return;
    let sum = 0;
    let n = 0;
    for (const a of w.animals) {
      if (a.kind !== 'farfalla' || a === prey || a.dead) continue;
      const c = clash(a);
      if (c < 0) continue;
      sum += c;
      n++;
    }
    if (!n) return;
    this.mismatch.eaten += mine;
    this.mismatch.alive += sum / n;
    this.mismatch.sq += (mine - sum / n) ** 2;
    this.mismatch.n++;
  }

  /** Probabilità che due individui abbiano ereditato lo stesso gene dallo stesso antenato: 0.25 tra fratelli. */
  kinship(a: number, b: number, depth = 5): number {
    const p = this.kin.get(a);
    const q = this.kin.get(b);
    if (!p || !q || depth < 0) return 0;
    if (a === b) return 0.5 * (1 + (p.motherId && p.fatherId ? this.kinship(p.motherId, p.fatherId, depth - 1) : 0));
    // Si risale dal più giovane: non può essere antenato dell'altro.
    const [young, old] = a > b ? [p, b] : [q, a];
    return 0.5 * ((young.motherId ? this.kinship(young.motherId, old, depth - 1) : 0) + (young.fatherId ? this.kinship(young.fatherId, old, depth - 1) : 0));
  }

  /**
   * Quanti figli in più lascia chi ha un gene più forte: la differenza per ogni 10% di gene, con il suo errore.
   * Conta solo chi è uscito dalla tana e ha già finito la sua vita.
   */
  payoff(kind: Beast, t: Trait): { n: number; slope: number; error: number } {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const k of this.kin.values()) {
      if (k.kind !== kind || k.died < 0 || !k.motherId || k.died - k.born <= VERT[kind].wean + 1) continue;
      xs.push(k.genes[t] * 10);
      ys.push(k.kids.length);
    }
    const n = xs.length;
    if (n < 20) return { n, slope: 0, error: Infinity };
    const mx = xs.reduce((a, b) => a + b) / n;
    const my = ys.reduce((a, b) => a + b) / n;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
      sxx += (xs[i] - mx) ** 2;
      sxy += (xs[i] - mx) * (ys[i] - my);
    }
    const slope = sxy / sxx;
    let rest = 0;
    for (let i = 0; i < n; i++) rest += (ys[i] - my - slope * (xs[i] - mx)) ** 2;
    return { n, slope, error: Math.sqrt(rest / (n - 2) / sxx) };
  }

  /** Discendenti di tutte le generazioni ancora in memoria. */
  descendants(id: number): { total: number; alive: number } {
    const seen = new Set<number>();
    const queue = [...(this.kin.get(id)?.kids ?? [])];
    let alive = 0;
    while (queue.length) {
      const next = queue.pop()!;
      const k = this.kin.get(next);
      if (!k || seen.has(next)) continue;
      seen.add(next);
      if (k.died < 0) alive++;
      queue.push(...k.kids);
    }
    return { total: seen.size, alive };
  }

  /** L'individuo da cui discende la parte più grande della popolazione attuale. */
  founder(w: World, kind: Kind): number {
    const score = new Map<number, number>();
    for (const a of w.animals) {
      if (speciesOf(a.kind) !== kind || !this.kin.has(a.id)) continue;
      const seen = new Set<number>();
      const queue = [a.id];
      while (queue.length) {
        const k = this.kin.get(queue.pop()!);
        if (!k || seen.has(k.id)) continue;
        seen.add(k.id);
        score.set(k.id, (score.get(k.id) ?? 0) + 1);
        queue.push(k.motherId, k.fatherId);
      }
    }
    let best = 0;
    for (const [id, n] of score) if (n > (score.get(best) ?? 0)) best = id;
    return best;
  }

  private groups(w: World): Map<Kind, Animal[]> {
    const groups = new Map<Kind, Animal[]>();
    for (const a of w.animals) {
      if (a.dead || a.kind === 'uovo' || a.kind === 'fuco' || a.kind === 'regina' || a.kind === 'vespa') continue;
      const k = speciesOf(a.kind);
      const g = groups.get(k);
      if (g) g.push(a);
      else groups.set(k, [a]);
    }
    return groups;
  }

  private sample(w: World): void {
    for (const [kind, g] of this.groups(w)) {
      const spread = (t: Trait): Spread => {
        const v = new Float64Array(g.length);
        for (let i = 0; i < v.length; i++) v[i] = g[i].genes[t];
        v.sort();
        let sum = 0;
        for (let i = 0; i < v.length; i++) sum += v[i];
        const at = (q: number): number => v[Math.round(q * (v.length - 1))];
        return [sum / v.length, at(0.1), at(0.9)];
      };
      let hues: number[] | null = null;
      let flowers: number[] | null = null;
      if (kind === 'farfalla') {
        hues = new Array<number>(HUES).fill(0);
        for (const a of g) hues[Math.floor(a.genes.hue * HUES) % HUES]++;
        flowers = new Array<number>(HUES).fill(0);
        for (const p of w.plants) if (p.bloom > 0.4) flowers[Math.floor(p.hue * HUES) % HUES]++;
      }
      const list = this.series.get(kind) ?? [];
      list.push({ time: w.time, n: g.length, gen: g.reduce((m, a) => Math.max(m, a.gen), 0), size: spread('size'), speed: spread('speed'), sense: spread('sense'), cold: spread('cold'), dry: spread('dry'), immune: spread('immune'), bold: spread('bold'), mind: spread('mind'), firm: spread('firm'), idle: spread('idle'), hues, flowers });
      this.series.set(kind, list);
    }
    // Quando la storia si allunga si dirada, ma l'inizio resta sempre.
    if (Math.max(...[...this.series.values()].map((l) => l.length)) > MAX) {
      for (const [k, l] of this.series) this.series.set(k, l.filter((_, i) => i % 2 === 0));
      this.every *= 2;
    }
  }
}
