import { LASCIA, cervello, impara, sperata, type Cervello, type Idea, type Traccia } from '../cervello.ts';
import { CATCH, DIG, MEAL } from '../fauna.ts';
import type { Den } from '../casa.ts';
import { RAZZIA } from '../razzia.ts';
import { EGGS, VERT, type Beast, type Kind } from '../species.ts';
import { DT, H, W, YEAR, dist, hidden, mature, type Animal, type Tree, type World } from '../world.ts';
import { incontro } from './insetti-acqua.ts';

/**
 * Il cervello degli uccelli piccoli: cinciallegra, pettirosso, rondine, cuculo e gruccione.
 *
 * Nessuno di loro può permettersi di pensare a lungo: hanno fame ogni pochi minuti. La domanda di tutti è la stessa — qui rende ancora,
 * o conviene andare altrove? — ma ognuno la fa al suo mondo: la cincia ai rami, il pettirosso alle foglie per terra, la rondine all'aria,
 * il cuculo ai bruchi pelosi e ai nidi degli altri, il gruccione alle api che passano. Quanto rende un posto non lo sanno: lo sentono
 * dai bocconi trovati fin lì, e degli altri posti vedono solo l'aspetto. Per questo a volte lasciano un ramo buono per uno vuoto.
 *
 * Sono tanti: ci ripensano una volta al secondo, e tra un pensiero e l'altro volano e basta.
 */
type Nome = 'cinciallegra' | 'pettirosso' | 'rondine' | 'cuculo' | 'gruccione';
type Uccelletto = Animal & { kind: Beast };
export const UCCELLETTI = new Set<Kind>(['cinciallegra', 'pettirosso', 'rondine', 'cuculo', 'gruccione']);

/** Un posto dove stare: un ramo, un pezzo di terra, un pezzo d'aria. */
interface Meta {
  x: number;
  y: number;
  z: number;
  albero: number;
  /** Cosa farà appena arriva. */
  fa: string;
}
/** Un nido che il cuculo tiene d'occhio. */
interface Spiato {
  id: number;
  x: number;
  y: number;
  /** L'ultima volta che l'ha visto, e se il padrone c'era. */
  t: number;
  padrone: boolean;
  /** Fino a quando non ci riprova, dopo essere stato scacciato. */
  no: number;
}
/** Ciò che tiene a mente un uccello piccolo. */
export interface Penne {
  /** L'ultima volta che ci ha pensato qualcuno: se è passato tanto, ha fatto altro nel frattempo. */
  t: number;
  meta: Meta | null;
  qui: Meta | null;
  daQui: number;
  /** Quanto sente che rende il posto dov'è: 1 è il solito. */
  resa: number;
  /** Quanto si aspetta da un posto qualsiasi: lo impara vivendo. */
  solito: number;
  /** I posti già frugati: dove, quando, e quanto ci ha lasciato. */
  visti: [number, number, number, number][];
  /** Il gruccione ha un insetto col pungiglione nel becco: quanto manca a toglierlo, quanto nutre, per chi è. */
  ape: { kind: Kind; manca: number; pasto: number; porta: boolean } | null;
  nidi: Spiato[];
  /** Chi minaccia il suo nido, e da quando l'ha visto. */
  nemico: number;
  /** Quando ha cantato, o ha sentito cantare, l'ultima volta. */
  canto: number;
  /** Fino a quando la femmina di cuculo ha deciso di mangiare, prima di tornare ai nidi. */
  mangia: number;
  /** Da quando aspetta che il padrone di un nido si allontani. */
  attesa: number;
}
const nuove = (t: number): Penne => ({ t, meta: null, qui: null, daQui: t, resa: 1, solito: 1, visti: [], ape: null, nidi: [], nemico: 0, canto: -99, mangia: -9, attesa: 0 });
export const penne = (w: World, a: Animal): Penne => (cervello(a).penne ??= nuove(w.time));

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const suCento = (p: number): number => Math.round(clamp(p, 0, 1) * 100);

const IN_VOLO = 'vola tra gli alberi';
const APPESA = 'si appende ai rametti';
const FRUGA = 'cerca insetti tra i rami';
const FOGLIE = 'cerca vermi tra le foglie';
const SCIAME = 'caccia moscerini in volo';
const VOLTEGGIA = 'volteggia sull’acqua';
const PELOSI = 'cerca bruchi pelosi';
const VEDETTA = 'sta di vedetta su un ramo';
const GUARDA = 'si guarda intorno';
const SPIA = 'spia i nidi degli altri';
const ALLARME = 'dà l’allarme vicino al nido';
const ZITTO = 'tace e aspetta lontano dal nido';
const SCACCIA = 'scaccia un intruso';
const PUNGIGLIONE = 'batte l’ape sul ramo';
const MANCA = 'manca la preda';
const DEL: Record<Nome, string> = { cinciallegra: FRUGA, pettirosso: FOGLIE, rondine: SCIAME, cuculo: PELOSI, gruccione: VEDETTA };
const CANTA: Partial<Record<Kind, string>> = { cinciallegra: 'canta', pettirosso: 'canta', cuculo: 'canta: cu-cù' };

// ------------------------------------------------------------------ quanto rende davvero un posto

/** Un numero fra 0 e 1 che appartiene a quel posto per qualche decina di secondi: nessuno può vederlo da fuori. */
const sorte = (n: number, t: number): number => {
  const h = Math.imul((Math.floor(n) * 73856093) ^ (Math.floor(t) * 19349663), 2654435761) >>> 0;
  return h / 4294967296;
};
/** Ciò che di un albero si vede anche da lontano. In estate le querce sono piene di bruchi, d'inverno restano gli abeti. */
const albero = (w: World, t: Tree): number => (t.state === 'secco' ? 0.75 : w.season === 3 ? [0.9, 0.8, 1.25, 1.1][t.sp] : [1.25, 1.1, 0.85, 0.75][t.sp]);
/** Ciò che si vede della terra: foglie morte, umido, ombra. Sulla neve e sull'acqua non si fruga. */
function terra(w: World, x: number, y: number): number {
  if (!w.inside(x, y, 8) || w.isWater(x, y)) return 0;
  const k = w.cell(x, y);
  return (0.45 + 0.6 * clamp(w.shade[k] + 0.5 * w.frutti.brush[k], 0, 1) + 0.45 * clamp(w.wet[k], 0, 1)) * (1 - 0.6 * w.snowAt(x, y)) * (w.steep(x, y) > 1.4 ? 0.4 : 1);
}
/** Ciò che l'aria promette: i moscerini ballano sull'acqua e sul bordo, al caldo. */
function aria(w: World, x: number, y: number): number {
  const p = w.nearestPond(x, y);
  const riva = clamp(1.6 - Math.hypot((x - p.x) / p.rx, (y - p.y) / p.ry), 0, 1);
  return (0.65 + 0.6 * riva) * (w.rain > 0 ? 0.7 : 1);
}
/** Quanto promette, visto da fuori. */
function promette(w: World, kind: Kind, m: { x: number; y: number; albero: number }): number {
  if (kind === 'pettirosso') return terra(w, m.x, m.y);
  if (kind === 'rondine') return aria(w, m.x, m.y);
  const t = w.tree(m.albero);
  if (!t) return 0.6;
  // Il gruccione non guarda l'albero ma cosa ci vola intorno: gli serve il sole, e spazio davanti.
  return kind === 'gruccione' ? 1.2 - 0.5 * w.shade[w.cell(m.x, m.y + 14)] : albero(w, t);
}
/** Quanto rende davvero, nuovo: l'aspetto, più ciò che solo chi fruga scopre. */
const vero = (w: World, a: Animal, m: { x: number; y: number; albero: number }): number => promette(w, a.kind, m) * (0.45 + 1.1 * sorte(m.albero || Math.floor(m.x / 9) * 977 + Math.floor(m.y / 9), w.time / 80 + (m.albero % 7)));
/** In quanti secondi un posto si svuota sotto il becco. L'aria e il passaggio delle api non finiscono così in fretta. */
const DURA: Record<Nome, number> = { cinciallegra: 20, pettirosso: 15, rondine: 34, cuculo: 30, gruccione: 50 };
/** Riporta il guadagno medio a quello che la specie ha bisogno di trovare. */
const GIUSTO: Record<Nome, number> = { cinciallegra: 1.5, pettirosso: 1.5, rondine: 1.25, cuculo: 1.35, gruccione: 1.2 };

