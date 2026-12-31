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
  | 'scardola'
  | 'trota'
  | 'luccio'
  | 'ninfa'
  | 'libellula'
  | 'larvetta'
  | 'effimera'
  | 'gerride'
  | 'cavalletta'
  | Beast;

export type Beast =
  | 'cinciallegra' | 'topo' | 'lepre' | 'riccio' | 'volpe' | 'allocco'
  | 'capriolo' | 'lupo' | 'orso' | 'corvo' | 'picchio' | 'rondine' | 'cicogna' | 'lucertola' | 'biscia'
  | 'pipistrello' | 'camoscio' | 'marmotta' | 'aquila' | 'gruccione' | 'vipera' | 'scoiattolo'
  | 'cinghiale' | 'pettirosso' | 'cuculo';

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
  /** Vive solo in acqua: non può uscirne. */
  fins?: boolean;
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
  scardola: { name: 'Scardola', plural: 'Scardole', latin: 'Scardinius erythrophthalmus', life: 1500, speed: 3, sense: 10, flies: false, swims: true, fins: true },
  trota: { name: 'Trota fario', plural: 'Trote', latin: 'Salmo trutta', life: 1900, speed: 4, sense: 9, flies: false, swims: true, fins: true },
  luccio: { name: 'Luccio', plural: 'Lucci', latin: 'Esox lucius', life: 3000, speed: 2.6, sense: 14, flies: false, swims: true, fins: true },
  ninfa: { name: 'Ninfa di libellula', plural: 'Ninfe di libellula', latin: 'Calopteryx virgo (ninfa)', life: 900, speed: 0.8, sense: 2.4, flies: false, swims: true, fins: true },
  libellula: { name: 'Libellula', plural: 'Libellule', latin: 'Calopteryx virgo', life: 210, speed: 8, sense: 9, flies: true },
  larvetta: { name: 'Larva di effimera', plural: 'Larve di effimera', latin: 'Ephemera danica (larva)', life: 700, speed: 0.6, sense: 0, flies: false, swims: true, fins: true },
  effimera: { name: 'Effimera', plural: 'Effimere', latin: 'Ephemera danica', life: 42, speed: 3.4, sense: 18, flies: true },
  gerride: { name: 'Gerride', plural: 'Gerridi', latin: 'Gerris lacustris', life: 420, speed: 5, sense: 3, flies: false, swims: true },
  cavalletta: { name: 'Cavalletta', plural: 'Cavallette', latin: 'Oedipoda caerulescens', life: 400, speed: 2, sense: 2.6, flies: false },
  pipistrello: { name: 'Pipistrello', plural: 'Pipistrelli', latin: 'Rhinolophus ferrumequinum', life: 3400, speed: 11, sense: 30, flies: true },
  camoscio: { name: 'Camoscio', plural: 'Camosci', latin: 'Rupicapra rupicapra', life: 2900, speed: 5, sense: 30, flies: false },
  marmotta: { name: 'Marmotta', plural: 'Marmotte', latin: 'Marmota marmota', life: 2600, speed: 3.4, sense: 16, flies: false },
  aquila: { name: 'Aquila reale', plural: 'Aquile', latin: 'Aquila chrysaetos', life: 4200, speed: 13, sense: 90, flies: true },
  gruccione: { name: 'Gruccione', plural: 'Gruccioni', latin: 'Merops apiaster', life: 1900, speed: 12, sense: 34, flies: true },
  vipera: { name: 'Vipera', plural: 'Vipere', latin: 'Vipera aspis', life: 2600, speed: 2.2, sense: 12, flies: false },
  scoiattolo: { name: 'Scoiattolo', plural: 'Scoiattoli', latin: 'Sciurus vulgaris', life: 1500, speed: 5, sense: 14, flies: false },
  cinghiale: { name: 'Cinghiale', plural: 'Cinghiali', latin: 'Sus scrofa', life: 2600, speed: 4.6, sense: 24, flies: false },
  pettirosso: { name: 'Pettirosso', plural: 'Pettirossi', latin: 'Erithacus rubecula', life: 1300, speed: 10, sense: 30, flies: true },
  cuculo: { name: 'Cuculo', plural: 'Cuculi', latin: 'Cuculus canorus', life: 2300, speed: 12, sense: 40, flies: true },
  vespa: { name: 'Calabrone asiatico', plural: 'Calabroni asiatici', latin: 'Vespa velutina', life: 200, speed: 7.6, sense: 30, flies: true },
};

