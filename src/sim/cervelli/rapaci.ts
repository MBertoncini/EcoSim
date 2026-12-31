import { LASCIA, cervello, immagina, impara, percepisce, scoperto, sperata, type Attesa, type Cervello, type Idea } from '../cervello.ts';
import { CATCH, FOES, MEAL, isBeast } from '../fauna.ts';
import { VERT, type Beast, type Kind } from '../species.ts';
import { H, W, DT, YEAR, dist, hidden, type Animal, type Tree, type World } from '../world.ts';
import { vivo } from '../mente.ts';

/**
 * Il cervello di chi caccia dall'aria.
 *
 * Chi corre immagina strade in piano; chi vola ne immagina anche la quota, perché la quota è ciò che ha da spendere. L'aquila la
 * guadagna gratis dove l'aria sale e la spende cadendo: sa che ogni attacco fallito va risalito, che sotto le chiome non si apre
 * un'ala di due metri, e che una marmotta adulta al nido non ce la porta intera. L'allocco di notte non vede quasi niente: di un
 * topo ha un fruscio, cioè un posto incerto, e deve scegliere se fidarsi, aspettare che si ripeta o andare ad ascoltarlo da più vicino.
 *
 * Il volo immaginato e quello vero sono lo stesso conto (`vola`): se si sbaglia, è perché la preda ha fatto altro.
 */
type Rapace = Animal & { kind: Beast };
export const RAPACI = new Set<Kind>(['aquila', 'allocco']);

/** Ciò che tiene a mente, in più degli altri, chi pensa anche in altezza. */
export interface Ali {
  /** L'ultima volta che ci ha pensato qualcuno: se è passato tanto, ha fatto altro nel frattempo. */
  t: number;
  /** Dove ha già guardato o ascoltato a vuoto, e quando. */
  visti: [number, number, number][];
  /** Dove sta andando, a che quota, e se per posarsi: per l'allocco è un albero. */
  meta: { x: number; y: number; z: number; posa: boolean; albero: number } | null;
  /** Da quando è su quel ramo, o su quella roccia. */
  daQui: number;
  /** La colonna d'aria attorno a cui sta salendo. */
  colonna: [number, number];
  /** Sta già cadendo sulla preda. */
  cade: boolean;
  /** Quanti fruscii ha messo insieme, e quando è stato l'ultimo. */
  colpi: number;
  sentito: number;
}
const nuoveAli = (t: number): Ali => ({ t, visti: [], meta: null, daQui: t, colonna: [0, 0], cade: false, colpi: 0, sentito: -99 });
const aliDi = (w: World, a: Animal): Ali => (cervello(a).ali ??= nuoveAli(w.time));

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export const PICCHIA = 'scende in picchiata';
export const PIOMBA = 'piomba in silenzio';
const VOLTEGGIA = 'volteggia sopra le cime';
const VEDETTA = 'scruta la valle da una roccia';
const ASCOLTA = 'ascolta il buio';
const TRA_ALBERI = 'vola tra gli alberi';
const MANCA = 'manca la preda';

// ------------------------------------------------------------------ l'aria e il volo

/**
 * Quanto l'aria sale in quel punto, 0..1. Il sole scalda la roccia e la terra nuda e l'aria se ne stacca a bolle, che si spostano piano;
 * sui pendii è il vento a salire. Sull'acqua, nel bosco, di notte e sotto la pioggia non sale quasi niente.
 */
export function corrente(w: World, x: number, y: number): number {
  const k = w.cell(x, y);
  const sole = w.light * clamp((w.temp + 4) / 16, 0.1, 1) * (w.rain > 0 ? 0.1 : 1) * (1 - 0.6 * w.nebbia);
  const nudo = Math.max(w.terra.arid[k], w.terra.rock[k]);
  const bolla = 0.5 + 0.5 * Math.sin(x / 29 + w.time * 0.021) * Math.sin(y / 25 - w.time * 0.017);
  const calda = w.isWater(x, y) ? 0 : 0.85 * sole * (0.35 + 0.65 * nudo) * (1 - 0.7 * w.shade[k]) * (0.3 + 0.7 * bolla);
  return clamp(calda + 0.4 * clamp(w.steep(x, y) / 1.2, 0, 1), 0, 1);
}
/** Un corpo in volo: `z` è da terra, `v` lungo la sua linea. */
export interface Volo {
  x: number;
  y: number;
  z: number;
  v: number;
  dir: number;
}
/** Gravità e aria, in unità del prato: una caduta ripida si ferma verso i quaranta. */
const G = 13;
const ARIA = 0.0052;
/** Metri persi per ogni metro percorso, ad ali ferme. */
const CALA = 1 / 15;
/** Salita al secondo nella corrente più forte. */
const PORTA = 4.4;
/** Quanto in fretta ci si alza battendo le ali, e quanto costa ogni unità guadagnata così. */
const BATTE = 3;
const FATICA = 0.0016;
/** Oltre non serve: da lì vede già tutta la valle. */
const TETTO = 46;

/** Un passo di volo verso (`gx`, `gy`) a quota `zm`. In caduta `zm` è la quota della preda. Restituisce l'energia spesa. */
export function vola(w: World, s: Volo, gx: number, gy: number, zm: number, cade: boolean, spinta: number, dt: number): number {
  const d = dist(gx - s.x, gy - s.y);
  const suolo = w.rilievo.sopra(s.x, s.y);
  let costo = 0;
  // Più va veloce, più gira largo; vicino alla meta stringe, altrimenti le ruoterebbe intorno per sempre.
  const svolta = Math.max(cade ? 2.4 : 1.1, (2.6 * s.v) / Math.max(1, d)) * dt;
  s.dir = giro(s.dir + clamp(giro(Math.atan2(gy - s.y, gx - s.x) - s.dir), -svolta, svolta));
  let avanti: number;
  let su: number;
  if (cade) {
    const linea = Math.atan2(Math.max(0, s.z - zm), Math.max(0.5, d));
    s.v += (G * Math.sin(linea) - ARIA * s.v * s.v) * dt;
    // Quando la caduta non basta più, batte.
    if (s.v < spinta) {
      s.v = Math.min(spinta, s.v + 14 * dt);
      costo += FATICA * 4 * dt;
    }
    avanti = Math.min(d, s.v * Math.cos(linea) * dt);
    su = -Math.min(s.z - zm, s.v * Math.sin(linea) * dt);
  } else {
    s.v += clamp(spinta - s.v, -9 * dt, 7 * dt);
    avanti = Math.min(d, s.v * dt);
    const cala = s.v * CALA;
    const sale = corrente(w, s.x, s.y) * PORTA - cala;
    // Tiene la quota rispetto a dove va, e guarda avanti: se il pendio sale comincia ad alzarsi prima.
    const avanti2 = w.rilievo.sopra(clamp(s.x + Math.cos(s.dir) * 18, 5, W - 5), clamp(s.y + Math.sin(s.dir) * 18, 5, H - 5));
    const alza = clamp(Math.max(w.rilievo.sopra(gx, gy), avanti2 - zm * 0.4) - suolo, -22, 26);
    const vuole = clamp((zm + alza - s.z) * 0.8, -7, Math.max(sale, BATTE));
    su = vuole * dt;
    if (vuole > sale) costo += (vuole - Math.min(vuole, sale)) * FATICA * dt;
  }
  s.x = clamp(s.x + Math.cos(s.dir) * avanti, 5, W - 5);
  s.y = clamp(s.y + Math.sin(s.dir) * avanti, 5, H - 5);
  // La quota si misura da terra: se il pendio sale sotto di lui, il corpo no.
  const dislivello = cade ? 0 : w.rilievo.sopra(s.x, s.y) - suolo;
  s.z = clamp(s.z + su - dislivello, cade ? 0 : Math.min(3, s.z), 60);
  return costo;
}
const corpo = (a: Animal): Volo => ({ x: a.x, y: a.y, z: a.z, v: a.z > 0.5 ? Math.max(6, a.vel) : 6, dir: a.dir });
/** Il volo vero: lo stesso conto, sul corpo che ha. */
function siMuove(w: World, a: Rapace, gx: number, gy: number, zm: number, cade: boolean, spinta: number): void {
  const s = corpo(a);
  const forza = a.genes.speed * (a.ill ? w.salute.vigor(a) : 1);
  a.energy -= vola(w, s, gx, gy, zm, cade, spinta * forza, DT);
  Object.assign(a, { x: s.x, y: s.y, z: s.z, vel: s.v, dir: s.dir, moving: true });
}

