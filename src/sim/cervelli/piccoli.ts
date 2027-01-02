import { NONFUGGE, cervello, credeDiCorrere, immagina, percepisce, type Cervello, type Idea, type Traccia } from '../cervello.ts';
import { FOES, type Fauna } from '../fauna.ts';
import { CREEP, HIDING, STILL, WIND } from '../paura.ts';
import { VERT, type Beast, type Kind } from '../species.ts';
import { DT, YEAR, dist, hidden, mature, type Animal, type World } from '../world.ts';

/**
 * Il cervello di chi è piccolo e buono da mangiare: topo, riccio, scoiattolo, marmotta. Il pipistrello ha il suo, in pipistrello.ts.
 *
 * Nessuno di loro vince una corsa lunga: si salva chi sa dove andare. Il topo ha un buco, lo scoiattolo un tronco da mettere in mezzo,
 * la marmotta una tana e gli occhi degli altri, il riccio non deve andare da nessuna parte. Ognuno conta i secondi: quanti ne servono a lui
 * per arrivare, quanti a quello che crede di avere alle spalle. Crede, perché spesso non l'ha visto: ha sentito un'ala, o solo una foglia.
 */
type Bestia = Animal & { kind: Beast };
export const PICCOLI = new Set<Kind>(['topo', 'riccio', 'scoiattolo', 'marmotta']);

export const IMMOBILE = 'restare immobile';
export const TANA = 'correre al buco';
export const FOLTO = 'infilarsi nel folto';
export const SCARTO = 'scartare di lato';
export const TRONCO = 'salire sul tronco';
export const DIETRO = 'girare dietro il tronco';
export const PALLA = 'arrotolarsi';
export const FILARE = 'filarsela piano';
export const RITTA = 'drizzarsi a guardare';
export const FISCHIA = ' fischiando';
export const CHIUSO = 'restare chiuso';
export const SOCCHIUDE = 'socchiudersi e annusare';
export const APRE = 'riaprirsi';
export const ASPETTA_DENTRO = 'aspettare ancora';
export const AFFACCIA = 'mettere fuori il muso';
export const ESCE = 'uscire';
export const QUI = 'mangiare qui';
export const COPERTO = 'cercare semi nel folto';
export const SCORTA = 'tornare alla scorta';
export const ORECCHIO = 'fermarsi ad ascoltare';
export const SENTINELLA = 'fare la sentinella';
export const VICINO = 'brucare più vicino alla tana';
export const LONTANO = 'andare dove l’erba è alta';
export const SEPPELLISCE = 'seppellirla qui';
export const MANGIA = 'mangiarla subito';
export const ALTROVE = 'portarla lontano da chi guarda';

/** Ciò che si vede da fuori. */
export const STATO_PALLA = 'arrotolato a palla';
const STATO_NASO = 'socchiude gli aculei e annusa';
export const STATO_TANA = 'trattiene il fiato nella tana';
const STATO_SU = 'al sicuro su un tronco';
export const STATO_VEDETTA = 'fa la sentinella';
const STATO_RITTA = 'si drizza a guardare';
const STATO_ASCOLTA = 'si ferma con le orecchie tese';
const STATI_COSA = { [COPERTO]: 'trotterella verso il folto', [VICINO]: 'si sposta verso la tana', [LONTANO]: 'va dove l’erba è più alta' } as Record<string, string>;

/** Chi temono, e fin dove arrivano i sensi. Con `sly` si accorgono solo di chi è già venuto per loro. */
const MINACCE: Partial<Record<Kind, { near: number; of: readonly Beast[]; sly: readonly Beast[] }>> = {
  topo: FOES_DI('topo'), scoiattolo: FOES_DI('scoiattolo'), marmotta: FOES_DI('marmotta'),
  riccio: { near: 9, of: ['volpe', 'lupo', 'orso'], sly: [] },
};
/** Chi caccia a orecchio: fermi, per loro si esiste molto meno. */
const ORECCHIE = new Set<Kind>(['allocco', 'volpe']);
/** Chi arriva dall'aria non trova ostacoli, e un tronco in mezzo gli basta per mancare. */
const ALATI = new Set<Kind>(['allocco', 'aquila', 'corvo', 'cicogna']);
/** Che cosa lo fa trasalire quando non c'è niente. */
const FRUSCIO: Traccia = { id: 0, kind: 'allocco', name: 'un fruscio', x: 0, y: 0, vx: 0, vy: 0, sicuro: 0.5, come: 'udito', corre: 0 };