/** Quanto è rimasto di un posto già frugato, 0..1: col tempo si riempie di nuovo. */
function resta(w: World, p: Penne, x: number, y: number): number {
  let r = 1;
  for (const [u, v, t, q] of p.visti) if (Math.abs(u - x) < 5 && Math.abs(v - y) < 5) r = Math.min(r, 1 - (1 - q) * Math.exp(-(w.time - t) / 70));
  return r;
}
/** Lascia il posto dov'è e se ne ricorda. */
function saluta(w: World, a: Uccelletto, p: Penne): void {
  const q = p.qui;
  if (!q) return;
  const r = Math.exp(-(w.time - p.daQui) / DURA[a.kind as Nome]);
  if (p.visti.length > 5) p.visti.shift();
  p.visti.push([Math.round(q.x), Math.round(q.y), w.time, r * resta(w, p, q.x, q.y)]);
  p.qui = null;
}

// ------------------------------------------------------------------ pesare le possibilità

interface Strada extends Idea {
  meta?: Meta;
}
let tutte: Strada[] = [];
/** Una possibilità. Chi sta già facendo una cosa la lascia solo per una che vale un po' di più. */
function pesa(a: Animal, nome: string, x: number, y: number, vale: number, riesce: number, rischio: number, dice: string, meta?: Meta): void {
  if (a.cervello?.scelta?.nome === nome) vale += 0.03 * a.genes.firm;
  const gia = tutte.find((i) => i.nome === nome);
  if (gia && gia.vale >= vale) return;
  const d = dist(x - a.x, y - a.y);
  const idea: Strada = { nome, verso: d > 0.5 ? Math.atan2(y - a.y, x - a.x) : a.dir, passo: d > 0.5 ? 0.6 : 0, x, y, vale, riesce: clamp(riesce, 0, 1), costo: 0, rischio, dice, quota: meta?.z ?? a.z, meta };
  if (gia) tutte[tutte.indexOf(gia)] = idea;
  else tutte.push(idea);
}
function decide(w: World, c: Cervello): Strada | null {
  tutte.sort((p, q) => q.vale - p.vale);
  const s = tutte[0] ?? null;
  c.t = w.time;
  // Il posto scelto sta in `penne`: nelle idee resta solo ciò che serve a chi guarda.
  c.idee = tutte.slice(0, 5).map(({ meta: _, ...i }) => i);
  c.scelta = c.idee[0] ?? null;
  tutte = [];
  return s;
}

// ------------------------------------------------------------------ dove andare

const ramo = (a: Animal, t: Tree): [number, number, number] => [t.x + (a.id % 2 ? 1 : -1) * (1.5 + (a.id % 5) * 1.6) * t.s, t.y + 1.2, (15 + (a.id % 7)) * t.s];

/** Qualche albero intorno, in direzioni diverse: uno svelto sguardo, non un censimento. */
function alberi(w: World, a: Uccelletto, raggio: number, fn: (t: Tree, d: number) => void): void {
  const scelti: ([number, Tree, number] | undefined)[] = [];
  const turno = Math.floor(w.time) + a.id;
  w.treesNear(a.x, a.y, raggio, (t, d) => {
    if (d < 4 || t.id === a.perch || !w.sturdy(t)) return;
    const settore = Math.floor(((Math.atan2(t.y - a.y, t.x - a.x) + Math.PI) / (2 * Math.PI)) * 5) % 5;
    const s = d + 40 * sorte(t.id, turno);
    const p = scelti[settore];
    if (!p || s < p[0]) scelti[settore] = [s, t, d];
  });
  for (const s of scelti) if (s) fn(s[1], s[2]);
}
function ovunque(w: World, a: Uccelletto): Tree | undefined {
  let [top, t]: [number, Tree | undefined] = [Infinity, undefined];
  for (const o of w.trees) {
    const d = dist(o.x - a.x, o.y - a.y);
    if (d < top && w.sturdy(o)) [top, t] = [d, o];
  }
  return t;
}

/** Il conto che fanno tutti: quanto ne caverà nei prossimi secondi, tolto il tempo perso per arrivarci. */
const AVANTI = 12;
const conviene = (a: Animal, resa: number, strada: number, fame: number): number => (0.08 + 0.5 * fame) * resa * (AVANTI / (AVANTI + strada / (VERT[a.kind as Beast].walk * 0.8)));
const nomeCambio: Record<Nome, string> = { cinciallegra: 'provare un altro albero', pettirosso: 'saltellare più in là', rondine: 'provare l’aria più in là', cuculo: 'cambiare albero', gruccione: 'cambiare posatoio' };
const nomeResta: Record<Nome, string> = { cinciallegra: 'frugare ancora questo ramo', pettirosso: 'rivoltare ancora queste foglie', rondine: 'restare in quest’aria', cuculo: 'cercare ancora qui', gruccione: 'aspettare qui che passi un’ape' };

/** Il centro del suo mondo: il nido se ne ha uno, altrimenti dove si è fermato. */
function centro(w: World, a: Uccelletto, c: Cervello): [number, number] {
  const den = a.home ? w.fauna.den(a.home) : undefined;
  if (den) return [den.x, den.y];
  if (c.casaX === undefined || dist(c.casaX - a.x, c.casaY! - a.y) > 140) [c.casaX, c.casaY] = [Math.round(a.x), Math.round(a.y)];
  return [c.casaX, c.casaY!];
}