// ------------------------------------------------------------------ cosa sa delle prede

/** Chili, più o meno: contano solo per chi deve portarseli via. */
const PESO: Partial<Record<Kind, number>> = { marmotta: 4.2, lepre: 3.4, camoscio: 7, scoiattolo: 0.35, vipera: 0.15, biscia: 0.2 };
/** Quanto solleva un'aquila senza aiuto dell'aria. */
const SOLLEVA = 2.1;
/** Di una preda troppo pesante si strappa ciò che si riesce a portare. */
export const quotaPortata = (b: Animal): number => Math.min(1, SOLLEVA / ((PESO[b.kind] ?? 1) * (isBeast(b) && b.age < VERT[b.kind].adult ? 0.55 : 1) * b.genes.size));

const GOLA: Partial<Record<Kind, number>> = { marmotta: 1, lepre: 0.8, camoscio: 0.7, scoiattolo: 0.3, vipera: 0.2, biscia: 0.2 };
const PREDE: readonly Beast[] = ['marmotta', 'lepre', 'camoscio', 'scoiattolo', 'vipera', 'biscia'];
/** Quanto le chiome e i cespugli chiudono quel punto a chi arriva dall'alto. */
const tetto = (w: World, x: number, y: number): number => {
  const k = w.cell(x, y);
  return clamp(Math.max(w.shade[k], w.frutti.brush[k]), 0, 1);
};
/** Gli artigli si chiudono? Conta quanto forte arriva, quanto spazio hanno le ali, e se lei lo aspettava. */
const ghermisce = (base: number, v: number, chiuso: number, colta: boolean): number => base * clamp(0.45 + v / 48, 0.5, 1.25) * (1 - 0.85 * chiuso) * (colta ? 1.35 : 0.9);

function attesaDallAlto(b: Animal & { kind: Beast }): Attesa {
  return { presa: Math.min(0.85, (CATCH[b.kind] ?? 0.4) + (b.ill ? 0.2 : 0)), pasto: GOLA[b.kind] ?? 0, allarme: (FOES[b.kind]?.near ?? 6) * 1.5, arma: b.kind === 'vipera' ? 0.1 : 0.02, scampo: Infinity };
}

// ------------------------------------------------------------------ l'aquila

/** Come può andarci: a che quota si porta prima, e se prima sale o aspetta. */
interface Modo {
  nome: string;
  quota: number;
  sale: boolean;
  aspetta: number;
  /** Dove sale, o dove gira. */
  dove: [number, number];
}
interface Scampo {
  x: number;
  y: number;
  /** Quanto le manca per essere in salvo. */
  d: number;
}
const TIC = 0.25;

/** Da che distanza comincia a cadere: più è in alto, da più lontano. */
const attacco = (z: number): number => 9 + z * 1.25;

/** Prova in testa un attacco intero: la salita, l'avvicinamento, la caduta, e lei che intanto se ne accorge e scappa. */
function immaginaAttacco(w: World, a: Rapace, m: Modo, kind: Beast, da: { x: number; y: number; vx: number; vy: number; fugge: boolean }, rifugio: Scampo, allarme: number): { tocca: boolean; vicino: number; tempo: number; costo: number; v: number; colta: boolean; x: number; y: number; via: [number, number, number][] } {
  const s = corpo(a);
  s.v = Math.max(s.v, 8);
  const via: [number, number, number][] = [];
  let [px, py] = [da.x, da.y];
  let { fugge } = da;
  let costo = 0;
  let cade = false;
  let salvo = rifugio.d;
  let attende = m.aspetta;
  let vicino = Infinity;
  const corre = VERT[kind].run * 0.92;
  const vaga = m.aspetta ? 0 : 0.4;
  for (let i = 0; i < 100; i++) {
    const t = i * TIC;
    if (i % 4 === 0) via.push([s.x, s.y, s.z]);
    const d = dist(px - s.x, py - s.y);
    const sale = m.sale && s.z < m.quota - 2 && !cade;
    if (sale || (attende > 0 && !cade)) {
      // Sale in cerchio dov'è, o le gira sopra: il posto cambia poco, passa il tempo.
      if (!sale) attende -= TIC;
      const g = t * 0.9;
      costo += vola(w, s, m.dove[0] + Math.cos(g) * 12, m.dove[1] + Math.sin(g) * 12, m.quota, false, VERT.aquila.walk, TIC);
    } else {
      cade ||= d < attacco(s.z);
      costo += vola(w, s, px, py, cade ? 0 : m.quota, cade, cade ? 18 : VERT.aquila.walk * 1.35, TIC);
    }
    // Il conto va prima che lei faccia il suo passo: un quarto di secondo alla volta, altrimenti le starebbe sempre un pelo dietro.
    const resta = dist(px - s.x, py - s.y);
    vicino = Math.min(vicino, resta + Math.max(0, s.z - 2));
    if (resta < 1.6 && s.z < 2) {
      via.push([px, py, 0]);
      return { tocca: true, vicino: 0, tempo: t, costo, v: s.v, colta: !fugge, x: px, y: py, via };
    }
    // Da molto in alto quasi nessuno la guarda; bassa si vede tardi solo se il pendio la copre: `allarme` lo sa già.
    if (!fugge && dist(d, s.z * 0.6) < allarme) fugge = true;
    if (fugge) {
      const passo = Math.min(corre * TIC, salvo);
      const h = Math.atan2(rifugio.y - py, rifugio.x - px);
      px += Math.cos(h) * passo;
      py += Math.sin(h) * passo;
      salvo -= passo;
      if (salvo <= 0.1) break;
    } else {
      px += da.vx * vaga * TIC;
      py += da.vy * vaga * TIC;
    }
  }
  return { tocca: false, vicino, tempo: via.length * TIC * 4, costo, v: s.v, colta: false, x: px, y: py, via };
}

/** Dove correrebbe, se la vedesse: la tana se sta sotto gli occhi di tutti, altrimenti il folto più vicino, lontano dall'aquila. */
function rifugioDi(w: World, a: Animal, b: Animal & { kind: Beast }, x: number, y: number): Scampo {
  const den = b.kind === 'marmotta' ? w.fauna.den(b.home) : undefined;
  if (den) {
    const d = dist(den.x - x, den.y - y);
    if (d < 70) return { x: den.x, y: den.y, d };
  }
  const via = Math.atan2(y - a.y, x - a.x);
  let best: Scampo = { x: x + Math.cos(via) * 80, y: y + Math.sin(via) * 80, d: 80 };
  let top = 80;
  for (let i = -3; i <= 3; i++) for (const d of [8, 18, 32, 50]) {
    const [u, v] = [x + Math.cos(via + i * 0.6) * d, y + Math.sin(via + i * 0.6) * d];
    if (!w.inside(u, v, 6) || tetto(w, u, v) < 0.45) continue;
    const conto = d * (1 + 0.12 * Math.abs(i));
    if (conto < top) [top, best] = [conto, { x: u, y: v, d }];
    break;
  }
  return best;
}

