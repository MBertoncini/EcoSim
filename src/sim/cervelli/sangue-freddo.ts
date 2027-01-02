import { cervello, type Cervello, type Idea } from '../cervello.ts';
import { CATCH, FOES, MEAL } from '../fauna.ts';
import { girth, isFish } from '../pesci.ts';
import { ANIMALS, VERT, type Beast, type Kind } from '../species.ts';
import type { Gruppo, Zona } from '../stimoli.ts';
import { DT, YEAR, dist, hidden, mature, type Animal, type World } from '../world.ts';
import { comincia, decidi, prova, segna } from './insetti-acqua.ts';

/**
 * I cervelli a sangue freddo: rana, lucertola, biscia e vipera.
 *
 * Nessuno di loro fa progetti. Tengono a mente una cosa per volta, per pochi secondi, e pesano quello che possono fare adesso.
 * Su tutto comanda il corpo: freddo vuol dire zampe lente, morso lento e fuga incerta, quindi scaldarsi compete con mangiare
 * e chi è freddo si fida meno della corsa e più del restare fermo, della finzione, del buco vicino.
 *
 * Ognuno ha il suo modo di sapere le cose, e di sbagliarsi. La rana vede solo ciò che si muove, e una foglia le sembra una mosca;
 * chi le viene incontro dritto e piano quasi non si sposta, e non lo vede. La lucertola ha occhi buoni ma corti. La biscia segue
 * con la lingua un odore che dice «di là», non «qui». La vipera aspetta, morde, e poi deve ritrovare chi ha morso.
 */
export type Freddo = 'rana' | 'lucertola' | 'biscia' | 'vipera';
export const PENSA_FREDDO = new Set<Kind>(['rana', 'lucertola', 'biscia', 'vipera']);
export type Rettile = Animal & { kind: 'lucertola' | 'biscia' | 'vipera' };

const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const turno = (w: World, a: Animal, ogni: number): boolean => (w.tick + a.id) % ogni === 0 || a.cervello!.t < 0;
const nome = (k: Kind): string => (k in VERT ? VERT[k as Beast].article : ANIMALS[k].name.toLowerCase());
const velocita = (b: Animal): number => (b.moving ? dist(b.x - b.px, b.y - b.py) / DT : 0);

// ------------------------------------------------------------------ il caldo

/** In quanti secondi il corpo prende la temperatura di dove sta: poco per chi è piccolo. */
const INERZIA: Record<Freddo, number> = { rana: 6, lucertola: 4, biscia: 9, vipera: 9 };
/** Da qui in su il caldo fa male: a trentaquattro gradi. */
const SCOTTA = 1.08;
/** Quanto sole arriva in quel punto, 0..1. */
export const sole = (w: World, x: number, y: number): number => w.light * (1 - w.shade[w.cell(x, y)]) * (w.rain > 0 ? 0.1 : 1) * (1 - 0.6 * w.nebbia);
/** Quanto sole arriva addosso a chi si acquatta: l'erba alta, i cespugli e il fianco di un sasso ne fermano gran parte anche in mezzo al prato. */
export function acquattato(w: World, x: number, y: number): number {
  let riparo = w.paura.cover(w, x, y);
  w.massi.vicini(x, y, 3, (m) => void (dist(m.x - x, m.y - y) < m.s + 0.8 && (riparo = Math.max(riparo, 0.9))));
  return sole(w, x, y) * (1 - 0.9 * Math.min(1, riparo));
}
/**
 * Il corpo insegue la temperatura del posto: 0 è intorpidito, a otto gradi, 1 è il suo caldo migliore, a trentadue. Oltre, scotta.
 * L'acqua porta via il sole; chi sta disteso ne prende più di chi cammina; la rana suda e non si scalda mai del tutto.
 */
function scalda(w: World, a: Animal, c: Cervello): void {
  const dt = w.time - (c.scaldato ?? w.time - 20);
  c.scaldato = w.time;
  const bagnato = a.z < 0.5 && w.isWater(a.x, a.y);
  const gradi = w.hereTemp + (bagnato || hidden(a) ? -1 : 14 * (a.state === OMBRA ? acquattato : sole)(w, a.x, a.y) * (a.moving ? 0.6 : 1) * (a.kind === 'rana' ? 0.5 : 1));
  const posto = clamp((gradi - 8) / 24, 0, 1.2);
  c.caldo = c.caldo === undefined ? posto : c.caldo + (posto - c.caldo) * (1 - Math.exp(-dt / INERZIA[a.kind as Freddo]));
}
/** Quanto rispondono i muscoli: a metà caldo sono già quasi tutti. */
export const vigore = (c: Cervello | null): number => 0.5 + 0.5 * clamp((c?.caldo ?? 0.7) / 0.65);
/** Quanto gli manca per stare bene, 0..1. */
const freddo = (c: Cervello): number => clamp(1 - c.caldo! / 0.75);

// ------------------------------------------------------------------ la rana

const PREDA_RANA = new Set<Kind>(['ape', 'fuco', 'regina', 'farfalla', 'formica', 'coccinella', 'larva', 'bruco', 'vespa', 'effimera', 'libellula', 'gerride', 'cavalletta']);
const MANGIARANE = new Set<Kind>(['cicogna', 'biscia', 'volpe', 'corvo', 'riccio']);
/** Non la cercano, ma la calpesterebbero. */
const GROSSI = new Set<Kind>(['lupo', 'orso', 'capriolo', 'camoscio', 'cinghiale']);
const TUFFO = 'si tuffa in acqua';
const BALZO = 'balza via nell’erba';
const SOTTO = 'sta sott’acqua';
const LINGUA = 'lancia la lingua';
const AGGUATO = 'in agguato';
const AL_SOLE = 'prende il sole';
const OMBRA = 'sta all’ombra';
const IMMOBILE = 'resta immobile';
/** Fin dove arriva la lingua, da adulta; più in là deve metterci un balzo. */
const GITTATA = 2.2;
/** Una libellula le sfugge quasi sempre, ma è il boccone più grosso che passa e provarci non costa niente: vale la pena lo stesso. */
const GROSSA = 2.4;
/** Ciò che ha visto muoversi e non era niente. */
const FOGLIA = -1;

/** Gli occhi di chi pensa adesso: sempre lo stesso oggetto, riscritto. */
const occhi = { preda: null as Animal | null, dPreda: 0, vale: 0, ombra: null as Animal | null, dOmbra: 0, viene: 0, vicini: 0, rivale: null as Animal | null, dRivale: 0, lei: null as Animal | null };
let io: Animal;
let mondo: World;
/** Il pannello guarda senza tirare a sorte: vede anche ciò che all'animale potrebbe sfuggire. */
let certo = false;
const forse = (p: number): boolean => certo || mondo.rng.chance(p);

function chiude(w: World, a: Animal, solo = false): void {
  io = a;
  mondo = w;
  certo = solo;
  occhi.preda = occhi.ombra = occhi.rivale = occhi.lei = null;
  occhi.vale = occhi.vicini = occhi.viene = occhi.dPreda = occhi.dOmbra = occhi.dRivale = 0;
}
/** Quanto in fretta le viene addosso, in unità al secondo. */
const incontro = (b: Animal, d: number): number => (b.moving ? -((b.x - b.px) * (b.x - io.x) + (b.y - b.py) * (b.y - io.y)) / (d || 1) / DT : 0);
/**
 * L'occhio di una rana segnala solo ciò che si sposta sullo sfondo. Chi attraversa si vede subito; chi le viene dritto incontro,
 * piano, resta fermo nello stesso punto dell'occhio e cresce appena: è così che la cicogna e la biscia ci arrivano.
 */
