import { volaAquila } from './volo.ts';
import { Rng, hashCode, makeNoise } from './rng.ts';
import { Fauna, dependent, isBeast } from './fauna.ts';
import { STOCK, growAlgae, isAquatic, liveInWater, sameWater, stock, swim } from './pesci.ts';
import type { Zone } from './forme.ts';
import { Stirpe } from './stirpe.ts';
import { Paura } from './paura.ts';
import { Frutti } from './frutti.ts';
import { Cronaca } from './cronaca.ts';
import type { Cervello } from './cervello.ts';
import { zoppia } from './lotta.ts';
import { Salute, type Ill } from './salute.ts';
import { Mente, type Impegno, type Lampo, type Ricordo } from './mente.ts';
import { inesperto, type Pratica, type Voglia } from './istinto.ts';
import { OUTLET, SPRING, TORRENT, makeAcqua, type Acqua, type Pond, type Site } from './acqua.ts';
import { aloof, attraction, clashing, dryness, frost, misplaced, native, nature, onLand, parched, relief, spend, upkeep, warmth, BEAST, LAND } from './geni.ts';
import { LAPSE, TREELINE, makeTerra, type Biome, type Terra } from './terra.ts';
import { HOPPER_ADULT, hopper, stockHoppers } from './cavallette.ts';
import { around, settle, solid } from './ostacoli.ts';
import { falcata, GAMBE, scivola } from './passo.ts';
import { Rilievo } from './rilievo.ts';
import { Massi } from './massi.ts';
import { Vista } from './vista.ts';
import { Clima, LEAD, PLACES, parseCode } from './clima.ts';
import { ANIMALS, EGGS, FLOWERS, SEASONS, VERT, makeName, type Beast, type Kind, type Layer, type Boccone } from './species.ts';

/** Lato dei prati nuovi rispetto a quelli della prima edizione: l'area è quindici volte tanto, e gli animali sono pochi e lontani. */
export const SCALE = 3.9;
/** Le misure di ogni edizione, dalla prima: i salvataggi di allora restano apribili. */
export const EDIZIONI: readonly number[] = [1, 26 / 15, 2.6, SCALE];
/** Un valore per ogni edizione del prato; il quarto, se manca, è come il terzo. */
export const perScala = <T>(scale: number, primo: T, secondo: T, terzo: T, quarto: T = terzo): T => (scale > 3 ? quarto : scale > 2 ? terzo : scale > 1 ? secondo : primo);
export const CELL = 2;
/** Misure del mondo aperto. Cambiano solo passando a un prato di un'altra edizione. */
export let W = 1200;
export let H = 800;
export let GW = W / CELL;
export let GH = H / CELL;
export const DT = 0.1;
/** Da quanto lontano uno scoiattolo si aggrappa al tronco della sua meta. */
const PRESA = 2.4;
export const SEASON = 120;
export const YEAR = SEASON * 4;
/** Due giorni per stagione: abbastanza lunghi perché ognuno mangi, beva e si muova prima di notte. */
export const DAY = SEASON / 2;
/** I mesi del calendario e del clima non seguono i giorni. */
export const MONTH = YEAR / 12;
/** L'ora di un momento, 0..24. Di giorno le ore passano più piano: il sole sta su per due terzi del tempo. */
export const oraDi = (time: number): number => {
  const f = (((time % DAY) + DAY) % DAY) / DAY;
  return 24 * f + (4 / Math.sqrt(3)) * Math.sin(f * Math.PI * 2);
};
/** Quanto crescono piante e alghe a parità di luce: con il giorno più lungo, in un anno ne nascerebbero troppe. */
export const LUCE = 0.75;

const BUCKET = 6;
let BW = 0;
let BH = 0;
const RANGE = 10;
let RW = 0;
let RH = 0;
/** Celle larghe per gli alberi e per chi bruca. */
const PLOT = 40;
let PW = 0;
let PH = 0;
let measured = 0;
export function measure(scale: number): void {
  if (scale === measured) return;
  measured = scale;
  W = Math.round((1200 * scale) / CELL) * CELL;
  H = Math.floor((800 * scale) / CELL) * CELL;
  GW = W / CELL;
  GH = H / CELL;
  BW = Math.ceil(W / BUCKET);
  BH = Math.ceil(H / BUCKET);
  RW = Math.ceil(W / RANGE);
  RH = Math.ceil(H / RANGE);
  PW = Math.ceil(W / PLOT);
  PH = Math.ceil(H / PLOT);
}
measure(SCALE);
/** Le misure vanno fissate prima che il mondo prepari le sue griglie. */
class Sheet {
  readonly scale: number;
  constructor(scale: number) {
    measure(scale);
    this.scale = scale;
  }
}
/** Fasce di quota in cui si misura la neve. */
export const BANDS = 9;
/** Quanta acqua dà la neve che si scioglie, rispetto alla pioggia. */
const MELT = 26;
/** Portata oltre la quale un torrente è in piena. */
export const FLOOD = 1.5;
/** Chi guada anche in piena, e chi è troppo lento perché valga la pena raccontarlo. */
const BIG = new Set<Kind>(['capriolo', 'lupo', 'orso', 'camoscio', 'cinghiale']);
const SLOW = new Set<Kind>(['lucertola', 'riccio', 'vipera']);
/** Quanta acqua attraversa a nuoto di sua volontà, in unità di mondo. L'orso non ci pensa nemmeno: ci entra e basta. */
const NUOTO: Partial<Record<Beast, number>> = { capriolo: 120, cinghiale: 130, lupo: 110, volpe: 65, camoscio: 45, lepre: 40, marmotta: 14, scoiattolo: 14, riccio: 14, topo: 10 };

export interface Genes {
  hue: number;
  size: number;
  speed: number;
  sense: number;
  /** Quanto regge il gelo: 1 è il valore tipico. */
  cold: number;
  /** Quanto regge la sete. */
  dry: number;
  /** Difese dalle malattie: chi ne ha di più consuma di più. */
  immune: number;
  /** Audacia: chi ne ha tanta mangia in pace, e scappa tardi. */
  bold: number;
  /** Memoria: quanti ricordi regge e quanto durano. Chi ne ha di più consuma di più. */
  mind: number;
  /** Tenacia: quanto porta avanti ciò che ha cominciato, anche con la fame. */
  firm: number;
  /** Non fa nulla e non costa nulla: cambia solo per caso, e serve da confronto. */
  idle: number;
}
/** Una riga nella vita di un animale. */
export interface Page {
  t: number;
  text: string;
}
/** Qualcosa che vale la pena di andare a vedere adesso. */
export interface Scene {
  key: string;
  t: number;
  x: number;
  y: number;
  id: number;
  weight: number;
  text: string;
}
/** Un posto, e se c'è anche qualcuno. */
export interface Spot {
  x: number;
  y: number;
  id?: number;
}

export interface Plant {
  id: number;
  sp: number;
  x: number;
  y: number;
  age: number;
  maxAge: number;
  /** Crescita 0..1. */
  size: number;
  health: number;
  bloom: number;
  nectar: number;
  aphids: number;
  /** Formiche che stanno proteggendo gli afidi di questa pianta. */
  guards: number;
  pollinated: boolean;
  hue: number;
  tall: number;
  gen: number;
  /** Tratti del polline ricevuto. */
  pollenHue: number;
  pollenTall: number;
  dead: boolean;
}

export interface Tree {
  id: number;
  /** 0 quercia, 1 betulla, 2 abete, 3 ginepro. */
  sp: number;
  x: number;
  y: number;
  /** Grandezza attuale, 1 = un bell'albero adulto. */
  s: number;
  /** Grandezza che raggiungerà da adulto. */
  full: number;
  age: number;
  maxAge: number;
  state: 'vivo' | 'secco' | 'tronco';
  /** Da quanto è morto, o caduto. */
  t: number;
  /** Ghiande o pigne a terra, 0..1. */
  nuts: number;
}

/** Il padre, ricordato dalla femmina fino alla deposizione. */
export interface Sire {
  id: number;
  name: string;
  gen: number;
  genes: Genes;
}

export interface Animal {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  dir: number;
  age: number;
  maxAge: number;
  energy: number;
  /** Avanzamento di stadio (bruco, crisalide), carico trasportato (ape, formica). */
  load: number;
  state: string;
  target: number;
  tx: number;
  ty: number;
  timer: number;
  cooldown: number;
  genes: Genes;
  female: boolean;
  mother: string;
  father: string;
  children: number;
  gen: number;
  name: string;
  home: number;
  moving: boolean;
  dead: boolean;
  pollen: { sp: number; hue: number; tall: number } | null;
  /** Compagno durante l'accoppiamento. */
  partner: number;
  /** Seme conservato: una femmina con `sire` è fecondata e cerca dove deporre. */
  sire: Sire | null;
  motherId: number;
  fatherId: number;
  /** Corteggiatore più recente e quando si è fatto avanti. */
  suitor: number;
  suitorTick: number;
  dance: number;
  /** Per le uova: di quale specie e quante. */
  of: Layer | null;
  clutch: number;
  /** Prede catturate. */
  meals: number;
  /** Ha assaggiato una coccinella e non lo rifarà. */
  wary: boolean;
  killer: Hunter | null;
  /** Vertebrati: cibo portato ai piccoli, posatoio, quanto ancora sta fermo. */
  cargo: number;
  perch: number;
  stay: number;
  /** Consanguineità, 0..1: 0.25 è figlio di due fratelli. */
  inbred: number;
  /** Coda della lucertola, 0..1: si stacca e ricresce. */
  tail: number;
  /** Sete dei grandi mammiferi, 0..1: a 1 comincia a pesare. */
  thirst: number;
  /** La femmina che sta corteggiando. */
  crush: number;
  /** In viaggio: non è nel prato. */
  gone: boolean;
  /** Spavento, 0..1: chi è scampato a un agguato resta guardingo. */
  fear: number;
  /** Fiato, 0..1: finisce correndo. */
  breath: number;
  /** Velocità di chi cammina, in unità al secondo: si prende e si perde poco per volta. */
  vel: number;
  /** Chi cammina e non avanza: dov'era all'ultimo controllo, da quanti controlli è fermo, e fino a quando gira al largo verso `giroX`, `giroY`. */
  sostaX: number;
  sostaY: number;
  fermo: number;
  giro: number;
  giroX: number;
  giroY: number;
  ill: Ill | null;
  /** Malattie da cui è guarito e che non può riprendere. */
  scars: number;
  /** Zecche addosso, 0..1. */
  ticks: number;
  /** Ferite aperte, 0..1: rallentano, poi si chiudono. */
  ferite: number;
  /** Ciò che tiene in bocca o tra gli artigli: chi era, o un pezzo di carne. */
  bocca: Kind | Boccone;
  /** Secondi di pasto che gli restano, e quanta energia ne ricaverà ancora. */
  pasto: number;
  boccone: number;
  /** Semi mangiati, da lasciare altrove. */
  seeds: { sp: number; t: number } | null;
  /** Il canto imparato da giovane, 0..1. */
  song: number;
  /** Con chi si sta battendo. */
  rival: number;
  /** Compagni di branco nei dintorni. */
  band: number;
  /** I fatti notevoli della sua vita. */
  story: Page[];
  /** Ciò che ricorda, i ricordi che gli tornano in mente e ciò che lo spingono a fare. */
  memory: Ricordo[];
  recall: Lampo | null;
  errand: Impegno | null;
  /** Cosa vuole, da quando, e se c'è arrivato: vedi istinto.ts. */
  mira: Voglia;
  miraDa: number;
  compiuto: boolean;
  /** Cosa la vita gli ha insegnato a portare a termine. */
  pratica: Pratica;
  /** Ciò che crede, immagina e ha imparato chi sceglie da sé: vedi cervello.ts. */
  cervello: Cervello | null;
}
/** Ciò che un animale appena nato non ha ancora. Serve anche ai prati salvati prima. */
export const unmarked = (): Pick<Animal, 'fear' | 'breath' | 'vel' | 'sostaX' | 'sostaY' | 'fermo' | 'giro' | 'giroX' | 'giroY' | 'ill' | 'scars' | 'ticks' | 'ferite' | 'bocca' | 'pasto' | 'boccone' | 'seeds' | 'song' | 'rival' | 'band' | 'story' | 'memory' | 'recall' | 'errand' | 'mira' | 'miraDa' | 'compiuto' | 'pratica' | 'cervello'> => ({ fear: 0, breath: 1, vel: 0, sostaX: 0, sostaY: 0, fermo: 0, giro: 0, giroX: 0, giroY: 0, ill: null, scars: 0, ticks: 0, ferite: 0, bocca: '', pasto: 0, boccone: 0, seeds: null, song: 0.5, rival: 0, band: 0, story: [], memory: [], recall: null, errand: null, mira: '', miraDa: 0, compiuto: true, pratica: inesperto(), cervello: null });

export interface Queen {
  name: string;
  age: number;
  maxAge: number;
  genes: Genes;
  /** Geni del maschio incontrato nel volo nuziale: bastano per tutta la vita. */
  sire: Genes;
  gen: number;
}

export interface Brood {
  /** 0..24: uovo, larva da 6, pupa da 14. */
  age: number;
  caste: 'operaia' | 'fuco' | 'regina';
}

export interface Nest {
  id: number;
  type: 'alveare' | 'formicaio';
  x: number;
  y: number;
  food: number;
  /** Ultima fonte di cibo segnalata: danza delle api, pista delle formiche. */
  tip: number;
  timer: number;
  queen: Queen | null;
  brood: Brood[];
  workers: number;
  drones: number;
  orphan: boolean;
  /** Varroa: acari che succhiano la covata, 0..1. */
  mites: number;
}

export interface Corpse {
  x: number;
  y: number;
  kind: Kind;
  t: number;
  taken: boolean;
  /** Carne rimasta: solo i vertebrati più grossi lasciano una carcassa. */
  meat: number;
  full: number;
  dir: number;
  /** La tana di chi l'ha abbattuta: quella carne è loro. */
  di?: number;
}

export interface Spray {
  x: number;
  y: number;
  r: number;
  t: number;
}

export type Tone = 'nota' | 'nascita' | 'morte' | 'pericolo' | 'stagione';

export interface DiaryEntry {
  time: number;
  text: string;
  tone: Tone;
  /** Dov'è successo, e a chi. */
  at?: Spot;
}

export type EggKey = `uova_${Layer}`;
export type YoungKey = `piccoli_${Beast}`;
export type Counts = Record<Exclude<Kind, 'uovo'> | EggKey | YoungKey | 'fiori' | 'afidi' | 'covata' | 'covata_formica', number>;
/** Chi può mangiare qualcuno. */
export type Hunter = Kind;

const COUNT_KEYS: (keyof Counts)[] = [
  'fiori', 'afidi', 'ape', 'fuco', 'regina', 'covata', 'uova_farfalla', 'bruco', 'crisalide', 'farfalla', 'uova_coccinella', 'larva', 'pupa', 'coccinella',
  'formica', 'covata_formica', 'uova_ragno', 'ragno', 'uova_rana', 'girino', 'rana', 'vespa',
  'cinciallegra', 'uova_cinciallegra', 'piccoli_cinciallegra', 'topo', 'piccoli_topo', 'lepre', 'piccoli_lepre', 'riccio', 'piccoli_riccio',
  'volpe', 'piccoli_volpe', 'allocco', 'uova_allocco', 'piccoli_allocco',
  'capriolo', 'piccoli_capriolo', 'lupo', 'piccoli_lupo', 'orso', 'piccoli_orso', 'corvo', 'uova_corvo', 'piccoli_corvo',
  'picchio', 'uova_picchio', 'piccoli_picchio', 'rondine', 'uova_rondine', 'piccoli_rondine', 'cicogna', 'uova_cicogna', 'piccoli_cicogna',
  'lucertola', 'uova_lucertola', 'biscia', 'uova_biscia',
  'cavalletta', 'uova_cavalletta', 'pipistrello', 'piccoli_pipistrello', 'camoscio', 'piccoli_camoscio', 'marmotta', 'piccoli_marmotta', 'aquila', 'uova_aquila', 'piccoli_aquila',
  'gruccione', 'uova_gruccione', 'piccoli_gruccione', 'vipera', 'scoiattolo', 'piccoli_scoiattolo',
  'cinghiale', 'piccoli_cinghiale', 'pettirosso', 'uova_pettirosso', 'piccoli_pettirosso', 'cuculo', 'uova_cuculo', 'piccoli_cuculo',
  'scardola', 'uova_scardola', 'trota', 'uova_trota', 'luccio', 'uova_luccio', 'uova_libellula', 'ninfa', 'libellula', 'uova_effimera', 'larvetta', 'effimera', 'uova_gerride', 'gerride',
];

export const LARVA_AGE = 6;
export const PUPA_AGE = 14;
export const BROOD_TIME = 24;