/** Chi sta frugando pesa il posto dov'è contro quelli che vede. */
function pensaPosto(w: World, a: Uccelletto, c: Cervello, p: Penne, porta: boolean, sazio: boolean): void {
  const kind = a.kind as Nome;
  const fame = porta ? Math.max(0.45, 1 - a.energy) : sazio ? 0.1 : 1 - a.energy;
  const [cx, cy] = centro(w, a, c);
  /** Più è lontano dal nido, più ogni boccone costa strada: conta solo per chi ha bocche da sfamare. */
  const casa = (x: number, y: number): number => (porta ? 0.0016 : 0.0002) * Math.max(0, dist(x - cx, y - cy) - 30);
  const dura = DURA[kind];
  if (p.qui) {
    // Quello che si aspetta è ciò che sente adesso, in calo.
    const r = (p.resa * (1 - Math.exp(-AVANTI / dura)) * dura) / AVANTI;
    pesa(a, nomeResta[kind], a.x, a.y, conviene(a, r, 0, fame) - casa(a.x, a.y), r / 1.6, 0, `crede che renda ancora ${suCento(r / 1.6)} su 100`, { ...p.qui, fa: DEL[kind] });
  }
  const prova = (nome: string, m: Meta, sconto = 0): void => {
    const r = promette(w, kind, m) * p.solito * resta(w, p, m.x, m.y) * GIUSTO[kind];
    const d = dist(m.x - a.x, m.y - a.y);
    const quanto = (r * (1 - Math.exp(-AVANTI / dura)) * dura) / AVANTI;
    pesa(a, nome, m.x, m.y, conviene(a, quanto, d, fame) - casa(m.x, m.y) - sconto - 0.02, quanto / 1.6, 0, `spera che renda ${suCento(quanto / 1.6)} su 100`, m);
  };
  const buono = (x: number, y: number): boolean => w.inside(x, y, 12);

  if (kind === 'pettirosso') {
    for (let i = 0; i < 4; i++) {
      const h = a.dir + (i - 1.5) * 1.3 + 0.5 * w.rng.gauss();
      const d = i === 1 ? 26 : 7 + 5 * i;
      const [x, y] = [a.x + Math.cos(h) * d, a.y + Math.sin(h) * d];
      if (buono(x, y)) prova(terra(w, x, y) > 1 ? 'andare dove le foglie sono folte' : nomeCambio.pettirosso, { x, y, z: 0, albero: 0, fa: FOGLIE }, altrui(w, a, x, y));
    }
    // Chi scava lavora anche per lui.
    for (const b of w.fauna.others('cinghiale')) if (!b.dead && b.state === DIG && dist(b.x - a.x, b.y - a.y) < 75 && !hidden(b)) {
      pesa(a, 'seguire il cinghiale che scava', b.x, b.y, conviene(a, 2.4, dist(b.x - a.x, b.y - a.y), fame) + 0.02, 0.9, 0, 'ogni zolla rivoltata è piena');
      break;
    }
  } else if (kind === 'rondine') {
    const acqua = w.nearestPond(a.x, a.y);
    const k = a.thirst > 0.4 ? -0.05 : 0;
    prova('battere il pelo dell’acqua', { x: acqua.x + w.rng.range(-0.7, 0.7) * acqua.rx, y: acqua.y + w.rng.range(-0.7, 0.7) * acqua.ry, z: 3, albero: 0, fa: SCIAME }, k);
    const h = a.dir + w.rng.gauss();
    const [x, y] = [a.x + Math.cos(h) * 60, a.y + Math.sin(h) * 60];
    if (buono(x, y)) prova(nomeCambio.rondine, { x, y, z: 10, albero: 0, fa: SCIAME });
    if (a.home) prova('cacciare davanti alla colonia', { x: cx + w.rng.gauss() * 14, y: cy + w.rng.gauss() * 14, z: 7, albero: 0, fa: SCIAME });
    const s = sciame(w, a);
    if (s) pesa(a, 'entrare nello sciame', s.x, s.y, conviene(a, 1 + 0.25 * s.n, dist(s.x - a.x, s.y - a.y), fame) - casa(s.x, s.y), s.n / 6, 0, `vede ${s.n} insetti in volo`, { x: s.x, y: s.y, z: s.z, albero: 0, fa: SCIAME });
  } else {
    const prende = (t: Tree): void => {
      const [x, y, z] = ramo(a, t);
      const noto = p.visti.some(([u, v, , q]) => Math.abs(u - x) < 5 && Math.abs(v - y) < 5 && q > 0.5);
      prova(noto && kind === 'cinciallegra' ? 'tornare su un ramo lasciato a metà' : nomeCambio[kind], { x, y, z, albero: t.id, fa: DEL[kind] });
    };
    alberi(w, a, kind === 'cinciallegra' ? 60 : 100, prende);
    if (!tutte.length) {
      const t = ovunque(w, a);
      if (t) prende(t);
    }
    // Là in punta ai rametti non arriva nessun altro: ma a testa in giù si fatica.
    if (kind === 'cinciallegra' && p.qui && p.qui.fa !== APPESA && w.time - p.daQui > 4) {
      const r = 0.72 * vero(w, a, p.qui) * GIUSTO.cinciallegra * resta(w, p, p.qui.x, p.qui.y) * (0.85 + 0.3 * sorte(a.id, w.time / 5));
      pesa(a, 'appendersi ai rametti più sottili', a.x, a.y, conviene(a, r, 2, fame) - 0.01, r / 1.6, 0, `là in punta spera in ${suCento(r / 1.6)} su 100`, { ...p.qui, z: p.qui.z + 1.2, fa: APPESA });
    }
  }
}

/** Cosa fare quando non si ha fame. */
function pensaOzio(w: World, a: Uccelletto, c: Cervello, p: Penne): void {
  const canta = CANTA[a.kind];
  const sulRamo = a.z > 3 && !a.moving;
  const riposa = a.kind === 'rondine' ? 0 : 0.085;
  const t = a.perch > 0 ? w.tree(a.perch) : undefined;
  const qui = t && w.sturdy(t) ? t : w.nearestTree(a.x, a.y, 110) ?? ovunque(w, a);
  if (!qui || !riposa) return;
  const [x, y, z] = ramo(a, qui);
  const strada = sulRamo ? 0 : 0.0006 * dist(x - a.x, y - a.y);
  pesa(a, 'riposare su un ramo', x, y, riposa - strada + 0.02 * Math.sin(w.time / 6 + a.id), 1, 0, 'si risparmia', { x, y, z, albero: qui.id, fa: a.kind === 'gruccione' ? VEDETTA : GUARDA });
  if (canta && !a.female && mature(a) && w.season < 2 && w.rain <= 0) {
    // Chi sente cantare un vicino risponde; chi ha appena cantato riprende fiato.
    const [cx, cy] = centro(w, a, c);
    const vicini = w.fauna.others(a.kind).some((b) => b !== a && !b.female && !b.dead && b.state === canta && dist(b.x - a.x, b.y - a.y) < 90);
    const fiato = 1 - Math.exp(-(w.time - p.canto) / 7);
    const vale = 0.07 + 0.06 * fiato + (vicini ? 0.05 : 0) + 0.03 * a.genes.bold - strada - 0.0005 * Math.max(0, dist(x - cx, y - cy) - 60);
    pesa(a, vicini ? 'rispondere al canto del vicino' : 'cantare da qui', x, y, vale, 1, 0, vicini ? 'questo posto è suo, e lo dice' : 'chi passa saprà che c’è', { x, y, z: z + 2, albero: qui.id, fa: canta });
  }
  if (a.kind === 'cuculo' && a.female && inStagione(w)) {
    const n = p.nidi.length;
    pesa(a, 'tenere d’occhio i nidi degli altri', x, y, 0.1 + 0.05 * Math.exp(-n / 3) - strada, 1 - Math.exp(-(n + 1) / 3), 0, n ? `ne conosce ${n}` : 'non ne conosce ancora', { x, y, z, albero: qui.id, fa: SPIA });
  }
}
const inStagione = (w: World): boolean => w.yearPhase > VERT.cuculo.breeds[0] - 0.04 && w.yearPhase < 0.4;

// ------------------------------------------------------------------ il territorio del pettirosso

const TERRA = 34;
/** Quanto pesa posarsi dove un altro canta: si può fare, ma si finisce a beccate. */
function altrui(w: World, a: Uccelletto, x: number, y: number): number {
  for (const b of w.fauna.others('pettirosso')) {
    if (b === a || b.female || b.dead || !b.home || !mature(b) || b.home === a.home) continue;
    const d = w.fauna.den(b.home);
    if (d && dist(d.x - x, d.y - y) < TERRA * 0.7) return 0.05 * (2 - a.genes.bold);
  }
  return 0;
}
const forza = (a: Animal): number => a.genes.size * (0.6 + 0.4 * a.energy) * (a.ill ? 0.7 : 1);
/** Un altro maschio nel suo pezzo di bosco: cantare più forte, cacciarlo, o far finta di niente? */
function intruso(w: World, a: Uccelletto, c: Cervello): Animal | undefined {
  if (a.female || !mature(a) || a.energy < 0.35 || !a.home) return undefined;
  const [cx, cy] = centro(w, a, c);
  if (dist(a.x - cx, a.y - cy) > 70) return undefined;
  let chi: Animal | undefined;
  let top = TERRA;
  for (const b of w.fauna.others('pettirosso')) {
    if (b === a || b.female || b.dead || !mature(b) || hidden(b) || b.state === SCACCIA) continue;
    if (dist(b.x - cx, b.y - cy) > TERRA) continue;
    const d = dist(b.x - a.x, b.y - a.y);
    if (d < top) [top, chi] = [d, b];
  }
  return chi;
}

// ------------------------------------------------------------------ allarme