export function siVede(b: Animal, a: Animal, d: number): number {
  const v = velocita(b);
  if (!v) return 0;
  const verso = -((b.x - b.px) * (b.x - a.x) + (b.y - b.py) * (b.y - a.y)) / (d || 1) / DT;
  const traverso = Math.sqrt(Math.max(0, v * v - verso * verso));
  // Uno slancio la fa crescere di colpo.
  return clamp(0.1 + 0.3 * traverso + 0.5 * Math.max(0, verso - 5) / Math.max(1, d / 3));
}
function vedeRana(b: Animal, d: number): void {
  if (b === io || b.gone || !b.moving) return;
  if (b.kind === 'rana') {
    if (d < 5) occhi.vicini++;
    return;
  }
  if (MANGIARANE.has(b.kind) || GROSSI.has(b.kind)) {
    if (b.z > 4 || hidden(b) || d > (MANGIARANE.has(b.kind) ? 6.5 : 8) || (occhi.ombra && d > occhi.dOmbra) || !forse(siVede(b, io, d))) return;
    occhi.ombra = b;
    occhi.dOmbra = d;
    occhi.viene = incontro(b, d);
    return;
  }
  if (!PREDA_RANA.has(b.kind) || b.z > 7 || hidden(b) || d > ANIMALS.rana.sense * io.genes.sense * stazza(io)) return;
  if (io.wary && (b.kind === 'coccinella' || b.kind === 'larva')) return;
  // Quasi tutto ciò che passa le sfugge: troppo piccolo, troppo lento, dietro uno stelo.
  const v = MEAL[b.kind] ?? 0.1;
  const s = v / (1 + d);
  if (s <= occhi.vale || !forse(0.16)) return;
  occhi.preda = b;
  occhi.dPreda = d;
  occhi.vale = s;
}
const stazza = (a: Animal): number => 0.6 + 0.4 * Math.min(1, a.age / 170);
/** La pelle nuda perde acqua al sole e al vento asciutto. */
const secca = (w: World, a: Animal): number => (w.isWater(a.x, a.y) ? 0 : clamp((w.hereTemp - 16) / 12) * sole(w, a.x, a.y) * (1 - 0.6 * clamp(w.wet[w.cell(a.x, a.y)])) * (w.rain > 0 ? 0 : 1));
/** Quanto si aspetta di prendere quella preda: conta la distanza, quanto è svelta e quanto sono caldi i muscoli. */
function speraLingua(b: Animal, d: number, c: Cervello): number {
  const svelta = ANIMALS[b.kind].flies ? clamp(0.3 * b.genes.speed * b.genes.sense, 0, 0.75) : 0.08;
  return clamp((1 - svelta) * (b.kind === 'libellula' ? 0.45 : 1) * (1 - 0.35 * clamp((d - GITTATA * stazza(io)) / 2)) * (0.55 + 0.45 * vigore(c)));
}

/** Dove si butta: l'acqua più vicina che la copre. Falso se è troppo lontana. */
const tuffo: [number, number] = [0, 0];
function acquaVicina(w: World, a: Animal): boolean {
  const { pond, d, level } = w.basin(a.x, a.y);
  if (d < level + 0.5 && level > 0.35) {
    const h = Math.atan2(pond.y - a.y, pond.x - a.x);
    for (let r = 3; r < 20; r += 2) {
      tuffo[0] = a.x + Math.cos(h) * r;
      tuffo[1] = a.y + Math.sin(h) * r;
      const b = w.basin(tuffo[0], tuffo[1]);
      if (b.d < b.level * 0.88) return true;
    }
  }
  if (w.acqua.stream[w.cell(a.x, a.y)] >= 6) return false;
  let top = 12;
  for (const f of w.acqua.fords) {
    const r = dist(f.x - a.x, f.y - a.y);
    if (r >= top || !w.isWater(f.x, f.y)) continue;
    top = r;
    [tuffo[0], tuffo[1]] = [f.x, f.y];
  }
  return top < 12;
}

function pensaRana(w: World, a: Animal, c: Cervello): void {
  chiude(w, a);
  w.around(a.x, a.y, 8, vedeRana);
  const r = w.rng;
  const fame = 1 - a.energy;
  const caldo = vigore(c);
  c.resa = (c.resa ?? 0.6) * 0.988;
  const { ombra, preda } = occhi;
  const calma = Math.hypot(a.tx - a.x, a.ty - a.y) < 1;
  // Ciò che cresce fa paura in proporzione a quanto è vicino e a quanto corre.
  const paura = ombra ? clamp((MANGIARANE.has(ombra.kind) ? 1 : 0.8) * Math.exp(-Math.max(0, occhi.dOmbra - 2) / 5) * (0.65 + 0.12 * Math.max(0, occhi.viene))) : 0;
  let foglia = false;
  if (ombra) segna(c, ombra.id, ombra.kind, nome(ombra.kind), ombra.x, ombra.y, 1, 'vista');
  else if (preda) segna(c, preda.id, preda.kind, nome(preda.kind), preda.x, preda.y, 1, 'vista');
  else if (fame > 0.1 && r.chance(0.006 + 0.01 * clamp(w.rain / 3))) {
    // Una foglia, una goccia su uno stelo: per lei è qualcosa di piccolo che si muove, e basta.
    const h = a.dir + r.range(-1.2, 1.2);
    const t = segna(c, FOGLIA, 'effimera', 'qualcosa di piccolo che si muove', a.x + Math.cos(h) * 1.7, a.y + Math.sin(h) * 1.7, 0.5, 'vista');
    foglia = t.id === FOGLIA;
  } else c.traccia = null;

  comincia(c, a);
  // Chi sta fermo non si fa notare, ma se l'ha già vista non serve a niente.
  const notata = ombra ? (ombra.target === a.id ? 1 : 0.35) : 0;
  prova('aspettare ferma', a, a.x, a.y, 0, 0.2 + 0.25 * c.resa, ombra ? 1 - paura * notata : c.resa, 0, 1.4 * paura * notata, ombra ? 'non la nota' : 'passa qualcosa');
  if ((preda || foglia) && a.energy < 0.92) {
    const t = c.traccia!;
    const d = preda ? occhi.dPreda : 1.7;
    const p = preda ? speraLingua(preda, d, c) : 0.7;
    const lungo = d > GITTATA * stazza(a);
    const grosso = preda?.kind === 'libellula' ? GROSSA : 1;
    prova(lungo ? 'balzarle addosso' : 'scattare con la lingua', a, t.x, t.y, 1, p * grosso * (0.3 + 1.1 * fame), p, lungo ? 0.06 : 0.02, paura * 0.9, 'la prende');
    // Se viene da questa parte tra un momento sarà più facile; se no se ne va.
    if (lungo && preda) prova('lasciarla venire', a, a.x, a.y, 0, (incontro(preda, d) > 0.3 ? 0.85 : 0.3) * p * (0.3 + 1.1 * fame), p * 0.7, 0, paura * 0.8, 'le arriva a tiro');
  }
  if (paura > 0.05) {
    // Fredda salta poco: si butta prima, o non si butta.
    if (acquaVicina(w, a)) {
      const l = dist(tuffo[0] - a.x, tuffo[1] - a.y);
      const scampo = clamp(0.97 - 0.02 * l * (1.5 - 0.5 * caldo) - (ombra!.kind === 'biscia' ? 0.15 : 0));
      prova('tuffarsi in acqua', a, tuffo[0], tuffo[1], 1, 0.3 + 0.35 * paura, scampo, 0.05, paura * (1 - scampo), 'se la cava');
    } else {
      const h = Math.atan2(a.y - ombra!.y, a.x - ombra!.x) + r.gauss() * 0.4;
      const scampo = clamp(0.35 + 0.4 * caldo);
      prova('balzare nell’erba', a, a.x + Math.cos(h) * 11, a.y + Math.sin(h) * 11, 1, 0.3 + 0.25 * paura, scampo, 0.07, paura * (1 - scampo), 'se la cava');
    }
  }
  const s0 = sole(w, a.x, a.y);
  if (s0 > 0.25 && !w.isWater(a.x, a.y)) prova('scaldarsi al sole', a, a.x, a.y, 0, 0.55 * freddo(c) * s0, s0, 0, 1.2 * paura, 'si scalda');
  const pelle = secca(w, a);
  if (pelle > 0.25) {
    if (c.casaX === undefined || w.time > (c.visto ?? 0)) {
      [c.casaX, c.casaY] = w.water(a.x, a.y);
      c.visto = w.time + 20;
    }
    if (dist(c.casaX - a.x, c.casaY! - a.y) < 40) prova('bagnarsi la pelle', a, c.casaX, c.casaY!, 0.5, 0.75 * pelle, 0.9, 0.03, paura, 'trova acqua');
  }
  const ama = !a.female && w.season <= 1 && mature(a) && a.cooldown <= 0;
  if (ama && a.energy > 0.5 && w.here > 0.4 && !(w.time < (c.nonAma ?? 0))) prova('nuotare da una femmina', a, a.x, a.y, 0.7, 0.3 + 0.35 * a.energy, 0.5 * a.energy, 0.03, 1.2 * paura, 'lei accetta');
  // Il canto chiama le femmine, ma anche chi le rane le mangia.
  if (ama && w.light < 0.5 && calma) prova('gracidare', a, a.x, a.y, 0, 0.3 + 0.25 * a.energy, 0.3 + 0.4 * a.energy, 0.01, 1.5 * paura, 'una femmina sente');
  // Il posto nuovo lo sceglie una volta e poi ci va.
  if (c.giroX === undefined) [c.giroX, c.giroY] = w.nook(a, occhi.vicini > 1 && r.chance(0.6));
  prova('cambiare posto', a, c.giroX, c.giroY!, 0.5, (calma ? 0.07 : 0.3) + 0.26 * (1 - c.resa) * (0.6 + 0.6 * fame) + 0.06 * Math.min(4, occhi.vicini), 0.45, 0.03, paura, 'trova di meglio');

  const s = decidi(w, c);
  if (s.nome === 'tuffarsi in acqua' || s.nome === 'balzare nell’erba') {
    a.state = s.nome === 'tuffarsi in acqua' ? TUFFO : BALZO;
    a.timer = 4;
    c.traccia && (c.traccia.sicuro = 1);
  }
  const va = s.passo > 0;
  a.tx = clamp(va ? s.x : a.x, 9, Infinity);
  a.ty = clamp(va ? s.y : a.y, 9, Infinity);
}

