import type { Becco } from './cervelli/corvo-cicogna-picchio.ts';
import type { Sonar } from './cervelli/pipistrello.ts';
import type { Ali } from './cervelli/rapaci.ts';
import type { Penne } from './cervelli/uccelletti.ts';
import { GAMBE } from './passo.ts';
import type { Menu } from './cervelli/volpe-orso.ts';
import { WIND } from './paura.ts';
import { VERT, type Beast, type Kind } from './species.ts';
import type { Animal, World } from './world.ts';

/**
 * Il cervello di chi insegue e di chi scappa.
 *
 * Nessuna mossa è scritta in anticipo. Un animale sa quello che i sensi gli hanno detto, e di chi non vede più gli resta solo un'idea
 * che invecchia. Prova in testa tante strade, ognuna con la sua direzione e il suo sforzo; per ognuna immagina come andrà a finire,
 * con il corpo che sa di avere e con quello che si aspetta dall'altro; poi segue quella che gli conviene di più, e ci ripensa poco dopo.
 * «Si avvicina di soppiatto» o «taglia la strada» sono i nomi che diamo a ciò che ha scelto, non ordini.
 */
export type Senso = 'vista' | 'olfatto' | 'udito' | 'branco';

/** Dove crede che sia l'altro. */
export interface Traccia {
  id: number;
  kind: Kind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Quanto ci conta, 0..1: scende da quando non lo percepisce più. */
  sicuro: number;
  come: Senso;
  /** Da quanti secondi lo vede correre: si starà stancando. */
  corre: number;
  /** Per chi la segue a orecchio: di quanti passi può sbagliare. */
  raggio?: number;
}
/** Una strada provata in testa. */
export interface Idea {
  nome: string;
  verso: number;
  /** Quanto forte, 0..1 della sua corsa più veloce. */
  passo: number;
  /** Dove porta, da qui a poco. */
  x: number;
  y: number;
  /** Quanto conviene, tutto compreso. */
  vale: number;
  /** Per chi caccia: probabilità di prenderla. Per chi scappa: di cavarsela. */
  riesce: number;
  /** Energia che gli costerebbe. */
  costo: number;
  rischio: number;
  /** Pancia a terra: ha senso solo se è già coperto, o a pochi passi. */
  basso?: boolean;
  /** Cosa si aspetta, a parole, quando non si tratta di prendere qualcuno o di cavarsela. */
  dice?: string;
  /** Per chi vola: il percorso immaginato, con la quota da terra; quella che vuole tenere; se prima deve salire; l'albero su cui andrebbe. */
  via?: [number, number, number][];
  quota?: number;
  sale?: boolean;
  albero?: number;
  /** Avvisa anche i suoi: li salva, ma si fa notare. */
  segnala?: boolean;
}
/** Com'è andata con una specie: insegna quanto è difficile, e da quanto lontano si accorge di lui. */
export interface Prova {
  si: number;
  no: number;
  allarme: number;
}
export interface Cervello {
  /** Quando ci ha pensato l'ultima volta. */
  t: number;
  traccia: Traccia | null;
  /** Le strade migliori, una per nome, dalla più conveniente. */
  idee: Idea[];
  scelta: Idea | null;
  /** Il corpo come lo conosce lui: quanto crede di correre rispetto a un adulto tipico. Lo impara correndo. */
  corsa: number;
  prove: Partial<Record<Kind, Prova>>;
  /** A chi ha appena rinunciato, e fino a quando non ci ripensa. */
  no: number;
  finoA: number;
  /** Per gli insetti: il posto che sente suo e quanto gli rende, dove sta andando, il calore dei muscoli, fino a quando non corteggia. */
  casaX?: number;
  casaY?: number;
  resa?: number;
  giroX?: number;
  giroY?: number;
  caldo?: number;
  nonAma?: number;
  /** A sangue freddo: quando il corpo ha misurato il caldo l'ultima volta; per la vipera quanto veleno ha e chi ha appena morso. */
  scaldato?: number;
  veleno?: number;
  /** È scappato davvero, non solo rimasto fermo: se nessuno lo prende, l'ha scampata. */
  scappa?: boolean;
  morsa?: { id: number; kind: Kind; name: string; x: number; y: number; da: number; cade: number; basta: boolean; morta: boolean; persa: boolean };
  /** Volpe e orso: cosa c'è da mangiare e chi li minaccia. */
  menu?: Menu;
  /** Solo per chi caccia dall'aria: vedi cervelli/rapaci.ts. */
  ali?: Ali;
  /** Corvo, cicogna e picchio: i posti provati, chi li minaccia, cosa hanno scelto. */
  becco?: Becco;
  /** Per gli uccelli piccoli: vedi cervelli/uccelletti.ts. */
  penne?: Penne;
  /** Solo per il pipistrello: gli echi che ha in testa. */
  sonar?: Sonar;
  /** Per chi pascola: quando ha guardato intorno l'ultima volta, e fino a quando tiene la testa alta. */
  visto?: number;
  guarda?: number;
}
export const vergine = (): Cervello => ({ t: -9, traccia: null, idee: [], scelta: null, corsa: 1, prove: {}, no: 0, finoA: 0 });
export const cervello = (a: Animal): Cervello => (a.cervello ??= vergine());

