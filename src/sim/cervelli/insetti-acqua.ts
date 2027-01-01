import { cervello, type Cervello, type Idea, type Traccia } from '../cervello.ts';
import { girth, isFish, pondSpot, reach, swim } from '../pesci.ts';
import { ANIMALS, type Kind } from '../species.ts';
import type { Gruppo, Stimolo, Zona } from '../stimoli.ts';
import { DT, dist, hidden, mature, type Animal, type World } from '../world.ts';

/**
 * I cervelli piccoli degli insetti d'acqua: gerride, libellula e la sua ninfa.
 *
 * Non hanno il cervello di un mammifero in miniatura. Sentono una cosa per volta, la tengono a mente per pochi secondi e non provano
 * il futuro passo per passo: pesano quello che possono fare adesso con ciò che sentono, col corpo che hanno, e prendono la cosa che vale di più.
 * Del domani conoscono solo una cosa a testa: il gerride quanto rende il suo pezzo d'acqua, la libellula dove sarà la preda fra mezzo secondo,
 * la ninfa se la maschera ci arriva.
 *
 * Sono centinaia: ci ripensano una o due volte al secondo, e tra un pensiero e l'altro non creano niente in memoria.
 */
export type Acquatico = 'gerride' | 'libellula' | 'ninfa';
export const PENSA_ACQUA = new Set<Kind>(['gerride', 'libellula', 'ninfa']);

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

// ------------------------------------------------------------------ pesare le possibilità

/** Le possibilità di questo momento: sempre gli stessi oggetti, riscritti a ogni pensiero. */
const prove: Idea[] = Array.from({ length: 12 }, () => ({ nome: '', verso: 0, passo: 0, x: 0, y: 0, vale: 0, riesce: 0, costo: 0, rischio: 0, dice: '' }));
let quante = 0;
let prima = '';
let tenace = 0;

export function prova(nome: string, a: Animal, x: number, y: number, passo: number, vale: number, riesce: number, costo: number, rischio: number, dice: string): void {
  const p = prove[quante++];
  p.nome = nome;
  p.x = x;
  p.y = y;
  p.verso = x === a.x && y === a.y ? a.dir : Math.atan2(y - a.y, x - a.x);
  p.passo = passo;
  p.riesce = clamp(riesce, 0, 1);
  p.costo = costo;
  p.rischio = rischio;
  p.dice = dice;
  // Chi sta già facendo una cosa la lascia solo per una che vale un po' di più.
  p.vale = vale - costo - rischio + (nome === prima ? tenace : 0);
}
export function comincia(c: Cervello, a: Animal): void {
  quante = 0;
  prima = c.scelta?.nome ?? '';
  tenace = 0.03 * a.genes.firm;
}
/** Mette in fila le possibilità e tiene le migliori cinque, riscrivendo quelle di prima. */
export function decidi(w: World, c: Cervello): Idea {
  for (let i = 1; i < quante; i++) {
    const p = prove[i];
    let j = i;
    for (; j > 0 && prove[j - 1].vale < p.vale; j--) prove[j] = prove[j - 1];
    prove[j] = p;
  }
  const n = Math.min(5, quante);
  if (c.idee.length > n) c.idee.length = n;
  for (let i = 0; i < n; i++) {
    const p = prove[i];
    const q = c.idee[i];
    if (!q) c.idee.push({ ...p });
    else {
      q.nome = p.nome;
      q.verso = p.verso;
      q.passo = p.passo;
      q.x = p.x;
      q.y = p.y;
      q.vale = p.vale;
      q.riesce = p.riesce;
      q.costo = p.costo;
      q.rischio = p.rischio;
      q.dice = p.dice;
    }
  }
  c.t = w.time;
  return (c.scelta = c.idee[0]);
}

/** Ciò che ha in mente di un altro: un oggetto solo, riscritto. */
export function segna(c: Cervello, id: number, kind: Kind, name: string, x: number, y: number, sicuro: number, come: Traccia['come']): Traccia {
  const t = (c.traccia ??= { id, kind, name, x, y, vx: 0, vy: 0, sicuro, come, corre: 0 });
  if (t.id !== id) t.vx = t.vy = t.corre = 0;
  t.id = id;
  t.kind = kind;
  t.name = name;
  t.x = x;
  t.y = y;
  t.sicuro = sicuro;
  t.come = come;
  return t;
}
/** Il posto che sente suo, e quanto gli ha reso finora, 0..1. */
function casa(c: Cervello, x: number, y: number): void {
  c.casaX = x;
  c.casaY = y;
  c.resa = 0.5;
}
const pronto = (a: Animal, w: World, ogni: number): boolean => (w.tick + a.id) % ogni === 0 || a.cervello!.t < 0;

// ------------------------------------------------------------------ il gerride

/** Quanto lontano sente un'onda, e di quanto si indebolisce strada facendo. */
const ONDA = 8;
const SPEGNE = 3.5;
/** Ognuno fa vibrare l'acqua a modo suo, colpi al secondo: fitto chi si dibatte, più lento un gerride che rema. Un pesce sotto la solleva in un'onda lunga. */
const SI_DIBATTE = 40;
const GERRIDE = 18;
const NIENTE = -1;
const BRICIOLA = 'un insetto caduto';