/** Un passo della rana sveglia, che non ha uova da deporre. */
export function rana(w: World, a: Animal): void {
  const c = cervello(a);
  scalda(w, a, c);
  // Sott'acqua e a mezz'aria non si decide niente.
  if (a.state === SOTTO) {
    a.timer -= DT;
    a.z = 0;
    if (a.timer > 0) return;
    a.state = AGGUATO;
    c.t = -9;
  } else if (a.state === TUFFO || a.state === BALZO) {
    const left = w.go(a, a.tx, a.ty, 0, ANIMALS.rana.speed * 1.9 * vigore(c));
    a.z = w.isWater(a.x, a.y) ? 0 : 0.5 + Math.abs(Math.sin(w.time * 4 + a.id)) * 1.4;
    a.timer -= DT;
    if (left > 0.8 && a.timer > 0) return;
    const wet = w.isWater(a.x, a.y);
    a.state = wet ? SOTTO : AGGUATO;
    // Chi si è spaventato di più resta giù più a lungo; ma l'acqua è fredda e l'aria finisce.
    a.timer = w.rng.range(4, 9);
    a.tx = a.x;
    a.ty = a.y;
    c.resa = 0.6;
    c.giroX = undefined;
    c.t = -9;
    return;
  } else if (a.state === LINGUA) {
    a.timer -= DT;
    if (a.timer > 0) return;
    a.state = AGGUATO;
    a.tx = a.x;
    a.ty = a.y;
  }
  if (turno(w, a, 5)) pensaRana(w, a, c);
  if (a.state === TUFFO || a.state === BALZO) return;
  const s = c.scelta!;
  switch (s.nome) {
    case 'scattare con la lingua':
    case 'balzarle addosso':
      return colpisce(w, a, c, s);
    case 'nuotare da una femmina':
      if (w.courtship(a, 150, ANIMALS.rana.speed * 0.7)) return;
      if ((w.tick + a.id) % 5 === 0) {
        c.nonAma = w.time + 2.5;
        c.t = -9;
      }
      a.state = AGGUATO;
      return;
    case 'gracidare':
      a.state = 'gracida';
      a.z *= 0.8;
      return;
    case 'scaldarsi al sole':
      a.state = AL_SOLE;
      a.z *= 0.7;
      return;
    case 'bagnarsi la pelle':
    case 'cambiare posto':
      a.state = w.pond[w.cell(a.x, a.y)] > 1.5 ? 'saltella nell’erba umida' : 'saltella lungo la riva';
      if (w.hop(a, a.tx, a.ty) >= 1) return;
      if (s.nome === 'cambiare posto') {
        c.giroX = undefined;
        c.resa = Math.max(0.65, c.resa!);
      }
      a.tx = a.x;
      a.ty = a.y;
      c.t = -9;
      return;
    default:
      a.state = occhi.ombra && c.traccia && MANGIARANE.has(c.traccia.kind) ? IMMOBILE : AGGUATO;
      a.z *= 0.7;
  }
}
/** La lingua parte e torna in un istante: o c'è qualcosa attaccato, o no. */
function colpisce(w: World, a: Animal, c: Cervello, s: Idea): void {
  const t = c.traccia;
  const b = t && t.id !== FOGLIA ? w.animal(t.id) : undefined;
  a.dir = Math.atan2(s.y - a.y, s.x - a.x);
  a.state = LINGUA;
  a.timer = 0.7;
  a.energy -= 0.0015;
  c.traccia = null;
  c.t = -9;
  if (!b || b.dead || hidden(b) || dist(b.x - a.x, b.y - a.y) > 5 || !w.rng.chance(s.riesce)) {
    c.resa = c.resa! * 0.9;
    return;
  }
  if (b.kind === 'coccinella' || b.kind === 'larva') {
    a.wary = true;
    w.noteOnce('amara', YEAR * 2, `La rana ${a.name} ha sputato una coccinella: è amara. D’ora in poi eviterà quel rosso.`, 'nota');
    return;
  }
  w.eat('rana', b, a);
  a.energy = Math.min(1, a.energy + (b.kind === 'formica' ? 0.08 : 0.2));
  c.resa = Math.min(1, c.resa! + 0.3);
}

// ------------------------------------------------------------------ i rettili: cosa c'è da mangiare

const GOLA: Record<Rettile['kind'], Partial<Record<Kind, number>>> = {
  lucertola: { formica: 0.25, cavalletta: 0.22, ragno: 0.2, bruco: 0.2, larva: 0.2 },
  biscia: { rana: 0.5, girino: 0.3, topo: 0.3, lucertola: 0.3, scardola: 0.3, trota: 0.3, luccio: 0.3 },
  vipera: { topo: 0.7, lucertola: 0.5, cavalletta: 0.05 },
};
/** Quanto veleno serve per uccidere, su una ghiandola piena. */
const DOSE: Partial<Record<Kind, number>> = { topo: 0.3, lucertola: 0.18 };
const RICARICA = 75;
/** Fin dove arriva il collo della vipera, e dopo quanto il veleno finisce il lavoro. */
const MORSO = 2.4;
const STRISCIA = 'si avvicina di soppiatto';
const SEGUE = 'segue la preda morsa';
const PRIMA: Record<Rettile['kind'], string> = { lucertola: 'va a caccia di insetti', biscia: 'esplora la riva', vipera: 'striscia tra i sassi' };
const SCATTA: Record<Rettile['kind'], string> = { lucertola: 'scatta su un insetto', biscia: 'scivola verso una preda', vipera: 'scatta e morde' };

const corsa = (a: Rettile, c: Cervello): number => VERT[a.kind].run * (0.62 + 0.38 * Math.min(1, a.breath * 2.2)) * vigore(c);
function fiuta(b: Animal, d: number): void {
  if (b === io || b.gone || hidden(b)) return;
  const { kind } = io as Rettile;
  if (b.kind === kind) {
    if (d < 7) occhi.vicini++;
    if (!b.female && (!occhi.rivale || d < occhi.dRivale)) [occhi.rivale, occhi.dRivale] = [b, d];
    return;
  }
  const g = GOLA[kind][b.kind];
  if (!g || (kind === 'lucertola' && b.z > 2.5) || (b.kind === 'cavalletta' && kind === 'vipera' && b.age <= 60)) return;
  if (isFish(b.kind) && (girth(b) >= 0.75 || !mondo.shallow(b.x, b.y))) return;
  // La biscia lecca l'aria e sa chi c'è anche se sta fermo. Gli altri due hanno occhi per ciò che si muove.
  if (kind !== 'biscia' && !b.moving && d > 2.5) return;
  const s = (g * (b.ill || b.energy < 0.25 ? 1.3 : 1) * (io.target === b.id ? 1.5 : 1)) / (kind === 'lucertola' ? 4 + d : 8 + d);
  if (s <= occhi.vale) return;
  occhi.preda = b;
  occhi.dPreda = d;
  occhi.vale = s;
}
/** Probabilità di chiudere la bocca sulla preda, una volta addosso. */
const presa = (b: Animal, c: Cervello): number => clamp(((CATCH[b.kind] ?? 0.85) + (b.ill || b.breath < 0.2 ? 0.2 : 0)) * (1.6 - 0.6 * b.genes.speed) * (0.45 + 0.6 * vigore(c)), 0.05, 0.95);

