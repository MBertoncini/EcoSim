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

export type Beast =
  | 'cinciallegra' | 'topo' | 'lepre' | 'riccio' | 'volpe' | 'allocco'
  | 'capriolo' | 'lupo' | 'orso' | 'corvo' | 'picchio' | 'rondine' | 'cicogna' | 'lucertola' | 'biscia';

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
  capriolo: { name: 'Capriolo', plural: 'Caprioli', latin: 'Capreolus capreolus', life: 2600, speed: 5.5, sense: 26, flies: false },
  lupo: { name: 'Lupo', plural: 'Lupi', latin: 'Canis lupus', life: 3000, speed: 6, sense: 60, flies: false },
  orso: { name: 'Orso bruno', plural: 'Orsi', latin: 'Ursus arctos', life: 3800, speed: 4.5, sense: 40, flies: false, swims: true },
  corvo: { name: 'Corvo imperiale', plural: 'Corvi', latin: 'Corvus corax', life: 3000, speed: 11, sense: 60, flies: true },
  picchio: { name: 'Picchio rosso', plural: 'Picchi', latin: 'Dendrocopos major', life: 1800, speed: 10, sense: 24, flies: true },
  rondine: { name: 'Rondine riparia', plural: 'Rondini', latin: 'Riparia riparia', life: 1900, speed: 14, sense: 30, flies: true },
  cicogna: { name: 'Cicogna bianca', plural: 'Cicogne', latin: 'Ciconia ciconia', life: 3800, speed: 11, sense: 34, flies: true },
  lucertola: { name: 'Lucertola', plural: 'Lucertole', latin: 'Podarcis muralis', life: 1500, speed: 3, sense: 9, flies: false },
  biscia: { name: 'Biscia dal collare', plural: 'Bisce', latin: 'Natrix helvetica', life: 2100, speed: 3, sense: 16, flies: false, swims: true },
  vespa: { name: 'Calabrone asiatico', plural: 'Calabroni asiatici', latin: 'Vespa velutina', life: 200, speed: 7.6, sense: 30, flies: true },
};

export type Layer = 'farfalla' | 'coccinella' | 'ragno' | 'rana' | 'cinciallegra' | 'allocco' | 'corvo' | 'picchio' | 'rondine' | 'cicogna' | 'lucertola' | 'biscia';