/** Ciò che le sei zampe raccolgono in questo momento. */
const onde = { cade: null as Animal | null, fCade: 0, rivale: null as Animal | null, dRivale: 0, fRivale: 0, vicini: 0, sotto: null as Animal | null, fSotto: 0, lui: null as Animal | null, dLui: 0, rumore: 0 };
let io: Animal;
/** Quanto è forte l'onda di uno alla distanza zero. */
function agita(b: Animal): number {
  if (b.kind === 'gerride') return b.moving ? 0.6 : 0.12;
  if (b.kind === 'effimera') return b.z < 0.5 ? 0.9 : 0;
  if (isFish(b.kind)) return (b.moving ? 0.35 + 0.1 * (Math.hypot(b.x - b.px, b.y - b.py) / DT) : 0.05) * girth(b);
  return b.kind === 'rana' && b.z < 0.6 ? (b.moving ? 0.9 : 0.05) : 0;
}
function sente(b: Animal, d: number): void {
  if (b === io) return;
  const forza = agita(b);
  if (!forza || (b.kind === 'rana' && !b.moving)) return;
  const f = forza * Math.exp(-d / SPEGNE);
  if (b.kind === 'gerride') {
    if (hidden(b)) return;
    onde.vicini++;
    // Le onde lente di un maschio che corteggia si riconoscono.
    if (io.female && !b.female && b.crush === io.id) {
      if (!onde.lui || d < onde.dLui) [onde.lui, onde.dLui] = [b, d];
    } else if (f > onde.fRivale) {
      onde.fRivale = f;
      onde.rivale = b;
      onde.dRivale = d;
    }
  } else if (b.kind === 'effimera') {
    if (f > onde.fCade) [onde.cade, onde.fCade] = [b, f];
  } else if (f > onde.fSotto) [onde.sotto, onde.fSotto] = [b, f];
}
function tace(): void {
  onde.cade = onde.rivale = onde.sotto = onde.lui = null;
  onde.fCade = onde.fRivale = onde.fSotto = onde.vicini = 0;
}
function ascolta(w: World, a: Animal): void {
  io = a;
  tace();
  // La pioggia e la corrente coprono tutto il resto.
  onde.rumore = 0.06 + 0.4 * Math.min(1, w.rain / 3) + (w.inStream(a.x, a.y) ? 0.12 : 0);
  w.around(a.x, a.y, ONDA * a.genes.sense, sente);
}
const liscia = (w: World, a: Animal, x: number, y: number): boolean => {
  const [ux, uy] = [(x - a.x) * 0.5, (y - a.y) * 0.5];
  const d = dist(ux, uy) || 1;
  return w.isWater(x, y) && w.isWater(a.x + ux, a.y + uy) && w.isWater(x + (ux / d) * 1.2, y + (uy / d) * 1.2);
};
/** Quanto crede di spuntarla: conta la stazza, le forze e chi è a casa sua. */
const vince = (a: Animal, b: Animal, mia: boolean): number => 1 / (1 + Math.exp(-5 * (a.genes.size * (0.6 + 0.4 * a.energy) - b.genes.size * (0.6 + 0.4 * b.energy)) - (mia ? 0.9 : -0.4)));

