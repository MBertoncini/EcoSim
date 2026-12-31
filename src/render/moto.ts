import { ANIMALS, VERT, type Beast } from '../sim/species.ts';
import type { Animal } from '../sim/world.ts';
import { postureCapriolo, rumina } from './capriolo.ts';
import { postureLepre } from './lepre.ts';
import { SPECIE, lunghezza } from './specie3d.ts';
import type { Corpo3D } from './moto3d.ts';
import type { Scalata } from './scalata.ts';
import type { Vivente } from './vivi3d.ts';

/**
 * Il movimento di ogni animale, ricordato da un fotogramma all'altro: a che punto è il passo,
 * quanto è veloce, in che posa sta e verso quale posa sta andando.
 * La simulazione dice solo dove si trova e cosa fa; tutto il resto nasce qui e non la influenza mai.
 */

/** I canali di una posa. Ognuno insegue il suo obiettivo con la propria prontezza. */
export const C = {
  neck: 0, head: 1, reach: 2, arch: 3, crouch: 4, pitch: 5, sit: 6, lie: 7, dead: 8, tail: 9,
  dx: 10, dz: 11, rear: 12, spread: 13, lid: 14, air: 15, coil: 16, wing: 17, kick: 18, nose: 19, roll: 20, zampa: 21,
} as const;
const CHANNELS = 22;

export type Act =
  | 'niente' | 'bruca' | 'strappa' | 'beve' | 'fiuta' | 'scava' | 'allerta' | 'striscia' | 'insegue' | 'fugge' | 'cozza' | 'pugni'
  | 'accoppia' | 'corteggia' | 'dorme' | 'ulula' | 'gratta' | 'gela' | 'ansima' | 'carica' | 'gioca' | 'sentinella' | 'sgranocchia'
  | 'canta' | 'tambura' | 'affonda' | 'batte' | 'zampa' | 'morta' | 'manca' | 'toglie' | 'sole' | 'attende' | 'pesca'
  | 'azzanna' | 'dimena' | 'voltata' | 'cede' | 'lecca' | 'cura'
  | 'orecchio' | 'stira' | 'pulisce' | 'lava' | 'rotola' | 'ritto' | 'liscia' | 'rumina';

const ACTS: [RegExp, Act][] = [
  [/^scava il (nido nel tronco|cunicolo)/, 'tambura'],
  [/^(raspa un giaciglio|scava )/, 'scava'],
  [/^(fruga nella casa|ha sentito dei piccoli|batte la zona|cerca (stecchi|rami|foglie|muschio|erba|piume))/, 'fiuta'],
  [/^(intreccia|imbottisce|ammucchia|prepara la lestra|ripulisce|raccoglie materiale)/, 'bruca'],
  [/^difende i piccoli/, 'carica'],
  [/^azzanna/, 'azzanna'],
  [/^si divincola/, 'dimena'],
  [/^si difende a/, 'voltata'],
  [/^cede sulle/, 'cede'],
  [/^accerchia/, 'insegue'],
  [/^accorre/, 'carica'],
  [/^(sbalzato|arretra ferito)/, 'manca'],
  [/^si lecca il muso/, 'lecca'],
  [/^si lecca le/, 'cura'],
  [/^si gratta dietro/, 'orecchio'],
  [/^si stira/, 'stira'],
  [/^si lecca il/, 'pulisce'],
  [/^si lava/, 'lava'],
  [/^si rotola/, 'rotola'],
  [/^si alza in piedi ad/, 'ritto'],
  [/^si liscia/, 'liscia'],
  [/^(mangia la (preda|carne)|imbecca)/, 'strappa'],
  [/^inghiotte/, 'allerta'],
  [/^(segue la madre|cede il passo|si ritira|torna in un posto|ricorda dove)/, 'niente'],
  [/^(veglia|si ferma dove|aspetta ancora)/, 'attende'],
  [/^(guarda il duello|ringhia)/, 'allerta'],
  [/^(cerca ancora|saluta)/, 'fiuta'],
  [/^dissotterra/, 'scava'],
  [/^(si scontra a testa|si batte)/, 'cozza'],
  [/^fa a pugni/, 'pugni'],
  [/^si accoppia/, 'accoppia'],
  [/^(dorme|riposa|in letargo|accucciato|cova|allatta)/, 'dorme'],
  [/^(fugge|corre al riparo|guizza)/, 'fugge'],
  [/^si finge morta/, 'morta'],
  [/^(resta immobile|si nasconde)/, 'gela'],
  [/^si avvicina di soppiatto/, 'striscia'],
  [/^carica/, 'carica'],
  [/^gioca/, 'gioca'],
  [/^(manca la preda|si ritrova|respinto)/, 'manca'],
  [/(una femmina|una lupa|un’orsa|in coppia|sui ghiaioni)/, 'corteggia'],
  [/^(scatta|insegue|piomba|affonda|scivola|plana|scende in|punta una)/, 'insegue'],
  [/^riprende fiato/, 'ansima'],
  [/^(mangia una carcassa|ruba il miele)/, 'strappa'],
  [/^beve/, 'beve'],
  [/^pesca/, 'pesca'],
  [/^(bruca|mangia ghiande|raccoglie)/, 'bruca'],
  [/^(sgranocchia|seppellisce|mangia )/, 'sgranocchia'],
  [/^(scava|rivolta)/, 'scava'],
  [/^(fiuta|segue|cerca bacche|fa scorta|ha perso la preda|va a cercare|cerca ghiande)/, 'fiuta'],
  [/^aspetta il suo turno/, 'attende'],
  [/^ulula/, 'ulula'],
  [/^si gratta/, 'gratta'],
  [/^fa la sentinella/, 'sentinella'],
  [/^(drizza|annusa|alza la testa|scruta|si ferma ad|al sicuro|ascolta|si guarda)/, 'allerta'],
  [/^(canta|gracchia)/, 'canta'],
  [/^(tambura|cerca larve)/, 'tambura'],
  [/^batte il becco/, 'batte'],
  [/^sta ferma su una zampa/, 'zampa'],
  [/^toglie le zecche/, 'toglie'],
  [/^prende il sole/, 'sole'],
];
const known = new Map<string, Act>();
export function actOf(state: string): Act {
  let a = known.get(state);
  if (!a) {
    a = ACTS.find(([r]) => r.test(state))?.[1] ?? 'niente';
    // «Affonda il becco» ha un gesto tutto suo.
    if (state === 'affonda il becco') a = 'affonda';
    known.set(state, a);
  }
  return a;
}

