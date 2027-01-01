import { LASCIA, NONFUGGE, brucia, cervello, credeDiCorrere, decideFuga, fiatone, immagina, impara, percepisce, respiro, sente, sperata, type Attesa, type Cervello, type Idea, type Senso, type Traccia } from '../cervello.ts';
import { ALOOF, dependent } from '../fauna.ts';
import { BUSHES } from '../frutti.ts';
import { CREEP, HIDING, STILL } from '../paura.ts';
import { RAZZIA } from '../razzia.ts';
import { ANIMALS, SIZE, VERT, type Beast, type Kind } from '../species.ts';
import type { Stimolo } from '../stimoli.ts';
import { vivo } from '../mente.ts';
import { DT, YEAR, dist, hidden, mature, type Animal, type Corpse, type World } from '../world.ts';

/**
 * La volpe e l'orso scelgono anche cosa mangiare.
 *
 * Non c'è una graduatoria dei cibi. Naso, orecchie, occhi e memoria dicono cosa c'è in giro; per ogni cosa l'animale immagina quanta
 * strada, quanto tempo, quanta probabilità, quanto gli serve quell'energia adesso e cosa rischia, e va dove gli conviene.
 * Anche fermarsi ad ascoltare o alzarsi in piedi ad annusare sono strade: valgono quello che potrebbero fargli scoprire.
 */
type Bestia = Animal & { kind: Beast };
export type Fonte = 'carcassa' | 'contesa' | 'attesa' | 'frutti' | 'ghiande' | 'miele' | 'pesce' | 'tana' | 'preda' | 'ricordo' | 'radici' | 'cerca' | 'sente';

/** Qualcosa da mangiare, o un modo di trovarlo, come lo immagina lui. */
export interface Meta {
  fonte: Fonte;
  nome: string;
  /** Di chi o di cosa si tratta, quando ha un nome suo. */
  id: number;
  x: number;
  y: number;
  /** Con cosa se n'è accorto. */
  come: Senso | 'memoria' | 'istinto';
  /** Quanto forte gli arriva, 0..1. */
  forza: number;
  /** Energia che ne ricaverebbe. */
  resa: number;
  riesce: number;
  tempo: number;
  rischio: number;
  vale: number;
}
/** Il balzo della volpe: da dove, verso dove, da quanto e per quanto è in aria. */
interface Salto {
  x0: number;
  y0: number;
  x: number;
  y: number;
  t: number;
  dura: number;
  alto: number;
}
export interface Menu {
  /** Quando ha scelto cosa mangiare l'ultima volta. */
  t: number;
  meta: Meta | null;
  /** Ciò che sente in giro adesso, dal più forte: lo legge anche il pannello. */
  odori: { nome: string; forza: number; come: Meta['come'] }[];
  /** Il pericolo, tenuto separato dalla preda: chi caccia può essere cacciato. */
  pericolo: Traccia | null;
  fuga: (Idea & { t: number }) | null;
  /** Da quando sta immobile sperando di non farsi notare. */
  gelo: number;
  /** Di quanto si sbaglia sul punto da cui viene il fruscio, in unità, e quando ha riascoltato. */
  ex: number;
  ey: number;
  salto: Salto | null;
  /** Fin quando il naso o le orecchie lavorano meglio perché si è fermato apposta, e dove l'ha fatto. */
  attento: number;
  ax: number;
  ay: number;
  at: number;
  /** Quanto gli rende al secondo andare in giro senza una traccia: lo impara. */
  giro: number;
  /** Ciò che ha appena provato o lasciato, e fino a quando non ci ripensa. */
  no: number;
  finoA: number;
  /** L'ultima casa con dei piccoli che ha fiutato. */
  casa: number;
}
const nuovo = (): Menu => ({ t: -9, meta: null, odori: [], pericolo: null, fuga: null, gelo: 0, ex: 0, ey: 0, salto: null, attento: -9, ax: -999, ay: -999, at: -999, giro: 0.0045, no: 0, finoA: 0, casa: 0 });
export const menu = (a: Animal): Menu => (cervello(a).menu ??= nuovo());
export const SCEGLIE = new Set<Kind>(['volpe', 'orso']);

/** Ciò che il corpo sa già fare: sono i gesti della fauna, qui si decide soltanto quale. */
export interface Gesti {
  carcassa(a: Bestia, provide: boolean, c: Corpse): boolean;
  scova(a: Bestia, cosa: Fonte): void;
  caccia(a: Bestia, provide: boolean): void;
  scorge(a: Bestia): Animal | undefined;
  fiuta(a: Bestia, r: number): Animal | undefined;
  attesa(a: Animal, b: Bestia): Attesa;
  pasto(k: Kind): number;
  calma(a: Animal): false;
  ripara(a: Bestia, folto: number): boolean;
  avvisa(a: Bestia, foe: Animal): void;
}

const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const rampa = (a: number, b: number, v: number): number => clamp((v - a) / (b - a));
const verso = (a: Animal, x: number, y: number): number => Math.atan2(y - a.y, x - a.x);

// ------------------------------------------------------------------ il corpo e i suoi bisogni

/** Prima del letargo l'orso ha una fame che non si spegne; al risveglio gli resta quella dell'inverno. */
export function ingordigia(w: World, a: Animal): number {
  if (a.kind !== 'orso' || !mature(a)) return 0;
  const p = w.yearPhase;
  return p > 0.4 ? rampa(0.42, 0.66, p) : p < 0.16 ? 0.4 * (1 - rampa(0.03, 0.16, p)) : 0;
}
/** Quanto gli serve quell'energia: un boccone da affamato vale molto più dello stesso boccone da sazio. */
export function serve(w: World, a: Animal, resa: number): number {
  const e = a.energy;
  const f = Math.min(1, e + resa);
  return (1.3 + 0.9 * ingordigia(w, a)) * ((1 - e) ** 2 - (1 - f) ** 2) + 0.55 * ingordigia(w, a) * (f - e);
}
/** Quanto può in una contesa: il peso conta, le ferite e la debolezza anche. */
const forza = (b: Animal): number => VERT[b.kind as Beast].mass * (b.kind === 'orso' ? 1.5 : 1) * b.genes.size * (mature(b) ? 1 : 0.45) * (1 - 0.55 * b.ferite) * (0.6 + 0.4 * b.energy) * (b.ill ? 0.75 : 1);
/** Quanto si aspetta di spuntarla contro quelli lì, tutti insieme. L'esperienza corregge. */
export function spunta(a: Animal, altri: readonly Animal[]): number {
  let loro = 0;
  for (const b of altri) loro += forza(b);
  const mia = forza(a) ** 1.6;
  return sperata(cervello(a), 'lupo', mia / (mia + loro ** 1.6 + 0.01));
}

/** Quanto gli costa la pelle: gli audaci ci tengono meno, chi è già ferito di più. */
const pelle = (a: Animal): number => 2 * (1.6 - 0.6 * a.genes.bold) * (1 + 0.6 * a.ferite + 0.4 * a.fear);

const una = (k: Kind): string => (k in VERT ? VERT[k as Beast].article : ANIMALS[k].name.toLowerCase());
const quanti = (n: number): string => (n === 1 ? 'un lupo' : `${n} lupi`);

const TENDE = 'tende l’orecchio, immobile';
const BALZA = 'scatta in aria e piomba dall’alto';
const RITTO = 'si alza in piedi ad annusare';
const FERMA = 'si ferma ad ascoltare';
const ATTENDE = 'aspetta il suo turno: ci sono i lupi';
const CARICA = 'carica il lupo';
const RIZZA = 'si alza in piedi e affronta i lupi';
const FRAPPONE = 'si mette davanti ai piccoli';
export const TANA = 'trattiene il fiato nella tana';
/** Fin dove la volpe sente un topo che si muove, e fin dove sa saltare. */
const ORECCHIO = 78;
const SALTO = 14;
/** Quanto è largo ciò che copre con le zampe davanti, quando atterra. */
const ZAMPE = 2;