function pensaGerride(w: World, a: Animal, c: Cervello): void {
  ascolta(w, a);
  const r = w.rng;
  const { rumore } = onde;
  const fame = 1 - a.energy;
  if (c.casaX === undefined) casa(c, a.x, a.y);
  const dCasa = dist(c.casaX! - a.x, c.casaY! - a.y);
  // Il posto rende meno di quel che ricordava, se non cade niente da un pezzo.
  c.resa = c.resa! * (c.traccia ? 0.985 : 0.97);

  // La paura per prima: l'onda lunga di qualcosa di grosso, là sotto.
  const pesce = onde.sotto && onde.fSotto > rumore * 1.3 ? onde.sotto : null;
  const minaccia = pesce ? clamp(onde.fSotto * 1.3, 0, 1) : 0;

  // Una cosa sola per volta. Se il rumore è forte può sbagliarsi: un rivale che pattina sembra un pasto.
  let preda: Traccia | null = null;
  let sbaglio = false;
  const vecchia = c.traccia?.id === NIENTE && c.traccia.sicuro > 0.25 ? c.traccia : null;
  if (onde.cade && onde.fCade > rumore) preda = segna(c, onde.cade.id, 'effimera', 'un’effimera caduta', onde.cade.x, onde.cade.y, clamp(1 - rumore / onde.fCade, 0.3, 1), 'udito');
  else if (vecchia) {
    vecchia.sicuro *= 0.93;
    preda = vecchia;
  } else if (r.chance(((c.traccia ? 0.035 : 0.07) * w.here) / (1 + 0.3 * onde.vicini))) {
    // Moscerini e formiche alate che la simulazione non mostra.
    const h = r.range(0, Math.PI * 2);
    const d = r.range(1.2, 5);
    const [x, y] = [a.x + Math.cos(h) * d, a.y + Math.sin(h) * d];
    if (liscia(w, a, x, y)) preda = segna(c, NIENTE, 'effimera', BRICIOLA, x, y, clamp(1 - rumore / (0.8 * Math.exp(-d / SPEGNE)), 0, 1), 'udito');
  }
  const { rivale } = onde;
  if (!preda && rivale?.moving && onde.fRivale > rumore && onde.dRivale > 1.5 && Math.log(GERRIDE / SI_DIBATTE) + (r.gauss() * 0.35 * rumore) / onde.fRivale > -0.4) {
    preda = segna(c, rivale.id, 'gerride', BRICIOLA, rivale.x, rivale.y, 0.5, 'udito');
    sbaglio = true;
  }
  if (!preda) {
    if (pesce) segna(c, pesce.id, pesce.kind, 'qualcosa di grosso sotto di sé', pesce.x, pesce.y, clamp(1 - rumore / onde.fSotto, 0.3, 1), 'udito');
    else if (rivale && onde.fRivale > rumore) segna(c, rivale.id, 'gerride', 'un altro gerride', rivale.x, rivale.y, clamp(1 - rumore / onde.fRivale, 0.3, 1), 'udito');
    else c.traccia = null;
  }

  comincia(c, a);
  prova('ascoltare fermo', a, a.x, a.y, 0, 0.13 + 0.3 * c.resa, c.resa, 0, minaccia * 0.7, 'aspetta che cada qualcosa');
  if (preda && c.traccia === preda) {
    const d = dist(preda.x - a.x, preda.y - a.y);
    const arriva = Math.exp(-d / 6) * preda.sicuro;
    prova('correre dove si dibatte', a, preda.x, preda.y, 1, arriva * (0.5 + 1.2 * fame) * (preda.id === NIENTE || sbaglio ? 0.8 : 1.3), arriva, 0.012 * d, minaccia * 0.8, 'ci arriva');
  }
  if (rivale && onde.fRivale > rumore && !(c.no === rivale.id && w.time < c.finoA)) {
    const p = vince(a, rivale, dCasa < 5);
    const vicino = Math.exp(-onde.dRivale / 4);
    // Difende ciò che rende: acqua povera non vale una zuffa.
    if (dCasa < 7) prova('scacciare il rivale', a, rivale.x, rivale.y, 0.9, vicino * p * (0.3 + 1.1 * c.resa), p, 0.02 + 0.05 * (1 - p), minaccia * 0.8, 'la spunta');
    if (rivale.target === a.id || onde.dRivale < 1.6) {
      const [x, y] = lontano(w, a, rivale.x, rivale.y, 4.5);
      prova('cedergli il posto', a, x, y, 0.8, (1 - p) * vicino * (rivale.target === a.id ? 0.75 : 0.35), 1 - p, 0.02, minaccia * 0.8, 'evita la zuffa');
    }
  }
  if (minaccia > 0.12) {
    const [x, y] = lontano(w, a, pesce!.x, pesce!.y, 6);
    prova('schizzare via', a, x, y, 1, 0.15 * minaccia, 1 - minaccia * 0.45, 0.02, minaccia * 0.12, 'se la cava');
  }
  if (!a.female && w.season < 2 && a.cooldown <= 0 && a.energy > 0.5 && mature(a) && !(w.time < (c.nonAma ?? 0))) prova('mandare onde a una femmina', a, a.x, a.y, 0.6, 0.3 + 0.35 * a.energy, 0.5 * a.energy, 0.02, minaccia * 0.8, 'lei risponde');
  if (onde.lui && a.cooldown <= 0 && !a.sire && a.energy > 0.45 && mature(a)) {
    const { lui } = onde;
    // Le onde regolari di un maschio in forze promettono bene.
    prova('rispondere alle sue onde', a, lui.x, lui.y, 0.5, 0.42 * lui.genes.size * (0.5 + 0.5 * lui.energy), lui.energy, 0.01, minaccia * 0.8, 'le piace');
  }
  if (dCasa > 6) prova('tornare alla sua acqua', a, c.casaX!, c.casaY!, 0.5, 0.05 + 0.4 * c.resa * clamp(dCasa / 14, 0, 1), c.resa, 0.015, minaccia * 0.8, 'lì rende');
  // Altrove potrebbe andare meglio: ci crede di più chi ha fame, in un posto affollato che non rende.
  const h = a.dir + r.gauss() * 1.1;
  const l = r.range(3.5, 6.5);
  let [nx, ny] = [a.x + Math.cos(h) * l, a.y + Math.sin(h) * l * 0.8];
  if (!liscia(w, a, nx, ny)) [nx, ny] = lontano(w, a, nx, ny, 4);
  prova('cercare acqua migliore', a, nx, ny, 0.45, 0.05 + 0.22 * fame + 0.2 * (1 - c.resa) + 0.012 * Math.min(6, onde.vicini), 0.3 + 0.3 * (1 - c.resa), 0.02, minaccia * 0.8, 'trova di meglio');

  const s = decidi(w, c);
  a.tx = s.x;
  a.ty = s.y;
  a.target = s.nome === 'scacciare il rivale' ? rivale!.id : 0;
  if (s.nome === 'cercare acqua migliore' && dCasa > 9) casa(c, a.x, a.y);
}
/** Il punto d'acqua più lontano da lì tra pochi provati. Restituisce sempre la stessa coppia. */
const punto: [number, number] = [0, 0];
const VIE = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9];
function lontano(w: World, a: Animal, x: number, y: number, l: number): [number, number] {
  const h = Math.atan2(a.y - y, a.x - x);
  for (const v of VIE) {
    punto[0] = a.x + Math.cos(h + v) * l;
    punto[1] = a.y + Math.sin(h + v) * l;
    if (liscia(w, a, punto[0], punto[1])) return punto;
  }
  punto[0] = a.x;
  punto[1] = a.y;
  return punto;
}

/** Un colpo delle zampe di mezzo, poi scivola finché l'acqua non lo frena. Chi ha fretta non aspetta di fermarsi. */
function rema(w: World, a: Animal, passo: number): number {
  const d = dist(a.tx - a.x, a.ty - a.y);
  if (d < 0.3) return d;
  const colpo = 5 + 6.5 * passo;
  if (a.vel < colpo * (0.22 + 0.33 * passo)) {
    a.vel = colpo;
    a.energy -= 0.0009 * passo;
  } else a.vel *= 0.74;
  return w.go(a, a.tx, a.ty, 0, a.vel);
}