/** Chi decide così, per ora. */
export const PENSA = new Set<Kind>(['lupo', 'lepre', 'volpe', 'orso', 'aquila', 'allocco', 'capriolo', 'camoscio', 'cinghiale']);

export const LASCIA = 'lascia perdere';
export const ASPETTA = 'aspetta e la tiene d’occhio';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// ------------------------------------------------------------------ il corpo

/** Fin qui si va col fiato che si ha: oltre, si spende. */
const SOGLIA = 0.5;
/** Quanto fiato cambia in un secondo a quello sforzo: positivo se si riprende. */
export function respiro(kind: Kind, passo: number): number {
  if (passo <= SOGLIA) return (1 - passo * 1.5) / 26;
  return -(((passo - SOGLIA) / (1 - SOGLIA)) ** 1.6) / (WIND[kind as Beast] ?? 16);
}
/** Quanto si può ancora spingere con quel fiato, 0..1. */
export const fiatone = (fiato: number): number => 0.6 + 0.4 * Math.min(1, fiato * 2.5);
/** Energia bruciata in un secondo oltre a quella di stare al mondo. */
export const brucia = (passo: number): number => (passo * passo) / 420;

/** Il corpo spiegato a sé stesso: quanto crede di correre adesso. */
export const credeDiCorrere = (a: Animal): number => VERT[a.kind as Beast].run * cervello(a).corsa;

/** Correndo a tutta scopre quanto va davvero: un malato, uno zoppo, uno nella neve lo sente e ne tiene conto. */
export function sente(a: Animal, passo: number): void {
  const c = cervello(a);
  const chiede = VERT[a.kind as Beast].run * Math.min(passo, fiatone(a.breath));
  if (passo > 0.7 && a.vel > 0) c.corsa += 0.003 * (clamp(a.vel / chiede, 0.6, 1.3) - c.corsa);
}

// ------------------------------------------------------------------ ciò che crede

/** L'ha percepito: l'idea torna fresca. Il naso dice dove, ma non con precisione. */
export function percepisce(w: World, a: Animal, b: Animal, come: Senso, dt: number): Traccia {
  const c = cervello(a);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const vago = come === 'vista' ? 0 : d * (come === 'olfatto' ? 0.1 : 0.05);
  const t: Traccia = c.traccia?.id === b.id ? c.traccia : { id: b.id, kind: b.kind, name: b.name, x: b.x, y: b.y, vx: 0, vy: 0, sicuro: 0, come, corre: 0 };
  t.x = b.x + (vago ? w.rng.gauss() * vago : 0);
  t.y = b.y + (vago ? w.rng.gauss() * vago : 0);
  const v = b.moving ? Math.hypot(b.x - b.px, b.y - b.py) / 0.1 : 0;
  t.vx = Math.cos(b.dir) * v;
  t.vy = Math.sin(b.dir) * v;
  t.kind = b.kind;
  t.come = come;
  t.sicuro = come === 'vista' ? 1 : Math.max(t.sicuro * 0.9, 0.7);
  t.corre = v > 9 ? t.corre + dt : Math.max(0, t.corre - dt * 0.7);
  c.traccia = t;
  return t;
}
/** Non lo percepisce più: se lo immagina andare avanti, e ne è sempre meno sicuro. */
export function immagina(t: Traccia, dt: number): void {
  t.x += t.vx * dt;
  t.y += t.vy * dt;
  const f = Math.exp(-dt / 3);
  t.vx *= f;
  t.vy *= f;
  t.sicuro *= Math.exp(-dt / 5);
}