/** Un posto al sole qui intorno, meglio se su un sasso e senza un altro già disteso. */
const posto: [number, number] = [0, 0];
function cercaSole(w: World, a: Animal, raggio: number, ombra = false): void {
  let top = -Infinity;
  // In mezzo all'acqua nessun posto va bene: resta dov'è.
  posto[0] = a.x;
  posto[1] = a.y;
  const vale = (x: number, y: number, extra: number): void => {
    if (!w.inside(x, y, 9) || w.isWater(x, y)) return;
    const s = (ombra ? -acquattato(w, x, y) : sole(w, x, y)) + extra - dist(x - a.x, y - a.y) / (raggio * 2.5);
    if (s <= top) return;
    top = s;
    posto[0] = x;
    posto[1] = y;
  };
  vale(a.x, a.y, 0.1);
  for (let i = 0; i < 6; i++) vale(a.x + w.rng.gauss() * raggio * 0.5, a.y + w.rng.gauss() * raggio * 0.5, 0);
  if (ombra || a.kind !== 'biscia') w.massi.vicini(a.x, a.y, raggio, (m) => dist(m.x - a.x, m.y - a.y) < raggio && vale(m.x + Math.cos(a.id * 2.4) * m.s, m.y + Math.sin(a.id * 2.4) * m.s, ombra ? 0 : 0.25));
}

function pensaRettile(w: World, a: Rettile, c: Cervello, puoAmare: boolean): void {
  chiude(w, a);
  const v = VERT[a.kind];
  w.around(a.x, a.y, v.sight * a.genes.sense, fiuta);
  const r = w.rng;
  const fame = 1 - a.energy;
  const forza = vigore(c);
  const qui = sole(w, a.x, a.y);
  const gela = freddo(c);
  c.resa = (c.resa ?? 0.55) * (a.kind === 'vipera' ? 0.994 : 0.985);
  let { preda } = occhi;
  // Ciò che si vede lo si vede davvero solo se niente lo copre.
  const vista = preda && (preda.moving || occhi.dPreda < 2.5) && occhi.dPreda < 10 && (occhi.dPreda < 3 || !(preda.kind in VERT) || w.vista.vede(a, preda));
  if (preda && !vista && a.kind !== 'biscia') preda = null;
  if (preda) {
    const t = segna(c, preda.id, preda.kind, nome(preda.kind), preda.x, preda.y, 1, 'vista');
    if (!vista) {
      // L'odore dice la direzione; quanto è lontano, lo scopre andando.
      const vago = occhi.dPreda * 0.16;
      t.x += r.gauss() * vago;
      t.y += r.gauss() * vago;
      t.sicuro = clamp(1 - occhi.dPreda / 22, 0.3, 0.9);
      t.come = 'olfatto';
    }
  } else if (c.traccia && (c.traccia.sicuro *= 0.9) < 0.3) c.traccia = null;

  comincia(c, a);
  // Il posto al sole si cerca quando serve, e poi lo si tiene.
  if (c.casaX === undefined || w.time > (c.visto ?? 0)) {
    cercaSole(w, a, a.kind === 'vipera' ? 14 : 11, c.caldo! > SCOTTA);
    [c.casaX, c.casaY] = posto;
    c.visto = w.time + 9;
  }
  const [sx, sy] = [c.casaX, c.casaY!];
  const la = sole(w, sx, sy);
  const passoSole = dist(sx - a.x, sy - a.y) < 1 ? 0 : 0.3;
  // Vale quanto rinfresca davvero: in un prato rasato è meglio andare a caccia che cuocere fermi.
  const fresco = c.caldo! > SCOTTA ? 1 - acquattato(w, sx, sy) : 0;
  if (c.caldo! > SCOTTA) prova('mettersi all’ombra', a, sx, sy, passoSole, (0.45 + 1.5 * (c.caldo! - SCOTTA)) * fresco, fresco, 0.01, 0, 'si rinfresca');
  else prova('scaldarsi al sole', a, sx, sy, passoSole, Math.max(la, qui) * (0.95 * gela + 0.1 + 0.16 * a.energy) + 0.03, Math.max(la, qui), 0.01, 0, 'si scalda');

  // Aspetta che la stagione e le forze ci siano, poi l'amore pesa quasi quanto la fame.
  if (puoAmare && !a.female && !(w.time < (c.nonAma ?? 0))) prova('seguire una femmina', a, a.x, a.y, 0.6, ((a.crush ? 0.62 : 0.42) + 0.3 * a.energy) * (1 - 0.6 * gela), 0.5 * a.energy, 0.03, 0, 'la trova');
  const voglia = 0.06 + 1.25 * fame;
  if (a.kind === 'vipera') pensaVipera(w, a, c, preda, voglia, forza, gela);
  else {
    // Con qualcosa di vivo davanti, cercare altrove vale meno.
    let altrove = 1;
    if (preda) {
      const d = occhi.dPreda;
      const p = presa(preda, c);
      const gola = Math.min(1, a.kind === 'lucertola' ? 0.6 + 1.6 * (GOLA.lucertola[preda.kind] ?? 0) : 0.45 + 1.1 * (GOLA.biscia[preda.kind] ?? 0));
      altrove = 1 - 0.9 * p * Math.exp(-d / 6);
      const t = c.traccia!;
      const inAcqua = a.kind === 'biscia' && w.isWater(preda.x, preda.y);
      if (d < (a.kind === 'biscia' ? 5 : 9)) prova('scattare sulla preda', a, t.x, t.y, 1, p * gola * voglia * Math.exp(-d / (9 * forza)) * (a.breath < 0.15 ? 0.4 : 1), p * Math.exp(-d / 14), 0.01 + 0.006 * d, 0, 'la prende');
      // L'acqua è piena di cibo, ma porta via il caldo in pochi secondi: fredda com'è non prenderebbe niente.
      if (d > 2.5) prova(inAcqua && !w.isWater(a.x, a.y) ? 'entrarle dietro in acqua' : t.come === 'olfatto' ? 'seguirne l’odore' : 'strisciare più vicino', a, t.x, t.y, 0.35, 0.8 * gola * voglia * Math.exp(-d / 24) * (inAcqua ? 0.35 + 0.65 * clamp(c.caldo! / 0.6) : 1) * (a.kind === 'lucertola' ? 0.7 : 1), p * 0.75 * Math.exp(-d / 30), 0.02, 0, 'la raggiunge');
    }
    if (a.kind === 'lucertola') {
      if (occhi.rivale && !a.female && w.season < 2 && occhi.dRivale < 5 && !(c.no === occhi.rivale.id && w.time < c.finoA)) {
        const b = occhi.rivale;
        const p = 1 / (1 + Math.exp(-5 * (a.genes.size * (0.5 + 0.5 * a.energy) * a.tail - b.genes.size * (0.5 + 0.5 * b.energy) * b.tail)));
        prova('scacciare il rivale', a, b.x, b.y, 0.8, 0.5 * p * (1 - gela), p, 0.03, 0, 'lo manda via');
      }
    } else if (c.nonAma === undefined || !w.isWater(a.x, a.y)) {
      // In acqua ci si entra da caldi.
      const [x, y] = meta(w, a, c);
      if (w.isWater(x, y)) prova('entrare in acqua', a, x, y, 0.4, (0.1 + 0.62 * fame) * clamp(c.caldo! / 0.6), 0.35 * forza, 0.02, 0, 'trova rane e girini');
    }
    if (!(a.kind === 'biscia' && w.isWater(...meta(w, a, c)) && !w.isWater(a.x, a.y))) {
      const [x, y] = meta(w, a, c);
      prova(a.kind === 'biscia' ? 'saggiare la riva con la lingua' : 'frugare tra i sassi', a, x, y, 0.35, (0.1 + 0.7 * fame) * (1 - 0.55 * gela) * altrove, 0.4 * forza, 0.02, 0, 'trova qualcosa');
    }
  }
  const s = decidi(w, c);
  a.tx = s.x;
  a.ty = s.y;
  // Chi è puntato può accorgersene: da qui in poi la preda sa di avere addosso qualcuno.
  a.target = /preda|odore|dietro in acqua|vicino|mordere/.test(s.nome) && preda ? preda.id : s.nome === 'scacciare il rivale' ? occhi.rivale!.id : 0;
}
/** La tana di topi abitata che la lingua della vipera sente più forte, esclusa quella dove sta già aspettando. Il punto d'agguato finisce in `posto`, a un morso dall'uscita. */
function pista(w: World, a: Rettile): boolean {
  let meglio = 0.15;
  for (const d of w.fauna.dens) {
    if (d.kind !== 'topo' || d.vuota) continue;
    const l = dist(d.x - a.x, d.y - a.y);
    if (l > 70 || l < 6) continue;
    const sente = Math.exp(-l / 35);
    if (sente <= meglio) continue;
    const [x, y] = [d.x + ((a.x - d.x) / l) * 2, d.y + ((a.y - d.y) / l) * 2];
    if (w.isWater(x, y)) continue;
    meglio = sente;
    posto[0] = x;
    posto[1] = y;
  }
  return meglio > 0.15;
}
/** Il posto dove sta andando a cercare: lo tiene finché non ci arriva. */
function meta(w: World, a: Rettile, c: Cervello): [number, number] {
  if (c.giroX === undefined || dist(c.giroX - a.x, c.giroY! - a.y) < 1.3 || w.time > (c.guarda ?? 0)) {
    const casa = a.home ? w.fauna.den(a.home) : undefined;
    const lontano = casa && dist(casa.x - a.x, casa.y - a.y) > w.fauna.range(a.kind) * 0.6;
    if (lontano) [c.giroX, c.giroY] = [casa.x, casa.y];
    else if (a.kind === 'biscia') [c.giroX, c.giroY] = w.rng.chance(0.3) ? w.water(a.x, a.y) : w.shore(a.x, a.y);
    else if (a.kind === 'vipera' && pista(w, a)) [c.giroX, c.giroY] = posto;
    else {
      const h = a.dir + w.rng.gauss() * 1.3;
      const l = w.rng.range(5, 14);
      [c.giroX, c.giroY] = [clamp(a.x + Math.cos(h) * l, 14, 1e5), clamp(a.y + Math.sin(h) * l, 14, 1e5)];
      if (!w.inside(c.giroX, c.giroY, 14) || w.isWater(c.giroX, c.giroY)) [c.giroX, c.giroY] = [a.x - Math.cos(h) * l * 0.6, a.y - Math.sin(h) * l * 0.6];
    }
    c.guarda = w.time + 12;
  }
  return [c.giroX, c.giroY!];
}