/** Chi viene a rubare nei nidi: se ne accorgono i genitori che sono lì intorno. */
function ladro(w: World, a: Uccelletto): { b: Animal; d: Den } | undefined {
  const d = a.home ? w.fauna.den(a.home) : undefined;
  if (!d || dist(d.x - a.x, d.y - a.y) > 60 || !w.fauna.young(d.id).some((k) => !k.dead)) return undefined;
  let chi: Animal | undefined;
  let top = 26;
  for (const b of w.fauna.cacciatori) {
    const via = dist(b.x - d.x, b.y - d.y);
    // Chi viene proprio qui si riconosce da più lontano.
    const pesa_ = RAZZIA.has(b.state) && b.target === d.id ? via * 0.5 : RAZZIA.has(b.state) ? via : via * 2.2;
    if (pesa_ >= top || b.dead || hidden(b) || b.kind === a.kind) continue;
    top = pesa_;
    chi = b;
  }
  return chi && { b: chi, d };
}
/** C'è qualcuno vicino ai piccoli: gridare, tacere, o continuare? Vero se ha scelto di occuparsene. */
function allarme(w: World, a: Uccelletto, c: Cervello, p: Penne): boolean {
  const gia = a.state === ALLARME || a.state === ZITTO;
  if ((w.tick + a.id) % 10 === 0) {
    const l = ladro(w, a);
    if (!l) {
      p.nemico = 0;
      if (gia) {
        a.state = 'esplora';
        Object.assign(c, { scelta: null, idee: [], traccia: null });
      }
      return false;
    }
    const { b, d } = l;
    const via = dist(b.x - d.x, b.y - d.y);
    const sicuro = RAZZIA.has(b.state) ? 1 : 0.5;
    const grosso = VERT[b.kind as Beast]?.mass ?? 0.5;
    const nidiata = w.fauna.young(d.id).filter((k) => !k.dead).length;
    const posta = 0.25 * (1 - Math.exp(-nidiata / 3)) * sicuro;
    const caccia_ = clamp((0.5 * a.genes.bold) / (1 + grosso), 0.05, 0.7);
    c.traccia = crede(b, 'vista');
    tutte = [];
    pesa(a, 'gridare l’allarme e tuffarglisi addosso', b.x, b.y, 0.06 + posta * (0.4 + caccia_) - 0.04 * grosso * (1.6 - a.genes.bold), caccia_, 0.1 * grosso, `lo fa andar via ${suCento(caccia_)} su 100`);
    // Chi si avvicina al nido lo indica: se l'altro non l'ha ancora trovato, conviene star zitti.
    const nascosto = clamp(1 - d.odore, 0, 1) * (b.target === d.id ? 0.3 : 1);
    pesa(a, 'tacere e restare lontano dal nido', a.x, a.y, 0.06 + posta * 0.75 * nascosto, nascosto, 0, `non lo trova ${suCento(nascosto)} su 100`);
    pesa(a, 'continuare come niente fosse', a.x, a.y, 0.07 + 0.2 * (1 - a.energy) ** 2 * (via / 30), 1 - sicuro, posta, 'forse passa oltre');
    const s = decide(w, c)!;
    p.nemico = s.nome.startsWith('continuare') ? 0 : b.id;
    a.state = s.nome.startsWith('gridare') ? ALLARME : p.nemico ? ZITTO : gia ? 'esplora' : a.state;
    if (!p.nemico) return false;
    a.target = 0;
    // Al grido i piccoli ammutoliscono, e il nido si fa notare meno.
    d.odore *= a.state === ALLARME ? 0.9 : 0.93;
    if (a.state === ALLARME && dist(b.x - a.x, b.y - a.y) < 9 && RAZZIA.has(b.state) && b.target === d.id && w.rng.chance(0.22 * caccia_)) {
      b.target = 0;
      b.timer = 3;
      b.state = 'esplora';
      b.fear = Math.min(1, b.fear + 0.2);
      w.fauna.tregue.set(b.id, w.time + 30);
      p.nemico = 0;
      w.tell(a, `ha gridato finché ${VERT[b.kind as Beast].article} se n’è andat${b.female ? 'a' : 'o'}`);
      w.noteOnce(`allarme-${a.kind}`, YEAR, `${a.name}, ${VERT[a.kind].article}, grida e si tuffa: ${VERT[b.kind as Beast].article} lascia perdere il nido.`, 'nota', a);
    }
  }
  if (!p.nemico || !(a.state === ALLARME || a.state === ZITTO)) return false;
  p.meta = p.qui = null;
  const b = w.animal(p.nemico);
  if (!b || b.dead) {
    p.nemico = 0;
    return false;
  }
  if (a.state === ALLARME) {
    const h = w.time * 2.1 + a.id;
    w.go(a, b.x + Math.cos(h) * 4, b.y + Math.sin(h) * 4, b.z + 2.5 + 1.8 * Math.sin(w.time * 2.7 + a.id), VERT[a.kind].run);
  } else if (dist(b.x - a.x, b.y - a.y) < 16) w.go(a, a.x + (a.x - b.x), a.y + (a.y - b.y), Math.max(9, a.z), VERT[a.kind].walk);
  else a.moving = false;
  return true;
}

// ------------------------------------------------------------------ prede in vista

const NOMI: Partial<Record<Kind, string>> = { bruco: 'un bruco', crisalide: 'una crisalide', farfalla: 'una farfalla', ragno: 'un ragno', cavalletta: 'una cavalletta', larva: 'una larva', ape: 'un’ape', fuco: 'un fuco', vespa: 'un calabrone', libellula: 'una libellula', effimera: 'un’effimera', coccinella: 'una coccinella' };
const chiE = (b: Animal): string => NOMI[b.kind] ?? (b.kind in VERT ? b.name : 'una preda');
/** Ciò che ha visto, con la velocità che gli ha letto addosso. */
function crede(b: Animal, come: Traccia['come']): Traccia {
  const f = b.moving ? 1 / DT : 0;
  return { id: b.id, kind: b.kind, name: chiE(b), x: b.x, y: b.y, vx: (b.x - b.px) * f, vy: (b.y - b.py) * f, sicuro: 1, come, corre: 0 };
}
const PUNGE = new Set<Kind>(['ape', 'vespa']);

