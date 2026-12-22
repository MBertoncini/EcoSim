/** Ogni stadio di vita ha il suo comportamento: per questo larve, pupe e adulti sono tipi distinti. */
export type Kind =
  | 'uovo'
  | 'ape'
  | 'fuco'
  | 'regina'
  | 'bruco'
  | 'crisalide'
  | 'farfalla'
  | 'larva'
  | 'pupa'
  | 'coccinella'
  | 'formica'
  | 'ragno'
  | 'girino'
  | 'rana'
  | 'vespa'
  | Beast;

export type Beast = 'cinciallegra' | 'topo' | 'lepre' | 'riccio' | 'volpe' | 'allocco';

export interface AnimalInfo {
  name: string;
  plural: string;
  latin: string;
  /** Durata della vita attiva, in secondi di simulazione. */
  life: number;
  speed: number;
  sense: number;
  flies: boolean;
  /** Può entrare nello stagno. */
  swims?: boolean;
}

export const ANIMALS: Record<Kind, AnimalInfo> = {
  uovo: { name: 'Uova', plural: 'Uova', latin: 'Ovum', life: 999, speed: 0, sense: 0, flies: false },
  fuco: { name: 'Fuco', plural: 'Fuchi', latin: 'Apis mellifera (maschio)', life: 120, speed: 7.4, sense: 60, flies: true },
  regina: { name: 'Regina vergine', plural: 'Regine', latin: 'Apis mellifera (regina)', life: 9999, speed: 6, sense: 0, flies: true },
  larva: { name: 'Larva di coccinella', plural: 'Larve di coccinella', latin: 'Coccinella septempunctata (larva)', life: 170, speed: 1.5, sense: 12, flies: false },
  pupa: { name: 'Pupa di coccinella', plural: 'Pupe di coccinella', latin: 'Coccinella septempunctata (pupa)', life: 999, speed: 0, sense: 0, flies: false },
  girino: { name: 'Girino', plural: 'Girini', latin: 'Pelophylax esculentus (larva)', life: 400, speed: 1.4, sense: 0, flies: false, swims: true },
  rana: { name: 'Rana verde', plural: 'Rane', latin: 'Pelophylax esculentus', life: 1300, speed: 6, sense: 3.8, flies: false, swims: true },
  ape: { name: 'Ape', plural: 'Api', latin: 'Apis mellifera', life: 130, speed: 7, sense: 16, flies: true },
  bruco: { name: 'Bruco', plural: 'Bruchi', latin: 'Papilio, specie immaginaria (larva)', life: 170, speed: 0.7, sense: 10, flies: false },
  crisalide: { name: 'Crisalide', plural: 'Crisalidi', latin: 'Papilio, specie immaginaria (pupa)', life: 999, speed: 0, sense: 0, flies: false },
  farfalla: { name: 'Farfalla', plural: 'Farfalle', latin: 'Papilio, specie immaginaria', life: 150, speed: 4.6, sense: 18, flies: true },
  coccinella: { name: 'Coccinella', plural: 'Coccinelle', latin: 'Coccinella septempunctata', life: 260, speed: 3, sense: 20, flies: true },
  formica: { name: 'Formica', plural: 'Formiche', latin: 'Lasius niger', life: 230, speed: 2.6, sense: 13, flies: false },
  ragno: { name: 'Ragno', plural: 'Ragni', latin: 'Araneus diadematus', life: 620, speed: 1.6, sense: 6, flies: false },
  cinciallegra: { name: 'Cinciallegra', plural: 'Cinciallegre', latin: 'Parus major', life: 1300, speed: 11, sense: 42, flies: true },
  topo: { name: 'Topo selvatico', plural: 'Topi', latin: 'Apodemus sylvaticus', life: 520, speed: 4, sense: 12, flies: false },
  lepre: { name: 'Lepre', plural: 'Lepri', latin: 'Lepus europaeus', life: 1700, speed: 5, sense: 20, flies: false },
  riccio: { name: 'Riccio', plural: 'Ricci', latin: 'Erinaceus europaeus', life: 1900, speed: 2.6, sense: 8, flies: false },
  volpe: { name: 'Volpe', plural: 'Volpi', latin: 'Vulpes vulpes', life: 2400, speed: 5.5, sense: 44, flies: false },
  allocco: { name: 'Allocco', plural: 'Allocchi', latin: 'Strix aluco', life: 3000, speed: 11, sense: 60, flies: true },
  vespa: { name: 'Calabrone asiatico', plural: 'Calabroni asiatici', latin: 'Vespa velutina', life: 200, speed: 7.6, sense: 30, flies: true },
};