/** Gesti brevi, che si sovrappongono alla posa. */
export type Shot = 'balzo' | 'morso' | 'inciampo' | 'scrollata' | 'risveglio';
const LASTS: Record<Shot, number> = { balzo: 0.55, morso: 1.5, inciampo: 0.7, scrollata: 1.1, risveglio: 2.2 };

/** Quanto in fretta ogni canale raggiunge l'obiettivo, al secondo. */
const RATE = new Float32Array(CHANNELS).fill(6);
RATE[C.neck] = 5;
RATE[C.head] = 7;
RATE[C.reach] = 4.5;
RATE[C.pitch] = 6;
RATE[C.lie] = 2.2;
RATE[C.sit] = 3.5;
RATE[C.dx] = 7;
RATE[C.lid] = 16;
RATE[C.air] = 6;
RATE[C.coil] = 1.1;
RATE[C.wing] = 5;
RATE[C.roll] = 2.6;
RATE[C.zampa] = 4;

const sat = (v: number): number => Math.min(1, Math.max(0, v));
/** Rumore dolce tra -1 e 1, diverso per ognuno: gesti involontari, sguardi, esitazioni. */
export function drift(id: number, t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const h = (n: number): number => {
    const s = Math.sin(n * 127.1 + id * 311.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f);
}
/** Come `drift`, ma a scatti: si ferma, poi si sposta di colpo. */
export function glance(id: number, t: number): number {
  const i = Math.floor(t);
  const f = Math.min(1, (t - i) * 6);
  const h = (n: number): number => {
    const s = Math.sin(n * 78.233 + id * 37.719) * 24634.6345;
    return (s - Math.floor(s)) * 2 - 1;
  };
  return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f);
}

/** Chi ha le zampe corte fa passi più corti: vale per il disegno e per la strada percorsa. */
export const PASSO: Partial<Record<Beast, number>> = { riccio: 0.42, topo: 0.68, marmotta: 0.68, cinghiale: 0.86, orso: 0.86 };

export class Moto {
  /** Fase del passo, in cicli, e del battito d'ali. */
  phase: number;
  flap: number;
  /** Quanto si sta muovendo, 0..1, e a quale velocità di simulazione. */
  go = 0;
  speed = 0;
  /** Peso di ogni andatura: passo, trotto, galoppo, balzi. */
  gait = new Float32Array([1, 0, 0, 0]);
  /** Il verso: passa per lo zero quando l'animale si gira. */
  yaw = 0;
  side = 1;
  /** Orologio proprio: rallenta e accelera con la simulazione, ma senza diventare frenetico. */
  t: number;
  pose = new Float32Array(CHANNELS);
  want = new Float32Array(CHANNELS);
  /** Tremiti e strappi: si sommano alla posa senza passare dall'inseguimento, che li spegnerebbe. */
  quick = new Float32Array(CHANNELS);
  act: Act = 'niente';
  /** Da quanto dura l'azione presente. */
  since = 0;
  shot: Shot | '' = '';
  shotT = 0;
  /** Quanto è aperto il pelo bianco della groppa di un capriolo in allarme, 0..1. */
  specchio = 0;
  /** Visibile, 0..1: entra ed esce dalle tane senza sparire di colpo. */
  seen = 0;
  /** Ultimo fotogramma in cui è stato disegnato. */
  stamp = 0;
  x = 0;
  y = 0;
  z = 0;
  climb = 0;
  /** Quota del terreno sotto chi veleggia: sale e scende rispetto all'orizzonte, non al pendio. */
  suolo = 0;
  meals: number;
  /** Ciò che tiene in bocca o tra gli artigli, e per quanto ancora. */
  prey: Animal | null = null;
  preyT = 0;
  /** Quanto ne resta, 0..1. */
  resta = 1;
  /** Quanta acqua ha nel pelo, 0..1. */
  zuppo = 0;
  /** È caduto sulle ginocchia prima di morire. */
  ceduto = false;
  /** Spostamento verso il rivale o la compagna. */
  ox = 0;
  oy = 0;
  climbTo = 0;
  /** Quanto correva quando è caduto. */
  crash = 0;
  /** La scia dei serpenti: punti già percorsi, il più recente in testa. */
  trail: [number, number][] = [];
  run = 0;
  fresh = true;
  /** L'albero su cui si arrampica. */
  scala: Scalata | null = null;
  /** Il corpo in tre dimensioni. */
  corpo: Corpo3D | Vivente | null = null;
  /** L'ultima posa, e da quanto dura: da lontano si rinnova una volta ogni tanto. */
  ossa: Float32Array | null = null;
  /** Da lontano: ciò che si era disegnato, da ripetere un fotogramma su due. */
  copia: { flat: Float32Array; mid: Float32Array; aria: Float32Array; corpi: unknown[] } | null = null;
  attesa = 0;
  /** A che altezza da terra il muso cerca la preda, in unità di mondo; senza, cerca il suolo. */
  presa: number | null = null;
  /** Verso imposto da chi gli sta di fronte; altrimenti vale quello della simulazione. */
  dir: number | null = null;

