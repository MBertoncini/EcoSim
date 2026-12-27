import { isBeast } from './fauna.ts';
import { VERT, type Beast, type Kind } from './species.ts';
import { YEAR, dist, hidden, type Animal, type World } from './world.ts';

/** Di cosa parla un ricordo. */
export type Tema = 'pericolo' | 'cibo' | 'scorta' | 'rivale' | 'compagno' | 'lutto';
/** Cosa era successo: decide la scenetta che riaffiora. */
export type Fatto =
  | 'inseguito' | 'preso' | 'avvisato' | 'confine'
  | 'erba' | 'bacche' | 'ghiande' | 'preda' | 'carcassa'
  | 'sepolta' | 'sconfitta' | 'vittoria' | 'spettatore'
  | 'madre' | 'figlio' | 'fratello' | 'amore' | 'gioco' | 'gruppo'
  | 'perso' | 'sparito';

/** Qualcosa che un individuo ha vissuto, o che qualcuno gli ha insegnato. */
export interface Ricordo {
  of: Tema;
  what: Fatto;
  x: number;
  y: number;
  /** L'altro individuo della scena, o la scorta; 0 se non c'è. */
  who: number;
  name: string;
  /** La specie dell'altro: predatore, preda, compagno. */
  kind: Kind | null;
  /** Quando è successo, e quando è stato confermato l'ultima volta. */
  born: number;
  t: number;
  force: number;
  /** Quante volte è stato confermato. */
  n: number;
  /** L'ultima volta che è riaffiorato. */
  seen: number;
  /** Chi gliel'ha insegnato; vuoto se l'ha vissuto. */
  from: string;
}

/** Un ricordo che sta riaffiorando adesso. */
export interface Lampo {
  m: Ricordo;
  t: number;
}

/** Qualcosa che un animale sta andando a fare per via di ciò che ricorda. */
export interface Impegno {
  why: 'scorta' | 'cibo' | 'veglia' | 'cerca' | 'guarda' | 'cede' | 'saluta';
  x: number;
  y: number;
  /** L'individuo, o la scorta, di cui si tratta. */
  who: number;
  name: string;
  until: number;
  /** Secondi da passare sul posto. */
  hold: number;
  label: string;
}

export interface Scorta {
  id: number;
  x: number;
  y: number;
  sp: number;
}

/** Quanti ricordi regge un individuo tipico: il potenziale della specie. */
export const POSTI: Record<Beast, number> = {
  lucertola: 2, biscia: 2, vipera: 2, riccio: 4, cuculo: 4, topo: 6, rondine: 5, gruccione: 5, pipistrello: 6, lepre: 6, pettirosso: 6, picchio: 6,
  marmotta: 7, allocco: 7, capriolo: 8, cicogna: 7, camoscio: 8, cinciallegra: 8, aquila: 8, cinghiale: 10, volpe: 11, orso: 12, lupo: 14, scoiattolo: 14, corvo: 16,
};
/** Quanti posti può occupare al massimo ogni tema: nessuno vive solo di ghiande. */
const QUOTA: Record<Tema, number> = { pericolo: 0.7, cibo: 0.4, scorta: 0.7, rivale: 0.4, compagno: 0.5, lutto: 0.25 };
/** Quanto dura un ricordo rispetto agli altri. I legami si scordano piano. */
const DURATA: Record<Tema, number> = { pericolo: 1, cibo: 0.8, scorta: 1, rivale: 1.5, compagno: 3, lutto: 2.5 };
/** Sotto questa forza un ricordo è perduto. */
export const PERDUTO = 0.1;
/** Quanto vicino bisogna passare perché un posto risvegli un ricordo. */
const VICINO = 15;
/** Un ricordo non torna in mente di continuo. */
const PAUSA = 70;

/** Il numero di ricordi che un individuo può tenere: specie e gene insieme. */
export const posti = (a: Animal): number => (isBeast(a) ? Math.max(1, Math.round(POSTI[a.kind] * (1 + 1.4 * (a.genes.mind - 1)))) : 0);

/** Quanto è vivo un ricordo adesso, 0..1. Si calcola solo quando serve: nessuno conta i minuti. */
export function vivo(a: Animal, m: Ricordo, time: number): number {
  const lasts = YEAR * 0.5 * a.genes.mind ** 1.5 * DURATA[m.of] * (1 + 0.4 * Math.min(4, m.n - 1));
  return m.force * Math.exp(-Math.max(0, time - m.t) / lasts);
}