export type Layer = 'farfalla' | 'coccinella' | 'ragno' | 'rana' | 'cinciallegra' | 'allocco';

/** Le uova: quante per deposizione, quanto impiegano a schiudersi, chi ne esce. */
export const EGGS: Record<Layer, { name: string; clutch: [number, number]; time: number; hatch: Kind; half: number }> = {
  farfalla: { name: 'Uova di farfalla', clutch: [4, 7], time: 14, hatch: 'bruco', half: 3 },
  coccinella: { name: 'Uova di coccinella', clutch: [6, 9], time: 12, hatch: 'larva', half: 4 },
  ragno: { name: 'Bozzolo di ragno', clutch: [7, 11], time: 45, hatch: 'ragno', half: 1 },
  rana: { name: 'Uova di rana', clutch: [12, 18], time: 18, hatch: 'girino', half: 5 },
  cinciallegra: { name: 'Uova di cinciallegra', clutch: [5, 8], time: 20, hatch: 'cinciallegra', half: 0 },
  allocco: { name: 'Uova di allocco', clutch: [2, 3], time: 28, hatch: 'allocco', half: 0 },
};

export interface VertInfo {
  article: string;
  walk: number;
  run: number;
  life: number;
  /** Secondi per passare da sazio a morto di fame. */
  drain: number;
  wean: number;
  adult: number;
  gestation: number;
  litter: [number, number];
  /** Stagione degli amori, in frazione d'anno; può scavalcare il capodanno. */
  breeds: [number, number];
  night: boolean;
  bird: boolean;
  hibernates: boolean;
  /** Porta il cibo ai piccoli; altrimenti la madre allatta. */
  carries: boolean;
  /** Adulti che il territorio sostiene. */
  cap: number;
  /** Distanza minima tra due tane. */
  gap: number;
  range: number;
  sight: number;
  meal: number;
  scraps: number;
  birthNote: string;
  fledge: string;
}

export const VERT: Record<Beast, VertInfo> = {
  cinciallegra: { article: 'una cinciallegra', walk: 11, run: 14, life: 1300, drain: 130, wean: 45, adult: 150, gestation: 6, litter: [0, 0], breeds: [0.02, 0.36], night: false, bird: true, hibernates: false, carries: true, cap: 22, gap: 26, range: 160, sight: 42, meal: 0.3, scraps: 0.026, birthNote: 'In un cavo del tronco la cinciallegra cova le sue uova.', fledge: 'Primi voli: i pulcini di cinciallegra lasciano il nido.' },
  topo: { article: 'un topo selvatico', walk: 4, run: 7.5, life: 520, drain: 190, wean: 32, adult: 80, gestation: 14, litter: [3, 6], breeds: [0.02, 0.62], night: true, bird: false, hibernates: false, carries: false, cap: 42, gap: 9, range: 70, sight: 12, meal: 0.3, scraps: 0, birthNote: 'Sotto terra è nata una cucciolata di topi selvatici.', fledge: 'I giovani topi escono per la prima volta dalla tana.' },
  lepre: { article: 'una lepre', walk: 5, run: 12, life: 1700, drain: 260, wean: 38, adult: 170, gestation: 22, litter: [2, 4], breeds: [0.96, 0.5], night: true, bird: false, hibernates: false, carries: false, cap: 18, gap: 20, range: 240, sight: 20, meal: 0.3, scraps: 0, birthNote: 'I leprotti sono nati immobili nell’erba: la madre torna solo per allattarli.', fledge: 'I leprotti lasciano il covo.' },
  riccio: { article: 'un riccio', walk: 3.6, run: 4, life: 1900, drain: 230, wean: 45, adult: 220, gestation: 24, litter: [3, 5], breeds: [0.1, 0.42], night: true, bird: false, hibernates: true, carries: false, cap: 9, gap: 26, range: 260, sight: 8, meal: 0.3, scraps: 0, birthNote: 'Sotto un mucchio di foglie sono nati i piccoli del riccio.', fledge: 'I giovani ricci seguono la madre nella notte.' },
  volpe: { article: 'una volpe', walk: 5.5, run: 13, life: 2400, drain: 330, wean: 75, adult: 260, gestation: 26, litter: [2, 5], breeds: [0.88, 0.2], night: true, bird: false, hibernates: false, carries: true, cap: 4, gap: 90, range: 480, sight: 44, meal: 0.45, scraps: 0.006, birthNote: 'Tra le radici, nella tana, sono nati i volpacchiotti.', fledge: 'I volpacchiotti escono a giocare davanti alla tana.' },
  allocco: { article: 'un allocco', walk: 11, run: 17, life: 3000, drain: 320, wean: 70, adult: 260, gestation: 10, litter: [0, 0], breeds: [0.92, 0.22], night: true, bird: true, hibernates: false, carries: true, cap: 4, gap: 80, range: 480, sight: 60, meal: 0.45, scraps: 0.005, birthNote: 'L’allocco ha deposto nel cavo di un vecchio albero.', fledge: 'I giovani allocchi provano le ali tra i rami.' },
};