// ------------------------------------------------------------------ chi caccia

/** Cosa si aspetta da una preda chi non ne ha ancora provata una. */
export interface Attesa {
  /** Probabilità di chiudere i denti, una volta addosso. */
  presa: number;
  /** Quanto vale come pasto, 0..1. */
  pasto: number;
  /** Da quanto lontano di solito si accorge. */
  allarme: number;
  /** Quanto può far male, 0..1. */
  arma: number;
  /** Dopo quanta strada è in salvo: la tana, il tronco, la parete. */
  scampo: number;
}
export interface Compagno {
  x: number;
  y: number;
}
/** Le direzioni provate, rispetto alla preda, e gli sforzi. */
const VIE = [0, 0.45, -0.45, 0.95, -0.95, 1.5, -1.5];
const SFORZI = [0, 0.28, 0.6, 0.8, 1];
/** Quanto avanti si immagina, e a che passi. */
/** Una preda cede quando le manca il fiato: chi guarda meno lontano di così si arrende sempre troppo presto. */
const ORIZZONTE = 54;
const TIC = 0.75;
/** Per quanto tiene la direzione che prova, prima di pensare di nuovo alla preda. */
const TRATTO = 2.5;
/** Da qui in giù, chi si è avvicinato non visto scatta. */
const BALZO = 13;

/** L'esperienza corregge ciò che ci si aspetta. */
export function sperata(c: Cervello, kind: Kind, presa: number): number {
  const p = c.prove[kind];
  return p ? (presa * 8 + p.si) / (8 + p.si + p.no) : presa;
}

/** Come finirebbe, prendendo quella strada a quello sforzo. Restituisce quanto le arriva vicino, dopo quanto, e cosa gli costa. */
function insegui(a: Animal, t: Traccia, corsa: number, verso: number, passo: number, coperto: boolean, allarme: number, scampo: number, branco: readonly Compagno[]): { vicino: number; tempo: number; costo: number; fiato: number } {
  let [x, y, fiato] = [a.x, a.y, a.breath];
  let [px, py] = [t.x, t.y];
  const kind = t.kind as Beast;
  const vento = WIND[kind] ?? 16;
  let suo = clamp(1 - t.corre / vento, 0, 1);
  // La salita e i tronchi che rallentano lui rallentano anche lei; e quando l'ha vista correre un po', sa quanto corre.
  const ritmo = Math.min(1, 0.35 + 0.65 * cervello(a).corsa);
  const vista = Math.hypot(t.vx, t.vy) / VERT[kind].run;
  const lei = VERT[kind].run * (t.corre > 2 && vista > 0.6 ? (ritmo + Math.min(1, vista)) / 2 : ritmo);
  // Chi già la insegue non può raccontarsi che scatterà dopo: quello sforzo è quello che terrà.
  const gia = t.corre > 0.4 && Math.hypot(t.vx, t.vy) > 6;
  let fugge = gia;
  // Chi striscia al coperto si lascia sentire tardi, chi ci trotta spezza rami; chi corre in vista si annuncia da lontano.
  const nota = allarme * (coperto ? (passo < 0.4 ? 0.4 : 0.75) : 1) * (passo < 0.05 ? 0.35 : passo < 0.4 ? (coperto || Math.hypot(px - x, py - y) < 32 ? 0.7 : 0.95) : passo < 0.7 ? 1 : 1.25);
  const soci = branco.map((b) => ({ x: b.x, y: b.y }));
  let vicino = Infinity;
  let costo = 0;
  let corsaSua = 0;
  for (let s = 0; s < ORIZZONTE; s += TIC) {
    const [dx, dy] = [px - x, py - y];
    const d = Math.hypot(dx, dy);
    if (d < vicino) vicino = d;
    if (d < 1.6) return { vicino: 0, tempo: s, costo, fiato };
    if (!fugge && d < nota) fugge = true;
    const spinta = d < BALZO && passo ? 1 : fugge && !gia ? 1 : passo;
    const v = corsa * Math.min(spinta, fiatone(fiato)) * TIC;
    const h = s < TRATTO && d > 6 ? verso : Math.atan2(dy, dx);
    const m = Math.min(v, d);
    x += Math.cos(h) * m;
    y += Math.sin(h) * m;
    fiato = clamp(fiato + respiro(a.kind, spinta) * TIC, 0, 1);
    costo += brucia(spinta) * TIC;
    if (!fugge) continue;
    // Scappa da tutti insieme, più da chi è più vicino: se qualcuno le sta davanti, la strada si chiude.
    let [fx, fy] = [0, 0];
    const fugaDa = (qx: number, qy: number): void => {
      const [ux, uy] = [px - qx, py - qy];
      const q = ux * ux + uy * uy + 4;
      fx += ux / q;
      fy += uy / q;
    };
    fugaDa(x, y);
    for (const b of soci) {
      const [bx, by] = [px - b.x, py - b.y];
      const bd = Math.hypot(bx, by) || 1;
      const bv = Math.min(corsa * 0.9 * TIC, bd);
      b.x += (bx / bd) * bv;
      b.y += (by / bd) * bv;
      if (bd < 1.6) return { vicino: 0, tempo: s, costo, fiato };
      fugaDa(b.x, b.y);
    }
    const f = Math.hypot(fx, fy) || 1;
    const pv = lei * (0.62 + 0.38 * Math.min(1, suo * 2.2)) * TIC;
    suo = Math.max(0, suo - TIC / vento);
    px += (fx / f) * pv;
    py += (fy / f) * pv;
    // Chi le era già addosso non si ferma dov'era lei: usa il resto del passo per starle dietro.
    const resto = v - m;
    if (resto > 0) {
      const [rx, ry] = [px - x, py - y];
      const q = Math.hypot(rx, ry);
      if (q - resto < 1.6) return { vicino: 0, tempo: s, costo, fiato };
      x += (rx / q) * resto;
      y += (ry / q) * resto;
    }
    corsaSua += pv;
    if (corsaSua > scampo) break;
  }
  return { vicino, tempo: ORIZZONTE, costo, fiato };
}