/** Un passo del gerride sull'acqua. */
export function gerride(w: World, a: Animal): void {
  const c = cervello(a);
  // Finché l'acqua è liscia ci ripensa una volta al secondo.
  if (pronto(a, w, c.traccia ? 5 : 10)) pensaGerride(w, a, c);
  const s = c.scelta!;
  if (s.nome === 'mandare onde a una femmina') {
    if (w.courtship(a, 45, 3.4)) return;
    // Nessuna risponde: per un po' pensa ad altro.
    if ((w.tick + a.id) % 5 === 0) c.nonAma = w.time + 1.5;
    a.state = 'ascolta le onde';
    return;
  }
  const d = s.passo ? rema(w, a, s.passo) : 0;
  switch (s.nome) {
    case 'ascoltare fermo':
      a.state = 'ascolta le onde';
      return;
    case 'correre dove si dibatte': {
      a.state = 'corre verso un’increspatura';
      if (d > 0.7) return;
      const t = c.traccia;
      if (t?.id === NIENTE) {
        a.energy = Math.min(1, a.energy + 0.05);
        c.resa = Math.min(1, c.resa! + 0.22);
      } else {
        const b = t && w.animal(t.id);
        if (b && b.kind === 'effimera' && !b.dead && b.z < 0.6 && dist(b.x - a.x, b.y - a.y) < 1.2) {
          w.eat('gerride', b, a);
          a.energy = Math.min(1, a.energy + 0.2);
          c.resa = Math.min(1, c.resa! + 0.35);
        }
      }
      // Preso, oppure era un altro gerride: in ogni caso lì non c'è più niente.
      c.traccia = null;
      c.t = -9;
      return;
    }
    case 'scacciare il rivale': {
      a.state = 'scaccia un rivale';
      const b = w.animal(a.target);
      if (!b || b.dead || b.partner) return;
      a.tx = b.x;
      a.ty = b.y;
      if (dist(b.x - a.x, b.y - a.y) > 1.1) return;
      const mio = w.rng.chance(vince(a, b, dist(c.casaX! - a.x, c.casaY! - a.y) < 5));
      const [su, giu] = mio ? [a, b] : [b, a];
      a.energy -= 0.006;
      b.energy -= 0.006;
      // Chi perde va a cercarsi un altro posto e per un po' gli gira al largo.
      const p = cervello(giu);
      casa(p, giu.x + (giu.x - su.x) * 8, giu.y + (giu.y - su.y) * 8);
      if (!w.isWater(p.casaX!, p.casaY!)) p.casaX = undefined;
      p.no = su.id;
      p.finoA = w.time + 12;
      c.no = b.id;
      c.finoA = Math.max(c.finoA, w.time + 5);
      a.target = 0;
      p.t = c.t = -9;
      return;
    }
    case 'schizzare via': a.state = 'schizza via'; return;
    case 'cedergli il posto': a.state = 'cede il posto'; return;
    case 'rispondere alle sue onde': a.state = 'risponde alle onde di un maschio'; return;
    default: a.state = 'pattina sull’acqua';
  }
}

// ------------------------------------------------------------------ la libellula

/** Vede solo ciò che si muove, e solo in una sfera di pochi passi. */
const OCCHI = 10;
const AL_SOLE = 'si scalda al sole';
const MANGIALIBELLULE = new Set<Kind>(['gruccione', 'rondine', 'rana', 'cuculo', 'allocco']);
const vista = { preda: null as Animal | null, tPreda: 0, pPreda: 0, rivale: null as Animal | null, dRivale: 0, ombra: null as Animal | null, dOmbra: 0, lei: null as Animal | null, dLei: 0 };
let velocita = 0;
let nitido = 1;

/**
 * Tra quanto la raggiunge puntando dove sarà, non dov'è: i due moti diritti si incontrano una volta sola.
 * Infinito se scappa più in fretta di quanto lei vola.
 */
export function incontro(dx: number, dy: number, vx: number, vy: number, v: number): number {
  const q = v * v - vx * vx - vy * vy;
  const b = dx * vx + dy * vy;
  const d2 = dx * dx + dy * dy;
  if (Math.abs(q) < 1e-6) return b < 0 ? d2 / (-2 * b) : Infinity;
  const k = b * b + q * d2;
  if (k < 0) return Infinity;
  const t = (b + Math.sqrt(k)) / q;
  return t > 0 ? t : Infinity;
}
function vede(b: Animal, d: number): void {
  if (b === io || b.gone) return;
  if (b.kind === 'libellula') {
    if (!b.moving) return;
    if (b.female !== io.female) {
      if (!vista.lei || d < vista.dLei) [vista.lei, vista.dLei] = [b, d];
    } else if (!vista.rivale || d < vista.dRivale) [vista.rivale, vista.dRivale] = [b, d];
    return;
  }
  if (MANGIALIBELLULE.has(b.kind)) {
    // Una macchia che cresce: chi si allontana non fa paura.
    const [vx, vy] = [b.x - b.px, b.y - b.py];
    const verso = -(vx * (b.x - io.x) + vy * (b.y - io.y)) / (d || 1) / DT;
    if (verso > 1.5 && (!vista.ombra || d < vista.dOmbra)) [vista.ombra, vista.dOmbra] = [b, d];
    return;
  }
  // Una farfalla grande non la reggerebbe tra le zampe; una piccola sfarfalla a caso, e ci prova solo chi ha molta fame.
  const taglia = b.kind === 'effimera' ? 1 : b.kind === 'farfalla' && b.moving && b.genes.size < 0.9 ? 0.2 : 0;
  if (!taglia) return;
  const t = incontro(b.x - io.x, b.y - io.y, (b.x - b.px) / DT, (b.y - b.py) / DT, velocita);
  const p = taglia * nitido * Math.exp(-t / 1.6) * (b.moving ? 1 : 0.6);
  if (p <= vista.pPreda) return;
  vista.preda = b;
  vista.pPreda = p;
  vista.tPreda = t;
}
/** Quanto va veloce adesso: i muscoli freddi spingono poco. */
const spinta = (a: Animal, c: Cervello): number => ANIMALS.libellula.speed * 1.35 * (0.45 + 0.55 * (c.caldo ?? 1)) * a.genes.speed;