export type Layer = 'farfalla' | 'coccinella' | 'ragno' | 'rana' | 'cinciallegra' | 'allocco' | 'corvo' | 'picchio' | 'rondine' | 'cicogna' | 'lucertola' | 'biscia' | 'scardola' | 'trota' | 'luccio' | 'libellula' | 'effimera' | 'gerride' | 'cavalletta' | 'aquila' | 'gruccione' | 'pettirosso' | 'cuculo';

/** Le uova: quante per deposizione, quanto impiegano a schiudersi, chi ne esce. */
export const EGGS: Record<Layer, { name: string; clutch: [number, number]; time: number; hatch: Kind; half: number; cap?: number }> = {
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
  scardola: { name: 'Uova di scardola', clutch: [10, 16], time: 14, hatch: 'scardola', half: 12, cap: 150 },
  trota: { name: 'Uova di trota', clutch: [7, 11], time: 46, hatch: 'trota', half: 5, cap: 70 },
  luccio: { name: 'Uova di luccio', clutch: [6, 10], time: 20, hatch: 'luccio', half: 1.5, cap: 8 },
  libellula: { name: 'Uova di libellula', clutch: [8, 13], time: 22, hatch: 'ninfa', half: 8, cap: 135 },
  effimera: { name: 'Uova di effimera', clutch: [18, 28], time: 24, hatch: 'larvetta', half: 26, cap: 445 },
  gerride: { name: 'Uova di gerride', clutch: [6, 10], time: 16, hatch: 'gerride', half: 8, cap: 110 },
  cavalletta: { name: 'Uova di cavalletta', clutch: [7, 12], time: 60, hatch: 'cavalletta', half: 9, cap: 330 },
  aquila: { name: 'Uova di aquila', clutch: [1, 3], time: 34, hatch: 'aquila', half: 0 },
  gruccione: { name: 'Uova di gruccione', clutch: [4, 6], time: 20, hatch: 'gruccione', half: 0 },
  pettirosso: { name: 'Uova di pettirosso', clutch: [4, 7], time: 19, hatch: 'pettirosso', half: 0 },
  // Il cuculo si sviluppa in fretta: deve nascere prima degli altri.
  cuculo: { name: 'Uovo di cuculo', clutch: [1, 1], time: 13, hatch: 'cuculo', half: 0 },
};

/**
 * Quanto è grande ogni vertebrato rispetto alle misure con cui sono disegnate le tane e i corpi: piccoli abbastanza perché un albero
 * resti un albero e il prato sembri vasto. Chi è minuto si riduce di più, ma non tanto da perdersi tra i fili d'erba.
 */