  constructor(readonly a: Animal) {
    this.phase = (a.id * 0.618) % 1;
    this.flap = a.id;
    this.t = (a.id * 7.31) % 60;
    this.meals = a.meals;
  }

  /** Aggrappato alla corteccia: schiacciato sul tronco, senza le pose che si fanno solo in piano. */
  aggrappa(): void {
    for (const c of [C.sit, C.lie, C.rear, C.pitch, C.dz, C.roll, C.kick, C.zampa, C.arch, C.dx]) this.want[c] = this.quick[c] = 0;
    this.want[C.crouch] = 0.65;
    this.want[C.spread] = 0.5;
    this.want[C.neck] = Math.max(0.1, this.want[C.neck]);
  }

  /** Avanza di un fotogramma. `dt` è il tempo dell'animazione, `sim` quello trascorso nella simulazione. */
  advance(x: number, y: number, z: number, dt: number, sim: number, suolo = 0): number {
    const a = this.a;
    this.t += dt;
    this.since += dt;
    if (this.shot && (this.shotT += dt) > LASTS[this.shot]) this.shot = '';
    if (this.preyT > 0 && (this.preyT -= dt) <= 0) this.prey = null;
    let act = actOf(a.state);
    if (act === 'dorme' && rumina(this)) act = 'rumina';
    if (act !== this.act) {
      if (act === 'manca') this.play('inciampo');
      // Chi si sveglia da fermo si stira prima di fare altro.
      if ((this.act === 'dorme' || this.act === 'rumina') && this.since > 6 && !a.moving && act !== 'fugge' && act !== 'rumina' && act !== 'dorme') this.play('risveglio');
      this.act = act;
      this.since = 0;
    }
    if (this.fresh) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.suolo = suolo;
      this.fresh = false;
    }
    const d = Math.hypot(x - this.x, y - this.y);
    const lift = z + suolo - this.z - this.suolo;
    this.suolo = suolo;
    this.x = x;
    this.y = y;
    this.z = z;
    // Un salto di posizione (un viaggio, un prato ricaricato) non è un passo.
    if (d > 25 || dt <= 0) return 0;
    this.run += d;
    const v = sim > 0 ? d / sim : 0;
    const k = 1 - Math.exp(-dt * 9);
    this.speed += (v - this.speed) * k;
    this.climb += ((sim > 0 ? lift / sim : 0) - this.climb) * k;
    this.go += ((a.moving && v > 0.15 ? 1 : 0) - this.go) * (1 - Math.exp(-dt * 8));

    const c = Math.cos(a.dir);
    if (Math.abs(c) > 0.25) this.side = Math.sign(c);
    const wide = this.side * (0.8 + 0.2 * Math.abs(c));
    if (!this.yaw) this.yaw = wide;
    this.yaw += (wide - this.yaw) * (1 - Math.exp(-dt * 11));

