import { cervello, credeDiCorrere, type Cervello, type Idea } from '../cervello.ts';
import type { Fauna } from '../fauna.ts';
import type { Kind } from '../species.ts';
import { DT, H, W, dist, hidden, type Animal, type World } from '../world.ts';

/**
 * Il cervello del ferro di cavallo maggiore: il mondo che ha in testa è fatto di echi.
 *
 * Tra un grido e l'altro non sa niente, e dietro di sé nemmeno gridando. Ogni eco gli dà una distanza giusta, una direzione un po' meno, e dal
 * tono che cambia quanto in fretta l'altro si avvicina. Chi sta fermo su una foglia è una foglia: solo un'ala che batte fa luccicare l'eco.
 * Di ciò che ha sentito tiene un elenco, lo fa avanzare in testa e sceglie chi può raggiungere, non chi è più vicino. Più stringe, più grida.
 *
 * Gli insetti della notte non sono animali del mondo: nascono attorno a chi li cerca, dove e quando la notte ne avrebbe, e si perdono con lui.
 */
type Volante = Kind | 'falena' | 'zanzara';
export interface Eco { id: number; kind: Volante; x: number; y: number; z: number; vx: number; vy: number; /** Quanto ci conta, 0..1. */ sicuro: number; /** Quante volte l'ha sentito. */ volte: number }
export interface Sonar {
  /** Quando ha gridato l'ultima volta, e ogni quanto grida. */
  grido: number;
  ogni: number;
  echi: Eco[];
  /** Gli alberi che l'ultimo grido gli ha restituito. */
  rami: [number, number][];
  /** I posti dove di notte ha trovato da mangiare: quanto rendono. */
  posti: { x: number; y: number; resa: number }[];
  /** Gli insetti della notte che gli volano attorno, e quanti ne ha già incontrati. `sorda`: non sente i gridi, e non scarta. */
  notte: Insetto[];
  visti: number;
}
export interface Insetto { id: number; kind: 'falena' | 'zanzara'; x: number; y: number; z: number; vx: number; vy: number; sorda: boolean }
export const CERCA = 'cercare ancora';
export const INSEGUE = 'inseguire ';
export const STAGNO = 'battere la riva dello stagno';
export const RICORDA = 'tornare dove ne ha trovate';
export const BOSCO = 'seguire il margine del bosco';
export const GROTTA = 'restare vicino alla grotta';
/** Di cosa si fida l'orecchio: fin dove torna l'eco, quanto è buono, e che cosa sembra da lontano. */
const SUONA: Partial<Record<Volante, { fino: number; gusto: number; nome: string }>> = {
  falena: { fino: 26, gusto: 0.6, nome: 'una falena' },
  zanzara: { fino: 15, gusto: 0.25, nome: 'una zanzara' },
  effimera: { fino: 20, gusto: 0.6, nome: 'un’effimera' },
  cavalletta: { fino: 26, gusto: 0.24, nome: 'una cavalletta in volo' },
  farfalla: { fino: 28, gusto: 0.12, nome: 'una farfalla' },
  libellula: { fino: 26, gusto: 0.02, nome: 'una libellula' },
};
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Il cono in cui grida: fuori di lì c'è silenzio. */
export const CONO = 1.25;

export const sonar = (c: Cervello): Sonar => (c.sonar ??= { grido: -9, ogni: 0.5, echi: [], rami: [], posti: [], notte: [], visti: 0 });
/** Quanto vale un boccone, sull'energia di una notte intera. */
const BOCCONE = { falena: 0.085, zanzara: 0.035 };