/** Cosa vola in branco lì intorno: dove, e quanti. */
function sciame(w: World, a: Uccelletto): { x: number; y: number; z: number; n: number } | null {
  let [x, y, z, n] = [0, 0, 0, 0];
  w.around(a.x, a.y, VERT.rondine.sight * 1.5 * a.genes.sense, (b) => {
    if (b.kind !== 'effimera' || !b.moving || b.z < 1) return;
    x += b.x;
    y += b.y;
    z += b.z;
    n++;
  });
  return n > 2 ? { x: x / n, y: y / n, z: z / n, n } : null;
}
/** La preda che salta all'occhio, tra quelle a portata di sguardo. */
function scorge(w: World, a: Uccelletto, c: Cervello): Animal | undefined {
  const r = VERT[a.kind].sight * a.genes.sense;
  let top = 0;
  let chi: Animal | undefined;
  w.around(a.x, a.y, r, (b, d) => {
    if (b === a || (c.no === b.id && w.time < c.finoA)) return;
    const s = w.fauna.appetite(a, b) / (8 + d);
    if (s <= top || hidden(b)) return;
    // Una farfalla del colore dei fiori si nota solo da vicino, una che stona da lontano.
    if (b.kind === 'farfalla' && a.kind === 'cinciallegra') {
      const h = w.localHue(b.x, b.y);
      if (h >= 0 && d > r * (0.2 + 1.7 * (Math.abs(((h - b.genes.hue + 1.5) % 1) - 0.5) * 2))) return;
    }
    top = s;
    chi = b;
  });
  return chi;
}
/** Vale la pena? Dove sarà, in quanto ci arriva, e quante volte su cento gli è riuscito. */
function pensaPreda(w: World, a: Uccelletto, c: Cervello, b: Animal, porta: boolean): boolean {
  const t = (c.traccia = crede(b, 'vista'));
  const v = VERT[a.kind].run * a.genes.speed;
  const fame = porta ? 0.6 : 1 - a.energy;
  const quando = Math.min(20, incontro(t.x - a.x, t.y - a.y, t.vx, t.vy, v));
  const anticipo = Math.min(quando, 1.5);
  const [x, y] = [t.x + t.vx * anticipo, t.y + t.vy * anticipo];
  const corre = dist(t.vx, t.vy) > 1.5;
  const riesce = clamp(sperata(c, b.kind, CATCH[b.kind] ?? 0.85) * Math.exp(-quando / 7), 0, 0.97);
  const pasto = MEAL[b.kind] ?? 0.2;
  const punge = PUNGE.has(b.kind) ? 0.01 : 0;
  tutte = [];
  pesa(a, corre ? 'tagliarle la strada' : 'andare a prenderla', x, y, riesce * pasto * (0.25 + 1.2 * fame) - 0.006 * quando - punge, riesce, punge, `la prende ${suCento(riesce)} su 100`);
  if (corre) {
    // Se viene da questa parte costa meno aspettarla.
    const viene = clamp(-(t.vx * (t.x - a.x) + t.vy * (t.y - a.y)) / (dist(t.vx, t.vy) * Math.max(1, dist(t.x - a.x, t.y - a.y))), 0, 1);
    pesa(a, 'aspettare che si avvicini', a.x, a.y, viene * riesce * pasto * (0.25 + 1.2 * fame) * 0.9 - 0.012, riesce * viene, 0, viene > 0.3 ? 'viene da questa parte' : 'va da un’altra parte');
  }
  pesa(a, LASCIA, a.x, a.y, 0.012 / a.genes.firm, 0, 0, 'qui intorno c’è di meglio');
  const s = decide(w, c)!;
  if (s.nome === LASCIA || s.nome.startsWith('aspettare')) {
    c.no = b.id;
    c.finoA = w.time + (s.nome === LASCIA ? 8 : 0.8);
    c.traccia = null;
    return false;
  }
  a.target = b.id;
  a.timer = 9;
  return true;
}
const INSEGUE: Partial<Record<Kind, string>> = { rondine: 'caccia in volo', gruccione: 'caccia in volo' };
/** Vola dove la preda sarà, non dov'è; ogni due passi la guarda di nuovo. */
function insegue(w: World, a: Uccelletto, c: Cervello, p: Penne, b: Animal, porta: boolean): void {
  const t = c.traccia!;
  saluta(w, a, p);
  p.meta = null;
  a.perch = 0;
  if ((w.tick + a.id) % 2 === 0) {
    const f = b.moving ? 1 / DT : 0;
    Object.assign(t, { x: b.x, y: b.y, vx: 0.5 * t.vx + 0.5 * (b.x - b.px) * f, vy: 0.5 * t.vy + 0.5 * (b.y - b.py) * f });
  } else {
    t.x += t.vx * DT;
    t.y += t.vy * DT;
  }
  a.state = INSEGUE[a.kind] ?? 'punta una preda';
  const v = VERT[a.kind].run;
  const d0 = dist(t.x - a.x, t.y - a.y);
  const quando = d0 < 3 ? 0 : Math.min(1.2, incontro(t.x - a.x, t.y - a.y, t.vx, t.vy, v * a.genes.speed));
  const [x, y] = [t.x + t.vx * quando, t.y + t.vy * quando];
  if (c.scelta) Object.assign(c.scelta, { x, y, verso: Math.atan2(y - a.y, x - a.x), passo: 1 });
  w.go(a, x, y, b.z + (d0 > 8 ? 6 : 0.4), v);
  if (dist(b.x - a.x, b.y - a.y) > 1.3 || Math.abs(a.z - b.z) > 3) return;
  a.target = 0;
  c.traccia = null;
  c.scelta = null;
  const presa = w.rng.chance(clamp((CATCH[b.kind] ?? 0.85) * (1.6 - 0.6 * b.genes.speed) + (b.ill ? 0.2 : 0), 0.05, 0.95));
  impara(a, b.kind, presa, 0);
  if (!presa) {
    a.state = MANCA;
    a.timer = 4;
    return;
  }
  if (a.kind === 'cinciallegra' && b.kind === 'farfalla') w.stirpe.taken(w, b);
  w.eat(a.kind as never, b, a);
  a.timer = 2;
  const pasto = MEAL[b.kind] ?? 0.2;
  if (a.kind === 'gruccione' && PUNGE.has(b.kind)) return pungiglione(w, a, c, p, b.kind, pasto, porta);
  w.fauna.afferra(a, b, pasto, porta);
}

// ------------------------------------------------------------------ il pungiglione

/** Ha un'ape nel becco: portarla su un ramo a batterla, o ingoiarla così com'è? */
function pungiglione(w: World, a: Uccelletto, c: Cervello, p: Penne, kind: Kind, pasto: number, porta: boolean): void {
  const t = w.nearestTree(a.x, a.y, 60);
  const [x, y, z] = t ? ramo(a, t) : [a.x, a.y, 0];
  const strada = dist(x - a.x, y - a.y) / VERT.gruccione.walk;
  const veleno = kind === 'vespa' ? 0.5 : 0.3;
  tutte = [];
  pesa(a, 'batterla sul ramo per toglierle il pungiglione', x, y, 0.1 - 0.008 * strada, 1, 0, `ci mette ${Math.round(strada + 2.5)} secondi`, { x, y, z, albero: t?.id ?? 0, fa: PUNGIGLIONE });
  // Ai piccoli non si porta mai un'ape che punge.
  if (!porta) pesa(a, 'ingoiarla subito', a.x, a.y, 0.03 + 0.16 * (1 - a.energy) ** 2 - 0.1 * veleno, 1 - veleno, veleno, `si fa pungere ${suCento(veleno)} su 100`);
  const s = decide(w, c)!;
  if (s.meta) {
    p.ape = { kind, manca: 2.5, pasto, porta };
    p.meta = s.meta;
    return;
  }
  w.fauna.gain(a, pasto, false);
  if (w.rng.chance(veleno)) {
    a.energy = Math.max(0.05, a.energy - 0.07);
    a.timer = 5;
    a.state = 'si è fatto pungere';
    w.tell(a, 'aveva troppa fretta: l’ape l’ha punto in gola');
  }
}
function batte(w: World, a: Uccelletto, c: Cervello, p: Penne): void {
  const { ape, meta: m } = p;
  if (!ape) return;
  if (m && w.fauna.move(a, m.x, m.y, m.z, VERT.gruccione.walk) > 0.8) {
    a.state = IN_VOLO;
    return;
  }
  p.meta = null;
  a.perch = m?.albero ?? a.perch;
  a.state = PUNGIGLIONE;
  a.moving = false;
  ape.manca -= DT;
  if (ape.manca > 0) return;
  w.noteOnce(`pungiglione-${ape.kind}`, YEAR, ape.kind === 'ape' ? `Il gruccione ${a.name} batte un’ape sul ramo per toglierle il pungiglione, poi la mangia.` : `Il gruccione ${a.name} ha preso un calabrone asiatico: è uno dei pochi che ci riescono.`, 'nota');
  w.fauna.gain(a, ape.pasto, ape.porta);
  p.ape = null;
  c.scelta = null;
  c.idee = [];
}

// ------------------------------------------------------------------ volare e frugare

const ALTE = 13;
/** Va dove ha scelto; arrivato, ci si mette. */
function vaiE(w: World, a: Uccelletto, p: Penne, sazio: boolean): void {
  const m = p.meta!;
  const v = VERT[a.kind];
  if (a.kind === 'rondine') {
    // Non si posa mai: arrivata, gira lì intorno, alta e bassa.
    a.state = sazio ? VOLTEGGIA : SCIAME;
    const h = w.time * 0.95 * (a.id % 2 ? 1 : -1) + a.id;
    const d = w.go(a, m.x + Math.cos(h) * 15, m.y + Math.sin(h) * 13, Math.max(1.2, m.z + 3 * Math.sin(w.time * 0.9 + a.id)), v.walk);
    if (d < 22 && !p.qui) posa(w, a, p, m);
    return;
  }
  const d = dist(m.x - a.x, m.y - a.y);
  if (m.z === 0 && d < 16) {
    // Il pettirosso fa gli ultimi passi a saltelli, e ogni tanto si ferma dritto a guardare.
    a.state = 'saltella tra le foglie';
    if (Math.sin(w.time * 2.6 + a.id) > 0.35) a.moving = false;
    else w.go(a, m.x, m.y, 0, 4.5);
    if (d < 1) posa(w, a, p, m);
    return;
  }
  a.state = m.z === 0 ? 'vola basso tra i cespugli' : IN_VOLO;
  if (w.go(a, m.x, m.y, d > 9 ? Math.max(a.kind === 'pettirosso' ? 3 : ALTE, m.z) : m.z, v.walk) < 0.8) posa(w, a, p, m);
}
function posa(w: World, a: Uccelletto, p: Penne, m: Meta): void {
  const stesso = p.qui && dist(p.qui.x - m.x, p.qui.y - m.y) < 1;
  p.qui = m;
  p.meta = a.kind === 'rondine' ? m : null;
  if (stesso && m.fa !== APPESA) return;
  p.daQui = w.time;
  a.perch = m.albero;
  p.resa = promette(w, a.kind, m) * p.solito * resta(w, p, m.x, m.y) * GIUSTO[a.kind as Nome];
}
/** Quanto sta trovando adesso, davvero. In volo verso un altro posto si trova poco. */
function trova(w: World, a: Uccelletto, p: Penne): number {
  const kind = a.kind as Nome;
  const q = p.qui;
  if (!q || (a.moving && kind !== 'rondine' && kind !== 'pettirosso')) return 0.35;
  const quota = q.fa === APPESA ? 0.8 : 1;
  return GIUSTO[kind] * quota * vero(w, a, q) * resta(w, p, q.x, q.y) * Math.exp(-(w.time - p.daQui) / DURA[kind]);
}