function acceca(): void {
  vista.preda = vista.rivale = vista.ombra = vista.lei = null;
  vista.pPreda = vista.tPreda = 0;
}
function guarda(w: World, a: Animal, c: Cervello): void {
  io = a;
  acceca();
  velocita = spinta(a, c);
  nitido = clamp(0.25 + w.light, 0, 1) * (1 - 0.6 * w.nebbia);
  w.around(a.x, a.y, OCCHI * a.genes.sense, vede);
}

function pensaLibellula(w: World, a: Animal, c: Cervello): void {
  guarda(w, a, c);
  const r = w.rng;
  const fame = 1 - a.energy;
  const caldo = c.caldo!;
  const adulta = mature(a);
  c.resa ??= 0.5;
  const { index, d, level } = w.basin(a.x, a.y);
  const acqua = d < level + 0.5 || w.acqua.stream[w.cell(a.x, a.y)] < 4;
  // Sull'acqua ballano i moscerini: è lì che un posto rende, finché fa caldo.
  c.resa += ((acqua ? 0.45 * w.here : 0.05) - c.resa) * 0.01;
  const dCasa = c.casaX === undefined ? 0 : dist(c.casaX - a.x, c.casaY! - a.y);

  const { ombra, rivale, preda, lei } = vista;
  const paura = ombra ? Math.exp(-vista.dOmbra / 5) : 0;
  if (ombra) segna(c, ombra.id, ombra.kind, ombra.name, ombra.x, ombra.y, 1, 'vista');
  else if (preda) {
    const t = segna(c, preda.id, preda.kind, ANIMALS[preda.kind].name.toLowerCase(), preda.x, preda.y, clamp(vista.pPreda + 0.4, 0, 1), 'vista');
    t.vx = (preda.x - preda.px) / DT;
    t.vy = (preda.y - preda.py) / DT;
  } else if (rivale) segna(c, rivale.id, 'libellula', rivale.name, rivale.x, rivale.y, 1, 'vista');
  else c.traccia = null;

  comincia(c, a);
  // Freddo addosso vuol dire ali lente: fino a un certo punto conviene scaldarsi prima di tutto il resto.
  prova('scaldarsi al sole', a, a.x, a.y, 0, 0.95 * (1 - caldo) ** 1.5 * clamp(w.light * 1.3, 0, 1) + 0.03, w.light, 0, paura * 0.9, 'si scalda');
  prova('stare ferma in aria', a, a.x, a.y, 0.12, (acqua ? 0.13 + 0.22 * c.resa : 0.04) * caldo, c.resa, 0.02, paura * 0.7, 'vede passare qualcosa');
  // Con qualcuno che le piomba addosso non vede più niente altro.
  if (preda && !ombra) {
    const t = vista.tPreda;
    const p = vista.pPreda;
    const [x, y] = [preda.x + c.traccia!.vx * t, preda.y + c.traccia!.vy * t];
    prova('tagliarle la strada', a, x, y, 1, p * (0.1 + 1.3 * fame), p, 0.03 * Math.min(3, t), paura, 'la prende');
    // Se viene da questa parte può bastare lasciarla arrivare.
    const viene = -(c.traccia!.vx * (preda.x - a.x) + c.traccia!.vy * (preda.y - a.y));
    if (viene > 0) prova('lasciarla venire', a, a.x, a.y, 0.12, p * 0.6 * (0.1 + 1.3 * fame), p * 0.6, 0.02, paura * 0.7, 'le passa vicino');
  }
  const difende = !a.female && adulta;
  if (rivale && difende && !(c.no === rivale.id && w.time < c.finoA)) {
    const p = 1 / (1 + Math.exp(-6 * (a.genes.speed * (0.5 + 0.5 * a.energy) - rivale.genes.speed * (0.5 + 0.5 * rivale.energy)) - (dCasa < 12 ? 0.7 : -0.5)));
    prova('scacciare il rivale', a, rivale.x, rivale.y, 0.9, p * caldo * (0.12 + 0.35 * c.resa) * Math.exp(-vista.dRivale / 8), p, 0.04, paura, 'lo manda via');
  }
  if (difende && a.cooldown <= 0 && a.energy > 0.5 && !(w.time < (c.nonAma ?? 0))) prova('corteggiare', a, lei?.x ?? a.x, lei?.y ?? a.y, 0.8, caldo * (0.3 + 0.35 * a.energy), 0.55 * a.energy, 0.03, paura, 'lei accetta');
  if (paura > 0.15) {
    const h = Math.atan2(ombra!.y - ombra!.py, ombra!.x - ombra!.px) + (r.chance(0.5) ? 1.45 : -1.45);
    prova('scartare di lato', a, a.x + Math.cos(h) * 7, a.y + Math.sin(h) * 7, 1, 0.12, 1 - 0.5 * paura, 0.03, paura * (0.75 - 0.6 * caldo), 'se la cava');
  }
  // Il giro porta davanti a più prede e più femmine che stare fermi, ma costa; se il posto rende poco si allarga.
  if (c.giroX === undefined || a.timer <= 0 || dist(c.giroX - a.x, c.giroY! - a.y) < 1.5) {
    const largo = c.resa < 0.2 ? 30 : 18;
    const s = (r.chance(0.2) ? reach(w, a) : null) ?? pondSpot(w, index, 0.6, 1.4, c.resa < 0.2 || c.casaX === undefined ? a.x : c.casaX, c.resa < 0.2 || c.casaX === undefined ? a.y : c.casaY, largo) ?? w.shore(a.x, a.y);
    c.giroX = s[0];
    c.giroY = s[1];
    a.timer = r.range(3, 9);
  }
  prova('pattugliare la riva', a, c.giroX!, c.giroY!, 0.6, caldo * (0.14 + 0.2 * fame + (difende ? 0.1 : 0.02) + (acqua ? 0 : 0.15)) + 0.07 * (1 - c.resa), 0.4, 0.03, paura, 'incontra qualcuno');

  const s = decidi(w, c);
  a.tx = s.x;
  a.ty = s.y;
  a.target = s.nome === 'tagliarle la strada' ? preda!.id : s.nome === 'scacciare il rivale' ? rivale!.id : s.nome === 'scaldarsi al sole' && a.state === AL_SOLE ? a.target : 0;
  if (difende && acqua && (c.casaX === undefined || (c.resa < 0.12 && dCasa > 10))) casa(c, a.x, a.y);
}