const nomeCaccia = (passo: number, via: number, fugge: boolean, coperto: boolean): string =>
  passo < 0.05 ? 'aspettare fermo'
    : Math.abs(via) > 0.7 ? (passo < 0.4 ? 'girarle attorno piano' : fugge ? 'tagliarle la strada' : 'aggirarla')
      : passo < 0.4 ? (coperto ? 'strisciare al coperto' : 'avvicinarsi piano') : passo < 0.7 ? 'accorciare al trotto' : passo < 0.9 ? 'inseguire risparmiando fiato' : 'scattare a tutta';

/**
 * Chi caccia ci pensa su. `coperto` dice se, da un punto, la preda lo vedrebbe; `passa` se ci si può andare.
 * Restituisce la strada scelta, o `null` se non ne vale la pena.
 */
export function progetta(w: World, a: Animal, sa: Attesa, branco: readonly Compagno[], coperto: (x: number, y: number) => boolean, passa: (x: number, y: number) => boolean): Idea | null {
  const c = cervello(a);
  const t = c.traccia!;
  const corsa = credeDiCorrere(a);
  const allarme = c.prove[t.kind]?.allarme ?? sa.allarme;
  const presa = Math.min(0.95, sperata(c, t.kind, sa.presa) + 0.12 * branco.length);
  const fame = 1 - a.energy;
  const d0 = Math.hypot(t.x - a.x, t.y - a.y);
  const verso = Math.atan2(t.y - a.y, t.x - a.x);
  const fugge = t.corre > 0.4;
  // Chi è allo stremo rischia e insiste: un pasto vale molto più del fiato.
  const premio = sa.pasto * (0.25 + 1.1 * fame + 1.6 * Math.max(0, fame - 0.3)) * (0.35 + 0.65 * t.sicuro);
  // Chi è solo, o già ferito, rischia di più contro chi si sa difendere.
  const pericolo = (sa.arma * (1 + 2 * a.ferite)) / (1 + branco.length);
  const idee = new Map<string, Idea>();
  let meglio: Idea | null = null;
  const qui = coperto(a.x, a.y);
  for (const via of VIE) {
    const h = verso + via;
    const lungo = Math.min(22, Math.max(6, d0 * 0.5));
    const [x, y] = [a.x + Math.cos(h) * lungo, a.y + Math.sin(h) * lungo];
    if (via && !passa(x, y)) continue;
    const nascosto = !fugge && (via ? coperto(x, y) : qui && coperto(x, y));
    for (const passo of SFORZI) {
      if (!passo && via) continue;
      const e = insegui(a, t, corsa, h, passo, nascosto, allarme, sa.scampo, branco);
      // Più ci vuole, più cose possono andare storte; e chi aspetta fermo lascia fare al caso.
      const riesce = presa * (e.vicino < 1 ? 1 : 0.4 * Math.exp(-e.vicino / 8)) * Math.exp(-(e.tempo + (passo ? 0 : 8)) / 55);
      // Se va male smette prima di sfinirsi: paga solo una parte di quella corsa.
      const costo = e.costo * (e.vicino < 1 ? 1 : 0.45) + 0.06 * Math.max(0, a.breath - e.fiato);
      const rischio = pericolo * riesce;
      let vale = riesce * premio - costo * 1.2 - rischio * 0.6;
      // Cambiare idea a ogni passo stanca e confonde: ciò che sta già facendo parte in vantaggio, di più per i tenaci.
      if (c.scelta && Math.abs(giro(c.scelta.verso - h)) < 0.35 && Math.abs(c.scelta.passo - passo) < 0.1) vale += 0.02 * a.genes.firm;
      const nome = nomeCaccia(passo, via, fugge, nascosto);
      const idea: Idea = { nome, verso: h, passo, x: a.x + Math.cos(h) * lungo, y: a.y + Math.sin(h) * lungo, vale, riesce, costo, rischio, basso: passo < 0.4 && !fugge && (qui || d0 < 32) };
      const p = idee.get(nome);
      if (!p || p.vale < vale) idee.set(nome, idea);
      if (!meglio || meglio.vale < vale) meglio = idea;
    }
  }
  // Rinunciare è una strada come le altre: vale il fiato che si risparmia. Chi è tenace la prende più tardi.
  const basta: Idea = { nome: LASCIA, verso, passo: 0, x: a.x, y: a.y, vale: (0.02 + 0.05 * (1 - a.breath)) / a.genes.firm, riesce: 0, costo: 0, rischio: 0 };
  c.t = w.time;
  c.idee = [...idee.values(), basta].sort((p, q) => q.vale - p.vale).slice(0, 5);
  if (!meglio || basta.vale >= meglio.vale) {
    c.scelta = basta;
    return null;
  }
  c.scelta = meglio;
  return meglio;
}