    for (let i = 0; i < CHANNELS; i++) this.pose[i] += (this.want[i] - this.pose[i]) * (1 - Math.exp(-dt * RATE[i]));
    return d;
  }

  /** Fa avanzare il passo di quanto si è spostato: i piedi restano dove poggiano. */
  step(kind: Beast, size: number, dist: number, dt: number, hops: boolean): void {
    const v = VERT[kind];
    const k = 1 - Math.exp(-dt * 5);
    let quick = this.speed / Math.max(0.6, this.a.genes.speed);
    // Si cambia andatura con un po' di margine, altrimenti sul confine si balbetta.
    const ora = this.gait.indexOf(Math.max(...this.gait));
    let s1 = v.walk * (ora === 0 ? 1.4 : 1.2);
    let s2 = v.walk + (v.run - v.walk) * (ora === 2 ? 0.4 : 0.52);
    const s = SPECIE[kind];
    if (s) {
      // Come in natura, conta il numero di Froude: la velocità rispetto alla lunghezza delle zampe.
      // Un orso al passo e un topo al trotto possono andare uguale.
      const u = (size * s.lungo) / lunghezza(s);
      quick = this.speed / u / Math.sqrt(9.8 * s.spina[2][1]);
      s1 = ora === 0 ? 0.74 : 0.62;
      s2 = (this.act === 'fugge' || this.act === 'insegue' ? 0.85 : 1.3) * (ora === 2 ? 0.88 : 1);
      // Il capriolo che scappa non trotta: due passi e parte a balzi.
      if (kind === 'capriolo' && (this.act === 'fugge' || this.act === 'insegue')) {
        s1 = ora === 0 ? 0.3 : 0.24;
        s2 = ora === 2 ? 0.34 : 0.42;
      }
      if (kind === 'lupo') {
        // Il lupo viaggia al trotto appena può, e quando insegue o scappa si butta al galoppo.
        s1 = ora === 0 ? 0.46 : 0.38;
        if (this.act === 'fugge' || this.act === 'insegue') s2 = ora === 2 ? 0.52 : 0.6;
      }
    }
    // La lepre va a piccoli balzi finché può, poi si allunga al galoppo.
    const g = hops && !(kind === 'lepre' && quick > (ora === 2 ? 0.46 : 0.56)) ? 3 : quick < s1 && kind !== 'lepre' ? 0 : quick < s2 && kind !== 'lepre' ? 1 : 2;
    for (let i = 0; i < 4; i++) this.gait[i] += ((i === g ? 1 : 0) - this.gait[i]) * k;
    // In appoggio il piede arretra di quanto avanza il corpo: passo × quota d'appoggio = ampiezza in GAITS.
    const stride = size * (PASSO[kind] ?? 1) * (0.375 * this.gait[0] + 0.54 * this.gait[1] + 0.84 * this.gait[2] + 0.84 * this.gait[3]);
    // Quando il tempo corre le zampe non devono diventare un ventilatore.
    const most = size > 14 ? 2.1 : size > 8 ? 2.8 : 4.2;
    this.phase += Math.min(dist / stride, most * dt);
  }

  /** Il valore di un canale, tremiti compresi. */
  get(c: number): number {
    return this.pose[c] + this.quick[c] * Math.min(1, this.since * 3);
  }

  play(s: Shot): void {
    if (this.shot === s) return;
    this.shot = s;
    this.shotT = 0;
  }
  /** Inviluppo del gesto in corso: sale, tiene, scende. */
  blow(s: Shot): number {
    if (this.shot !== s) return 0;
    const t = this.shotT / LASTS[s];
    return sat(t * 6) * sat((1 - t) * 4);
  }
  /** Avanzamento 0..1 del gesto. */
  part(s: Shot): number {
    return this.shot === s ? sat(this.shotT / LASTS[s]) : 0;
  }
  /** Porta subito la posa all'obiettivo: chi compare sdraiato non si sdraia. */
  settle(): void {
    this.pose.set(this.want);
  }
}

/** L'ululato: prende fiato, tiene la nota, la lascia. 0..1. */
export function fiatoUlulo(m: Moto): number {
  const c = (m.t * 0.17 + m.a.id * 0.13) % 1;
  return sat(c * 6) * sat((0.82 - c) * 7);
}

/** Le abitudini di posa di una specie, in radianti e frazioni. */
export interface Habit {
  /** Collo, testa e allungo quando il muso è a terra; e quanto si abbassa davanti. */
  graze: [number, number, number, number];
  /** Quanto si alza il collo quando è all'erta. */
  proud: number;
  tail: number;
  /** Riposa seduto, come lepri e scoiattoli. */
  sits: number;
}