export class Golosi {
  /** Balzi tentati e riusciti, contese vinte e perse: la vita di volpi e orsi in numeri. */
  balzi = 0;
  centri = 0;
  vinte = 0;
  perse = 0;
  private w: World;
  private g: Gesti;
  constructor(w: World, g: Gesti) {
    this.w = w;
    this.g = g;
  }

  // ---------------------------------------------------------------- cosa c'è da mangiare

  /** Il naso e le orecchie arrivano più lontano quando ci si ferma apposta, meno sotto la pioggia. */
  private sensi(a: Animal, m: Menu): number {
    return a.genes.sense * (this.w.time < m.attento ? 1.6 : 1) * (this.w.rain > 0 ? 0.65 : 1);
  }
  private rivali(a: Animal, c: Corpse): Animal[] {
    const out: Animal[] = [];
    for (const k of ['lupo', 'orso'] as const) for (const b of this.w.fauna.others(k)) if (b !== a && !b.dead && !b.gone && !hidden(b) && !dependent(b) && b.motherId !== a.id && a.motherId !== b.id && dist(b.x - c.x, b.y - c.y) < 24) out.push(b);
    return out;
  }

  /** Mette in fila ciò che percepisce. Non decide niente: immagina soltanto com'è, quanto rende e cosa rischia. */
  private fiuta(a: Bestia, m: Menu, provide: boolean): Meta[] {
    const { w, g } = this;
    const orso = a.kind === 'orso';
    const v = VERT[a.kind];
    const c = cervello(a);
    const acuto = this.sensi(a, m);
    const out: Meta[] = [];
    const tieni = pelle(a);
    const passo = v.walk * 1.35;
    /** Il pericolo che sa di avere vicino a quel posto: chi ha visto, e ciò che ricorda. */
    const teme = (x: number, y: number): number => {
      const p = m.pericolo;
      const vicino = p ? p.sicuro * (p.kind === 'aquila' ? 0.25 : 0.7) * Math.exp(-dist(p.x - x, p.y - y) / 45) : 0;
      return clamp(vicino + (orso ? 0.08 : 0.22) * w.mente.fear(w, a, x, y));
    };
    const di = (fonte: Fonte, nome: string, id: number, x: number, y: number, come: Meta['come'], f: number, resa: number, riesce: number, lavoro: number, rischio = 0, danno = 0): void => {
      if ((m.no === id && id && w.time < m.finoA) || resa <= 0) return;
      const d = dist(x - a.x, y - a.y);
      const tempo = d / passo + lavoro;
      const pericolo = clamp(rischio + teme(x, y));
      // Conta quanto rende per il tempo che ci vuole: il pasto migliore in capo al prato può valere meno di quello mediocre qui.
      const utile = provide ? Math.max(serve(w, a, resa), 0.7 * resa) : serve(w, a, resa);
      let vale = ((utile * riesce) / (tempo + 12)) * 24 - (tempo / v.drain) * 0.35 - tieni * 0.3 * pericolo * (0.3 + 0.7 * riesce) - danno;
      if (m.meta?.fonte === fonte && m.meta.id === id) vale += 0.03 * a.genes.firm + 0.12 * Math.max(0, vale);
      out.push({ fonte, nome, id, x, y, come, forza: clamp(f), resa, riesce, tempo, rischio: pericolo, vale });
    };

    // Carne: l'odore di una carcassa va lontano, e chi c'è già attorno decide quanto costa.
    const nasoCarne = (orso ? 190 : 90) * acuto;
    w.corpses.forEach((o) => {
      if (o.meat <= 0.03) return;
      const d = dist(o.x - a.x, o.y - a.y);
      const f = (0.45 + 0.55 * Math.min(1, o.meat / 2)) * (1.15 - d / nasoCarne);
      if (f <= 0.12) return;
      const mangia = Math.min(1 - a.energy, o.meat / (0.35 + v.mass * 0.25), 0.95);
      const id = this.chiave(o);
      const altri = d < 85 * acuto ? this.rivali(a, o) : [];
      if (!altri.length) return di('carcassa', `mangiare la carcassa di ${una(o.kind)}`, id, o.x, o.y, d < 60 ? 'vista' : 'olfatto', f, provide ? 0.35 : mangia, 0.96, mangia / 0.05);
      const lupi = altri.filter((b) => b.kind === 'lupo');
      // Quando avranno finito loro qualcosa resta, ma chissà quanto.
      const resta = Math.min(mangia, (o.meat * Math.exp(-0.2 * altri.length)) / (0.35 + v.mass * 0.25)) * 0.6;
      const chi = lupi.length ? quanti(lupi.length) : 'l’altro orso';
      di('attesa', `aspettare che ${chi} ${lupi.length > 1 ? 'abbiano' : 'abbia'} finito`, id, o.x, o.y, 'vista', f, resta, 0.6, 30 + 14 * altri.length + resta / 0.05, orso ? 0 : 0.16 * lupi.length);
      if (!orso) return;
      const p = spunta(a, altri);
      di('contesa', `contendere la carcassa a ${chi}`, id, o.x, o.y, 'vista', f, mangia, p, 5 + mangia / 0.05, 0, (1 - p) * 0.05 * pelle(a) * Math.min(1.4, 0.5 + 0.3 * altri.length));
    });

    // Frutti: li fiuta da vicino l'una, da lontano l'altro, e sa quanti ne restano sul ramo.
    if (!provide && w.yearPhase >= 0.33) {
      const r = (orso ? 115 : 48) * acuto;
      const morso = orso ? 0.05 : 0.03;
      let top: Meta | undefined;
      for (const b of w.frutti.bushes) {
        if (b.fruit <= 0.12 || b.ripe <= 0.8) continue;
        const d = dist(b.x - a.x, b.y - a.y);
        if (d >= r || w.steep(b.x, b.y) >= 1.5) continue;
        const n = out.length;
        di('frutti', `mangiare ${BUSHES[b.sp].berry}`, b.id, b.x, b.y, 'olfatto', b.fruit * (1.2 - d / r), Math.min(1 - a.energy, b.fruit), 0.98, Math.min(1 - a.energy, b.fruit) / morso);
        const x = out[n];
        if (!x) continue;
        out.length = n;
        if (!top || x.vale > top.vale) top = x;
      }
      if (top) out.push(top);
    }

    // Una casa con dei piccoli dentro si tradisce con odore e pigolii; i genitori però ci sono.
    const casa = w.fauna.razzie.annusa(a);
    if (casa) m.casa = casa.id;
    const d = m.casa ? w.fauna.den(m.casa) : undefined;
    if (d && w.fauna.razzie.aperta(a, d)) {
      let loro = 0;
      for (const b of w.fauna.others(d.kind)) if (b.home === d.id && !b.dead && mature(b) && dist(b.x - d.x, b.y - d.y) < 90) loro += VERT[b.kind as Beast].mass * b.genes.bold * 1.7;
      const mio = v.mass * a.genes.size;
      const [gusto, scava] = w.fauna.razzie.gusto(a.kind, d.kind);
      // Più c'è da scavare e più i genitori pesano, meno ci crede.
      di('tana', `cercare i piccoli di ${VERT[d.kind].article}`, d.id, d.x, d.y, 'olfatto', 0.3 + 0.7 * d.odore, Math.min(0.55, 0.16 + 0.12 * VERT[d.kind].mass), clamp(0.35 + 0.35 * gusto, 0, 0.75) * (mio / (mio + 1.4 * loro)), 7 + 2.2 * scava, 0.35 * (loro / (loro + mio)));
    }

    if (orso) {
      if (!provide) {
        if (w.season < 3) for (const n of w.nests) {
          if (n.type !== 'alveare' || n.food <= 22) continue;
          const via = dist(n.x - a.x, n.y - a.y);
          if (via < 130 * acuto) di('miele', 'rubare il miele', n.id, n.x, n.y, 'olfatto', 1.1 - via / (130 * acuto), 0.45, 0.95, 5, 0, 0.05);
        }
        if (w.yearPhase > 0.5) {
          const t = w.frutti.nutTree(w, a.x, a.y, 80 * acuto, false);
          if (t) di('ghiande', 'cercare ghiande sotto le querce', t.id, t.x, t.y, 'olfatto', t.nuts, Math.min(1 - a.energy, t.nuts * 5), 0.95, Math.min(1 - a.energy, t.nuts * 5) / 0.03);
        }
        if (w.yearPhase >= 0.47 && w.yearPhase <= 0.75) {
          let trota: Animal | undefined;
          let near = 230;
          let banco = 0;
          w.around(a.x, a.y, near, (b, via) => {
            if (b.kind !== 'trota' || !w.inStream(b.x, b.y)) return;
            if (via < 60) banco++;
            if (via < near) [near, trota] = [via, b];
          });
          // Ogni tuffo di zampa è una scommessa: dopo tante volte sa quante ne prende.
          const p = sperata(c, 'trota', 0.4);
          if (trota) di('pesce', 'pescare le trote che risalgono', trota.id, trota.x, trota.y, near < 60 ? 'vista' : 'memoria', clamp(0.3 + 0.2 * banco), Math.min(1 - a.energy, 0.6), clamp(p + 0.12 * Math.min(4, banco)), 6 / p + 6);
        }
        di('radici', w.season === 0 ? 'scavare radici e larve' : w.season === 2 ? 'spigolare tra le foglie' : 'brucare erbe e bacche sparse', 0, a.x, a.y, 'istinto', 0.2, Math.min(1 - a.energy, 0.22), 1, 35);
      }
    } else {
      for (const [b, come] of this.prede(a, acuto)) {
        const via = dist(b.x - a.x, b.y - a.y);
        const topo = b.kind === 'topo';
        const bestia = b.kind in VERT;
        const fugge = b.state === 'fugge' && b.kind !== 'topo';
        const at = bestia ? g.attesa(a, b as Bestia) : undefined;
        const p = sperata(c, b.kind, topo ? 0.62 : at?.presa ?? 0.5) * (topo || !bestia ? 0.85 : 0.62 * (fugge ? 0.5 : 1) * Math.min(1, 0.45 + 0.55 * a.breath)) * (come === 'vista' ? 1 : 0.8) * Math.exp(-via / 190);
        const nome = topo ? `cacciare il topo che ${come === 'udito' ? 'sente frusciare' : come === 'vista' ? 'vede' : 'fiuta'}` : `cacciare ${una(b.kind)}`;
        di('preda', nome, b.id, b.x, b.y, come, 1.1 - via / (120 * acuto), Math.min(0.95, g.pasto(b.kind)), p, topo ? 8 : 16, 0, topo ? 0.004 : 0.03);
      }
    }

    // I posti dove ha mangiato bene.
    if (!provide) {
      const r = w.mente.pantry(w, a, 260);
      if (r) di('ricordo', r.what === 'carcassa' ? 'tornare dove c’era una carcassa' : r.what === 'bacche' ? 'tornare dove c’erano le bacche' : 'tornare dove ha già mangiato', -Math.round(r.born * 10), r.x, r.y, 'memoria', vivo(a, r, w.time), 0.35, 0.45 * vivo(a, r, w.time), 12);
    }
    // Andare in giro, e fermarsi a sentire: quanto valgono dipende da cosa si aspetta di scoprire.
    if (!orso) di('cerca', 'cercare altrove', 0, a.x, a.y, 'istinto', 0.2, Math.min(1, m.giro * 40), 1, 40);
    const nuovoQui = clamp(1 - Math.exp(-dist(a.x - m.ax, a.y - m.ay) / 55) + (w.time - m.at) / 160);
    if (w.time > m.attento) di('sente', orso ? 'alzarsi in piedi ad annusare' : 'fermarsi ad ascoltare', 0, a.x, a.y, 'istinto', 0.2, orso ? 0.4 : 0.28, 0.42 * nuovoQui * (w.rain > 0 ? 0.6 : 1), 14);
    return out;
  }
  /** Una carcassa non ha un numero: la riconosce da dov'è. */
  private chiave(c: Corpse): number {
    return -(Math.round(c.x) * 10000 + Math.round(c.y));
  }