type Nuovo = Pick<Ricordo, 'of' | 'what' | 'x' | 'y' | 'force'> & Partial<Ricordo>;

/** Le menti degli animali. I ricordi stanno in ogni animale; qui c'è come nascono, sbiadiscono e tornano. */
export class Mente {
  /** Ghiande e pigne sepolte, per proprietario. Restano nella terra anche se lui le scorda. */
  larder = new Map<number, Scorta[]>();
  /** Scorte ritrovate, scordate e germogliate. */
  found = 0;
  lost = 0;
  /** Ricordi passati da un animale a un altro. */
  taught = 0;

  /** Fissa un ricordo, o rinforza quello che c'è già. Se non c'è posto cade il più debole. */
  remember(w: World, a: Animal, r: Nuovo): Ricordo | null {
    if (!isBeast(a) || a.dead) return null;
    const near = r.of === 'scorta' ? 0 : 20;
    const same = a.memory.find((m) => m.of === r.of && (r.who && r.of !== 'pericolo' ? m.who === r.who : r.of !== 'compagno' && r.of !== 'rivale' && (m.kind === (r.kind ?? null)) && dist(m.x - r.x, m.y - r.y) < near));
    if (same) {
      if (w.time - same.t > 20) same.n++;
      same.force = Math.min(1, Math.max(r.force, vivo(a, same, w.time) + 0.25 * r.force));
      same.t = w.time;
      same.x = r.x;
      same.y = r.y;
      // Un fratello resta tale anche se poi si gioca insieme.
      if (r.of === 'rivale' || r.of === 'pericolo') same.what = r.what;
      if (r.who) (same.who = r.who), (same.name = r.name ?? same.name);
      if (!r.from) same.from = '';
      return same;
    }
    const room = posti(a);
    const share = Math.max(1, Math.ceil(room * QUOTA[r.of]));
    const live = a.memory.filter((m) => vivo(a, m, w.time) >= PERDUTO);
    const kin = live.filter((m) => m.of === r.of);
    const pool = kin.length >= share ? kin : live.length >= room ? live : null;
    if (pool) {
      const weak = pool.reduce((p, q) => (vivo(a, q, w.time) < vivo(a, p, w.time) ? q : p));
      if (vivo(a, weak, w.time) > r.force) {
        a.memory = live;
        return null;
      }
      live.splice(live.indexOf(weak), 1);
    }
    const m: Ricordo = { who: 0, name: '', kind: null, born: w.time, t: w.time, n: 1, seen: w.time, from: '', ...r };
    live.push(m);
    a.memory = live;
    return m;
  }

  forget(a: Animal, m: Ricordo): void {
    a.memory = a.memory.filter((o) => o !== m);
    if (a.recall?.m === m) a.recall = null;
  }

  /** Il ricordo di un individuo, se c'è ancora. */
  about(w: World, a: Animal, of: Tema, who: number): Ricordo | undefined {
    for (const m of a.memory) if (m.of === of && m.who === who && vivo(a, m, w.time) >= PERDUTO) return m;
    return undefined;
  }

  bond(w: World, a: Animal, b: Animal): number {
    const m = a.memory.length ? this.about(w, a, 'compagno', b.id) : undefined;
    return m ? vivo(a, m, w.time) : 0;
  }

  /** Vero se sa di avere perso contro l'altro, o di averlo visto vincere. */
  yields(w: World, a: Animal, b: Animal): boolean {
    const m = this.about(w, a, 'rivale', b.id);
    return !!m && m.what !== 'vittoria' && vivo(a, m, w.time) > 0.25;
  }

  /** Quanto un posto fa paura a questo individuo, 0..1: ciò che ricorda, più l'odore di paura che sentono tutti. */
  fear(w: World, a: Animal, x: number, y: number): number {
    let top = 0;
    for (const m of a.memory) {
      if (m.of !== 'pericolo') continue;
      const d = dist(m.x - x, m.y - y);
      if (d < 38) top = Math.max(top, vivo(a, m, w.time) * (1 - d / 38));
    }
    return Math.min(1, 0.25 * w.paura.danger[w.paura.zone(x, y)] + top);
  }