/** Grida, e mette insieme quello che torna con quello che si aspettava. */
export function grida(w: World, a: Animal): Sonar {
  const c = cervello(a);
  const s = sonar(c);
  const dt = clamp(w.time - s.grido, 0, 1);
  s.grido = w.time;
  // La pioggia copre gli echi, e raffredda l'aria che li porta.
  const aria = a.genes.sense / (1 + 0.5 * w.rain);
  const sentiti = new Set<number>();
  const torna = (b: { id: number; kind: Volante; x: number; y: number; z: number }, vx: number, vy: number, d: number): void => {
    const suono = SUONA[b.kind]!;
    if (d > suono.fino * aria) return;
    if (d > 1.5 && Math.abs(giro(Math.atan2(b.y - a.y, b.x - a.x) - a.dir)) > CONO) return;
    sentiti.add(b.id);
    const vago = 0.05 * d;
    const [x, y] = [b.x + w.rng.gauss() * vago, b.y + w.rng.gauss() * vago];
    const e = s.echi.find((o) => o.id === b.id);
    if (!e) {
      s.echi.push({ id: b.id, kind: d > suono.fino * 0.75 ? 'falena' : b.kind, x, y, z: b.z, vx: 0, vy: 0, sicuro: 0.5, volte: 1 });
      return;
    }
    // Da due echi, una velocità: la prima stima è grossolana, poi si affina.
    if (dt > 0.02) {
      const k = e.volte < 2 ? 0.7 : 0.3;
      e.vx += (clamp(vx, -9, 9) + w.rng.gauss() * 0.06 * d - e.vx) * k;
      e.vy += (clamp(vy, -9, 9) + w.rng.gauss() * 0.06 * d - e.vy) * k;
    }
    Object.assign(e, { x, y, z: b.z, volte: e.volte + 1, sicuro: Math.min(1, e.sicuro + 0.25) });
    // Da lontano ogni ala che batte pare una falena grassa: solo avvicinandosi si accorge che era una zanzara.
    if (d < suono.fino * 0.75) e.kind = b.kind;
  };
  w.around(a.x, a.y, 28 * aria, (b, d) => {
    if (SUONA[b.kind] && b.z >= 0.8 && b.moving && !hidden(b)) torna(b, (b.x - b.px) / DT, (b.y - b.py) / DT, d);
  });
  for (const b of s.notte) torna(b, b.vx, b.vy, dist(b.x - a.x, b.y - a.y));
  s.echi = s.echi.filter((e) => {
    if (sentiti.has(e.id)) return true;
    // Se era davanti e l'eco non torna, non c'è più; se è uscito dal cono, resta un'idea.
    const davanti = Math.abs(giro(Math.atan2(e.y - a.y, e.x - a.x) - a.dir)) < CONO * 0.9;
    e.sicuro *= davanti ? 0.45 : 0.8;
    return e.sicuro > 0.2;
  }).sort((p, q) => dist(p.x - a.x, p.y - a.y) - dist(q.x - a.x, q.y - a.y) || p.id - q.id).slice(0, 6);
  s.rami = [];
  w.treesNear(a.x, a.y, 13, (t) => {
    if (s.rami.length < 5 && a.z < 20 * t.s && Math.abs(giro(Math.atan2(t.y - a.y, t.x - a.x) - a.dir)) < CONO) s.rami.push([t.x, t.y]);
  });
  return s;
}

/** Dove e fra quanto lo raggiunge, se l'altro tira dritto. */
export function incrocio(a: Animal, e: Eco, v: number): { x: number; y: number; secs: number } {
  let t = dist(e.x - a.x, e.y - a.y) / v;
  for (let i = 0; i < 3; i++) t = Math.min(6, dist(e.x + e.vx * t - a.x, e.y + e.vy * t - a.y) / v);
  return { x: e.x + e.vx * t, y: e.y + e.vy * t, secs: t };
}

function scegli(w: World, a: Animal, idee: Idea[]): Idea {
  const c = cervello(a);
  for (const i of idee) if (c.scelta?.nome === i.nome && c.scelta.albero === i.albero) i.vale += 0.03 * a.genes.firm;
  idee.sort((p, q) => q.vale - p.vale);
  // Nel pannello una strada per nome: di due effimere, la migliore.
  c.idee = idee.filter((i, n) => idee.findIndex((o) => o.nome === i.nome) === n).slice(0, 5);
  c.t = w.time;
  return (c.scelta = idee[0]);
}

/** Con gli echi che ha in testa: chi inseguire, o continuare a cercare. `albero` qui è l'eco scelta, non una pianta. */
export function decideEco(w: World, a: Animal, s: Sonar): Idea {
  const v = credeDiCorrere(a);
  const fame = 1 - a.energy;
  const idee: Idea[] = [{ nome: CERCA, verso: a.dir, passo: 0.75, x: a.x + Math.cos(a.dir) * 15, y: a.y + Math.sin(a.dir) * 15, vale: 0.09 - 0.05 * fame, riesce: 0.3, costo: 0, rischio: 0, dice: s.echi.length ? 'forse più avanti c’è di meglio' : 'nessuna eco che luccichi' }];
  for (const e of s.echi) {
    const suono = SUONA[e.kind]!;
    const p = incrocio(a, e, v);
    const piega = Math.abs(giro(Math.atan2(p.y - a.y, p.x - a.x) - a.dir));
    // Un ramo sulla strada costringe a girarci attorno.
    let rami = 0;
    for (const [x, y] of s.rami) {
      const k = clamp(((x - a.x) * (p.x - a.x) + (y - a.y) * (p.y - a.y)) / Math.max(1, (p.x - a.x) ** 2 + (p.y - a.y) ** 2), 0, 1);
      if (dist(a.x + (p.x - a.x) * k - x, a.y + (p.y - a.y) * k - y) < 2) rami++;
    }
    const riesce = clamp(e.sicuro * Math.exp(-p.secs / 3.5 - 0.22 * piega - 0.25 * rami) * 0.95, 0, 0.95);
    const costo = 0.025 * p.secs + 0.02 * piega;
    idee.push({ nome: INSEGUE + suono.nome, verso: Math.atan2(p.y - a.y, p.x - a.x), passo: 1, x: p.x, y: p.y, vale: suono.gusto * (0.5 + fame) * riesce - costo * 0.5, riesce, costo, rischio: rami * 0.1, albero: e.id, dice: `l’incrocia fra ${p.secs < 1.5 ? 'un attimo' : Math.round(p.secs) + ' secondi'}${rami ? ', ma ci sono rami in mezzo' : piega > 1.6 ? ', ma deve voltarsi' : ''}` });
  }
  return scegli(w, a, idee);
}