/** Tiene d'occhio la preda che vale di più tra quelle che vede davvero. */
function scruta(w: World, a: Rapace, c: Cervello): void {
  const vista: [number, Animal & { kind: Beast }][] = [];
  for (const kind of PREDE) for (const b of w.fauna.others(kind)) {
    if (!isBeast(b) || b.dead || b.gone || hidden(b) || (kind === 'camoscio' && b.age > 200) || (c.no === b.id && w.time < c.finoA)) continue;
    const d = dist(b.x - a.x, b.y - a.y);
    let s = (GOLA[kind]! * (1 - 0.8 * tetto(w, b.x, b.y))) / (50 + d);
    if (s <= 0 || d > 340) continue;
    // Chi zoppica, o sta indietro, si nota.
    if (b.ill) s *= 1 + b.ill.load;
    if (b.energy < 0.25) s *= 1.3;
    if (b.id === c.traccia?.id) s *= 1.4;
    vista.push([s, b]);
  }
  vista.sort((p, q) => q[0] - p[0] || p[1].id - q[1].id);
  for (const [, b] of vista.slice(0, 5)) if (w.vista.vede(a, b)) {
    if (c.traccia && c.traccia.id !== b.id) c.traccia = null;
    percepisce(w, a, b, 'vista', DT * 6);
    return;
  }
}

/** L'attacco che conviene, tutto compreso; `null` se conviene lasciar perdere. */
export function progettaPicchiata(w: World, a: Rapace, b: Animal & { kind: Beast }, porta: boolean): Idea | null {
  const c = cervello(a);
  const t = c.traccia!;
  const sa = attesaDallAlto(b);
  const base = sperata(c, b.kind, sa.presa);
  const visto = c.prove[b.kind]?.allarme ?? sa.allarme;
  const fame = 1 - a.energy;
  const d0 = dist(t.x - a.x, t.y - a.y);
  const verso = Math.atan2(t.y - a.y, t.x - a.x);
  const rifugio = rifugioDi(w, a, b, t.x, t.y);
  const den = w.fauna.den(a.home);
  // Portarla al nido: ciò che non si solleva resta lì, e ogni metro di salita col peso si paga.
  const carico = porta ? quotaPortata(b) : 1;
  const strada = porta && den ? dist(den.x - t.x, den.y - t.y) / 15 + Math.max(0, w.rilievo.sopra(den.x, den.y) + den.z - w.rilievo.sopra(t.x, t.y)) : 0;
  const trasporto = strada * FATICA * 0.6 * Math.min(1.6, 0.4 + ((PESO[b.kind] ?? 1) * carico) / SOLLEVA);
  const premio = sa.pasto * carico * (porta ? 0.75 : 0.06 + 0.95 * fame ** 1.3) * (0.4 + 0.6 * t.sicuro);
  // Quanto costerebbe tornare su da laggiù, se va male: dove l'aria sale, quasi niente.
  const aria = corrente(w, t.x, t.y);
  const risale = 30 * FATICA * (1 - clamp(aria * PORTA - 0.8, 0, BATTE) / BATTE) + 0.012;
  const chiuso = tetto(w, t.x, t.y);
  // Se deve salire, cerca l'aria migliore tra qui e lei.
  let colonna: [number, number] = [a.x, a.y];
  let qui = corrente(w, a.x, a.y);
  for (const [s, l] of [[0.25, 0], [0.45, 0], [0.3, 28], [0.3, -28]]) {
    const [x, y] = [a.x + Math.cos(verso) * d0 * s - Math.sin(verso) * l, a.y + Math.sin(verso) * d0 * s + Math.cos(verso) * l];
    const q = w.inside(x, y, 14) ? corrente(w, x, y) : 0;
    if (q > qui + 0.08) [qui, colonna] = [q, [x, y]];
  }
  // Bassa si nota tardi solo se da laggiù un dosso la nasconde.
  const ombra: Animal = { ...a, x: t.x - Math.cos(verso) * Math.min(d0, 45), y: t.y - Math.sin(verso) * Math.min(d0, 45), z: 5, moving: true };
  const coperta = d0 > 30 && w.vista.scoperto({ ...b, x: t.x, y: t.y }, ombra) < 0.3;
  const modi: Modo[] = [{ nome: a.z > 8 ? 'buttarsi da qui' : 'partire radente da terra', quota: a.z, sale: false, aspetta: 0, dove: colonna }];
  if (a.z < TETTO - 8) modi.push({ nome: qui > 0.35 ? 'salire con l’aria calda, poi cadere' : 'guadagnare quota a colpi d’ala', quota: Math.min(TETTO, a.z + 20), sale: true, aspetta: 0, dove: colonna });
  if (d0 > 40) modi.push({ nome: coperta ? 'scivolare bassa dietro il pendio' : 'avvicinarsi radente', quota: 6, sale: false, aspetta: 0, dove: colonna });
  if (a.z > 12) modi.push({ nome: chiuso > 0.3 ? 'girarle sopra finché esce dal folto' : 'girarle sopra e aspettare', quota: Math.max(a.z, 26), sale: false, aspetta: 6, dove: [t.x, t.y] });
  let meglio: Idea | null = null;
  const idee: Idea[] = [];
  for (const m of modi) {
    const nota = visto * (m.quota < 10 ? (coperta ? 0.45 : 1.15) : 1);
    const e = immaginaAttacco(w, a, m, b.kind, { x: t.x, y: t.y, vx: t.vx, vy: t.vy, fugge: t.corre > 0.4 }, rifugio, nota);
    // Chi aspetta spera che si sposti allo scoperto; ma può anche rientrare, o accorgersi dell'ombra.
    const resta = m.aspetta ? chiuso * 0.6 : e.tocca ? tetto(w, e.x, e.y) : chiuso;
    const riesce = clamp(ghermisce(base, e.v, resta, e.colta) * (e.tocca ? 1 : 0.35 * Math.exp(-e.vicino / 7)) * Math.exp(-e.tempo / 38), 0, 0.95);
    const costo = e.costo + riesce * trasporto + (1 - riesce) * risale;
    let vale = riesce * premio - costo - sa.arma * riesce * 0.2;
    if (c.scelta?.nome === m.nome) vale += 0.012 * a.genes.firm;
    const idea: Idea = { nome: m.nome, verso, passo: m.quota > a.z + 5 ? 0.6 : 1, x: t.x, y: t.y, vale, riesce, costo, rischio: sa.arma * riesce, via: e.via, quota: m.quota, sale: m.sale, dice: `la prende ${Math.round(riesce * 100)} su 100` };
    idee.push(idea);
    if (!meglio || vale > meglio.vale) meglio = idea;
  }
  const basta: Idea = { nome: LASCIA, verso, passo: 0, x: a.x, y: a.y, vale: 0.012 / a.genes.firm, riesce: 0, costo: 0, rischio: 0, dice: 'non vale la risalita' };
  c.t = w.time;
  c.idee = [...idee, basta].sort((p, q) => q.vale - p.vale);
  c.scelta = meglio && meglio.vale > basta.vale ? meglio : basta;
  if (c.scelta.sale) aliDi(w, a).colonna = colonna;
  return c.scelta === basta ? null : meglio;
}