/** La vipera non insegue nessuno: sceglie dove aspettare, quando colpire e quanto veleno spendere. */
function pensaVipera(w: World, a: Rettile, c: Cervello, preda: Animal | null, voglia: number, forza: number, gela: number): void {
  const veleno = c.veleno ?? 1;
  if (c.morsa) {
    const m = c.morsa;
    const d = dist(m.x - a.x, m.y - a.y);
    prova('seguire la preda morsa', a, m.x, m.y, m.morta || w.time - m.da > 2 ? 0.35 : 0, 0.5 + 0.5 * voglia - 0.008 * d, clamp(0.95 - d / 60), 0.01, 0, 'la ritrova');
  } else if (preda) {
    const d = occhi.dPreda;
    const serve = DOSE[preda.kind] ?? 0;
    const gola = Math.min(1, 0.3 + (GOLA.vipera[preda.kind] ?? 0));
    const t = c.traccia!;
    const svelta = velocita(preda);
    // Vicino il colpo è quasi certo; al limite del collo arriva tardi e senza forza.
    const p = clamp(presa(preda, c) * (1.35 - 0.75 * (d / MORSO) ** 2)) * Math.exp(-svelta / 22);
    if (d < MORSO) {
      const pieno = Math.min(veleno, serve * 1.9);
      // Un topo morso appena scappa lontano e a volte se la cava; la ghiandola piena serve anche domani.
      prova('mordere a fondo', a, t.x, t.y, 1, p * letale(pieno, serve) * gola * voglia, p * letale(pieno, serve), 0.02 + 0.22 * pieno * (1.3 - veleno), 0, 'non va lontano');
      if (serve) {
        const poco = Math.min(veleno, serve * 1.05);
        prova('mordere risparmiando veleno', a, t.x, t.y, 1, p * letale(poco, serve) * gola * voglia, p * letale(poco, serve), 0.02 + 0.22 * poco * (1.3 - veleno), 0, 'muore più lontano');
      }
    }
    const viene = incontro(preda, d) > 0.4;
    if (d > MORSO * 0.4) prova('lasciarla avvicinare', a, a.x, a.y, 0, (viene ? 0.72 : 0.3) * gola * voglia * (viene ? Math.exp(-d / 14) : Math.exp(-d / 5)) + 0.05, (viene ? 0.6 : 0.25) * p, 0, 0, 'le viene a tiro');
    if (d > MORSO * 0.8) prova('strisciare più vicino', a, t.x, t.y, 0.35, 0.62 * gola * voglia * Math.exp(-d / 20) * forza, 0.5 * presa(preda, c) * Math.exp(-d / 20), 0.02, 0, 'le arriva a tiro');
  }
  prova('restare in agguato', a, a.x, a.y, 0, (0.14 + 0.4 * c.resa! * (0.5 + voglia)) * (1 - 0.35 * gela), 0.5 * c.resa!, 0, 0, 'passa un topo');
  const [x, y] = meta(w, a, c);
  prova('cambiare agguato', a, x, y, 0.35, (0.08 + 0.5 * voglia * (1 - c.resa!)) * (1 - 0.5 * gela), 0.35, 0.02, 0, 'trova un posto migliore');
}
/** Quanto è probabile che quella dose uccida. */
const letale = (dose: number, serve: number): number => (serve ? clamp(0.25 + 0.7 * (dose / serve - 0.55)) : 1);

/** Il veleno lavora da solo: chi è stato morso corre ancora un poco, poi cade. */
function veleno(w: World, a: Rettile, c: Cervello): void {
  c.veleno = Math.min(1, (c.veleno ?? 1) + DT / RICARICA);
  const m = c.morsa;
  if (!m) return;
  if (!m.morta) {
    const b = w.animal(m.id);
    if (!b || b.dead) {
      // L'ha presa qualcun altro.
      c.morsa = undefined;
      c.t = -9;
      return;
    }
    // La segue con la lingua: sa dov'è passata, con qualche secondo di ritardo.
    if ((w.tick + a.id) % 5 === 0) [m.x, m.y] = [b.x, b.y];
    if (w.time < m.cade) return;
    if (!m.basta) {
      c.morsa = undefined;
      c.t = -9;
      return;
    }
    m.persa = hidden(b);
    w.eat('vipera', b, a);
    w.paura.catches++;
    [m.x, m.y, m.morta] = [b.x, b.y, true];
  }
  if (w.time - m.da > 45) {
    c.morsa = undefined;
    c.t = -9;
  }
}