  /** Quanto prima riconosce un nemico: chi non ne ha mai visto uno se ne accorge tardi. */
  knows(w: World, a: Animal, foe: Animal): number {
    let kind = 0;
    let self = 0;
    for (const m of a.memory) {
      if (m.of !== 'pericolo' || m.kind !== foe.kind) continue;
      const v = vivo(a, m, w.time);
      kind = Math.max(kind, v);
      if (m.who === foe.id) self = Math.max(self, v);
    }
    return 0.94 + 0.26 * kind + 0.1 * self;
  }

  /** Il posto migliore che ricorda per mangiare, abbastanza lontano da valere il viaggio. */
  pantry(w: World, a: Animal, reach: number): Ricordo | undefined {
    let best: Ricordo | undefined;
    let top = 0;
    const fruit = w.yearPhase > 0.4 && w.yearPhase < 0.95;
    for (const m of a.memory) {
      if (m.of !== 'cibo' || ((m.what === 'bacche' || m.what === 'ghiande') && !fruit) || (m.what === 'carcassa' && w.time - m.t > 60)) continue;
      const d = dist(m.x - a.x, m.y - a.y);
      if (d < 24 || d > reach) continue;
      const s = (vivo(a, m, w.time) - 0.6 * this.fear(w, a, m.x, m.y)) / (40 + d);
      if (s <= top || vivo(a, m, w.time) < 0.2) continue;
      top = s;
      best = m;
    }
    return best;
  }

  // ---------------------------------------------------------------- scorte

  bury(w: World, a: Animal, sp: number, x: number, y: number): void {
    const list = this.larder.get(a.id) ?? [];
    if (list.length >= 24) return;
    const s: Scorta = { id: w.newId(), x, y, sp };
    list.push(s);
    this.larder.set(a.id, list);
    this.remember(w, a, { of: 'scorta', what: 'sepolta', x, y, who: s.id, force: 0.8 });
  }

  /** La scorta più comoda tra quelle che ricorda. */
  cache(w: World, a: Animal, reach: number): Ricordo | undefined {
    let best: Ricordo | undefined;
    let near = reach;
    for (const m of a.memory) {
      if (m.of !== 'scorta' || vivo(a, m, w.time) < PERDUTO) continue;
      const d = dist(m.x - a.x, m.y - a.y) * (1 + this.fear(w, a, m.x, m.y));
      if (d >= near) continue;
      near = d;
      best = m;
    }
    return best;
  }

  /** Vero se la scorta c'era. */
  unearth(a: Animal, id: number): boolean {
    const list = this.larder.get(a.id);
    const i = list?.findIndex((s) => s.id === id) ?? -1;
    if (i < 0) return false;
    list!.splice(i, 1);
    if (!list!.length) this.larder.delete(a.id);
    this.found++;
    return true;
  }

  /** Una volta al secondo. In primavera ciò che nessuno ha dissotterrato marcisce o germoglia. */
  tick(w: World): void {
    if (!this.larder.size || w.yearPhase < 0.1 || w.yearPhase > 0.4) return;
    for (let i = 0; i < 6 && this.larder.size; i++) this.rot(w);
  }

  private rot(w: World): void {
    const [id, list] = this.larder.entries().next().value!;
    const s = list.pop();
    if (!list.length) this.larder.delete(id);
    if (!s) return;
    const a = w.animal(id);
    const m = a?.memory.find((o) => o.of === 'scorta' && o.who === s.id);
    if (a && m) this.forget(a, m);
    this.lost++;
    if (!w.rng.chance(0.03)) return;
    if (w.sprout(s.sp, s.x, s.y) && a) w.tell(a, s.sp === 2 ? 'ha scordato una pigna, ed è nato un abete' : 'ha scordato una ghianda, ed è nata una quercia');
  }

  // -------------------------------------------------------------- insegnare

  /** Passa all'allievo un ricordo utile che ancora non ha. */
  teach(w: World, from: Animal, to: Animal): Ricordo | null {
    const m = from.memory
      .filter((o) => (o.of === 'pericolo' || (o.of === 'cibo' && o.what !== 'carcassa')) && vivo(from, o, w.time) > 0.3 && !to.memory.some((q) => q.of === o.of && dist(q.x - o.x, q.y - o.y) < 20))
      .sort((p, q) => vivo(from, q, w.time) - vivo(from, p, w.time))[0];
    if (!m) return null;
    const got = this.remember(w, to, { of: m.of, what: m.what, x: m.x, y: m.y, who: m.of === 'pericolo' ? m.who : 0, name: m.name, kind: m.kind, force: 0.7 * vivo(from, m, w.time), from: from.name });
    if (got) this.taught++;
    return got;
  }