/** Un passo di una libellula sveglia che non ha uova da deporre. */
export function libellula(w: World, a: Animal): void {
  const c = cervello(a);
  // Il sole e i muscoli scaldano, l'aria raffredda: ferma al sole si scalda in pochi secondi.
  const vola = !!c.scelta && c.scelta.passo > 0;
  c.caldo ??= 0.4;
  c.caldo += (clamp((vola ? 0.35 : 0.3) + 0.45 * w.light + 0.35 * w.here - 0.1, 0, 1) - c.caldo) * DT * (vola ? 0.08 : 0.22);
  // Mentre insegue non pensa ad altro, ma guarda sempre dove sta andando la preda.
  if (pronto(a, w, 5)) pensaLibellula(w, a, c);
  const s = c.scelta!;
  const speed = ANIMALS.libellula.speed * (0.45 + 0.55 * c.caldo);
  a.timer -= DT;
  switch (s.nome) {
    case 'corteggiare': {
      const t = a.timer;
      if (w.courtship(a, 55 * a.genes.sense, speed * 1.1)) return;
      a.timer = t;
      if ((w.tick + a.id) % 5 === 0) c.nonAma = w.time + 1.5;
      break;
    }
    case 'tagliarle la strada':
    case 'lasciarla venire': {
      a.state = s.passo > 0.5 ? 'caccia in volo' : 'aspetta la preda in volo';
      const t = c.traccia;
      const b = t && w.animal(t.id);
      if (!b || b.dead) {
        a.target = 0;
        c.t = -9;
        return;
      }
      t.x = b.x;
      t.y = b.y;
      t.vx = (b.x - b.px) / DT;
      t.vy = (b.y - b.py) / DT;
      const v = speed * 1.35;
      let quando = incontro(b.x - a.x, b.y - a.y, t.vx, t.vy, v * a.genes.speed);
      quando = Math.min(quando, 2.5);
      s.x = b.x + t.vx * quando;
      s.y = b.y + t.vy * quando;
      if (s.passo > 0.5) w.go(a, s.x, s.y, b.z, v);
      else librati(a, w, b.z);
      if (dist(b.x - a.x, b.y - a.y) > 0.9 || Math.abs(b.z - a.z) > 1.4) return;
      // Le zampe a cestello si chiudono: di solito, non sempre.
      a.target = 0;
      c.t = -9;
      if (!w.rng.chance(0.6)) return;
      w.eat('libellula', b, a);
      a.energy = Math.min(1, a.energy + 0.16);
      c.resa = Math.min(1, c.resa! + 0.25);
      return;
    }
    case 'scacciare il rivale': {
      a.state = 'scaccia un rivale';
      const b = w.animal(a.target);
      if (!b || b.dead || b.partner) {
        c.t = -9;
        return;
      }
      if (w.go(a, b.x, b.y, b.z, speed * 1.2) > 1) return;
      const mio = w.rng.chance(s.riesce);
      const p = cervello(mio ? b : a);
      // Chi perde lascia quell'acqua.
      p.casaX = p.casaY = undefined;
      p.resa = 0.1;
      p.no = mio ? a.id : b.id;
      p.finoA = w.time + 15;
      c.no = b.id;
      c.finoA = Math.max(c.finoA, w.time + 8);
      p.t = c.t = -9;
      a.target = 0;
      return;
    }
    case 'scartare di lato':
      a.state = 'scarta di lato';
      w.go(a, a.tx, a.ty, a.z < 2 ? 4 : 1.4, speed * 1.6);
      return;
    case 'scaldarsi al sole':
      w.shelter(a, AL_SOLE);
      return;
    case 'stare ferma in aria':
      a.state = 'sta ferma in aria';
      librati(a, w, 2.4);
      return;
  }
  a.state = 'pattuglia la riva';
  w.go(a, a.tx, a.ty, 2.6 + 1.6 * Math.sin(w.time * 0.8 + a.id), speed);
}
/** Ferma in volo: batte le ali e corregge di un soffio. */
function librati(a: Animal, w: World, z: number): void {
  a.z += (z + 0.3 * Math.sin(w.time * 1.3 + a.id) - a.z) * 0.1;
  a.moving = true;
}

// ------------------------------------------------------------------ la ninfa