/** Un passo di un rettile sveglio e non in fuga: caldo, cibo, amore, riposo. */
export function rettile(w: World, a: Rettile, puoAmare: boolean): void {
  const c = cervello(a);
  const v = VERT[a.kind];
  // Finita la stagione la dimentica: altrimenti il pannello direbbe «chi corteggia» per tutto l'anno.
  if (a.crush && (w.yearPhase < v.breeds[0] || w.yearPhase > v.breeds[1])) a.crush = 0;
  // Chi ha già il muso in una tana finisce quello che ha cominciato.
  if (!c.morsa && a.energy < 0.66 && w.fauna.razzie.prova(a, false)) return;
  if (turno(w, a, 5)) pensaRettile(w, a, c, puoAmare);
  const s = c.scelta!;
  const passo = v.walk * (0.75 + 0.35 * vigore(c));
  a.moving = false;
  // Lombrichi, moscerini, nidiacei: il cibo che la simulazione non mostra. Ci vuole un corpo sveglio per trovarlo.
  const briciole = (): void => void (a.energy = Math.min(1, a.energy + v.scraps * DT * (a.energy < 0.5 ? 1.1 : 0.45) * ((a.kind === 'lucertola' ? 0.9 : 0.55) + 0.5 * vigore(c))));
  switch (s.nome) {
    case 'scaldarsi al sole':
    case 'mettersi all’ombra':
      a.state = s.passo ? 'gironzola' : s.nome === 'scaldarsi al sole' ? AL_SOLE : OMBRA;
      if (s.passo && w.go(a, a.tx, a.ty, 0, passo) < 1) c.t = -9;
      return;
    case 'seguire una femmina':
      if (w.courtship(a, w.fauna.range(a.kind) * (1 + 2.5 * w.fauna.need(a.kind)), v.walk * (w.scale > 3 ? 2.6 : 1.7))) return;
      if ((w.tick + a.id) % 5 === 0) c.nonAma = w.time + 2;
      a.state = PRIMA[a.kind];
      return;
    case 'scacciare il rivale': {
      const b = w.animal(a.target);
      a.state = 'insegue un rivale';
      if (!b || b.dead || b.partner || hidden(b)) return void (c.t = -9);
      if (w.go(a, b.x, b.y, 0, corsa(a, c) * 0.8) > 1.2) return;
      const mio = w.rng.chance(s.riesce);
      const [su, giu] = mio ? [a, b] : [b, a];
      const p = cervello(giu);
      // Chi perde si sposta e per un po' non ci riprova.
      [p.giroX, p.giroY] = [giu.x + (giu.x - su.x) * 8, giu.y + (giu.y - su.y) * 8];
      p.guarda = w.time + 10;
      p.no = su.id;
      p.finoA = w.time + 25;
      c.no = b.id;
      c.finoA = Math.max(c.finoA, w.time + 12);
      a.target = 0;
      p.t = c.t = -9;
      return;
    }
    case 'scattare sulla preda':
    case 'strisciare più vicino':
    case 'seguirne l’odore':
    case 'entrarle dietro in acqua':
      return insegue(w, a, c, s, passo);
    case 'mordere a fondo':
    case 'mordere risparmiando veleno':
      return morde(w, a, c, s);
    case 'seguire la preda morsa':
      return ritrova(w, a, c, passo);
    case 'lasciarla avvicinare':
    case 'restare in agguato':
      a.state = AGGUATO;
      if (c.traccia && s.nome === 'lasciarla avvicinare') a.dir += Math.atan2(Math.sin(Math.atan2(c.traccia.y - a.y, c.traccia.x - a.x) - a.dir), Math.cos(Math.atan2(c.traccia.y - a.y, c.traccia.x - a.x) - a.dir)) * 0.15;
      return briciole();
    default:
      a.state = PRIMA[a.kind];
      if (w.go(a, a.tx, a.ty, 0, passo) < 1.3) {
        c.giroX = undefined;
        if (a.kind === 'vipera') c.resa = Math.max(c.resa!, 0.6);
        c.t = -9;
      }
      briciole();
  }
}
function insegue(w: World, a: Rettile, c: Cervello, s: Idea, passo: number): void {
  const b = w.animal(a.target);
  const t = c.traccia;
  if (!b || b.dead || hidden(b) || !t) {
    a.target = 0;
    c.traccia = null;
    c.t = -9;
    return;
  }
  const svelto = s.passo > 0.5;
  a.state = svelto ? SCATTA[a.kind] : STRISCIA;
  if (svelto) a.breath = Math.max(0, a.breath - DT / 14);
  const d = dist(b.x - a.x, b.y - a.y);
  // Da vicino la vede; da lontano va dove crede che sia.
  if (d < 6) [t.x, t.y] = [b.x, b.y];
  w.go(a, t.x, t.y, 0, svelto ? corsa(a, c) : passo);
  if (d > 1.3 || Math.abs(b.z - a.z) > 3) return;
  a.target = 0;
  a.timer = 2;
  c.traccia = null;
  c.t = -9;
  if (b.kind === 'lucertola' && lasciaCoda(w, b, a)) return void (c.nonAma = w.time + 2);
  if (!w.rng.chance(presa(b, c))) {
    a.state = 'manca la preda';
    a.breath *= 0.7;
    c.resa = c.resa! * 0.8;
    return;
  }
  ingoia(w, a, c, b);
}
function ingoia(w: World, a: Rettile, c: Cervello, b: Animal): void {
  if (b.kind in VERT) {
    w.paura.catches++;
    w.paura.scare(b.x, b.y, 0.45);
    w.tell(a, `ha preso ${VERT[b.kind as Beast].article}, ${b.name}`);
  }
  if (!b.dead) w.eat(a.kind, b, a);
  w.fauna.afferra(a, b as Animal, MEAL[b.kind] ?? 0.2, false);
  c.resa = Math.min(1, c.resa! + 0.3);
}
/** Il colpo dura meno di un battito: il collo si distende, i denti entrano, e la lascia subito andare. */
function morde(w: World, a: Rettile, c: Cervello, s: Idea): void {
  const b = w.animal(a.target);
  a.target = 0;
  a.state = SCATTA.vipera;
  c.traccia = null;
  c.t = -9;
  if (!b || b.dead || hidden(b)) return;
  const d = dist(b.x - a.x, b.y - a.y);
  a.dir = Math.atan2(b.y - a.y, b.x - a.x);
  a.timer = 1;
  const serve = DOSE[b.kind] ?? 0;
  const dose = Math.min(c.veleno ?? 1, serve * (s.nome === 'mordere a fondo' ? 1.9 : 1.05));
  const tocca = clamp(presa(b, c) * (1.35 - 0.75 * (d / MORSO) ** 2)) * Math.exp(-velocita(b) / 22);
  c.veleno = (c.veleno ?? 1) - dose * 0.5;
  if (d > MORSO * 1.25 || !w.rng.chance(tocca)) {
    a.state = 'manca la preda';
    c.resa = c.resa! * 0.8;
    return;
  }
  if (b.kind === 'lucertola' && lasciaCoda(w, b, a)) return;
  // Un insetto si inghiotte e basta.
  if (!serve) return ingoia(w, a, c, b);
  c.veleno -= dose * 0.5;
  const basta = w.rng.chance(letale(dose, serve));
  c.morsa = { id: b.id, kind: b.kind, name: b.name, x: b.x, y: b.y, da: w.time, cade: w.time + 2.5 + (9 * serve) / (serve + dose), basta, morta: false, persa: false };
  b.breath = Math.min(b.breath, 0.1);
  b.fear = 1;
  b.ferite = Math.max(b.ferite, 0.3);
  w.noteOnce('morso', YEAR, `La vipera ${a.name} ha morso ${nome(b.kind)} e l’ha subito lasciato andare. Adesso aspetta: poi lo ritroverà con la lingua.`, 'nota');
}
function ritrova(w: World, a: Rettile, c: Cervello, passo: number): void {
  const m = c.morsa;
  if (!m) return void (c.t = -9);
  a.state = SEGUE;
  // Appena morsa, una preda disperata può ancora mordere: aspetta che si allontani.
  if (!m.morta && w.time - m.da < 2) return;
  if (w.go(a, m.x, m.y, 0, passo * 1.25) > 1 || !m.morta) return;
  c.morsa = undefined;
  c.t = -9;
  if (m.persa) {
    a.state = 'manca la preda';
    return;
  }
  w.fauna.afferra(a, { kind: m.kind } as Animal, MEAL[m.kind] ?? 0.2, false);
  w.tell(a, `ha ritrovato ${nome(m.kind)} che aveva morso`);
  c.resa = Math.min(1, c.resa! + 0.4);
}