  /** Le prede di cui la volpe si accorge, e con quale senso. */
  private prede(a: Bestia, acuto: number): [Animal, Senso][] {
    const { w, g } = this;
    const out: [Animal, Senso][] = [];
    const prendi = (b: Animal | undefined, come: Senso): void => void (b && !out.some(([o]) => o === b) && !this.scarta(a, b) && out.push([b, come]));
    prendi(g.scorge(a), 'vista');
    // I passi di un topo si sentono sotto l'erba, le foglie e la neve; fermo, tace.
    let topo: Animal | undefined;
    let near = ORECCHIO * acuto * this.silenzio(a);
    for (const b of w.fauna.others('topo')) {
      if (b.dead || hidden(b) || !b.moving) continue;
      const d = dist(b.x - a.x, b.y - a.y);
      if (d < near && !this.scarta(a, b)) [near, topo] = [d, b];
    }
    prendi(topo, 'udito');
    let rana: Animal | undefined;
    let vicina = 24;
    w.around(a.x, a.y, vicina, (b, d) => {
      if (b.kind === 'rana' && !hidden(b) && d < vicina) [vicina, rana] = [d, b];
    });
    prendi(rana, 'udito');
    if (!out.length) prendi(g.fiuta(a, 40 * acuto), 'olfatto');
    return out;
  }
  private scarta(a: Animal, b: Animal): boolean {
    const c = cervello(a);
    return c.no === b.id && this.w.time < c.finoA;
  }
  /** Chi cammina fa rumore e sente meno; la neve attutisce appena. */
  private silenzio(a: Animal): number {
    return (a.moving ? 0.62 : 1) * (1 - 0.15 * this.w.snowAt(a.x, a.y));
  }

  /** Vero se ha una fame che non passa con la pancia piena. */
  ingordo(a: Animal): boolean {
    return a.kind === 'orso' && a.energy < 0.66 + 0.3 * ingordigia(this.w, a);
  }

  /** Per la volpe: una preda a portata vale l'interruzione? */
  occasione(a: Bestia): boolean {
    const { w } = this;
    if ((w.tick + a.id) % 8 || a.energy > 0.82 || a.breath < 0.4 || (a.timer > 0 && a.state === 'manca la preda') || (!mature(a) && a.energy > 0.5)) return false;
    const m = menu(a);
    if (w.time - m.t < 1.2) return false;
    this.pesa(a, m, false);
    if (m.meta?.fonte !== 'preda' || m.meta.vale < 0.07) return false;
    a.target = m.meta.id;
    a.timer = 15;
    a.stay = 0;
    a.crush = 0;
    return true;
  }