/** Sceglie la posa da raggiungere secondo ciò che l'animale sta facendo. */
export function posture(m: Moto, h: Habit, kind: Beast): void {
  const w = m.want;
  const { a, t, act } = m;
  const id = a.id;
  w.fill(0);
  const q = m.quick;
  q.fill(0);
  const go = m.go;
  const fast = m.gait[2] + m.gait[3] * 0.6;
  // Chi è fermo respira, sposta il peso e si guarda attorno.
  const idle = 1 - go;
  w[C.neck] = idle * (glance(id, t * 0.45) * 0.13 + 0.04) - go * fast * 0.34;
  w[C.head] = idle * glance(id + 5, t * 0.6) * 0.12 + go * fast * 0.2;
  w[C.tail] = h.tail + drift(id, t * 0.9) * 0.16 - fast * go * (h.tail + 0.05);
  if (kind === 'lupo') {
    // In viaggio il lupo porta la testa bassa, in linea con la schiena, e guarda avanti; la coda penzola.
    const viaggio = go * (m.gait[0] * 0.75 + m.gait[1]);
    w[C.neck] -= 0.64 * viaggio;
    w[C.head] += 0.24 * viaggio;
    w[C.tail] -= 0.3 * viaggio;
  }
  if (kind === 'orso') {
    // L'orso cammina con il muso sotto la linea delle spalle.
    const viaggio = go * (m.gait[0] + m.gait[1] + 0.5 * m.gait[2]);
    w[C.neck] -= 0.36 * viaggio;
    w[C.head] += 0.1 * viaggio;
  }
  w[C.sit] = h.sits * idle;
  w[C.lid] = (t * 0.27 + id * 0.37) % 1 < 0.04 ? 1 : 0;
  const down = (k: number): void => {
    const [n, d, r, p] = h.graze;
    w[C.neck] = n * k;
    w[C.head] = d * k;
    w[C.reach] = r * k;
    w[C.pitch] = -p * k;
    w[C.sit] *= 1 - k;
    w[C.nose] = k > 0.9 ? 1 : 0;
  };
  switch (act) {
    case 'bruca':
    case 'sgranocchia': {
      // Strappa qualche boccone, poi alza la testa e mastica guardandosi intorno.
      const spell = (t * 0.13 + id * 0.271) % 1;
      const watch = spell > 0.76 && a.fear < 0.9;
      if (h.sits && act === 'sgranocchia') {
        w[C.sit] = h.sits;
        w[C.rear] = 1;
        w[C.neck] = -0.35;
        w[C.head] = -0.2;
        q[C.head] = Math.sin(t * 19) * 0.045;
      } else if (watch) {
        w[C.neck] = h.proud * 0.6 + glance(id, t * 0.8) * 0.12;
        w[C.head] = 0;
        q[C.head] = Math.sin(t * 11) * 0.045;
      } else {
        down(1);
        const tug = (t * 1.15 + id) % 1;
        const bite = tug < 0.3 ? Math.sin((tug / 0.3) * Math.PI) : 0;
        q[C.neck] = bite * 0.09;
        q[C.head] = bite * 0.13 + Math.sin(t * 12) * 0.02;
        w[C.head] += drift(id, t * 1.3) * 0.12;
        w[C.reach] += drift(id + 3, t * 0.7) * 0.12;
      }
      break;
    }
    case 'strappa': {
      down(0.94);
      // Punta le zampe e tira all'indietro.
      const pull = Math.max(0, Math.sin(t * 3.1 + id));
      q[C.neck] = pull * 0.3;
      q[C.head] = pull * 0.2 + Math.sin(t * 17) * 0.09 * pull;
      w[C.dx] = -pull * 0.035;
      w[C.crouch] = 0.12 + pull * 0.1;
      break;
    }
    case 'azzanna': {
      // Denti affondati e zampe puntate: tira all'indietro, scuote la testa, riprende fiato dal naso.
      down(0.9);
      const tira = Math.max(0, Math.sin(t * 2.3 + id * 1.9));
      const scuote = Math.pow(Math.max(0, Math.sin(t * 0.9 + id)), 2);
      q[C.neck] = tira * 0.2 + Math.sin(t * 19) * 0.1 * scuote;
      q[C.head] = Math.sin(t * 19 + 0.7) * 0.2 * scuote;
      w[C.dx] = -tira * 0.03;
      w[C.crouch] = 0.3 + tira * 0.3;
      w[C.spread] = 0.7;
      w[C.sit] = 0;
      w[C.tail] = h.tail * 0.3;
      q[C.tail] = Math.sin(t * 3.4) * 0.12;
      break;
    }
    case 'dimena': {
      // Si inarca, scalcia, si butta avanti: più è ferita, meno ci riesce.
      const forza = 1 - 0.7 * a.ferite;
      const salta = Math.sin(t * 5.3 + id);
      q[C.pitch] = salta * 0.24 * forza;
      q[C.dz] = Math.pow(Math.max(0, Math.sin(t * 5.3 + id - 0.6)), 3) * 0.07 * forza;
      q[C.arch] = Math.cos(t * 5.3 + id) * 0.16 * forza;
      w[C.neck] = 0.3 * forza - 0.45 * a.ferite;
      q[C.neck] = Math.sin(t * 6.1) * 0.24 * forza;
      q[C.head] = Math.sin(t * 7.7 + 1) * 0.2;
      w[C.crouch] = 0.15 + 0.45 * a.ferite;
      w[C.spread] = 0.6;
      w[C.sit] = 0;
      w[C.lid] = 0;
      break;
    }
    case 'voltata': {
      const forza = 1 - 0.6 * a.ferite;
      w[C.sit] = 0;
      w[C.spread] = 0.7;
      if (kind === 'orso') {
        // Mezzo ritto, a menare zampate.
        const su = sat(0.6 + Math.sin(t * 1.3 + id) * 0.8) * forza;
        w[C.pitch] = 0.62 * su;
        w[C.rear] = su;
        w[C.kick] = 1;
        w[C.neck] = -0.15;
        q[C.head] = Math.sin(t * 9) * 0.1;
        w[C.crouch] = 0.1 + 0.3 * a.ferite;
      } else {
        // Il grugno va sotto e poi strappa verso l'alto: le zanne lavorano così.
        const c = (t * 1.15 + id * 0.3) % 1;
        const colpo = c < 0.55 ? -c / 0.55 : Math.sin(((c - 0.55) / 0.45) * Math.PI);
        w[C.neck] = -0.3;
        q[C.neck] = colpo * 0.42 * forza;
        q[C.head] = colpo * 0.55 * forza;
        q[C.pitch] = Math.max(0, colpo) * 0.13 * forza;
        q[C.dx] = Math.max(0, colpo) * 0.045 * forza;
        w[C.crouch] = 0.14 + 0.4 * a.ferite;
      }
      break;
    }
    case 'cede': {
      // Prima le ginocchia davanti, poi la groppa.
      const g = sat(m.since / 0.8);
      w[C.pitch] = -0.7 * g * (1 - sat((m.since - 1) / 1.1));
      w[C.lie] = sat((m.since - 0.7) / 1.1) * 0.92;
      w[C.neck] = -0.3 - 0.35 * g;
      q[C.neck] = Math.sin(t * 3.1) * 0.12;
      q[C.head] = Math.sin(t * 4.3) * 0.1;
      w[C.sit] = 0;
      w[C.lid] = m.since > 1.6 ? 0.6 : 0;
      break;
    }
    case 'lecca': {
      // Sazio, sdraiato a testa alta: si passa la lingua sul muso, poi sulle zampe.
      const zampe = (t * 0.07 + id * 0.31) % 1 > 0.5;
      w[C.lie] = 1;
      w[C.sit] = 0;
      w[C.tail] = 0.2;
      w[C.neck] = zampe ? h.graze[0] * 0.62 : 0.12 + glance(id, t * 0.3) * 0.12;
      w[C.head] = zampe ? h.graze[1] * 0.4 : 0.05;
      q[C.head] = Math.max(0, Math.sin(t * 6.5)) * (zampe ? 0.14 : 0.07);
      break;
    }
    case 'cura':
      // La testa girata sul fianco, colpi di lingua lenti e regolari.
      w[C.lie] = 1;
      w[C.sit] = 0;
      w[C.neck] = -0.12;
      w[C.head] = -0.25;
      q[C.head] = Math.sin(t * 5.5) * 0.13;
      q[C.neck] = Math.sin(t * 5.5 + 0.5) * 0.06;
      w[C.lid] = 0.3;
      break;
    case 'orecchio':
      // Seduto, la testa piegata di lato, la zampa di dietro che va velocissima.
      w[C.sit] = 1;
      w[C.neck] = -0.32;
      w[C.head] = 0.12;
      w[C.zampa] = m.since % 3.4 < 2.6 ? 1 : 0;
      q[C.neck] = Math.sin(t * 27) * 0.035 * m.pose[C.zampa];
      w[C.lid] = 0.7;
      break;
    case 'stira': {
      // Petto a terra e groppa in aria, poi si allunga in avanti; in fondo, lo sbadiglio.
      const c = (m.since % 5) / 5;
      const giu = sat(c * 6) * sat((0.5 - c) * 8);
      const su = sat((c - 0.5) * 7) * sat((0.95 - c) * 8);
      w[C.sit] = 0;
      w[C.pitch] = -0.62 * giu + 0.05 * su;
      w[C.dx] = -0.05 * giu + 0.05 * su;
      w[C.arch] = -0.35 * giu - 0.12 * su;
      w[C.neck] = 0.35 * giu + 0.42 * su;
      w[C.head] = 0.3 * giu + 0.35 * su;
      w[C.reach] = 0.3 * giu;
      w[C.tail] = h.tail + 0.4 * giu;
      w[C.lid] = giu + su > 0.4 ? 1 : 0;
      break;
    }
    case 'pulisce':
      // La testa girata sul fianco: denti e lingua, a colpetti.
      w[C.neck] = -0.3;
      w[C.head] = -0.3;
      q[C.head] = Math.sin(t * 8) * 0.12;
      q[C.neck] = Math.sin(t * 8 + 0.6) * 0.05 + drift(id, t * 0.8) * 0.12;
      w[C.sit] = kind === 'volpe' || kind === 'lupo' ? 0.7 : 0;
      w[C.lid] = 0.35;
      break;
    case 'lava':
      // In piedi sul sedere, le zampette che passano sul muso.
      w[C.sit] = 1;
      w[C.rear] = 1;
      w[C.neck] = -0.5 + Math.sin(t * 1.3) * 0.12;
      w[C.head] = -0.3;
      q[C.head] = Math.sin(t * 13) * 0.16;
      q[C.kick] = 0.35;
      w[C.lid] = 0.6;
      break;
    case 'rotola':
      w[C.lie] = 1;
      w[C.sit] = 0;
      w[C.roll] = m.since < 0.7 ? 0 : 1;
      w[C.neck] = 0.1;
      q[C.neck] = Math.sin(t * 3.7) * 0.2;
      q[C.head] = Math.sin(t * 4.6) * 0.2;
      q[C.arch] = Math.sin(t * 3.7 + 1) * 0.12;
      break;
    case 'ritto':
      // L'orso si alza per capire che cosa porta il vento.
      w[C.sit] = 0;
      w[C.pitch] = 1.27;
      w[C.rear] = 1;
      w[C.neck] = -0.35 + glance(id, t * 0.5) * 0.2;
      w[C.head] = -0.1;
      // Il muso sale a cercare l'odore, il corpo si bilancia sulle zampe di dietro.
      w[C.head] = 0.05 + 0.22 * drift(id + 6, t * 0.45);
      q[C.head] = Math.sin(t * 7) * 0.025;
      q[C.pitch] = Math.sin(t * 1.1) * 0.03 + Math.sin(t * 0.47 + id) * 0.025;
      break;
    case 'beve':
      down(0.97);
      q[C.head] = Math.sin(t * 7) * 0.035;
      w[C.crouch] = 0.1;
      w[C.spread] = 0.6;
      break;
    case 'pesca': {
      const dive = (t * 0.4 + id * 0.3) % 1 > 0.8 && go < 0.4;
      down(dive ? 1 : 0.45);
      w[C.crouch] = dive ? 0.25 : 0.05;
      break;
    }
    case 'fiuta':
      down(0.72 + drift(id, t * 0.8) * 0.2);
      q[C.head] = Math.sin(t * 9) * 0.05;
      w[C.head] += drift(id + 9, t * 1.7) * 0.2;
      break;
    case 'scava': {
      down(1);
      // Spinge col muso sotto le zolle e le ribalta.
      const heave = Math.pow(Math.max(0, Math.sin(t * 2.6 + id)), 2);
      q[C.head] = heave * 0.5 - 0.12;
      q[C.dx] = heave * 0.03;
      w[C.kick] = kind === 'orso' ? 0.8 : 0;
      break;
    }
    case 'allerta':
      w[C.neck] = h.proud + glance(id, t * 0.55) * 0.1;
      w[C.head] = -h.proud * 0.45 + glance(id + 4, t * 0.9) * 0.16;
      w[C.sit] *= 0.75;
      break;
    case 'gela':
      // Immobile: trattiene persino il respiro.
      w[C.crouch] = 0.62;
      w[C.neck] = -0.38;
      w[C.head] = 0.24;
      w[C.sit] = 0;
      w[C.lid] = 0;
      break;
    case 'striscia':
      w[C.crouch] = 0.5;
      w[C.neck] = -0.62;
      w[C.head] = 0.5;
      w[C.reach] = 0.2;
      w[C.tail] = h.tail * 0.2 + Math.sin(t * 2.4) * 0.07;
      w[C.sit] = 0;
      break;
    case 'insegue':
      w[C.neck] = -0.42;
      w[C.head] = 0.34;
      w[C.reach] = 0.14;
      w[C.tail] = Math.sin(t * 5) * 0.14;
      break;
    case 'fugge':
      w[C.neck] = kind === 'capriolo' || kind === 'camoscio' ? 0.1 : -0.3;
      w[C.head] = kind === 'capriolo' || kind === 'camoscio' ? -0.05 : 0.25;
      w[C.tail] = -0.05;
      break;
    case 'carica':
      down(0.42);
      w[C.crouch] = 0.12;
      q[C.head] = Math.sin(t * 13) * 0.14;
      break;
    case 'manca':
      w[C.neck] = -0.3 + glance(id, t * 1.4) * 0.3;
      w[C.tail] = h.tail * 0.4;
      break;
    case 'ansima':
      w[C.neck] = -0.3;
      w[C.head] = 0.1;
      q[C.head] = Math.sin(t * 15) * 0.04;
      w[C.crouch] = 0.06;
      q[C.crouch] = Math.sin(t * 15) * 0.025;
      q[C.dz] = Math.sin(t * 15) * 0.004;
      w[C.sit] = kind === 'volpe' || kind === 'lupo' ? 0.8 : h.sits;
      break;
    case 'attende':
      w[C.sit] = kind === 'volpe' || kind === 'lupo' ? 0.9 : 0;
      w[C.neck] = 0.1 + glance(id, t * 0.7) * 0.2;
      break;
    case 'ulula': {
      // Prende fiato, poi il muso sale e resta al cielo.
      const up = fiatoUlulo(m);
      w[C.neck] = -0.1 + up * 0.72;
      w[C.head] = up * (0.62 + Math.sin(t * 6) * 0.03);
      w[C.reach] = up * 0.18;
      // Metà del branco ulula in piedi.
      w[C.sit] = kind === 'lupo' && id % 2 ? 0 : 0.85;
      w[C.lid] = up > 0.4 ? 0.9 : 0;
      break;
    }
    case 'gratta':
      // Si strofina avanti e indietro contro la corteccia.
      q[C.dx] = Math.sin(t * 4.4) * 0.03;
      q[C.arch] = 0.1 + Math.sin(t * 4.4) * 0.1;
      q[C.dz] = Math.sin(t * 8.8) * 0.008;
      w[C.neck] = 0.24;
      w[C.head] = 0.22;
      w[C.lid] = 0.7;
      break;
    case 'dorme':
      w[C.lie] = 1;
      w[C.neck] = h.graze[0] * 0.5;
      w[C.head] = h.graze[1] * 0.55;
      w[C.tail] = 0.42;
      w[C.nose] = 0.85;
      w[C.sit] = 0;
      w[C.lid] = 1;
      break;
    case 'corteggia':
      w[C.neck] = -0.26 + Math.sin(t * 2.7) * 0.12;
      w[C.head] = 0.36 + drift(id, t * 2) * 0.12;
      w[C.reach] = 0.3;
      w[C.tail] = h.tail - 0.5;
      q[C.tail] = Math.sin(t * 6) * 0.14;
      break;
    case 'accoppia':
      if (a.female) {
        w[C.neck] = -0.24 + drift(id, t * 0.8) * 0.08;
        w[C.crouch] = 0.1;
        w[C.tail] = h.tail - 0.6;
        w[C.sit] = 0;
        w[C.spread] = 0.5;
      } else {
        const on = sat((m.since - 0.35) * 2.4);
        w[C.pitch] = 0.74 * on;
        w[C.rear] = on;
        w[C.arch] = on * 0.26;
        q[C.arch] = on * Math.sin(t * 9) * 0.06;
        q[C.dx] = on * Math.sin(t * 9) * 0.01;
        w[C.neck] = -0.42 * on;
        w[C.head] = -0.12 * on;
        w[C.sit] = 0;
        w[C.crouch] = 0.12 * on;
      }
      break;
    case 'gioca':
      w[C.neck] = -0.15;
      q[C.neck] = Math.sin(t * 6 + id) * 0.14;
      q[C.head] = Math.sin(t * 7.3) * 0.14;
      w[C.tail] = h.tail - 0.35;
      q[C.tail] = Math.sin(t * 13) * 0.3;
      q[C.dz] = Math.pow(Math.max(0, Math.sin(t * 3.3 + id)), 4) * 0.09;
      // Ogni tanto l'inchino: petto a terra e groppa in aria.
      if ((t * 0.21 + id * 0.17) % 1 > 0.82) w[C.pitch] = -0.3;
      break;
    default:
      break;
  }
  if (kind === 'capriolo') postureCapriolo(m, h);
  if (kind === 'lepre') postureLepre(m, h);
  if (m.shot === 'morso') {
    // Scuote la preda.
    const k = m.blow('morso');
    w[C.neck] -= 0.42 * k;
    q[C.neck] += Math.sin(t * 21) * 0.13 * k;
    q[C.head] += Math.sin(t * 21 + 0.8) * 0.3 * k;
    w[C.crouch] += 0.12 * k;
  }
  if (m.shot === 'balzo') {
    const p = m.part('balzo');
    const k = Math.sin(p * Math.PI);
    q[C.dz] += k * 0.17;
    q[C.pitch] += Math.cos(p * Math.PI) * 0.34 * Math.sqrt(k);
    q[C.arch] -= 0.2 * k;
    w[C.reach] += 0.2;
  }
  if (m.shot === 'risveglio' && m.pose[C.lie] < 0.5) {
    const k = m.blow('risveglio');
    w[C.pitch] -= 0.5 * k;
    w[C.arch] -= 0.3 * k;
    w[C.neck] += 0.3 * k;
    w[C.lid] = k;
  }
  if (m.shot === 'inciampo') {
    const p = m.part('inciampo');
    q[C.pitch] -= 0.2 * Math.sin(p * Math.PI);
    q[C.crouch] += 0.35 * Math.sin(p * Math.PI);
    w[C.neck] -= 0.3 * (1 - p);
  }
  if (a.ferite > 0.3 && act !== 'dorme') {
    // Chi è ferito tiene la testa bassa e la schiena curva.
    w[C.neck] -= 0.25 * a.ferite * (1 - w[C.lie]);
    w[C.crouch] += 0.12 * a.ferite;
    w[C.arch] += 0.12 * a.ferite;
  }
  if (a.ill && a.ill.load > 0.3) {
    w[C.neck] -= 0.22 * a.ill.load;
    w[C.crouch] += 0.08;
  }
}