export interface FlowerInfo {
  name: string;
  latin: string;
  /** Tonalità dei petali in [0, 1]. */
  hue: number;
  sat: number;
  light: number;
  /** Altezza tipica dello stelo. */
  height: number;
  head: number;
  /** Umidità preferita. */
  moist: number;
  /** Centro e semiampiezza della fioritura, in frazione d'anno (0 = inizio primavera). */
  bloom: [number, number];
}

export const FLOWERS: readonly FlowerInfo[] = [
  { name: 'Papavero', latin: 'Papaver rhoeas', hue: 0.01, sat: 0.82, light: 0.52, height: 5.0, head: 2.5, moist: 0.36, bloom: [0.2, 0.17] },
  { name: 'Margherita', latin: 'Leucanthemum vulgare', hue: 0.13, sat: 0.25, light: 0.95, height: 4.4, head: 2.1, moist: 0.5, bloom: [0.28, 0.24] },
  { name: 'Fiordaliso', latin: 'Centaurea cyanus', hue: 0.62, sat: 0.72, light: 0.56, height: 5.2, head: 2.0, moist: 0.42, bloom: [0.36, 0.2] },
  { name: 'Trifoglio', latin: 'Trifolium pratense', hue: 0.9, sat: 0.55, light: 0.66, height: 2.9, head: 1.6, moist: 0.62, bloom: [0.24, 0.24] },
  { name: 'Iris di palude', latin: 'Iris pseudacorus', hue: 0.14, sat: 0.9, light: 0.56, height: 6.4, head: 2.6, moist: 0.86, bloom: [0.16, 0.16] },
  { name: 'Astro settembrino', latin: 'Symphyotrichum novi-belgii', hue: 0.75, sat: 0.5, light: 0.62, height: 4.6, head: 1.9, moist: 0.55, bloom: [0.55, 0.19] },
];

export const SEASONS = ['Primavera', 'Estate', 'Autunno', 'Inverno'] as const;

const SYLL_A = ['Mi', 'Lu', 'Ne', 'Bri', 'Fio', 'Ze', 'Tar', 'Ori', 'Ve', 'Sil', 'Am', 'Cele', 'Do', 'Gio', 'Isi', 'Per'];
const SYLL_B = ['ri', 'na', 'lo', 'mi', 've', 'sa', 'ra', 'lia', 'do', 'bi', 'ne', 'ta'];
const END_F = ['a', 'ella', 'ina', 'etta', 'ea'];
const END_M = ['o', 'ino', 'ello', 'etto', 'io'];

export function makeName(id: number, female: boolean): string {
  const h = Math.imul(id + 7, 2654435761) >>> 0;
  const ends = female ? END_F : END_M;
  const mid = SYLL_B[(h >>> 5) % SYLL_B.length].replace(/[aeiou]+$/, '');
  return SYLL_A[h % SYLL_A.length] + mid + ends[(h >>> 12) % ends.length];
}