  /** Confronta le strade e ne sceglie una. Le altre restano lì, da guardare. */
  private pesa(a: Bestia, m: Menu, provide: boolean): void {
    const { w } = this;
    const c = cervello(a);
    const metas = this.fiuta(a, m, provide).sort((p, q) => q.vale - p.vale);
    m.t = w.time;
    m.meta = metas[0] ?? null;
    m.odori = metas.filter((o) => o.come !== 'istinto').sort((p, q) => q.forza - p.forza).slice(0, 5).map((o) => ({ nome: this.stimolo(o), forza: o.forza, come: o.come }));
    // Se sta già pensando a come salvarsi, sul pannello resta quello.
    if (c.traccia && c.traccia === m.pericolo && m.fuga && m.fuga.nome !== NONFUGGE) return;
    c.traccia = null;
    c.idee = metas.slice(0, 5).map((o) => this.idea(a, o));
    c.scelta = c.idee[0] ?? null;
    c.t = w.time;
  }
  private idea(a: Animal, o: Meta): Idea {
    const d = Math.round(dist(o.x - a.x, o.y - a.y));
    const fermo = o.fonte === 'sente' || o.fonte === 'attesa';
    const dice = o.fonte === 'sente' ? 'potrebbe accorgersi di qualcosa' : o.fonte === 'cerca' || o.fonte === 'radici' ? 'poco, ma sicuro' : `${d > 8 ? `a ${d} passi, ` : ''}ci riesce ${Math.round(o.riesce * 100)} su 100`;
    return { nome: o.nome, verso: d > 1 ? verso(a, o.x, o.y) : a.dir, passo: fermo ? 0 : 0.35, x: o.x, y: o.y, vale: o.vale, riesce: o.riesce, costo: o.tempo / VERT[a.kind as Beast].drain, rischio: o.rischio, dice };
  }
  private stimolo(o: Meta): string {
    const { w } = this;
    switch (o.fonte) {
      case 'carcassa': case 'attesa': case 'contesa': return o.come === 'olfatto' ? 'odore di carogna' : 'una carcassa';
      case 'frutti': return o.nome.replace('mangiare', 'odore di');
      case 'ghiande': return 'odore di ghiande';
      case 'miele': return 'odore di miele';
      case 'pesce': return o.come === 'memoria' ? 'sa che le trote risalgono' : 'le trote nel torrente';
      case 'tana': return 'odore di piccoli in una tana';
      case 'ricordo': return 'un posto dove ha mangiato';
      default: {
        const b = w.animal(o.id);
        if (!b) return 'una preda';
        return b.kind === 'topo' && o.come === 'udito' ? (w.snowAt(o.x, o.y) > 0.3 ? 'un topo fruscia sotto la neve' : 'un topo fruscia nell’erba') : `${{ vista: 'vede', olfatto: 'fiuta', udito: 'sente' }[o.come as 'vista'] ?? 'ricorda'} ${una(b.kind)}`;
      }
    }
  }

  // ---------------------------------------------------------------- fare ciò che ha scelto

  mangia(a: Bestia, provide: boolean): void {
    const { w, g } = this;
    const m = menu(a);
    // Chi è già sulla preda, o con il muso in una tana, finisce quello che ha cominciato.
    const { razzie } = w.fauna;
    if (RAZZIA.has(a.state) && razzie.prova(a, provide)) return;
    if (a.kind === 'volpe' && a.target > 0 && w.animal(a.target)) return g.caccia(a, provide);
    if (w.time < m.attento - ASCOLTA_DOPO && (a.state === RITTO || a.state === FERMA)) {
      a.moving = false;
      return;
    }
    const fermo = m.meta && /^mangia/.test(a.state);
    if (!m.meta || w.time - m.t > (fermo ? 4 : m.meta.fonte === 'cerca' ? 0.9 : 1.7)) {
      if (m.meta?.fonte === 'cerca') m.giro += 0.04 * (0.004 - m.giro);
      this.pesa(a, m, provide);
    }
    for (let prove = 0; prove < 3 && m.meta; prove++) {
      if (this.esegue(a, m, m.meta, provide)) return;
      // Non c'era, o non c'è più: per un po' non ci ripensa, e guarda il resto.
      m.no = m.meta.id;
      m.finoA = w.time + 12;
      this.pesa(a, m, provide);
    }
    g.scova(a, 'radici');
  }

  private esegue(a: Bestia, m: Menu, o: Meta, provide: boolean): boolean {
    const { w, g } = this;
    if (o.fonte !== 'preda' && o.fonte !== 'pesce' && a.target && !RAZZIA.has(a.state)) a.target = 0;
    if (o.fonte !== 'frutti' && o.fonte !== 'ghiande') a.perch = 0;
    switch (o.fonte) {
      case 'carcassa':
      case 'contesa': {
        const c = this.quale(o.id);
        if (!c || c.meat <= 0) return false;
        // Chi arriva dopo cambia i conti: si ripensa subito.
        if (a.kind === 'orso' && this.contende(a, m, c)) return true;
        return g.carcassa(a, provide, c);
      }
      case 'attesa': {
        const c = this.quale(o.id);
        if (!c || c.meat <= 0) return false;
        const d = dist(c.x - a.x, c.y - a.y);
        const largo = a.kind === 'orso' ? 27 : 32;
        if (d > largo + 4) w.go(a, c.x, c.y, 0, VERT[a.kind].walk * 1.2);
        else if (d < largo - 5) w.go(a, a.x + (a.x - c.x), a.y + (a.y - c.y), 0, VERT[a.kind].walk);
        else {
          a.moving = false;
          a.vel = 0;
          a.dir += giro(verso(a, c.x, c.y) - a.dir) * 0.2;
        }
        a.state = d > largo + 4 ? 'fiuta una carcassa' : ATTENDE;
        return true;
      }
      case 'frutti':
        a.perch = o.id;
        return w.frutti.snack(w, a, 0);
      case 'ghiande':
        a.perch = o.id;
        g.scova(a, 'ghiande');
        return a.perch > 0;
      case 'pesce': {
        const t = w.animal(o.id);
        if (!a.target && t && !t.dead) a.target = o.id;
        const pasti = a.meals;
        const prima = a.stay;
        g.scova(a, 'pesce');
        // Il colpo di zampa è andato o no: lo ricorda.
        if (a.stay > prima) impara(a, 'trota', a.meals > pasti, 10);
        return /^pesca/.test(a.state);
      }
      case 'miele':
        g.scova(a, 'miele');
        return / miele$/.test(a.state);
      case 'tana': {
        const d = w.fauna.den(o.id);
        if (!d || !w.fauna.razzie.aperta(a, d)) return false;
        w.fauna.razzie.parte(a, d);
        return w.fauna.razzie.prova(a, provide);
      }
      case 'preda': {
        const b = w.animal(o.id);
        if (!b || b.dead || hidden(b)) return false;
        a.target = b.id;
        a.timer = 15;
        g.caccia(a, provide);
        return true;
      }
      case 'ricordo':
        a.state = 'torna in un posto che ricorda';
        if (w.go(a, o.x, o.y, 0, VERT[a.kind].walk * 1.2) > 12) return true;
        {
          const r = a.memory.find((q) => q.of === 'cibo' && q.x === o.x && q.y === o.y);
          if (r) r.force *= 0.6;
        }
        return false;
      case 'sente': {
        m.attento = w.time + ASCOLTA + ASCOLTA_DOPO;
        [m.ax, m.ay, m.at] = [a.x, a.y, w.time];
        a.state = a.kind === 'orso' ? RITTO : FERMA;
        a.moving = false;
        a.vel = 0;
        m.meta = null;
        return true;
      }
      case 'cerca':
        // Le uova che un rettile ha sepolto si scoprono solo passandoci sopra.
        if ((w.tick + a.id) % 20 === 0 && w.fauna.razzie.fiutaUova(a)) return true;
        g.caccia(a, provide);
        return true;
      default:
        g.scova(a, 'radici');
        return true;
    }
  }
  private quale(id: number): Corpse | undefined {
    return this.w.corpses.find((c) => this.chiave(c) === id);
  }