/** Le falene e le zanzare della notte: più dove c'è acqua o bosco, poche col freddo, nessuna sotto la pioggia fitta. */
function sciame(w: World, a: Animal, s: Sonar): void {
  s.notte = s.notte.filter((b) => dist(b.x - a.x, b.y - a.y) < 34);
  for (const b of s.notte) {
    const d = dist(b.x - a.x, b.y - a.y);
    // Chi sente i gridi, quando sono vicini, chiude le ali e scarta.
    const svolta = !b.sorda && d < 5 ? 2.2 : 0.35;
    const h = Math.atan2(b.vy, b.vx) + w.rng.gauss() * svolta * Math.sqrt(DT) * 1.6;
    const v = b.kind === 'falena' ? (!b.sorda && d < 5 ? 6 : 3.6) : 1.6;
    b.vx = Math.cos(h) * v;
    b.vy = Math.sin(h) * v;
    b.x = clamp(b.x + b.vx * DT, 6, W - 6);
    b.y = clamp(b.y + b.vy * DT, 6, H - 6);
  }
  const caldo = clamp((w.hereTemp - 2) / 14, 0.1, 1) * clamp(1.15 - 0.5 * w.rain, 0.1, 1) * (w.light < 0.6 ? 1 : 0.3);
  if (s.notte.length >= 4 || !w.rng.chance(0.6 * caldo * DT)) return;
  const h = a.dir + w.rng.range(-1.7, 1.7);
  const d = w.rng.range(11, 24);
  const k = w.rng.range(0, Math.PI * 2);
  s.notte.push({ id: -++s.visti, kind: w.rng.chance(0.45) ? 'falena' : 'zanzara', x: clamp(a.x + Math.cos(h) * d, 6, W - 6), y: clamp(a.y + Math.sin(h) * d, 6, H - 6), z: w.rng.range(3, 9), vx: Math.cos(k), vy: Math.sin(k), sorda: w.rng.chance(0.65) });
}

/**
 * Un passo di caccia a orecchio. Restituisce la preda se ce l'ha alle labbra, `true` se sta inseguendo, `false` se non insegue nessuno.
 */
export function cacciaEco(w: World, a: Animal, provide = false): Animal | boolean {
  const c = cervello(a);
  const s = sonar(c);
  sciame(w, a, s);
  for (const e of s.echi) {
    e.x += e.vx * DT;
    e.y += e.vy * DT;
  }
  if (w.time - s.grido >= s.ogni - 1e-6) {
    grida(w, a);
    // Dopo una presa o un errore riprende quota prima di scegliere ancora.
    if (a.timer <= 0) decideEco(w, a, s);
    else c.scelta = null;
  }
  const e = c.scelta?.albero ? s.echi.find((o) => o.id === c.scelta!.albero) : undefined;
  if (!e) {
    s.ogni = 0.5;
    a.target = 0;
    return false;
  }
  const v = credeDiCorrere(a);
  const p = incrocio(a, e, v);
  const d = dist(e.x - a.x, e.y - a.y);
  // Da lontano qualche grido al secondo; all'ultimo un ronzio.
  s.ogni = d > 14 ? 0.4 : d > 5 ? 0.2 : DT;
  a.target = Math.max(0, e.id);
  a.state = 'insegue l’eco di una preda';
  a.moving = true;
  w.go(a, p.x, p.y, e.z + (d > 8 ? 4 : 0.4), v);
  const notte = s.notte.find((o) => o.id === e.id);
  const b = notte ? undefined : w.animal(e.id);
  if (notte) {
    if (dist(notte.x - a.x, notte.y - a.y) > 1.3 || Math.abs(a.z - notte.z) > 3) return true;
    s.echi = s.echi.filter((o) => o !== e);
    c.scelta = null;
    const presa = w.rng.chance(notte.sorda ? 0.85 : 0.5);
    a.timer = presa ? 0.4 : 0.9;
    if (!presa) return true;
    s.notte = s.notte.filter((o) => o !== notte);
    a.energy = Math.min(1, a.energy + BOCCONE[notte.kind]);
    if (provide && notte.kind === 'falena') a.cargo = 0.5;
    segna(a, s);
    return true;
  }
  if (!b || b.dead || hidden(b)) {
    if (d < 2) s.echi = s.echi.filter((o) => o !== e);
    return true;
  }
  if (dist(b.x - a.x, b.y - a.y) > 1.3 || Math.abs(a.z - b.z) > 3) return true;
  s.echi = s.echi.filter((o) => o !== e);
  c.scelta = null;
  segna(a, s);
  return b;
}
/** Dove ne ha trovata una ce ne sono altre. */
function segna(a: Animal, s: Sonar): void {
  const posto = s.posti.find((o) => dist(o.x - a.x, o.y - a.y) < 25);
  if (posto) posto.resa = Math.min(1, posto.resa + 0.2);
  else s.posti = [...s.posti, { x: a.x, y: a.y, resa: 0.45 }].sort((p, q) => q.resa - p.resa).slice(0, 4);
}