/** Quanto un posto è fresco, 0..1: dove ha appena guardato a vuoto non c'è ragione di tornare subito. */
const fresco = (w: World, ali: Ali, x: number, y: number, r: number): number => {
  let f = 1;
  for (const [u, v, t] of ali.visti) f = Math.min(f, 1 - Math.exp(-(w.time - t) / 45) * Math.max(0, 1 - dist(u - x, v - y) / r) * 0.85);
  return f;
};
/** Quanto ricorda di aver mangiato bene lì intorno, 0..1. */
const ricorda = (w: World, a: Animal, x: number, y: number, r: number): number => {
  let m = 0;
  for (const o of a.memory) if (o.of === 'cibo' && o.what === 'preda') m = Math.max(m, vivo(a, o, w.time) * (1 - dist(o.x - x, o.y - y) / r));
  return Math.max(0, m);
};
const segna = (w: World, ali: Ali, x: number, y: number): void => {
  ali.visti = [...ali.visti.filter(([, , t]) => w.time - t < 150).slice(-7), [Math.round(x), Math.round(y), w.time]];
};

/** Nessuna preda sotto: dove conviene stare ad aspettare che se ne veda una, e a che quota? */
function scegliCielo(w: World, a: Rapace, c: Cervello, ali: Ali): void {
  const fame = 1 - a.energy;
  const den = w.fauna.den(a.home);
  const v = VERT.aquila;
  // I cumuli delle marmotte si vedono da lontano e non si spostano: chi vive qui sa dove sono.
  const colonie = w.fauna.dens.filter((o) => o.kind === 'marmotta' && !o.vuota && dist(o.x - a.x, o.y - a.y) < 420);
  const idee = new Map<string, Idea & { posa: boolean }>();
  const prova = (x: number, y: number, tornaci: boolean): void => {
    if (!w.inside(x, y, 24)) return;
    const d = dist(x - a.x, y - a.y);
    const k = w.cell(x, y);
    const aria = corrente(w, x, y);
    let aperto = 0;
    for (let i = 0; i < 5; i++) aperto += (1 - tetto(w, x + Math.cos(i * 1.26) * 30, y + Math.sin(i * 1.26) * 30)) / 5;
    const speranza = (0.25 + 0.75 * aperto) * (0.4 + 0.6 * w.paura.grass[w.paura.zone(x, y)]) + 0.8 * ricorda(w, a, x, y, 80) + (colonie.some((o) => dist(o.x - x, o.y - y) < 75) ? 0.7 : 0);
    // Dal bosco non si vede, dal basso nemmeno: la quota è ciò che allarga il mondo.
    const casa = den ? dist(den.x - x, den.y - y) : 0;
    const lontano = Math.max(0, casa - v.range * 0.3) / 900;
    const roccia = w.terra.rock[k] > 0.45 && w.shade[k] < 0.2 && !w.isWater(x, y);
    for (const posa of roccia ? [false, true] : [false]) {
      const s = corpo(a);
      const via: [number, number, number][] = [[s.x, s.y, s.z]];
      const quota = posa ? 0 : clamp(24 + 22 * aria, 24, TETTO);
      let costo = 0;
      for (let i = 0; i < 16; i++) {
        const vicino = dist(x - s.x, y - s.y) < 14;
        if (vicino && posa) break;
        costo += vola(w, s, vicino ? s.x + Math.cos(i) * 9 : x, vicino ? s.y + Math.sin(i) * 9 : y, posa ? 6 : quota, false, v.walk, 1);
        if (i % 2) via.push([s.x, s.y, s.z]);
      }
      if (posa) via.push([x, y, 0]);
      const alto = posa ? 0.35 + 0.3 * w.terra.height[k] : 0.35 + 0.65 * clamp(s.z / 32, 0, 1);
      const trova = clamp(0.4 * speranza * alto * fresco(w, ali, x, y, 95), 0, 0.95);
      // Restare in volo dove l'aria non regge si paga anche dopo, a ogni giro.
      const reggersi = posa ? 0 : Math.max(0, v.walk * CALA - aria * PORTA) * FATICA * 14;
      let vale = trova * (0.02 + 0.2 * fame) - costo - reggersi - 0.05 * lontano - 0.00008 * d;
      const nome = posa ? 'posarsi su una roccia a guardare' : tornaci ? 'tornare dove ha già preso una preda' : aria > 0.4 ? 'salire in cerchio nell’aria calda' : colonie.some((o) => dist(o.x - x, o.y - y) < 40) ? 'pattugliare le tane delle marmotte' : aperto > 0.7 ? 'sorvolare i prati aperti' : 'passare sopra il bosco';
      if (c.scelta?.nome === nome && dist(c.scelta.x - x, c.scelta.y - y) < 40) vale += 0.012 * a.genes.firm;
      const p = idee.get(nome);
      if (!p || p.vale < vale) idee.set(nome, { nome, verso: Math.atan2(y - a.y, x - a.x), passo: 0.5, x, y, vale, riesce: trova, costo, rischio: 0, via, quota, posa, dice: `vede qualcosa ${Math.round(trova * 100)} su 100` });
    }
  };
  prova(a.x, a.y, false);
  for (let i = 0; i < 8; i++) {
    const h = a.dir + i * (Math.PI / 4);
    const d = i % 2 ? 130 : 65;
    prova(a.x + Math.cos(h) * d, a.y + Math.sin(h) * d, false);
  }
  const m = w.mente.pantry(w, a, 420);
  if (m && m.what === 'preda') prova(m.x, m.y, true);
  // Tra le colonie, una vicina e una scelta a turno: non tutte le aquile devono pensare alla stessa.
  let presso = colonie[0];
  for (const o of colonie) if (dist(o.x - a.x, o.y - a.y) < dist(presso.x - a.x, presso.y - a.y)) presso = o;
  if (presso) for (const o of [presso, colonie[(a.id + Math.floor(w.time / 9)) % colonie.length]]) prova(o.x - 12, o.y - 12, false);
  if (den) prova(den.x + 20, den.y + 20, false);
  c.t = w.time;
  c.idee = [...idee.values()].sort((p, q) => q.vale - p.vale).slice(0, 5);
  const s = c.idee[0] as (Idea & { posa: boolean }) | undefined;
  c.scelta = s ?? null;
  if (!s) return;
  ali.meta = { x: s.x, y: s.y, z: s.quota!, posa: s.posa, albero: 0 };
}