// ------------------------------------------------------------------ i rettili: salvarsi

/**
 * Una bocca si è chiusa sulla lucertola. Se l'ha presa da dietro tiene la coda, e lei può lasciargliela: le costa la riserva di grasso
 * per l'inverno, e per mesi correrà peggio. Chi è caldo e grosso prova prima a divincolarsi. Vero se è scappata senza coda.
 */
export function lasciaCoda(w: World, a: Animal, chi: Animal): boolean {
  if (a.tail <= 0.9) return false;
  const c = cervello(a);
  c.caldo ??= 0.6;
  const daDietro = Math.cos(Math.atan2(a.y - chi.y, a.x - chi.x) - a.dir);
  if (!w.rng.chance(clamp(0.52 + 0.38 * daDietro))) return false;
  const strappo = clamp(0.1 + 0.2 * vigore(c) * a.genes.size - (chi.kind in VERT ? 0.1 * VERT[chi.kind as Beast].mass : 0));
  comincia(c, a);
  prova('lasciargli la coda', a, a.x, a.y, 1, 0.95, 0.95, 0.15 + 0.35 * (1 - a.energy) * (w.season === 2 ? 1.5 : 1), 0.05, 'si salva');
  prova('divincolarsi', a, a.x, a.y, 1, strappo, strappo, 0, 1 - strappo, 'si salva intera');
  const s = decidi(w, c);
  if (s.nome !== 'lasciargli la coda') return false;
  a.tail = 0;
  a.fear = 1;
  a.energy = Math.max(0.02, a.energy - 0.05);
  chi.timer = 5;
  chi.target = 0;
  chi.energy = Math.min(1, chi.energy + 0.06);
  chi.state = 'si ritrova in bocca solo una coda';
  const gli = ({ biscia: 'alla biscia', corvo: 'al corvo', cicogna: 'alla cicogna', volpe: 'alla volpe', vipera: 'alla vipera' } as Partial<Record<Kind, string>>)[chi.kind] ?? 'al predatore';
  w.noteOnce('coda', YEAR, `La lucertola ${a.name} ha lasciato la coda ${gli} ed è scappata. Le ricrescerà.`, 'nota');
  return true;
}

const SERPENTI = new Set<Kind>(['biscia', 'vipera']);
const INFILATA = 'sotto un sasso';
const MORTA = 'si finge morta';
const SOFFIA = 'si gonfia e soffia';
const nemico = { b: null as Animal | null, d: 0 };
function teme(b: Animal, d: number): void {
  if (b === io || d >= nemico.d) return;
  const foes = FOES[io.kind as Beast]!;
  const k = b.kind as Beast;
  const punta = b.target === io.id;
  if (!foes.of.includes(k) && !(punta && foes.sly.includes(k))) return;
  // Un'aquila posata non spaventa nessuno; chi dorme nemmeno.
  if (b.gone || hidden(b) || (k === 'aquila' && !b.moving) || (k === 'volpe' && b.z > 0.5) || /^(dorme|cova|riposa)/.test(b.state)) return;
  if (d > foes.near * 0.5 && !mondo.vista.vede(io, b)) return;
  nemico.b = b;
  nemico.d = d;
}
function guardaNemici(w: World, a: Rettile, fugge: boolean): void {
  io = a;
  mondo = w;
  const foes = FOES[a.kind]!;
  // Allo scoperto si vede arrivare da lontano; gli audaci lo lasciano avvicinare.
  nemico.b = null;
  nemico.d = fugge ? foes.near * 1.7 + 6 : foes.near * a.genes.sense * clamp(1.9 - 0.95 * a.genes.bold + 0.5 * a.fear, 0.6, 1.8) * (1.55 - 0.7 * w.paura.cover(w, a.x, a.y));
  w.around(a.x, a.y, nemico.d, teme);
}
/** La fessura giusta: vicina, dalla parte opposta al pericolo, e troppo stretta per lui. */
const buco = { x: 0, y: 0, l: 0, vale: 0 };
function cercaBuco(w: World, a: Rettile, b: Animal, v: number, suo: number): boolean {
  buco.vale = -1;
  const stretta = SERPENTI.has(b.kind) ? 0.45 : 0.97;
  const pesa = (x: number, y: number, bonta: number): void => {
    const l = dist(x - a.x, y - a.y);
    // Arriva prima lei o lui?
    const margine = dist(x - b.x, y - b.y) / suo - l / v;
    const p = (stretta * bonta) / (1 + Math.exp(-3 * margine));
    if (p <= buco.vale) return;
    buco.x = x;
    buco.y = y;
    buco.l = l;
    buco.vale = p;
  };
  const casa = a.home ? w.fauna.den(a.home) : undefined;
  if (casa && dist(casa.x - a.x, casa.y - a.y) < 40) pesa(casa.x, casa.y, 1);
  w.massi.vicini(a.x, a.y, 16, (m) => dist(m.x - a.x, m.y - a.y) < 16 && pesa(m.x, m.y, a.kind === 'vipera' && m.s < 1.4 ? 0.6 : 0.92));
  return buco.vale > 0;
}

function pensaFuga(w: World, a: Rettile, c: Cervello, b: Animal, d: number): void {
  const forza = vigore(c);
  const k = b.kind as Beast;
  const punta = b.target === a.id;
  const v = Math.max(1, corsa(a, c) * a.genes.speed);
  const suo = punta ? VERT[k].run : VERT[k].walk * 1.2;
  const folto = w.paura.cover(w, a.x, a.y);
  const t = segna(c, b.id, b.kind, nome(b.kind), b.x, b.y, 1, 'vista');
  t.vx = (b.x - b.px) / DT;
  t.vy = (b.y - b.py) / DT;
  // Da quanto in fretta gli arriva addosso dipende quanto c'è da decidere.
  const addosso = Math.exp(-Math.max(0, d - 1.5) / 4);
  const PELLE = 1.3;
  comincia(c, a);
  /** `p`: quanto crede di cavarsela. */
  const via = (n: string, x: number, y: number, passo: number, p: number, costo: number, dice = 'se la cava'): void => prova(n, a, x, y, passo, 0.5, p, costo, PELLE * (1 - clamp(p)), dice);
  // Il disegno della vipera e il dorso della lucertola si confondono col suolo: fermi, chi non li ha già visti passa oltre.
  const mimetismo = { lucertola: 0.5, biscia: 0.35, vipera: 0.72 }[a.kind];
  via('restare immobile', a.x, a.y, 0, 1 - (punta ? 0.95 : (1 - mimetismo) * (1 - 0.5 * folto)) * (0.25 + 0.75 * addosso), 0.02, 'non lo nota');
  if (a.kind !== 'biscia' && cercaBuco(w, a, b, v, suo)) via(a.kind === 'vipera' ? 'infilarsi tra i sassi' : 'correre alla fessura', buco.x, buco.y, 1, buco.vale, 0.02 + 0.002 * buco.l);
  const [fx, fy] = c.scelta?.nome === 'correre via' && a.state === 'fugge' && dist(a.tx - a.x, a.ty - a.y) > 2 ? [a.tx, a.ty] : w.paura.refuge(w, a, b.x, b.y);
  // Più lento di chi lo insegue, conta solo quanto vantaggio ha; nel folto lo si perde.
  via(a.kind === 'lucertola' ? 'correre via' : 'strisciare via nel folto', fx, fy, 1, clamp(0.18 + 0.45 * clamp(v / suo) + 0.25 * clamp(d / 10) + (punta ? 0 : 0.2), 0, 0.93), 0.05 + 0.1 * (1 - a.breath));
  if (a.kind === 'biscia') {
    if (acquaVicina(w, a)) {
      const l = dist(tuffo[0] - a.x, tuffo[1] - a.y);
      // La cicogna in acqua bassa ci cammina: il fiume ferma il corvo, non lei. E l'acqua gela i muscoli.
      via('tuffarsi in acqua', tuffo[0], tuffo[1], 1, clamp((k === 'cicogna' ? 0.72 : 0.93) - (l / v) * 0.22), 0.03 + 0.08 * freddo(c));
    }
    if (d < 4 && punta && !(c.no === b.id && w.time < c.finoA)) {
      via('gonfiarsi e soffiare', a.x, a.y, 0, clamp((k === 'corvo' ? 0.5 : 0.25) * a.genes.size + 0.1 * a.genes.bold), 0.02, 'lo spaventa');
      // Chi è fredda e senza fiato non ha altro; chi può correre corre.
      if (d < 3) via('fingersi morta', a.x, a.y, 0, k === 'cicogna' ? 0.62 : 0.4, 0.04, 'la lascia stare');
    }
  }
  if (a.kind === 'vipera' && d < 3.2 && punta && !(c.no === b.id && w.time < c.finoA)) {
    via('soffiare', a.x, a.y, 0, 0.32 + 0.1 * a.genes.bold, 0.02, 'lo spaventa');
    // Il veleno serve per mangiare: a un nemico basta di solito un morso a secco.
    if (d < MORSO) {
      via('mordere a secco', b.x, b.y, 1, 0.5 * forza + 0.08, 0.05, 'lo allontana');
      if ((c.veleno ?? 1) > 0.25) via('mordere col veleno', b.x, b.y, 1, 0.72 * forza + 0.08, 0.05 + 0.3 * (1.3 - (c.veleno ?? 1)), 'lo allontana');
    }
  }
  const s = decidi(w, c);
  a.tx = s.x;
  a.ty = s.y;
}