/** Senza niente da inseguire: dove portare le orecchie. Deve tornare prima dell'alba, e dove cacciano in molti gli echi si confondono. */
export function pattuglia(w: World, a: Animal, fauna: Fauna): void {
  const c = cervello(a);
  const s = sonar(c);
  const den = fauna.den(a.home);
  const [ox, oy] = den ? [den.x, den.y] : [a.x, a.y];
  const acqua = w.nearestPond(ox, oy);
  const altri = fauna.others('pipistrello');
  for (const p of s.posti) p.resa *= 0.93;
  s.posti = s.posti.filter((p) => p.resa > 0.12);
  const idea = (nome: string, x: number, y: number, rende: number, dice: string): Idea => {
    let folla = 0;
    for (const b of altri) if (b !== a && !b.dead && !hidden(b) && dist(b.x - x, b.y - y) < 20) folla++;
    const lontano = dist(x - ox, y - oy);
    const costo = dist(x - a.x, y - a.y) / 900 + Math.max(0, lontano - 110) / 260;
    return { nome, verso: Math.atan2(y - a.y, x - a.x), passo: 0.75, x: clamp(x, 20, W - 20), y: clamp(y, 20, H - 20), vale: rende - costo - 0.03 * folla + 0.05 * w.rng.gauss(), riesce: clamp(rende, 0, 1), costo, rischio: 0, dice: folla > 2 ? `${dice}, ma ci sono già in ${folla}` : dice };
  };
  const idee = [
    idea(STAGNO, acqua.x + w.rng.gauss() * acqua.rx, acqua.y + w.rng.gauss() * acqua.ry, w.hereTemp > 9 ? 0.5 : 0.3, 'sull’acqua sciamano gli insetti'),
    idea(GROTTA, ox + w.rng.gauss() * 45, oy + w.rng.gauss() * 45, 0.28 + 0.1 * Math.min(2, w.rain), w.rain > 0.3 ? 'piove: non conviene allontanarsi' : 'da lì la strada di casa è corta'),
  ];
  const p = s.posti[0];
  if (p) idee.push(idea(RICORDA, p.x + w.rng.gauss() * 8, p.y + w.rng.gauss() * 8, 0.3 + 0.5 * p.resa, 'lì ha già preso qualcosa'));
  const t = w.nearestTree(a.x + Math.cos(a.dir) * 25, a.y + Math.sin(a.dir) * 25, 30);
  if (t) idee.push(idea(BOSCO, t.x + 5, t.y + 5, 0.34, 'lungo i rami l’aria è ferma'));
  const scelta = scegli(w, a, idee);
  a.tx = scelta.x;
  a.ty = scelta.y;
}

/** Quello che sente lui: niente odori, quasi niente occhi. */
export function sensazioniEco(w: World, a: Animal, di: (gruppo: 'dentro' | 'simili' | 'altri' | 'luogo', nome: string, forza: number, zona: 'udito' | 'memoria' | 'moto') => void): void {
  const s = a.cervello?.sonar;
  if (!s || w.time - s.grido > 2) return;
  for (const e of s.echi.slice(0, 3)) di('altri', `l’eco di ${SUONA[e.kind]!.nome}`, clamp(e.sicuro * (1.15 - dist(e.x - a.x, e.y - a.y) / 32), 0.05, 1), 'udito');
  if (s.rami.length) di('luogo', 'echi di rami', 0.2 + 0.15 * s.rami.length, 'udito');
  di('dentro', s.ogni <= 0.11 ? 'un ronzio di gridi' : 'i suoi gridi', clamp(0.1 / s.ogni, 0.15, 1), 'moto');
  if (s.posti[0]) di('luogo', 'un posto pieno di insetti', s.posti[0].resa, 'memoria');
}