/** Un uccello piccolo pensa, vola e becca. `porta`: cerca per i suoi piccoli. `sazio`: non ha fame, ma qualcosa da fare lo sceglie lo stesso. */
export function uccelletto(w: World, a: Uccelletto, porta: boolean, sazio = false): void {
  const c = cervello(a);
  const p = penne(w, a);
  const { fauna } = w;
  if (w.time - p.t > 2) {
    // Nel frattempo ha dormito, bevuto, covato o imbeccato: ciò che aveva in mente non vale più, e ciò che aveva nel becco l'ha mangiato.
    if (p.ape) fauna.gain(a, p.ape.pasto, false);
    Object.assign(p, { meta: null, qui: null, ape: null, nemico: 0 });
    Object.assign(c, { traccia: null, scelta: null, idee: [] });
    a.target = 0;
  }
  p.t = w.time;
  if (p.ape) return batte(w, a, c, p);
  if (allarme(w, a, c, p)) return;
  a.timer -= DT;

  let b = a.target ? w.animal(a.target) : undefined;
  if (b && (b.dead || hidden(b) || a.timer <= 0 || c.traccia?.id !== b.id)) {
    // Troppo lontana, o sparita: la prossima volta ci crederà un po' meno.
    if (!b.dead && c.traccia?.id === b.id) impara(a, b.kind, false, 0);
    b = undefined;
    a.timer = 3;
  }
  if (!b) {
    a.target = 0;
    if (c.traccia) c.traccia = null;
    if (!sazio && a.timer <= 0 && (w.tick + a.id) % 8 === 0) {
      const preda = scorge(w, a, c);
      if (preda && pensaPreda(w, a, c, preda, porta)) b = preda;
    }
  }
  if (b) return insegue(w, a, c, p, b, porta);

  if (!porta && !sazio && a.energy < 0.6 && (w.tick + a.id) % 60 === 0 && fauna.revisit(a)) return;
  if (a.kind === 'cuculo' && (w.tick + a.id) % 10 === 0) tieniDocchio(w, a, p);
  if (a.state === SCACCIA && scaccia(w, a, c, p)) return;
  if (a.state !== SCACCIA && c.scelta?.nome === 'seguire il cinghiale che scava' && w.time - c.t < 3 && fauna.tagAlong(a)) return;

  // Sente quanto sta trovando, con l'approssimazione di chi conta i bocconi.
  const r = sazio ? 1 : trova(w, a, p);
  if ((w.tick + a.id) % 10 === 0 && p.qui && !sazio) {
    p.resa += 0.35 * (r * (1 + 0.35 * w.rng.gauss()) - p.resa);
    if (!a.moving || a.kind === 'rondine') p.solito = clamp(p.solito + 0.01 * (clamp(p.resa, 0, 2) / (GIUSTO[a.kind as Nome] * 0.6) - p.solito), 0.5, 1.5);
  }
  if (!p.meta || (a.kind === 'rondine' && p.qui)) {
    if (w.time - c.t >= (sazio ? 2.4 : 1) || !c.scelta) {
      tutte = [];
      pensaPosto(w, a, c, p, porta, sazio);
      if (sazio) pensaOzio(w, a, c, p);
      if (a.kind === 'pettirosso') {
        const chi = intruso(w, a, c);
        if (chi) {
          const vince = clamp(0.5 + 0.9 * (forza(a) - forza(chi)) + 0.15, 0.05, 0.95);
          pesa(a, 'scacciare l’intruso', chi.x, chi.y, (0.3 * vince - 0.1 * (1 - vince)) * a.genes.bold - 0.12 * (1 - a.energy), vince, 1 - vince, `lo fa andar via ${suCento(vince)} su 100`);
        }
      }
      const s = decide(w, c);
      if (s?.nome === 'scacciare l’intruso') {
        c.traccia = null;
        a.state = SCACCIA;
        a.stay = 5;
        saluta(w, a, p);
        p.meta = null;
        return;
      }
      if (s?.meta) {
        const qui = p.qui && dist(p.qui.x - s.meta.x, p.qui.y - s.meta.y) < 1;
        if (qui) {
          // Stesso posto, altra cosa da fare.
          if (p.qui!.fa !== s.meta.fa) posa(w, a, p, s.meta);
        } else {
          saluta(w, a, p);
          a.perch = s.meta.albero;
          p.meta = s.meta;
        }
      }
    }
  }
  if (p.meta) vaiE(w, a, p, sazio);
  else if (p.qui) {
    a.state = p.qui.fa;
    a.moving = false;
    a.vel = 0;
    if (a.state === CANTA[a.kind]) p.canto = w.time;
    if (Math.abs(a.z - p.qui.z) > 0.05) a.z += (p.qui.z - a.z) * 0.3;
  } else a.state = sazio ? GUARDA : DEL[a.kind as Nome];

  if (sazio) return;
  // Bruchi dei rami, lombrichi, moscerini: il cibo che la simulazione non mostra.
  const { scraps } = VERT[a.kind];
  a.energy = Math.min(1, a.energy + scraps * r * DT * (a.energy < 0.5 ? 1 : 0.4));
  if (porta && w.rng.chance(scraps * r * DT * 4)) a.cargo = 0.5;
}

/** Petto in fuori e via dietro all'altro: chi perde se ne va. */
function scaccia(w: World, a: Uccelletto, c: Cervello, p: Penne): boolean {
  const b = intruso(w, a, c);
  a.stay -= DT;
  if (!b || a.stay <= 0) {
    a.state = 'esplora';
    c.scelta = null;
    c.traccia = null;
    return false;
  }
  c.traccia = { ...crede(b, 'vista'), name: b.name };
  if (w.go(a, b.x, b.y, b.z + 0.4, VERT.pettirosso.run) > 2) return true;
  const vince = w.rng.chance(clamp(0.5 + 0.9 * (forza(a) - forza(b)) + 0.15, 0.05, 0.95));
  const [su, giu] = vince ? [a, b] : [b, a];
  const h = Math.atan2(giu.y - su.y, giu.x - su.x);
  const q = penne(w, giu);
  q.qui = null;
  q.meta = { x: clamp(giu.x + Math.cos(h) * 55, 14, W - 14), y: clamp(giu.y + Math.sin(h) * 55, 14, H - 14), z: 0, albero: 0, fa: FOGLIE };
  giu.fear = Math.min(1, giu.fear + 0.15);
  giu.energy = Math.max(0.05, giu.energy - 0.01);
  giu.target = 0;
  if (giu !== a) cervello(giu).t = w.time;
  a.state = 'esplora';
  c.scelta = null;
  c.traccia = null;
  p.canto = -99;
  w.tell(a, vince ? `ha scacciato ${b.name} dal suo pezzo di bosco` : `voleva scacciare ${b.name}, ma ha avuto la peggio`);
  w.noteOnce('pettirosso-territorio', YEAR, `Due pettirossi si affrontano a petto in fuori: ${su.name} resta, ${giu.name} se ne va.`, 'nota');
  return true;
}