function aquila(w: World, a: Rapace, porta: boolean, sazia: boolean): boolean {
  const c = cervello(a);
  const ali = aliDi(w, a);
  const v = VERT.aquila;
  let b = a.target ? w.animal(a.target) : undefined;
  if (b && (b.dead || hidden(b) || !isBeast(b))) {
    // È sparita sottoterra, o qualcuno è arrivato prima.
    if (!b.dead) impara(a, b.kind, false, c.prove[b.kind]?.allarme ?? 20);
    b = undefined;
    ali.cade = false;
    c.traccia = null;
    segna(w, ali, a.x, a.y);
  }
  if (!b) a.target = 0;
  if (a.timer > 0 && !b) a.timer -= DT;

  if ((w.tick + a.id) % (ali.cade ? 2 : 6) === 0) {
    if (b && isBeast(b)) {
      const prima = c.traccia?.corre ?? 0;
      if (w.vista.vede(a, b)) {
        const t = percepisce(w, a, b, 'vista', DT * (ali.cade ? 2 : 6));
        if (t.corre > 0 && !prima) scoperto(a, b.kind, dist(b.x - a.x, b.y - a.y), attesaDallAlto(b).allarme);
      }
    } else if (!sazia && a.timer <= 0) scruta(w, a, c);
  } else if (c.traccia) immagina(c.traccia, DT);
  let t = c.traccia;
  if (t && t.sicuro < 0.3) {
    c.traccia = t = null;
    a.target = 0;
    ali.cade = false;
  }

  // ---- qualcuno sotto gli occhi: se vale la pena, e come
  if (t && !sazia) {
    const p = w.animal(t.id);
    if (!p || p.dead || !isBeast(p)) {
      c.traccia = null;
      a.target = 0;
      ali.cade = false;
      return true;
    }
    if (!ali.cade && (!a.target || w.time - c.t > 0.9)) {
      if (!progettaPicchiata(w, a, p, porta)) {
        c.no = p.id;
        c.finoA = w.time + 14;
        c.traccia = null;
        a.target = 0;
      } else a.target = p.id;
    }
    if (a.target && c.scelta) {
      const s = c.scelta;
      const d = dist(t.x - a.x, t.y - a.y);
      const sale = s.sale && a.z < s.quota! - 2;
      const gira = /^girarle/.test(s.nome);
      if (!ali.cade && !sale && !gira && d < attacco(a.z)) ali.cade = true;
      if (ali.cade) {
        a.state = PICCHIA;
        const anticipo = clamp(d / Math.max(14, a.vel), 0, 1.2) * 0.8;
        siMuove(w, a, d < 4 ? p.x : t.x + t.vx * anticipo, d < 4 ? p.y : t.y + t.vy * anticipo, p.z, true, 18);
        w.scene(`caccia-${p.id}`, 6 + Math.min(4, VERT[p.kind].mass), `Un’aquila scende su ${VERT[p.kind].article}: ${a.name} contro ${p.name}`, p);
        const vera = dist(p.x - a.x, p.y - a.y);
        if (vera < 1.5 && Math.abs(a.z - p.z) < 2.2) chiude(w, a, p, porta, ghermisce(attesaDallAlto(p).presa, a.vel, tetto(w, a.x, a.y), t.corre < 0.2) * (1.5 - 0.5 * p.genes.speed));
        else if (a.z < 0.6 && dist(t.x - a.x, t.y - a.y) < 1.5) manca(w, a, p);
        return true;
      }
      a.state = VOLTEGGIA;
      if (sale || gira) {
        const h = w.time * 0.6 * (a.id % 2 ? 1 : -1);
        const [cx, cy] = gira ? [t.x, t.y] : ali.colonna;
        siMuove(w, a, cx + Math.cos(h) * (gira ? 26 : 12), cy + Math.sin(h) * (gira ? 24 : 12), s.quota!, false, v.walk);
      } else siMuove(w, a, t.x, t.y, s.quota!, false, v.walk * 1.35);
      return true;
    }
  }

  // ---- il cielo vuoto
  if (!ali.meta || c.scelta === null || w.time - c.t > (ali.meta.posa ? 5 : 3) || c.scelta.sale !== undefined || c.scelta.nome === LASCIA) {
    if (ali.meta && dist(ali.meta.x - a.x, ali.meta.y - a.y) < 45) segna(w, ali, ali.meta.x, ali.meta.y);
    scegliCielo(w, a, c, ali);
  }
  const m = ali.meta;
  if (!m) return false;
  if (m.posa && dist(m.x - a.x, m.y - a.y) < 1.2) {
    a.moving = false;
    a.vel = 0;
    a.z = Math.max(0, a.z - 4 * DT);
    a.state = VEDETTA;
    // Fermo, si gira a guardare.
    a.dir += 0.25 * Math.sin(w.time * 0.7 + a.id) * DT;
  } else if (m.posa) {
    a.state = VOLTEGGIA;
    const d = dist(m.x - a.x, m.y - a.y);
    siMuove(w, a, m.x, m.y, d < 12 ? 0 : 6 + d * 0.2, false, v.walk * clamp(0.4 + d / 26, 0.4, 1));
    if (d < 12) a.z = Math.max(0, Math.min(a.z, d * 0.6));
  } else {
    a.state = VOLTEGGIA;
    const h = w.time * 0.31 * (a.id % 2 ? 1 : -1) + a.id;
    siMuove(w, a, m.x + Math.cos(h) * 34, m.y + Math.sin(h) * 31, m.z, false, v.walk);
  }
  return false;
}

// ------------------------------------------------------------------ l'allocco

/** Fin dove arrivano gli artigli attorno al punto in cui li chiude. */
const ARTIGLI = 2.1;
const RUMORI: Partial<Record<Kind, number>> = { topo: 1, rana: 0.3 };
/** Quanto fa rumore adesso, 0..1.5: foglie ed erba secca sotto i piedi, niente sulla neve. Chi sta fermo tace. */
function fruscio(w: World, b: Animal): number {
  const r = RUMORI[b.kind];
  if (!r || (!b.moving && b.kind !== 'rana')) return 0;
  return (b.state === 'fugge' ? 1.4 : 1) * (b.kind === 'rana' ? 0.8 : 0.6 + 0.8 * w.paura.cover(w, b.x, b.y)) * (1 - 0.45 * w.snowAt(b.x, b.y));
}
/** La pioggia copre tutto. */
const copre = (w: World): number => 1 / (1 + (w.rain > 0 ? 0.7 + 0.4 * w.rain : 0));
/** Quanto sbaglia, in passi, chi ascolta da quella distanza una volta sola. */
const sbaglio = (a: Animal, d: number): number => 0.5 + (0.09 * d) / a.genes.sense;

/** Un fruscio nuovo stringe l'idea che aveva; il silenzio la allarga, perché intanto lei può essersi mossa. */
function ode(w: World, a: Rapace, c: Cervello, ali: Ali, dt: number): void {
  const portata = VERT.allocco.sight * a.genes.sense * copre(w) * (a.moving ? 0.75 : 1);
  let chi: Animal | undefined;
  let forte = 0;
  const senti = (b: Animal, d: number): void => {
    const f = fruscio(w, b);
    if (f <= 0 || hidden(b) || (c.no === b.id && w.time < c.finoA)) return;
    const s = (f * RUMORI[b.kind]! * (b.id === c.traccia?.id ? 2.5 : 1)) / (10 + d);
    if (s <= forte || !w.rng.chance(clamp(1.15 - d / (portata * Math.min(1, f)), 0, 0.9))) return;
    forte = s;
    chi = b;
  };
  w.around(a.x, a.y, portata, senti);
  const t = c.traccia;
  if (!chi) {
    if (!t) return;
    t.raggio = (t.raggio ?? 6) + 0.4 * dt;
    t.sicuro = clamp(1 - t.raggio / 15, 0, 1);
    if (t.raggio > 13) c.traccia = null;
    return;
  }
  const s = sbaglio(a, dist(chi.x - a.x, chi.y - a.y));
  const [mx, my] = [chi.x + w.rng.gauss() * s, chi.y + w.rng.gauss() * s];
  ali.sentito = w.time;
  if (t && t.id === chi.id) {
    const r = t.raggio! + 0.4 * dt;
    const k = (r * r) / (r * r + s * s);
    t.x += k * (mx - t.x);
    t.y += k * (my - t.y);
    t.raggio = Math.max(0.5, r * Math.sqrt(1 - k));
    ali.colpi++;
  } else {
    c.traccia = { id: chi.id, kind: chi.kind, name: chi.name, x: mx, y: my, vx: 0, vy: 0, sicuro: 1, come: 'udito', corre: 0, raggio: s };
    c.scelta = null;
    ali.colpi = 1;
  }
  c.traccia!.sicuro = clamp(1 - c.traccia!.raggio! / 15, 0, 1);
}
/** Probabilità che stia sotto gli artigli, se ha un'idea larga così. */
const sotto = (r: number): number => 1 - Math.exp((-ARTIGLI * ARTIGLI) / (2 * r * r));
const stringe = (r: number, s: number): number => Math.sqrt((r * r * s * s) / (r * r + s * s));