const PREDE = new Set<Kind>(['girino', 'larvetta', 'scardola', 'trota', 'ninfa']);
/** Fin dove arriva la maschera, da adulta, e fin dove sente muoversi l'acqua. */
const MASCHERA = 1.5;
const fondo = { preda: null as Animal | null, dPreda: 0, grosso: null as Animal | null, dGrosso: 0 };
const allunga = (a: Animal): number => MASCHERA * (0.6 + 0.4 * a.load);
function spia(b: Animal, d: number): void {
  if (b === io || (!PREDE.has(b.kind) && b.kind !== 'luccio')) return;
  if (isFish(b.kind) && b.age > 25) {
    if (b.moving && (!fondo.grosso || d < fondo.dGrosso)) [fondo.grosso, fondo.dGrosso] = [b, d];
    return;
  }
  if (b.kind === 'ninfa') {
    if (b.load > io.load + 0.4 && d < 1.8 && (!fondo.grosso || d < fondo.dGrosso)) [fondo.grosso, fondo.dGrosso] = [b, d];
    if (b.load > io.load - 0.4) return;
  }
  if (!fondo.preda || d < fondo.dPreda) [fondo.preda, fondo.dPreda] = [b, d];
}
function buio(): void {
  fondo.preda = fondo.grosso = null;
}
function annusa(w: World, a: Animal): void {
  io = a;
  buio();
  w.around(a.x, a.y, 3 * a.genes.sense, spia);
}
function pensaNinfa(w: World, a: Animal, c: Cervello): void {
  annusa(w, a);
  const { preda, grosso } = fondo;
  const fame = 1 - a.energy;
  c.resa = (c.resa ?? 0.5) * 0.985;
  const paura = grosso ? 0.6 * Math.exp(-fondo.dGrosso / 1.6) : 0;
  if (preda) {
    const t = segna(c, preda.id, preda.kind, preda.name, preda.x, preda.y, clamp(1.2 - fondo.dPreda / 4, 0.3, 1), fondo.dPreda < 1.6 ? 'vista' : 'udito');
    t.vx = (preda.x - preda.px) / DT;
    t.vy = (preda.y - preda.py) / DT;
  } else if (grosso) segna(c, grosso.id, grosso.kind, grosso.name, grosso.x, grosso.y, 0.9, 'udito');
  else c.traccia = null;
  // Se la preda viene da questa parte, muoversi la spaventerebbe e basta.
  const viene = preda && c.traccia!.vx * (a.x - preda.x) + c.traccia!.vy * (a.y - preda.y) > 0.5;
  comincia(c, a);
  prova('restare immobile', a, a.x, a.y, 0, 0.3 + 0.3 * c.resa + (viene ? 0.1 : 0), c.resa, 0, paura * 0.35, 'nessuno la nota');
  if (preda) {
    const t = c.traccia!;
    const l = allunga(a);
    // Un colpo dura un istante: conta quanto è lontana la preda e quanto si sposta di traverso intanto.
    const svelta = Math.hypot(t.vx, t.vy);
    const p = clamp(1.15 - (fondo.dPreda / l) ** 3 * 0.75, 0, 0.9) * Math.exp(-svelta / 14);
    // La maschera va ripiegata e ricaricata: un colpo a vuoto è un'occasione persa.
    if (a.cooldown <= 0) prova('scattare con la maschera', a, preda.x, preda.y, 1, p * (0.25 + 1.2 * fame), p, 0.12 * (1 - p), paura * 0.6, 'la prende');
    if (fondo.dPreda > l * 0.6) prova('avvicinarsi di un passo', a, preda.x, preda.y, 0.4, (0.2 + 0.9 * fame) * Math.exp(-fondo.dPreda / 3) * (svelta > 2 ? 0.5 : 1) * (a.cooldown <= 0 ? 1 : 0.4), Math.exp(-fondo.dPreda / 3), 0.03, paura * 0.8, 'le arriva a tiro');
  }
  if (paura > 0.12) {
    const h = Math.atan2(a.y - grosso!.y, a.x - grosso!.x);
    prova('schizzare via', a, a.x + Math.cos(h) * 3.5, a.y + Math.sin(h) * 3.5, 1, 0.12 + 0.8 * paura, 1 - paura, 0.06, 0, 'se la cava');
  }
  if (c.giroX === undefined || dist(c.giroX - a.x, c.giroY! - a.y) < 0.6 || dist(c.giroX - a.x, c.giroY! - a.y) > 12) {
    c.giroX = a.x + w.rng.gauss() * 4;
    c.giroY = a.y + w.rng.gauss() * 3;
  }
  prova('cambiare posto', a, c.giroX!, c.giroY!, 0.3, 0.1 + 0.18 * fame + 0.24 * (1 - c.resa), 0.35, 0.04, paura * 0.8, 'trova di meglio');
  const s = decidi(w, c);
  a.tx = s.x;
  a.ty = s.y;
  a.target = s.nome === 'scattare con la maschera' ? preda!.id : 0;
}
/** Un passo della ninfa sveglia sul fondo. */
export function ninfa(w: World, a: Animal): void {
  const c = cervello(a);
  // La fame qui non uccide: rallenta soltanto, come d'inverno. Però decide quanto rischiare.
  a.energy = Math.max(0.08, a.energy - (DT * w.here) / 150);
  // Finché non passa niente ci pensa una volta al secondo.
  if (pronto(a, w, c.traccia ? 5 : 10)) pensaNinfa(w, a, c);
  const s = c.scelta!;
  switch (s.nome) {
    case 'scattare con la maschera': {
      const b = w.animal(a.target);
      a.target = 0;
      a.cooldown = 12;
      c.t = -9;
      a.state = 'proietta la mascella';
      if (!b || b.dead) return;
      const d = dist(b.x - a.x, b.y - a.y);
      a.dir = Math.atan2(b.y - a.y, b.x - a.x);
      if (d > allunga(a) * 1.15 || !w.rng.chance(s.riesce)) {
        c.resa = c.resa! * 0.8;
        return;
      }
      w.eat('ninfa', b, a);
      a.load = Math.min(1, a.load + 0.05);
      a.energy = Math.min(1, a.energy + 0.35);
      c.resa = Math.min(1, c.resa! + 0.5);
      return;
    }
    case 'schizzare via':
      a.state = 'schizza via sparando acqua';
      swim(w, a, a.tx, a.ty, 5);
      return;
    case 'avvicinarsi di un passo':
      a.state = 'striscia verso la preda';
      swim(w, a, a.tx, a.ty, ANIMALS.ninfa.speed);
      return;
    case 'cambiare posto':
      a.state = 'cambia nascondiglio';
      // Un posto nuovo merita un po' di fiducia.
      if (swim(w, a, a.tx, a.ty, ANIMALS.ninfa.speed) < 0.5 || a.timer === 0) {
        c.resa = Math.max(c.resa!, 0.5);
        c.giroX = undefined;
        c.t = -9;
      }
      a.timer = 1;
      return;
    default:
      // Il fondo resta il suo posto anche mentre la maschera si ricarica.
      a.state = a.state === 'proietta la mascella' && a.cooldown > 11 ? a.state : 'in agguato sul fondo';
  }
}