/** Il duello: carica, urto, spinta, passo indietro. I due contendenti leggono lo stesso orologio. */
export function duel(m: Moto, clock: number, hare: boolean): number {
  const w = m.want;
  const q = m.quick;
  q.fill(0);
  if (hare) {
    // In piedi, a tirarsi sberle con le zampe davanti.
    w[C.sit] = 0;
    w[C.pitch] = 1.02;
    q[C.pitch] = Math.sin(clock * 5.2 + m.a.id) * 0.08;
    w[C.rear] = 1;
    w[C.kick] = 1;
    w[C.arch] = -0.05;
    w[C.neck] = -0.32;
    q[C.neck] = Math.sin(clock * 9 + m.a.id) * 0.1;
    w[C.head] = 0;
    q[C.dz] = Math.pow(Math.max(0, Math.sin(clock * 3.1 + m.a.id)), 6) * 0.1;
    return 0.2 + 0.05 * Math.sin(clock * 4.3);
  }
  const c = (clock * 0.36) % 1;
  let gap = 0;
  w[C.sit] = 0;
  // Corna basse per chi le ha; il cinghiale carica col grugno in avanti.
  const tusks = m.a.kind === 'cinghiale';
  w[C.neck] = tusks ? -0.34 : -0.95;
  w[C.head] = tusks ? -0.05 : -0.15;
  w[C.reach] = 0.25;
  if (c < 0.3) {
    // Si studiano a testa alta, poi abbassano le corna.
    gap = 0.24;
    if (c < 0.16) {
      w[C.neck] = 0.12;
      w[C.head] = -0.2;
      w[C.reach] = 0;
      w[C.kick] = 0.7;
    }
  } else if (c < 0.4) gap = 0.24 * (1 - (c - 0.3) / 0.1);
  else if (c < 0.82) {
    // Incastrati: chi spinge avanza, chi cede punta le zampe.
    const push = Math.sin(clock * 3.7) * 0.03;
    q[C.dx] = m.a.id % 2 ? push : -push;
    w[C.crouch] = 0.2;
    q[C.crouch] = Math.sin(clock * 7 + m.a.id) * 0.04;
    q[C.head] = Math.sin(clock * 8) * 0.1;
    w[C.arch] = 0.12;
    w[C.spread] = 0.7;
    if (c < 0.46) w[C.arch] = 0.34;
  } else gap = 0.24 * ((c - 0.82) / 0.18);
  return gap;
}

/** Un piccolo appena nato: prima si asciuga, poi prova ad alzarsi e ricade. */
export function newborn(m: Moto): void {
  const w = m.want;
  const age = m.a.age;
  if (age > 14 || ANIMALS[m.a.kind].flies) return;
  const { t, a } = m;
  if (age < 4) {
    w[C.lie] = 1;
    w[C.neck] = -0.5 + drift(a.id, t * 1.6) * 0.35;
    w[C.head] = drift(a.id + 2, t * 2) * 0.3;
    w[C.lid] = 1;
  } else {
    const up = sat((age - 4) / 2) * (0.75 + 0.25 * drift(a.id, t * 1.1));
    w[C.lie] = 1 - up * sat(1 + drift(a.id + 7, t * 0.8) * 1.5);
    w[C.spread] = 1;
    w[C.pitch] = drift(a.id + 1, t * 2.2) * 0.1;
    w[C.crouch] = 0.25 + drift(a.id + 4, t * 3) * 0.12;
    w[C.lid] = 0;
  }
}