  /** Accanto alla carne contesa ci si misura: chi cede se ne ricorda. Vero se in questo momento è occupato a farlo. */
  private contende(a: Bestia, m: Menu, c: Corpse): boolean {
    const { w } = this;
    if (dist(c.x - a.x, c.y - a.y) > 14) return false;
    if ((w.tick + a.id) % 10) return false;
    const altri = this.rivali(a, c).filter((b) => b.kind === 'lupo' && b.energy < 0.9);
    if (!altri.length || !w.rng.chance(0.05 * altri.length)) return false;
    const vince = w.rng.chance(this.vera(a, altri));
    impara(a, 'lupo', vince, 16);
    const b = altri[Math.floor(w.rng.next() * altri.length)];
    if (vince) {
      this.vinte++;
      b.fear = Math.min(1, b.fear + 0.3);
      a.dir = verso(a, b.x, b.y);
      a.state = CARICA;
      a.timer = 1.2;
      w.tell(a, `ha tenuto la carcassa contro ${quanti(altri.length)}`);
      w.noteOnce('contesa', YEAR, `L’orso ${a.name} non cede la carcassa: ${quanti(altri.length)} gli gira${altri.length > 1 ? 'no' : ''} attorno, e aspetta${altri.length > 1 ? 'no' : ''}.`, 'pericolo', a);
      return true;
    }
    this.perse++;
    a.ferite = Math.min(1, a.ferite + 0.07);
    a.fear = Math.min(1, a.fear + 0.25);
    m.no = this.chiave(c);
    m.finoA = w.time + 45;
    m.meta = null;
    w.tell(a, `ha lasciato la carcassa a ${quanti(altri.length)}`);
    w.noteOnce('cede', YEAR, `Sono troppi: l’orso ${a.name} lascia la carcassa a ${quanti(altri.length)} e se ne va.`, 'nota', a);
    return false;
  }
  /** Come va davvero, non come crede che andrà. */
  private vera(a: Animal, altri: readonly Animal[]): number {
    let loro = 0;
    for (const b of altri) loro += forza(b);
    const mia = forza(a) ** 1.6;
    return mia / (mia + loro ** 1.6);
  }

  // ---------------------------------------------------------------- il topo sotto l'erba

  /** Tiene l'orecchio sul fruscio. Più sta ferma, meglio sa da dove viene. Falso se l'ha perso. */
  ascolta(a: Bestia, prey: Bestia): boolean {
    const { w } = this;
    const c = cervello(a);
    const m = menu(a);
    if (m.salto) return true;
    const d = dist(prey.x - a.x, prey.y - a.y);
    let t = c.traccia;
    if (t?.id !== prey.id) {
      t = c.traccia = { id: prey.id, kind: prey.kind, name: prey.name, x: prey.x, y: prey.y, vx: 0, vy: 0, sicuro: 0.45, come: 'udito', corre: 0 };
      c.scelta = null;
      [m.ex, m.ey] = [w.rng.gauss(), w.rng.gauss()];
    }
    const vista = d < 5 || (d < 26 && (w.tick + a.id) % 3 === 0 && prey.state !== STILL && prey.state !== HIDING && w.vista.vede(a, prey));
    const suona = prey.moving && d < ORECCHIO * this.sensi(a, m) * this.silenzio(a) * 1.2;
    if (vista || suona) {
      t.come = vista ? 'vista' : 'udito';
      t.sicuro = Math.min(1, t.sicuro + DT * (vista ? 1.2 : a.moving ? 0.12 : 0.55));
      const sbaglia = this.sbaglia(d, t.sicuro);
      t.x = prey.x + m.ex * sbaglia;
      t.y = prey.y + m.ey * sbaglia;
      const v = prey.moving ? dist(prey.x - prey.px, prey.y - prey.py) / DT : 0;
      t.vx = Math.cos(prey.dir) * v;
      t.vy = Math.sin(prey.dir) * v;
      t.corre = prey.state === 'fugge' ? t.corre + DT : 0;
    } else {
      t.vx = t.vy = 0;
      t.sicuro *= Math.exp(-DT / 18);
    }
    if (t.sicuro > 0.2 && d < 90) return true;
    impara(a, 'topo', false, 9);
    this.molla(a, prey.id);
    return false;
  }
  /** Di quanto può sbagliare il punto, sentendolo da lì con quella sicurezza. */
  private sbaglia(d: number, sicuro: number): number {
    return 0.15 + d * 0.16 * (1 - 0.92 * sicuro);
  }
  private molla(a: Animal, id: number): void {
    const c = cervello(a);
    c.no = id;
    c.finoA = this.w.time + 14;
    c.traccia = null;
    c.idee = [];
    c.scelta = null;
    a.target = 0;
    a.timer = 1.5;
    a.state = 'annusa l’aria';
    a.moving = false;
  }

  /** Il topo non si insegue soltanto: si può ascoltare, accostare, coprire con un balzo. Vero se ce l'ha sotto le zampe. */
  insidia(a: Bestia, prey: Bestia): boolean {
    const { w } = this;
    const m = menu(a);
    if (m.salto) return this.vola(a, m, prey);
    const c = cervello(a);
    if ((!c.traccia || c.traccia.id !== prey.id) && !this.ascolta(a, prey)) return false;
    const t = c.traccia!;
    const d = dist(t.x - a.x, t.y - a.y);
    if (!c.scelta || w.time - c.t > 0.4) this.comePrenderlo(a, t, d);
    const s = c.scelta!;
    if (s.nome === LASCIA) {
      this.molla(a, prey.id);
      return false;
    }
    a.timer = 9;
    if (s.nome === BALZO) {
      // In aria comanda la gravità: più è lontano, più deve salire e più a lungo resta su.
      // E mira dove il topo sarà quando ricade, non dove l'ha sentito adesso.
      const dura = 0.5 + 0.026 * d;
      const conta = 0.85 * dura * t.sicuro;
      m.salto = { x0: a.x, y0: a.y, x: t.x + t.vx * conta, y: t.y + t.vy * conta, t: 0, dura, alto: 2.6 + 0.3 * d };
      a.state = BALZA;
      a.dir = verso(a, m.salto.x, m.salto.y);
      this.balzi++;
      return false;
    }
    a.breath = clamp(a.breath + Math.min(0, respiro('volpe', s.passo)) * DT);
    a.energy -= brucia(s.passo) * DT;
    if (s.passo < 0.05) {
      a.state = TENDE;
      a.moving = false;
      a.vel = 0;
      a.dir += giro(verso(a, t.x, t.y) - a.dir) * 0.25;
      return false;
    }
    a.state = s.passo > 0.6 ? 'scatta' : CREEP;
    w.go(a, t.x, t.y, 0, VERT.volpe.run * Math.min(s.passo, fiatone(a.breath)));
    sente(a, s.passo);
    return dist(prey.x - a.x, prey.y - a.y) <= 1.3;
  }
  /** Le strade verso un fruscio, con quello che si aspetta da ognuna. */
  comePrenderlo(a: Animal, t: Traccia, d: number): Idea {
    const { w } = this;
    const c = cervello(a);
    const presa = sperata(c, 'topo', 0.62);
    const premio = Math.max(0.12, serve(w, a, this.g.pasto('topo')));
    /** Quanto è facile coprirlo con le zampe saltando da lì. */
    const centra = (da: number, sicuro: number): number => {
      const e = this.sbaglia(da, sicuro) / ZAMPE;
      return Math.exp(-0.55 * e * e) * (da > SALTO ? Math.exp(-(da - SALTO) / 1.5) : da < 3 ? 0.5 : 1) * (0.7 + 0.3 * a.energy);
    };
    const folto = w.paura.cover(w, a.x, a.y);
    const rumore = (0.5 - 0.3 * folto) * (w.rain > 0 ? 0.6 : 1) * (1 + 0.25 * w.snowAt(a.x, a.y));
    // Muoversi vicino a lui lo mette in allarme, e un topo in allarme è sotto terra in un attimo.
    const zitto = (da: number, a_: number): number => Math.exp(-rumore * 2.4 * Math.max(0, Math.exp(-a_ / 6) - Math.exp(-da / 6)));
    const scappa = t.corre > 0;
    const h = verso(a, t.x, t.y);
    const idee: Idea[] = [];
    const prova = (nome: string, passo: number, riesce: number, tempo: number, costo: number): void => {
      let vale = riesce * premio * Math.exp(-tempo / 22) - costo * 1.2;
      if (c.scelta?.nome === nome) vale += 0.008 * a.genes.firm;
      idee.push({ nome, verso: h, passo, x: t.x, y: t.y, vale, riesce, costo, rischio: 0, basso: passo > 0 && passo < 0.4 });
    };
    const meglio = Math.min(1, t.sicuro + 0.3);
    if (d < SALTO + 3) prova(BALZO, 1, presa * centra(d, t.sicuro) * (scappa ? 0.35 : 1), 1, 0.004);
    if (!scappa && t.sicuro < 0.97) prova('tendere l’orecchio', 0, presa * centra(Math.min(d, SALTO), meglio) * 0.97 * Math.exp(-Math.max(0, d - SALTO) / 14), 1.6 + Math.max(0, d - SALTO) / 5, 0);
    const vicino = Math.min(d, d > 10 ? 8.5 : Math.max(4, d - 3));
    if (d > 5) prova('avvicinarsi un passo alla volta', 0.24, presa * centra(vicino, Math.min(1, Math.max(t.sicuro, 0.75) + 0.1)) * zitto(d, vicino) * (scappa ? 0.2 : 1), (d - vicino) / 4.3 + 1.4, brucia(0.24) * (d - vicino) / 4.3);
    prova('corrergli addosso', 1, presa * (scappa ? 0.6 : 0.42) * Math.exp(-d / (scappa ? 15 : 11)) * (0.4 + 0.6 * a.breath), d / 14 + 1, brucia(1) * (d / 9));
    prova(LASCIA, 0, 0, 0, -(0.012 + 0.03 * (1 - a.breath)) / a.genes.firm);
    idee.sort((p, q) => q.vale - p.vale);
    c.t = w.time;
    c.idee = idee;
    return (c.scelta = idee[0]);
  }
  private vola(a: Bestia, m: Menu, prey: Bestia): boolean {
    const s = m.salto!;
    s.t += DT;
    const u = Math.min(1, s.t / s.dura);
    a.state = BALZA;
    a.x = s.x0 + (s.x - s.x0) * u;
    a.y = s.y0 + (s.y - s.y0) * u;
    a.z = 4 * s.alto * u * (1 - u);
    a.moving = true;
    a.vel = dist(s.x - s.x0, s.y - s.y0) / s.dura;
    a.energy -= brucia(1) * DT;
    if (u < 1) return false;
    m.salto = null;
    a.z = 0;
    a.vel = 0;
    a.moving = false;
    if (dist(prey.x - a.x, prey.y - a.y) <= ZAMPE && !prey.dead && !hidden(prey)) {
      this.centri++;
      return true;
    }
    impara(a, 'topo', false, 9);
    this.molla(a, prey.id);
    a.state = 'manca la preda';
    return false;
  }
  /** La preda è sparita mentre era in aria: si ricade comunque. Vero finché vola. */
  ricade(a: Bestia): boolean {
    const m = a.cervello?.menu;
    if (!m?.salto) return false;
    const s = m.salto;
    s.t += DT;
    const u = Math.min(1, s.t / s.dura);
    a.x = s.x0 + (s.x - s.x0) * u;
    a.y = s.y0 + (s.y - s.y0) * u;
    a.z = 4 * s.alto * u * (1 - u);
    if (u < 1) return true;
    a.z = 0;
    a.vel = 0;
    m.salto = null;
    a.state = 'manca la preda';
    a.timer = 1.5;
    a.target = 0;
    return false;
  }