export const TAGLIA: Record<Beast, number> = {
  orso: 0.62, lupo: 0.66, capriolo: 0.62, camoscio: 0.66, cinghiale: 0.68, volpe: 0.58, lepre: 0.56, marmotta: 0.72, riccio: 0.72, topo: 0.66, scoiattolo: 0.64,
  aquila: 0.72, cicogna: 0.62, allocco: 0.6, corvo: 0.64, cuculo: 0.55, gruccione: 0.55, picchio: 0.58, cinciallegra: 0.55, pettirosso: 0.56, rondine: 0.58, pipistrello: 0.62,
  lucertola: 0.65, biscia: 0.62, vipera: 0.66,
};
const FIGURA: Record<Beast, number> = {
  cinciallegra: 5.6, topo: 5.4, lepre: 11, riccio: 7, volpe: 17, allocco: 9,
  capriolo: 21, lupo: 20, orso: 27, corvo: 8, picchio: 5.6, rondine: 5.6, cicogna: 15, lucertola: 3.4, biscia: 6,
  pipistrello: 4.6, camoscio: 18, marmotta: 7, aquila: 14, gruccione: 7, vipera: 5, scoiattolo: 7.4,
  cinghiale: 20, pettirosso: 4.8, cuculo: 8,
};
/** Lato del riquadro in cui sta un adulto, in unità di mondo. */
export const SIZE = Object.fromEntries(Object.entries(FIGURA).map(([k, v]) => [k, v * TAGLIA[k as Beast]])) as Record<Beast, number>;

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
  cinciallegra: { article: 'una cinciallegra', walk: 11, run: 14, life: 1300, drain: 130, wean: 45, adult: 150, gestation: 6, litter: [0, 0], breeds: [0.02, 0.36], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.1, cap: 54, gap: 26, range: 420, sight: 42, meal: 0.3, scraps: 0.032, birthNote: 'In un cavo del tronco la cinciallegra cova le sue uova.', fledge: 'Primi voli: i pulcini di cinciallegra lasciano il nido.' },
  topo: { article: 'un topo selvatico', walk: 4, run: 10, life: 520, drain: 190, wean: 32, adult: 80, gestation: 14, litter: [3, 6], breeds: [0.02, 0.62], night: true, bird: false, sleeps: null, migrates: false, carries: false, mass: 0.1, cap: 110, gap: 13, range: 70, sight: 12, meal: 0.3, scraps: 0, birthNote: 'Sotto terra è nata una cucciolata di topi selvatici.', fledge: 'I giovani topi escono per la prima volta dalla tana.' },
  lepre: { article: 'una lepre', walk: 5, run: 17, life: 1700, drain: 260, wean: 38, adult: 170, gestation: 22, litter: [2, 4], breeds: [0.96, 0.5], night: true, bird: false, sleeps: null, migrates: false, carries: false, mass: 1, cap: 46, gap: 32, range: 240, sight: 20, meal: 0.3, scraps: 0, birthNote: 'I leprotti sono nati immobili nell’erba: la madre torna solo per allattarli.', fledge: 'I leprotti lasciano il covo.' },
  riccio: { article: 'un riccio', walk: 3.6, run: 4, life: 1900, drain: 230, wean: 45, adult: 220, gestation: 24, litter: [3, 5], breeds: [0.1, 0.42], night: true, bird: false, sleeps: [0.73, 0.03], migrates: false, carries: false, mass: 0.6, cap: 28, gap: 34, range: 400, sight: 8, meal: 0.3, scraps: 0, birthNote: 'Sotto un mucchio di foglie sono nati i piccoli del riccio.', fledge: 'I giovani ricci seguono la madre nella notte.' },
  volpe: { article: 'una volpe', walk: 5.5, run: 18, life: 2400, drain: 330, wean: 75, adult: 260, gestation: 26, litter: [2, 5], breeds: [0.88, 0.2], night: true, bird: false, sleeps: null, migrates: false, carries: true, mass: 1.6, cap: 12, gap: 90, range: 480, sight: 44, meal: 0.45, scraps: 0.006, birthNote: 'Tra le radici, nella tana, sono nati i volpacchiotti.', fledge: 'I volpacchiotti escono a giocare davanti alla tana.' },
  allocco: { article: 'un allocco', walk: 11, run: 20, life: 3000, drain: 320, wean: 70, adult: 260, gestation: 10, litter: [0, 0], breeds: [0.92, 0.22], night: true, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.4, cap: 12, gap: 80, range: 480, sight: 60, meal: 0.45, scraps: 0.005, birthNote: 'L’allocco ha deposto nel cavo di un vecchio albero.', fledge: 'I giovani allocchi provano le ali tra i rami.' },
  capriolo: { article: 'un capriolo', walk: 5.5, run: 19, life: 2600, drain: 300, wean: 45, adult: 260, gestation: 34, litter: [1, 3], breeds: [0.94, 0.34], night: false, bird: false, sleeps: null, migrates: false, carries: false, mass: 5, cap: 34, gap: 34, range: 480, sight: 26, meal: 0.3, scraps: 0, birthNote: 'Nel folto è nato un capriolo: il manto a macchie lo nasconde tra le ombre.', fledge: 'I piccoli caprioli seguono la madre fuori dal bosco.' },
  lupo: { article: 'un lupo', walk: 6, run: 19.6, life: 3000, drain: 400, wean: 80, adult: 300, gestation: 28, litter: [2, 4], breeds: [0.86, 0.14], night: true, bird: false, sleeps: null, migrates: false, carries: true, mass: 4, cap: 12, gap: 200, range: 1300, sight: 60, meal: 0.45, scraps: 0.002, birthNote: 'Nella tana del branco sono nati i lupacchiotti: li nutriranno tutti.', fledge: 'I lupacchiotti escono dalla tana e seguono il branco.' },
  orso: { article: 'un orso', walk: 4.5, run: 13.5, life: 3800, drain: 460, wean: 112, adult: 420, gestation: 60, litter: [1, 3], breeds: [0.1, 0.42], night: false, bird: false, sleeps: [0.77, 0.02], migrates: false, carries: false, mass: 8, cap: 6, gap: 150, range: 1300, sight: 40, meal: 0.4, scraps: 0, birthNote: 'Nel sonno dell’inverno l’orsa ha partorito: i cuccioli succhiano il latte mentre lei dorme.', fledge: 'Gli orsacchiotti escono dalla tana dietro la madre.' },
  corvo: { article: 'un corvo', walk: 11, run: 14, life: 3000, drain: 260, wean: 60, adult: 240, gestation: 8, litter: [0, 0], breeds: [0.95, 0.24], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.4, cap: 16, gap: 60, range: 480, sight: 60, meal: 0.4, scraps: 0.017, birthNote: 'Tra i rami più alti il corvo cova in un nido di stecchi.', fledge: 'I giovani corvi lasciano il nido, già rumorosi.' },
  picchio: { article: 'un picchio', walk: 10, run: 13, life: 1800, drain: 170, wean: 45, adult: 180, gestation: 7, litter: [0, 0], breeds: [0.03, 0.32], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.1, cap: 22, gap: 45, range: 480, sight: 24, meal: 0.3, scraps: 0.022, birthNote: 'Il picchio cova nel cavo che ha scavato in un vecchio tronco.', fledge: 'I giovani picchi si affacciano dal cavo e volano via.' },
  rondine: { article: 'una rondine', walk: 13, run: 17, life: 1900, drain: 130, wean: 45, adult: 160, gestation: 6, litter: [0, 0], breeds: [0.06, 0.36], night: false, bird: true, sleeps: null, migrates: true, carries: true, mass: 0.1, cap: 56, gap: 5.5, range: 300, sight: 30, meal: 0.25, scraps: 0.028, birthNote: 'Nella sponda dello stagno le rondini covano in fondo ai loro cunicoli.', fledge: 'Le giovani rondini lasciano la sponda e imparano a cacciare in volo.' },
  cicogna: { article: 'una cicogna', walk: 5, run: 12, life: 3800, drain: 300, wean: 70, adult: 300, gestation: 8, litter: [0, 0], breeds: [0.05, 0.24], night: false, bird: true, sleeps: null, migrates: true, carries: true, mass: 1.2, cap: 9, gap: 70, range: 600, sight: 34, meal: 0.4, scraps: 0.012, birthNote: 'In cima all’albero più alto la cicogna ha deposto le uova.', fledge: 'I cicognini provano le ali sull’orlo del nido.' },
  lucertola: { article: 'una lucertola', walk: 3, run: 8, life: 1500, drain: 280, wean: 0, adult: 150, gestation: 14, litter: [0, 0], breeds: [0.08, 0.4], night: false, bird: false, sleeps: [0.7, 0.05], migrates: false, carries: false, mass: 0.05, cap: 90, gap: 8, range: 80, sight: 9, meal: 0.3, scraps: 0.012, birthNote: 'Una lucertola ha sepolto le uova nella terra tiepida, e se n’è andata.', fledge: '' },
  biscia: { article: 'una biscia', walk: 3, run: 6.4, life: 2100, drain: 440, wean: 0, adult: 250, gestation: 20, litter: [0, 0], breeds: [0.08, 0.36], night: false, bird: false, sleeps: [0.69, 0.06], migrates: false, carries: false, mass: 0.3, cap: 24, gap: 16, range: 300, sight: 16, meal: 0.45, scraps: 0.0062, birthNote: 'La biscia ha deposto le uova in un mucchio di foglie che marcisce: il calore farà da madre.', fledge: '' },
  pipistrello: { article: 'un pipistrello', walk: 11, run: 14, life: 3400, drain: 170, wean: 42, adult: 230, gestation: 36, litter: [1, 1], breeds: [0.5, 0.72], night: true, bird: false, sleeps: [0.74, 0.04], migrates: false, carries: false, mass: 0.05, cap: 62, gap: 0, range: 190, sight: 16, meal: 0.2, scraps: 0.03, birthNote: 'Nel buio della grotta le femmine di pipistrello hanno partorito, tutte insieme: un solo piccolo ciascuna.', fledge: 'I giovani pipistrelli si staccano dalla volta della grotta e provano a volare.' },
  camoscio: { article: 'un camoscio', walk: 5, run: 18.6, life: 2900, drain: 320, wean: 45, adult: 280, gestation: 170, litter: [1, 2], breeds: [0.62, 0.82], night: false, bird: false, sleeps: null, migrates: false, carries: false, mass: 4, cap: 30, gap: 22, range: 700, sight: 30, meal: 0.3, scraps: 0, birthNote: 'Su una cengia è nato un camoscio: dopo pochi giorni saprà già correre sulle rocce.', fledge: 'I piccoli camosci seguono la madre sulle pareti.' },
  marmotta: { article: 'una marmotta', walk: 3.4, run: 12.5, life: 2600, drain: 280, wean: 40, adult: 220, gestation: 16, litter: [2, 4], breeds: [0.1, 0.26], night: false, bird: false, sleeps: [0.66, 0.08], migrates: false, carries: false, mass: 0.6, cap: 62, gap: 11, range: 60, sight: 16, meal: 0.3, scraps: 0, birthNote: 'In fondo a una galleria sono nati i piccoli della marmotta.', fledge: 'Le giovani marmotte escono sul pascolo e giocano a fare la lotta.' },
  aquila: { article: 'un’aquila', walk: 12, run: 23, life: 4200, drain: 420, wean: 95, adult: 380, gestation: 10, litter: [0, 0], breeds: [0.9, 0.2], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.6, cap: 6, gap: 130, range: 1300, sight: 90, meal: 0.5, scraps: 0.0022, birthNote: 'Su una parete a picco l’aquila cova: dal nido vede tutta la valle.', fledge: 'L’aquilotto si è lanciato dalla parete: le ali lo reggono.' },
  gruccione: { article: 'un gruccione', walk: 12, run: 16, life: 1900, drain: 150, wean: 45, adult: 160, gestation: 6, litter: [0, 0], breeds: [0.08, 0.36], night: false, bird: true, sleeps: null, migrates: true, carries: true, mass: 0.1, cap: 34, gap: 5.5, range: 420, sight: 34, meal: 0.3, scraps: 0.02, birthNote: 'Nella terra arida i gruccioni hanno scavato lunghi cunicoli e covano al buio.', fledge: 'I giovani gruccioni escono dai cunicoli, già vestiti di tutti i colori.' },
  vipera: { article: 'una vipera', walk: 2.2, run: 5.6, life: 2600, drain: 560, wean: 0, adult: 260, gestation: 60, litter: [3, 7], breeds: [0.08, 0.3], night: false, bird: false, sleeps: [0.69, 0.07], migrates: false, carries: false, mass: 0.2, cap: 24, gap: 20, range: 260, sight: 12, meal: 0.5, scraps: 0.0036, birthNote: 'La vipera non depone uova: ha partorito piccoli già pronti, che subito si sono dispersi tra i sassi.', fledge: '' },
  scoiattolo: { article: 'uno scoiattolo', walk: 5, run: 13.5, life: 1500, drain: 210, wean: 40, adult: 130, gestation: 16, litter: [2, 4], breeds: [0.96, 0.42], night: false, bird: false, sleeps: null, migrates: false, carries: false, mass: 0.1, cap: 42, gap: 24, range: 300, sight: 14, meal: 0.3, scraps: 0.02, birthNote: 'In un nido di rametti, alto tra i rami, sono nati gli scoiattoli.', fledge: 'I giovani scoiattoli imparano a saltare da un ramo all’altro.' },
  cinghiale: { article: 'un cinghiale', walk: 4.4, run: 17.4, life: 2600, drain: 300, wean: 42, adult: 230, gestation: 60, litter: [3, 6], breeds: [0.62, 0.86], night: true, bird: false, sleeps: null, migrates: false, carries: false, mass: 4.5, cap: 16, gap: 60, range: 900, sight: 18, meal: 0.3, scraps: 0, birthNote: 'In una lestra di rami e foglie sono nati i cinghialetti, a strisce come i semi di girasole.', fledge: 'I cinghialetti a strisce seguono la madre in fila.' },
  pettirosso: { article: 'un pettirosso', walk: 10, run: 13, life: 1300, drain: 135, wean: 44, adult: 150, gestation: 6, litter: [0, 0], breeds: [0.02, 0.36], night: false, bird: true, sleeps: null, migrates: false, carries: true, mass: 0.05, cap: 42, gap: 34, range: 420, sight: 24, meal: 0.3, scraps: 0.031, birthNote: 'Tra le radici muschiose il pettirosso cova uova color crema.', fledge: 'I giovani pettirossi lasciano il nido: il petto è ancora marrone.' },
  cuculo: { article: 'un cuculo', walk: 12, run: 16, life: 2300, drain: 230, wean: 50, adult: 200, gestation: 5, litter: [0, 0], breeds: [0.07, 0.34], night: false, bird: true, sleeps: null, migrates: true, carries: false, mass: 0.1, cap: 8, gap: 60, range: 900, sight: 40, meal: 0.3, scraps: 0.033, birthNote: '', fledge: 'Il giovane cuculo lascia il nido che non era suo. Nessuno gli ha insegnato la strada, ma a fine estate partirà da solo per l’Africa.' },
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
  /** Scarto dalla temperatura di pianura che sopporta, in gradi. */
  climate: [number, number];
  /** Scarto a cui è abituata. */
  home: number;
  /** Centro e semiampiezza della fioritura, in frazione d'anno (0 = inizio primavera). */
  bloom: [number, number];
  /** Sboccia quando le giornate si accorciano, caldo o freddo che sia. */
  byDay?: boolean;
}