// La tabella sta in fauna.ts, che importa questo file: la si legge solo quando serve.
function FOES_DI(kind: Beast): { near: number; of: readonly Beast[]; sly: readonly Beast[] } {
  return { get near() { return FOES[kind]!.near; }, get of() { return FOES[kind]!.of; }, get sly() { return FOES[kind]!.sly; } };
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const verso = (a: { x: number; y: number }, x: number, y: number): number => Math.atan2(y - a.y, x - a.x);
const passi = (d: number): string => `${Math.max(1, Math.round(d))} ${Math.round(d) > 1 ? 'passi' : 'passo'}`;
const secondi = (s: number): string => (Math.abs(s) < 0.95 ? 'un attimo' : Math.round(Math.abs(s)) === 1 ? 'un secondo' : `${Math.round(Math.abs(s))} secondi`);
/** Quanto vale la pelle, rispetto a un pasto. */
const PELLE = 2.2;

// ------------------------------------------------------------------ ciò che sa del posto

export interface Posto { x: number; y: number }
/** I ripari che conosce o vede. Quello che non c'è, non c'è. */
export interface Ripari {
  tana?: Posto | null;
  /** Il punto coperto più vicino dalla parte giusta, e quanto nasconde. */
  folto?: (Posto & { copre: number }) | null;
  tronchi?: readonly (Posto & { id: number; s: number })[];
  /** Quanto è coperto dove sta. */
  qui?: number;
  /** I suoi che ancora non sanno, e quanto gli importa. */
  ignari?: number;
  panico?: number;
}

/**
 * Quanti secondi di vantaggio gli restano nel punto peggiore della strada, se parte fra `attesa` secondi. Chi insegue taglia: conta quando
 * potrebbe essere lì, non quando ci arriverebbe seguendolo. Negativo vuol dire che si incontrano.
 */
export function margine(a: Animal, t: Traccia, x: number, y: number, corsa: number, attesa = 0): number {
  const suo = Math.max(VERT[t.kind as Beast].run * (t.corre > 5 ? 0.8 : 0.95), Math.hypot(t.vx, t.vy));
  const io = dist(x - a.x, y - a.y) / Math.max(1, corsa);
  let m = Infinity;
  for (let i = 1; i <= 5; i++) {
    const k = i / 5;
    m = Math.min(m, dist(a.x + (x - a.x) * k - t.x, a.y + (y - a.y) * k - t.y) / suo - io * k - attesa - 0.12);
  }
  return m;
}
/** Da quei secondi, la probabilità di finire tra i denti. */
const preso = (m: number): number => 0.95 / (1 + Math.exp(2.6 * m));

/** Ordina ciò che ha provato in testa e sceglie. Chi sta già facendo una cosa parte con un piccolo vantaggio, di più se è tenace. */
function scegli(w: World, a: Animal, idee: Idea[]): Idea {
  const c = cervello(a);
  for (const i of idee) if (c.scelta?.nome === i.nome && Math.abs(giro(c.scelta.verso - i.verso)) < 0.8) i.vale += 0.03 * a.genes.firm;
  idee.sort((p, q) => q.vale - p.vale);
  c.t = w.time;
  c.idee = idee.slice(0, 5);
  return (c.scelta = idee[0]);
}

/** Ha un pericolo in testa: ci pensa. Restituisce sempre qualcosa, anche continuare. */
export function decide(w: World, a: Bestia, r: Ripari): Idea {
  const c = cervello(a);
  const t = c.traccia!;
  const corsa = credeDiCorrere(a) * (0.62 + 0.38 * Math.min(1, a.breath * 2.2));
  const d0 = dist(t.x - a.x, t.y - a.y);
  const via0 = verso(t, a.x, a.y);
  const v = dist(t.vx, t.vy);
  const fame = Math.max(1 - a.energy, Math.min(1, a.thirst));
  const qui = r.qui ?? 0;
  const near = MINACCE[a.kind]!.near;
  // Viene per lui? Uno che passa di traverso forse no.
  const viene = v > 1 ? Math.max(0, Math.cos(giro(Math.atan2(t.vy, t.vx) - via0))) ** 3 * clamp(v / 8, 0.4, 1) : 0.15;
  const vicino = Math.exp(-d0 / (near * 2.2));
  const addosso = d0 < 4 ? 0.5 : 0;
  const punta = clamp(Math.max(viene * Math.exp(-Math.max(0, d0 - near) / (near * 3)), addosso), 0, 1);
  const pelle = PELLE * (1.7 - 0.7 * a.genes.bold) * (1 + 0.5 * a.fear + 0.4 * (r.panico ?? 0)) * (0.35 + 0.65 * t.sicuro);
  const ali = ALATI.has(t.kind);
  const chi = t.id ? VERT[t.kind as Beast].article : 'qualcosa';
  const idee: Idea[] = [];
  const metti = (nome: string, x: number, y: number, passo: number, rischio: number, perde: number, dice: string, extra: Partial<Idea> = {}): Idea => {
    const k = clamp(rischio, 0, 0.97);
    const costo = passo * passo * (dist(x - a.x, y - a.y) / Math.max(1, corsa * Math.max(0.2, passo))) * 0.006;
    const idea: Idea = { nome, verso: x === a.x && y === a.y ? a.dir : verso(a, x, y), passo, x, y, vale: 0.4 - k * pelle - costo * 3 - perde, riesce: 1 - k, costo, rischio: k, dice, ...extra };
    idee.push(idea);
    return idea;
  };
  // Continuare: chi mastica fa rumore, si muove, e quando se ne accorge è tardi.
  const notato = clamp(Math.max(punta, 0.75 * vicino ** (a.kind === 'riccio' ? 1.6 : 1) * (1 - 0.6 * qui)), 0, 1);
  // Adesso cammina, ma può mettersi a correre.
  const scatta = Math.max(v, 0.6 * VERT[t.kind as Beast].run);
  // Restare adesso vuol dire correre dopo, se viene davvero: conta quanto è lontano il riparo.
  const casa = a.kind === 'scoiattolo' ? r.tronchi?.[0] : r.tana;
  const dopo = casa ? Math.min(margine(a, t, casa.x, casa.y, corsa, 1.5), d0 / scatta - 1) : (d0 - 4) / scatta - 0.9;
  metti(NONFUGGE, a.x, a.y, 0.2, notato * (a.kind === 'riccio' ? 0.55 : preso(dopo)), 0, `${chi} è a ${passi(d0)}: forse non viene per lui`);
  const scatto = 0.03 + 0.1 * fame;

  if (a.kind === 'riccio') {
    // Una palla di aculei si può solo rigirare: pochi ci riescono. Ma lì dentro non si mangia, e chi dorme a pancia piena non aspetta.
    metti(PALLA, a.x, a.y, 0, (0.06 + 0.05 * (t.kind === 'orso' ? 2 : 1)) * Math.max(notato, 0.5), 0.12 + 0.1 * fame, 'chiuso non lo apre quasi nessuno');
    if (d0 > 5) metti(IMMOBILE, a.x, a.y, 0, notato * 0.6 * (1 - 0.5 * qui), 0.03 + 0.05 * fame, 'fermo fa meno rumore, ma l’odore resta');
    const f = r.folto;
    if (f) {
      const m = margine(a, t, f.x, f.y, corsa);
      metti(FILARE, f.x, f.y, 1, clamp(notato + 0.15, 0, 1) * (0.6 * preso(m) + 0.35 * (1 - f.copre)), scatto, `il folto è a ${passi(dist(f.x - a.x, f.y - a.y))}, e lui non corre`);
    }
    return scegli(w, a, idee);
  }

  // Fermi: per chi ascolta si sparisce, per chi guarda solo se c'è qualcosa davanti; per chi fiuta mai del tutto.
  const spento = t.kind === 'allocco' ? 0.27 : t.kind === 'volpe' ? 0.4 - 0.2 * qui : t.kind === 'biscia' || t.kind === 'vipera' ? 0.8 : 0.7 - 0.5 * qui;
  const vista = viene > 0.75 && v > 6 && d0 < 5 ? 1 : spento;
  if (a.kind !== 'marmotta') metti(IMMOBILE, a.x, a.y, 0, clamp(Math.max(punta, 0.5 * vicino), 0, 1) * vista, 0.03 + 0.09 * fame, ORECCHIE.has(t.kind) ? `${chi} ascolta: se non fa rumore non lo trova` : 'chi sta fermo si nota meno');

  const tana = r.tana;
  const dt = tana ? dist(tana.x - a.x, tana.y - a.y) : Infinity;
  if (tana && dt < 90) {
    const m = margine(a, t, tana.x, tana.y, corsa);
    const k = clamp(notato + 0.25, 0, 1) * preso(m);
    metti(TANA, tana.x, tana.y, 1, k, scatto + (a.kind === 'marmotta' ? 0.05 : 0), m > 0 ? `è a ${passi(dt)}: ci arriva con ${secondi(m)} di vantaggio` : `è a ${passi(dt)}: ${chi} ci arriva prima`);
    if (a.kind === 'marmotta') {
      // Guardare meglio costa un secondo di vantaggio: se ce n'è, sapere chi è vale più della corsa.
      const poi = margine(a, t, tana.x, tana.y, corsa, 1.2);
      metti(RITTA, a.x, a.y, 0, clamp(notato + 0.02, 0, 1) * preso(poi), 0.01 + 0.04 * fame - 0.2 * vicino * Math.max(viene, 1 - t.sicuro), `se parte fra un secondo gli resta ancora ${poi > 0 ? secondi(poi) : 'niente'}`);
    }
  }
  if (a.kind !== 'scoiattolo' && r.folto && (!tana || dt > 7)) {
    const f = r.folto;
    const m = margine(a, t, f.x, f.y, corsa);
    metti(FOLTO, f.x, f.y, 1, clamp(notato + 0.25, 0, 1) * clamp(preso(m) + (0.45 - 0.45 * f.copre) * (ali ? 0.8 : 1), 0, 0.95), scatto + 0.02, `a ${passi(dist(f.x - a.x, f.y - a.y))} ci si vede poco`);
  }
  if (d0 < 6 && v > 4) for (const s of [1.35, -1.35]) {
    // All'ultimo momento: chi è lanciato non sa girare, e un topo sì.
    const [x, y] = [a.x + Math.cos(via0 + s) * 6, a.y + Math.sin(via0 + s) * 6];
    metti(SCARTO, x, y, 1, clamp(0.55 - 0.02 * v + (viene > 0.6 ? 0 : 0.2), 0.25, 0.8), scatto + 0.05, `${chi} è lanciato: non gira stretto come lui`);
  }
  if (a.kind === 'scoiattolo') {
    for (const p of r.tronchi ?? []) {
      const d = dist(p.x - a.x, p.y - a.y);
      // La parte opposta a quella da cui arriva: il tronco in mezzo.
      const h = Math.atan2(p.y - t.y, p.x - t.x);
      const [x, y] = [p.x + Math.cos(h) * 1.4, p.y + Math.sin(h) * 1.4];
      const m = margine(a, t, x, y, corsa);
      const esposto = ali ? 0.16 : 0.02;
      const attorno = d < 4;
      metti(attorno ? DIETRO : TRONCO, x, y, 1, clamp(notato + 0.2, 0, 1) * clamp(preso(m) + esposto * (1.3 - 0.5 * p.s), 0, 0.95), scatto + 0.002 * d, attorno ? `il tronco resta fra lui e ${chi}` : `l’albero è a ${passi(d)}${m > 0 ? ', e ci arriva prima' : ', ma glielo tagliano'}`, { albero: p.id });
    }
    // Un solo «salire sul tronco» nel pannello, il migliore: gli altri restano scartati.
    idee.sort((p, q) => q.vale - p.vale);
    for (let i = idee.length - 1; i > 0; i--) if (idee.findIndex((o) => o.nome === idee[i].nome) < i) idee.splice(i, 1);
  }
  if (a.kind === 'marmotta' && (r.ignari ?? 0) > 0) {
    // Fischiare salva chi bruca a testa bassa e dice a tutti dov'è lui. Chi è già sulla soglia rischia poco, chi è lontano di più.
    const gioco = 0.02 + 0.12 * Math.min(1, dt / 40) * notato;
    for (const i of idee.filter((o) => o.nome === TANA || o.nome === RITTA)) {
      const vale = i.vale + Math.min(0.45, 0.22 * r.ignari!) * t.sicuro * clamp(vicino * 1.6 + viene, 0, 1) - gioco;
      idee.push({ ...i, nome: i.nome + FISCHIA, vale, segnala: true, dice: `avvisa ${r.ignari! < 1.5 ? 'chi gli bruca accanto' : 'la colonia'}, e si fa notare` });
    }
  }
  return scegli(w, a, idee);
}

// ------------------------------------------------------------------ accorgersi

/** Le stesse distanze di sempre: gli audaci lasciano avvicinare, chi è spaventato no, chi sta di vedetta vede più in là. */
function raggio(a: Bestia, near: number, allerta: boolean, cover: number): number {
  if (allerta) return near * 1.7 + 6;
  return near * a.genes.sense * (a.state === STATO_VEDETTA || a.state === STATO_RITTA ? 1.7 : 1) * clamp(1.9 - 0.95 * a.genes.bold + 0.5 * a.fear, 0.6, 1.8) * (1.55 - 0.7 * cover) * (1 + 0.06 * Math.min(6, a.band));
}
function scorge(w: World, a: Bestia, allerta: boolean, cover: number): { b: Animal; come: 'vista' | 'udito' | 'olfatto' } | null {
  const io = MINACCE[a.kind]!;
  const least = raggio(a, io.near, allerta, cover);
  let meglio: { b: Animal; come: 'vista' | 'udito' | 'olfatto' } | null = null;
  let conta = least;
  const largo = least * (a.kind === 'marmotta' ? 4 : 1.6);
  for (const b of w.fauna.cacciatori) {
    const dx = b.x - a.x;
    if (dx > largo || dx < -largo || b === a || b.dead || b.gone) continue;
    const k = b.kind as Beast;
    const mio = b.target === a.id;
    if (!(io.of.includes(k) || (mio && io.sly.includes(k))) || (k === 'aquila' && !b.moving) || (k === 'volpe' && b.z > 0.5) || hidden(b) || /^(dorme|cova|riposa)/.test(b.state)) continue;
    const d = dist(dx, b.y - a.y);
    // Chi lo punta si tradisce: lo fissa, e rallenta. Chi è di vedetta lo nota da lontano.
    const peso = (mio && a.kind === 'marmotta' ? 2.6 : 1) * (allerta ? 1 : w.mente.knows(w, a, b));
    if (d / peso >= conta) continue;
    const striscia = b.state === CREEP ? 1.25 + 1.3 * w.paura.cover(w, b.x, b.y) : 1;
    const sente = d * striscia <= io.near * 0.5;
    // Un riccio vede poco e fiuta molto; gli altri, oltre a dove arrivano le orecchie, devono vederlo.
    let come: 'vista' | 'udito' | 'olfatto';
    if (a.kind === 'riccio') come = d < 5 ? 'vista' : sente ? 'udito' : 'olfatto';
    else if (w.vista.vede(a, b)) come = 'vista';
    else if (sente) come = 'udito';
    else continue;
    // L'ala dell'allocco non fa rumore, e spesso non la si sente affatto.
    if (k === 'allocco' && !allerta && !w.rng.chance(0.6)) continue;
    conta = d / peso;
    meglio = { b, come };
  }
  return meglio;
}

const FUGGE = (s: string): boolean => s === 'fugge';
const chiuso = (s: string): boolean => s === STATO_PALLA || s === STATO_NASO;
const dimentica = (c: Cervello): void => {
  c.traccia = null;
  c.scelta = null;
  c.idee = [];
  c.guarda = 0;
};

/** Il primo momento: avvisa chi gli sta accanto, se lo ricorda, lascia perdere tutto il resto. */
function trasale(w: World, a: Bestia, t: Traccia, forte: boolean): void {
  a.fear = Math.min(1, a.fear + (forte ? 0.35 : 0.1));
  a.target = 0;
  a.errand = null;
  const foe = w.animal(t.id);
  const mio = foe?.target === a.id;
  if (mio) w.paura.scare(a.x, a.y, 0.14);
  if (foe && forte) w.mente.remember(w, a, { of: 'pericolo', what: mio ? 'inseguito' : 'avvisato', x: a.x, y: a.y, who: foe.id, name: foe.name, kind: foe.kind, force: mio ? 0.95 : 0.5 });
}

// ------------------------------------------------------------------ al riparo: quando uscire

/**
 * Da dentro non si vede niente: l'ultima cosa che sa è vecchia ogni secondo di più. Pesa quel dubbio contro la fame; in mezzo c'è una via
 * di mezzo, mettere fuori il muso, che costa poco e dice la verità.
 */
export function decideUscita(w: World, a: Bestia, da: number): Idea {
  const c = cervello(a);
  const t = c.traccia;
  const fame = Math.max(1 - a.energy, Math.min(1, a.thirst));
  const palla = a.kind === 'riccio';
  const dubbio = clamp((0.45 + 0.5 * (t?.sicuro ?? 0.2) + 0.25 * a.fear) * Math.exp(-da / (5 + 7 * a.fear)), 0, 0.97);
  const pelle = 0.9 * (1.7 - 0.7 * a.genes.bold);
  const ora = `l’ultima volta ${t?.id ? `era ${VERT[t.kind as Beast].article}` : 'era un rumore'}, ${secondi(da)} fa`;
  const idea = (nome: string, vale: number, rischio: number, dice: string): Idea => ({ nome, verso: a.dir, passo: 0, x: a.x, y: a.y, vale, riesce: 1 - rischio, costo: 0, rischio, dice });
  return scegli(w, a, [
    idea(palla ? CHIUSO : ASPETTA_DENTRO, 0.3 - 0.05 * dubbio, 0.05 * dubbio, palla ? 'dentro gli aculei nessuno lo tocca' : ora),
    idea(palla ? SOCCHIUDE : AFFACCIA, 0.34 + 0.06 * fame - 0.3 * dubbio * pelle, 0.3 * dubbio, 'costa poco, e toglie il dubbio'),
    idea(palla ? APRE : ESCE, 0.33 + 0.32 * fame - dubbio * pelle, dubbio, fame > 0.5 ? 'la fame conta più del dubbio' : 'sarà andato via'),
  ]);
}
/** Vero se resta al riparo. */
function aspetta(w: World, a: Bestia): boolean {
  const c = cervello(a);
  a.moving = false;
  a.vel = 0;
  // Chi è finito dentro senza averci pensato, o da una partita salvata prima, comincia a contare adesso.
  if (!c.guarda) c.guarda = w.time;
  if (c.traccia) c.traccia.sicuro *= Math.exp(-DT / 9);
  if ((w.tick + a.id) % 10) return true;
  const s = decideUscita(w, a, w.time - c.guarda);
  if (s.nome === ASPETTA_DENTRO || s.nome === CHIUSO) {
    if (a.state === STATO_NASO) a.state = STATO_PALLA;
    return true;
  }
  // Anche chi ha deciso di uscire mette fuori prima il naso: se il pericolo è ancora lì, si ricomincia da capo.
  const chi = scorge(w, a, true, 0);
  if (chi) {
    percepisce(w, a, chi.b, chi.come, DT);
    c.guarda = w.time;
    return true;
  }
  if (s.nome === AFFACCIA || s.nome === SOCCHIUDE) {
    if (a.kind === 'riccio') a.state = STATO_NASO;
    if (c.traccia) c.traccia.sicuro *= 0.35;
    c.guarda -= 4;
    return true;
  }
  w.paura.escapes++;
  dimentica(c);
  return w.fauna.calm(a);
}

// ------------------------------------------------------------------ quando arriva qualcuno

/** I ripari che ha intorno, guardati adesso. */
function ripari(w: World, a: Bestia, t: Traccia): Ripari {
  const den = a.home ? w.fauna.den(a.home) : undefined;
  const r: Ripari = { qui: w.paura.cover(w, a.x, a.y), tana: den && (a.kind === 'topo' || a.kind === 'marmotta') ? den : null };
  if (a.kind === 'scoiattolo') {
    const tr: (Posto & { id: number; s: number; d: number })[] = [];
    w.treesNear(a.x, a.y, 40, (p, d) => {
      if (w.sturdy(p)) tr.push({ x: p.x, y: p.y, id: p.id, s: p.s, d });
    });
    r.tronchi = tr.sort((p, q) => p.d - q.d || p.id - q.id).slice(0, 5);
  } else {
    const [x, y] = w.paura.refuge(w, a, t.x, t.y);
    r.folto = { x, y, copre: w.inside(x, y, 4) ? w.paura.cover(w, x, y) : 0 };
  }
  if (a.kind === 'marmotta') {
    r.ignari = 0;
    r.panico = 0;
    for (const b of w.fauna.others('marmotta')) {
      if (b === a || b.dead || b.gone || hidden(b) || dist(b.x - a.x, b.y - a.y) > 50) continue;
      if (FUGGE(b.state)) r.panico = Math.min(1, r.panico! + 0.4);
      else if (!b.cervello?.traccia) r.ignari! += b.motherId === a.id || b.id === a.motherId ? 1 : 0.25 + 0.5 * w.mente.bond(w, a, b);
    }
  }
  return r;
}

/** Chi può essere mangiato si guarda intorno, si fa un'idea del pericolo e sceglie. Falso se può pensare ad altro. */
export function vigila(w: World, a: Bestia, fauna: Fauna): boolean {
  const c = cervello(a);
  if (a.state === STATO_TANA || a.state === STATO_SU || chiuso(a.state)) return aspetta(w, a);
  // Una scelta di pascolo scade: chi ormai fa altro non ci sta più pensando.
  if (!c.traccia && c.idee.length && (w.time - c.t > 6.5 || (a.state === STATO_VEDETTA && c.scelta?.nome !== SENTINELLA))) c.idee = [];
  if (hidden(a)) return false;
  const io = MINACCE[a.kind]!;
  const corre = FUGGE(a.state);
  const allerta = corre || a.state === STILL || a.state === STATO_RITTA;
  const ogni = allerta || c.traccia ? 1 : 2;
  if ((w.tick + a.id) % ogni === 0) {
    const cover = c.traccia || a.kind !== 'topo' ? w.paura.cover(w, a.x, a.y) : 0.2;
    const chi = scorge(w, a, allerta, cover);
    if (chi) {
      const nuovo = c.traccia?.id !== chi.b.id;
      percepisce(w, a, chi.b, chi.come, DT * ogni);
      if (nuovo) {
        c.scelta = null;
        fauna.warn(a, chi.b);
        w.mente.sight(w, a, chi.b);
      }
    } else if (c.traccia) {
      immagina(c.traccia, DT * ogni);
      // Fuggendo ogni ombra lo tiene in corsa; fermo, il silenzio lo convince prima.
      if (c.traccia.sicuro < (corre ? 0.35 : 0.45)) dimentica(c);
    } else if (a.kind === 'marmotta' && w.time - fauna.alarm.t < 2.5 && w.time > fauna.alarm.t && dist(fauna.alarm.x - a.x, fauna.alarm.y - a.y) < 50) {
      // Un fischio non dice chi né dove: si immagina il peggio, che stia arrivando dalla parte di chi ha fischiato.
      const h = Math.atan2(a.y - fauna.alarm.y, a.x - fauna.alarm.x) + 0.5 * w.rng.gauss();
      const d = 24 + 8 * w.rng.next();
      c.traccia = { ...FRUSCIO, kind: 'aquila', name: 'il fischio di un’altra', x: a.x - Math.cos(h) * d, y: a.y - Math.sin(h) * d, vx: Math.cos(h) * 14, vy: Math.sin(h) * 14, sicuro: 0.9 };
      c.scelta = null;
    } else if (a.kind === 'topo' && a.moving && w.light < 0.6 && w.rng.chance(0.0009 * (1 + a.fear))) {
      // Una foglia che cade fa lo stesso rumore di un'ala. Chi non si è mai fermato per una foglia non ha avuto nipoti.
      const h = w.rng.range(0, Math.PI * 2);
      c.traccia = { ...FRUSCIO, x: a.x + Math.cos(h) * 8, y: a.y + Math.sin(h) * 8, vx: -Math.cos(h) * 4, vy: -Math.sin(h) * 4 };
      c.scelta = null;
    }
  }
  const t = c.traccia;
  if (!t) {
    if (corre || a.state === STILL || a.state === STATO_RITTA) {
      if (corre) {
        w.paura.escapes++;
        w.tell(a, `è scampat${a.female ? 'a' : 'o'} a un agguato`);
      }
      return fauna.calm(a);
    }
    return a.state === HIDING || a.state === 'corre al riparo' ? fauna.recover(a, w.paura.cover(w, a.x, a.y)) : false;
  }
  const d = dist(t.x - a.x, t.y - a.y);
  if (!c.scelta || w.time - c.t > (d < io.near ? 0.2 : 0.5)) decide(w, a, ripari(w, a, t));
  const s = c.scelta!;
  if (s.nome === NONFUGGE) {
    if (allerta) fauna.calm(a);
    return false;
  }
  if (!allerta) trasale(w, a, t, s.passo > 0.5 || s.nome === PALLA);
  if (s.segnala && w.time - fauna.alarm.t > 3) {
    // Il fischio salva tutta la colonia, anche chi non ha visto niente.
    fauna.alarm = { x: a.x, y: a.y, t: w.time };
    if (t.id) w.noteOnce('fischio', YEAR, `Un fischio acuto: la marmotta ${a.name} ha visto ${VERT[t.kind as Beast].article}. In un attimo il pascolo è vuoto.`, 'pericolo');
  }
  if (s.passo < 0.05) {
    a.moving = false;
    a.vel = 0;
    if (s.nome === PALLA) {
      a.state = STATO_PALLA;
      c.guarda = w.time;
      w.noteOnce('palla', YEAR, `Il riccio ${a.name} ha sentito ${t.id ? VERT[t.kind as Beast].article : 'qualcosa'} e si è chiuso a palla: aspetterà, con il naso tra gli aculei.`, 'nota');
    } else {
      a.state = a.kind === 'marmotta' ? STATO_RITTA : STILL;
      a.timer = 3;
      a.fear = Math.min(1, a.fear + DT * 0.05);
    }
    return true;
  }
  a.state = 'fugge';
  a.energy -= DT / 160;
  a.breath = Math.max(0, a.breath - DT / (WIND[a.kind] ?? 20));
  // Senza fiato si rallenta, e chi è malato non ne ha mai abbastanza.
  const run = VERT[a.kind].run * (0.62 + 0.38 * Math.min(1, a.breath * 2.2));
  if (s.nome.startsWith(TANA)) {
    const den = fauna.den(a.home);
    if (den && w.go(a, den.x, den.y, 0, run) < 1) {
      a.state = STATO_TANA;
      c.guarda = w.time;
    }
    return true;
  }
  const albero = s.albero ? w.tree(s.albero) : undefined;
  if (albero) {
    if (w.go(a, s.x, s.y, dist(s.x - a.x, s.y - a.y) > 2.4 ? 0 : 13 * albero.s, run) < 0.8 && a.z > 4) {
      a.state = STATO_SU;
      a.moving = false;
      c.guarda = w.time;
    }
    return true;
  }
  if (w.go(a, s.x, s.y, 0, run) < 1.2) c.t = -9;
  return true;
}

// ------------------------------------------------------------------ quando non c'è nessuno: dove mangiare, e quando guardare

/** Quanto sente pericoloso un posto: quello che ricorda, quello che lo copre, la paura che ha addosso. */
const esposto = (w: World, a: Animal, x: number, y: number): number => (w.inside(x, y, 4) ? clamp((0.1 + 0.5 * w.mente.fear(w, a, x, y) + 0.3 * a.fear) * (1.15 - 0.75 * w.paura.cover(w, x, y)), 0, 1) : 1);

/** Ogni pochi secondi chi cerca da mangiare si chiede se è il posto giusto. Vero se adesso fa altro. */
export function pasto(w: World, a: Bestia, fauna: Fauna): boolean {
  const c = cervello(a);
  if (a.kind === 'riccio' || c.traccia) return false;
  const s = c.scelta;
  if (s && w.time < c.finoA) {
    if (s.nome === ORECCHIO || s.nome === SENTINELLA) {
      a.moving = false;
      a.vel = 0;
      a.state = s.nome === ORECCHIO ? STATO_ASCOLTA : STATO_VEDETTA;
      return true;
    }
    const va = STATI_COSA[s.nome];
    if (va) {
      a.target = 0;
      a.state = va;
      if (w.go(a, s.x, s.y, 0, VERT[a.kind].walk * 1.15) < 1.5) {
        c.finoA = 0;
        [a.tx, a.ty] = [a.x, a.y];
      }
      return true;
    }
  }
  if ((w.tick + a.id) % 40) return false;
  const nuova = a.kind === 'topo' ? pastoTopo(w, a) : a.kind === 'marmotta' ? pastoMarmotta(w, a, fauna) : null;
  if (!nuova) return false;
  const durata = nuova.nome === ORECCHIO ? 1.6 : nuova.nome === SENTINELLA ? 7 : STATI_COSA[nuova.nome] ? 9 : 0;
  c.finoA = durata ? w.time + durata : 0;
  if (nuova.nome === SCORTA) return fauna.dig(a);
  return false;
}
const idea = (a: Animal, nome: string, x: number, y: number, vale: number, rischio: number, dice: string): Idea => ({ nome, verso: x === a.x && y === a.y ? a.dir : verso(a, x, y), passo: x === a.x && y === a.y ? 0 : 0.35, x, y, vale, riesce: 1 - clamp(rischio, 0, 1), costo: 0, rischio: clamp(rischio, 0, 1), dice });

/** Il topo: semi allo scoperto, semi al coperto, la scorta che si ricorda, o un momento con le orecchie tese. */
export function pastoTopo(w: World, a: Bestia): Idea {
  const fame = 1 - a.energy;
  const boccone = 0.1 + 0.5 * fame;
  const qui = esposto(w, a, a.x, a.y);
  const inverno = w.season === 3 || w.yearPhase < 0.1;
  // D'inverno sotto la neve non c'è quasi più niente.
  const resa = inverno ? 0.3 : 1;
  const idee = [
    idea(a, QUI, a.x, a.y, boccone * resa - 0.5 * qui, qui, qui > 0.14 ? 'qui è troppo scoperto' : 'è coperto abbastanza'),
    idea(a, ORECCHIO, a.x, a.y, 0.22 * qui + 0.3 * a.fear - 0.25 * fame, qui * 0.3, 'chi mastica non sente'),
  ];
  let posto: Posto | null = null;
  let top = qui - 0.015;
  for (let i = 0; i < 5; i++) {
    const h = a.dir + (i - 2) * 1.2;
    const [x, y] = [a.x + Math.cos(h) * 13, a.y + Math.sin(h) * 13];
    if (!w.inside(x, y, 9) || !w.firm(x, y)) continue;
    const e = esposto(w, a, x, y);
    if (e >= top) continue;
    top = e;
    posto = { x, y };
  }
  if (posto) idee.push(idea(a, COPERTO, posto.x, posto.y, boccone * resa * 0.9 - 0.5 * top - 0.02, top, `là si è più nascosti: rischio ${Math.round(top * 100)} invece di ${Math.round(qui * 100)}`));
  const m = inverno && !a.errand ? w.mente.cache(w, a, 170) : undefined;
  if (m) {
    const d = dist(m.x - a.x, m.y - a.y);
    idee.push(idea(a, SCORTA, m.x, m.y, 0.25 + boccone - 0.5 * qui - 0.0008 * d, qui + 0.0006 * d, `si ricorda una scorta a ${passi(d)} da qui`));
  }
  return scegli(w, a, idee);
}

/** La marmotta: ogni passo lontano dal buco è un secondo di corsa in più; e se nessuno guarda, tocca a qualcuno. */
export function pastoMarmotta(w: World, a: Bestia, fauna: Fauna): Idea | null {
  const den = a.home ? fauna.den(a.home) : undefined;
  if (!den) return null;
  const fame = 1 - a.energy;
  const corsa = credeDiCorrere(a);
  let vedette = 0;
  let bocche = 0;
  for (const b of fauna.others('marmotta')) {
    if (b === a || b.dead || b.gone || hidden(b) || dist(b.x - a.x, b.y - a.y) > 50) continue;
    if (b.state === STATO_VEDETTA) vedette++;
    else bocche += b.motherId === a.id ? 1 : 0.35;
  }
  const occhi = 1 / (1 + 0.9 * vedette + 0.12 * bocche);
  const erba = (x: number, y: number): number => w.paura.grass[w.paura.zone(x, y)];
  const rischio = (x: number, y: number): number => clamp(esposto(w, a, x, y) * occhi * (0.25 + dist(x - den.x, y - den.y) / corsa / 2.2), 0, 1);
  const prova = (nome: string, x: number, y: number, dice: string, perde = 0): Idea => {
    const r = rischio(x, y);
    return idea(a, nome, x, y, (0.1 + 0.5 * fame) * erba(x, y) - 0.9 * r - perde, r, dice);
  };
  const d0 = dist(den.x - a.x, den.y - a.y);
  const secs = (d: number): string => `il buco è a ${secondi(d / corsa)} di corsa`;
  // Chi ha già una meta dolce non la lascia per dell'erba: i frutti riempiono più in fretta, e il tempo del cammino è speso.
  const frutti = /mirtilli|more|lamponi|bacche|cinorrodi/.test(a.state);
  const idee = [prova(QUI, a.x, a.y, frutti ? `ci sono i frutti, e ${secs(d0)}` : secs(d0))];
  if (frutti) idee[0].vale += (0.1 + 0.5 * fame) * Math.max(0, 1.2 - erba(a.x, a.y));
  // Mentre cammina non bruca.
  const strada = 0.15 * (0.1 + 0.5 * fame);
  if (d0 > 12) idee.push(prova(VICINO, a.x + ((den.x - a.x) / d0) * Math.min(14, d0 - 4), a.y + ((den.y - a.y) / d0) * Math.min(14, d0 - 4), secs(Math.max(4, d0 - 14)), 0.02 + strada));
  let meglio: Idea | undefined;
  for (let i = 0; i < 5; i++) {
    const h = a.id * 1.7 + w.tick * 0.11 + i * 1.257;
    const [x, y] = [a.x + Math.cos(h) * 20, a.y + Math.sin(h) * 20];
    if (!w.inside(x, y, 9) || !w.firm(x, y) || w.steep(x, y) > w.ledge('marmotta') || erba(x, y) < erba(a.x, a.y) + 0.04) continue;
    const p = prova(LONTANO, x, y, `là ce n’è di più, ma ${secs(dist(x - den.x, y - den.y))}`, 0.025 + strada);
    if (!meglio || p.vale > meglio.vale) meglio = p;
  }
  if (meglio) idee.push(meglio);
  // Fare la guardia non riempie la pancia: conviene se nessuno la fa già e c'è chi bruca a testa bassa.
  const r0 = rischio(a.x, a.y);
  if (mature(a)) idee.push(idea(a, SENTINELLA, a.x, a.y, (0.03 + 0.55 * r0 + 0.05 * Math.min(4, bocche)) / (1 + 3 * vedette) - 0.28 * fame, r0 * 0.3, vedette ? 'qualcuno guarda già' : bocche ? 'nessuno sta guardando per gli altri' : 'è sola: guarda per sé'));
  return scegli(w, a, idee);
}

/**
 * Lo scoiattolo con una ghianda tra le zampe: in pancia adesso, o sotto terra per l'inverno? E chi lo sta guardando la ruberebbe.
 * Vero se la seppellisce qui.
 */
export function ghianda(w: World, a: Bestia): boolean {
  const c = cervello(a);
  if (w.yearPhase < 0.45 || w.yearPhase > 0.75 || c.traccia) return false;
  if ((w.tick + a.id) % 40 === 0 || !c.scelta || w.time - c.t > 6) {
    const fame = 1 - a.energy;
    // Di scorte se ne ricorda fin che ha posto in testa.
    const scorte = a.memory.reduce((n, m) => n + (m.of === 'scorta' ? 1 : 0), 0);
    let ladri = 0;
    w.around(a.x, a.y, 14, (b) => {
      if (b !== a && (b.kind === 'scoiattolo' || b.kind === 'corvo') && !b.dead && !hidden(b) && w.vista.vede(a, b)) ladri++;
    });
    const tardi = clamp((w.yearPhase - 0.45) / 0.3, 0, 1);
    const serve = 0.34 + 0.12 * tardi - 0.012 * scorte;
    scegli(w, a, [
      idea(a, SEPPELLISCE, a.x, a.y, serve - 0.3 * Math.min(2, ladri), Math.min(0.9, 0.12 + 0.35 * ladri), scorte ? `ne ricorda già ${scorte}, e l’inverno è lungo` : 'non ha ancora una scorta'),
      idea(a, MANGIA, a.x, a.y, 0.06 + 0.62 * fame, 0.05, fame > 0.45 ? 'ha fame adesso' : 'ha la pancia quasi piena'),
      idea(a, ALTROVE, a.x + Math.cos(a.dir) * 20, a.y + Math.sin(a.dir) * 20, serve - 0.09, 0.12, ladri ? 'qualcuno lo sta guardando' : 'qui non lo guarda nessuno'),
    ]);
    if (c.scelta!.nome === ALTROVE) a.perch = 0;
  }
  return c.scelta!.nome === SEPPELLISCE;
}

// ------------------------------------------------------------------ ciò che il pannello mostra

/** Quello che solo loro sentono: il buco, il tronco, il fischio, il dubbio. */
export function sensazioniPiccole(w: World, a: Animal, di: (gruppo: 'dentro' | 'simili' | 'altri' | 'luogo', nome: string, forza: number, zona: 'olfatto' | 'vista' | 'udito' | 'memoria' | 'paura' | 'moto' | 'scelta') => void): void {
  const c = a.cervello;
  const t = c?.traccia;
  if (t && !t.id) di('altri', t.name, t.sicuro, 'udito');
  if (a.home && (a.kind === 'topo' || a.kind === 'marmotta') && !hidden(a)) {
    const den = w.fauna.den(a.home);
    if (den) di('luogo', 'la strada per la tana', clamp(1.1 - dist(den.x - a.x, den.y - a.y) / 60, 0.1, 1), 'memoria');
  }
  if (a.kind === 'scoiattolo' && a.z < 3) {
    const p = w.nearestTree(a.x, a.y, 40);
    if (p) di('luogo', 'il tronco più vicino', clamp(1.1 - dist(p.x - a.x, p.y - a.y) / 40, 0.1, 1), 'vista');
  }
  if (c?.guarda && (a.state === STATO_TANA || a.state === STATO_SU || chiuso(a.state))) di('dentro', 'non sa se è andato via', clamp(Math.exp(-(w.time - c.guarda) / 12), 0, 1), 'paura');
  if (a.kind === 'marmotta' && !hidden(a)) {
    if (w.time - w.fauna.alarm.t < 6 && dist(w.fauna.alarm.x - a.x, w.fauna.alarm.y - a.y) < 50) di('simili', 'un fischio d’allarme', clamp(1 - (w.time - w.fauna.alarm.t) / 6, 0.1, 1), 'udito');
    if (w.fauna.others('marmotta').some((b) => b !== a && b.state === STATO_VEDETTA && dist(b.x - a.x, b.y - a.y) < 50)) di('simili', 'una sentinella di guardia', 0.6, 'vista');
  }
  if (a.kind === 'topo' || a.kind === 'scoiattolo') {
    const n = a.memory.reduce((s, m) => s + (m.of === 'scorta' ? 1 : 0), 0);
    if (n) di('luogo', n > 1 ? 'le scorte che ricorda' : 'una scorta che ricorda', Math.min(1, 0.25 + n * 0.12), 'memoria');
  }
}