  // ---------------------------------------------------------------- il pericolo

  /** Vero se in questo momento deve occuparsi di chi lo minaccia. */
  allerta(a: Bestia): boolean {
    const { w } = this;
    const c = cervello(a);
    const m = menu(a);
    if (a.target ? !w.animal(a.target) : !!m.salto) if (this.ricade(a)) return true;
    if (m.salto) return false;
    // Pensieri vecchi: non gli servono più.
    if ((w.tick + a.id) % 10 === 0 && c.idee.length && w.time - c.t > 5 && (!c.traccia || c.traccia === m.pericolo)) {
      c.idee = [];
      c.scelta = null;
      if (w.time - m.t > 5) m.odori = [];
    }
    return a.kind === 'orso' ? this.affronta(a, m, c) : this.guardinga(a, m, c);
  }

  /** Aggiorna l'idea del pericolo senza toccare quella della preda. */
  private coglie(a: Bestia, m: Menu, c: Cervello, b: Animal, dt: number): void {
    const [t, i, s] = [c.traccia, c.idee, c.scelta];
    const mostra = t === m.pericolo;
    c.traccia = m.pericolo;
    m.pericolo = percepisce(this.w, a, b, 'vista', dt);
    [c.traccia, c.idee, c.scelta] = [mostra ? m.pericolo : t, i, s];
  }
  private scorda(m: Menu, c: Cervello): void {
    if (c.traccia === m.pericolo) {
      c.traccia = null;
      c.idee = [];
      c.scelta = null;
    }
    m.pericolo = null;
    m.fuga = null;
  }

  /** La volpe è anche preda: tiene d'occhio lupi, orsi e l'ombra dell'aquila. */
  private guardinga(a: Bestia, m: Menu, c: Cervello): boolean {
    const { w, g } = this;
    const via = a.state === 'fugge' || a.state === ALOOF;
    const attento = via || a.state === STILL || a.state === HIDING;
    const p = m.pericolo;
    const dp = p ? dist(p.x - a.x, p.y - a.y) : Infinity;
    const ogni = dp < 30 ? 1 : dp < 90 ? 2 : 5;
    if ((w.tick + a.id) % ogni === 0) {
      let foe: Animal | undefined;
      let least = Infinity;
      for (const k of ['lupo', 'orso', 'aquila'] as const) for (const b of w.fauna.others(k)) {
        const raggio = k === 'lupo' ? 130 : k === 'orso' ? 55 : 85;
        const d = dist(b.x - a.x, b.y - a.y);
        if (d > raggio || b.dead || b.gone || hidden(b) || /^(dorme|riposa|cova)/.test(b.state) || dependent(b) || (k === 'aquila' && (!b.moving || b.z < 2))) continue;
        const conta = (d / w.mente.knows(w, a, b) / (b.id === p?.id ? 1.3 : 1)) * (k === 'lupo' || b.target === a.id ? 1 : 1.8);
        if (conta >= least) continue;
        const attenzione = attento ? 1 : (a.genes.sense * (0.75 + 0.5 * a.fear)) / (1 + (d / 55) ** 2);
        const sentito = k !== 'aquila' && d * (b.state === CREEP ? 1.25 + 1.3 * w.paura.cover(w, b.x, b.y) : 1) < 10 * a.genes.sense;
        if (!sentito && (!w.vista.vede(a, b) || !w.rng.chance(clamp(attenzione, 0.03, 1)))) continue;
        least = conta;
        foe = b;
      }
      if (foe) {
        const nuovoLui = p?.id !== foe.id;
        this.coglie(a, m, c, foe, DT);
        if (nuovoLui) {
          g.avvisa(a, foe);
          w.mente.sight(w, a, foe);
        }
      } else if (p) immagina(p, DT * ogni);
      if (m.pericolo && m.pericolo.sicuro < 0.25) this.scorda(m, c);
    }
    const t = m.pericolo;
    const folto = via || a.state === 'corre al riparo' ? w.paura.cover(w, a.x, a.y) : 0;
    if (!t) return a.state === ALOOF ? g.calma(a) : g.ripara(a, folto);
    const d = dist(t.x - a.x, t.y - a.y);
    if (!m.fuga || w.time - m.fuga.t > (d < 14 ? 0.18 : d < 50 ? 0.4 : 0.8)) this.comeSalvarsi(a, m, c, t);
    const s = m.fuga!;
    if (s.nome === NONFUGGE) {
      if (attento) g.calma(a);
      return false;
    }
    a.errand = null;
    if (s.passo < 0.05) {
      a.state = STILL;
      a.moving = false;
      a.vel = 0;
      a.timer = 3;
      a.fear = Math.min(1, a.fear + DT * 0.05);
      return true;
    }
    if (!via) {
      a.fear = Math.min(1, a.fear + (s.passo > 0.6 ? 0.3 : 0.1));
      a.target = a.crush = a.rival = 0;
      m.meta = null;
      if (s.passo > 0.6) w.mente.remember(w, a, { of: 'pericolo', what: w.animal(t.id)?.target === a.id ? 'inseguito' : 'avvisato', x: a.x, y: a.y, who: t.id, name: t.name, kind: t.kind, force: 0.6 });
    }
    a.state = s.passo > 0.6 ? 'fugge' : ALOOF;
    if (a.state === 'fugge') a.breath = clamp(a.breath + respiro('volpe', s.passo) * DT);
    a.energy -= brucia(s.passo) * DT;
    const corre = VERT.volpe.run * Math.min(s.passo, 0.62 + 0.38 * Math.min(1, a.breath * 2.2));
    const casa = s.nome === INTANA ? w.fauna.den(a.home) : undefined;
    if (casa) {
      if (w.fauna.move(a, casa.x, casa.y, casa.z, corre) < 1.5) {
        a.state = TANA;
        a.timer = 7 + 8 * a.fear;
        a.moving = false;
        this.scorda(m, c);
      }
    } else w.go(a, a.x + Math.cos(s.verso) * 14, a.y + Math.sin(s.verso) * 14, 0, corre);
    sente(a, s.passo);
    return true;
  }