/** Le uova: quante per deposizione, quanto impiegano a schiudersi, chi ne esce. */
export const EGGS: Record<Layer, { name: string; clutch: [number, number]; time: number; hatch: Kind; half: number }> = {
  farfalla: { name: 'Uova di farfalla', clutch: [4, 7], time: 14, hatch: 'bruco', half: 3 },
  coccinella: { name: 'Uova di coccinella', clutch: [6, 9], time: 12, hatch: 'larva', half: 4 },
  ragno: { name: 'Bozzolo di ragno', clutch: [7, 11], time: 45, hatch: 'ragno', half: 1 },
  rana: { name: 'Uova di rana', clutch: [12, 18], time: 18, hatch: 'girino', half: 5 },
  cinciallegra: { name: 'Uova di cinciallegra', clutch: [5, 8], time: 20, hatch: 'cinciallegra', half: 0 },
  allocco: { name: 'Uova di allocco', clutch: [2, 3], time: 28, hatch: 'allocco', half: 0 },
  corvo: { name: 'Uova di corvo', clutch: [3, 5], time: 24, hatch: 'corvo', half: 0 },
  picchio: { name: 'Uova di picchio', clutch: [4, 6], time: 16, hatch: 'picchio', half: 0 },
  rondine: { name: 'Uova di rondine', clutch: [4, 6], time: 18, hatch: 'rondine', half: 0 },
  cicogna: { name: 'Uova di cicogna', clutch: [2, 4], time: 28, hatch: 'cicogna', half: 0 },
  lucertola: { name: 'Uova di lucertola', clutch: [5, 9], time: 32, hatch: 'lucertola', half: 6 },
  biscia: { name: 'Uova di biscia', clutch: [6, 10], time: 40, hatch: 'biscia', half: 4 },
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
  /** Letargo, in frazione d'anno. */
  sleeps: [number, number] | null;
  /** Parte in autunno e torna in primavera. */
  migrates: boolean;
  /** Corporatura: oltre 0.5 lascia una carcassa. */
  mass: number;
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
  cinciallegra: { article: 'una cinciallegra', walk: 11, run: 14, life: 1300, drain: 130, wean: 45, adult: 150, gestation: 6, litter: [0, 0], breeds: [0.02, 0.36], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.1, cap: 27, gap: 26, range: 420, sight: 42, meal: 0.3, scraps: 0.032, birthNote: 'In un cavo del tronco la cinciallegra cova le sue uova.', fledge: 'Primi voli: i pulcini di cinciallegra lasciano il nido.' },
  topo: { article: 'un topo selvatico', walk: 4, run: 7.5, life: 520, drain: 190, wean: 32, adult: 80, gestation: 14, litter: [3, 6], breeds: [0.02, 0.62], night: true, bird: false, sleeps: null, migrates: false, carries: false, mass: 0.1, cap: 60, gap: 9, range: 70, sight: 12, meal: 0.3, scraps: 0, birthNote: 'Sotto terra è nata una cucciolata di topi selvatici.', fledge: 'I giovani topi escono per la prima volta dalla tana.' },
  lepre: { article: 'una lepre', walk: 5, run: 12, life: 1700, drain: 260, wean: 38, adult: 170, gestation: 22, litter: [2, 4], breeds: [0.96, 0.5], night: true, bird: false, sleeps: null, migrates: false, carries: false, mass: 1, cap: 25, gap: 20, range: 240, sight: 20, meal: 0.3, scraps: 0, birthNote: 'I leprotti sono nati immobili nell’erba: la madre torna solo per allattarli.', fledge: 'I leprotti lasciano il covo.' },
  riccio: { article: 'un riccio', walk: 3.6, run: 4, life: 1900, drain: 230, wean: 45, adult: 220, gestation: 24, litter: [3, 5], breeds: [0.1, 0.42], night: true, bird: false, sleeps: [0.73, 0.03], migrates: false, carries: false, mass: 0.6, cap: 12, gap: 26, range: 400, sight: 8, meal: 0.3, scraps: 0, birthNote: 'Sotto un mucchio di foglie sono nati i piccoli del riccio.', fledge: 'I giovani ricci seguono la madre nella notte.' },
  volpe: { article: 'una volpe', walk: 5.5, run: 13, life: 2400, drain: 330, wean: 75, adult: 260, gestation: 26, litter: [2, 5], breeds: [0.88, 0.2], night: true, bird: false, sleeps: null, migrates: false, carries: true, mass: 1.6, cap: 5, gap: 90, range: 480, sight: 44, meal: 0.45, scraps: 0.006, birthNote: 'Tra le radici, nella tana, sono nati i volpacchiotti.', fledge: 'I volpacchiotti escono a giocare davanti alla tana.' },
  allocco: { article: 'un allocco', walk: 11, run: 17, life: 3000, drain: 320, wean: 70, adult: 260, gestation: 10, litter: [0, 0], breeds: [0.92, 0.22], night: true, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.4, cap: 5, gap: 80, range: 480, sight: 60, meal: 0.45, scraps: 0.005, birthNote: 'L’allocco ha deposto nel cavo di un vecchio albero.', fledge: 'I giovani allocchi provano le ali tra i rami.' },
  capriolo: { article: 'un capriolo', walk: 5.5, run: 13.6, life: 2600, drain: 300, wean: 45, adult: 260, gestation: 34, litter: [1, 3], breeds: [0.94, 0.34], night: false, bird: false, sleeps: null, migrates: false, carries: false, mass: 5, cap: 20, gap: 22, range: 480, sight: 26, meal: 0.3, scraps: 0, birthNote: 'Nel folto è nato un capriolo: il manto a macchie lo nasconde tra le ombre.', fledge: 'I piccoli caprioli seguono la madre fuori dal bosco.' },
  lupo: { article: 'un lupo', walk: 6, run: 14.2, life: 3000, drain: 400, wean: 80, adult: 300, gestation: 28, litter: [2, 4], breeds: [0.86, 0.14], night: true, bird: false, sleeps: null, migrates: false, carries: true, mass: 4, cap: 5, gap: 200, range: 800, sight: 60, meal: 0.45, scraps: 0.0014, birthNote: 'Nella tana del branco sono nati i lupacchiotti: li nutriranno tutti.', fledge: 'I lupacchiotti escono dalla tana e seguono il branco.' },
  orso: { article: 'un orso', walk: 4.5, run: 10, life: 3800, drain: 460, wean: 112, adult: 420, gestation: 60, litter: [1, 3], breeds: [0.1, 0.42], night: false, bird: false, sleeps: [0.77, 0.02], migrates: false, carries: false, mass: 8, cap: 3, gap: 150, range: 800, sight: 40, meal: 0.4, scraps: 0, birthNote: 'Nel sonno dell’inverno l’orsa ha partorito: i cuccioli succhiano il latte mentre lei dorme.', fledge: 'Gli orsacchiotti escono dalla tana dietro la madre.' },
  corvo: { article: 'un corvo', walk: 11, run: 14, life: 3000, drain: 260, wean: 60, adult: 240, gestation: 8, litter: [0, 0], breeds: [0.95, 0.24], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.4, cap: 7, gap: 60, range: 480, sight: 60, meal: 0.4, scraps: 0.017, birthNote: 'Tra i rami più alti il corvo cova in un nido di stecchi.', fledge: 'I giovani corvi lasciano il nido, già rumorosi.' },
  picchio: { article: 'un picchio', walk: 10, run: 13, life: 1800, drain: 170, wean: 45, adult: 180, gestation: 7, litter: [0, 0], breeds: [0.03, 0.32], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.1, cap: 9, gap: 45, range: 480, sight: 24, meal: 0.3, scraps: 0.022, birthNote: 'Il picchio cova nel cavo che ha scavato in un vecchio tronco.', fledge: 'I giovani picchi si affacciano dal cavo e volano via.' },
  rondine: { article: 'una rondine', walk: 13, run: 17, life: 1900, drain: 130, wean: 45, adult: 160, gestation: 6, litter: [0, 0], breeds: [0.06, 0.36], night: false, bird: true, sleeps: null, migrates: true, carries: true, mass: 0.1, cap: 26, gap: 3.4, range: 300, sight: 30, meal: 0.25, scraps: 0.028, birthNote: 'Nella sponda dello stagno le rondini covano in fondo ai loro cunicoli.', fledge: 'Le giovani rondini lasciano la sponda e imparano a cacciare in volo.' },
  cicogna: { article: 'una cicogna', walk: 5, run: 12, life: 3800, drain: 300, wean: 70, adult: 300, gestation: 8, litter: [0, 0], breeds: [0.05, 0.24], night: false, bird: true, sleeps: null, migrates: true, carries: true, mass: 1.2, cap: 4, gap: 70, range: 600, sight: 34, meal: 0.4, scraps: 0.012, birthNote: 'In cima all’albero più alto la cicogna ha deposto le uova.', fledge: 'I cicognini provano le ali sull’orlo del nido.' },
  lucertola: { article: 'una lucertola', walk: 3, run: 8, life: 1500, drain: 280, wean: 0, adult: 150, gestation: 14, litter: [0, 0], breeds: [0.08, 0.4], night: false, bird: false, sleeps: [0.7, 0.05], migrates: false, carries: false, mass: 0.05, cap: 38, gap: 5, range: 80, sight: 9, meal: 0.3, scraps: 0.012, birthNote: 'Una lucertola ha sepolto le uova nella terra tiepida, e se n’è andata.', fledge: '' },
  biscia: { article: 'una biscia', walk: 3, run: 6.4, life: 2100, drain: 440, wean: 0, adult: 250, gestation: 20, litter: [0, 0], breeds: [0.08, 0.36], night: false, bird: false, sleeps: [0.69, 0.06], migrates: false, carries: false, mass: 0.3, cap: 10, gap: 16, range: 300, sight: 16, meal: 0.45, scraps: 0.0045, birthNote: 'La biscia ha deposto le uova in un mucchio di foglie che marcisce: il calore farà da madre.', fledge: '' },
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