// ------------------------------------------------------------------ chi scappa

/** Le direzioni provate da chi scappa, rispetto alla più lontana dal pericolo. */
const FUGHE = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6];
export const NONFUGGE = 'continuare';
/** Quanto vale la pelle, rispetto a un pasto. */
const PELLE = 2.2;

export interface Riparo {
  /** Quanto nasconde quel posto, 0..1. */
  folto: (x: number, y: number) => number;
  passa: (x: number, y: number) => boolean;
  /** Quanto gli fa paura quel posto, da ciò che ricorda. */
  teme: (x: number, y: number) => number;
}

/**
 * Se partisse adesso in quella direzione, quanto resterebbe tra loro? I corpi hanno peso: chi insegue forte non sa girare stretto,
 * e a chi è più lento ma più agile conviene scartare all'ultimo. Nessuno gli ha insegnato lo zigzag: lo trova provando.
 */
function scampa(a: Animal, t: Traccia, corsa: number, verso: number, passo: number, attesa: number): { vicino: number; resta: number; regge: number; costo: number; x: number; y: number } {
  const suo = VERT[t.kind as Beast];
  const [g, gs] = [GAMBE[a.kind as Beast], GAMBE[t.kind as Beast]];
  const [presa, scatto] = [g?.presa ?? 60, g?.scatto ?? 30];
  const [presaSua, scattoSuo] = [gs?.presa ?? 60, gs?.scatto ?? 30];
  const d0 = Math.hypot(a.x - t.x, a.y - t.y);
  const dt = d0 < 16 ? 0.12 : 0.3;
  let [x, y, v, h, fiato] = [a.x, a.y, a.vel, a.dir, a.breath];
  let [px, py] = [t.x, t.y];
  let pv = Math.hypot(t.vx, t.vy);
  let ph = pv > 1 ? Math.atan2(t.vy, t.vx) : Math.atan2(a.y - t.y, a.x - t.x);
  let vicino = d0;
  let costo = 0;
  let parte = attesa <= 0;
  let suoFiato = 1;
  for (let i = 0; i < 26; i++) {
    const d = Math.hypot(x - px, y - py);
    if (d < vicino) vicino = d;
    if (d < 1.4) return { vicino: 0, resta: 0, regge: i / 26, costo, x, y };
    parte ||= d < attesa;
    if (parte) {
      const spinta = attesa > 0 ? 1 : passo;
      // Dopo il primo scarto si corre via diritti.
      const meta = attesa > 0 || i * dt > 1.6 ? Math.atan2(y - py, x - px) : verso;
      const svolta = (presa / Math.max(7, v)) * dt;
      h += clamp(giro(meta - h), -svolta, svolta);
      v = Math.min(corsa * Math.min(spinta, 0.62 + 0.38 * Math.min(1, fiato * 2.2)), v + scatto * dt);
      fiato = clamp(fiato + respiro(a.kind, spinta) * dt, 0, 1);
      costo += brucia(spinta) * dt;
      x += Math.cos(h) * v * dt;
      y += Math.sin(h) * v * dt;
    }
    const svolta = (presaSua / Math.max(7, pv)) * dt;
    ph += clamp(giro(Math.atan2(y - py, x - px) - ph), -svolta, svolta);
    // Anche chi insegue si stanca, e lei lo sa: una volpe non regge quanto un lupo.
    suoFiato = Math.max(0, suoFiato - dt / (WIND[t.kind as Beast] ?? 16));
    pv = Math.min(suo.run * fiatone(suoFiato), pv + scattoSuo * dt);
    px += Math.cos(ph) * pv * dt;
    py += Math.sin(ph) * pv * dt;
  }
  return { vicino, resta: Math.hypot(x - px, y - py), regge: 1, costo, x, y };
}