const ramo = (a: Animal, t: Tree): [number, number, number] => [t.x + (a.id % 2 ? 1 : -1) * (1.5 + (a.id % 5) * 1.6) * t.s, t.y + 1.2, 20 * t.s];
const arco = (a: Animal, x: number, y: number, z: number): [number, number, number][] => [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => [a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k - 5 * Math.sin(Math.PI * k) * Number(z > 3)]);

/** Ogni quanto si aspetta un altro fruscio, in secondi. */
const POI = 1.6;
/** Ha sentito qualcosa: fidarsi, aspettare, avvicinarsi, o lasciar perdere? */
export function progettaAgguato(w: World, a: Rapace, porta: boolean): Idea {
  const c = cervello(a);
  const ali = aliDi(w, a);
  const t = c.traccia!;
  const fame = 1 - a.energy;
  const folto = w.paura.cover(w, t.x, t.y);
  const base = sperata(c, t.kind, CATCH[t.kind] ?? 0.5) * (1 - 0.3 * folto);
  const premio = (MEAL[t.kind] ?? 0.3) * (porta ? 1 : 0.15 + 1.3 * fame);
  const d0 = dist(t.x - a.x, t.y - a.y);
  // Ogni quanto si fa sentire, per quel che ne sa: chi si è appena mosso si muoverà ancora, un lungo silenzio dice il contrario.
  const ancora = (0.3 + 0.55 * Math.min(1, ali.colpi / 5)) * Math.exp(-(w.time - ali.sentito) / 7) * copre(w);
  /** Vale quanto buttarsi da distanza `d` con un'idea larga `r`: in volo ascolta ancora, perché le sue penne non fanno rumore. */
  const tuffo = (d: number, r: number): [number, number, number] => {
    const secondi = d / VERT.allocco.run;
    const arriva = r + 0.4 * secondi;
    const finale = ancora * stringe(arriva, sbaglio(a, d * 0.35)) + (1 - ancora) * arriva;
    const riesce = clamp(sotto(finale) * base, 0, 0.95);
    const costo = 0.004 * secondi + 0.022;
    // Sbagliare lo fa tacere: si perde anche l'occasione che c'era.
    return [riesce * premio - costo - (1 - riesce) * 0.05, riesce, costo];
  };
  const r = t.raggio!;
  const idee: Idea[] = [];
  const idea = (nome: string, x: number, y: number, vale: number, riesce: number, costo: number, passo: number, via?: [number, number, number][], albero = 0): void => {
    if (c.scelta?.nome === nome) vale += 0.008 * a.genes.firm;
    idee.push({ nome, verso: Math.atan2(y - a.y, x - a.x), passo, x, y, vale, riesce, costo, rischio: 0, via, albero, dice: `lo prende ${Math.round(riesce * 100)} su 100` });
  };
  const [ora, pOra, cOra] = tuffo(d0, r);
  idea('piombare dove l’ha sentito', t.x, t.y, ora, pOra, cOra, 1, arco(a, t.x, t.y, 0));
  // Aspettare altri fruscii: ognuno stringe l'idea, il silenzio la allarga. Fin quando conviene, prima di buttarsi?
  const attendi = (d: number, largo: number, sente: number): [number, number] => {
    let q = largo;
    let top: [number, number] = [-1, 0];
    for (let k = 1; k <= 4; k++) {
      q += 0.4 * POI;
      q = sente * stringe(q, sbaglio(a, d)) + (1 - sente) * q;
      const [vale, riesce] = tuffo(d, q);
      const sconto = Math.exp((-k * POI) / 28);
      if (vale * sconto > top[0]) top = [vale * sconto, riesce];
    }
    return top;
  };
  const [poi, pPoi] = attendi(d0, r, ancora);
  idea('aspettare che si muova ancora', a.x, a.y, poi, pPoi, 0, 0);
  // Un ramo più vicino: di là lo sentirebbe meglio, se intanto non se ne va.
  let n = 0;
  const rami: [number, Tree][] = [];
  if (d0 > 14) w.treesNear(t.x, t.y, Math.min(32, d0 * 0.75), (o, d) => {
    if (w.sturdy(o) && o.id !== a.perch) rami.push([Math.abs(d - 9), o]);
  });
  rami.sort((p, q) => p[0] - q[0] || p[1].id - q[1].id);
  let ramoMeglio: [number, number, number, Tree] | null = null;
  for (const [, o] of rami) {
    if (n++ > 3) break;
    const [x, y] = ramo(a, o);
    const d = dist(t.x - x, t.y - y);
    const secondi = dist(x - a.x, y - a.y) / VERT.allocco.walk + 1.5;
    const largo = r + 0.4 * secondi;
    const [poi, p] = attendi(d, largo, Math.min(0.9, ancora * 1.35));
    const costo = 0.003 * secondi + 0.004;
    const vale = poi * Math.exp(-secondi / 28) - costo;
    if (!ramoMeglio || vale > ramoMeglio[0]) ramoMeglio = [vale, p, costo, o];
  }
  if (ramoMeglio) {
    const [vale, p, costo, o] = ramoMeglio;
    const [x, y, z] = ramo(a, o);
    idea('spostarsi su un ramo più vicino', x, y, vale, p, costo, 0.5, arco(a, x, y, z), o.id);
  }
  idee.push({ nome: LASCIA, verso: a.dir, passo: 0, x: a.x, y: a.y, vale: 0.006 / a.genes.firm, riesce: 0, costo: 0, rischio: 0, dice: 'ascolta altrove' });
  c.t = w.time;
  c.idee = idee.sort((p, q) => q.vale - p.vale);
  return (c.scelta = c.idee[0]);
}