// ------------------------------------------------------------------ ciò che si vede nel pannello

/** Cosa arriva a questi insetti adesso. Solo lettura: rifà le stesse percezioni del pensiero, senza estrarre numeri a caso. */
export function stimoliAcqua(w: World, a: Animal): Stimolo[] {
  const out: Stimolo[] = [];
  const di = (gruppo: Gruppo, nome: string, forza: number, zona: Zona): void => void (forza > 0.12 && out.push({ gruppo, nome, forza: clamp(forza, 0, 1), zona }));
  const c = a.cervello;
  di('dentro', 'fame', 1 - a.energy, 'fame');
  if (a.sire) di('dentro', 'uova da deporre', 0.9, 'fame');
  const sverna = /sverna|dorme|per l’inverno/.test(a.state);
  if (sverna) di('dentro', 'torpore', 0.9, 'memoria');
  else if (a.kind === 'gerride') {
    ascolta(w, a);
    const t = c?.traccia;
    if (t?.id === NIENTE || onde.cade) di('altri', 'tremito fitto: qualcosa si dibatte', Math.max(0.35, t?.id === NIENTE ? t.sicuro : onde.fCade * 1.5), 'udito');
    if (onde.sotto && onde.fSotto > onde.rumore) di('altri', 'onda lunga: qualcosa di grosso sotto', onde.fSotto * 1.5, 'paura');
    if (onde.rivale && onde.fRivale > onde.rumore) di('simili', 'colpi di un altro gerride', onde.fRivale * 1.6, 'udito');
    if (onde.lui) di('simili', 'onde lente di un maschio', Math.max(0.4, Math.exp(-onde.dLui / 8)), 'udito');
    if (onde.vicini > 2) di('simili', `altri ${onde.vicini - 1} intorno`, onde.vicini / 8, 'udito');
    di('luogo', w.rain > 0 ? 'la pioggia copre le onde' : 'la corrente copre le onde', onde.rumore > 0.1 ? onde.rumore * 2 : 0, 'udito');
    if (c?.casaX !== undefined) di('luogo', dist(c.casaX - a.x, c.casaY! - a.y) < 6 ? 'la sua acqua' : 'la sua acqua è lontana', 0.2 + 0.7 * (c.resa ?? 0), 'memoria');
  } else if (a.kind === 'libellula') {
    if (c) guarda(w, a, c);
    if (c?.caldo !== undefined) di('dentro', c.caldo < 0.55 ? 'muscoli freddi' : 'muscoli caldi', c.caldo < 0.55 ? 1 - c.caldo : c.caldo * 0.6, 'moto');
    if (c) {
      if (vista.preda) di('altri', `un puntino che si muove: ${ANIMALS[vista.preda.kind].name.toLowerCase()}`, Math.max(0.3, vista.pPreda), 'vista');
      if (vista.ombra) di('altri', `una macchia che cresce: ${ANIMALS[vista.ombra.kind].name.toLowerCase()}`, 1.1 - vista.dOmbra / 12, 'paura');
      if (vista.rivale) di('simili', a.female ? 'un’altra femmina' : 'un maschio in volo', 1.1 - vista.dRivale / 12, 'vista');
      if (vista.lei) di('simili', a.female ? 'un maschio in volo' : 'una femmina in volo', 1.1 - vista.dLei / 12, 'vista');
      if (c.casaX !== undefined) di('luogo', 'il suo tratto di riva', 0.2 + 0.7 * (c.resa ?? 0), 'memoria');
    }
    di('luogo', w.light > 0.55 ? 'sole' : 'poca luce', w.light > 0.55 ? w.light * 0.7 : 1 - w.light, 'vista');
    di('luogo', 'pioggia', w.rain / 4, 'moto');
  } else {
    annusa(w, a);
    if (fondo.preda) di('altri', `si muove qualcosa: ${ANIMALS[fondo.preda.kind].name.toLowerCase()}`, 1.15 - fondo.dPreda / 4, fondo.dPreda < 1.6 ? 'vista' : 'udito');
    if (fondo.grosso) di(fondo.grosso.kind === 'ninfa' ? 'simili' : 'altri', fondo.grosso.kind === 'ninfa' ? 'una ninfa più grande' : 'qualcosa di grosso passa', 1.1 - fondo.dGrosso / 4, 'paura');
    if (a.cooldown > 0) di('dentro', 'maschera da ricaricare', a.cooldown / 12, 'moto');
    di('dentro', 'la pelle tira: è ora di uscire', (a.load - 0.8) * 5, 'moto');
    di('luogo', 'fondo che rende', c?.resa ?? 0, 'memoria');
  }
  di('luogo', 'freddo', 1 - w.actAt(a.x, a.y), 'moto');
  return out;
}