const nomeFuga = (passo: number, via: number, d: number, folto: number): string =>
  passo < 0.5 ? 'allontanarsi piano' : d < 14 && Math.abs(via) > 0.8 ? 'scartare di lato' : folto > 0.42 ? 'correre verso il folto' : 'correre via';

/** Chi potrebbe essere mangiato ci pensa su. Restituisce sempre qualcosa: anche continuare a brucare è una scelta. */
export function decideFuga(w: World, a: Animal, r: Riparo, panico: number): Idea {
  const c = cervello(a);
  const t = c.traccia!;
  const corsa = credeDiCorrere(a);
  const d0 = Math.hypot(t.x - a.x, t.y - a.y);
  const via0 = Math.atan2(a.y - t.y, a.x - t.x);
  const v = Math.hypot(t.vx, t.vy);
  // Viene verso di me? Chi corre dritto qui mi ha visto; chi passa altrove, forse no.
  // Da lontano uno che cammina di qua è solo uno che cammina; uno che corre dritto qui fa paura da molto più in là.
  const conta = Math.exp(-Math.max(0, d0 - 16) / (v > 9 ? 75 : 26));
  const punta = (v > 1 ? Math.max(0, Math.cos(giro(Math.atan2(t.vy, t.vx) - via0))) ** 3 * Math.max(clamp(v / 8, 0.35, 1), Math.min(1, 1.5 * Math.exp(-d0 / 26))) : 0.15) * conta;
  const quiFolto = r.folto(a.x, a.y);
  const lontano = Math.exp(-d0 / 48);
  // A due passi non c'è più niente da nascondere, a meno che non passi oltre.
  const addosso = d0 < 9 && punta > 0.2 ? 1 : 0;
  const fame = 1 - a.energy;
  // Ognuno pesa il rischio a modo suo: gli audaci meno, chi si è spaventato da poco di più.
  const pelle = PELLE * (1.7 - 0.7 * a.genes.bold) * (1 + 0.5 * a.fear + 0.4 * panico) * t.sicuro * (v > 9 ? 1 : Math.exp(-Math.max(0, d0 - 45) / 45));
  const idee = new Map<string, Idea>();
  let meglio: Idea | undefined;
  const prova = (nome: string, verso: number, passo: number, e: ReturnType<typeof scampa>, notato: number, folto: number, perde: number): void => {
    // Preso, o quasi: conta quanto ci passa vicino e quanto resta tra loro alla fine.
    let preso = e.vicino < 1 ? 0.95 - 0.35 * e.regge : clamp(0.75 * Math.exp(-e.resta / 13) + 0.3 * Math.exp(-e.vicino / 3), 0, 0.75);
    // Nel folto chi insegue lo perde, se ci arriva con un po' di vantaggio.
    if (folto > 0.42 && e.vicino > 4) preso *= 0.45;
    const rischio = clamp(notato, 0, 1) * preso;
    let vale = 0.4 - rischio * pelle - e.costo * 3 - perde - 0.12 * r.teme(e.x, e.y);
    if (c.scelta && c.scelta.nome === nome && Math.abs(giro(c.scelta.verso - verso)) < 0.5) vale += 0.03 * a.genes.firm;
    const idea: Idea = { nome, verso, passo, x: e.x, y: e.y, vale, riesce: 1 - rischio, costo: e.costo, rischio };
    const p = idee.get(nome);
    if (!p || p.vale < vale) idee.set(nome, idea);
    if (!meglio || meglio.vale < vale) meglio = idea;
  };
  // Restare: chi bruca tiene la testa bassa e reagisce tardi, chi è immobile si nota poco ed è pronto.
  prova(NONFUGGE, a.dir, 0.25, scampa(a, t, corsa, via0, 1, 9), Math.max(punta, addosso, 0.6 * (1 - 0.6 * quiFolto) * lontano), quiFolto, d0 < 22 && v > 9 ? 0.4 : 0);
  prova('restare immobile', a.dir, 0, scampa(a, t, corsa, via0, 1, 7), Math.max(punta * (d0 < 22 && v > 9 ? 1 : 1 - 0.55 * quiFolto), addosso * (1 - 0.4 * quiFolto), 0.3 * (1 - 0.9 * quiFolto) * lontano), quiFolto, 0.02 + 0.1 * fame + (d0 < 9 ? 0.15 : 0));
  for (const via of FUGHE) {
    const h = via0 + via;
    const [cx, cy] = [Math.cos(h), Math.sin(h)];
    if (!r.passa(a.x + cx * 9, a.y + cy * 9) || !r.passa(a.x + cx * 20, a.y + cy * 20)) continue;
    const folto = Math.max(r.folto(a.x + cx * 16, a.y + cy * 16), 0.85 * r.folto(a.x + cx * 34, a.y + cy * 34));
    for (const passo of [0.4, 0.8, 1]) {
      if (passo < 1 && d0 < 14) continue;
      prova(nomeFuga(passo, via, d0, folto), h, passo, scampa(a, t, corsa, h, passo, 0), Math.max(punta, (0.45 + 0.5 * passo) * (1 - 0.6 * quiFolto) * lontano * 1.6), folto, 0.03 + 0.12 * fame);
    }
  }
  c.t = w.time;
  c.idee = [...idee.values()].sort((p, q) => q.vale - p.vale).slice(0, 5);
  return (c.scelta = meglio!);
}

/** Com'è finita: la prossima volta ne terrà conto. */
export function impara(a: Animal, kind: Kind, presa: boolean, allarme: number): void {
  const p = (cervello(a).prove[kind] ??= { si: 0, no: 0, allarme });
  if (presa) p.si++;
  else p.no++;
  // Una vita sola: ciò che è successo da tanto pesa meno.
  if (p.si + p.no > 16) {
    p.si *= 0.75;
    p.no *= 0.75;
  }
}
/** L'ha visto partire: ecco da quanto lontano si accorge. */
export function scoperto(a: Animal, kind: Kind, d: number, attesa: number): void {
  const p = (cervello(a).prove[kind] ??= { si: 0, no: 0, allarme: attesa });
  p.allarme += 0.3 * (clamp(d, 6, 110) - p.allarme);
}