/** Silenzio: restare qui o cambiare ramo? */
function scegliRamo(w: World, a: Rapace, c: Cervello, ali: Ali): void {
  const fame = 1 - a.energy;
  const den = w.fauna.den(a.home);
  // Vive anni nello stesso bosco: i buchi dei topi li ha imparati, anche se non sa chi stanotte è fuori.
  const buchi = w.fauna.dens.filter((o) => o.kind === 'topo' && !o.vuota && dist(o.x - a.x, o.y - a.y) < VERT.allocco.range);
  const idee = new Map<string, Idea>();
  const prova = (nome: string, x: number, y: number, z: number, albero: number): void => {
    const d = dist(x - a.x, y - a.y);
    // Un buon posto: erba dove i topi girano, ma aperta abbastanza da entrarci con le ali.
    const erba = w.paura.grass[w.paura.zone(x, y)];
    let suolo = 0;
    for (let i = 0; i < 4; i++) suolo += (1 - Math.abs(w.paura.cover(w, x + Math.cos(i * 1.57) * 16, y + Math.sin(i * 1.57) * 16) - 0.4)) / 4;
    const zitto = albero ? 1 : 1 - 0.75 * (1 - Math.exp(-(w.time - Math.max(ali.daQui, ali.sentito)) / 16));
    const sente = clamp((0.12 + 0.25 * suolo + 0.15 * erba + 0.4 * (1 - Math.exp(-buchi.filter((o) => dist(o.x - x, o.y - y) < 42).length / 1.2)) + 0.5 * ricorda(w, a, x, y, 55)) * fresco(w, ali, x, y, 45) * zitto * copre(w), 0, 0.95);
    const costo = d ? 0.006 + 0.00011 * d : 0;
    const casa = den ? Math.max(0, dist(den.x - x, den.y - y) - 130) / 2600 : 0;
    const vale = sente * (0.01 + 0.13 * fame) - costo - casa + (albero ? 0 : 0.004 * a.genes.firm);
    const p = idee.get(nome);
    if (!p || p.vale < vale) idee.set(nome, { nome, verso: Math.atan2(y - a.y, x - a.x), passo: d ? 0.5 : 0, x, y, vale, riesce: sente, costo, rischio: 0, via: d ? arco(a, x, y, z) : undefined, albero, dice: `sente qualcosa ${Math.round(sente * 100)} su 100` });
  };
  const suRamo = !!a.perch && w.time - ali.daQui > 0 && !a.moving;
  if (suRamo) prova(w.rain > 0 ? 'aspettare che spiova' : 'ascoltare ancora da qui', a.x, a.y, a.z, 0);
  // Tra tanti alberi ne pesa pochi, in direzioni diverse.
  const scelti = new Map<number, [number, Tree]>();
  w.treesNear(a.x, a.y, 90, (o, d) => {
    if (d < 18 || o.id === a.perch || !w.sturdy(o)) return;
    const settore = Math.floor(((Math.atan2(o.y - a.y, o.x - a.x) + Math.PI) / (2 * Math.PI)) * 7);
    const s = Math.abs(d - 42 - ((o.id * 7) % 23));
    const p = scelti.get(settore);
    if (!p || s < p[0]) scelti.set(settore, [s, o]);
  });
  for (const [, o] of scelti.values()) {
    const [x, y, z] = ramo(a, o);
    prova(ricorda(w, a, x, y, 55) > 0.25 ? 'tornare dove ha già preso un topo' : 'cambiare ramo', x, y, z, o.id);
  }
  // Qualche bordo di bosco vicino a quei buchi, a turno: non si va sempre dallo stesso.
  for (let i = 0; i < Math.min(4, buchi.length); i++) {
    const o = buchi[(a.id + Math.floor(w.time / 7) + i * 3) % buchi.length];
    let t: Tree | undefined;
    w.treesNear(o.x, o.y, 28, (q, d) => {
      if (d > 4 && q.id !== a.perch && w.sturdy(q) && (!t || d < dist(t.x - o.x, t.y - o.y))) t = q;
    });
    if (t) prova('appostarsi dove i topi hanno i buchi', ...ramo(a, t), t.id);
  }
  if (!idee.size) w.trees.forEach((o) => {
    // In mezzo ai prati: l'albero più vicino, ovunque sia.
    if (w.sturdy(o) && (!idee.size || dist(o.x - a.x, o.y - a.y) < dist([...idee.values()][0].x - a.x, [...idee.values()][0].y - a.y))) {
      idee.clear();
      prova('raggiungere un albero', ...ramo(a, o), o.id);
    }
  });
  c.t = w.time;
  c.idee = [...idee.values()].sort((p, q) => q.vale - p.vale).slice(0, 5);
  c.scelta = c.idee[0] ?? null;
}

function allocco(w: World, a: Rapace, porta: boolean, sazio: boolean): boolean {
  const c = cervello(a);
  const ali = aliDi(w, a);
  const v = VERT.allocco;
  if (a.timer > 0) a.timer -= DT;
  if (ali.cade) {
    // Le sue penne non fanno rumore: scendendo continua a sentire, e corregge.
    if ((w.tick + a.id) % 3 === 0) ode(w, a, c, ali, DT * 3);
    const t = c.traccia;
    const b = t && w.animal(t.id);
    // All'ultimo la vede, anche al buio: i suoi occhi sono fatti per questo.
    if (t && b && !b.dead && dist(b.x - a.x, b.y - a.y) < 6 * a.genes.sense) Object.assign(t, { x: b.x, y: b.y, raggio: 0.5, sicuro: 1 });
    if (!t || !b || b.dead || hidden(b)) {
      ali.cade = false;
      a.target = 0;
      if (b && !b.dead) impara(a, b.kind, false, 6);
      return true;
    }
    a.state = PIOMBA;
    a.target = b.id;
    const manca_ = w.go(a, t.x, t.y, dist(t.x - a.x, t.y - a.y) > 7 ? 5 : 0.3, v.run);
    a.vel = v.run;
    if (isBeast(b)) w.scene(`caccia-${b.id}`, 6, `Un allocco piomba su ${VERT[b.kind].article}: ${a.name} contro ${b.name}`, b);
    if (manca_ > 0.8 || a.z > 2.6) return true;
    if (dist(b.x - a.x, b.y - a.y) < ARTIGLI && Math.abs(b.z - a.z) < 3) chiude(w, a, b, porta, (CATCH[b.kind] ?? 0.5) * (1 - 0.3 * w.paura.cover(w, b.x, b.y)) * (b.ill ? 1.3 : 1) * (1.6 - 0.6 * b.genes.speed) * 1.15);
    else manca(w, a, b);
    return true;
  }
  a.target = 0;
  const vola_ = !!ali.meta;
  if (!sazio && a.timer <= 0 && (w.tick + a.id) % 5 === 0) ode(w, a, c, ali, DT * 5);
  if (c.traccia && !sazio) {
    if (!c.scelta || w.time - c.t > (vola_ ? 1.2 : 0.5)) {
      const s = progettaAgguato(w, a, porta);
      if (s.nome === LASCIA) {
        c.no = c.traccia.id;
        c.finoA = w.time + 10;
        c.traccia = null;
      } else if (s.passo === 1) {
        ali.cade = true;
        ali.meta = null;
        a.perch = 0;
        return true;
      } else if (s.albero) parte(w, a, ali, s.albero);
    }
  } else if (!vola_ && (!c.scelta || !a.perch || w.time - c.t > (sazio ? 6 : 2.2))) {
    scegliRamo(w, a, c, ali);
    if (c.scelta?.albero) {
      segna(w, ali, a.x, a.y);
      parte(w, a, ali, c.scelta.albero);
    }
  }
  const m = ali.meta;
  if (!m) {
    if (a.perch) {
      a.state = ASCOLTA;
      a.moving = false;
      a.vel = 0;
    }
    return false;
  }
  const o = w.tree(m.albero);
  if (!o || !w.sturdy(o)) {
    ali.meta = null;
    a.perch = 0;
    return false;
  }
  a.state = TRA_ALBERI;
  a.vel = v.walk;
  if (w.fauna.move(a, m.x, m.y, m.z, v.walk) < 0.8) {
    ali.meta = null;
    ali.daQui = w.time;
    c.scelta = null;
    a.state = ASCOLTA;
    a.moving = false;
    a.vel = 0;
  }
  return false;
}
function parte(w: World, a: Rapace, ali: Ali, albero: number): void {
  const o = w.tree(albero);
  if (!o) return;
  const [x, y, z] = ramo(a, o);
  ali.meta = { x, y, z, posa: true, albero };
  a.perch = albero;
}