  // ------------------------------------------------------------- riaffiorare

  /** Riporta alla mente un ricordo: finché dura lo si può vedere. */
  flash(w: World, a: Animal, m: Ricordo): void {
    a.recall = { m, t: w.time };
    m.seen = w.time;
  }

  /** Un posto già visto o un individuo che si conosce risvegliano un ricordo. */
  surface(w: World, a: Animal): Ricordo | null {
    if (a.recall && w.time - a.recall.t > 7) a.recall = null;
    if (a.recall || !a.memory.length) return null;
    let best: Ricordo | null = null;
    let top = 0.18;
    for (const m of a.memory) {
      if (w.time - m.seen < PAUSA) continue;
      let v = vivo(a, m, w.time);
      if (v <= top) continue;
      if (m.of === 'compagno' || m.of === 'rivale') {
        const b = w.animal(m.who);
        if (!b || b.dead || hidden(b) || dist(b.x - a.x, b.y - a.y) > VICINO) continue;
      } else if (dist(m.x - a.x, m.y - a.y) > VICINO) continue;
      if (m.of === 'lutto' || m.of === 'pericolo') v *= 1.3;
      if (v <= top) continue;
      top = v;
      best = m;
    }
    if (best) this.flash(w, a, best);
    return best;
  }

  /** La vista di un nemico riporta alla mente l'ultima volta. */
  sight(w: World, a: Animal, foe: Animal): void {
    let best: Ricordo | undefined;
    let top = 0.15;
    for (const m of a.memory) {
      if (m.of !== 'pericolo' || m.kind !== foe.kind || w.time - m.seen < 12) continue;
      const v = vivo(a, m, w.time) + (m.who === foe.id ? 0.5 : 0);
      if (v <= top) continue;
      top = v;
      best = m;
    }
    if (best) this.flash(w, a, best);
  }
}

const chi = (k: Kind | null): string => (k && k in VERT ? VERT[k as Beast].article : 'qualcuno');
const capo = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Un ricordo a parole, dal punto di vista di chi lo ha. */
export function racconta(a: Animal, m: Ricordo): string {
  const o = a.female ? 'a' : 'o';
  const heard = m.from ? ` (da ${m.from})` : '';
  switch (m.what) {
    case 'inseguito': return m.from ? `Qui caccia ${chi(m.kind)}${heard}` : `Qui ${chi(m.kind)}, ${m.name}, l’ha inseguit${o}`;
    case 'preso': return m.name ? `Qui ${chi(m.kind)} ha preso ${m.name}${heard}` : `Qui caccia ${chi(m.kind)}${heard}`;
    case 'avvisato': return `Qui è stato visto ${chi(m.kind)}${heard}`;
    case 'confine': return `Oltre questo punto comanda il branco di ${m.name}${heard}`;
    case 'erba': return `Qui l’erba era alta${heard}`;
    case 'bacche': return `Qui c’erano bacche mature${heard}`;
    case 'ghiande': return `Qui cadevano le ghiande${heard}`;
    case 'preda': return `Qui ha trovato da mangiare: ${chi(m.kind) === 'qualcuno' ? 'piccole prede' : chi(m.kind)}${heard}`;
    case 'carcassa': return `Qui c’era una carcassa${heard}`;
    case 'sepolta': return 'Qui ha sepolto una scorta';
    case 'sconfitta': return `${m.name} l’ha battut${o} in duello`;
    case 'vittoria': return `Ha battuto ${m.name} in duello`;
    case 'spettatore': return `Ha visto ${m.name} vincere un duello`;
    case 'madre': return `${m.name}, sua madre`;
    case 'figlio': return `${m.name}, nat${m.name.endsWith('a') ? 'a' : 'o'} da lei`;
    case 'fratello': return `${m.name}, cresciut${m.name.endsWith('a') ? 'a' : 'o'} nella stessa tana`;
    case 'amore': return `${m.name}, con cui ha avuto dei piccoli`;
    case 'gioco': return `Giocava con ${m.name}`;
    case 'gruppo': return `${capo(m.name)}, che gli sta spesso vicino`.replace('gli', a.female ? 'le' : 'gli');
    case 'perso': return `Qui è mort${m.name.endsWith('a') ? 'a' : 'o'} ${m.name}`;
    case 'sparito': return `Qui ha cercato ${m.name}, senza trovarl${m.name.endsWith('a') ? 'a' : 'o'}`;
  }
}