/** Il pericolo è passato: chi è scappato l'ha scampata, una volta sola per spavento. */
function salvo(w: World, a: Rettile, c: Cervello): void {
  if (!c.scappa) return;
  c.scappa = false;
  w.paura.escapes++;
  w.tell(a, `è scampat${a.female ? 'a' : 'o'} a un agguato`);
}

/** Un'occhiata ai nemici, e se serve la fuga. Vero se è occupato a salvarsi. */
export function allerta(w: World, a: Rettile): boolean {
  const c = cervello(a);
  scalda(w, a, c);
  if (a.kind === 'vipera') veleno(w, a, c);
  const finge = a.state === MORTA || a.state === SOFFIA;
  const fugge = a.state === 'fugge' || a.state === IMMOBILE || finge;
  if (finge) {
    a.timer -= DT;
    if (a.timer > 0) return true;
  }
  if (!fugge && (w.tick + a.id) % 3) return false;
  if ((w.tick + a.id) % 3 === 0 || !c.traccia) {
    guardaNemici(w, a, fugge);
    if (!nemico.b) {
      if (!fugge) return false;
      // Passato il pericolo resta guardingo un momento, poi torna alle sue cose.
      a.timer -= DT * 3;
      if (a.timer > 0) {
        a.state = IMMOBILE;
        return true;
      }
      a.state = 'esplora';
      a.timer = 0;
      salvo(w, a, c);
      c.traccia = null;
      c.scelta = null;
      c.idee.length = 0;
      c.t = -9;
      return false;
    }
    const b = nemico.b;
    if (!fugge) {
      a.fear = Math.min(1, a.fear + 0.35);
      a.target = 0;
      a.crush = 0;
      a.errand = null;
      if (b.target === a.id) w.paura.scare(a.x, a.y, 0.14);
      w.mente.remember(w, a, { of: 'pericolo', what: b.target === a.id ? 'inseguito' : 'avvisato', x: a.x, y: a.y, who: b.id, name: b.name, kind: b.kind, force: b.target === a.id ? 0.95 : 0.5 });
    }
    a.timer = a.kind === 'lucertola' ? 2 : 3.5;
    pensaFuga(w, a, c, b, nemico.d);
  }
  return salva(w, a, c);
}
function salva(w: World, a: Rettile, c: Cervello): boolean {
  const s = c.scelta!;
  const t = c.traccia!;
  const b = w.animal(t.id);
  a.moving = false;
  const respinge = (stato: string, secs: number, tregua: number): boolean => {
    a.state = stato;
    a.timer = secs;
    c.no = t.id;
    c.finoA = w.time + 20;
    if (!b || !w.rng.chance(s.riesce)) return false;
    b.target = 0;
    b.timer = tregua;
    return true;
  };
  switch (s.nome) {
    case 'restare immobile':
      a.state = IMMOBILE;
      return true;
    case 'fingersi morta':
      if (respinge(MORTA, 4, 12) && b) w.noteOnce('finta', YEAR, `La biscia ${a.name} si è rovesciata a pancia in su, con la lingua fuori: si finge morta, e chi l’aveva presa di mira ci è cascato.`, 'nota');
      return true;
    case 'gonfiarsi e soffiare':
    case 'soffiare':
      respinge(SOFFIA, 1.5, 6);
      return true;
    case 'mordere a secco':
    case 'mordere col veleno': {
      const pieno = s.nome === 'mordere col veleno';
      if (pieno) c.veleno = Math.max(0, (c.veleno ?? 1) - 0.25);
      if (respinge(SCATTA.vipera, 1, pieno ? 14 : 8) && b) {
        b.fear = Math.min(1, b.fear + 0.5);
        if (pieno) b.energy = Math.max(0.05, b.energy - 0.08);
      }
      a.state = 'fugge';
      return true;
    }
  }
  a.state = 'fugge';
  c.scappa = true;
  a.energy -= DT / 160;
  a.breath = Math.max(0, a.breath - DT / (a.kind === 'biscia' ? 14 : 6));
  const l = w.go(a, a.tx, a.ty, 0, corsa(a, c));
  if (l < 1 && (s.nome === 'correre alla fessura' || s.nome === 'infilarsi tra i sassi')) {
    a.state = a.kind === 'vipera' ? 'in una crepa tra i sassi' : INFILATA;
    a.timer = 7 + 8 * a.fear;
    salvo(w, a, c);
    c.scelta = null;
    c.traccia = null;
    c.idee.length = 0;
    c.t = -9;
  }
  return true;
}

// ------------------------------------------------------------------ ciò che si vede nel pannello

/** Cosa arriva a questi animali adesso. Solo lettura: niente numeri a caso. */
export function stimoliFreddi(w: World, a: Animal, di: (gruppo: Gruppo, nome: string, forza: number, zona: Zona) => void): void {
  const c = a.cervello;
  const caldo = c?.caldo;
  if (caldo !== undefined) di('dentro', caldo > SCOTTA ? 'scotta' : caldo < 0.5 ? 'muscoli freddi' : 'muscoli caldi', caldo > SCOTTA ? 0.9 : caldo < 0.5 ? 1 - caldo : 0.5 * caldo, 'moto');
  if (a.kind === 'vipera' && c) di('dentro', (c.veleno ?? 1) < 0.4 ? 'poco veleno' : 'veleno pronto', (c.veleno ?? 1) < 0.4 ? 0.8 : 0.5 * (c.veleno ?? 1), 'moto');
  if (a.kind === 'lucertola') di('dentro', 'la coda ricresce', 1 - a.tail, 'moto');
  if (c?.morsa) di('altri', c.morsa.morta ? 'l’odore della preda morsa, ferma' : 'la scia della preda morsa', 0.9, 'olfatto');
  const s = (a.state === OMBRA ? acquattato : sole)(w, a.x, a.y);
  di('luogo', s > 0.4 ? 'sole sulla schiena' : 'poco sole', s > 0.4 ? s * 0.7 : 0.6 * (1 - s), 'vista');
  if (c?.resa !== undefined) di('luogo', c.resa > 0.35 ? 'un posto che rende' : 'un posto che rende poco', 0.2 + 0.5 * Math.abs(c.resa - 0.35), 'memoria');
  if (a.kind !== 'rana') return;
  di('dentro', 'pelle asciutta', secca(w, a), 'fame');
  if (w.isWater(a.x, a.y)) di('luogo', 'acqua addosso', 0.4, 'moto');
  if (/sverna|sott’acqua/.test(a.state)) return;
  chiude(w, a, true);
  w.around(a.x, a.y, 8, vedeRana);
  if (occhi.ombra) di('altri', `una macchia che cresce: ${nome(occhi.ombra.kind)}`, 1.15 - occhi.dOmbra / 9, 'paura');
  if (occhi.preda) di('altri', `un puntino che si muove: ${nome(occhi.preda.kind)}`, 1.1 - occhi.dPreda / 6, 'vista');
}