/** Corteggiamento e accoppiamento, per specie. */
const MATING: Partial<Record<Kind, { court: string; secs: number; cost: [number, number]; rest: [number, number]; adult: number }>> = {
  farfalla: { court: 'corteggia', secs: 5, cost: [0.22, 0.12], rest: [30, 22], adult: 0 },
  coccinella: { court: 'segue l’odore di una femmina', secs: 6, cost: [0.1, 0.06], rest: [40, 25], adult: 0 },
  ragno: { court: 'segue il filo di una femmina', secs: 5, cost: [0.1, 0.1], rest: [130, 60], adult: 110 },
  rana: { court: 'nuota verso una femmina', secs: 9, cost: [0.2, 0.1], rest: [260, 40], adult: 170 },
  cinciallegra: { court: 'canta per una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 30], adult: VERT.cinciallegra.adult },
  topo: { court: 'segue una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 25], adult: VERT.topo.adult },
  lepre: { court: 'insegue una femmina', secs: 4, cost: [0.1, 0.08], rest: [0, 25], adult: VERT.lepre.adult },
  riccio: { court: 'gira intorno a una femmina', secs: 6, cost: [0.1, 0.08], rest: [0, 40], adult: VERT.riccio.adult },
  volpe: { court: 'risponde al richiamo di una femmina', secs: 6, cost: [0.1, 0.05], rest: [0, 60], adult: VERT.volpe.adult },
  allocco: { court: 'risponde al canto di una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 60], adult: VERT.allocco.adult },
  capriolo: { court: 'segue una femmina', secs: 4, cost: [0.1, 0.08], rest: [0, 40], adult: VERT.capriolo.adult },
  lupo: { court: 'corteggia una lupa', secs: 6, cost: [0.1, 0.05], rest: [0, 60], adult: VERT.lupo.adult },
  orso: { court: 'segue le orme di un’orsa', secs: 7, cost: [0.08, 0.08], rest: [0, 80], adult: VERT.orso.adult },
  corvo: { court: 'fa acrobazie per una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 60], adult: VERT.corvo.adult },
  picchio: { court: 'tambura per una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 40], adult: VERT.picchio.adult },
  rondine: { court: 'insegue in volo una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 30], adult: VERT.rondine.adult },
  cicogna: { court: 'batte il becco per una femmina', secs: 5, cost: [0.1, 0.05], rest: [0, 60], adult: VERT.cicogna.adult },
  lucertola: { court: 'insegue una femmina', secs: 4, cost: [0.1, 0.05], rest: [90, 30], adult: VERT.lucertola.adult },
  biscia: { court: 'striscia dietro a una femmina', secs: 7, cost: [0.1, 0.05], rest: [300, 60], adult: VERT.biscia.adult },
  scardola: { court: 'nuota intorno a una femmina', secs: 3, cost: [0.15, 0.08], rest: [240, 25], adult: 130 },
  trota: { court: 'affianca una femmina sulla ghiaia', secs: 4, cost: [0.15, 0.1], rest: [300, 30], adult: 200 },
  luccio: { court: 'segue una femmina tra le canne', secs: 5, cost: [0.12, 0.08], rest: [300, 40], adult: 260 },
  libellula: { court: 'danza davanti a una femmina', secs: 5, cost: [0.12, 0.08], rest: [34, 14], adult: 12 },
  effimera: { court: 'si alza verso una femmina', secs: 1.5, cost: [0.1, 0.05], rest: [99, 6], adult: 0 },
  gerride: { court: 'manda increspature a una femmina', secs: 5, cost: [0.12, 0.08], rest: [70, 25], adult: 60 },
  cavalletta: { court: 'canta per una femmina', secs: 5, cost: [0.12, 0.08], rest: [70, 30], adult: HOPPER_ADULT },
  pipistrello: { court: 'chiama una femmina con ultrasuoni', secs: 3, cost: [0.08, 0.05], rest: [0, 40], adult: VERT.pipistrello.adult },
  camoscio: { court: 'rincorre una femmina sui ghiaioni', secs: 4, cost: [0.1, 0.1], rest: [0, 50], adult: VERT.camoscio.adult },
  marmotta: { court: 'annusa il muso di una femmina', secs: 4, cost: [0.08, 0.05], rest: [0, 40], adult: VERT.marmotta.adult },
  aquila: { court: 'volteggia in coppia', secs: 6, cost: [0.08, 0.05], rest: [0, 80], adult: VERT.aquila.adult },
  gruccione: { court: 'offre un’ape a una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 40], adult: VERT.gruccione.adult },
  vipera: { court: 'segue la scia di una femmina', secs: 7, cost: [0.1, 0.05], rest: [300, 60], adult: VERT.vipera.adult },
  cinghiale: { court: 'segue l’odore di una scrofa', secs: 5, cost: [0.1, 0.1], rest: [0, 45], adult: VERT.cinghiale.adult },
  pettirosso: { court: 'canta per una femmina', secs: 3, cost: [0.1, 0.05], rest: [0, 30], adult: VERT.pettirosso.adult },
  cuculo: { court: 'chiama una femmina: cu-cù', secs: 3, cost: [0.08, 0.05], rest: [26, 14], adult: VERT.cuculo.adult },
  scoiattolo: { court: 'insegue una femmina a spirale sul tronco', secs: 3, cost: [0.1, 0.05], rest: [0, 30], adult: VERT.scoiattolo.adult },
};

const HIDDEN = new Set([
  'nell’alveare', 'nel formicaio', 'nel nido', 'nella tana', 'nel covo', 'sotto le foglie', 'cova', 'allatta', 'in letargo',
  'dorme nel cavo di un albero', 'dorme nella tana', 'dorme sotto le foglie', 'trattiene il fiato nella tana',
  'sverna tra le foglie secche', 'sverna sotto la corteccia', 'accucciato nel folto', 'dorme in fondo al cunicolo',
  'sotto un sasso', 'dorme sotto un sasso', 'in un buco tra le radici', 'dorme tra le radici',
  'accucciato tra le rocce', 'appeso nella grotta', 'dorme a testa in giù nella grotta', 'dorme nel nido di rametti', 'in una crepa tra i sassi', 'dorme tra i sassi', 'nella lestra', 'dorme in un cespuglio', 'sta sott’acqua',
]);
/** Al riparo in un nido, una tana o un rifugio: non si vede e non si può catturare. */
export const hidden = (a: Animal): boolean => (a.kind === 'cicogna' || a.kind === 'aquila' ? false : HIDDEN.has(a.state) || (a.kind === 'uovo' && a.home > 0));
/** Un animale può riprodursi solo da adulto. */
export const mature = (a: Animal): boolean => a.age >= (MATING[a.kind]?.adult ?? Infinity);

/** Chi una rana non vuole avere vicino. Gli animali grossi la spaventano anche se non la cercano. */
const FROG_FOES = new Set<Kind>(['cicogna', 'biscia', 'volpe', 'corvo', 'riccio']);
const PLUNGE = 'si tuffa in acqua';
const BOLT = 'balza via nell’erba';
const UNDER = 'sta sott’acqua';
const FROG_FOOD = new Set<Kind>(['ape', 'fuco', 'regina', 'farfalla', 'formica', 'coccinella', 'larva', 'bruco', 'vespa', 'effimera', 'libellula', 'gerride', 'cavalletta']);
/** Anni per arrivare alla piena altezza. */
const GROW = 5;
/** Quanti alberi al massimo: nel mondo grande il bosco è più ampio, ma anche più rado. */
export const maxTrees = (scale: number): number => perScala(scale, 950, 2100, 4300, 9400);
export const TREES = [
  { one: 'Una vecchia quercia', end: 'a' },
  { one: 'Una vecchia betulla', end: 'a' },
  { one: 'Un vecchio abete', end: 'o' },
  { one: 'Un vecchio ginepro', end: 'o' },
];
/** Insetti e ragni piccoli: nell'aria secca il corpo perde acqua più in fretta di quanto ne trovi. */
const THIRSTY = new Set<Kind>(['farfalla', 'bruco', 'coccinella', 'larva', 'ragno', 'cavalletta']);
/** Chi impara a cantare ascoltando i vicini. */
export const SINGERS = new Set<Kind>(['cinciallegra', 'pettirosso']);
/** Stadi immobili: non lasciano un corpo da raccogliere. */
const STILL = new Set<Kind>(['uovo', 'crisalide', 'pupa']);


/** Come Math.hypot, ma molto più svelta: qui si chiama centinaia di migliaia di volte al secondo. */
export const dist = (x: number, y: number): number => Math.sqrt(x * x + y * y);
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Il viaggio dei maschi di coccinella appena adulti. */
const DISPERSAL = 'vola lontano da dove è nato';
/** Verso l'albero dove svernano tutte: uno ogni tanti, sempre gli stessi. */
const GATHERING = 'vola al raduno d’autunno';
const ROOST = 97;
/** Le forze che bastano a un maschio di coccinella per mettersi in cerca. */
const SUITOR = 0.36;
/** Media, nel corso di un giorno, di ciò che il sole aggiunge alla temperatura. */
const SOLE = 1.2;
const hueMix = (a: number, b: number, k: number): number => {
  const d = ((b - a + 1.5) % 1) - 0.5;
  return (a + d * k + 1) % 1;
};
export const hueDist = (a: number, b: number): number => Math.abs(((a - b + 1.5) % 1) - 0.5) * 2;

/** La fioritura si sposta al massimo di sette settimane. */
const MAX_SHIFT = 49 / 365;

/** Chi bruca e viene cacciato: evita i posti dove ha avuto paura e quelli già brucati. */
const PREY = new Set<Kind>(['capriolo', 'lepre', 'topo', 'cinghiale']);

export class World extends Sheet {
  readonly code: string;
  /** Il clima di un luogo vero; nullo nel prato inventato. */
  readonly clima: Clima | null;
  readonly rng: Rng;
  time = DAY * 1.18;
  tick = 0;
  /** Forma dello stagno: < 1 è acqua. */
  readonly pond = new Float32Array(GW * GH);
  readonly baseMoist = new Float32Array(GW * GH);
  readonly wet = new Float32Array(GW * GH);
  readonly soil = new Float32Array(GW * GH);
  readonly terra: Terra;
  readonly acqua: Acqua;
  /** Lo specchio d'acqua più vicino a ogni cella. */
  readonly pondAt = new Uint8Array(GW * GH);
  /** Dove i fiori crescono fitti, 0..1. Tra una macchia e l'altra c'è solo erba. */
  readonly patch = new Float32Array(GW * GH).fill(1);
  /** La terra che ogni posto tende a riavere: magra sulle rocce e nell'arido. */
  private readonly baseSoil = new Float32Array(GW * GH);
  plants: Plant[] = [];
  animals: Animal[] = [];
  nests: Nest[] = [];
  corpses: Corpse[] = [];
  sprays: Spray[] = [];
  trees: Tree[] = [];
  ponds: Pond[] = [];
  /** Livello di ogni specchio d'acqua: 1 è pieno, 0 è asciutto. */
  readonly levels = new Float32Array(8);
  /** Portata di torrente, risorgiva ed emissario: 1 riempie l'alveo, oltre 1.5 è piena. */
  readonly flows = Float32Array.of(0.9, 0.9, 0.8);
  /** Quanto l'acqua sale o scende rispetto alla sponda, corso per corso. */
  readonly brims = new Float32Array(3);
  /** Acqua nascosta nel calcare, 0..1. */
  aquifer = 0.72;
  /** Alghe di ogni specchio d'acqua, 0..1; l'ultima voce sono i sassi dei torrenti. */
  readonly algae = new Float32Array(8).fill(0.4);
  private flooding = false;
  private readonly bandArea = new Float32Array(BANDS);
  /** Livello degli stagni: 1 è quello normale. */
  level = 1;
  /** Ombra delle chiome, 0..1. */
  readonly shade = new Float32Array(GW * GH);
  readonly fauna: Fauna;
  /** Dove si ha paura, dove si bruca, dove si passa. */
  readonly paura = new Paura();
  readonly frutti = new Frutti();
  readonly salute = new Salute();
  readonly mente = new Mente();
  readonly cronaca = new Cronaca();
  /** Cosa sta succedendo proprio adesso. */
  scenes: Scene[] = [];
  /** Chi si sta aggiornando: è lui il protagonista di ciò che finisce nel diario. */
  private actor: Animal | null = null;
  diary: DiaryEntry[] = [];
  history: Counts[] = [];
  rain = 0;
  /** Nebbia, 0..1: accorcia la vista di tutti, anche di chi guarda. */
  nebbia = 0;
  drought = 0;
  snow = 0;
  /** Neve per fasce di quota, dalla pianura alle vette. */
  readonly snows = new Float32Array(BANDS);
  rescues = 0;
  births = 0;
  readonly stirpe = new Stirpe();
  matings = 0;
  /** Catene osservate: «chi>chi» e quante volte. */
  readonly eaten = new Map<string, number>();
  temp = 15;
  light = 1;
  /** Attività degli insetti, 0 = letargo. */
  act = 1;
  /** Le stesse due misure dove si trova chi si sta aggiornando. */
  hereTemp = 15;
  here = 1;
  /** Quanto consuma chi si sta aggiornando: i suoi geni e il posto in cui si trova. */
  toll = 1;

  /** Frazione di piante con una colonia di afidi. */
  private infested = 0;
  private nextId = 1;
  // Le scorciatoie per la memoria del processore: dati che si leggono insieme, uno accanto all'altro. Non si salvano, si rifanno con `gather`.
  /** Per ogni cella: caldo, aridità, stagno, torrente, quale stagno, quale corso, quota, umidità abituale. */
  #place = new Float32Array(0);
  #rilievo: Rilievo | null = null;
  #massi: Massi | null = null;
  #vista: Vista | null = null;
  /** Il terreno vero, con creste e conche: ci cammina chi vive e lo dipinge chi disegna. Si ricava dal codice del prato. */
  get rilievo(): Rilievo {
    return (this.#rilievo ??= new Rilievo(this));
  }
  get massi(): Massi {
    return (this.#massi ??= new Massi(this));
  }
  /** Chi vede chi, da dove si trova. */
  get vista(): Vista {
    return (this.#vista ??= new Vista(this));
  }
  /** Le piante di ogni casella come liste concatenate, con la posizione a portata di mano. */
  #first = new Int32Array(0);
  #next = new Int32Array(0);
  #spots = new Float64Array(0);
  #plantAt: (Plant | null)[] = [];
  #used = 1;
  #free = 0;
  /** Per ogni animale: chi è, quanto consuma, quanto regge freddo e sete, che cos'è. */
  readonly #body = new Float64Array(16384 * 8);
  /** Il punto dell'anno, calcolato una volta per passo. */
  #at = NaN;
  #phase = 0;
  private buckets: Plant[][] = Array.from({ length: BW * BH }, () => []);
  private plantById = new Map<number, Plant>();
  private animalById = new Map<number, Animal>();
  private nestById = new Map<number, Nest>();
  private treeById = new Map<number, Tree>();
  private plots: Tree[][] = Array.from({ length: PW * PH }, () => []);
  /** Quanto pascolano caprioli e lepri, zona per zona. */
  private browse = new Float32Array(PW * PH);
  private absent: Partial<Record<Kind | 'afidi', number>> = {};
  private lastNote = new Map<string, number>();
  /** Griglia degli animali come liste concatenate: si rifà a ogni passo senza allocare nulla. */
  private heads = new Int32Array(RW * RH);
  private nexts = new Int32Array(2048);
  private ranged: Animal[] = [];
  private rainTimer = 45;
  /** Con un clima vero: pioggia già caduta nei dati e non ancora sul prato, in secondi, e quanta ne serve per un temporale. */
  private owed = 0;
  private burst = 8;
  /** Di quanto il caldo degli ultimi mesi anticipa le fioriture in pianura, in frazione d'anno. */
  private lead = 0;
  private seasonSeen = 0;
  /** L'ultimo anno in cui si sono annotati i primi papaveri. */
  private poppies = 0;
  private genSeen = 0;
  private tadpoles = 0;
  private frogs = 0;
  /** Le rane di questo passo: ognuna tiene d'occhio dove si siedono le altre. */
  #toads: Animal[] = [];
  private hornets: Animal[] = [];
  private queens: Animal[] = [];
  private hueStart = -1;

  constructor(code: string, scale = SCALE) {
    super(scale);
    this.code = code;
    // Stessa terra e stessi abitanti sotto climi diversi: il luogo non entra nel seme.
    const { land, place, start } = parseCode(code);
    this.clima = place && new Clima(place, start);
    const seed = hashCode(land);
    this.rng = new Rng(seed);
    const r = this.rng;
    const n1 = makeNoise(seed);
    const n2 = makeNoise(seed ^ 0x5bd1e995);
    // Un lago verso il centro, stagni sparsi nel prato, un laghetto in quota, una pozza nella terra arida e, sul calcare, un lago che va e viene.
    const flip = r.chance(0.5);
    const at = (x: number): number => (flip ? 1200 - x : x);
    this.ponds = [
      { x: at(r.range(570, 670)), y: r.range(445, 490), rx: r.range(88, 100), ry: r.range(47, 54), kind: 'lago' },
      { x: at(r.range(900, 975)), y: r.range(215, 290), rx: r.range(34, 42), ry: r.range(21, 26), kind: 'stagno' },
      { x: at(r.range(245, 325)), y: r.range(640, 690), rx: r.range(34, 42), ry: r.range(20, 25), kind: 'stagno' },
      { x: at(r.range(690, 750)), y: r.range(640, 700), rx: r.range(25, 31), ry: r.range(16, 20), kind: 'stagno' },
      { x: at(r.range(400, 470)), y: r.range(200, 225), rx: r.range(20, 25), ry: r.range(12, 15), kind: 'quota' },
      { x: at(r.range(985, 1040)), y: r.range(620, 680), rx: r.range(17, 21), ry: r.range(11, 13), kind: 'pozza' },
      { x: at(r.range(880, 905)), y: r.range(66, 80), rx: r.range(34, 40), ry: r.range(15, 19), kind: 'temporaneo' },
    ];
    if (scale !== 1) {
      const wide = 1 + (scale - 1) * 0.6;
      for (const p of this.ponds) {
        p.x = flip ? W - (1200 - p.x) * scale : p.x * scale;
        p.y *= scale;
        p.rx *= wide;
        p.ry *= wide;
      }
    }
    this.acqua = makeAcqua(seed, W, H, CELL, flip, this.ponds, scale);
    this.terra = makeTerra(seed, W, H, CELL, flip, this.ponds, this.acqua, scale);
    const tufts = makeNoise(seed ^ 0x7f4a7c15);
    const { stream, karst, doline } = this.acqua;
    const { height, arid, rock, forest } = this.terra;
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < GW; i++) {
        const x = (i + 0.5) * CELL;
        const y = (j + 0.5) * CELL;
        const k = j * GW + i;
        let d = 99;
        this.ponds.forEach((p, q) => {
          const e = dist((x - p.x) / p.rx, (y - p.y) / p.ry);
          if (e >= d) return;
          d = e;
          this.pondAt[k] = q;
        });
        this.bandArea[Math.round(height[k] * (BANDS - 1))] += 1 / (GW * GH);
        d += (n1(x * 0.06, y * 0.06) - 0.5) * 0.9;
        // Mai sotto zero: a livello zero deve asciugarsi anche il punto più profondo.
        this.pond[k] = d = Math.max(0.12, d);
        const tempo = this.ponds[this.pondAt[k]].kind === 'temporaneo';
        const bank = Math.max(Math.exp(-Math.max(0, d - 1) * 2.2) * (tempo ? 0.5 : 1), 0.85 * (1 - smooth(0, 8, stream[k])));
        const m = (0.22 + n1(x * 0.03 + 50, y * 0.03) * 0.5 + 0.1 * smooth(0.15, 0.4, height[k])) * (1 - 0.72 * arid[k]) * (1 - 0.4 * rock[k]) * (1 - 0.3 * karst[k]) + 0.5 * bank + 0.26 * doline[k];
        this.baseMoist[k] = clamp(m, 0.05, 1);
        this.wet[k] = this.baseMoist[k];
        const rich = 1 - 0.5 * arid[k] * (1 - bank) - 0.6 * rock[k] - 0.2 * smooth(0.4, 0.7, height[k]) + 0.08 * forest[k] - 0.18 * karst[k] + 0.4 * doline[k] + 0.14 * (1 - smooth(1, 8, stream[k]));
        // Più terra, ma gli stessi fiori: stanno raccolti in meno radure, o api e farfalle volerebbero a vuoto dall'uno all'altro.
        if (scale > 1) this.patch[k] = smooth(perScala(scale, 0, 0.44, 0.5, 0.59), perScala(scale, 0, 0.52, 0.58, 0.67), tufts(x * 0.02, y * 0.02) + 0.05 * bank);
        this.baseSoil[k] = clamp(0.55 * rich, 0.12, 0.7);
        this.soil[k] = clamp((0.35 + n2(x * 0.045, y * 0.045) * 0.6) * rich, 0.12, 1);
      }
    }
    this.gather();
    this.fillPonds(1);
    this.growWood(makeNoise(seed ^ 0x2f6e2b1));
    this.salute.start(this.paura.danger.length);
    this.frutti.found(this);
    this.fauna = new Fauna(this);
    this.updateSky();
    // In primavera le vette sono ancora bianche.
    for (let b = 0; b < BANDS; b++) this.snows[b] = smooth(0.4, 0.8, b / (BANDS - 1));
    this.populate();
    this.fauna.populate();
    this.fauna.census();
    this.reindex();
    this.record();
    this.note('Si apre la tavola. È una mattina di primavera, il prato si sveglia.', 'stagione');
    if (this.clima) this.note(`Da qui il cielo è quello vero: ${PLACES[this.clima.place].name}, aprile ${this.clima.start}.`, 'stagione');
  }

  // ---------------------------------------------------------------- terreno

  /** Foresta dove il clima la regge, ginepri nella terra arida, qualche albero solo in mezzo ai fiori. */
  private growWood(noise: (x: number, y: number) => number): void {
    const r = this.rng;
    const { forest, arid } = this.terra;
    const spots: [number, number, 0 | 1 | 2][] = [];
    const grid: [number, number][][] = Array.from({ length: PW * PH }, () => []);
    const room = (x: number, y: number, gap: number): boolean => {
      if (!this.inside(x, y, 9) || !this.firm(x, y)) return false;
      for (let j = Math.max(0, Math.floor((y - gap) / PLOT)); j <= Math.min(PH - 1, (y + gap) / PLOT); j++) {
        for (let i = Math.max(0, Math.floor((x - gap) / PLOT)); i <= Math.min(PW - 1, (x + gap) / PLOT); i++) {
          for (const [u, v] of grid[j * PW + i]) if (dist(u - x, (v - y) * 1.3) <= gap) return false;
        }
      }
      return true;
    };
    const put = (x: number, y: number, how: 0 | 1 | 2): void => {
      spots.push([x, y, how]);
      grid[this.plot(x, y)].push([x, y]);
    };
    const [tries, wood, junipers, lone] = perScala(this.scale, [30000, 700, 46, 46], [90000, 1500, 90, 105], [260000, 3400, 160, 190], [700000, 7600, 250, 330]);
    for (let i = 0; i < tries && spots.length < wood; i++) {
      const x = r.range(9, W - 9);
      const y = r.range(10, H - 10);
      if (r.chance(forest[this.cell(x, y)]) && room(x, y, 14)) put(x, y, 0);
    }
    for (let i = 0, n = 0; i < 20000 && n < junipers; i++) {
      const x = r.range(12, W - 12);
      const y = r.range(12, H - 12);
      if (arid[this.cell(x, y)] < 0.6 || !room(x, y, 20)) continue;
      put(x, y, 1);
      n++;
    }
    for (let i = 0, n = 0; i < 20000 && n < lone; i++) {
      const x = r.range(20, W - 20);
      const y = r.range(40, H - 14);
      const k = this.cell(x, y);
      if (forest[k] > 0.1 || arid[k] > 0.3 || this.terra.height[k] > 0.3 || !room(x, y, 44)) continue;
      put(x, y, 2);
      n++;
    }
    this.trees = spots.map(([x, y, how]) => {
      const n = noise(x * 0.03 + 40, y * 0.03);
      const cold = this.terra.heat[this.cell(x, y)];
      const sp = how === 1 ? 3 : how === 2 ? (r.chance(0.65) ? 0 : 1) : r.chance(smooth(-2, -5, cold)) || n > 0.6 ? 2 : r.chance(0.3) ? 1 : 0;
      return this.newTree(sp, x, y, r.range(0.12, 0.88));
    });
    this.plotTrees();
    this.castShade();
  }

  plot(x: number, y: number): number {
    return clamp(Math.floor(y / PLOT), 0, PH - 1) * PW + clamp(Math.floor(x / PLOT), 0, PW - 1);
  }
  private plotTrees(): void {
    for (const p of this.plots) p.length = 0;
    this.treeById.clear();
    for (const t of this.trees) {
      this.plots[this.plot(t.x, t.y)].push(t);
      this.treeById.set(t.id, t);
    }
  }
  /** Visita gli alberi entro un raggio, senza scorrere tutta la foresta. */
  treesNear(x: number, y: number, r: number, fn: (t: Tree, d: number) => void): void {
    const x1 = Math.min(PW - 1, Math.floor((x + r) / PLOT));
    const y1 = Math.min(PH - 1, Math.floor((y + r) / PLOT));
    for (let j = Math.max(0, Math.floor((y - r) / PLOT)); j <= y1; j++) {
      for (let i = Math.max(0, Math.floor((x - r) / PLOT)); i <= x1; i++) {
        for (const t of this.plots[j * PW + i]) {
          const d = dist(t.x - x, t.y - y);
          if (d < r) fn(t, d);
        }
      }
    }
  }
  private anyTree(x: number, y: number, r: number, ok: (t: Tree, d: number) => boolean): boolean {
    let hit = false;
    this.treesNear(x, y, r, (t, d) => {
      if (!hit && ok(t, d)) hit = true;
    });
    return hit;
  }

  /** Che ambiente è: conta il terreno, e se sopra c'è davvero un bosco. */
  biome(x: number, y: number): Biome {
    const k = this.cell(x, y);
    const { height, rock, arid } = this.terra;
    if (rock[k] > 0.5) return 'roccia';
    if (this.woods(x, y) >= 3) return 'bosco';
    if (arid[k] > 0.5) return 'arido';
    if (this.acqua.karst[k] > 0.5) return 'carso';
    return height[k] > 0.4 ? 'pascolo' : 'prato';
  }

  private newTree(sp: number, x: number, y: number, life = 0): Tree {
    const r = this.rng;
    const maxAge = YEAR * [r.range(14, 28), r.range(9, 16), r.range(12, 22), r.range(18, 34)][sp];
    const t: Tree = { id: this.nextId++, sp, x, y, s: 0, full: sp === 3 ? r.range(0.4, 0.62) : r.range(0.8, 1.2) * (1 - 0.45 * smooth(0.35, TREELINE, this.terra.height[this.cell(x, y)])), age: maxAge * life, maxAge, state: 'vivo', t: 0, nuts: 0 };
    this.growTree(t);
    return t;
  }
  private growTree(t: Tree): void {
    t.s = t.full * (0.05 + 0.95 * smooth(-0.35, 1, t.age / (YEAR * GROW)) ** 1.6);
  }
  private castShade(): void {
    this.shade.fill(0);
    for (const t of this.trees) {
      const f = t.state === 'vivo' ? 1 : t.state === 'secco' ? 0.25 : 0;
      if (!f || t.s < 0.2) continue;
      const r = 13 * t.s;
      for (let j = Math.max(0, Math.floor((t.y - r) / CELL)); j <= Math.min(GH - 1, (t.y + r) / CELL); j++) {
        for (let i = Math.max(0, Math.floor((t.x - r) / CELL)); i <= Math.min(GW - 1, (t.x + r) / CELL); i++) {
          const k = j * GW + i;
          const v = f * (1 - smooth(3 * t.s, r, dist(t.x - (i + 0.5) * CELL, t.y - (j + 0.5) * CELL)));
          if (v > this.shade[k]) this.shade[k] = v;
        }
      }
    }
  }

  // ----------------------------------------------------------------- bosco

  tree(id: number): Tree | undefined {
    return this.treeById.get(id);
  }
  /** In piedi e abbastanza grande da ospitare qualcuno. */
  sturdy(t: Tree): boolean {
    return t.state !== 'tronco' && t.s > 0.55;
  }

  /** Ogni dieci secondi: gli alberi crescono, invecchiano, seminano, cadono. */
  private updateWood(): void {
    const r = this.rng;
    const step = 10;
    const wind = this.rain > 0 && this.temp >= 4;
    this.browse.fill(0);
    for (const a of this.animals) if (a.kind === 'capriolo' || a.kind === 'lepre') this.browse[this.plot(a.x, a.y)] += a.kind === 'capriolo' ? 1 : 0.35;
    for (const t of this.trees) {
      if (t.state === 'vivo') {
        // D'inverno gli alberi non crescono.
        if (this.season < 3) t.age += (step * 4) / 3;
        this.growTree(t);
        if (t.s < 0.3) {
          // All'ombra dei grandi un alberello aspetta, e spesso muore; allo scoperto lo brucano.
          const shaded = this.anyTree(t.x, t.y, 9, (o) => o !== t && o.state === 'vivo' && o.s > 0.5);
          const open = this.woods(t.x, t.y) < 2;
          // La rete di funghi passa zucchero dai grandi ai piccoli della stessa specie.
          const fed = shaded && this.mentor(t) !== undefined;
          if (r.chance((shaded ? (fed ? 0.018 : 0.034) : 0.002) + this.grazing(t.x, t.y) * (open ? 0.0006 : 0.00012))) t.t = -1;
          continue;
        }
        const old = t.age / t.maxAge;
        if (old > 1) {
          t.state = 'secco';
          t.t = 0;
          this.noteOnce('secco', YEAR, `${TREES[t.sp].one} ha messo le ultime foglie. Resterà in piedi ancora un po’, pieno di larve e di cavi.`, 'morte');
        } else if (wind && old > 0.6 && r.chance(0.0022 * old)) this.fell(t, true);
        else if (t.sp > 0 && this.phaseIn(0.45, 0.75) && t.s > 0.6 * t.full && r.chance(t.sp === 1 ? 0.065 : t.sp === 2 ? 0.045 : 0.012)) this.seedTree(t);
      } else {
        t.t += step;
        if (t.state === 'secco') {
          if (t.t > YEAR * 1.1 && r.chance(wind ? 0.12 : 0.012)) this.fell(t, false);
        } else {
          // Il legno morto torna terra, e la nutre.
          for (let i = 0; i < 4; i++) this.feedSoil(t.x + r.gauss() * 7, t.y + r.gauss() * 4, 0.03);
          if (t.t > YEAR * 1.8) t.t = -1;
        }
      }
    }
    if (this.trees.some((t) => t.t < 0)) {
      this.trees = this.trees.filter((t) => t.t >= 0);
      this.plotTrees();
    }
    this.castShade();
  }
  /** L'albero adulto a cui un alberello è legato sotto terra, attraverso i funghi. */
  mentor(t: Tree): Tree | undefined {
    let best: Tree | undefined;
    let near = 24;
    this.treesNear(t.x, t.y, near, (o, d) => {
      if (o === t || o.sp !== t.sp || o.state !== 'vivo' || o.s < 0.6 || d >= near) return;
      near = d;
      best = o;
    });
    return best;
  }
  private phaseIn(a: number, b: number): boolean {
    return this.yearPhase > a && this.yearPhase < b;
  }
  /** Chi bruca nei dintorni: dove caprioli e lepri si fermano, il bosco non avanza. */
  private grazing(x: number, y: number): number {
    const i0 = Math.floor(x / PLOT);
    const j0 = Math.floor(y / PLOT);
    let n = 0;
    for (let j = Math.max(0, j0 - 2); j <= Math.min(PH - 1, j0 + 2); j++) for (let i = Math.max(0, i0 - 2); i <= Math.min(PW - 1, i0 + 2); i++) n += this.browse[j * PW + i];
    return n * 6;
  }
  /** Alberi adulti nei dintorni. */
  private woods(x: number, y: number): number {
    let n = 0;
    this.treesNear(x, y, 24, (o) => {
      if (o.state === 'vivo' && o.s > 0.5) n++;
    });
    return n;
  }
  private fell(t: Tree, storm: boolean): void {
    t.state = 'tronco';
    t.t = 0;
    const lost = this.fauna.fallen(t.id);
    const what = TREES[t.sp];
    if (lost) this.note(`${what.one} è cadut${what.end}, e con il tronco ${lost}.`, 'morte');
    else this.noteOnce('caduto', YEAR / 2, storm ? `Il vento ha abbattuto ${what.one.toLowerCase()}. Dove cade entra la luce.` : `${what.one}, già secc${what.end}, è cadut${what.end}: ora è casa per insetti e funghi.`, 'morte');
  }
  /** La betulla affida i semi al vento, l'abete li lascia cadere vicino. Le ghiande le portano i topi. */
  private seedTree(t: Tree): void {
    const r = this.rng;
    const a = r.range(0, Math.PI * 2);
    const d = t.sp === 1 ? r.range(15, 90) : r.range(8, 26);
    this.sprout(t.sp, t.x + Math.cos(a) * d, t.y + Math.sin(a) * d * 0.8);
  }
  /** Il ginepro regge la sete ma non l'ombra; gli altri vogliono acqua, e in alto resiste solo l'abete. */
  private treeFits(sp: number, x: number, y: number): boolean {
    const k = this.cell(x, y);
    const { heat, arid, rock, height } = this.terra;
    if (rock[k] > 0.5 || height[k] > TREELINE) return false;
    return sp === 3 ? arid[k] > 0.35 : arid[k] < 0.45 && heat[k] > [-5, -7, -99][sp];
  }
  /** Terra smossa dal cinghiale: qualche pianta salta, il suolo respira, e i semi sepolti tornano alla luce. */
  dig(x: number, y: number): void {
    this.feedSoil(x, y, 0.02);
    this.near(x, y, 1.8, (p) => {
      if (this.rng.chance(0.25)) p.health -= 0.3;
    });
    if (!this.rng.chance(0.02)) return;
    const sp = this.rng.int(0, FLOWERS.length - 1);
    const [px, py] = [x + this.rng.gauss() * 4, y + this.rng.gauss() * 3];
    if (Math.abs(this.baseMoist[this.cell(px, py)] - FLOWERS[sp].moist) < 0.2 && this.canRoot(px, py, sp)) this.root(px, py, this.addPlant(sp, px, py, 0.08));
  }
  sprout(sp: number, x: number, y: number): boolean {
    if (this.trees.length >= maxTrees(this.scale) || !this.inside(x, y, 10) || !this.firm(x, y) || this.shade[this.cell(x, y)] > 0.75 || !this.treeFits(sp, x, y)) return false;
    if (this.anyTree(x, y, 8, (o) => dist(o.x - x, (o.y - y) * 1.3) < (o.state === 'tronco' ? 4 : 7.5)) || this.nests.some((n) => dist(n.x - x, n.y - y) < 7)) return false;
    const t = this.newTree(sp, x, y);
    this.trees.push(t);
    this.treeById.set(t.id, t);
    this.plots[this.plot(x, y)].push(t);
    this.noteOnce('germoglio', YEAR, sp === 0 ? 'Una ghianda dimenticata ha messo radici: è nata una quercia.' : sp === 1 ? 'Il vento ha seminato una betulla.' : sp === 3 ? 'Nella terra arida ha attecchito un ginepro.' : 'Ai piedi dei grandi è spuntato un piccolo abete.', 'nascita');
    return true;
  }

  /** Con `every` considera un albero ogni tanti. */
  nearestTree(x: number, y: number, r: number, every = 1): Tree | undefined {
    let best: Tree | undefined;
    this.treesNear(x, y, r, (t, d) => {
      if (t.id % every || !this.sturdy(t) || d >= r) return;
      r = d;
      best = t;
    });
    return best;
  }
  nearestPond(x: number, y: number): Pond {
    let best = this.ponds[0];
    let bd = Infinity;
    for (let i = 0; i < this.ponds.length; i++) {
      const p = this.ponds[i];
      const d = dist(p.x - x, p.y - y);
      // Uno specchio quasi asciutto non serve a nessuno.
      if (d >= bd || this.levels[i] < 0.35) continue;
      bd = d;
      best = p;
    }
    return best;
  }
  newId(): number {
    return this.nextId++;
  }
  rename(a: Animal): void {
    a.name = makeName(a.id, a.female);
  }
  plantSeed(from: Plant, x: number, y: number): void {
    if (this.canRoot(x, y, from.sp)) this.root(x, y, this.addPlant(from.sp, x, y, 0.08, from));
  }

  cell(x: number, y: number): number {
    const i = Math.floor(x / CELL);
    const j = Math.floor(y / CELL);
    return (j < 0 ? 0 : j >= GH ? GH - 1 : j) * GW + (i < 0 ? 0 : i >= GW ? GW - 1 : i);
  }
  /** Mette in fila i dati del terreno, uguali per sempre. */
  #lay(): void {
    const { heat, arid, height } = this.terra;
    const { stream, run } = this.acqua;
    const g = (this.#place = new Float32Array(this.pond.length * 8));
    for (let k = 0, o = 0; k < this.pond.length; k++) {
      g[o++] = heat[k];
      g[o++] = arid[k];
      g[o++] = this.pond[k];
      g[o++] = stream[k];
      g[o++] = this.pondAt[k];
      g[o++] = run[k];
      g[o++] = height[k];
      g[o++] = this.baseMoist[k];
    }
  }
  /** Rifà tutte le scorciatoie: serve dopo aver ripreso un prato salvato. */
  gather(): void {
    this.#lay();
    this.#body.fill(0);
    this.#at = NaN;
    this.#first = new Int32Array(this.buckets.length);
    this.#used = 1;
    this.#free = 0;
    this.#plantAt = [null];
    this.buckets.forEach((b, c) => b.forEach((p) => this.#hook(c, p)));
  }
  isWater(x: number, y: number): boolean {
    const g = this.#place;
    const o = this.cell(x, y) * 8;
    return g[o + 2] < this.levels[g[o + 4]] || g[o + 3] < this.brims[g[o + 5]];
  }
  /** Dentro un corso d'acqua, e non in uno stagno. */
  inStream(x: number, y: number): boolean {
    const g = this.#place;
    const o = this.cell(x, y) * 8;
    return g[o + 3] < this.brims[g[o + 5]] && g[o + 2] >= this.levels[g[o + 4]];
  }
  /** Acqua bassa, dove arriva chi pesca dalla riva. */
  shallow(x: number, y: number): boolean {
    const k = this.cell(x, y);
    return this.isWater(x, y) && this.pond[k] > 0.62 * this.levels[this.pondAt[k]];
  }
  /** Quale specchio d'acqua è il più vicino, con il suo livello. */
  basin(x: number, y: number): { pond: Pond; level: number; d: number; index: number } {
    const k = this.cell(x, y);
    const index = this.pondAt[k];
    return { pond: this.ponds[index], level: this.levels[index], d: this.pond[k], index };
  }
  /** Terreno su cui si può costruire o mettere radici per anni: lontano da rive, alvei e imbocchi di grotta. */
  firm(x: number, y: number, m = 2.4): boolean {
    const k = this.cell(x, y);
    return this.pond[k] > 1.2 && this.acqua.stream[k] > m && !this.acqua.sites.some((s) => dist(s.x - x, s.y - y) < 9);
  }
  site(x: number, y: number, r: number): Site | undefined {
    return this.acqua.sites.find((s) => dist(s.x - x, s.y - y) < r);
  }
  /** L'acqua più vicina a cui bere: stagno, torrente o risorgiva. */
  drink(x: number, y: number): [number, number] {
    const p = this.nearestPond(x, y);
    let to: [number, number] = [p.x, p.y];
    let bd = dist(p.x - x, p.y - y) - Math.min(p.rx, p.ry);
    for (const f of this.acqua.fords) {
      const d = dist(f.x - x, f.y - y);
      if (d >= bd || this.flows[f.run] < 0.2) continue;
      bd = d;
      to = [f.x, f.y];
    }
    return to;
  }
  inside(x: number, y: number, m = 7): boolean {
    return x > m && y > m && x < W - m && y < H - m;
  }

  // ----------------------------------------------------------------- tempo

  get yearPhase(): number {
    if (this.time !== this.#at) {
      this.#at = this.time;
      this.#phase = (this.time % YEAR) / YEAR;
    }
    return this.#phase;
  }
  get season(): number {
    return Math.floor(this.yearPhase * 4);
  }
  get year(): number {
    return Math.floor(this.time / YEAR) + 1;
  }
  get day(): number {
    return Math.floor(this.time / DAY) + 1;
  }
  /** Ora del giorno, 0..24. */
  get hour(): number {
    return oraDi(this.time);
  }

  private updateSky(): void {
    const sun = Math.sin(((this.hour - 6) / 12) * Math.PI);
    this.light = smooth(-0.12, 0.35, sun);
    this.nebbia = this.foschia();
    // Il giorno dura più della notte: senza toglierne la media, ogni mese sarebbe più caldo del dovuto.
    const sole = sun * 4 - SOLE;
    if (this.clima) {
      // La media del mese resta quella misurata: ciò che la pioggia raffredda, il sereno lo restituisce.
      const at = this.time / MONTH;
      this.temp = this.clima.temp(at) + sole + 3 * this.clima.wet(Math.floor(at), MONTH) - (this.rain > 0 ? 3 : 0);
      this.act = smooth(4, 12, this.temp);
      this.lead = this.clima.lead(at);
      return;
    }
    const seasonal = 13 + 11 * Math.sin((this.yearPhase + 0.02) * Math.PI * 2 - 0.35);
    const frost = 3 * Math.max(0, Math.sin((this.yearPhase - 0.72) * Math.PI * 3.6));
    this.temp = seasonal - frost + sole + (this.rain > 0 ? -3 : 0) + (this.drought > 0 ? 4 : 0);
    this.act = smooth(4, 12, this.temp);
  }

  /**
   * La nebbia si alza prima dell'alba, d'autunno e d'inverno più spesso, e il sole la scioglie; certe mattine ci mette fino a mezzogiorno.
   * Dipende solo dal codice del prato e dal giorno: non sposta la sorte di nient'altro.
   */
  private foschia(): number {
    const pioggia = this.rain > 0 ? 0.2 : 0;
    const caso = (k: number): number => new Rng(hashCode(`nebbia-${this.code}-${Math.floor(this.time / DAY)}-${k}`)).next();
    const freddo = this.season > 1;
    // Il primo giorno di un prato nuovo è sempre limpido: chi lo apre deve vederlo.
    if (this.time < 2 * DAY || this.drought > 0 || caso(0) > [0.35, 0.15, 0.6, 0.45][this.season]) return pioggia;
    const fine = 8.5 + (freddo ? 4.5 : 1.5) * caso(2);
    return Math.max(pioggia, (0.35 + 0.65 * caso(1)) * smooth(2.5, 5.5, this.hour) * (1 - smooth(fine - 2, fine, this.hour)));
  }

  /** Temperatura di un posto: scende con la quota, sale nella terra arida, che di notte però gela prima. */
  tempAt(x: number, y: number): number {
    const g = this.#place;
    const o = this.cell(x, y) * 8;
    return this.temp + g[o] - 5 * g[o + 1] * (1 - this.light);
  }
  actAt(x: number, y: number): number {
    return smooth(4, 12, this.tempAt(x, y));
  }
  /** Il clima di un posto, com'è tutto l'anno. */
  zone(x: number, y: number): Zone {
    const k = this.cell(x, y);
    return this.terra.heat[k] < -4 ? 'monti' : this.terra.arid[k] > 0.5 ? 'arido' : 'piano';
  }
  /** Quanto un posto è lontano da quello per cui un animale è fatto. */
  private strange(a: Animal, x: number, y: number): number {
    const o = this.cell(x, y) * 8;
    return misplaced(a.genes, this.#place[o], dryness(this.#place[o + 7]));
  }
  snowAt(x: number, y: number): number {
    const b = this.#place[this.cell(x, y) * 8 + 6] * (BANDS - 1);
    const i = Math.min(BANDS - 2, Math.floor(b));
    return this.snows[i] + (this.snows[i + 1] - this.snows[i]) * (b - i);
  }
  /** Dove si è stati inseguiti non si torna volentieri. */
  dread(a: Animal, x: number, y: number): number {
    return (0.55 * this.mente.fear(this, a, x, y)) / a.genes.bold;
  }
  /** Quanto si sta male in un posto: gelo, neve alta, caldo torrido, sete, roccia nuda. Ognuno lo misura con i suoi geni. */
  hardship(a: Animal, x: number, y: number): number {
    const t = this.tempAt(x, y) + warmth(a.genes);
    return Math.max(0, 2 - t) * 0.08 + Math.max(0, t - 30) * 0.08 + 0.6 * parched(a.kind, a.genes, dryness(this.wet[this.cell(x, y)])) + this.snowAt(x, y) * 0.35 + this.terra.rock[this.cell(x, y)] * 0.5;
  }

  /** Pendenza della cella: 1 vuol dire 45 gradi. */
  steep(x: number, y: number): number {
    return this.rilievo.ripido[this.cell(x, y)];
  }
  /** Oltre quale pendenza a chi cammina non piace stare. */
  ledge(kind: Kind): number {
    return kind === 'camoscio' ? 1.3 : kind === 'marmotta' ? 1.1 : 1;
  }
  /** Il punto meno ripido intorno a un posto: qui ci si ferma, si dorme, si alza la testa. */
  flat(x: number, y: number, r: number): [number, number] {
    let best: [number, number] = [x, y];
    let least = this.steep(x, y);
    for (let i = 0; i < 8 && least > 0.5; i++) {
      const h = i * 2.4;
      const [px, py] = [x + Math.cos(h) * r * (0.4 + 0.08 * i), y + Math.sin(h) * r * (0.4 + 0.08 * i)];
      if (!this.inside(px, py, 10) || this.isWater(px, py)) continue;
      const s = this.steep(px, py);
      if (s >= least) continue;
      least = s;
      best = [px, py];
    }
    return best;
  }

  /** Quanto un posto sta stretto a chi ha un ambiente suo; per tutti gli altri conta il clima. E a nessuno che cammini piace una parete. */
  unease(a: Animal, x: number, y: number): number {
    const wall = GAMBE[a.kind as Beast] ? Math.max(0, this.steep(x, y) - this.ledge(a.kind)) : 0;
    return this.climate(a, x, y) + Math.min(2, wall * 0.9);
  }
  private climate(a: Animal, x: number, y: number): number {
    const k = this.cell(x, y);
    const { height, arid, forest, heat } = this.terra;
    switch (a.kind) {
      // Sui monti si sta tra il bosco e le vette; la neve alta spinge verso il basso.
      case 'camoscio': return Math.max(0, 0.36 - height[k]) * 5 + Math.max(0, height[k] - 0.86) * 5 + this.snowAt(x, y) * 0.2 + this.dread(a, x, y);
      case 'marmotta': return Math.max(0, 0.38 - height[k]) * 5 + Math.max(0, height[k] - 0.68) * 5 + this.terra.rock[k] * 0.4 + this.shade[k] * 0.4 + this.dread(a, x, y);
      case 'vipera': return 0.6 * (1 - Math.max(arid[k], 0.8 * this.acqua.karst[k]));
      case 'gruccione': return 0.4 * (1 - arid[k]);
      case 'scoiattolo': return 0.6 * (1 - Math.min(1, forest[k] * 1.6));
      case 'cavalletta': return 2 * misplaced(a.genes, heat[k], dryness(this.baseMoist[k])) + forest[k] * 0.4 + Math.max(0, this.baseMoist[k] - 0.55) + parched(a.kind, a.genes, dryness(this.wet[k]));
      // Gli insetti non si allontanano dalle macchie di fiori.
      default: return (isBeast(a) ? (PREY.has(a.kind) ? this.dread(a, x, y) + 0.12 * (1 - this.paura.grass[this.paura.zone(x, y)]) : 0) : 0.3 * (1 - this.patch[k])) + this.hardship(a, x, y) + (isBeast(a) ? 0.5 : 1) * misplaced(a.genes, heat[k], dryness(this.baseMoist[k]));
    }
  }

  // ---------------------------------------------------------- popolamento

  /** Geni di chi arriva da fuori. Se si sa dove si stabilisce, è già un po' abituato a quel posto. */
  freshGenes(hue = 0, x = -1, y = -1): Genes {
    const r = this.rng;
    const k = x < 0 ? -1 : this.cell(x, y);
    const at = k < 0 ? { cold: 1, dry: 1 } : native(this.terra.heat[k], dryness(this.baseMoist[k]));
    return { hue, size: r.range(0.85, 1.15), speed: r.range(0.85, 1.15), sense: r.range(0.85, 1.15), cold: clamp(at.cold + r.range(-0.18, 0.18), 0.6, 1.6), dry: clamp(at.dry + r.range(-0.18, 0.18), 0.6, 1.6), immune: r.range(0.8, 1.2), bold: r.range(0.75, 1.25), mind: r.range(0.75, 1.25), firm: r.range(0.75, 1.25), idle: r.range(0.75, 1.25) };
  }

  mixGenes(a: Genes, b: Genes): Genes {
    const r = this.rng;
    const mix = (p: number, q: number, step = 0.045): number => clamp((r.chance(0.5) ? p : q) + r.gauss() * step, 0.6, 1.6);
    return {
      hue: (hueMix(a.hue, b.hue, r.next()) + r.gauss() * 0.035 + 1) % 1,
      size: mix(a.size, b.size),
      speed: mix(a.speed, b.speed),
      sense: mix(a.sense, b.sense),
      cold: mix(a.cold, b.cold, 0.06),
      dry: mix(a.dry, b.dry, 0.06),
      immune: mix(a.immune, b.immune, 0.06),
      bold: mix(a.bold, b.bold, 0.06),
      mind: mix(a.mind, b.mind, 0.06),
      firm: mix(a.firm, b.firm, 0.06),
      idle: mix(a.idle, b.idle, 0.06),
    };
  }

  dryPlace(cx = W / 2, cy = H / 2, rx = W / 2 - 10, ry = H / 2 - 10): [number, number] {
    for (let i = 0; i < 60; i++) {
      const x = cx + this.rng.range(-rx, rx);
      const y = cy + this.rng.range(-ry, ry);
      if (this.inside(x, y, 9) && this.pond[this.cell(x, y)] > 1.12 && this.acqua.stream[this.cell(x, y)] > 2 && this.terra.rock[this.cell(x, y)] < 0.4 && this.terra.heat[this.cell(x, y)] > -7) return [x, y];
    }
    return [cx, cy];
  }

  private addPlant(sp: number, x: number, y: number, size: number, from?: Plant): Plant {
    const r = this.rng;
    const p: Plant = {
      id: this.nextId++,
      sp,
      x,
      y,
      age: 0,
      maxAge: YEAR * r.range(1.1, 2.6),
      size,
      health: 1,
      bloom: 0,
      nectar: 0,
      aphids: 0,
      guards: 0,
      pollinated: false,
      hue: from ? hueMix(from.hue, from.pollenHue, r.next()) + r.gauss() * 0.012 : FLOWERS[sp].hue + r.gauss() * 0.012,
      tall: clamp((from ? (from.tall + from.pollenTall) / 2 : 1) + r.gauss() * 0.06, 0.65, 1.45),
      gen: from ? from.gen + 1 : 1,
      pollenHue: 0,
      pollenTall: 1,
      dead: false,
    };
    p.hue = (p.hue + 1) % 1;
    p.pollenHue = p.hue;
    p.pollenTall = p.tall;
    this.plants.push(p);
    this.plantById.set(p.id, p);
    return p;
  }

  addAnimal(kind: Kind, x: number, y: number, genes: Genes, mum?: Animal, dad?: Animal): Animal {
    const r = this.rng;
    const id = this.nextId++;
    const female = kind === 'ape' || kind === 'formica' || kind === 'regina' ? true : kind === 'fuco' ? false : r.chance(0.5);
    const a: Animal = {
      id,
      kind,
      x,
      y,
      z: 0,
      px: x,
      py: y,
      pz: 0,
      dir: r.range(0, Math.PI * 2),
      age: 0,
      maxAge: ANIMALS[kind].life * r.range(0.8, 1.25),
      energy: 0.7,
      load: 0,
      state: 'esplora',
      target: 0,
      tx: x,
      ty: y,
      timer: 0,
      cooldown: r.range(5, 25),
      genes,
      female,
      mother: mum ? mum.name : '',
      father: dad ? dad.name : '',
      children: 0,
      gen: mum ? mum.gen + 1 : 1,
      name: makeName(id, female),
      home: 0,
      moving: false,
      dead: false,
      pollen: null,
      partner: 0,
      sire: null,
      motherId: mum ? mum.id : 0,
      fatherId: dad ? dad.id : 0,
      suitor: 0,
      suitorTick: -99,
      dance: 0,
      of: null,
      clutch: 0,
      meals: 0,
      wary: false,
      killer: null,
      cargo: 0,
      perch: 0,
      stay: 0,
      inbred: 0,
      tail: 1,
      thirst: r.range(0, 0.6),
      crush: 0,
      gone: false,
      ...unmarked(),
    };
    a.song = ((id * 0.61803) % 1) * 0.3 + (x / W) * 0.7;
    this.animals.push(a);
    this.animalById.set(id, a);
    return a;
  }

  private addNest(type: Nest['type'], x: number, y: number, food: number, queen: Queen): Nest {
    const n: Nest = { id: this.nextId++, type, x, y, food, tip: 0, timer: 0, queen, brood: [], workers: 0, drones: 0, orphan: false, mites: 0 };
    this.nests.push(n);
    this.nestById.set(n.id, n);
    return n;
  }

  private freshQueen(type: Nest['type'], genes = this.freshGenes(), sire = this.freshGenes(), gen = 1): Queen {
    const r = this.rng;
    return { name: makeName(this.nextId++, true), age: 0, maxAge: YEAR * (type === 'alveare' ? r.range(1.1, 2.2) : r.range(2.5, 5)), genes, sire, gen };
  }

  /** Chi esce dalla covata. I fuchi nascono da uova non fecondate: hanno solo la madre. */
  private emerge(n: Nest, caste: Brood['caste']): Animal {
    const q = n.queen;
    const mum = q?.genes ?? this.freshGenes();
    const kind: Kind = caste === 'operaia' ? (n.type === 'alveare' ? 'ape' : 'formica') : caste;
    const a = this.addAnimal(kind, n.x, n.y, this.mixGenes(mum, caste === 'fuco' ? mum : (q?.sire ?? mum)));
    a.home = n.id;
    a.gen = (q?.gen ?? 1) + (caste === 'operaia' ? 0 : 1);
    a.mother = q?.name ?? 'la vecchia regina';
    if (caste !== 'operaia') a.state = 'nell’alveare';
    return a;
  }

  private populate(): void {
    const r = this.rng;
    // I fiori nascono in macchie, come in un prato vero.
    const [clumps, hives, hills, moths, ladybugs, spiders, frogs, hoppers] = perScala(this.scale, [1500, 14, 42, 260, 250, 180, 70, 260], [3600, 18, 105, 260, 420, 180, 60, 260], [5800, 24, 150, 320, 560, 230, 64, 320], [13500, 26, 150, 340, 560, 240, 64, 330]);
    for (let c = 0; c < clumps; c++) {
      const cx = r.range(10, W - 10);
      const cy = r.range(10, H - 10);
      if (this.shade[this.cell(cx, cy)] > 0.3 || this.frutti.brush[this.cell(cx, cy)] > 0.3) continue;
      let best = -1;
      let score = -9;
      const m = this.baseMoist[this.cell(cx, cy)];
      FLOWERS.forEach((f, i) => {
        const s = -Math.abs(f.moist - m) * 3 + r.range(0, 0.9);
        if (!this.suits(i, cx, cy)) return;
        if (s > score) {
          score = s;
          best = i;
        }
      });
      if (best < 0) continue;
      const n = r.int(5, 11);
      for (let i = 0; i < n; i++) {
        const x = cx + r.gauss() * 5.5;
        const y = cy + r.gauss() * 4.5;
        if (this.canRoot(x, y, best)) {
          const p = this.addPlant(best, x, y, r.range(0.5, 1));
          p.age = r.range(0, p.maxAge * 0.6);
          p.bloom = this.bloomWindow(best, x, y) * 0.8;
          p.nectar = 0.5;
          if (r.chance(0.12)) p.aphids = r.range(3, 9);
          this.root(x, y, p);
        }
      }
    }
    for (let i = 0, n = 0; i < 300 && n < hives; i++) {
      const [hx, hy] = this.dryPlace();
      const k = this.cell(hx, hy);
      if (this.patch[k] < 0.6 || this.shade[k] > 0.4 || this.terra.heat[k] < -3 || this.terra.arid[k] > 0.6 || this.nests.some((o) => dist(o.x - hx, o.y - hy) < 60)) continue;
      const hive = this.addNest('alveare', hx, hy, 22, this.freshQueen('alveare'));
      for (let q = 0; q < 18; q++) this.emerge(hive, 'operaia');
      n++;
    }
    for (let i = 0; i < hills; i++) {
      const [ax, ay] = this.dryPlace();
      if (this.patch[this.cell(ax, ay)] < 0.5 || this.nests.some((n) => dist(n.x - ax, n.y - ay) < 14)) continue;
      const nest = this.addNest('formicaio', ax, ay, 6, this.freshQueen('formicaio'));
      for (let k = 0; k < 11; k++) this.emerge(nest, 'operaia');
    }
    // Genziana e lavanda coprono i loro climi fin dall'inizio.
    this.seedBank();
    this.settle('farfalla', moths);
    this.settle('coccinella', ladybugs);
    this.settle('ragno', spiders);
    this.settle('rana', frogs);
    for (const a of this.animals) a.age = r.range(0, a.maxAge * 0.5);
    stockHoppers(this, hoppers);
    this.fillWaters();
    for (const n of this.nests) n.queen!.age = r.range(0, n.queen!.maxAge * 0.4);
  }

  /** Popola le acque: alla nascita del prato, o quando si riapre un salvataggio di prima dei pesci. */
  fillWaters(): void {
    for (const [kind, n] of STOCK) stock(this, kind, n);
  }

  private settle(kind: Kind, n: number, x?: number, y?: number): void {
    const hue = this.rng.next();
    for (let i = 0; i < n; i++) {
      const [ax, ay] = kind === 'rana' ? this.shore() : x === undefined || y === undefined ? this.flowery() : [x + this.rng.gauss() * 2, y + this.rng.gauss() * 2];
      const a = this.addAnimal(kind, ax, ay, this.freshGenes(kind === 'farfalla' ? (hue + this.rng.gauss() * 0.16 + 1) % 1 : 0, ax, ay));
      // Chi arriva da fuori è adulto, e i sessi si alternano: così la specie può ripartire.
      a.age = MATING[kind]?.adult ?? 0;
      a.female = i % 2 === 0;
      a.name = makeName(a.id, a.female);
      if (kind !== 'rana') continue;
      [a.x, a.y] = this.nook(a, true);
      a.px = a.tx = a.x;
      a.py = a.ty = a.y;
      this.#toads.push(a);
    }
  }

  /** Un punto tra i fiori: gli insetti non si stabiliscono sulle rocce o nel folto. */
  private flowery(): [number, number] {
    if (!this.plants.length) return this.dryPlace();
    const p = this.rng.pick(this.plants);
    return [clamp(p.x + this.rng.gauss() * 6, 9, W - 9), clamp(p.y + this.rng.gauss() * 5, 9, H - 9)];
  }
  /** Gli stagni dove si può vivere tutto l'anno: il laghetto in quota è troppo freddo. */
  private warmPonds(): Pond[] {
    return this.ponds.filter((p, i) => p.kind !== 'quota' && p.kind !== 'temporaneo' && this.levels[i] > 0.4);
  }
  /** Un punto della riva, vicino a (x, y) se indicato. */
  shore(x?: number, y?: number): [number, number] {
    const p = x === undefined || y === undefined ? this.rng.pick(this.warmPonds()) : this.nearestPond(x, y);
    for (let i = 0; i < 80; i++) {
      const sx = x === undefined ? p.x + this.rng.range(-1.7, 1.7) * p.rx : x + this.rng.gauss() * 9;
      const sy = y === undefined ? p.y + this.rng.range(-1.7, 1.7) * p.ry : y + this.rng.gauss() * 7;
      if (!this.inside(sx, sy, 9)) continue;
      const { d, level } = this.basin(sx, sy);
      if (d > level && d < level + 0.3) return [sx, sy];
    }
    const ang = x === undefined || y === undefined ? this.rng.range(0, Math.PI * 2) : Math.atan2((y - p.y) / p.ry, (x - p.x) / p.rx) + this.rng.gauss() * 0.2;
    return this.bank(this.ponds.indexOf(p), ang) ?? [p.x, p.y];
  }
  /** Dove la riva di uno stagno incontra una direzione: dal centro verso fuori finché finisce l'acqua, e poi `m` passi. */
  bank(i: number, ang: number, m = 1.2): [number, number] | null {
    const p = this.ponds[i];
    const [c, s] = [Math.cos(ang) * p.rx, Math.sin(ang) * p.ry];
    const long = dist(c, s);
    for (let q = 0.2; q < 1.9; q += 1.2 / long) {
      const [x, y] = [p.x + c * q, p.y + s * q];
      if (!this.inside(x, y, 9)) return null;
      const k = this.cell(x, y);
      if (this.pondAt[k] !== i) return null;
      if (this.pond[k] > this.levels[i]) return [x + (c / long) * m, y + (s / long) * m];
    }
    return null;
  }
  #landings: Acqua['fords'] | null = null;
  /** I guadi che si raggiungono davvero: in fondo a una forra l'acqua si vede e non si beve. */
  private get landings(): Acqua['fords'] {
    return (this.#landings ??= this.acqua.fords.filter((f) => {
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += this.steep(f.x + Math.cos(i * 0.785) * 8, f.y + Math.sin(i * 0.785) * 8);
      return sum < 7;
    }));
  }
  /** Un posto dove bere tutto per sé: la riva più vicina, ma ognuno la raggiunge in un punto diverso. */
  beach(x: number, y: number, m = 1.2): [number, number] {
    let pond = -1;
    let bd = Infinity;
    this.ponds.forEach((p, i) => {
      if (this.levels[i] < 0.35) return;
      const d = dist(p.x - x, p.y - y);
      const far = d - (d * this.levels[i]) / Math.max(0.01, dist((x - p.x) / p.rx, (y - p.y) / p.ry));
      if (far >= bd) return;
      bd = far;
      pond = i;
    });
    const brooks: [number, number][] = [];
    let near = Infinity;
    for (const f of this.landings) {
      if (Math.abs(f.x - x) > bd || this.flows[f.run] < 0.2) continue;
      const d = dist(f.x - x, f.y - y);
      if (d > bd || d > near + 26) continue;
      near = Math.min(near, d);
      brooks.push([f.x, f.y]);
    }
    if (brooks.length) {
      const close = brooks.filter(([fx, fy]) => dist(fx - x, fy - y) < near + 26);
      const [fx, fy] = this.rng.pick(close);
      return [fx + this.rng.gauss() * 2.5, fy + this.rng.gauss() * 2.5];
    }
    if (pond < 0) return this.drink(x, y);
    const p = this.ponds[pond];
    const ang = Math.atan2((y - p.y) / p.ry, (x - p.x) / p.rx);
    for (let i = 0; i < 6; i++) {
      const spot = this.bank(pond, ang + this.rng.gauss() * Math.min(0.5, 26 / p.rx) * (1 + i * 0.4), m);
      if (spot) return spot;
    }
    return [p.x, p.y];
  }
  /** Da che parte è l'acqua, se è a portata di muso. */
  edge(x: number, y: number, dir: number): number | null {
    for (const r of [2, 3.6]) for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
      if (this.isWater(x + Math.cos(dir + turn) * r, y + Math.sin(dir + turn) * r)) return dir + turn;
    }
    return null;
  }
  water(x: number, y: number): [number, number] {
    const p = this.nearestPond(x, y);
    for (let i = 0; i < 60; i++) {
      const wx = p.x + this.rng.range(-1, 1) * p.rx;
      const wy = p.y + this.rng.range(-1, 1) * p.ry;
      const { d, level } = this.basin(wx, wy);
      if (d < 0.82 * level) return [wx, wy];
    }
    return [p.x, p.y];
  }

  // ------------------------------------------------------- indice spaziale

  private bucketOf(x: number, y: number): Plant[] {
    return this.buckets[clamp(Math.floor(y / BUCKET), 0, BH - 1) * BW + clamp(Math.floor(x / BUCKET), 0, BW - 1)];
  }
  private reindex(): void {
    for (const b of this.buckets) b.length = 0;
    for (const p of this.plants) this.bucketOf(p.x, p.y).push(p);
    this.gather();
  }
  /** Una pianta nuova prende posto nell'indice. */
  private root(x: number, y: number, p: Plant): void {
    const b = this.bucketOf(x, y);
    b.push(p);
    this.#hook(this.#bucket(x, y), p);
  }
  #bucket(x: number, y: number): number {
    return clamp(Math.floor(y / BUCKET), 0, BH - 1) * BW + clamp(Math.floor(x / BUCKET), 0, BW - 1);
  }
  /** In fondo alla fila della sua casella: l'ordine conta, perché decide chi viene scelto a parità. */
  #hook(c: number, p: Plant): void {
    let n = this.#free;
    if (n) this.#free = this.#next[n];
    else {
      n = this.#used++;
      if (n >= this.#next.length) {
        const more = Math.max(4096, n * 2);
        const [next, spots] = [new Int32Array(more), new Float64Array(more * 2)];
        next.set(this.#next);
        spots.set(this.#spots);
        this.#next = next;
        this.#spots = spots;
      }
    }
    this.#next[n] = 0;
    this.#spots[n * 2] = p.x;
    this.#spots[n * 2 + 1] = p.y;
    this.#plantAt[n] = p;
    let last = this.#first[c];
    if (!last) this.#first[c] = n;
    else {
      while (this.#next[last]) last = this.#next[last];
      this.#next[last] = n;
    }
  }
  #unhook(c: number, p: Plant): void {
    for (let prev = 0, n = this.#first[c]; n; prev = n, n = this.#next[n]) {
      if (this.#plantAt[n] !== p) continue;
      if (prev) this.#next[prev] = this.#next[n];
      else this.#first[c] = this.#next[n];
      this.#plantAt[n] = null;
      this.#next[n] = this.#free;
      this.#free = n;
      return;
    }
  }

  /** Visita le piante entro un raggio. */
  near(x: number, y: number, r: number, fn: (p: Plant, d: number) => void): void {
    const first = this.#first;
    const next = this.#next;
    const spots = this.#spots;
    const plants = this.#plantAt;
    const x0 = Math.max(0, Math.floor((x - r) / BUCKET));
    const x1 = Math.min(BW - 1, Math.floor((x + r) / BUCKET));
    const y0 = Math.max(0, Math.floor((y - r) / BUCKET));
    const y1 = Math.min(BH - 1, Math.floor((y + r) / BUCKET));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        for (let n = first[j * BW + i]; n; n = next[n]) {
          const d = dist(spots[n * 2] - x, spots[n * 2 + 1] - y);
          if (d > r) continue;
          const p = plants[n]!;
          if (!p.dead) fn(p, d);
        }
      }
    }
  }

  /** Visita gli animali vivi entro un raggio. */
  around(x: number, y: number, r: number, fn: (a: Animal, d: number) => void): void {
    const x0 = Math.max(0, Math.floor((x - r) / RANGE));
    const x1 = Math.min(RW - 1, Math.floor((x + r) / RANGE));
    const y0 = Math.max(0, Math.floor((y - r) / RANGE));
    const y1 = Math.min(RH - 1, Math.floor((y + r) / RANGE));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        for (let n = this.heads[j * RW + i]; n > 0; n = this.nexts[n]) {
          const a = this.ranged[n - 1];
          if (a.dead) continue;
          const d = dist(a.x - x, a.y - y);
          if (d <= r) fn(a, d);
        }
      }
    }
  }
  /** Come `around`, ma si ferma al primo animale adatto. */
  private first(x: number, y: number, r: number, ok: (a: Animal, d: number) => boolean): Animal | undefined {
    let hit: Animal | undefined;
    this.around(x, y, r, (a, d) => {
      if (!hit && ok(a, d)) hit = a;
    });
    return hit;
  }

  bestPlant(a: Animal, r: number, score: (p: Plant, d: number) => number): Plant | null {
    let best: Plant | null = null;
    let top = 0;
    this.near(a.x, a.y, r, (p, d) => {
      const s = score(p, d);
      if (s > top) {
        top = s;
        best = p;
      }
    });
    return best;
  }

  plant(id: number): Plant | undefined {
    return this.plantById.get(id);
  }
  animal(id: number): Animal | undefined {
    return this.animalById.get(id);
  }
  nest(id: number): Nest | undefined {
    return this.nestById.get(id);
  }
  plantTop(p: Plant): number {
    return FLOWERS[p.sp].height * p.tall * (0.25 + 0.75 * p.size);
  }

  // ----------------------------------------------------------------- passo

  step(): void {
    measure(this.scale);
    this.tick++;
    this.time += DT;
    this.fauna.travel();
    this.actor = null;
    this.updateSky();
    this.updateWeather();
    // Piante e suolo cambiano lentamente: se ne aggiorna un ventesimo per volta.
    const slot = this.tick % 10;
    this.updateSoil(this.tick % 20);
    for (let i = this.tick % 20; i < this.plants.length; i += 20) this.updatePlant(this.plants[i], DT * 20);
    if (slot === 0) {
      this.sweepPlants();
      this.updateNests();
      this.updateSprays();
      this.updateCarcasses();
      growAlgae(this);
      this.paura.grow(this);
      this.frutti.grow(this);
      this.salute.tick(this);
      this.mente.tick(this);
      if (this.scenes.length) this.scenes = this.scenes.filter((s) => this.time - s.t < 9);
    }
    if (this.tick % 10 === 5) this.cronaca.tick(this);
    if (this.tick % 100 === 50) {
      this.updateWood();
      this.frutti.stamp(this);
    }
    this.hornets.length = 0;
    this.#toads.length = 0;
    this.queens.length = 0;
    const crowd = (this.ranged = this.animals);
    if (this.nexts.length <= crowd.length) this.nexts = new Int32Array(crowd.length * 2);
    this.heads.fill(0);
    for (let i = crowd.length; i > 0; i--) {
      const a = crowd[i - 1];
      if (a.kind === 'vespa') this.hornets.push(a);
      else if (a.kind === 'regina') this.queens.push(a);
      else if (a.kind === 'rana') this.#toads.push(a);
      const c = Math.floor(a.y / RANGE) * RW + Math.floor(a.x / RANGE);
      this.nexts[i] = this.heads[c];
      this.heads[c] = i;
    }
    if (this.tick % 10 === 5) this.fauna.census();
    this.fauna.muster();
    this.#litter();
    const n = this.animals.length;
    for (let i = 0; i < n; i++) this.updateAnimal(this.animals[i]);
    this.actor = null;
    settle(this, hidden);
    this.stirpe.observe(this);
    if (this.animals.some((a) => a.dead || a.gone)) {
      for (const a of this.animals) {
        if (!a.dead && !a.gone) continue;
        this.animalById.delete(a.id);
        if (a.dead) this.stirpe.bury(a, this.time);
      }
      this.animals = this.animals.filter((a) => !a.dead && !a.gone);
    }
    if (this.tick % 40 === 0) this.census();
  }

  /** I resti che si possono ancora raccogliere, casella per casella come gli animali: le formiche li cercano di continuo. */
  #lying = new Int32Array(0);
  #beside = new Int32Array(512);
  #laid = 0;
  #litter(): void {
    const { corpses } = this;
    if (this.#lying.length !== RW * RH) this.#lying = new Int32Array(RW * RH);
    else this.#lying.fill(0);
    if (this.#beside.length <= corpses.length) this.#beside = new Int32Array(corpses.length * 2);
    for (let i = corpses.length; i > 0; i--) {
      const c = corpses[i - 1];
      if (c.taken || (c.full && c.meat <= 0)) continue;
      const k = Math.floor(c.y / RANGE) * RW + Math.floor(c.x / RANGE);
      this.#beside[i] = this.#lying[k];
      this.#lying[k] = i;
    }
    this.#laid = corpses.length;
  }
  /** Il primo resto a portata, nell'ordine in cui sono caduti. */
  private crumb(x: number, y: number, r: number): Corpse | undefined {
    const { corpses } = this;
    const good = (c: Corpse): boolean => !c.taken && (!c.full || c.meat > 0) && dist(c.x - x, c.y - y) < r;
    let first = this.#laid + 1;
    const x1 = Math.min(RW - 1, Math.floor((x + r) / RANGE));
    const y1 = Math.min(RH - 1, Math.floor((y + r) / RANGE));
    for (let j = Math.max(0, Math.floor((y - r) / RANGE)); j <= y1; j++) for (let i = Math.max(0, Math.floor((x - r) / RANGE)); i <= x1; i++) {
      for (let n = this.#lying[j * RW + i]; n; n = this.#beside[n]) if (n < first && good(corpses[n - 1])) first = n;
    }
    if (first <= this.#laid) return corpses[first - 1];
    // Chi è caduto durante questo stesso passo.
    for (let i = this.#laid; i < corpses.length; i++) if (good(corpses[i])) return corpses[i];
    return undefined;
  }

  /** Chi torna da un viaggio riprende il suo posto, con il suo nome e la sua famiglia. */
  welcome(a: Animal): void {
    a.gone = false;
    this.animals.unshift(a);
    this.animalById.set(a.id, a);
  }

  /** Una volta al secondo: ciò che muore viene mangiato, si consuma e nutre la terra. */
  private updateCarcasses(): void {
    for (const c of this.corpses) {
      c.t += 1;
      if (!c.full) {
        if (c.t > 45 && !c.taken) {
          c.taken = true;
          this.feedSoil(c.x, c.y, 0.12);
        }
        continue;
      }
      if (c.meat > 0) {
        // Al freddo la carne si conserva.
        c.meat -= (c.full / 210) * (0.2 + 0.8 * this.actAt(c.x, c.y));
        if (c.meat <= 0) c.t = 0;
      } else if (c.t > 170) c.taken = true;
      this.feedSoil(c.x + this.rng.gauss() * 3, c.y + this.rng.gauss() * 2.4, 0.012 * Math.sqrt(c.full));
    }
    if (this.corpses.some((c) => c.taken)) this.corpses = this.corpses.filter((c) => !c.taken);
  }

  private updateWeather(): void {
    const r = this.rng;
    if (this.rain > 0) {
      this.rain -= DT;
      if (this.rain <= 0) this.note(this.temp < 5 ? 'Smette di nevicare.' : 'Spiove. Il prato luccica.', 'nota');
    }
    if (this.drought > 0) {
      this.drought -= DT;
      if (this.drought <= 0) this.note('La siccità è finita, l’aria torna mite.', 'stagione');
    }
    if (this.clima) this.realRain(this.clima);
    else this.rainTimer -= DT;
    if (!this.clima && this.rainTimer <= 0) {
      this.rainTimer = this.season === 3 ? r.range(28, 60) : r.range(45, 110);
      // Certe estati la pioggia non arriva.
      if (this.drought <= 0 && this.season === 1 && r.chance(0.22)) {
        this.drought = r.range(55, 85);
        this.note('Non piove più: comincia un’estate di siccità.', 'pericolo');
      } else if (this.drought <= 0) this.rain = r.range(10, 20);
    }
    // Gli stagni seguono piogge e siccità, lentamente.
    const rest = 1 - 0.05 * Math.sin((this.yearPhase - 0.15) * Math.PI * 2);
    this.level = clamp(this.level + (this.drought > 0 ? -0.0026 : this.rain > 0 && this.temp >= 4 ? 0.0016 : (rest - this.level) * 0.006) * DT, 0.74, 1.07);
    let water = 0;
    if (this.level < 0.84) this.noteOnce('secca', YEAR, 'Gli stagni si ritirano: attorno all’acqua resta un anello di fango.', 'pericolo');
    for (let b = 0; b < BANDS; b++) {
      // In quota nevica prima e il disgelo arriva più tardi; appena sopra zero la neve si scioglie piano.
      const t = this.temp - LAPSE * Math.max(0, b / (BANDS - 1) - 0.06);
      const melt = t > 3 ? (b ? 0.0035 * clamp((t - 3) / 6, 0.12, 1) : 0.0035) : 0.0004;
      const before = this.snows[b];
      this.snows[b] = clamp(before + (this.rain > 0 && t < 4 ? 0.012 : -melt) * DT * 10, 0, 1);
      // Dai monti scende sia la pioggia sia la neve che si scioglie.
      if (this.rain > 0 && t >= 4) water += this.bandArea[b] * DT;
      water += Math.max(0, before - this.snows[b]) * this.bandArea[b] * MELT;
    }
    this.snow = this.snows[0];
    this.updateWater(water / DT);
  }

  /** La pioggia dei dati, mese per mese, raccolta in temporali: ne cade tanta quanta ne è caduta davvero. */
  private realRain(clima: Clima): void {
    const month = Math.floor(this.time / MONTH);
    const dry = clima.dry(month);
    if (dry && month !== Math.floor((this.time - DT) / MONTH)) {
      if (this.drought <= 0) this.note('Da settimane cade troppa poca pioggia: è siccità.', 'pericolo');
      // Un attimo più del mese: se anche il prossimo è secco, la siccità continua.
      this.drought = Math.max(this.drought, MONTH + 1);
    }
    // Il cielo chiuso da chi gioca resta chiuso.
    if (this.drought > 1 && !dry) return;
    this.owed += clima.wet(month, MONTH) * DT;
    if (this.rain > 0 || this.owed < this.burst) return;
    this.rain = this.owed;
    this.owed = 0;
    this.burst = this.rng.range(3, 11);
  }

  /** `inflow` è l'acqua che arriva al suolo: circa 1 quando piove ovunque. */
  private updateWater(inflow: number): void {
    const f = this.flows;
    const base = this.drought > 0 ? 0.06 : 0.34;
    f[TORRENT] += (base + inflow * 1.35 - f[TORRENT]) * 0.055 * DT;
    // Il calcare beve la pioggia e il torrente che vi sparisce, e li restituisce con calma.
    this.aquifer = clamp(this.aquifer + (inflow * 0.02 + f[TORRENT] * 0.0035 - this.aquifer * 0.0105) * DT, 0, 1);
    f[SPRING] += (0.4 + 0.85 * this.aquifer - f[SPRING]) * 0.02 * DT;
    f[OUTLET] += (0.15 + 0.35 * f[TORRENT] + 0.45 * f[SPRING] - f[OUTLET]) * 0.03 * DT;
    for (let i = 0; i < f.length; i++) this.brims[i] = clamp((f[i] - 1) * 2, -1.9, 1.8);
    this.fillPonds(0.025 * DT);
    const flood = f[TORRENT] > (this.flooding ? 1.2 : FLOOD);
    if (flood && !this.flooding) {
      // La piena lascia il limo sulle sponde.
      for (const k of this.acqua.banks) {
        this.soil[k] = Math.min(1, this.soil[k] + 0.1);
        this.wet[k] = 1;
      }
      this.noteOnce('piena', YEAR / 4, this.season === 0 ? 'La neve si scioglie e il torrente è in piena: chi è piccolo resta bloccato sulla sua sponda.' : 'Il torrente è in piena. Le sponde vanno sott’acqua, e il limo che resta nutrirà i fiori.', 'pericolo');
    }
    this.flooding = flood;
    if (f[TORRENT] < 0.14) this.noteOnce('magra', YEAR, 'Il torrente è ridotto a un filo tra i sassi. Solo la risorgiva continua a scorrere.', 'pericolo');
  }
  /** Ogni specchio d'acqua ha il suo carattere. */
  private fillPonds(k: number): void {
    this.ponds.forEach((p, i) => {
      const low = 1 - this.level;
      const goal = p.kind === 'temporaneo' ? 1.03 * smooth(0.54, 0.76, this.aquifer) : p.kind === 'pozza' ? Math.min(1.05, 1 - low * 2.2) : p.kind === 'lago' ? 1 - low * 0.5 : 1 - low;
      const old = this.levels[i];
      this.levels[i] = old + (goal - old) * k;
      if (p.kind !== 'temporaneo' || k === 1) return;
      if (old < 0.6 && this.levels[i] >= 0.6) this.noteOnce('lago-sale', YEAR / 3, 'Sull’altopiano il calcare è saturo: l’acqua risale dalle fessure e il prato torna lago.', 'stagione');
      if (old > 0.3 && this.levels[i] <= 0.3) this.noteOnce('lago-scende', YEAR / 3, 'Il lago dell’altopiano si è svuotato sottoterra: sul fondo spunta già l’erba.', 'stagione');
    });
  }

  /** Una riga su venti per volta: ogni cella cambia una volta ogni due secondi. */
  private updateSoil(slot: number): void {
    const raining = this.rain > 0;
    const { wet, baseMoist, soil, baseSoil } = this;
    const pace = raining ? 0.154 : this.drought > 0 ? 0.059 : 0.024;
    const part = this.drought > 0 ? 0.25 : 1;
    for (let j = slot; j < GH; j += 20) {
      for (let k = j * GW, end = k + GW; k < end; k++) {
        const goal = raining ? Math.min(1, baseMoist[k] + 0.4) : baseMoist[k] * part;
        wet[k] += (goal - wet[k]) * pace;
        soil[k] += (baseSoil[k] - soil[k]) * 0.0018;
      }
    }
  }

  private feedSoil(x: number, y: number, amount: number): void {
    const k = this.cell(x, y);
    this.soil[k] = Math.min(1, this.soil[k] + amount);
  }

  // ---------------------------------------------------------------- piante

  /** Il momento dell'anno come lo sente una pianta: con un clima vero il caldo lo porta avanti, il freddo e la quota indietro. `home` è lo scarto di temperatura a cui è abituata. */
  plantPhase(x: number, y: number, home = 0): number {
    if (!this.clima) return this.yearPhase;
    return this.yearPhase + clamp(this.lead + (this.terra.heat[this.cell(x, y)] - home) * LEAD, -MAX_SHIFT, MAX_SHIFT);
  }
  /** Quanto una specie è in fiore in un posto. */
  bloomWindow(sp: number, x: number, y: number): number {
    const f = FLOWERS[sp];
    const [c, w] = f.bloom;
    const d = Math.abs((f.byDay ? this.yearPhase : this.plantPhase(x, y, f.home)) - c);
    // Chi anticipa molto può sbocciare già alla fine dell'inverno.
    return 1 - smooth(w * 0.7, w, Math.min(d, 1 - d));
  }

  /** Il clima del posto va bene per questa specie? */
  private suits(sp: number, x: number, y: number): boolean {
    const k = this.cell(x, y);
    const [lo, hi] = FLOWERS[sp].climate;
    const t = this.terra.heat[k];
    return t >= lo && t <= hi && this.terra.rock[k] < 0.6;
  }
  private canRoot(x: number, y: number, sp: number): boolean {
    if (!this.inside(x, y, 8) || !this.suits(sp, x, y)) return false;
    const { pond, level, d } = this.basin(x, y);
    // L'iris segue l'acqua, gli altri restano nelle loro macchie: in mezzo c'è solo erba.
    if (sp !== 4 && this.patch[this.cell(x, y)] < 0.5) return false;
    // Sul fondo del lago temporaneo si fiorisce finché resta asciutto.
    if (d < (sp === 4 || pond.kind === 'temporaneo' ? level + 0.02 : 1.14) || this.shade[this.cell(x, y)] > 0.8) return false;
    if (this.acqua.stream[this.cell(x, y)] < (sp === 4 ? 0.3 : 1.6) || this.site(x, y, 9)) return false;
    let crowd = 0;
    let kin = 0;
    let touching = false;
    this.near(x, y, 5.5, (o, dist) => {
      crowd++;
      if (o.sp === sp) kin++;
      if (dist < 1.5) touching = true;
    });
    // Troppi parenti vicini attirano gli stessi parassiti: è ciò che tiene vario il prato.
    if (touching || crowd > 4 || kin > 2) return false;
    return !this.nests.some((n) => dist(n.x - x, n.y - y) < 4.5);
  }

  private updatePlant(p: Plant, dt: number): void {
    if (p.dead) return;
    const r = this.rng;
    const f = FLOWERS[p.sp];
    const k = this.cell(p.x, p.y);
    const fit = clamp(1.25 - Math.abs(this.wet[k] - f.moist) * 2.1, 0, 1);
    const temp = this.temp + this.#place[k * 8];
    const act = smooth(4, 12, temp);
    // Ognuna è abituata alla sua casa: alla genziana bastano le estati fresche.
    const warm = smooth(3, 13, temp - f.home);
    const grow = LUCE * this.light * (1 - 0.6 * this.shade[k]) * warm * fit * smooth(0.05, 0.4, this.soil[k]);
    p.age += dt;
    p.size = clamp(p.size + grow * 0.022 * dt, 0.05, 1);
    // Il trifoglio fissa l'azoto: arricchisce il suolo invece di impoverirlo.
    this.soil[k] = clamp(this.soil[k] + (p.sp === 3 ? 0.0012 : -0.0011) * grow * dt, 0, 1);

    // Afidi: crescita logistica, più veloce se le formiche li proteggono.
    if (p.aphids > 0) {
      const cap = 3 + 13 * p.size;
      // Più colonie ci sono, più trovano nemici: parassitoidi, funghi, sirfidi.
      const rate = (0.036 - 0.055 * this.infested) * act * (p.guards > 0 ? 1.35 : 1);
      p.aphids += p.aphids * rate * (1 - p.aphids / cap) * dt;
      if (act < 0.2) p.aphids = Math.max(0.6, p.aphids * (1 - 0.018 * dt));
      if (p.aphids < 0.35 || (act < 0.2 && r.chance(0.0045 * dt))) p.aphids = 0;
      if (p.aphids > 7 && r.chance(0.011 * dt * act)) {
        const q = this.bestPlant({ x: p.x, y: p.y } as Animal, 16, (o) => (o.aphids === 0 && o.size > 0.3 ? r.next() : 0));
        if (q) q.aphids = 1.5;
      }
    }
    p.guards = Math.max(0, p.guards - dt * 0.5);

    // Sott'acqua resiste solo l'iris.
    if (p.sp !== 4 && this.isWater(p.x, p.y)) p.health -= 0.03 * dt;
    p.health = clamp(p.health + (0.005 + 0.016 * grow - 0.00075 * p.aphids - (fit < 0.15 && warm > 0.3 ? 0.012 : 0)) * dt, 0, 1);

    const goal = p.size > 0.55 ? this.bloomWindow(p.sp, p.x, p.y) * smooth(0.15, 0.5, p.health) : 0;
    p.bloom += (goal - p.bloom) * 0.06 * dt;
    if (p.bloom > 0.4) p.nectar = Math.min(1, p.nectar + 0.03 * LUCE * this.light * p.bloom * dt);
    else p.nectar *= 0.95;

    // Semi: molti se impollinata, pochissimi da sola.
    if (p.bloom > 0.5 && r.chance((p.pollinated ? 0.028 : 0.0022) * dt)) {
      const kid = p.pollinated ? p : { ...p, pollenHue: p.hue, pollenTall: p.tall };
      for (let i = 0; i < 2; i++) {
        const a = r.range(0, Math.PI * 2);
        const d = r.chance(0.12) ? r.range(12, 45) : r.range(2, 9);
        const x = p.x + Math.cos(a) * d;
        const y = p.y + Math.sin(a) * d * 0.8;
        if (this.canRoot(x, y, p.sp) && Math.abs(this.wet[this.cell(x, y)] - f.moist) < 0.42) {
          if (d > 6) this.frutti.fly(this, p.x, p.y, x, y);
          this.root(x, y, this.addPlant(p.sp, x, y, 0.08, kid));
        }
      }
      p.pollinated = false;
      p.pollenHue = p.hue;
      p.pollenTall = p.tall;
    }
    if (p.health <= 0 || p.age > p.maxAge) {
      p.dead = true;
      this.feedSoil(p.x, p.y, 0.25 * p.size);
    }
  }

  private sweepPlants(): void {
    if (this.plants.some((p) => p.dead)) {
      for (const p of this.plants) {
        if (!p.dead) continue;
        this.plantById.delete(p.id);
        const b = this.bucketOf(p.x, p.y);
        b.splice(b.indexOf(p), 1);
        this.#unhook(this.#bucket(p.x, p.y), p);
      }
      this.plants = this.plants.filter((p) => !p.dead);
    }
    let sick = 0;
    for (const p of this.plants) if (p.aphids > 1) sick++;
    this.infested = this.plants.length ? sick / this.plants.length : 0;
  }

  // ------------------------------------------------------------------ nidi

  private updateNests(): void {
    for (const n of this.nests) {
      n.workers = 0;
      n.drones = 0;
    }
    for (const a of this.animals) {
      if (!a.home) continue;
      const n = this.nest(a.home);
      if (!n) continue;
      if (a.kind === 'fuco') n.drones++;
      else if (a.kind !== 'regina') n.workers++;
    }
    for (const n of [...this.nests]) {
      // Le operaie sono tutte figlie della regina: i suoi geni valgono per la colonia intera.
      const g = n.queen?.genes;
      const temp = this.tempAt(n.x, n.y);
      this.here = smooth(4, 12, temp + (g ? relief(warmth(g), temp - this.temp) : 0));
      const bees = n.type === 'alveare';
      n.food = Math.max(0, n.food - (n.workers + n.drones) * (g ? spend(LAND, upkeep(bees ? 'ape' : 'formica', g), warmth(g), g.dry, temp, dryness(this.wet[this.cell(n.x, n.y)])) : 1) * 0.0016 * (0.25 + 0.75 * this.here));
      this.reign(n);
      this.raise(n);
      if (bees) this.varroa(n);
      if (n.workers === 0 && (n.food < 1 || !n.queen) && !n.brood.length) {
        n.food = -1;
        this.note(bees ? 'Un alveare è rimasto muto: la colonia è crollata.' : 'Un formicaio è stato abbandonato.', 'morte');
      } else if (bees) this.swarm(n);
    }
    if (this.nests.some((n) => n.food < 0)) {
      for (const n of this.nests) if (n.food < 0) this.nestById.delete(n.id);
      this.nests = this.nests.filter((n) => n.food >= 0);
    }
  }

  /** La regina depone, invecchia e viene sostituita. */
  private reign(n: Nest): void {
    const r = this.rng;
    const bees = n.type === 'alveare';
    const q = n.queen;
    n.timer -= 1;
    if (!q) {
      // Senza regina: le operaie nutrono una larva giovane a pappa reale.
      const heir = n.brood.some((b) => b.caste === 'regina') || this.queens.some((a) => !a.dead && a.home === n.id);
      if (!heir && !this.crownLarva(n) && !n.orphan) {
        n.orphan = true;
        this.note('Un alveare è rimasto senza regina e senza uova: non nasceranno altre api.', 'morte');
      }
      return;
    }
    q.age += 1;
    if (q.age > q.maxAge && this.here > 0.5) {
      if (!bees) {
        const other = this.nests.find((o) => o.type === 'formicaio' && o !== n && o.queen)?.queen;
        n.queen = this.freshQueen(n.type, this.mixGenes(q.genes, q.sire), other ? this.mixGenes(other.genes, other.sire) : this.freshGenes(), q.gen + 1);
        this.note(`In un formicaio la regina ${q.name} è morta. Le succede la figlia ${n.queen.name}.`, 'nascita');
      } else if (this.season < 2 && this.crownLarva(n)) {
        n.queen = null;
        this.note(`La regina ${q.name} è morta di vecchiaia. Le operaie allevano un’erede a pappa reale.`, 'morte');
        return;
      }
    }
    const cap = bees ? 30 : 20;
    if (n.timer <= 0 && this.here > 0.5 && n.workers + n.brood.length < cap + 4 && n.workers < cap && n.food > (bees ? 3 : 1)) {
      const drone = bees && this.season < 2 && n.workers > 12 && n.food > 7 && n.drones < 5 && r.chance(0.2);
      n.brood.push({ age: 0, caste: drone ? 'fuco' : 'operaia' });
      n.timer = 3.2;
    }
  }

  private crownLarva(n: Nest): boolean {
    const young = n.brood.find((b) => b.caste === 'operaia' && b.age < 10);
    if (!young) return false;
    young.caste = 'regina';
    return true;
  }

  /** Uovo, larva, pupa: la covata cresce al caldo del nido e consuma scorte. */
  private raise(n: Nest): void {
    const bees = n.type === 'alveare';
    const pace = bees ? Math.max(0.35, this.here) : this.here;
    const cost = (bees ? 0.75 : 0.5) / (PUPA_AGE - LARVA_AGE);
    const grown: Brood[] = [];
    n.brood = n.brood.filter((b) => {
      if (b.age >= LARVA_AGE && b.age < PUPA_AGE) {
        if (n.food < cost) return !this.rng.chance(0.08);
        n.food -= cost * pace;
      }
      b.age += pace * (b.caste === 'regina' ? 1.4 : 1);
      if (b.age < BROOD_TIME) return true;
      grown.push(b);
      return false;
    });
    for (const b of grown) this.emerge(n, b.caste);
  }

  /** L'acaro cresce con la covata. Le colonie che si puliscono a vicenda lo tengono a bada: è un tratto che la regina passa alle figlie. */
  private varroa(n: Nest): void {
    const r = this.rng;
    const clean = n.queen?.genes.immune ?? 0.9;
    if (n.mites > 0) {
      const kids = Math.min(1, n.brood.length / 10);
      n.mites = clamp(n.mites + n.mites * (0.0062 * kids * (1.55 - clean) * (1 - n.mites) - 0.0014 * clean), 0, 1);
      if (n.mites < 0.004) n.mites = 0;
      if (n.mites > 0.3 && r.chance(n.mites * 0.05)) {
        const bee = this.animals.find((a) => a.kind === 'ape' && a.home === n.id && !a.dead);
        if (bee) this.kill(bee, 'varroa');
        if (n.brood.length && r.chance(0.4)) n.brood.pop();
      }
      if (n.mites > 0.55) this.noteOnce('varroa', YEAR, 'In un alveare la varroa è ovunque: le api nascono con le ali accartocciate. Si salvano le colonie che sanno ripulirsi.', 'pericolo', n);
      if (n.mites > 0.15 && r.chance(0.004 * n.mites)) {
        // Un'ape che sbaglia porta di casa ne porta qualcuno dal vicino.
        const o = this.nests.find((q) => q.type === 'alveare' && q !== n && !q.mites && dist(q.x - n.x, q.y - n.y) < 260 && r.chance(0.5));
        if (o) o.mites = 0.03;
      }
    } else if (this.time > YEAR * 0.6 && r.chance(0.00004)) n.mites = 0.03;
  }

  private swarm(n: Nest): void {
    if (!n.queen || n.food <= 34 || n.workers <= 24 || this.season > 1 || this.nests.filter((o) => o.type === 'alveare').length >= 36 || this.nests.filter((o) => o.type === 'alveare' && dist(o.x - n.x, o.y - n.y) < 75).length >= 3) return;
    const [x, y] = this.dryPlace(n.x, n.y, this.scale > 1 ? 110 : 55, this.scale > 1 ? 80 : 40);
    if (this.patch[this.cell(x, y)] < 0.5 || this.nests.some((o) => dist(o.x - x, o.y - y) <= 22)) return;
    const born = this.addNest('alveare', x, y, 13, n.queen);
    n.food -= 15;
    // Chi parte lascia gli acari nella covata.
    born.mites = n.mites * 0.3;
    n.queen = null;
    n.brood.push({ age: LARVA_AGE, caste: 'regina' });
    let moved = 0;
    for (const a of this.animals) {
      if (a.kind === 'ape' && a.home === n.id && moved < 12) {
        a.home = born.id;
        a.state = 'sciama';
        a.target = 0;
        moved++;
      }
    }
    this.note(`Sciamatura! Mezza colonia parte con la vecchia regina ${born.queen!.name}. Nell’alveare cresce la sua erede.`, 'nascita');
  }

  private updateSprays(): void {
    for (const s of this.sprays) {
      s.t += 1;
      const power = 0.14 * (1 - s.t / 50);
      for (const a of this.animals) {
        // Un insetticida non uccide gli animali di terra: li lascia senza cibo. Nell'acqua invece avvelena anche rane e pesci.
        if (!isBeast(a) && dist(a.x - s.x, a.y - s.y) < s.r && this.rng.chance(power)) this.kill(a, 'veleno');
      }
      this.near(s.x, s.y, s.r, (p) => {
        p.aphids *= 1 - power * 1.4;
      });
    }
    this.sprays = this.sprays.filter((s) => s.t < 50);
  }

  // --------------------------------------------------------------- animali

  eat(hunter: Hunter, prey: Animal, by?: Animal): void {
    if (prey.dead) return;
    prey.killer = hunter;
    this.kill(prey, 'predato');
    this.tally(hunter, prey.kind === 'uovo' ? (`uova_${prey.of!}` as EggKey) : prey.kind, 1);
    if (by) by.meals++;
  }
  private tally(hunter: Hunter, prey: keyof Counts, n: number): void {
    const key = `${hunter}>${prey}`;
    this.eaten.set(key, (this.eaten.get(key) ?? 0) + n);
  }

  kill(a: Animal, how: string): void {
    if (a.dead) return;
    a.dead = true;
    a.state = how;
    if (how !== 'predato' && !STILL.has(a.kind) && !this.isWater(a.x, a.y)) this.carcass(a, 1);
    if (a.kind === 'ragno') this.feedSoil(a.x, a.y, 0.05);
    if (isBeast(a) && !dependent(a)) this.fauna.mourn(a);
  }

  /** Lascia un corpo; `share` è la parte non ancora mangiata. */
  carcass(a: Animal, share: number, di = 0): void {
    const big = isBeast(a) && !dependent(a) ? VERT[a.kind].mass : 0;
    if (isBeast(a) && big < 0.5) return;
    this.corpses.push({ x: a.x, y: a.y, kind: a.kind, t: 0, taken: false, meat: big * share, full: big, dir: a.dir, ...(di && { di }) });
  }

  /**
   * Lo scoiattolo su un tronco: sale e scende con le unghie, e lascia la corteccia solo quando è a terra.
   * Restituisce la distanza dalla meta, mai piccola finché non è alla quota giusta.
   */
  private arrampica(a: Animal, x: number, y: number, z: number, speed: number): number {
    const [dx, dy] = [x - a.x, y - a.y];
    const d = dist(dx, dy);
    const qui = d <= PRESA;
    const meta = qui ? Math.max(0, z) : 0;
    let v = Math.min(9, speed * a.genes.speed) * DT;
    if (a.ill) v *= this.salute.vigor(a);
    if (a.ferite > 0) v *= zoppia(a);
    a.z += clamp(meta - a.z, -v, v);
    a.moving = true;
    if (qui && d > 0.02) {
      const m = Math.min(v, d);
      a.x += (dx / d) * m;
      a.y += (dy / d) * m;
      a.dir = Math.atan2(dy, dx);
    }
    return Math.max(dist(x - a.x, y - a.y), Math.abs(meta - a.z) > 0.05 ? PRESA : 0);
  }

  /** Muove verso un punto; restituisce la distanza rimasta. */
  go(a: Animal, x: number, y: number, z: number, speed: number): number {
    // Una meta oltre il bordo non si raggiunge mai: chi la inseguiva restava appeso lì per ore.
    x = clamp(x, 5.5, W - 5.5);
    y = clamp(y, 5.5, H - 5.5);
    let dx = x - a.x;
    let dy = y - a.y;
    let d = dist(dx, dy);
    const info = ANIMALS[a.kind];
    const beast = isBeast(a);
    const [goalX, goalY] = [x, y];
    if (beast && GAMBE[a.kind] && z < 1.2 && this.blocked(a, d)) {
      // La strada diritta è chiusa: prima si gira al largo, poi si riprova da lì.
      [x, y] = [a.giroX, a.giroY];
      dx = x - a.x;
      dy = y - a.y;
      d = dist(dx, dy);
      if (d < 1.5) a.giro = 0;
    }
    if (a.kind === 'scoiattolo' && (a.z > 0 || (z > 0 && d <= PRESA))) return this.arrampica(a, x, y, z, speed);
    if (info.fins) return swim(this, a, x, y, speed);
    if (a.kind === 'aquila') return volaAquila(this, a, x, y, z, speed, DT, W, H);
    let v = speed * a.genes.speed * DT;
    if (a.ill) v *= this.salute.vigor(a);
    if (a.ferite > 0) v *= zoppia(a);
    a.z += (z - a.z) * (d < 2 ? 0.3 : 0.08);
    if (d < 0.02) return d;
    let heading = Math.atan2(dy, dx);
    const flies = info.flies;
    const wades = !flies && !info.swims;
    const wading = wades && this.inStream(a.x, a.y);
    if (wading) v *= 0.5;
    // Chi si ritrova dentro uno stagno nuota, e pensa solo alla riva più vicina.
    const swimming = beast && !flies && a.kind !== 'biscia' && !wading && this.isWater(a.x, a.y);
    if (swimming) {
      v *= 0.5;
      a.vel = v / DT;
    }
    // Chi ha zampe e corpo segue la fisica del passo; gli altri, una regola più semplice.
    const corre = beast && !swimming && z < 1.2 && GAMBE[a.kind] !== undefined && solid(a);
    if (corre) v *= 1 - 0.3 * this.snowAt(a.x, a.y);
    else if (!flies) {
      // In salita e nella neve alta si fatica.
      const k = this.cell(a.x, a.y);
      const high = this.#place[k * 8 + 6];
      if (high > 0.08 && a.kind !== 'camoscio') {
        const up = (this.#place[this.cell(a.x + (dx / d) * 5, a.y + (dy / d) * 5) * 8 + 6] - high) * 12;
        v *= (1 - clamp(up, 0, 0.5)) * (1 - 0.3 * this.snowAt(a.x, a.y));
      }
    }
    if (d > 1.5) {
      const wob = beast ? 0.1 : a.kind === 'farfalla' ? 0.95 : flies ? 0.35 : 0.3;
      heading += Math.sin(this.time * (flies ? 5 : 2.4) + a.id * 1.7) * wob;
    }
    if (d > 9 && !flies && a.state !== 'fugge' && beast) heading = this.paura.follow(a, heading);
    let m = Math.min(v, d);
    if (corre) [heading, m] = falcata(this, a, heading, v / DT, d, DT);
    let nx = a.x + Math.cos(heading) * m;
    let ny = a.y + Math.sin(heading) * m;
    if (wades && this.isWater(nx, ny) && (wading || this.inStream(nx, ny))) {
      // I corsi d'acqua si guadano, ma in piena passa solo chi è grande.
      if (!wading && !BIG.has(a.kind) && this.flows[this.acqua.run[this.cell(nx, ny)]] > 1.3) {
        if (isBeast(a) && !SLOW.has(a.kind)) this.noteOnce('guado', YEAR, `${a.name} si ferma sulla sponda: con la piena non si guada.`, 'nota');
        a.moving = false;
        return d;
      }
    } else if (wades && this.isWater(nx, ny) && beast && this.nuota(a, goalX, goalY, swimming)) {
      // Attraversa: tira dritto verso l'altra riva.
    } else if (wades && this.isWater(nx, ny)) {
      // Chi cammina costeggia lo stagno, sempre dallo stesso lato. Dove la riva rientra si scosta quel tanto che basta.
      const { pond } = this.basin(a.x, a.y);
      const out = Math.atan2((a.y - pond.y) / pond.ry ** 2, (a.x - pond.x) / pond.rx ** 2);
      const side = a.id % 2 ? 1 : -1;
      for (const turn of swimming ? [0] : [1.45, 1.1, 0.7, 0.3, 0]) {
        heading = out + side * turn;
        nx = a.x + Math.cos(heading) * v;
        ny = a.y + Math.sin(heading) * v;
        if (!this.isWater(nx, ny)) break;
      }
    } else if (beast && z < 1.2 && solid(a)) {
      // Un passo che finirebbe in acqua per scansare un tronco non si fa.
      const [ox, oy, turned] = around(this, a, heading, m, x, y);
      if (!this.isWater(ox, oy)) {
        nx = ox;
        ny = oy;
        heading = turned;
      }
    }
    const giu = corre ? scivola(this, a, DT) : null;
    if (giu && !this.isWater(nx + giu[0], ny + giu[1])) {
      nx += giu[0];
      ny += giu[1];
    }
    a.x = clamp(nx, 5, W - 5);
    a.y = clamp(ny, 5, H - 5);
    const turn = ((heading - a.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    // Chi corre guarda dove va: le svolte le ha già smussate la falcata.
    a.dir += turn * (corre ? 1 : 0.35);
    a.moving = true;
    if (beast) this.paura.tread(a);
    return dist(goalX - a.x, goalY - a.y);
  }

  /**
   * Quasi tutti i mammiferi sanno nuotare. Ci si butta se dall'altra parte c'è dove si vuole andare e il giro sarebbe lungo;
   * chi scappa o insegue ci pensa meno. Il gelo toglie la voglia a tutti.
   */
  private nuota(a: Animal & { kind: Beast }, x: number, y: number, dentro: boolean): boolean {
    const osa = NUOTO[a.kind];
    if (!osa) return false;
    const preme = a.state === 'fugge' || a.target > 0;
    if (!preme && this.isWater(x, y)) return false;
    const max = osa * (preme ? 2 : 1) * (this.temp < 3 && !preme ? 0.3 : 1) * (dentro ? 2.5 : 1);
    const d = dist(x - a.x, y - a.y);
    const [ux, uy] = [(x - a.x) / (d || 1), (y - a.y) / (d || 1)];
    const fin = preme ? max + 12 : Math.min(d, max + 12);
    let largo = 0;
    let riva = 0;
    for (let s = 1.5; s <= fin && !riva; s += 3) {
      if (!this.inside(a.x + ux * s, a.y + uy * s, 6)) return false;
      if (this.isWater(a.x + ux * s, a.y + uy * s)) largo = s;
      else if (largo) riva = s;
    }
    if (largo > max || (!riva && (preme || d > fin))) return false;
    if (dentro || preme) return true;
    // A piedi si va al doppio: conviene nuotare solo se la riva fa un giro largo.
    const { pond } = this.basin(a.x + (ux * largo) / 2, a.y + (uy * largo) / 2);
    let giro = Math.atan2((y - pond.y) / pond.ry, (x - pond.x) / pond.rx) - Math.atan2((a.y - pond.y) / pond.ry, (a.x - pond.x) / pond.rx);
    giro = Math.abs(giro - 2 * Math.PI * Math.round(giro / (2 * Math.PI)));
    if (largo * 2 > giro * ((pond.rx + pond.ry) / 2) * 1.5) return false;
    if (largo > 14) {
      this.tell(a, 'ha attraversato il lago a nuoto');
      this.noteOnce(`nuoto-${a.kind}`, YEAR, `${VERT[a.kind].article.replace(/^./, (c) => c.toUpperCase())} attraversa il lago a nuoto: è ${a.name}, e fuori dall’acqua si vedono solo la testa e la schiena.`, 'nota', a);
    }
    return true;
  }

  /**
   * Vero se chi cammina sta aggirando un ostacolo. Ogni cinque secondi si guarda se è avanzato: dopo due volte
   * nello stesso posto, davanti a una parete o a un burrone, sceglie un punto praticabile lì attorno e ci passa.
   */
  private blocked(a: Animal & { kind: Beast }, d: number): boolean {
    if ((this.tick + a.id) % 50 === 0) {
      const still = d > 4 && dist(a.x - a.sostaX, a.y - a.sostaY) < 4;
      a.fermo = still ? a.fermo + 1 : 0;
      a.sostaX = a.x;
      a.sostaY = a.y;
      if (a.fermo >= 2 && a.state !== 'fugge') {
        a.fermo = 0;
        const foot = GAMBE[a.kind]!.piede;
        let least = Infinity;
        for (let i = 0; i < 12; i++) {
          const h = this.rng.range(0, Math.PI * 2);
          const r = this.rng.range(14, 34);
          const [x, y] = [a.x + Math.cos(h) * r, a.y + Math.sin(h) * r];
          if (!this.inside(x, y, 10) || !this.firm(x, y)) continue;
          // Conta tutta la strada, non solo l'arrivo.
          let worst = 0;
          for (let s = 0.2; s < 1.1; s += 0.2) worst = Math.max(worst, this.steep(a.x + (x - a.x) * s, a.y + (y - a.y) * s));
          const cost = Math.max(0, worst - foot * 0.6) * 4 + this.rng.next() * 0.8;
          if (cost >= least) continue;
          least = cost;
          a.giroX = x;
          a.giroY = y;
        }
        if (least < Infinity) a.giro = this.time + 10;
      }
    }
    return a.giro > this.time;
  }

  wander(a: Animal, speed: number, z: number): void {
    a.timer -= DT;
    if (a.timer <= 0 || dist(a.tx - a.x, a.ty - a.y) < 1.2) {
      a.timer = this.rng.range(3, 8);
      const ang = a.dir + this.rng.gauss() * 1.1;
      const d = this.rng.range(8, 22);
      a.tx = a.x + Math.cos(ang) * d;
      a.ty = a.y + Math.sin(ang) * d;
      if (!this.inside(a.tx, a.ty, 10)) {
        a.tx = clamp(a.x + this.rng.range(-40, 40), 14, W - 14);
        a.ty = clamp(a.y + this.rng.range(-30, 30), 14, H - 14);
      }
      // Chi è finito in un ambiente non suo si guarda intorno e prende la direzione migliore.
      if (onLand(a.kind)) {
        if (this.strange(a, a.x, a.y) > 0.06) {
          let least = this.unease(a, a.tx, a.ty);
          for (let i = 0; i < 4; i++) {
            const h = this.rng.range(0, Math.PI * 2);
            const x = clamp(a.x + Math.cos(h) * 24, 14, W - 14);
            const y = clamp(a.y + Math.sin(h) * 24, 14, H - 14);
            const u = this.unease(a, x, y);
            if (u >= least) continue;
            least = u;
            a.tx = x;
            a.ty = y;
          }
        }
      }
      // Chi vaga evita i posti ostili: d'inverno si scende a valle, d'estate si risale.
      const worse = this.unease(a, a.tx, a.ty) - this.unease(a, a.x, a.y);
      if (worse > 0.02 && this.rng.chance(Math.min(0.97, 0.7 + 2 * worse))) {
        a.tx = clamp(a.x - (a.tx - a.x), 14, W - 14);
        a.ty = clamp(a.y - (a.ty - a.y), 14, H - 14);
      }
      if (GAMBE[a.kind as Beast] && this.steep(a.tx, a.ty) > this.ledge(a.kind)) [a.tx, a.ty] = this.flat(a.tx, a.ty, 22);
    }
    this.go(a, a.tx, a.ty, z, speed);
  }

  /** Di notte, col freddo o con la pioggia ci si ripara su una pianta. */
  shelter(a: Animal, label: string): void {
    if (label.startsWith('sverna')) {
      // D'inverno serve di meglio: coccinelle a grappoli sulla corteccia, farfalle immobili nell'edera.
      // Le coccinelle si radunano a fiuto sugli stessi pochi alberi, anno dopo anno.
      if (!a.home) a.home = (a.kind === 'coccinella' && (this.scale > 2 && this.nearestTree(a.x, a.y, 150, ROOST) || this.nearestTree(a.x, a.y, 150, 7))?.id) || (this.nearestTree(a.x, a.y, 150)?.id ?? 0);
      const t = this.tree(a.home);
      if (!t || !this.sturdy(t)) a.home = 0;
      else {
        const bug = a.kind === 'coccinella';
        const x = t.x + (((a.id * 37) % 11) / 11 - 0.5) * (bug ? 2.4 : 3) * t.s;
        const z = bug ? 1.6 + ((a.id * 53) % 13) * 0.32 : 5 + ((a.id * 53) % 17) * 0.4;
        a.state = dist(x - a.x, t.y + 0.7 - a.y) > 0.3 ? 'cerca un rifugio per l’inverno' : bug ? 'sverna in gruppo sulla corteccia' : 'sverna immobile nell’edera';
        if (a.state.startsWith('cerca')) this.go(a, x, t.y + 0.7, z, ANIMALS[a.kind].speed);
        else a.z += (z - a.z) * 0.1;
        return;
      }
    }
    if (a.state !== label) {
      a.state = label;
      const p = this.bestPlant(a, 14, (o, d) => (o.size > 0.4 ? 1 / (1 + d) : 0));
      a.target = p ? p.id : 0;
    }
    const p = this.plant(a.target);
    if (p) {
      const side = a.id % 2 ? 0.35 : -0.35;
      if (dist(p.x + side - a.x, p.y + 0.15 - a.y) > 0.1) this.go(a, p.x + side, p.y + 0.15, this.plantTop(p) * 0.6, ANIMALS[a.kind].speed * 0.6);
      else a.z += (this.plantTop(p) * 0.6 - a.z) * 0.1;
    } else a.z *= 0.95;
  }

  // ------------------------------------------------------ riproduzione

  private eligible(a: Animal, b: Animal): boolean {
    // Chi è già in cammino non torna indietro perché lei è rientrata: va a chiamarla alla tana.
    if (b.kind !== a.kind || !b.female || b.dead || b.gone || (hidden(b) && (!isBeast(a) || a.crush !== b.id || b.state === 'in letargo')) || b.sire || b.partner || b.cooldown > 0 || b.energy < (isBeast(b) ? 0.42 - 0.1 * this.fauna.need(b.kind) : 0.45) || !mature(b)) return false;
    if (a.kind === 'lupo' && !this.fauna.leads(b)) return false;
    if (ANIMALS[a.kind].fins && !sameWater(this, a, b)) return false;
    return b.suitor === a.id || this.tick - b.suitorTick >= 10;
  }
  /** La femmina disponibile più vicina: adulta, nutrita, non ancora fecondata. */
  private findMate(a: Animal, r: number): Animal | null {
    let best: Animal | null = null;
    let bd = r;
    // Tra due femmine vicine sceglie quella che gli somiglia di più.
    const weigh = (b: Animal, d: number): void => {
      if (d >= bd || !this.eligible(a, b)) return;
      // Chi ha già avuto piccoli con lei la cerca per prima.
      const seems = d * aloof(a.kind, a.genes, b.genes) * (isBeast(a) && a.memory.length ? 1 - 0.5 * this.mente.bond(this, a, b) : 1) * (isBeast(a) && this.stirpe.kinship(a.id, b.id) > 0.12 ? 3 : 1);
      if (seems >= bd) return;
      bd = seems;
      best = b;
    };
    if (isBeast(a)) for (const b of this.fauna.others(a.kind)) weigh(b, dist(b.x - a.x, b.y - a.y));
    else this.around(a.x, a.y, r, weigh);
    return best;
  }

  /** Il maschio cerca e corteggia, la femmina sceglie. Vero se il maschio è occupato. */
  courtship(a: Animal, r: number, speed: number): boolean {
    const big = isBeast(a);
    if (a.female || a.cooldown > 0 || a.energy < (big ? (a.crush ? 0.28 : 0.44 - 0.1 * this.fauna.need(a.kind)) : a.kind === 'coccinella' ? SUITOR : 0.5) || (this.season === 3 && !isBeast(a)) || !mature(a)) return false;
    const info = MATING[a.kind]!;
    // Chi non ha ancora trovato nessuno si guarda intorno due volte al secondo, non a ogni passo.
    if (a.state !== info.court && (this.tick + a.id) % 5) return false;
    // Chi ha già scelto la segue, e solo ogni mezzo secondo controlla se ce n'è una più vicina.
    let f = a.crush && (this.tick + a.id) % 5 ? (this.animal(a.crush) ?? null) : null;
    if (!f || !this.eligible(a, f)) f = this.findMate(a, r);
    // Un altro è arrivato prima: ci ripensa un momento, invece di partire e fermarsi a ogni passo.
    if (!f && a.crush && isBeast(a)) a.cooldown = 8;
    a.crush = f ? f.id : 0;
    if (!f) return false;
    a.state = info.court;
    a.target = 0;
    const d = this.go(a, f.x, f.y, f.z + (ANIMALS[a.kind].flies ? 0.5 : 0), speed);
    if (d < (big ? 14 : 5)) {
      f.suitor = a.id;
      f.suitorTick = this.tick;
      // Il richiamo di un vertebrato arriva lontano: lei lo sente e può andargli incontro, se non ne segue già un altro.
    } else if (big && this.tick - f.suitorTick >= 10 && this.animal(f.suitor)?.crush !== f.id) f.suitor = a.id;
    if (d > (big ? 3 : 0.9)) return true;
    a.dance += DT;
    if (a.dance < 2.5) return true;
    a.dance = 0;
    const rare = isBeast(a) ? this.fauna.need(a.kind) : 0;
    // I vertebrati riconoscono i parenti stretti, quasi sempre, e li evitano.
    // Gli uccelli scelgono chi canta come il loro padre.
    if (SINGERS.has(a.kind) && this.rng.chance(1.6 * (1 - 0.8 * rare) * Math.max(0, Math.abs(a.song - f.song) - 0.18))) {
      a.state = 'respinto';
      a.cooldown = 8;
      return true;
    }
    if (big && this.stirpe.kinship(a.id, f.id) > 0.12 && this.rng.chance(0.75 - 0.35 * rare)) {
      a.state = 'respinto';
      a.cooldown = 14;
      return true;
    }
    // Preferisce chi è in forze, grande e agile: è la selezione sessuale.
    // E preferisce chi le somiglia: chi viene da un altro ambiente porta geni sbagliati per i figli.
    // I ragni sono lenti e ne incontrano pochi: scelgono meno.
    if (this.rng.chance(clamp(0.15 + 0.45 * rare + 0.3 * a.energy + 0.4 * (a.genes.size * a.genes.speed - 0.5), 0.1, 0.95) * attraction(a.kind, a.genes, f.genes, this.count(a.kind) < (isBeast(a) ? 40 : a.kind === 'ragno' ? 250 : 100)) * (big && this.mente.about(this, f, 'rivale', a.id) ? 1.25 : 1))) {
      a.partner = f.id;
      f.partner = a.id;
      a.timer = f.timer = info.secs;
    } else {
      a.state = 'respinto';
      a.cooldown = 9;
    }
    return true;
  }

  private mating(a: Animal): void {
    const b = this.animal(a.partner);
    if (!b || b.dead || b.partner !== a.id) {
      a.partner = 0;
      a.timer = 0;
      a.state = 'esplora';
      return;
    }
    a.state = 'si accoppia';
    if (a.female) return;
    // Le farfalle si uniscono coda a coda; il maschio di rana stringe la femmina da dietro.
    const back = isBeast(a) ? 2.4 : a.kind === 'farfalla' ? 1.1 : a.kind === 'ragno' ? 0.5 : 0.6;
    if (this.go(a, b.x - Math.cos(b.dir) * back, b.y - Math.sin(b.dir) * back, b.z + 0.1, 2) < 0.15) {
      a.dir = a.kind === 'farfalla' ? b.dir + Math.PI : b.dir;
      a.moving = false;
    }
    a.timer -= DT;
    if (a.timer > 0) return;
    const info = MATING[a.kind]!;
    b.sire = { id: a.id, name: a.name, gen: a.gen, genes: { ...a.genes } };
    b.energy -= info.cost[0];
    a.energy -= info.cost[1];
    b.cooldown = info.rest[0];
    a.cooldown = info.rest[1];
    a.partner = b.partner = 0;
    a.timer = b.timer = 0;
    a.state = 'esplora';
    b.state = b.kind === 'ragno' ? 'in agguato' : 'esplora';
    this.matings++;
    this.tell(a, `si è unito a ${b.name}`);
    this.tell(b, `ha scelto ${a.name}`);
    for (const [p, q] of [[a, b], [b, a]]) this.mente.remember(this, p, { of: 'compagno', what: 'amore', x: q.x, y: q.y, who: q.id, name: q.name, kind: q.kind, force: 0.6 });
    this.stirpe.forme.mated(a.kind, a.genes, b.genes);
    this.fauna.mated(b, a);
    if (a.kind === 'ragno') {
      b.timer = 60;
      if (this.rng.chance(0.15 + 0.5 * (1 - b.energy))) {
        this.eat('ragno', a, b);
        b.energy = Math.min(1, b.energy + 0.35);
        b.state = 'avvolge la preda';
        b.timer = 6;
        this.noteOnce('cannibale', YEAR, `La femmina di ragno ${b.name} ha mangiato ${a.name} subito dopo l’accoppiamento.`, 'morte');
      }
    }
  }

  /** Dà al piccolo i suoi genitori. Se sono parenti ne paga il prezzo: falso se non sopravvive. */
  heir(kid: Animal, motherId: number, fatherId: number, mum: Genes, dad: Genes): boolean {
    kid.motherId = motherId;
    kid.fatherId = fatherId;
    const clash = clashing(kid.kind, mum, dad);
    if (clash > 0 && this.rng.chance(clash)) {
      this.stirpe.hybrids++;
      kid.dead = true;
      kid.state = 'ibrido';
      return false;
    }
    kid.inbred = this.stirpe.kinship(motherId, fatherId);
    if (kid.inbred < 0.03) return true;
    kid.maxAge *= 1 - 0.8 * kid.inbred;
    if (!this.rng.chance(kid.inbred)) return true;
    this.stirpe.frail++;
    kid.dead = true;
    kid.state = 'debole';
    if (isBeast(kid)) this.noteOnce('debole', YEAR, `I genitori di ${kid.name} erano parenti stretti: è nat${kid.female ? 'a' : 'o'} troppo debole per vivere.`, 'morte');
    return false;
  }

  lay(mum: Animal, x: number, y: number, z: number, plant = 0): Animal {
    const of = mum.kind as Layer;
    const dad = mum.sire!;
    const e = this.addAnimal('uovo', x, y, { ...mum.genes });
    e.of = of;
    e.state = 'si sviluppa';
    e.clutch = this.rng.int(...EGGS[of].clutch);
    // Una pianta sfama una larva o due: dove c'è posto la femmina sparge il rischio, poche uova per volta su tante piante.
    const sparse = of === 'coccinella' && this.scale > 2;
    if (sparse) e.clutch = Math.ceil(e.clutch * 0.4);
    // Poche coccinelle, molti afidi per ciascuna: le covate sono più grandi.
    else if (of === 'coccinella' && this.scale > 1) e.clutch = Math.round(e.clutch * (1 + 0.9 * clamp(1 - (this.history[this.history.length - 1]?.coccinella ?? 420) / 420, 0, 1)));
    e.z = e.pz = z;
    e.target = plant;
    e.maxAge = 99999;
    e.sire = dad;
    e.mother = mum.name;
    e.motherId = mum.id;
    e.father = dad.name;
    e.gen = Math.max(mum.gen, dad.gen) + 1;
    // Dove le compagne sono rade una coccinella conserva il seme più a lungo.
    if (of !== 'coccinella' || this.rng.chance(perScala(this.scale, 0.3, 0.12, 0.03))) mum.sire = null;
    mum.energy -= sparse ? 0.03 : 0.08;
    return e;
  }

  private egg(a: Animal, cold: boolean): void {
    const of = a.of!;
    const info = EGGS[of];
    if (a.home) {
      // Uova d'uccello: senza il calore della madre si raffreddano e si fermano.
      const warm = this.fauna.isWarm(a.home);
      a.state = warm ? 'al caldo sotto la madre' : 'scoperte, si raffreddano';
      a.load += (DT * (warm ? 1 : 0.15)) / info.time;
      a.age += warm ? 0 : DT;
      if (a.age > 110 || !this.fauna.den(a.home)) return this.kill(a, 'gelo');
      if (a.load < 1) return;
      this.fauna.bear(of as Beast, a.clutch, a, a.sire!.genes, { mother: a.mother, motherId: a.motherId, father: a.father, fatherId: a.sire!.id, gen: a.gen, home: a.home });
      for (const id of [a.motherId, a.sire!.id]) {
        const p = this.animal(id);
        if (p) p.children += a.clutch;
      }
      a.dead = true;
      a.state = 'schiuso';
      return;
    }
    if (a.target && !this.plant(a.target)) a.z *= 0.95;
    a.state = cold ? 'aspetta il caldo' : a.load > 0.75 ? 'sta per schiudersi' : 'si sviluppa';
    // Il bozzolo dei ragni e le uova in acqua reggono l'inverno, le altre no.
    if (cold && (of === 'farfalla' || of === 'coccinella' || of === 'cavalletta') && this.rng.chance((of === 'cavalletta' ? 0.0012 : 0.012) * this.frostAt(a) * DT)) return this.kill(a, 'gelo');
    a.load += (DT * this.here) / info.time;
    // Le uova di cavalletta aspettano sotto terra la primavera, anche se l'autunno è mite.
    if (of === 'cavalletta' && this.yearPhase > 0.3) a.load = Math.min(a.load, 0.8);
    if (a.load < 1) return;
    let n = this.brood(a.clutch, info.hatch, a.x, a.y, info.half);
    // I rettili non hanno genitori che li tengano: se sono già tanti, pochi trovano posto.
    if (info.hatch in VERT) n = Math.round(n / (1 + (this.count(info.hatch) / this.fauna.cap(info.hatch as Beast)) ** 3));
    if (info.cap) n = Math.round(n / (1 + (this.count(info.hatch) / info.cap) ** 3));
    const dad = a.sire!;
    for (let i = 0; i < n; i++) {
      let x = a.x + this.rng.gauss() * 0.5;
      let y = a.y + this.rng.gauss() * 0.3;
      if (of === 'ragno') {
        // I piccoli si lasciano trasportare dal vento appesi a un filo.
        x = clamp(a.x + this.rng.gauss() * 26, 8, W - 8);
        y = clamp(a.y + this.rng.gauss() * 20, 8, H - 8);
      }
      const kid = this.addAnimal(info.hatch, x, y, this.mixGenes(a.genes, dad.genes));
      kid.gen = a.gen;
      kid.mother = a.mother;
      this.heir(kid, a.motherId, dad.id, a.genes, dad.genes);
      kid.father = a.father;
      kid.target = of === 'farfalla' || of === 'coccinella' ? a.target : 0;
      kid.z = kid.pz = of === 'ragno' ? 0 : a.z;
      if (of === 'ragno') kid.energy = 0.6;
    }
    for (const id of [a.motherId, dad.id]) {
      const p = this.animal(id);
      if (p) p.children += n;
    }
    this.births += n;
    a.dead = true;
    a.state = 'schiuso';
  }

  /** La farfalla e la coccinella fecondate cercano una pianta adatta ai piccoli. */
  private seekNursery(a: Animal, speed: number, score: (p: Plant, d: number) => number): boolean {
    if (!a.sire) return false;
    let p = a.state === 'cerca dove deporre' ? this.plant(a.target) : undefined;
    if (!p) {
      p = this.bestPlant(a, a.kind === 'coccinella' && this.scale > 2 ? 60 : this.scale > 1 ? 38 : 22, score) ?? undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) return false;
    a.state = 'cerca dove deporre';
    const z = this.plantTop(p) * 0.5;
    if (this.go(a, p.x + 0.15, p.y + 0.15, z, speed) < 0.3) {
      this.lay(a, p.x + 0.15, p.y + 0.15, z, p.id);
      a.target = 0;
      a.state = 'ha deposto le uova';
    }
    return true;
  }

  private frostAt(a: Animal): number {
    return frost(a.genes, this.terra.heat[this.cell(a.x, a.y)]);
  }

  /** Quanti piccoli sopravvivono: meno, se la specie è già fitta nei dintorni. */
  private brood(n: number, kind: Kind, x: number, y: number, half: number): number {
    let near = 0;
    this.around(x, y, 24, (b) => {
      if (b.kind === kind) near++;
    });
    const p = 1 / (1 + (near / half) ** 1.5);
    let alive = 0;
    for (let i = 0; i < n; i++) if (this.rng.chance(p)) alive++;
    return alive;
  }

  /** Chi si trasforma ha un corpo nuovo. */
  #forget(a: Animal): void {
    this.#body[(a.id & 16383) * 8] = 0;
  }
  private updateAnimal(a: Animal): void {
    if (a.dead) return;
    a.px = a.x;
    a.py = a.y;
    a.pz = a.z;
    if (!a.moving) a.vel = 0;
    a.moving = false;
    this.actor = a;
    const k = this.cell(a.x, a.y);
    this.hereTemp = this.temp + this.#place[k * 8] - 5 * this.#place[k * 8 + 1] * (1 - this.light);
    const body = this.#body;
    const o = (a.id & 16383) * 8;
    if (body[o] !== a.id) {
      body[o] = a.id;
      body[o + 1] = upkeep(a.kind, a.genes);
      body[o + 2] = warmth(a.genes);
      body[o + 3] = a.genes.dry;
      body[o + 4] = nature(a.kind);
    }
    const is = body[o + 4];
    const beast = (is & BEAST) !== 0;
    const land = (is & LAND) !== 0;
    // Chi regge il freddo si muove anche nelle mattine in cui gli altri sono ancora intorpiditi.
    this.here = smooth(4, 12, this.hereTemp + (land && !beast ? relief(body[o + 2], this.hereTemp - this.temp) : 0));
    const dry = land ? dryness(this.wet[k]) : 0;
    if (a.kind !== 'uovo') this.toll = spend(is, body[o + 1], body[o + 2], body[o + 3], this.hereTemp, dry);
    if (a.ill && this.salute.suffer(this, a)) return;
    if (beast) {
      a.age += DT;
      a.cooldown = Math.max(0, a.cooldown - DT);
      if (a.age > a.maxAge) return this.kill(a, 'vecchiaia');
      if (a.partner) return this.mating(a);
      if (this.tick - a.suitorTick < 5) {
        a.state = 'valuta un pretendente';
        return;
      }
      return this.fauna.update(a as Animal & { kind: Beast });
    }
    const info = ANIMALS[a.kind];
    const flyer = info.flies;
    const night = this.light < 0.25;
    // D'inverno è letargo vero: una giornata tiepida non basta a svegliarli.
    const cold = this.here < 0.25 || this.season === 3;
    const resting = cold || (flyer && (night || (this.rain > 0 && a.kind !== 'vespa')));
    const pace = cold ? 0.06 : resting ? 0.3 : 1;
    if (a.kind === 'uovo') return this.egg(a, cold);
    a.age += DT * pace;
    a.cooldown = Math.max(0, a.cooldown - DT * pace);
    if (a.age > a.maxAge) {
      this.kill(a, 'vecchiaia');
      return;
    }
    if (cold && (a.kind === 'farfalla' || a.kind === 'coccinella' || a.kind === 'bruco') && this.rng.chance((a.home ? (a.kind === 'coccinella' ? 0.0012 : 0.0022) : a.kind === 'bruco' ? 0.0022 : 0.0045) * this.frostAt(a) * DT)) {
      this.kill(a, 'gelo');
      return;
    }
    if (dry > 0.3 && !resting && THIRSTY.has(a.kind) && this.rng.chance(0.007 * parched(a.kind, a.genes, dry) * DT)) {
      this.kill(a, 'sete');
      return;
    }
    if (!cold && a.home && (a.kind === 'farfalla' || a.kind === 'coccinella')) a.home = 0;
    if (a.partner) return this.mating(a);
    if (this.tick - a.suitorTick < 5) {
      a.state = 'valuta un pretendente';
      return;
    }
    if (isAquatic(a.kind)) return liveInWater(this, a, cold);
    switch (a.kind) {
      case 'cavalletta':
        return hopper(this, a, cold);
      case 'fuco':
        this.drone(a, resting);
        break;
      case 'regina':
        this.virgin(a, resting);
        break;
      case 'larva':
        this.grub(a, cold);
        break;
      case 'pupa':
        this.pupa(a, cold);
        break;
      case 'girino':
        this.tadpole(a, cold);
        break;
      case 'rana':
        this.frog(a, cold, pace);
        break;
      case 'ape':
        this.bee(a, resting);
        break;
      case 'farfalla':
        this.butterfly(a, resting, cold, pace);
        break;
      case 'bruco':
        this.caterpillar(a, cold);
        break;
      case 'crisalide':
        this.chrysalis(a);
        break;
      case 'coccinella':
        this.ladybug(a, resting, cold, pace);
        break;
      case 'formica':
        this.ant(a, cold);
        break;
      case 'ragno':
        this.spider(a, cold, pace);
        break;
      case 'vespa':
        this.hornet(a, resting);
        break;
    }
  }

  private bee(a: Animal, resting: boolean): void {
    const speed = ANIMALS.ape.speed;
    const hive = this.nest(a.home);
    if (!hive) {
      a.energy -= DT / 40;
      a.state = 'senza alveare';
      if (a.energy <= 0) this.kill(a, 'fame');
      else this.wander(a, speed * 0.6, 3);
      return;
    }
    if (resting || a.load >= 1 || a.state === 'torna all’alveare' || a.state === 'sciama') {
      if (a.state !== 'sciama' && a.state !== 'nell’alveare') a.state = 'torna all’alveare';
      if (a.state === 'nell’alveare') {
        if (resting) return;
      } else if (this.go(a, hive.x, hive.y + 0.4, 2.2, speed) < 0.7) {
        hive.food = Math.min(46, hive.food + a.load * 0.55);
        // La danza: chi torna carica indica dove ha trovato da bere.
        if (a.load > 0.5 && a.target) hive.tip = a.target;
        a.load = 0;
        a.target = 0;
        a.state = resting ? 'nell’alveare' : 'esplora';
        a.timer = 0;
        return;
      } else return;
    }
    let p = this.plant(a.target);
    if (!p || p.bloom < 0.35 || (p.nectar < 0.08 && a.state === 'cerca nettare')) {
      const last = a.pollen?.sp ?? -1;
      p = this.bestPlant(a, ANIMALS.ape.sense * a.genes.sense, (o, d) => (o.bloom > 0.4 && o.nectar > 0.25 ? (o.nectar * (o.sp === last ? 2 : 1)) / (3 + d) : 0)) ?? undefined;
      a.target = p ? p.id : 0;
      if (p) a.state = 'cerca nettare';
    }
    if (!p) {
      if (this.frutti.sip(this, a, ANIMALS.ape.sense * 1.6 * a.genes.sense, speed)) return;
      const tip = this.plant(hive.tip);
      if (tip && tip.bloom > 0.4 && dist(tip.x - a.x, tip.y - a.y) > 8) {
        a.state = 'segue la danza';
        this.go(a, tip.x, tip.y, 5, speed);
      } else {
        a.state = 'esplora';
        this.wander(a, speed * 0.8, 5);
        a.energy -= DT / 60;
        if (a.energy < 0.2) {
          a.energy = 0.7;
          a.state = 'torna all’alveare';
        }
      }
      return;
    }
    const top = this.plantTop(p);
    if (this.go(a, p.x, p.y + 0.2, top + 0.25, speed) < 0.35) {
      a.state = 'raccoglie nettare';
      const sip = Math.min(p.nectar, 0.45 * DT);
      p.nectar -= sip;
      a.load = Math.min(1, a.load + sip * 0.9);
      a.energy = Math.min(1, a.energy + sip);
      if (p.nectar < 0.05) {
        this.pollinate(a, p);
        a.target = 0;
      } else if (a.load >= 1) this.pollinate(a, p);
    }
  }

  private homeward(a: Animal, hive: Nest): void {
    if (a.state === 'nell’alveare') return;
    a.state = 'torna all’alveare';
    if (this.go(a, hive.x, hive.y + 0.4, 2.2, ANIMALS[a.kind].speed) < 0.7) a.state = 'nell’alveare';
  }

  /** Il fuco non raccoglie nulla: aspetta una regina in volo, e l'accoppiamento lo uccide. */
  private drone(a: Animal, resting: boolean): void {
    const hive = this.nest(a.home);
    if (hive && this.season >= 2) {
      a.home = 0;
      a.state = 'scacciato dall’alveare';
      this.noteOnce('fuchi', YEAR / 2, 'L’estate è finita: le operaie scacciano i fuchi, che ora sarebbero solo bocche da sfamare.', 'morte');
    }
    if (!hive || !a.home) {
      a.energy -= DT / 40;
      if (a.energy <= 0) return this.kill(a, 'fame');
      a.state = 'scacciato dall’alveare';
      return this.wander(a, 4, 3);
    }
    if (resting || this.hour < 9 || this.hour > 17.5) return this.homeward(a, hive);
    const queen = this.queens.find((q) => !q.sire && !q.dead && q.state === 'volo nuziale' && dist(q.x - a.x, q.y - a.y) < ANIMALS.fuco.sense);
    if (!queen) {
      a.state = 'aspetta una regina';
      return this.wander(a, 5, 6.5);
    }
    a.state = 'insegue la regina';
    // Tra fratelli è raro: i fuchi di altri alveari hanno la meglio.
    if (this.go(a, queen.x, queen.y, queen.z, ANIMALS.fuco.speed) < 1 && this.rng.chance(queen.home === a.home ? 0.02 : 0.3)) {
      queen.sire = { id: a.id, name: a.name, gen: a.gen, genes: { ...a.genes } };
      this.matings++;
      this.kill(a, 'accoppiamento');
    }
  }

  /** Un solo volo nella vita: poi la regina torna e non uscirà più, se non per sciamare. */
  private virgin(a: Animal, resting: boolean): void {
    const hive = this.nest(a.home);
    if (!hive || hive.queen) return this.kill(a, 'rivale');
    if (a.sire) {
      a.state = 'torna fecondata';
      if (this.go(a, hive.x, hive.y + 0.4, 2.2, ANIMALS.regina.speed) > 0.7) return;
      hive.queen = this.freshQueen('alveare', a.genes, a.sire.genes, a.gen);
      hive.queen.name = a.name;
      hive.orphan = false;
      this.note(`${a.name} è tornata dal volo nuziale: l’alveare ha una nuova regina.`, 'nascita');
      a.dead = true;
      a.state = 'incoronata';
      return;
    }
    if (resting || this.season === 3 || this.hour < 9.5 || this.hour > 17) return this.homeward(a, hive);
    if (a.state !== 'volo nuziale') {
      a.state = 'volo nuziale';
      a.timer = 0;
    }
    a.load += DT / 40;
    // Se qui non ci sono fuchi, ne arriva uno da un altro prato.
    if (a.load >= 1) a.sire = { id: 0, name: 'un fuco di un altro prato', gen: 1, genes: this.freshGenes() };
    if (dist(a.x - hive.x, a.y - hive.y) > 26) {
      a.tx = hive.x;
      a.ty = hive.y;
      a.timer = 5;
    }
    this.wander(a, 5, 7);
  }

  private pollinate(a: Animal, p: Plant): void {
    if (a.pollen && a.pollen.sp === p.sp) {
      p.pollinated = true;
      p.pollenHue = a.pollen.hue;
      p.pollenTall = a.pollen.tall;
    }
    a.pollen = { sp: p.sp, hue: p.hue, tall: p.tall };
  }

  private butterfly(a: Animal, resting: boolean, cold: boolean, pace: number): void {
    const speed = ANIMALS.farfalla.speed;
    a.energy -= (DT / 85) * pace * this.toll;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (resting) return this.shelter(a, cold ? 'sverna' : 'dorme');
    if (this.flee(a, speed)) return;
    if (this.seekNursery(a, speed, (o, d) => (o.size > 0.4 && o.health > 0.4 ? o.health / ((3 + d) * (1 + 8 * this.strange(a, o.x, o.y))) : 0))) return;
    if (a.energy > 0.6 && this.courtship(a, 80 * a.genes.sense, speed * 1.1)) return;
    let p = this.plant(a.target);
    if (!p || p.bloom < 0.35 || p.nectar < 0.06) {
      p = a.energy < 0.92 ? (this.bestPlant(a, ANIMALS.farfalla.sense * a.genes.sense, (o, d) => (o.bloom > 0.4 && o.nectar > 0.2 ? o.nectar / ((4 + d) * (1 + 8 * this.strange(a, o.x, o.y))) : 0)) ?? undefined) : undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'vola in cerca di fiori';
      return this.wander(a, speed * 0.85, 5.5);
    }
    a.state = 'vola verso un fiore';
    if (this.go(a, p.x, p.y + 0.2, this.plantTop(p) + 0.2, speed) < 0.35) {
      a.state = 'beve nettare';
      const sip = Math.min(p.nectar, 0.16 * DT);
      p.nectar -= sip;
      a.energy = Math.min(1, a.energy + sip * 0.85);
      if (p.nectar < 0.07 || a.energy >= 1) {
        this.pollinate(a, p);
        a.target = 0;
      }
    }
  }

  /** Chi vede il calabrone in tempo scappa: vista e velocità valgono la vita. */
  private flee(a: Animal, speed: number): boolean {
    for (const b of this.hornets) {
      const d = dist(b.x - a.x, b.y - a.y);
      if (b.dead || d > 5 * a.genes.sense) continue;
      a.state = 'fugge dal calabrone';
      a.energy -= DT / 120;
      a.target = 0;
      this.go(a, a.x + ((a.x - b.x) / (d + 0.1)) * 6, a.y + ((a.y - b.y) / (d + 0.1)) * 6, 6, speed * 1.35);
      return true;
    }
    return false;
  }

  private caterpillar(a: Animal, cold: boolean): void {
    if (cold) {
      a.state = 'sverna tra le foglie secche';
      a.z *= 0.9;
      return;
    }
    a.energy -= (DT / 70) * this.toll;
    if (a.energy <= 0) return this.kill(a, 'fame');
    let p = this.plant(a.target);
    if (!p || p.health < 0.22) {
      p = this.bestPlant(a, ANIMALS.bruco.sense, (o, d) => (o.health > 0.4 && o.size > 0.25 ? o.health / (1 + d) : 0)) ?? undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'cerca una pianta';
      return this.wander(a, 0.7, 0);
    }
    const h = this.plantTop(p) * (0.25 + 0.3 * ((a.id % 7) / 7));
    if (this.go(a, p.x + (a.id % 2 ? 0.2 : -0.2), p.y + 0.12, h, 0.8) < 0.4) {
      // Cinque età larvali: a ogni muta il bruco si ferma e cambia pelle.
      if (a.load > 0.1 && (a.load * 5) % 1 < 0.1) {
        a.state = 'fa la muta';
        a.load += DT / 80;
        return;
      }
      a.state = 'mastica foglie';
      p.health -= 0.0065 * DT;
      a.energy = Math.min(1, a.energy + 0.05 * DT);
      a.load += DT / 55;
      if (a.load >= 1) {
        a.kind = 'crisalide';
        this.#forget(a);
        a.state = 'si trasforma';
        a.load = 0;
        a.age = 0;
        a.maxAge = 99999;
      }
    } else a.state = 'striscia verso una foglia';
  }

  private chrysalis(a: Animal): void {
    const p = this.plant(a.target);
    if (!p) a.z *= 0.98;
    // Fuori stagione aspetta: sboccerà con il caldo.
    a.state = this.here > 0.5 && this.season < 3 ? 'si trasforma' : 'aspetta la primavera';
    if (this.here > 0.5 && this.season < 3) a.load += DT / 26;
    if (a.load >= 1) {
      a.kind = 'farfalla';
      this.#forget(a);
      a.state = 'spiega le ali';
      a.load = 0;
      a.age = 0;
      a.maxAge = ANIMALS.farfalla.life * this.rng.range(0.8, 1.25);
      a.energy = 0.65;
      a.cooldown = 12;
      a.target = 0;
    }
  }

  /**
   * Appena le elitre sono dure il maschio vola via da dove è nato, senza fermarsi né a mangiare né a corteggiare:
   * le vicine sono quasi tutte sorelle, e i loro figli sarebbero deboli. Vero se è in viaggio.
   */
  private disperse(a: Animal, speed: number): boolean {
    // `load` è la strada che gli resta: chi si ferma per la notte la mattina dopo riprende da lì.
    if (a.load <= 0 || a.cooldown > 0 || a.energy < 0.25) return false;
    const v = speed * 3;
    if (a.state !== DISPERSAL) {
      a.state = DISPERSAL;
      a.target = 0;
      a.crush = 0;
      // Più direzioni a caso: tiene la prima che resta nel prato e in un ambiente adatto.
      for (let i = 0; i < 12; i++) {
        const h = this.rng.range(0, Math.PI * 2);
        const r = 40 + a.load;
        a.tx = a.x + Math.cos(h) * r;
        a.ty = a.y + Math.sin(h) * r;
        if (this.inside(a.tx, a.ty, 14) && this.strange(a, a.tx, a.ty) < 0.06) break;
      }
      a.tx = clamp(a.tx, 14, W - 14);
      a.ty = clamp(a.ty, 14, H - 14);
    }
    // In alto trova il vento, che lo porta.
    a.load = this.go(a, a.tx, a.ty, 9, v) < 3 ? 0 : Math.max(0, a.load - v * DT);
    return a.load > 0;
  }

  /**
   * In autunno si ingrassano, e solo da sazie volano verso pochi alberi che fiutano da lontano, gli stessi ogni anno.
   * Lì arrivano da tutto il prato, e chi si accoppia, prima del gelo o al risveglio, di rado trova un parente. Vero se è in viaggio.
   */
  private migrate(a: Animal, speed: number): boolean {
    if (this.scale <= 2 || this.yearPhase < 0.52 || this.season === 3 || (a.state !== GATHERING && a.energy < (this.yearPhase < 0.66 ? 0.85 : 0.4))) return false;
    if (a.state !== GATHERING) {
      if ((this.tick + a.id) % 20) return false;
      const t = this.nearestTree(a.x, a.y, 520, ROOST);
      if (!t || dist(t.x - a.x, t.y - a.y) < 22) return false;
      a.state = GATHERING;
      a.target = 0;
      a.crush = 0;
      const h = a.id * 2.4;
      a.tx = clamp(t.x + Math.cos(h) * 7, 14, W - 14);
      a.ty = clamp(t.y + Math.sin(h) * 7, 14, H - 14);
    }
    if (this.go(a, a.tx, a.ty, 9, speed * 3) > 3) return true;
    a.state = 'perlustra il prato';
    return false;
  }

  private ladybug(a: Animal, resting: boolean, cold: boolean, pace: number): void {
    // Dove il prato è più grande fiori, afidi e compagne sono più radi: gli odori si seguono da più lontano.
    const far = perScala(this.scale, 1, 1.75, 2.1);
    const speed = ANIMALS.coccinella.speed;
    a.energy -= (DT / 105) * pace * this.toll;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (resting) return this.shelter(a, cold ? 'sverna' : 'dorme');
    if (this.disperse(a, speed) || this.migrate(a, speed)) return;
    // Quando sono poche seguono l'odore delle compagne da più lontano, o non si troverebbero più;
    // e con più afidi per ciascuna depongono anche se non sono del tutto sazie.
    const usual = perScala(this.scale, 250, 420, 560);
    const few = clamp(1 - (this.history[this.history.length - 1]?.coccinella ?? usual) / usual, 0, 1);
    // Quando le giornate si accorciano smette di deporre, o il gelo coglierebbe le larve: conserva il seme fino alla primavera, e allora depone più volte.
    // Dove sente la traccia di altre larve non lascia le sue: si divorerebbero a vicenda.
    const free = (o: Plant): boolean => !this.first(o.x, o.y, 1.8, (b) => b.kind === 'larva' || (b.kind === 'uovo' && b.of === 'coccinella'));
    if (this.yearPhase < 0.48 && a.energy > 0.45 - 0.12 * few && this.seekNursery(a, speed, (o, d) => (o.aphids > 5 && free(o) ? (Math.min(o.aphids, 18) * (o.guards > 0 ? 0.3 : 1)) / (5 + d) : 0))) return;

    // Al maschio basta poco cibo e pensa quasi solo alle compagne; a doversi saziare è lei, che fa le uova.
    // Verso l'autunno anche lui mette da parte il grasso, e ricomincia a cercarle al risveglio.
    if (a.energy > (this.yearPhase > 0.45 ? 0.8 : SUITOR) && this.courtship(a, (90 + 130 * few) * far * a.genes.sense, speed * 2.2)) return;
    let p = this.plant(a.target);
    if (!p || p.aphids < 0.6) {
      p =
        a.energy < 0.9
          ? (this.bestPlant(a, ANIMALS.coccinella.sense * far * a.genes.sense, (o, d) => (o.aphids > 1.4 && (o.guards < 1 || a.energy < 0.3) ? Math.min(o.aphids, 9) / (4 + d) : 0)) ?? undefined)
          : undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      // Finché gli afidi sono pochi ci si arrangia col polline: tiene in vita, ma non basta per le uova.
      // In autunno però se ne riempie, per svernare con le riserve di grasso, e al risveglio è il primo cibo che trova.
      if (a.energy < (this.yearPhase > 0.45 || this.yearPhase < 0.15 ? 0.92 : 0.5)) {
        const f = this.bestPlant(a, 16 * far, (o, d) => (o.bloom > 0.5 ? 1 / (2 + d) : 0));
        if (f) {
          a.state = 'mangia polline';
          if (this.go(a, f.x + 0.3, f.y + 0.2, this.plantTop(f), dist(f.x - a.x, f.y - a.y) > 5 ? speed * 2.2 : speed) < 0.5) a.energy += 0.02 * DT;
          return;
        }
      }
      // Una pianta attaccata dagli afidi rilascia un odore che le coccinelle sentono da lontano.
      if (a.energy < 0.9 && (a.timer <= DT || dist(a.tx - a.x, a.ty - a.y) < 1.2)) {
        const smell = this.bestPlant(a, 75 * far, (o, d) => (o.aphids > 2.5 && o.guards < 1 ? Math.min(o.aphids, 9) / (15 + d) : 0)) ?? this.scent(a);
        if (smell) {
          a.tx = smell.x;
          a.ty = smell.y;
          a.timer = 14 * far;
        }
      }
      a.state = a.timer > 8 ? 'segue l’odore delle piante attaccate' : 'perlustra il prato';
      return this.wander(a, speed * 2.2, 3);
    }
    a.state = 'punta gli afidi';
    // Sulla pianta cammina, ma da una all'altra apre le ali.
    if (this.go(a, p.x, p.y + 0.2, this.plantTop(p) * 0.55, dist(p.x - a.x, p.y - a.y) > 5 ? speed * 2.2 : speed) < 0.4) {
      if (p.guards > 1 && this.rng.chance(0.12 * DT)) {
        a.state = 'scacciata dalle formiche';
        a.target = 0;
        a.tx = a.x + this.rng.gauss() * 14;
        a.ty = a.y + this.rng.gauss() * 14;
        a.timer = 4;
        return;
      }
      a.state = 'divora afidi';
      const bite = Math.min(p.aphids, 0.42 * DT);
      p.aphids -= bite;
      this.tally('coccinella', 'afidi', bite);
      a.energy = Math.min(1, a.energy + bite * 0.11);
      if (a.energy >= 1) a.target = 0;
    }
  }

  /** Portato dal vento, l'odore arriva anche da fuori vista: la più vicina tra alcune piante a caso. */
  private scent(a: Animal): Plant | null {
    let best: Plant | null = null;
    let bd = perScala(this.scale, 320, 560, 800);
    for (let i = 0; i < 30 && this.plants.length; i++) {
      const p = this.rng.pick(this.plants);
      const d = dist(p.x - a.x, p.y - a.y);
      if (p.aphids < 2.5 || d >= bd) continue;
      bd = d;
      best = p;
    }
    return best;
  }

  /** La larva di coccinella: più vorace dell'adulto. Se gli afidi finiscono, mangia uova e sorelle. */
  private grub(a: Animal, cold: boolean): void {
    if (cold) {
      // Una notte fredda la intorpidisce soltanto: a ucciderla è il gelo che dura.
      if (this.rng.chance(0.007 * this.frostAt(a) * DT)) return this.kill(a, 'gelo');
      return this.shelter(a, 'intorpidita dal freddo');
    }
    a.energy -= (DT / 90) * this.toll;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (a.load >= 1) {
      this.turn(a, 'pupa');
      return;
    }
    if (a.energy < 0.4) {
      const prey = this.first(a.x, a.y, 1.6, (b) => b !== a && ((b.kind === 'uovo' && b.of === 'coccinella') || (b.kind === 'larva' && b.load < a.load)));
      if (prey) {
        this.eat('larva', prey, a);
        a.energy = Math.min(1, a.energy + 0.4);
        a.load += 0.1;
        a.state = 'divora una sorella';
        return;
      }
    }
    let p = this.plant(a.target);
    if (!p || p.aphids < 0.4) {
      p = this.bestPlant(a, ANIMALS.larva.sense * perScala(this.scale, 1, 1.75, 2.1) * a.genes.sense, (o, d) => (o.aphids > 1 ? Math.min(o.aphids, 8) / (2 + d) : 0)) ?? undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'cerca afidi';
      return this.wander(a, ANIMALS.larva.speed, 0);
    }
    a.state = 'cammina verso gli afidi';
    if (this.go(a, p.x + (a.id % 2 ? 0.2 : -0.2), p.y + 0.15, this.plantTop(p) * (0.4 + 0.2 * ((a.id % 5) / 5)), ANIMALS.larva.speed * (this.scale > 1 ? 1.6 : 1)) < 0.4) {
      if (p.guards > 1 && this.rng.chance(0.012 * DT)) return this.eat('formica', a);
      a.state = 'divora afidi';
      const bite = Math.min(p.aphids, 0.34 * DT);
      p.aphids -= bite;
      this.tally('larva', 'afidi', bite);
      a.energy = Math.min(1, a.energy + bite * 0.16);
      a.load += bite / 9;
    }
  }

  private pupa(a: Animal, cold: boolean): void {
    if (!this.plant(a.target)) a.z *= 0.98;
    a.state = cold ? 'aspetta il caldo' : 'si trasforma';
    if (cold && this.rng.chance(0.003 * this.frostAt(a) * DT)) return this.kill(a, 'gelo');
    a.load += (DT * this.here) / 20;
    if (a.load < 1) return;
    this.turn(a, 'coccinella');
    a.state = 'indurisce le elitre';
    // Il maschio partirà: vedi `disperse`.
    if (!a.female) a.load = this.rng.range(70, 200);
    a.cooldown = 18;
    a.energy = 0.6;
  }

  /** Metamorfosi: stesso individuo, stessi geni, corpo nuovo. */
  turn(a: Animal, kind: Kind): void {
    a.kind = kind;
    this.#forget(a);
    a.load = 0;
    a.age = 0;
    a.timer = 0;
    a.state = STILL.has(kind) ? 'si trasforma' : 'esplora';
    a.maxAge = STILL.has(kind) ? 99999 : ANIMALS[kind].life * this.rng.range(0.8, 1.25);
    if (!STILL.has(kind)) a.target = 0;
  }

  private tadpole(a: Animal, cold: boolean): void {
    if (cold) {
      a.state = 'sverna sul fondo';
      return;
    }
    // Più sono, meno alghe restano per ciascuno.
    if (!this.isWater(a.x, a.y) && this.rng.chance(0.05 * DT)) return this.kill(a, 'secca');
    if (this.rng.chance((0.00045 / this.ponds.length) * this.tadpoles * DT)) return this.kill(a, 'fame');
    a.state = a.load > 0.6 ? 'mette le zampe' : 'bruca alghe';
    a.load += (DT * this.here) / 75;
    if (a.load >= 1) {
      // La riva nutre poche rane: molti ranocchi partono in cerca di un altro stagno.
      if (!this.rng.chance(1 / (1 + (this.frogs / (perScala(this.scale, 80, 66, 70))) ** 2))) {
        a.dead = true;
        a.state = 'partito';
        return;
      }
      this.turn(a, 'rana');
      // La riva dov'è nato è già piena di fratelli: il ranocchio va a cercarsi un posto suo.
      [a.tx, a.ty] = this.nook(a, true);
      a.timer = 0;
      a.energy = 0.7;
      a.state = 'esce dall’acqua';
      this.noteOnce('ranocchi', YEAR, 'I girini hanno perso la coda: i primi ranocchi escono dallo stagno.', 'nascita');
      return;
    }
    a.timer -= DT;
    if (a.timer <= 0 || dist(a.tx - a.x, a.ty - a.y) < 0.6) {
      a.timer = this.rng.range(3, 9);
      [a.tx, a.ty] = this.water(a.x, a.y);
    }
    this.go(a, a.tx, a.ty, 0, ANIMALS.girino.speed);
  }

  private hop(a: Animal, x: number, y: number): number {
    const t = (this.time * 1.1 + a.id * 0.37) % 1;
    if (t > 0.5) {
      a.z *= 0.5;
      return dist(x - a.x, y - a.y);
    }
    const d = this.go(a, x, y, 0, ANIMALS.rana.speed);
    a.z = this.isWater(a.x, a.y) ? 0 : Math.sin(t * Math.PI * 2) * 1.3;
    return d;
  }

  /** Un posto dove una rana potrebbe stare: la riva, l'acqua bassa, un ruscello, l'erba umida. */
  private damp(a: Animal, roam: boolean, love: boolean): [number, number] | null {
    const r = this.rng;
    const u = r.next();
    if (u < (love ? 0.86 : 0.55)) {
      let i = this.pondAt[this.cell(a.x, a.y)];
      if (roam || this.levels[i] < 0.35) {
        // Gli stagni lunghi hanno posto per più rane.
        let best = -1;
        this.ponds.forEach((p, k) => {
          const far = dist(p.x - a.x, p.y - a.y) - p.rx;
          if (this.levels[k] < 0.4 || p.kind === 'quota' || far > 330) return;
          const s = r.next() ** (1 / (p.rx + p.ry));
          if (s <= best) return;
          best = s;
          i = k;
        });
      }
      const p = this.ponds[i];
      const ang = roam ? r.range(0, Math.PI * 2) : Math.atan2((a.y - p.y) / p.ry, (a.x - p.x) / p.rx) + (r.gauss() * 16) / p.rx;
      return this.bank(i, ang, r.range(-2.2, 2.6));
    }
    if (u < (love ? 0.95 : 0.78)) {
      const f = r.pick(this.acqua.fords);
      const reach = roam ? 260 : 45;
      if (this.flows[f.run] < 0.2 || Math.abs(f.x - a.x) > reach || Math.abs(f.y - a.y) > reach) return null;
      return [f.x + r.gauss() * 3, f.y + r.gauss() * 3];
    }
    const wide = roam ? 60 : 15;
    const [x, y] = [a.x + r.gauss() * wide, a.y + r.gauss() * wide * 0.8];
    const k = this.cell(x, y);
    return this.wet[k] > 0.42 && (this.pond[k] < 1.9 || this.acqua.stream[k] < 9) && !this.isWater(x, y) ? [x, y] : null;
  }
  /** Il posto di una rana: lontano da quelli delle altre. In amore i maschi si sentono, ma nessuno sta addosso a un altro. */
  private nook(a: Animal, roam: boolean): [number, number] {
    const love = this.season <= 1 && mature(a) && a.cooldown <= 0;
    const gap = love ? 8 : 15;
    let best: [number, number] = [a.x, a.y];
    let top = -Infinity;
    for (let i = 0; i < 14; i++) {
      const spot = this.damp(a, roam, love);
      if (!spot || !this.inside(spot[0], spot[1], 9) || this.terra.heat[this.cell(...spot)] < -5) continue;
      let near = 60;
      for (const f of this.#toads) if (f !== a) near = Math.min(near, dist(f.tx - spot[0], f.ty - spot[1]));
      const s = (2.5 * Math.min(near, gap)) / gap + (love && !a.female ? (near > gap && near < gap * 3.5 ? 0.5 : 0) : near / 80) - dist(spot[0] - a.x, spot[1] - a.y) / (roam ? 500 : 60);
      if (s <= top) continue;
      top = s;
      best = spot;
    }
    return best;
  }
  /** Un'ombra che si avvicina: un tuffo, e si resta sotto finché non è passata. Vero se è occupata a salvarsi. */
  private plunge(a: Animal): boolean {
    if (a.state === UNDER) {
      a.timer -= DT;
      a.z = 0;
      if (a.timer > 0) return true;
      a.state = 'in agguato';
      a.tx = a.x;
      a.ty = a.y;
      a.timer = this.rng.range(2, 6);
      return false;
    }
    if (a.state === PLUNGE || a.state === BOLT) {
      const left = this.go(a, a.tx, a.ty, 0, ANIMALS.rana.speed * 1.9);
      a.z = this.isWater(a.x, a.y) ? 0 : 0.5 + Math.abs(Math.sin(this.time * 4 + a.id)) * 1.4;
      a.timer -= DT;
      if (left > 0.8 && a.timer > 0) return true;
      const wet = this.isWater(a.x, a.y);
      a.state = wet ? UNDER : 'in agguato';
      a.timer = wet ? this.rng.range(4, 9) : this.rng.range(6, 14);
      a.tx = a.x;
      a.ty = a.y;
      return wet;
    }
    if ((this.tick + a.id) % 5) return false;
    const foe = this.first(a.x, a.y, 8, (b, d) => {
      const foes = FROG_FOES.has(b.kind);
      if (!(foes || BIG.has(b.kind)) || b.z > 4 || hidden(b)) return false;
      // Chi striscia verso di lei con pazienza a volte non lo vede arrivare.
      return b.target === a.id ? d < 6 && this.rng.chance(0.12) : b.moving && d < (foes ? 6 : 8);
    });
    if (!foe) return false;
    const { pond, d, level } = this.basin(a.x, a.y);
    a.timer = 4;
    a.state = PLUNGE;
    if (d < level + 0.5 && level > 0.35) {
      const h = Math.atan2(pond.y - a.y, pond.x - a.x);
      for (let r = 3; r < 20; r += 2) {
        a.tx = a.x + Math.cos(h) * r;
        a.ty = a.y + Math.sin(h) * r;
        const b = this.basin(a.tx, a.ty);
        if (b.d < b.level * 0.88) return true;
      }
    }
    if (this.acqua.stream[this.cell(a.x, a.y)] < 6) {
      const f = this.acqua.fords.reduce((p, q) => (dist(q.x - a.x, q.y - a.y) < dist(p.x - a.x, p.y - a.y) ? q : p));
      if (dist(f.x - a.x, f.y - a.y) < 12 && this.isWater(f.x, f.y)) {
        [a.tx, a.ty] = [f.x, f.y];
        return true;
      }
    }
    // Lontano dall'acqua restano le zampe.
    a.state = BOLT;
    const h = Math.atan2(a.y - foe.y, a.x - foe.x) + this.rng.gauss() * 0.4;
    a.tx = clamp(a.x + Math.cos(h) * 11, 9, W - 9);
    a.ty = clamp(a.y + Math.sin(h) * 11, 9, H - 9);
    return true;
  }

  private frog(a: Animal, cold: boolean, pace: number): void {
    a.energy -= (DT / 540) * pace * this.toll;
    // Moscerini e larve sull'acqua: il cibo che la simulazione non mostra.
    if (!cold && a.energy < 0.7) a.energy += 0.0016 * DT * this.here;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (cold) {
      const label = 'sverna sul fondo dello stagno';
      if (a.state !== label) {
        a.state = label;
        let top = -1;
        for (let i = 0; i < 6; i++) {
          const [x, y] = this.water(a.x, a.y);
          let near = 30;
          for (const f of this.#toads) if (f !== a) near = Math.min(near, dist(f.tx - x, f.ty - y));
          if (near <= top) continue;
          top = near;
          [a.tx, a.ty] = [x, y];
        }
      }
      if (dist(a.tx - a.x, a.ty - a.y) > 1) this.hop(a, a.tx, a.ty);
      else a.z = 0;
      return;
    }
    if (this.plunge(a)) return;
    if (a.state === 'lancia la lingua') {
      a.timer -= DT;
      if (a.timer > 0) return;
      a.state = 'in agguato';
      a.timer = this.rng.range(6, 14);
      a.tx = a.x;
      a.ty = a.y;
    }
    if (a.sire) {
      if (a.state !== 'porta le uova in acqua') {
        a.state = 'porta le uova in acqua';
        [a.tx, a.ty] = this.water(a.x, a.y);
      }
      if (this.hop(a, a.tx, a.ty) < 1) {
        this.lay(a, a.x, a.y, 0);
        a.timer = 0;
        a.state = 'ha deposto le uova';
        this.noteOnce('uova-rana', YEAR / 2, 'Nello stagno galleggia una massa di uova: tra poco sarà piena di girini.', 'nascita');
      }
      return;
    }
    if (a.energy < 0.9) {
      const reach = ANIMALS.rana.sense * a.genes.sense * (0.6 + 0.4 * Math.min(1, a.age / 170));
      const b = this.first(a.x, a.y, reach, (o) => o.moving && o.z <= 7 && FROG_FOOD.has(o.kind) && !hidden(o) && !(a.wary && (o.kind === 'coccinella' || o.kind === 'larva')) && this.rng.chance(0.3 * DT));
      if (b) {
        a.tx = b.x;
        a.ty = b.y;
        a.dir = Math.atan2(b.y - a.y, b.x - a.x);
        a.state = 'lancia la lingua';
        a.timer = 0.7;
        // I più pronti schivano.
        if (b.kind === 'libellula' && this.rng.chance(0.7)) return;
        if (ANIMALS[b.kind].flies && this.rng.chance(clamp(0.3 * b.genes.speed * b.genes.sense, 0, 0.75))) return;
        if (b.kind === 'coccinella' || b.kind === 'larva') {
          a.wary = true;
          this.noteOnce('amara', YEAR * 2, `La rana ${a.name} ha sputato una coccinella: è amara. D’ora in poi eviterà quel rosso.`, 'nota');
          return;
        }
        this.eat('rana', b, a);
        a.energy = Math.min(1, a.energy + (b.kind === 'formica' ? 0.08 : 0.2));
        return;
      }
    }
    if (this.season <= 1) {
      if (this.here > 0.4 && this.courtship(a, 150, ANIMALS.rana.speed * 0.7)) return;
      if (!a.female && mature(a) && a.cooldown <= 0 && this.light < 0.5 && dist(a.tx - a.x, a.ty - a.y) < 1) {
        a.state = 'gracida';
        a.z *= 0.8;
        a.timer -= DT;
        if (a.timer <= 0) this.shift(a);
        return;
      }
    }
    if (dist(a.tx - a.x, a.ty - a.y) < 1) {
      a.state = 'in agguato';
      a.z *= 0.7;
      a.timer -= DT;
      if (a.timer <= 0) this.shift(a);
      return;
    }
    a.state = this.pond[this.cell(a.x, a.y)] > 1.5 ? 'saltella nell’erba umida' : 'saltella lungo la riva';
    this.hop(a, a.tx, a.ty);
  }
  /** Una rana cambia posto di poco e di rado, a meno che non sia troppo stretta fra le altre. */
  private shift(a: Animal): void {
    let tight = 0;
    for (const f of this.#toads) if (f !== a && dist(f.x - a.x, f.y - a.y) < 8) tight++;
    if (!tight && this.rng.chance(0.4)) {
      a.timer = this.rng.range(14, 40);
      a.dir += this.rng.gauss();
      return;
    }
    a.timer = this.rng.range(20, 55);
    [a.tx, a.ty] = this.nook(a, tight > 1 && this.rng.chance(0.6));
  }

  private ant(a: Animal, cold: boolean): void {
    const speed = ANIMALS.formica.speed;
    const nest = this.nest(a.home);
    if (!nest) {
      a.energy -= DT / 50;
      a.state = 'senza formicaio';
      if (a.energy <= 0) return this.kill(a, 'fame');
      return this.wander(a, speed * 0.7, 0);
    }
    if (cold || a.load >= 1) {
      if (a.state === 'nel formicaio' && cold) return;
      a.state = a.load >= 1 ? 'porta cibo a casa' : 'rientra nel formicaio';
      if (this.go(a, nest.x, nest.y + 0.3, 0, speed) < 0.6) {
        if (a.load >= 1) {
          nest.food = Math.min(24, nest.food + 0.3);
          if (a.target) nest.tip = a.target;
        }
        a.load = 0;
        a.state = cold ? 'nel formicaio' : 'esplora';
      }
      return;
    }
    if (a.ill && this.salute.zombie(this, a)) return;
    // Pulizia: gli insetti morti diventano cibo e, alla fine, terra.
    if (!a.target) {
      const c = this.crumb(a.x, a.y, ANIMALS.formica.sense);
      if (c) {
        a.state = c.full ? 'raccoglie briciole di carne' : 'recupera un insetto morto';
        if (this.go(a, c.x, c.y, 0, speed) < 0.5) {
          if (c.full) c.meat -= 0.04;
          else c.taken = true;
          a.load = 1;
          this.feedSoil(nest.x, nest.y, 0.06);
        }
        return;
      }
    }
    // Uova e larve incustodite sono carne facile.
    if (!a.target) {
      const b = this.first(a.x, a.y, 3, (o) => {
        const small = (o.kind === 'uovo' && (o.of === 'farfalla' || o.of === 'coccinella')) || ((o.kind === 'bruco' || o.kind === 'larva') && o.load < 0.4);
        return small && this.rng.chance(0.07 * DT);
      });
      if (b) {
        if (b.kind === 'uovo' && b.clutch > 1) {
          b.clutch--;
          this.tally('formica', `uova_${b.of!}`, 1);
          a.meals++;
        } else {
          this.eat('formica', b, a);
        }
        a.load = 1;
        return;
      }
    }
    let p = this.plant(a.target);
    if (!p || p.aphids < 1.5) {
      const tip = this.plant(nest.tip);
      p =
        (tip && tip.aphids > 2.5 && this.rng.chance(0.8) ? tip : null) ??
        this.bestPlant(a, ANIMALS.formica.sense * a.genes.sense, (o, d) => (o.aphids > 2.5 ? o.aphids / (4 + d) : 0)) ??
        undefined;
      a.target = p ? p.id : 0;
    }
    if (!p) {
      a.state = 'esplora';
      if (dist(a.x - nest.x, a.y - nest.y) > 38) {
        a.tx = nest.x;
        a.ty = nest.y;
        a.timer = 8;
      }
      return this.wander(a, speed * 0.8, 0);
    }
    a.state = 'segue la pista';
    const goalZ = dist(p.x - a.x, p.y - a.y) < 0.8 ? this.plantTop(p) * (0.3 + 0.25 * ((a.id % 5) / 5)) : 0;
    if (this.go(a, p.x + (a.id % 2 ? 0.15 : -0.15), p.y + 0.15, goalZ, speed) < 0.5) {
      a.state = 'munge gli afidi';
      p.guards = Math.min(4, p.guards + 0.12);
      a.load = Math.min(1, a.load + DT / 9);
    }
  }

  private spider(a: Animal, cold: boolean, pace: number): void {
    // Oltre alle prede grandi, la rete raccoglie sempre qualche moscerino.
    a.energy -= (DT / 640) * pace * this.toll;
    // Nella tela restano anche moscerini troppo piccoli per essere disegnati.
    if (!cold && a.energy < 0.6) a.energy += 0.0011 * DT * this.here;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (cold) {
      a.state = 'sverna sotto la corteccia';
      return;
    }
    if (this.here > 0.4 && a.state !== 'avvolge la preda' && this.courtship(a, 190, 2.6)) return;
    if (a.state === 'valuta un pretendente') a.state = 'in agguato';
    if (a.state !== 'in agguato' && a.state !== 'avvolge la preda' && a.state !== 'sverna sotto la corteccia') {
      // Sceglie dove tessere: tra fiori frequentati e lontano dai rivali.
      if (!a.target) {
        const p = this.bestPlant(a, 26, (o) => {
          if (o.size < 0.5) return 0;
          if (this.first(o.x, o.y, 17, (b) => b.kind === 'ragno' && b !== a)) return 0;
          return this.rng.next() + o.bloom;
        });
        if (!p) {
          a.state = 'cerca un posto';
          return this.wander(a, 1.6, 0);
        }
        a.target = p.id;
        a.tx = p.x + 1.3;
        a.ty = p.y + 0.3;
      }
      a.state = 'cerca un posto';
      if (this.go(a, a.tx, a.ty, 0, 1.8) < 0.4) {
        a.state = 'in agguato';
        a.timer = 60;
      }
      return;
    }
    a.z += (2.6 - a.z) * 0.05;
    a.timer -= DT * pace;
    if (a.state === 'sverna sotto la corteccia') a.state = 'in agguato';
    if (a.state === 'avvolge la preda') {
      a.energy = Math.min(1, a.energy + DT * 0.05);
      if (a.timer <= 0) {
        a.state = 'in agguato';
        a.timer = 60;
      }
      return;
    }
    if (a.energy < 0.85) {
      const prey = this.first(
        a.x,
        a.y,
        2.3,
        (b) => b.moving && ANIMALS[b.kind].flies && b.kind !== 'vespa' && !isBeast(b) && !hidden(b) && Math.abs(b.x - a.x) < 1.7 && Math.abs(b.y - a.y) < 1.5 && b.z < 6 && this.rng.chance((b.kind === 'coccinella' ? 0.12 : 0.42) * DT),
      );
      if (prey) {
        this.eat('ragno', prey, a);
        a.state = 'avvolge la preda';
        a.timer = 6;
        return;
      }
    }
    if (a.sire && a.energy > 0.5 && a.cooldown < 100 && this.here > 0.3) {
      this.lay(a, a.x + 0.9, a.y, 1.2);
      a.energy -= 0.15;
      this.noteOnce('bozzolo', YEAR, `La femmina di ragno ${a.name} ha chiuso le uova in un bozzolo di seta.`, 'nascita');
    }
    if (a.timer <= 0 && a.energy < 0.45) {
      a.state = 'trasloca';
      a.target = 0;
      a.z = 0;
    }
  }

  private hornet(a: Animal, resting: boolean): void {
    if (this.season === 3 || this.hereTemp < 6) return this.kill(a, 'freddo');
    a.energy -= DT / 75;
    if (a.energy <= 0) return this.kill(a, 'fame');
    if (resting) return this.shelter(a, 'dorme');
    let prey = this.animal(a.target);
    if (!prey || prey.dead || hidden(prey)) {
      let bd = 34;
      prey = undefined;
      this.around(a.x, a.y, 34, (b, near) => {
        if ((b.kind !== 'ape' && b.kind !== 'farfalla' && b.kind !== 'fuco' && b.kind !== 'regina') || hidden(b)) return;
        const d = near * (b.kind === 'ape' ? 1 : 2);
        if (d < bd) {
          bd = d;
          prey = b;
        }
      });
      a.target = (prey as Animal | undefined)?.id ?? 0;
    }
    if (!prey || a.energy > 0.95) {
      // Staziona davanti a un alveare: è lì che le api passano per forza.
      let hive = this.nest(a.home);
      if (!hive) {
        for (const n of this.nests) if (n.type === 'alveare' && (!hive || dist(n.x - a.x, n.y - a.y) < dist(hive.x - a.x, hive.y - a.y))) hive = n;
        a.home = hive?.id ?? 0;
      }
      if (hive && dist(hive.x - a.x, hive.y - a.y) > 11) {
        a.state = 'punta l’alveare';
        this.go(a, hive.x, hive.y, 5, 5.5);
        return;
      }
      a.state = 'pattuglia';
      return this.wander(a, 5, 5);
    }
    a.state = prey.kind === 'farfalla' ? 'caccia una farfalla' : 'caccia un’ape';
    if (this.go(a, prey.x, prey.y, prey.z, ANIMALS.vespa.speed) < 0.7 && this.rng.chance(0.09)) {
      this.eat('vespa', prey, a);
      a.energy = Math.min(1, a.energy + 0.35);
      a.target = 0;
      a.load++;
      if (a.load % 4 === 0 && this.count('vespa') < 16) {
        this.addAnimal('vespa', a.x, a.y, this.mixGenes(a.genes, a.genes), a).female = true;
        a.children++;
        this.births++;
      }
    }
  }

  /** Colore medio dei fiori attorno a un punto, o -1 se non ce ne sono. */
  localHue(x: number, y: number): number {
    let sx = 0;
    let sy = 0;
    this.near(x, y, 10, (p) => {
      if (p.bloom < 0.4) return;
      const w = FLOWERS[p.sp].sat;
      sx += Math.cos(p.hue * Math.PI * 2) * w;
      sy += Math.sin(p.hue * Math.PI * 2) * w;
    });
    return sx === 0 && sy === 0 ? -1 : (Math.atan2(sy, sx) / (Math.PI * 2) + 1) % 1;
  }

  // ---------------------------------------------------- censimento e diario

  count(kind: Kind): number {
    let n = 0;
    for (const a of this.animals) if (a.kind === kind) n++;
    return n;
  }

  counts(): Counts {
    const c = Object.fromEntries(COUNT_KEYS.map((k) => [k, 0])) as Counts;
    c.fiori = this.plants.length;
    for (const a of this.animals) {
      if (a.kind === 'uovo') c[`uova_${a.of!}`] += a.clutch;
      else if (dependent(a)) c[`piccoli_${a.kind as Beast}`]++;
      else c[a.kind]++;
    }
    for (const n of this.nests) c[n.type === 'alveare' ? 'covata' : 'covata_formica'] += n.brood.length;
    for (const p of this.plants) c.afidi += p.aphids;
    c.afidi = Math.round(c.afidi);
    return c;
  }

  private record(): Counts {
    const c = this.counts();
    this.history.push(c);
    if (this.history.length > 480) this.history.shift();
    return c;
  }

  note(text: string, tone: Tone, at: Spot | null | undefined = this.actor): void {
    const e: DiaryEntry = { time: this.time, text, tone };
    if (at) e.at = { x: at.x, y: at.y, id: at.id ?? 0 };
    this.diary.push(e);
    if (this.diary.length > 120) this.diary.shift();
  }

  noteOnce(key: string, every: number, text: string, tone: Tone, at?: Spot | null): void {
    const last = this.lastNote.get(key);
    if (last !== undefined && this.time - last < every) return;
    this.lastNote.set(key, this.time);
    this.note(text, tone, at ?? this.actor);
  }

  /** Una riga nella biografia di un vertebrato. I primi fatti restano, poi si tengono gli ultimi. */
  tell(a: Animal, text: string): void {
    if (!isBeast(a)) return;
    const s = a.story;
    if (s.length && s[s.length - 1].text === text) {
      s[s.length - 1].t = this.time;
      return;
    }
    s.push({ t: this.time, text });
    if (s.length > 14) s.splice(2, 1);
  }

  /** Segnala un fatto in corso: finché continua, va richiamato. */
  scene(key: string, weight: number, text: string, at: Animal): void {
    const s = this.scenes.find((o) => o.key === key);
    if (s) {
      s.t = this.time;
      s.x = at.x;
      s.y = at.y;
      s.text = text;
      s.weight = Math.max(s.weight, weight);
    } else if (this.scenes.length < 30) this.scenes.push({ key, t: this.time, x: at.x, y: at.y, id: at.id, weight, text });
  }

  /** Il primo papavero dell'anno: con un clima vero dice se la primavera è in anticipo. */
  private firstPoppies(): void {
    if (!this.clima || this.year === this.poppies) return;
    const [c, w] = FLOWERS[0].bloom;
    const opens = c - w * 0.85;
    if (this.yearPhase > 0.5 || this.yearPhase + this.lead < opens) return;
    this.poppies = this.year;
    const days = this.clima.early(this.year - 1, opens);
    if (Math.abs(days) < 4) return;
    const { of } = PLACES[this.clima.place];
    this.note(`I primi papaveri di quest’anno si sono aperti ${Math.abs(days)} giorni ${days > 0 ? 'prima' : 'dopo'} del solito: ${of}, tra il 1961 e il 1990, ${days > 0 ? 'faceva più freddo' : 'faceva più caldo'}.`, 'stagione');
  }

  private census(): void {
    const c = this.record();
    this.tadpoles = c.girino;
    this.frogs = c.rana;
    const s = this.season;
    if (s !== this.seasonSeen) {
      this.seasonSeen = s;
      const lines = [
        `Primavera dell’anno ${this.year}. Chi ha superato l’inverno si rimette in volo.`,
        'Estate. Le notti si riempiono di lucciole.',
        'Autunno. Restano gli astri: è l’ultima dispensa prima del freddo.',
        'Inverno. Le api si stringono in glomere, le coccinelle dormono a grappoli sulla corteccia, i bruchi sotto le foglie secche. Sulla neve restano solo le orme.',
      ];
      this.note(lines[s], 'stagione');
      const news = this.clima?.report(Math.floor(this.time / SEASON) - 1);
      if (news) this.note(news, 'stagione');
      if (s === 0) {
        this.seedBank();
        // Gli afidi svernano come uova sulle piante: in primavera ripartono da lì.
        for (let i = 0; i < 380 && this.plants.length; i++) {
          const p = this.rng.pick(this.plants);
          p.aphids = Math.max(p.aphids, 3);
        }
      }
    }
    this.firstPoppies();
    // Un prato non è un'isola: se una specie manca a lungo, qualcuno arriva da fuori.
    const butterflies = c.farfalla + c.bruco + c.crisalide + c.uova_farfalla;
    this.rescue('farfalla', butterflies < 14, 'le farfalle');
    this.rescue('coccinella', c.coccinella + c.larva + c.pupa + c.uova_coccinella < 14, 'le coccinelle');
    this.rescue('ragno', c.ragno + c.uova_ragno < 5, 'i ragni');
    this.rescue('rana', c.rana + c.girino + c.uova_rana < 5, 'le rane');
    this.rescue('ape', !this.nests.some((n) => n.type === 'alveare'), 'le api');
    this.rescue('formica', !this.nests.some((n) => n.type === 'formicaio'), 'le formiche');
    this.rescue('afidi', c.afidi < 2, 'gli afidi');
    this.rescue('scardola', c.scardola + c.uova_scardola < 5, 'le scardole');
    this.rescue('trota', c.trota + c.uova_trota < 4, 'le trote');
    this.rescue('luccio', c.luccio + c.uova_luccio < 2, 'i lucci');
    this.rescue('libellula', c.libellula + c.ninfa + c.uova_libellula < 6, 'le libellule');
    this.rescue('effimera', c.effimera + c.larvetta + c.uova_effimera < 8, 'le effimere');
    this.rescue('cavalletta', c.cavalletta + c.uova_cavalletta < 8, 'le cavallette');
    this.rescue('gerride', c.gerride + c.uova_gerride < 5, 'i gerridi');

    const past = this.history[Math.max(0, this.history.length - 11)];
    if (c.afidi > 17000 && c.afidi > past.afidi * 1.15) this.noteOnce('afidi+', YEAR / 2, 'Esplosione di afidi: gli steli ne sono coperti. Le coccinelle hanno di che festeggiare.', 'pericolo');
    if (c.coccinella > 300 && c.coccinella > past.coccinella * 1.4) this.noteOnce('cocc+', YEAR, 'Le coccinelle si moltiplicano, sazie di afidi.', 'nascita');
    if (c.farfalla > 420) this.noteOnce('farf+', YEAR, 'Il prato è pieno d’ali: è una grande annata per le farfalle.', 'nascita');
    if (past.ape > 60 && c.ape < past.ape * 0.55) this.noteOnce('api-', YEAR / 2, 'Le api calano in fretta. Senza di loro molti fiori non daranno semi.', 'morte');
    if (past.fiori > 80 && c.fiori < past.fiori * 0.75) this.noteOnce('fiori-', YEAR / 2, 'Il prato si dirada: i fiori muoiono più in fretta di quanto nascano.', 'morte');

    let gen = 0;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const a of this.animals) {
      if (a.kind !== 'farfalla') continue;
      gen = Math.max(gen, a.gen);
      sx += Math.cos(a.genes.hue * Math.PI * 2);
      sy += Math.sin(a.genes.hue * Math.PI * 2);
      n++;
    }
    if (n > 6) {
      const hue = (Math.atan2(sy, sx) / (Math.PI * 2) + 1) % 1;
      if (this.hueStart < 0) this.hueStart = hue;
      else if (hueDist(hue, this.hueStart) > 0.3) {
        this.note(`Le ali stanno cambiando colore: ora domina ${hueName(hue)}. Chi si confonde tra i fiori sfugge alla cinciallegra.`, 'nota');
        this.hueStart = hue;
      }
    }
    if (gen >= this.genSeen + 5) {
      this.genSeen = gen - (gen % 5);
      this.note(`È nata la ${this.genSeen}ª generazione di farfalle.`, 'nascita');
    }
  }

  /** I semi restano vivi nel terreno per anni: le specie rare rispuntano in primavera. */
  private seedBank(): void {
    FLOWERS.forEach((f, sp) => {
      let n = 0;
      for (const p of this.plants) if (p.sp === sp) n++;
      for (let i = 0; i < 9000 * this.scale ** 2 && n < (sp > 5 ? 520 : 260); i++) {
        const x = this.rng.range(10, W - 10);
        const y = this.rng.range(10, H - 10);
        if (Math.abs(this.baseMoist[this.cell(x, y)] - f.moist) < 0.16 && this.canRoot(x, y, sp)) {
          this.root(x, y, this.addPlant(sp, x, y, 0.3));
          n++;
        }
      }
    });
  }

  private rescue(key: Kind | 'afidi', missing: boolean, label: string): void {
    if (!missing) {
      this.absent[key] = 0;
      return;
    }
    const t = (this.absent[key] ?? 0) + 4;
    this.absent[key] = t;
    if (t === 4) this.noteOnce(`via-${key}`, 60, `Dal prato sono scomparse ${label}.`.replace('scomparse gli', 'scomparsi gli').replace('scomparse i ', 'scomparsi i '), 'morte');
    if (t < 50 || this.season === 3 || this.act < 0.6 || this.light < 0.5) return;
    this.absent[key] = 0;
    this.rescues++;
    if (key === 'ape' || key === 'formica') {
      const [x, y] = this.dryPlace();
      const n = this.addNest(key === 'ape' ? 'alveare' : 'formicaio', x, y, key === 'ape' ? 16 : 6, this.freshQueen(key === 'ape' ? 'alveare' : 'formicaio'));
      for (let i = 0; i < 12; i++) this.emerge(n, 'operaia');
      this.note(key === 'ape' ? 'Uno sciame arrivato da lontano ha scelto questo prato.' : 'Una regina ha fondato un nuovo formicaio.', 'nascita');
    } else if (key === 'afidi') {
      for (let i = 0; i < 80 && this.plants.length; i++) this.rng.pick(this.plants).aphids = 3;
      this.note('Il vento ha portato afidi alati.', 'nota');
    } else if (isAquatic(key)) {
      const young = key === 'libellula' ? 'ninfa' : key === 'effimera' ? 'larvetta' : key;
      stock(this, young, STOCK.find(([k]) => k === young)![2], true);
      this.note(`Con la corrente tornano ${label}.`, 'nascita');
    } else {
      this.settle(key, key === 'ragno' || key === 'rana' ? 16 : 50);
      this.note(`Dal bosco vicino tornano ${label}.`, 'nascita');
    }
  }

  // ------------------------------------------------- interventi del giocatore

  makeRain(): void {
    this.drought = 0;
    this.rain = 18;
    this.rainTimer = 70;
    this.note(this.temp < 4 ? 'Hai chiamato la neve.' : 'Hai chiamato la pioggia.', 'nota');
  }
  makeDrought(): void {
    this.rain = 0;
    this.drought = 80;
    this.note('Hai chiuso il cielo: comincia la siccità.', 'pericolo');
  }
  sow(x: number, y: number): boolean {
    let n = 0;
    const fit = FLOWERS.map((_, i) => i).filter((i) => this.suits(i, x, y));
    if (!fit.length) return false;
    const sp = this.rng.pick(fit);
    for (let i = 0; i < 16; i++) {
      const px = x + this.rng.gauss() * 4;
      const py = y + this.rng.gauss() * 3.4;
      const kind = this.rng.chance(0.6) ? sp : this.rng.pick(fit);
      if (this.canRoot(px, py, kind)) {
        this.root(px, py, this.addPlant(kind, px, py, 0.12));
        n++;
      }
    }
    if (n) this.note(`Hai seminato ${n === 1 ? 'un fiore' : `${n} fiori`}.`, 'nascita');
    return n > 0;
  }
  release(kind: 'coccinella' | 'farfalla' | 'vespa', x: number, y: number): void {
    this.settle(kind, kind === 'vespa' ? 4 : 8, clamp(x, 8, W - 8), clamp(y, 8, H - 8));
    const text = {
      coccinella: 'Hai liberato otto coccinelle.',
      farfalla: 'Hai liberato otto farfalle di un nuovo colore.',
      vespa: 'È arrivata Vespa velutina. Caccia le api in volo, davanti all’alveare.',
    };
    this.note(text[kind], kind === 'vespa' ? 'pericolo' : 'nascita');
  }
  spray(x: number, y: number): void {
    this.sprays.push({ x, y, r: 17, t: 0 });
    this.note('Hai spruzzato un pesticida. Non distingue gli afidi da chi li mangia.', 'pericolo');
  }
}

export function hueName(h: number): string {
  const names: [number, string][] = [
    [0.04, 'il rosso'],
    [0.11, 'l’arancio'],
    [0.19, 'il giallo'],
    [0.44, 'il verde'],
    [0.54, 'il turchese'],
    [0.69, 'il blu'],
    [0.82, 'il viola'],
    [0.95, 'il rosa'],
    [1.01, 'il rosso'],
  ];
  return names.find(([m]) => h < m)![1];
}

export { SEASONS };