// ------------------------------------------------------------------ il cuculo e i nidi degli altri

/** Fin dove la femmina segue il viavai di chi ha un nido. */
const OCCHIO = 320;
const OSPITI = new Set<Beast>(['pettirosso', 'cinciallegra']);
/** Guarda chi va e chi viene: i nidi trafficati si scoprono presto, quelli quieti tardi o mai. */
function tieniDocchio(w: World, a: Uccelletto, p: Penne): void {
  if (!a.female || !mature(a) || !inStagione(w)) return;
  const r = OCCHIO * a.genes.sense;
  for (const d of w.fauna.dens) {
    if (!OSPITI.has(d.kind) || d.vuota) continue;
    const via = dist(d.x - a.x, d.y - a.y);
    if (via > r) continue;
    const s = p.nidi.find((n) => n.id === d.id);
    if (!s && !w.rng.chance((0.1 + 0.5 * d.odore) * (d.kind === 'pettirosso' ? 1 : 0.6) * (1.1 - via / r))) continue;
    const padrone = custode(w, d) !== undefined;
    if (s) Object.assign(s, { t: w.time, padrone });
    else {
      if (p.nidi.length > 11) p.nidi.sort((m, n) => n.t - m.t).pop();
      p.nidi.push({ id: d.id, x: d.x, y: d.y, t: w.time, padrone, no: 0 });
    }
  }
}
/** Il genitore che è sul nido, o lì accanto. */
function custode(w: World, d: Den): Animal | undefined {
  return w.fauna.others(d.kind).find((b) => b.home === d.id && !b.dead && mature(b) && dist(b.x - d.x, b.y - d.y) < 9);
}
/** Quanto spesso il padrone la caccia. Il petto barrato ricorda lo sparviero, e molti le lasciano il nido; una cincia dentro il suo buco si difende meglio. */
const respinge = (b: Animal): number => clamp((b.kind === 'cinciallegra' ? 0.36 : 0.24) * b.genes.bold, 0.08, 0.7);

/**
 * La femmina ha un uovo pronto: infilarsi adesso, aspettare che il padrone si allontani, cercare un altro nido o mangiare prima?
 * Restituisce il nido quando è dentro e può deporre. `uova` dice se lì c'è una covata fresca: lo vede solo da vicino.
 */
export function spiaNidi(w: World, a: Uccelletto, uova: (d: Den) => Animal | undefined): { den: Den; visto: boolean } | null {
  const c = cervello(a);
  const p = penne(w, a);
  const { fauna } = w;
  if ((w.tick + a.id) % 10 === 0) tieniDocchio(w, a, p);
  const buono = (d: Den | undefined): d is Den => !!d && !d.vuota && !!uova(d) && !fauna.young(d.id).some((k) => k.of === 'cuculo' || k.kind === 'cuculo');
  let d = a.crush ? fauna.den(a.crush) : undefined;
  if (a.crush && !buono(d)) {
    a.crush = 0;
    d = undefined;
  }
  if (a.state === ALLONTANATA) {
    a.timer -= DT;
    w.go(a, a.tx, a.ty, 16, VERT.cuculo.run);
    if (a.timer > 0) return null;
    a.state = SPIA;
  }
  if (w.time < p.mangia) {
    uccelletto(w, a, false);
    return null;
  }
  if (w.time - c.t > 0.7 || !c.scelta || !/nid[oi]|padrone/.test(c.scelta.nome) || (!a.crush && !c.scelta.nome.startsWith('cercare'))) {
    tutte = [];
    for (const n of p.nidi) {
      if (w.time < n.no) continue;
      const o = fauna.den(n.id);
      const via = dist(n.x - a.x, n.y - a.y);
      // Da lontano va a memoria: sa che lì stavano per deporre. Da vicino vede com'è davvero.
      if (!o || (via < OCCHIO * 1.6 ? !buono(o) : w.time - n.t > 60 || !buono(o))) continue;
      const e = uova(o)!;
      const resta_ = (0.88 - e.load) * EGGS[o.kind as keyof typeof EGGS].time - via / 32;
      if (resta_ < 0) continue;
      const vede = via < 45;
      const b = vede ? custode(w, o) : undefined;
      // Se non lo vede, si fida di com'era l'ultima volta, sempre meno.
      const cE = vede ? (b ? 1 : 0) : 0.55 + (n.padrone ? 0.35 : -0.35) * Math.exp(-(w.time - n.t) / 12);
      const ce = clamp(cE, 0, 1);
      const respinto = ce * (b ? respinge(b) : 0.4);
      const gusto = o.kind === 'pettirosso' ? 1 : 0.62;
      const chi = o.kind === 'pettirosso' ? 'del pettirosso' : 'della cinciallegra';
      const meta: Meta = { x: o.x, y: o.y, z: o.z, albero: o.id, fa: 'entra' };
      const entra = (1 - respinto) * gusto * 0.5 - respinto * 0.08;
      pesa(a, `infilarsi nel nido ${chi}`, o.x, o.y, entra - 0.0006 * via, 1 - respinto, respinto, ce > 0.6 ? `il padrone c’è: la scaccia ${suCento(respinto)} su 100` : 'crede che il padrone sia via', meta);
      // Se poi non esce, le resta da tentare lo stesso, e avrà perso tempo. Ogni secondo che passa le uova invecchiano, ma chi cova prima o poi ha fame.
      const pazienza = p.attesa && w.time - p.attesa < 40 ? Math.exp(-(w.time - p.attesa) / 3) : 1;
      const esce = (1 - Math.exp(-Math.max(0, resta_ - 2) / 32)) * pazienza;
      if (ce > 0.3) pesa(a, `aspettare che il padrone ${chi} si allontani`, o.x, o.y, (1 - esce) * (entra - 0.02 - 0.08 * (1 - pazienza)) + esce * 0.46 * gusto - 0.0006 * via, esce, 0, `esce in tempo ${suCento(esce)} su 100`, { ...meta, fa: 'aspetta' });
    }
    pesa(a, 'cercare altri nidi', a.x, a.y, 0.03 + 0.09 * Math.exp(-p.nidi.length / 4), 0.3, 0, `ne conosce ${p.nidi.length}`);
    pesa(a, 'mangiare, prima', a.x, a.y, 0.5 * clamp((0.62 - a.energy) * 2.4, 0, 1), 1, 0, 'a stomaco vuoto non si fa niente');
    const s = decide(w, c)!;
    a.crush = s.meta?.albero ?? 0;
    d = a.crush ? fauna.den(a.crush) : undefined;
  }
  const nome = c.scelta!.nome;
  if (!d) {
    if (nome.startsWith('mangiare')) {
      // Il conto lo riprende chi cerca da mangiare; tra poco ci ripensa.
      p.mangia = w.time + 4;
      return null;
    }
    cerca(w, a, p);
    return null;
  }
  // La pazienza è una sola: passare a spiare un altro nido non la fa ricominciare. Torna dopo un tentativo, o dopo un po’.
  if (nome.startsWith('aspettare') && (!p.attesa || w.time - p.attesa > 40)) p.attesa = w.time;
  p.t = w.time;
  p.qui = p.meta = null;
  const via = dist(d.x - a.x, d.y - a.y);
  const padrone = via < 40 ? custode(w, d) : undefined;
  if (padrone) c.traccia = { ...crede(padrone, 'vista'), name: padrone.name };
  else c.traccia = null;
  if (via < 40) w.scene(`uovo-${a.id}`, 8, `La femmina di cuculo ${a.name} si avvicina al nido di ${VERT[d.kind].article}`, a);
  if (nome.startsWith('aspettare')) {
    a.state = SPIA;
    // Si ferma su un ramo a qualche passo, nascosta, e non perde di vista il nido.
    const h = a.id * 1.7;
    const [x, y] = [d.x + Math.cos(h) * 15, d.y + Math.sin(h) * 13];
    if (fauna.move(a, x, y, 14, dist(x - a.x, y - a.y) > 40 ? 32 : VERT.cuculo.walk) < 1) {
      a.moving = false;
      a.dir = Math.atan2(d.y - a.y, d.x - a.x);
    }
    return null;
  }
  a.state = 'spia un nido';
  // Quando è il momento arriva in volo diretto.
  if (fauna.move(a, d.x, d.y, d.z, via > 40 ? 32 : VERT.cuculo.walk) > 1) return null;
  const b = custode(w, d);
  if (b && w.rng.chance(respinge(b))) {
    fauna.cuckoo.chased = (fauna.cuckoo.chased ?? 0) + 1;
    a.crush = 0;
    a.fear = Math.min(1, a.fear + 0.3);
    a.state = ALLONTANATA;
    a.timer = 3;
    const h = Math.atan2(a.y - b.y, a.x - b.x) + w.rng.gauss();
    [a.tx, a.ty] = [clamp(a.x + Math.cos(h) * 50, 14, W - 14), clamp(a.y + Math.sin(h) * 50, 14, H - 14)];
    const n = p.nidi.find((q) => q.id === d!.id);
    if (n) Object.assign(n, { no: w.time + 6, padrone: true, t: w.time });
    c.scelta = null;
    p.attesa = 0;
    w.tell(a, `è stata scacciata dal nido di ${b.name}`);
    w.tell(b, 'ha scacciato un cuculo dal suo nido');
    w.noteOnce('cuculo-scacciato', YEAR, `${b.name}, ${VERT[d.kind].article}, ha sorpreso la femmina di cuculo ${a.name} accanto al nido e l’ha cacciata a beccate.`, 'nota', b);
    return null;
  }
  c.scelta = null;
  c.traccia = null;
  p.attesa = 0;
  return { den: d, visto: !!b };
}
const ALLONTANATA = 'scappa dal padrone del nido';
/** Non conosce nidi buoni: cambia albero, sempre più in là, e guarda. */
function cerca(w: World, a: Uccelletto, p: Penne): void {
  p.t = w.time;
  a.state = SPIA;
  if (!p.meta) {
    a.stay -= DT;
    if (a.stay > 0) {
      a.moving = false;
      return;
    }
    // Torna dove ne ricorda uno, oppure va dove non è ancora stata.
    const h = a.dir + 0.8 * w.rng.gauss();
    const n = p.nidi.length && w.rng.chance(0.5) ? w.rng.pick(p.nidi) : undefined;
    const [x, y] = n ? [n.x, n.y] : [a.x + Math.cos(h) * 110, a.y + Math.sin(h) * 110];
    const t = w.inside(x, y, 20) ? w.nearestTree(x, y, 70) : undefined;
    if (!t) {
      a.dir += 1.4;
      return;
    }
    const [u, v, z] = ramo(a, t);
    p.meta = { x: u, y: v, z, albero: t.id, fa: SPIA };
  }
  if (w.go(a, p.meta.x, p.meta.y, Math.max(ALTE, p.meta.z), VERT.cuculo.run * 1.4) < 1) {
    a.perch = p.meta.albero;
    a.moving = false;
    p.meta = null;
    a.stay = 2.5;
  }
}