  /** Fuggire, sparire nella tana, o andare avanti: anche il pasto che lascerebbe conta. */
  private comeSalvarsi(a: Bestia, m: Menu, c: Cervello, t: Traccia): void {
    const { w } = this;
    const prima = { traccia: c.traccia, idee: c.idee, scelta: c.scelta, t: c.t };
    const foe = w.animal(t.id);
    // Un'aquila solleva un volpacchiotto, raramente una volpe adulta; un orso non la rincorre lontano.
    const puntata = foe?.target === a.id;
    // Un lupo che bada ad altro va scansato, non scampato.
    const calmo = t.kind === 'lupo' && !puntata && Math.hypot(t.vx, t.vy) < 9;
    const grave = puntata ? 1 : t.kind === 'lupo' ? (calmo ? 0.6 : 1) : t.kind === 'aquila' ? (mature(a) ? 0.22 : 0.85) : 0.5;
    c.traccia = { ...t, sicuro: t.sicuro * grave };
    c.scelta = m.fuga;
    decideFuga(w, a, { folto: (x, y) => (w.inside(x, y, 4) ? w.paura.cover(w, x, y) : 0), passa: (x, y) => w.inside(x, y, 9) && w.firm(x, y), teme: (x, y) => (w.inside(x, y, 4) ? w.mente.fear(w, a, x, y) : 1) }, 0);
    const idee = c.idee;
    const casa = a.home ? w.fauna.den(a.home) : undefined;
    const dc = casa ? dist(casa.x - a.x, casa.y - a.y) : Infinity;
    if (casa && dc < 150) {
      // Arriva prima lei? Conta anche se per tornare a casa gli deve passare davanti.
      const suo = dist(casa.x - t.x, casa.y - t.y) / (VERT[t.kind as Beast]?.run ?? 15);
      const mio = dc / (credeDiCorrere(a) * fiatone(a.breath));
      const incontro = Math.cos(giro(verso(a, casa.x, casa.y) - verso(a, t.x, t.y))) > 0.5 && dist(t.x - a.x, t.y - a.y) < dc ? 0.5 : 0;
      const riesce = clamp(0.5 + 0.35 * (suo - mio)) * (1 - incontro);
      const d = dist(t.x - a.x, t.y - a.y);
      const minaccia = t.sicuro * grave * Math.exp(-d / 48);
      idee.push({ nome: INTANA, verso: verso(a, casa.x, casa.y), passo: d < 60 ? 1 : 0.6, x: casa.x, y: casa.y, vale: 0.37 - (1 - riesce) * pelle(a) * Math.min(1, minaccia * 1.6) - mio * brucia(1) * 3 - 0.12 * (1 - a.energy), riesce: 1 - (1 - riesce) * Math.min(1, minaccia * 1.6), costo: mio * brucia(1), rischio: 1 - riesce });
    }
    // Chi ha un pasto davanti rischia un po' di più prima di lasciarlo.
    const resta = idee.find((i) => i.nome === NONFUGGE);
    if (resta) resta.vale += Math.min(0.14, 0.4 * Math.max(0, m.meta && w.time - m.t < 6 ? m.meta.vale : 0));
    // Non è una lepre: sta ferma un momento per capire, poi allo scoperto non ci conta più e se ne va.
    if (a.state !== STILL) m.gelo = w.time;
    const d0 = dist(t.x - a.x, t.y - a.y);
    for (const i of idee) {
      if (i.passo < 0.05) i.vale -= 0.5 * (1 - 0.8 * w.paura.cover(w, a.x, a.y)) * Math.min(1, (w.time - m.gelo) / 4);
      else if (!calmo) continue;
      else if (i.nome === NONFUGGE) i.vale -= 0.3 * clamp((46 - d0) / 16);
      else if (i.passo < 0.5) i.vale += 0.25 * clamp((64 - d0) / 20);
    }
    idee.sort((p, q) => q.vale - p.vale);
    m.fuga = { ...idee[0], t: w.time };
    const occupata = m.fuga.nome === NONFUGGE && (a.target > 0 || w.time - m.t < 3) && prima.traccia !== m.pericolo;
    if (occupata) Object.assign(c, prima);
    else {
      c.traccia = m.pericolo;
      c.idee = idee;
      c.scelta = idee[0];
      c.t = w.time;
    }
  }