// ------------------------------------------------------------------ gli artigli

/** Gli artigli sono su di lei: si chiudono, o no. */
function chiude(w: World, a: Rapace, b: Animal, porta: boolean, p: number): void {
  if (!w.rng.chance(clamp(p, 0.05, 0.95))) return manca(w, a, b);
  const c = cervello(a);
  const ali = aliDi(w, a);
  const { fauna } = w;
  impara(a, b.kind, true, c.prove[b.kind]?.allarme ?? 20);
  Object.assign(c, { traccia: null, scelta: null, idee: [] });
  ali.cade = false;
  a.target = 0;
  a.vel = 0;
  if (isBeast(b)) {
    w.paura.catches++;
    w.paura.scare(b.x, b.y, 0.45);
    w.tell(a, `ha preso ${VERT[b.kind].article}, ${b.name}`);
    w.mente.remember(w, a, { of: 'cibo', what: 'preda', x: b.x, y: b.y, kind: b.kind, name: b.name, force: 0.7 });
  }
  w.eat(a.kind as never, b, a);
  // Un'aquila non solleva un camoscetto: lo mangia dov'è, e ne resta per gli altri.
  if (b.kind === 'camoscio') w.carcass(b, 0.85);
  let pasto = MEAL[b.kind] ?? 0.2;
  if (porta && a.kind === 'aquila') {
    const parte_ = quotaPortata(b);
    pasto *= parte_;
    // Sollevarla costa: più pesa e più in alto è il nido, di più.
    const den = fauna.den(a.home);
    if (den) a.energy -= Math.max(0, w.rilievo.sopra(den.x, den.y) + den.z - w.rilievo.sopra(b.x, b.y)) * FATICA * 0.6 * Math.min(1.6, 0.4 + ((PESO[b.kind] ?? 1) * parte_) / SOLLEVA);
  }
  fauna.afferra(a, b, pasto, porta);
  a.timer = 2;
  const chi = isBeast(b) ? VERT[b.kind].article : 'una preda';
  if (a.kind === 'aquila') w.noteOnce(`aquila-${b.kind}`, YEAR, `Un’ombra corre sul pendio: l’aquila ${a.name} ha preso ${chi}.`, 'morte');
  else if (b.kind === 'topo') w.noteOnce('topo-allocco', YEAR, `Un’ombra senza rumore: l’allocco ${a.name} ha preso un topo.`, 'morte');
}
/** A vuoto: lei adesso sa, e lui è in basso. */
function manca(w: World, a: Rapace, b: Animal): void {
  const c = cervello(a);
  const ali = aliDi(w, a);
  impara(a, b.kind, false, c.prove[b.kind]?.allarme ?? 20);
  c.no = b.id;
  c.finoA = w.time + 16;
  Object.assign(c, { traccia: null, scelta: null });
  Object.assign(ali, { cade: false, meta: null });
  a.target = 0;
  a.perch = 0;
  a.state = MANCA;
  a.timer = 3;
  if (isBeast(b)) w.paura.escapes++;
}

/** Il rapace pensa e vola. `sazio`: non ha fame, ma un posto dove stare lo sceglie lo stesso. */
export function rapace(w: World, a: Rapace, porta: boolean, sazio = false): void {
  const c = cervello(a);
  const ali = aliDi(w, a);
  if (w.time - ali.t > 2) {
    // Nel frattempo ha dormito, bevuto o nutrito i piccoli: ciò che aveva in mente non vale più.
    Object.assign(ali, { cade: false, meta: null, daQui: w.time });
    Object.assign(c, { traccia: null, scelta: null, idee: [] });
    a.target = 0;
    if (a.kind === 'allocco' && a.moving) a.perch = 0;
  }
  ali.t = w.time;
  if ((a.kind === 'aquila' ? aquila : allocco)(w, a, porta, sazio) || sazio) return;
  // Bruchi, lombrichi, insetti grossi: il cibo che la simulazione non mostra.
  const { scraps } = VERT[a.kind];
  a.energy = Math.min(1, a.energy + scraps * DT * (a.energy < 0.5 ? 1 : 0.4));
  if (porta && w.rng.chance(scraps * DT * 4)) a.cargo = 0.5;
}

// ------------------------------------------------------------------ per chi guarda

/** Cosa arriva a un rapace e a nessun altro. Solo lettura. */
export function stimoliRapaci(w: World, a: Animal): { gruppo: 'dentro' | 'altri' | 'luogo'; nome: string; forza: number; zona: 'moto' | 'udito' | 'vista' | 'fame' }[] {
  const out: ReturnType<typeof stimoliRapaci> = [];
  const ali = a.cervello?.ali;
  if (a.kind === 'aquila') {
    const aria = corrente(w, a.x, a.y);
    if (a.moving) out.push(aria * PORTA > VERT.aquila.walk * CALA ? { gruppo: 'luogo', nome: 'l’aria la solleva', forza: aria, zona: 'moto' } : { gruppo: 'luogo', nome: 'l’aria non la regge', forza: 0.6 * (1 - aria), zona: 'moto' });
    if (a.z > 12) out.push({ gruppo: 'luogo', nome: 'il mondo dall’alto', forza: a.z / TETTO, zona: 'vista' });
    if (a.cargo > 0) out.push({ gruppo: 'dentro', nome: 'il peso della preda', forza: 0.4 + a.cargo * 0.6, zona: 'moto' });
  } else {
    const f = ali ? Math.exp(-(w.time - ali.sentito) / 4) : 0;
    if (a.cervello?.traccia && f > 0.15) out.push({ gruppo: 'altri', nome: 'un fruscio tra l’erba', forza: f, zona: 'udito' });
    if (w.rain > 0) out.push({ gruppo: 'luogo', nome: 'la pioggia copre ogni rumore', forza: 1 - copre(w), zona: 'udito' });
    else if (f < 0.15 && !a.moving && a.state === ASCOLTA) out.push({ gruppo: 'luogo', nome: 'silenzio', forza: 0.35, zona: 'udito' });
  }
  return out;
}
/** Cosa crede, a parole. Vuoto se non sta inseguendo un'idea sua. */
export function credenza(a: Animal): string {
  const t = a.cervello?.traccia;
  if (!t || t.raggio === undefined) return '';
  const chi = t.kind === 'topo' ? 'un topo' : 'una rana';
  const n = a.cervello!.ali?.colpi ?? 1;
  return `Ha sentito ${chi} a circa ${Math.round(dist(t.x - a.x, t.y - a.y))} passi, ma può sbagliare di ${Math.max(1, Math.round(t.raggio))}. ${n > 1 ? `L’ha sentito ${n} volte.` : 'Un fruscio solo.'}`;
}
/** Come si sente chi vola: la quota è il suo fiato. */
export function siSente(a: Animal): string {
  if (a.kind === 'aquila') return a.z > 26 ? 'Ha quota da spendere.' : a.z > 6 ? 'È bassa: per cadere su una preda dovrebbe risalire.' : a.moving ? 'È quasi a terra.' : 'È posata, e risparmia le forze.';
  return a.moving ? 'In volo sente meno, ma nessuno sente lui.'.replace('lui', a.female ? 'lei' : 'lui') : 'Sta immobile, tutto orecchie.'.replace('tutto', a.female ? 'tutta' : 'tutto');
}