export const FLOWERS: readonly FlowerInfo[] = [
  { name: 'Papavero', latin: 'Papaver rhoeas', hue: 0.01, sat: 0.82, light: 0.52, height: 5.0, head: 2.5, moist: 0.36, climate: [-4, 6], home: 0, bloom: [0.2, 0.17] },
  { name: 'Margherita', latin: 'Leucanthemum vulgare', hue: 0.13, sat: 0.25, light: 0.95, height: 4.4, head: 2.1, moist: 0.5, climate: [-8, 2.5], home: 0, bloom: [0.28, 0.24] },
  { name: 'Fiordaliso', latin: 'Centaurea cyanus', hue: 0.62, sat: 0.72, light: 0.56, height: 5.2, head: 2.0, moist: 0.42, climate: [-5, 4], home: 0, bloom: [0.36, 0.2] },
  { name: 'Trifoglio', latin: 'Trifolium pratense', hue: 0.9, sat: 0.55, light: 0.66, height: 2.9, head: 1.6, moist: 0.62, climate: [-8, 2.5], home: 0, bloom: [0.24, 0.24] },
  { name: 'Iris di palude', latin: 'Iris pseudacorus', hue: 0.14, sat: 0.9, light: 0.56, height: 6.4, head: 2.6, moist: 0.86, climate: [-4, 6], home: 0, bloom: [0.16, 0.16] },
  { name: 'Astro settembrino', latin: 'Symphyotrichum novi-belgii', hue: 0.75, sat: 0.5, light: 0.62, height: 4.6, head: 1.9, moist: 0.55, climate: [-6, 3], home: 0, bloom: [0.55, 0.19], byDay: true },
  { name: 'Genziana', latin: 'Gentiana acaulis', hue: 0.64, sat: 0.85, light: 0.48, height: 2.6, head: 2.2, moist: 0.5, climate: [-16, -4], home: -8, bloom: [0.36, 0.17] },
  { name: 'Lavanda', latin: 'Lavandula angustifolia', hue: 0.73, sat: 0.55, light: 0.62, height: 4.8, head: 2.8, moist: 0.16, climate: [1.2, 6], home: 2, bloom: [0.36, 0.2] },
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

/** Ciò che si porta a casa per costruirla. */
export type Materia = 'stecchi' | 'rami' | 'foglie' | 'muschio' | 'fieno' | 'piume';
/** Ciò che si può tenere in bocca: una preda, un pezzo di carne, un carico, un piccolo. */
export type Boccone = Materia | 'carne' | `piccolo_${Beast}` | '';
export const MATERIE: readonly Materia[] = ['stecchi', 'rami', 'foglie', 'muschio', 'fieno', 'piume'];
const TUTTE = new Set<string>(MATERIE);
export const materia = (b: string): b is Materia => TUTTE.has(b);
export const inBraccio = (b: string): boolean => b.startsWith('piccolo_');