// ------------------------------------------------------------------ per chi guarda

type Segno = { gruppo: 'dentro' | 'simili' | 'altri' | 'luogo'; nome: string; forza: number; zona: 'moto' | 'udito' | 'vista' | 'fame' | 'memoria' | 'paura' };
/** Cosa arriva a uno di loro e a nessun altro. Solo lettura. */
export function stimoliUccelletti(w: World, a: Animal): Segno[] {
  const out: Segno[] = [];
  const p = a.cervello?.penne;
  if (!p || w.time - p.t > 2) return out;
  const di = (gruppo: Segno['gruppo'], nome: string, forza: number, zona: Segno['zona']): void => void out.push({ gruppo, nome, forza: clamp(forza, 0, 1), zona });
  if (p.ape) di('dentro', 'un pungiglione nel becco', 0.9, 'paura');
  if (p.nemico) di('altri', 'qualcuno vicino ai piccoli', 1, 'paura');
  if (p.qui && !CANTA[a.kind]?.startsWith(a.state)) {
    const r = p.resa / 1.6;
    const posto = { cinciallegra: 'questo ramo', pettirosso: 'questa terra', rondine: 'quest’aria', cuculo: 'questo albero', gruccione: 'questo posatoio' }[a.kind as Nome];
    di('luogo', r > 0.55 ? `${posto} rende` : r > 0.25 ? `${posto} rende poco` : `${posto} è quasi vuot${a.kind === 'rondine' || a.kind === 'pettirosso' ? 'a' : 'o'}`, 0.25 + 0.7 * Math.abs(r - 0.4), 'fame');
  }
  if (p.visti.length) di('luogo', `${p.visti.length === 1 ? 'un posto già frugato' : `${p.visti.length} posti già frugati`}`, 0.15 + 0.08 * p.visti.length, 'memoria');
  const canta = CANTA[a.kind];
  if (canta) {
    let top = 90;
    for (const b of w.fauna.others(a.kind as Beast)) if (b !== a && !b.dead && b.state === canta) top = Math.min(top, dist(b.x - a.x, b.y - a.y));
    if (top < 90) di('simili', 'un vicino che canta', 1.1 - top / 90, 'udito');
  }
  if (a.kind === 'cuculo' && a.female && p.nidi.length) di('altri', p.nidi.length === 1 ? 'un nido che tiene d’occhio' : `${p.nidi.length} nidi che tiene d’occhio`, 0.3 + 0.06 * p.nidi.length, 'memoria');
  return out;
}
/** Cosa crede, a parole. */
export function credono(a: Animal): string {
  const c = a.cervello;
  const p = c?.penne;
  if (!c || !p) return '';
  if (p.ape) return `Ha ${NOMI[p.ape.kind] ?? 'un’ape'} nel becco, ed è ancora ${p.ape.kind === 'vespa' ? 'armato' : 'armata'}.`;
  const t = c.traccia;
  if (t) {
    const d = Math.max(1, Math.round(dist(t.x - a.x, t.y - a.y)));
    const corre = dist(t.vx, t.vy) > 1.5;
    return `Vede ${t.name} a ${d === 1 ? 'un passo' : `${d} passi`}${a.target === t.id && corre ? ', e mira a dove sarà' : ''}.`;
  }
  if (!p.qui) return '';
  const q = (v: number): string => (v > 0.95 ? 'molto' : v > 0.55 ? 'abbastanza' : v > 0.25 ? 'poco' : 'quasi niente');
  return `Qui crede di trovare ancora ${q(p.resa / 1.3)}.`;
}
/** Cosa ha imparato. */
export function sanno(a: Animal): string {
  const p = a.cervello?.penne;
  if (!p) return '';
  const s = p.solito;
  const vita = s > 1.12 ? 'Di questi tempi trova più del solito: cambia posto volentieri.' : s < 0.85 ? 'Sono giorni magri: si accontenta di quello che ha sotto.' : '';
  const nidi = a.kind === 'cuculo' && a.female && p.nidi.length ? `Tiene d’occhio ${p.nidi.length === 1 ? 'un nido' : `${p.nidi.length} nidi`}.` : '';
  return [vita, nidi].filter(Boolean).join(' ');
}
/** Le strade di chi vola si disegnano nell'aria: un arco da dov'è a dove andrebbe. Serve solo a chi guarda, e si calcola solo allora. */
export function conArco(a: Animal): Idea[] {
  return (a.cervello?.idee ?? []).map((i) => {
    const d = dist(i.x - a.x, i.y - a.y);
    if (d < 1) return i;
    const z1 = i.quota ?? 0;
    const gobba = Math.min(5, d * 0.12);
    return { ...i, via: [0, 0.2, 0.4, 0.6, 0.8, 1].map((k): [number, number, number] => [a.x + (i.x - a.x) * k, a.y + (i.y - a.y) * k, a.z + (z1 - a.z) * k + gobba * Math.sin(Math.PI * k)]) };
  });
}