  /** Quasi niente spaventa un orso; un branco che lo punta, o chi gira attorno ai suoi piccoli, sì. */
  private affronta(a: Bestia, m: Menu, c: Cervello): boolean {
    const { w, g } = this;
    const gia = a.state === RIZZA || a.state === FRAPPONE || a.state === CARICA || (a.state === ALOOF && !!m.fuga);
    if (a.state === CARICA && !m.fuga) {
      a.timer -= DT;
      a.moving = false;
      a.vel = 0;
      return a.timer > 0 || g.calma(a);
    }
    if (!gia && (w.tick + a.id) % 3) return false;
    const piccoli = a.female ? w.fauna.others('orso').filter((k) => k.motherId === a.id && !k.dead && !dependent(k) && !mature(k) && dist(k.x - a.x, k.y - a.y) < 90) : [];
    let foe: Animal | undefined;
    let caro: Animal | undefined;
    let peggio = 0.12;
    const branco: Animal[] = [];
    for (const k of ['lupo', 'orso'] as const) for (const b of w.fauna.others(k)) {
      if (b === a || b.dead || b.gone || hidden(b) || !mature(b) || /^(dorme|riposa)/.test(b.state)) continue;
      const d = dist(b.x - a.x, b.y - a.y);
      if (d > 75) continue;
      const mio = b.target === a.id;
      // Un orso maschio è un pericolo solo per i piccoli.
      if (k === 'orso' && (b.female || !piccoli.length)) continue;
      if (k === 'lupo') branco.push(b);
      let grave = mio ? clamp(1.25 - d / 38) : 0;
      let chi: Animal | undefined;
      for (const p of piccoli) {
        const q = dist(b.x - p.x, b.y - p.y);
        const s = (b.target === p.id ? 1 : 0.55 * (1 - 0.7 * b.fear)) * clamp(1.2 - q / (b.target === p.id ? 55 : 30));
        if (s > grave) [grave, chi] = [s, p];
      }
      if (grave <= peggio || (d > 18 && !w.vista.vede(a, b) && !(chi && w.vista.vede(chi, b)))) continue;
      peggio = grave;
      foe = b;
      caro = chi;
    }
    if (!foe) {
      if (m.pericolo) {
        immagina(m.pericolo, DT * (gia ? 1 : 3));
        if (m.pericolo.sicuro < 0.4 || gia) this.scorda(m, c);
      }
      return gia ? g.calma(a) : false;
    }
    this.coglie(a, m, c, foe, DT * (gia ? 1 : 3));
    m.pericolo!.sicuro = 1;
    if (!m.fuga || w.time - m.fuga.t > 0.5) this.comeDifendersi(a, m, c, foe, caro, branco.filter((b) => b === foe || dist(b.x - foe!.x, b.y - foe!.y) < 30), peggio);
    const s = m.fuga!;
    if (s.nome === NONFUGGE) return gia ? g.calma(a) : false;
    a.errand = null;
    a.target = 0;
    m.meta = null;
    const run = VERT.orso.run;
    if (s.nome === RITTI) {
      a.state = RIZZA;
      a.moving = false;
      a.vel = 0;
      a.dir += giro(verso(a, foe.x, foe.y) - a.dir) * 0.3;
      w.scene(`orso-${a.id}`, 11, `Il branco circonda l’orso ${a.name}`, a);
      return true;
    }
    if (s.nome === SCACCIA) {
      a.state = CARICA;
      a.timer = 0;
      a.breath = clamp(a.breath + respiro('orso', 1) * DT);
      a.energy -= brucia(1) * DT;
      if (w.go(a, foe.x, foe.y, 0, run * fiatone(a.breath)) < 0.4 * SIZE.orso + 2) this.scontro(a, m, foe, branco);
      return true;
    }
    a.state = s.nome === DAVANTI ? FRAPPONE : ALOOF;
    const [x, y] = [s.x, s.y];
    if (dist(x - a.x, y - a.y) > 2.5) w.go(a, x, y, 0, run * s.passo);
    else {
      a.moving = false;
      a.vel = 0;
      a.dir += giro(verso(a, foe.x, foe.y) - a.dir) * 0.3;
    }
    return true;
  }
  private comeDifendersi(a: Bestia, m: Menu, c: Cervello, foe: Animal, caro: Animal | undefined, branco: Animal[], grave: number): void {
    const { w } = this;
    const loro = branco.includes(foe) ? branco : [foe];
    const p = spunta(a, loro);
    // Per un figlio rischia molto più che per sé.
    const conta = caro ? 2.4 : 0.55 * pelle(a);
    const d = dist(foe.x - a.x, foe.y - a.y);
    const h = verso(a, foe.x, foe.y);
    const idee: Idea[] = [];
    const prova = (nome: string, passo: number, x: number, y: number, resta: number, costo: number, dice?: string): void => {
      let vale = -grave * resta * conta - costo;
      if (m.fuga?.nome === nome) vale += 0.04 * a.genes.firm;
      idee.push({ nome, verso: passo ? verso(a, x, y) : h, passo, x, y, vale, riesce: 1 - grave * resta, costo, rischio: grave * resta, ...(dice && { dice }) });
    };
    const male = (1 - p) * 0.25 * pelle(a);
    const pasto = 0.35 * Math.max(0, m.meta && w.time - m.t < 6 ? m.meta.vale : 0);
    const sicuri = (r: number): string => `${caro ? 'il piccolo si salva' : 'se la cava'} ${Math.round(100 * (1 - grave * r))} su 100`;
    prova(NONFUGGE, 0.2, a.x, a.y, 1, 0, sicuri(1));
    prova(SCACCIA, 1, foe.x, foe.y, 0.75 * (1 - p) + 0.004 * d, 0.05 + 0.002 * d + male * 0.8 + pasto, sicuri(0.75 * (1 - p) + 0.004 * d));
    if (!caro) prova(RITTI, 0, a.x, a.y, 0.35 + 0.5 * (1 - p), 0.035 + pasto * 0.6, sicuri(0.35 + 0.5 * (1 - p)));
    else {
      const l = Math.max(3, Math.min(9, dist(foe.x - caro.x, foe.y - caro.y) * 0.45));
      const k = Math.atan2(foe.y - caro.y, foe.x - caro.x);
      const [x, y] = [caro.x + Math.cos(k) * l, caro.y + Math.sin(k) * l];
      prova(DAVANTI, 0.75, x, y, 0.3 + 0.45 * (1 - p) + 0.006 * dist(x - a.x, y - a.y), 0.03 + male * 0.35 + pasto * 0.8, sicuri(0.3 + 0.45 * (1 - p) + 0.006 * dist(x - a.x, y - a.y)));
    }
    // Andarsene serve se quelli non sono ancora decisi: a correre, un lupo vince sempre.
    const [x, y] = [clampW(a.x - Math.cos(h) * 30), clampW(a.y - Math.sin(h) * 30)];
    const deciso = foe.target === a.id || (caro && foe.target === caro.id) ? 1 : 0.45;
    if (w.inside(x, y, 9) && w.firm(x, y)) prova(caro ? 'portare via i piccoli' : 'andarsene senza voltare le spalle', 0.45, x, y, clamp(deciso * (0.9 - 0.004 * d)), 0.05 + pasto, sicuri(clamp(deciso * (0.9 - 0.004 * d))));
    idee.sort((q, r) => r.vale - q.vale);
    m.fuga = { ...idee[0], t: w.time };
    c.traccia = m.pericolo;
    c.idee = idee;
    c.scelta = idee[0];
    c.t = w.time;
  }
  /** La carica è arrivata: o lui se ne va, o qualcuno la paga. */
  private scontro(a: Bestia, m: Menu, foe: Animal, branco: Animal[]): void {
    const { w } = this;
    const vince = w.rng.chance(this.vera(a, foe.kind === 'lupo' ? branco : [foe]));
    impara(a, 'lupo', vince, 16);
    if (vince) {
      this.vinte++;
      foe.target = 0;
      foe.timer = 9;
      foe.fear = Math.min(1, foe.fear + 0.4);
      w.tell(a, `ha caricato ${foe.name}, ${VERT[foe.kind as Beast].article}, e l’ha fatto allontanare`);
      w.scene(`carica-${a.id}`, 9, `L’orso ${a.name} carica ${foe.name}`, a);
      w.noteOnce('carica-orso', YEAR / 2, `${a.name}, ${a.female ? 'l’orsa' : 'l’orso'}, è partit${a.female ? 'a' : 'o'} alla carica: ${foe.name} ha preferito andarsene.`, 'pericolo', a);
    } else {
      this.perse++;
      a.ferite = Math.min(1, a.ferite + 0.06);
      a.fear = Math.min(1, a.fear + 0.2);
    }
    a.state = CARICA;
    a.timer = 1;
    m.fuga = null;
  }

  // ---------------------------------------------------------------- per chi guarda

  /** Cosa gli arriva, oltre a ciò che vale per tutti. Solo lettura. */
  sentori(a: Animal): Stimolo[] {
    const m = a.cervello?.menu;
    if (!m) return [];
    const { w } = this;
    const out: Stimolo[] = [];
    const zona = { olfatto: 'olfatto', vista: 'vista', udito: 'udito', branco: 'udito', memoria: 'memoria', istinto: 'fame' } as const;
    if (w.time - m.t < 6) for (const o of m.odori) out.push({ gruppo: o.come === 'memoria' ? 'luogo' : 'altri', nome: o.nome, forza: o.forza, zona: zona[o.come] });
    const i = ingordigia(w, a);
    if (i > 0.12) out.push({ gruppo: 'dentro', nome: w.yearPhase > 0.4 ? 'l’inverno si avvicina: deve ingrassare' : 'smagrito dal letargo', forza: i, zona: 'fame' });
    if (m.pericolo && m.pericolo !== a.cervello!.traccia) out.push({ gruppo: 'altri', nome: `tiene d’occhio ${una(m.pericolo.kind)}`, forza: Math.max(0.3, m.pericolo.sicuro * clamp(1.15 - dist(m.pericolo.x - a.x, m.pericolo.y - a.y) / 130)), zona: 'paura' });
    return out;
  }
}
const BALZO = 'balzargli sopra';
const INTANA = 'correre nella tana';
const RITTI = 'alzarsi e fronteggiarli';
const SCACCIA = 'caricare';
const DAVANTI = 'mettersi davanti al piccolo';
/** Quanto resta fermo a sentire, e per quanto poi ne approfitta. */
const ASCOLTA = 2.4;
const ASCOLTA_DOPO = 5;
const clampW = (v: number): number => Math.max(6, v);
