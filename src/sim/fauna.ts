import { EGGS, ANIMALS, SIZE, VERT, type Beast, type Kind } from './species.ts';
import { girth, isFish } from './pesci.ts';
import { DT, H, SINGERS, W, YEAR, dist, hidden, hueDist, mature, type Animal, type Corpse, type Plant, type Tree, type World } from './world.ts';
import { ASPETTA, NONFUGGE, PENSA, cervello, decideFuga, fiatone, immagina, impara, percepisce, progetta, respiro, scoperto, sente, brucia, type Attesa, type Compagno } from './cervello.ts';
import { Golosi, SCEGLIE, type Fonte } from './cervelli/volpe-orso.ts';
import { RAPACI, rapace } from './cervelli/rapaci.ts';
import { BECCHI, Becchi } from './cervelli/corvo-cicogna-picchio.ts';
import { UNGULATI, pensa } from './cervelli/ungulati.ts';
import { CREEP, FREEZES, HIDING, STILL, WIND } from './paura.ts';
import { BERRY } from './frutti.ts';
import { AZZANNA, ACCERCHIA, Lotta, assalito, braccio, grossa } from './lotta.ts';
import { compie, limite, preso, sosta, vuole } from './istinto.ts';
import { Casa, SOTTOTERRA, TRASLOCO, inCantiere, nuovaCasa, pronta, zoneLegna, type Den } from './casa.ts';
import { RAZZIA, Razzie } from './razzia.ts';
import { vivo, type Fatto, type Impegno, type Ricordo } from './mente.ts';

export type { Den } from './casa.ts';

const BEASTS = new Set<string>(Object.keys(VERT));
export const isBeast = (a: Animal): a is Animal & { kind: Beast } => BEASTS.has(a.kind);
/** Nutrito dai genitori, non esce ancora. */
export const dependent = (a: Animal): boolean => isBeast(a) && a.age < VERT[a.kind].wean;

/** Quanti ne porta in più il mondo grande: per i più numerosi e visibili poco, così la terra non sembra affollata; ai rari serve tutto. */
const WIDER: Partial<Record<Beast, number>> = { cinciallegra: 1.35, topo: 1.35, lepre: 1.15, capriolo: 1.1, camoscio: 1.2, marmotta: 1.2, scoiattolo: 1.1, pettirosso: 1.35, rondine: 1.2, pipistrello: 1.2, gruccione: 1.25, lucertola: 1.1, biscia: 1.25, riccio: 1.35, picchio: 1.4, vipera: 1.4, corvo: 1.3 };
/** Nella mappa ancora più grande, al contrario, gli animali sono pochi: incontrarne uno deve essere un incontro. */
const RADI: Partial<Record<Beast, number>> = { capriolo: 0.85, lepre: 0.8, camoscio: 0.85, cinghiale: 1, lupo: 1.1, volpe: 1, orso: 1.2, topo: 0.95, riccio: 0.95, marmotta: 0.9, scoiattolo: 0.9, lucertola: 0.8, cinciallegra: 1, pettirosso: 1, rondine: 0.9, pipistrello: 0.9, gruccione: 1, biscia: 1.05, corvo: 1 };
/** Quanto consumano sulla mappa più grande quelli che per mangiare devono fare molta strada. */
const RADO: Partial<Record<Beast, number>> = { volpe: 0.6, cinghiale: 0.68, lupo: 0.8 };
const quanti = (kind: Beast, scale: number): number => (scale > 3 ? (RADI[kind] ?? 1.25) : scale > 1 ? (WIDER[kind] ?? 1.5) : 1);

const inWindow = (t: number, [from, to]: [number, number]): boolean => (from < to ? t >= from && t <= to : t >= from || t <= to);
const SLEEP = /^(dorme|cova|riposa)/;

const HOME: Record<Beast, { inside: string; back: string; sleep: string }> = {
  cinciallegra: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme nel cavo di un albero' },
  topo: { inside: 'nella tana', back: 'corre alla tana', sleep: 'dorme nella tana' },
  lepre: { inside: 'nel covo', back: 'torna al covo', sleep: 'riposa nel covo' },
  riccio: { inside: 'sotto le foglie', back: 'torna al suo mucchio di foglie', sleep: 'dorme sotto le foglie' },
  volpe: { inside: 'nella tana', back: 'torna alla tana', sleep: 'dorme nella tana' },
  allocco: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme su un ramo' },
  capriolo: { inside: 'accucciato nel folto', back: 'torna nel folto', sleep: 'dorme nel folto' },
  lupo: { inside: 'nella tana', back: 'torna alla tana del branco', sleep: 'dorme nella tana' },
  orso: { inside: 'nella tana', back: 'torna alla tana', sleep: 'dorme nella tana' },
  corvo: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme su un ramo alto' },
  picchio: { inside: 'nel nido', back: 'torna al suo cavo', sleep: 'dorme nel cavo di un albero' },
  rondine: { inside: 'nel nido', back: 'torna al cunicolo nella riva', sleep: 'dorme in fondo al cunicolo' },
  cicogna: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme sul nido' },
  lucertola: { inside: 'sotto un sasso', back: 'corre al suo sasso', sleep: 'dorme sotto un sasso' },
  biscia: { inside: 'in un buco tra le radici', back: 'torna al suo buco', sleep: 'dorme tra le radici' },
  pipistrello: { inside: 'appeso nella grotta', back: 'torna alla grotta', sleep: 'dorme a testa in giù nella grotta' },
  camoscio: { inside: 'accucciato tra le rocce', back: 'risale verso le rocce', sleep: 'riposa su una cengia' },
  marmotta: { inside: 'nella tana', back: 'corre alla tana', sleep: 'dorme nella tana' },
  aquila: { inside: 'nel nido', back: 'torna alla parete', sleep: 'dorme sulla parete' },
  gruccione: { inside: 'nel nido', back: 'torna al cunicolo', sleep: 'dorme in fondo al cunicolo' },
  vipera: { inside: 'in una crepa tra i sassi', back: 'torna tra i suoi sassi', sleep: 'dorme tra i sassi' },
  scoiattolo: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme nel nido di rametti' },
  cinghiale: { inside: 'nella lestra', back: 'torna alla lestra', sleep: 'dorme nel folto' },
  pettirosso: { inside: 'nel nido', back: 'torna al nido', sleep: 'dorme in un cespuglio' },
  cuculo: { inside: 'nel nido', back: 'vola verso il bosco', sleep: 'dorme tra le foglie' },
};

/** Quanti ce ne sono quando il prato si sveglia. */
const START: Record<Beast, number> = { cinciallegra: 34, topo: 84, lepre: 30, riccio: 20, volpe: 9, allocco: 9, capriolo: 24, lupo: 6, orso: 4, corvo: 10, picchio: 14, rondine: 32, cicogna: 8, lucertola: 54, biscia: 18, pipistrello: 46, camoscio: 22, marmotta: 40, aquila: 5, gruccione: 22, vipera: 18, scoiattolo: 34, cinghiale: 9, pettirosso: 24, cuculo: 5 };
/** Chi è arrivato dopo gli altri: mancano nei prati salvati prima. */
export const NEWCOMERS: Beast[] = ['pipistrello', 'camoscio', 'marmotta', 'aquila', 'gruccione', 'vipera', 'scoiattolo'];

/** Gli ultimi arrivati: cinghiale, pettirosso e cuculo. */
export const LATECOMERS: Beast[] = ['cinghiale', 'pettirosso', 'cuculo'];
/** Chi si tiene d'occhio e si sposta insieme. Il capriolo solo d'inverno. */
const HERD = new Set<Beast>(['camoscio', 'cinghiale', 'capriolo']);
/** Quanto spazio vuole intorno a sé chi bruca o riposa. Nei branchi poco, i solitari di più. */
const SPACE: Partial<Record<Beast, number>> = { lepre: 17, topo: 7, riccio: 15, volpe: 18, capriolo: 13, camoscio: 8, marmotta: 5, cinghiale: 8, lupo: 7, orso: 30, lucertola: 6, vipera: 9, biscia: 9, cicogna: 12 };
/** Chi riconosce i suoi: li saluta, li cerca quando mancano, si ferma dove sono morti. */
const SOCIAL = new Set<Beast>(['lupo', 'corvo', 'marmotta', 'cinghiale', 'camoscio', 'capriolo', 'volpe', 'orso']);
/** I piccoli che, usciti dalla tana, seguono la madre e imparano da lei. */
const FOLLOW = new Set<Beast>(['lupo', 'volpe', 'orso', 'cinghiale', 'capriolo', 'camoscio', 'riccio', 'marmotta']);
/** Chi nasconde scorte e le ritrova a memoria. */
const HOARD = new Set<Beast>(['topo', 'scoiattolo']);
/** Chi da giovane impara giocando. */
const PLAYS = new Set<Beast>(['volpe', 'lupo', 'orso', 'marmotta', 'scoiattolo', 'capriolo', 'cinghiale', 'camoscio']);
/** I maschi che si battono per le femmine, e come. */
const DUELS: Partial<Record<Beast, string>> = { capriolo: 'si scontra a testa bassa', camoscio: 'si batte sul ghiaione', cinghiale: 'si batte zanna contro zanna', lepre: 'fa a pugni' };
/** Nei nidi di chi depone il cuculo. */
const HOSTS = new Set<Beast>(['pettirosso', 'cinciallegra']);

/** Chi fa scappare chi, e da che distanza. Con `sly` solo chi è già stato puntato se ne accorge. */
export const FOES: Partial<Record<Beast, { near: number; of: Beast[]; sly: Beast[] }>> = {
  topo: { near: 6.5, of: ['volpe', 'cicogna'], sly: ['allocco', 'biscia', 'corvo', 'vipera'] },
  lepre: { near: 13, of: ['volpe', 'lupo'], sly: ['aquila'] },
  capriolo: { near: 19, of: ['lupo'], sly: [] },
  volpe: { near: 15, of: ['lupo'], sly: ['aquila'] },
  lucertola: { near: 4, of: ['cicogna', 'volpe'], sly: ['biscia', 'corvo', 'vipera'] },
  biscia: { near: 6, of: ['cicogna'], sly: ['corvo'] },
  camoscio: { near: 20, of: ['lupo'], sly: ['aquila'] },
  marmotta: { near: 15, of: ['aquila', 'volpe', 'lupo'], sly: [] },
  vipera: { near: 5, of: ['cicogna'], sly: ['aquila', 'corvo'] },
  scoiattolo: { near: 7, of: ['volpe'], sly: ['aquila'] },
  cinghiale: { near: 14, of: ['lupo'], sly: [] },
  // L'orso non scappa: si volta e li affronta, se sono venuti per lui.
  orso: { near: 16, of: [], sly: ['lupo'] },
};
/** Chi non sopporta di avere vicino chi, anche quando quello non sta cacciando: ci nasce, non lo impara. Di giorno in giorno gli gira al largo. */
const DREADS: Partial<Record<Beast, Set<Beast>>> = {
  capriolo: new Set(['lupo', 'orso']),
  camoscio: new Set(['lupo', 'orso']),
  cinghiale: new Set(['lupo', 'orso']),
  lepre: new Set(['volpe', 'lupo', 'orso']),
  volpe: new Set(['lupo', 'orso']),
};
const FEARED = new Set<Beast>(['lupo', 'orso', 'volpe']);
/** Fin dove arriva quel disagio, rispetto alla distanza a cui si scappa. */
const LARGO = 2.3;
/** Chi ha occhi buoni e vede un lupo o una volpe venire proprio verso di sé non aspetta: scappa da molto più lontano. */
const VEDETTE = new Set<Beast>(['capriolo', 'camoscio', 'cinghiale', 'lepre', 'marmotta', 'volpe']);
const PUNTATO = 2.6;
/** Una volta in corsa non si ferma finché chi lo insegue non è lontano davvero. */
const INSEGUITO = 4;
/**
 * L'agguato. `lontano`: oltre, la preda non si allarma e ci si avvicina al trotto. `scatto`: da qui in giù, se non c'è
 * più niente dietro cui stare, si parte di corsa. `addosso`: fin dove si può strisciare, se si è coperti.
 */
const AGGUATO: Partial<Record<Beast, { lontano: number; scatto: number; addosso: number }>> = {
  lupo: { lontano: 120, scatto: 55, addosso: 17 },
  volpe: { lontano: 75, scatto: 28, addosso: 10 },
};
/** Chi beve, e quanto spesso. Agli altri, topi e rettili, basta l'acqua che c'è nel cibo. */
interface Sete {
  /** Secondi perché chi è sazio d'acqua diventi assetato, al fresco e a riposo. */
  ritmo: number;
  /** Quanta acqua ricava dall'erba, dalle foglie bagnate, dalla rugiada: 0..1. */
  succo: number;
  /** Quanto dura una bevuta, in secondi. */
  sorso: number;
}
const SETE: Partial<Record<Beast, Sete>> = {
  capriolo: { ritmo: 190, succo: 0.35, sorso: 5 },
  camoscio: { ritmo: 360, succo: 0.8, sorso: 4.5 },
  cinghiale: { ritmo: 230, succo: 0.1, sorso: 6 },
  lupo: { ritmo: 230, succo: 0, sorso: 5 },
  volpe: { ritmo: 260, succo: 0.05, sorso: 4 },
  orso: { ritmo: 250, succo: 0.1, sorso: 6 },
  lepre: { ritmo: 300, succo: 0.6, sorso: 3.5 },
  marmotta: { ritmo: 330, succo: 0.8, sorso: 3 },
  riccio: { ritmo: 340, succo: 0.25, sorso: 4 },
  scoiattolo: { ritmo: 320, succo: 0.3, sorso: 3 },
  cinciallegra: { ritmo: 270, succo: 0.4, sorso: 2 },
  pettirosso: { ritmo: 270, succo: 0.4, sorso: 2 },
  picchio: { ritmo: 300, succo: 0.3, sorso: 2.5 },
  corvo: { ritmo: 200, succo: 0.1, sorso: 3 },
  cicogna: { ritmo: 260, succo: 0, sorso: 4 },
  aquila: { ritmo: 340, succo: 0, sorso: 4 },
  allocco: { ritmo: 420, succo: 0.1, sorso: 3 },
  rondine: { ritmo: 130, succo: 0, sorso: 0.8 },
};
/** Se una specie conosce la sete. */
export const haSete = (kind: Kind): boolean => kind in SETE;
const TO_WATER = 'va a bere';
const SIPS = 'beve';
const SKIMS = 'beve in volo';
/** Cosa sta facendo chi trova acqua nel cibo. */
const JUICY = /^(bruca|mangia (more|mirtilli|cinorrodi|bacche))/;
/** Chi preferisce una grotta alle radici di un albero. */
const CAVERS = new Set<Beast>(['orso', 'lupo', 'volpe']);
/** Più di quanto chiunque possa spostarsi in un passo. */
const LEAP = 40;
/** Dell'orso nessuno è la preda abituale, ma chi lo vede arrivare deve accorgersene. */
const HUNTERS = new Set<Beast>(['orso', ...Object.values(FOES).flatMap((f) => [...f.of, ...f.sly])]);
/** Chi deve guardarsi da ogni cacciatore. */
const PREYS = new Map([...HUNTERS].map((h) => [h as string, (Object.keys(FOES) as Beast[]).filter((k) => FOES[k]!.of.includes(h) || FOES[k]!.sly.includes(h))]));
/** Davanti a una carcassa mangia prima il più grosso. */
const RANK: Partial<Record<Beast, number>> = { orso: 3, lupo: 2, aquila: 1.5, volpe: 1, corvo: 0 };
const REPTILE = new Set<Beast>(['lucertola', 'biscia', 'vipera']);
/** I viaggiatori: chi parte, chi torna, chi si perde. */
const VOYAGE: Partial<Record<Beast, { off: string; lost: string; back: (name: string) => string }>> = {
  rondine: { off: 'Le rondini partono: passeranno l’inverno in Africa, dove gli insetti volano ancora.', lost: 'la rondine', back: (n) => `È tornata la prima rondine: ${n}. Ha attraversato il Sahara per ritrovare la sua riva.` },
  cicogna: { off: 'Le cicogne salgono in cerchio nell’aria calda e prendono la via dell’Africa.', lost: 'la cicogna', back: (n) => `La cicogna ${n} è tornata dall’Africa al suo nido.` },
  cuculo: { off: 'I cuculi sono partiti per l’Africa, di notte e da soli. I giovani non hanno mai visto la strada.', lost: 'il cuculo', back: (n) => `Cu-cù! ${n} è tornato: i pettirossi farebbero bene a contare le uova.` },
  gruccione: { off: 'I gruccioni si chiamano alti nel cielo e partono: li aspetta la savana.', lost: 'il gruccione', back: (n) => `I gruccioni sono tornati: ${n} è già davanti al suo cunicolo, nella terra arida.` },
};

/** Probabilità di prendere una preda raggiunta. */
export const CATCH: Partial<Record<Animal['kind'], number>> = { lepre: 0.45, topo: 0.6, farfalla: 0.65, capriolo: 0.3, lucertola: 0.55, biscia: 0.6, rana: 0.5, scardola: 0.45, trota: 0.35, luccio: 0.25, libellula: 0.3, effimera: 0.8, marmotta: 0.42, camoscio: 0.28, scoiattolo: 0.4, vipera: 0.5, pipistrello: 0.35, cavalletta: 0.6, cinghiale: 0.26, orso: 0.05, volpe: 0.35, riccio: 0.5, cicogna: 0.2, corvo: 0.15 };
const LABEL: Partial<Record<Beast, string>> = {
  volpe: 'scatta', lupo: 'insegue con il branco', allocco: 'piomba in silenzio', rondine: 'caccia in volo', cicogna: 'affonda il becco', biscia: 'scivola verso una preda', lucertola: 'scatta su un insetto', corvo: 'plana su una preda',
  pipistrello: 'insegue l’eco di una preda', aquila: 'scende in picchiata', gruccione: 'caccia in volo', vipera: 'scatta e morde',
};
const SEEK: Partial<Record<Beast, string>> = {
  volpe: 'segue una traccia', lupo: 'segue una traccia', cicogna: 'passeggia in cerca di rane e pesci', biscia: 'esplora la riva', lucertola: 'va a caccia di insetti',
  vipera: 'striscia tra i sassi',
};
const PERCH: Partial<Record<Beast, string>> = { allocco: 'ascolta il buio', cinciallegra: 'cerca insetti tra i rami', picchio: 'cerca larve sotto la corteccia', corvo: 'scruta il prato dall’alto', gruccione: 'sta di vedetta su un ramo', pettirosso: 'cerca vermi tra le foglie', cuculo: 'cerca bruchi pelosi', scoiattolo: 'sgranocchia una pigna' };
const IDLE: Partial<Record<Beast, string>> = {
  lepre: 'drizza le orecchie', volpe: 'annusa l’aria', capriolo: 'alza la testa e ascolta', lupo: 'annusa l’aria', orso: 'si gratta contro un tronco', cicogna: 'sta ferma su una zampa', lucertola: 'prende il sole', biscia: 'prende il sole',
  camoscio: 'scruta la valle da una roccia', marmotta: 'fa la sentinella', vipera: 'prende il sole', cinghiale: 'si gratta contro un tronco',
};

/** Quanto sta davanti alla tana chi ne ha una con un cumulo o un lastrone sopra. */
const DAVANTI: Partial<Record<Beast, number>> = { lupo: 9, volpe: 7, orso: 11 };
const FANGO = 'si rotola nel fango';
/** Combattuto tra fame e paura. */
const INCERTO = 'si gratta: ha fame, ma ha ancora paura';
/** Ciò che ognuno fa per sé quando è tranquillo. */
const ABITUDINI: Partial<Record<Beast, string[]>> = {
  lupo: ['si gratta dietro l’orecchio', 'si stira e sbadiglia', 'si lecca il pelo'],
  volpe: ['si gratta dietro l’orecchio', 'si stira e sbadiglia', 'si lecca il pelo'],
  capriolo: ['si lecca il fianco', 'si gratta dietro l’orecchio'],
  camoscio: ['si lecca il fianco', 'si gratta dietro l’orecchio'],
  lepre: ['si lava il muso', 'si stira e sbadiglia', 'si gratta dietro l’orecchio'],
  marmotta: ['si lava il muso', 'si stira e sbadiglia'],
  topo: ['si lava il muso', 'si lava il muso'],
  riccio: ['si gratta dietro l’orecchio'],
  cinghiale: [FANGO, 'si stira e sbadiglia'],
  orso: ['si alza in piedi ad annusare', FANGO.replace('nel fango', 'sull’erba'), 'si stira e sbadiglia'],
  cicogna: ['si liscia le penne'],
};

/** Il comportamento dei vertebrati: casa, coppia, piccoli da nutrire, caccia e fuga. */
export class Fauna {
  dens: Den[] = [];
  arrivals = 0;
  outsiders = 0;
  /** Migratori in viaggio: torneranno in primavera. */
  away: Animal[] = [];
  /** Alberi dove un picchio ha scavato: i cavi servono poi ad altri. */
  holes = new Set<number>();
  /** L'ultimo fischio di una marmotta: dove e quando. */
  alarm = { x: 0, y: 0, t: -99 };
  private w: World;
  private denById = new Map<number, Den>();
  private kids = new Map<number, Animal[]>();
  private warm = new Set<number>();
  /** Nidi con un padre in forze: imbocca la femmina che cova. */
  private fathers = new Set<number>();
  private hunters: Animal[] = [];
  /** Morsi, ferite e fughe disperate. */
  readonly lotta = new Lotta();
  /** Costruire, riparare, traslocare; e chi va a prendere i piccoli degli altri. */
  readonly casa: Casa;
  readonly razzie: Razzie;
  /** Volpe e orso scelgono cosa mangiare e come difendersi: vedi cervelli/volpe-orso.ts. */
  readonly golosi: Golosi;
  /** Corvo, cicogna e picchio: vedi cervelli/corvo-cicogna-picchio.ts. */
  readonly becchi: Becchi;
  /** Rami e stecchi caduti, zona per zona, 0..1. */
  legna = new Float32Array(zoneLegna()).fill(1);
  /** Fino a quando chi ha tentato un assalto lascia stare i nidi. */
  tregue = new Map<number, number>();
  /** Lupi, orsi e volpi in giro: chi ne ha paura li tiene d'occhio. */
  feared: Animal[] = [];
  /** Le loro posizioni a inizio passo, una accanto all’altra. */
  private posts = new Float64Array(0);
  /** Per ogni preda, quali cacciatori la riguardano. */
  #chase = new Map<string, number[]>(Object.keys(FOES).map((k) => [k, []]));
  private missing = new Map<string, number>();
  private numbers = new Map<Beast, number>();
  private grown = new Map<Beast, Animal[]>();
  private scarce = new Map<Beast, number>();
  /** La coppia che guida ogni branco: solo loro si riproducono. */
  private chiefs = new Set<number>();
  /** Il cuculo e i nidi degli altri: uova deposte, scoperte e buttate fuori, piccoli involati. */
  cuckoo = { laid: 0, found: 0, raised: 0 };
  /** Duelli tra maschi. */
  duels = 0;
  /** Scontri tra branchi, veglie, saluti: la vita sociale in numeri. */
  clashes = 0;
  vigils = 0;
  greetings = 0;

  constructor(w: World) {
    this.w = w;
    this.casa = new Casa(w);
    this.razzie = new Razzie(w);
    this.golosi = new Golosi(w, {
      carcassa: (a, provide, c) => this.scavenge(a, provide, c),
      scova: (a, cosa) => this.feast(a, cosa),
      caccia: (a, provide) => this.hunt(a, provide),
      scorge: (a) => this.scorge(a),
      fiuta: (a, r) => this.sniff(a, r),
      attesa: (a, b) => this.attesa(a, b),
      pasto: (k) => MEAL[k] ?? 0.2,
      calma: (a) => this.calm(a),
      ripara: (a, folto) => this.recover(a, folto),
      avvisa: (a, foe) => this.warn(a, foe),
    });
    this.becchi = new Becchi(w, {
      carcassa: (a, provide, c) => this.scavenge(a, provide, c),
      caccia: (a, provide) => this.hunt(a, provide),
      cerca: (a, provide) => {
        // Con il timer acceso `hunt` non punta nessuno da sé: a scegliere è il cervello.
        a.target = 0;
        a.timer = 1;
        this.hunt(a, provide);
      },
      segue: (a, capo) => this.tagAlong(a, capo),
      gola: (a, b) => this.appetite(a, b),
      pasto: (k) => MEAL[k] ?? 0.2,
      presa: (k) => CATCH[k] ?? 0.85,
    });
  }
  /** Un piccolo cambia casa. */
  sposta(k: Animal, da: number, a: number): void {
    this.kids.set(da, this.young(da).filter((b) => b !== k));
    this.kids.set(a, [...this.young(a), k]);
  }
  get cacciatori(): readonly Animal[] {
    return this.hunters;
  }

  /** Adulti che il territorio sostiene: il mondo grande ne porta di più, ma non quanto cresce lo spazio. */
  cap(kind: Beast): number {
    // Dopo un autunno di tante ghiande i topi si moltiplicano, dopo uno magro calano.
    const food = kind === 'topo' ? 0.7 + 0.75 * (this.w.yearPhase > 0.6 ? this.w.frutti.mast : this.w.frutti.lastMast) : 1;
    return VERT[kind].cap * quanti(kind, this.w.scale) * food;
  }
  leads(a: Animal): boolean {
    return this.chiefs.has(a.id);
  }
  /** Dove sono in troppi non tutti i maschi trovano un territorio: chi ne resta fuori quell'anno non cerca compagna. */
  private landless(a: Animal & { kind: Beast }): boolean {
    const crowd = -(this.scarce.get(a.kind) ?? 0) * 2;
    return crowd > 0 && ((a.id * 7 + Math.floor(this.w.time / YEAR) * 3) % 20) / 20 < crowd;
  }
  /**
   * Quanto la specie è rara rispetto a quanto il posto ne porterebbe: 0 se sono abbastanza, 1 se stanno sparendo.
   * Chi è raro cerca più lontano e sceglie meno; chi abbonda il contrario. È questo a tenere i numeri attorno a quelli giusti.
   */
  need(kind: Beast): number {
    return Math.max(0, this.scarce.get(kind) ?? 0);
  }
  /** Fin dove uno si spinge per cercare compagnia, prima di sentirsi lontano da casa. */
  range(kind: Beast): number {
    return VERT[kind].range * this.w.scale;
  }
  private gap(kind: Beast): number {
    // Chi vive in colonia resta stretto anche quando lo spazio abbonda.
    return VERT[kind].gap * (VERT[kind].gap > 15 ? 1 + (this.w.scale - 1) * 0.7 : 1);
  }

  den(id: number): Den | undefined {
    return this.denById.get(id);
  }
  /** Dove sono tutti cugini, prima o poi un vagabondo arriva da lontano: basta lui a ridare forza ai geni. */
  private freshBlood(kind: Beast): void {
    const w = this.w;
    const all = this.others(kind);
    if (w.season > 1 || all.length < 2 || (VERT[kind].migrates && w.yearPhase < 0.08) || !w.rng.chance(0.004)) return;
    let sum = 0;
    for (const a of all) sum += a.inbred;
    if (sum / all.length < 0.1) return;
    this.outsiders++;
    const a = this.arrive(kind, w.rng.chance(0.5));
    w.note(`${a.name}, ${VERT[kind].article}, arriva da un altro territorio: porta geni nuovi dove ormai erano tutti parenti.`, 'nascita');
  }

  /** Un posto quasi vuoto attira chi cerca un territorio: se in pochi resistono da mesi, ogni tanto qualcuno si ferma. */
  private wanderer(kind: Beast): void {
    const w = this.w;
    const n = (this.numbers.get(kind) ?? 0) + (VERT[kind].migrates ? this.away.filter((a) => a.kind === kind).length : 0);
    const key = `pochi-${kind}`;
    const t = n < 0.3 * this.cap(kind) ? (this.missing.get(key) ?? 0) + 1 : 0;
    this.missing.set(key, t);
    if (t < WAIT || w.season > 1 || (VERT[kind].migrates && w.yearPhase < 0.08)) return;
    this.missing.set(key, WAIT * 0.4);
    this.outsiders++;
    // Arriva chi manca di più.
    const females = this.others(kind).filter((a) => a.female).length;
    const a = this.arrive(kind, females * 2 < this.others(kind).length || (females * 2 === n && w.rng.chance(0.5)));
    w.note(`${a.name}, ${VERT[kind].article}, cercava un territorio libero e l’ha trovato qui, dove ne restavano pochi.`, 'nascita');
  }

  /** Chi non dipende più dai genitori, all'ultimo censimento. */
  others(kind: Beast): Animal[] {
    return this.grown.get(kind) ?? [];
  }
  young(den: number): Animal[] {
    return this.kids.get(den) ?? [];
  }

  populate(kinds = Object.keys(START) as Beast[]): void {
    for (const kind of kinds) {
      const n = Math.round((START[kind] * quanti(kind, this.w.scale)) / 2) * 2;
      // Se è inverno i migratori sono già lontani: arriveranno in primavera, quando ne mancherà uno.
      if (VERT[kind].migrates && this.w.yearPhase > 0.55) continue;
      for (let i = 0; i < n; i++) {
        const a = this.arrive(kind, i % 2 === 0);
        // Di ogni età: se nascessero tutti insieme, tutti insieme morirebbero di vecchiaia.
        a.age = VERT[kind].adult + this.w.rng.range(0, a.maxAge * 0.8 - VERT[kind].adult);
      }
    }
  }

  private arrive(kind: Beast, female: boolean): Animal {
    const w = this.w;
    let t = w.rng.pick(w.trees);
    for (let i = 0; i < 12 && (!w.sturdy(t) || w.terra.heat[w.cell(t.x, t.y)] < -5); i++) t = w.rng.pick(w.trees);
    const wet = kind === 'biscia' || kind === 'rondine' || kind === 'cicogna';
    const [x, y] = this.habitat(kind) ?? (wet ? w.shore() : kind === 'lepre' || kind === 'topo' || kind === 'lucertola' ? w.dryPlace() : [t.x + 2, t.y + 1.5]);
    // Ogni uccello ha le uova del suo colore; quelle del cuculo, all'inizio, non somigliano a nessuna.
    const shell = kind === 'pettirosso' ? 0.08 : kind === 'cinciallegra' ? 0.16 : kind === 'cuculo' ? 0.25 : 0;
    const a = w.addAnimal(kind, x, y, w.freshGenes(shell ? shell + w.rng.gauss() * 0.045 + 1 - Math.floor(shell + 1) : 0, x, y));
    a.female = female;
    w.rename(a);
    a.age = VERT[kind].adult;
    return a;
  }

  /** Dove si stabilisce chi ha un ambiente tutto suo. */
  private habitat(kind: Beast, x?: number, y?: number, r = 200): [number, number] | null {
    const w = this.w;
    const { height, rock, arid } = w.terra;
    const { karst, sites } = w.acqua;
    const { ripido } = w.rilievo;
    if (kind === 'pipistrello') {
      const s = w.rng.pick(sites.filter((o) => o.kind === 'grotta'));
      return [s.x + w.rng.gauss(), s.y + 2];
    }
    const fit: Partial<Record<Beast, (k: number) => boolean>> = {
      camoscio: (k) => height[k] > 0.42 && height[k] < 0.82 && rock[k] > 0.1 && ripido[k] < 1.1,
      marmotta: (k) => height[k] > 0.4 && height[k] < 0.64 && rock[k] < 0.3 && w.shade[k] < 0.4 && ripido[k] < 0.9,
      aquila: (k) => height[k] > 0.62 && rock[k] > 0.5,
      gruccione: (k) => arid[k] > 0.6 && w.shade[k] < 0.3,
      vipera: (k) => (arid[k] > 0.5 || karst[k] > 0.6) && w.shade[k] < 0.3,
    };
    const ok = fit[kind];
    if (!ok) return null;
    let last: [number, number] | null = null;
    for (let i = 0; i < 400; i++) {
      const px = x === undefined ? w.rng.range(12, W - 12) : x + w.rng.gauss() * r;
      const py = y === undefined ? w.rng.range(12, H - 12) : y + w.rng.gauss() * r;
      if (!w.inside(px, py, 12) || !w.firm(px, py) || !ok(w.cell(px, py))) continue;
      last = [px, py];
      // La tana ha bisogno di spazio, il punto d'arrivo no.
      if (x === undefined || !this.dens.some((d) => d.kind === kind && !d.vuota && dist(d.x - px, d.y - py) < this.gap(kind))) return last;
    }
    return last;
  }

  /** Conta piccoli e tane; se manca un sesso, prima o poi arriva qualcuno da fuori. */
  census(): void {
    const w = this.w;
    this.kids.clear();
    this.warm.clear();
    this.fathers.clear();
    this.hunters = [];
    this.feared = [];
    this.numbers.clear();
    this.grown.clear();
    const lived = new Set<number>();
    const sexes = new Set<string>();
    for (const a of w.animals) {
      if (a.dead) continue;
      if (a.kind === 'uovo') {
        if (!a.home) continue;
      } else if (!isBeast(a)) continue;
      if (a.home) lived.add(a.home);
      if (!isBeast(a) || dependent(a)) {
        const list = this.kids.get(a.home);
        if (list) list.push(a);
        else this.kids.set(a.home, [a]);
        continue;
      }
      if (a.state === 'cova') this.warm.add(a.home);
      if (!a.female && a.home && a.energy > 0.35) this.fathers.add(a.home);
      if (HUNTERS.has(a.kind)) this.hunters.push(a);
      if (FEARED.has(a.kind)) this.feared.push(a);
      sexes.add(a.kind + a.female);
      const same = this.grown.get(a.kind);
      if (same) same.push(a);
      else this.grown.set(a.kind, [a]);
      this.numbers.set(a.kind, (this.numbers.get(a.kind) ?? 0) + 1);
    }
    for (const a of this.away) {
      // Il nido li aspetta.
      if (a.home) lived.add(a.home);
      sexes.add(a.kind + a.female);
    }
    this.rankWolves();
    // Chi trasloca tiene due case; una casa vuota resta in piedi finché regge, e può servire ad altri.
    for (const d of this.dens) if (d.nuova && lived.has(d.id)) lived.add(d.nuova);
    let cadute = false;
    for (const d of this.dens) {
      if (lived.has(d.id)) d.vuota = 0;
      else {
        if (!d.vuota) d.vuota = w.time;
        d.nuova = d.porta = d.portato = 0;
        cadute ||= !this.casa.resiste(d);
      }
    }
    if (cadute) {
      this.dens = this.dens.filter((d) => !d.vuota || this.casa.resiste(d));
      this.denById = new Map(this.dens.map((d) => [d.id, d]));
    }
    this.casa.tempo();
    for (const [id, t] of this.tregue) if (t < w.time) this.tregue.delete(id);
    for (const kind of Object.keys(VERT) as Beast[]) {
      this.scarce.set(kind, clampP2(1 - ((this.numbers.get(kind) ?? 0) + (VERT[kind].migrates ? this.away.filter((a) => a.kind === kind).length : 0)) / this.cap(kind), -1, 1));
      this.freshBlood(kind);
      this.wanderer(kind);
      for (const female of [true, false]) {
        const key = kind + female;
        const t = sexes.has(key) ? 0 : (this.missing.get(key) ?? 0) + 1;
        this.missing.set(key, t);
        if (t < 70 || w.season === 3 || (VERT[kind].migrates && (w.yearPhase < 0.08 || w.yearPhase > 0.45))) continue;
        this.missing.set(key, 0);
        this.arrivals++;
        const a = this.arrive(kind, female);
        w.note(`Da oltre il bosco arriva ${VERT[kind].article}: ${a.name}, ${female ? 'femmina' : 'maschio'}.`, 'nascita');
      }
    }
  }

  /** In ogni branco comandano il maschio e la femmina più forti; gli altri aiutano, finché non se ne vanno. */
  private rankWolves(): void {
    this.chiefs.clear();
    const best = new Map<string, Animal>();
    const might = (a: Animal): number => a.genes.size * (a.ill ? 0.6 : 1) * Math.min(1, a.age / 700) * (a.age > a.maxAge * 0.85 ? 0.7 : 1);
    for (const a of this.others('lupo')) {
      if (!mature(a)) continue;
      const key = `${a.home}${a.female}`;
      const b = best.get(key);
      if (!b || might(a) > might(b)) best.set(key, a);
    }
    for (const a of best.values()) this.chiefs.add(a.id);
  }

  /** Quante case hanno dentro uova o piccoli. */
  get abitate(): number {
    return this.dens.filter((d) => this.young(d.id).some((k) => !k.dead)).length;
  }

  // ----------------------------------------------------------------- viaggi

  /** Vero se sta partendo: in autunno i migratori lasciano il prato. */
  private leave(a: Animal & { kind: Beast }, busy: boolean): boolean {
    const w = this.w;
    const day = 0.6 + ((a.id % 13) / 13) * 0.07;
    if (w.yearPhase < day || (busy && w.yearPhase < 0.72)) return false;
    a.state = 'parte verso sud';
    a.partner = 0;
    a.sire = null;
    a.load = a.cargo = 0;
    if (a.y < H - 8) {
      // In viaggio si vola alto e dritto: un prato più lungo non deve costare settimane.
      w.go(a, a.x + 6, H + 4, 26, VERT[a.kind].run * w.scale);
      return true;
    }
    a.gone = true;
    a.state = 'in viaggio';
    a.stay = w.time;
    a.timer = (Math.floor(w.time / YEAR) + 1.035 + ((a.id % 17) / 17) * 0.035) * YEAR;
    this.away.push(a);
    w.noteOnce(`parte-${a.kind}`, YEAR / 2, VOYAGE[a.kind]!.off, 'stagione');
    return true;
  }

  /** A ogni passo: chi è lontano torna, se il viaggio non se l'è portato via. */
  travel(): void {
    if (!this.away.length) return;
    const w = this.w;
    let done = false;
    for (const a of this.away) {
      if (w.time < a.timer) continue;
      done = true;
      a.gone = false;
      a.age += w.time - a.stay;
      a.px = a.x;
      a.y = a.py = H - 9;
      a.z = a.pz = 26;
      a.timer = a.stay = a.target = 0;
      a.energy = 0.75;
      if (a.age > a.maxAge || !w.rng.chance(0.84)) {
        a.state = 'disperso';
        w.stirpe.bury(a, w.time);
        w.noteOnce(`disperso-${a.kind}`, YEAR / 2, `Del viaggio non si è più saputo nulla: ${VOYAGE[a.kind as Beast]!.lost} ${a.name} non è tra chi è tornato.`, 'morte');
        a.gone = true;
        continue;
      }
      a.state = 'è appena tornata dal viaggio';
      w.welcome(a);
      w.noteOnce(`torna-${a.kind}`, YEAR / 2, VOYAGE[a.kind as Beast]!.back(a.name), 'nascita');
    }
    if (done) this.away = this.away.filter((a) => w.time < a.timer);
  }

  /** Un albero è caduto: chi ci abitava perde la casa, e chi non sa volare la vita. */
  fallen(tree: number): string {
    this.holes.delete(tree);
    const w = this.w;
    let lost = '';
    for (const d of this.dens) {
      if (d.tree !== tree || !(VERT[d.kind].bird || d.kind === 'scoiattolo')) continue;
      let young = 0;
      for (const k of this.young(d.id)) {
        if (k.dead) continue;
        young++;
        w.kill(k, 'caduto');
      }
      for (const list of [w.animals, this.away]) for (const a of list) if (a.home === d.id) a.home = 0;
      lost = `${d.kind === 'cinciallegra' || d.kind === 'picchio' ? 'il cavo' : 'il nido'} di ${VERT[d.kind].article}${young ? ', con i piccoli' : ''}`;
      d.tree = -1;
      this.denById.delete(d.id);
    }
    if (lost) this.dens = this.dens.filter((d) => d.tree >= 0);
    return lost;
  }

  isWarm(den: number): boolean {
    return this.warm.has(den);
  }

  // ------------------------------------------------------------------ casa

  settle(a: Animal, kind: Beast, altrove = false): Den {
    const w = this.w;
    const r = w.rng;
    let x = a.x;
    let y = a.y;
    let z = 0;
    let tree = 0;
    const gap = this.gap(kind);
    const same = this.dens.filter((d) => d.kind === kind && !d.vuota);
    const free = (px: number, py: number): boolean => !same.some((d) => dist(d.x - px, d.y - py) < gap);
    // I lupi vivono in branco: una tana sola per tutti, ma il territorio basta per due branchi.
    const packs = kind === 'lupo' && !altrove ? same : [];
    const near = packs.reduce<Den | undefined>((p, q) => (!p || dist(q.x - a.x, q.y - a.y) < dist(p.x - a.x, p.y - a.y) ? q : p), undefined);
    const pack = near && (packs.length > (w.scale > 1 ? 2 : 1) || dist(near.x - a.x, near.y - a.y) < 420 * w.scale) ? near : undefined;
    if (pack) {
      a.home = pack.id;
      return pack;
    }
    // Prima di faticare si guarda se c'è già una casa vuota.
    const vecchia = this.casa.eredita(a, kind, free);
    if (vecchia) {
      a.home = vecchia.id;
      return vecchia;
    }
    if (kind === 'rondine') {
      // In colonia, nella riva scoscesa: vicini, ma ognuna col suo cunicolo.
      let best = Infinity;
      for (let i = 0; i < 26; i++) {
        const [px, py] = w.shore();
        if (w.pond[w.cell(px, py)] > 1.16 || w.isWater(px, py)) continue;
        const tight = free(px, py) ? 0 : 500;
        let d = dist(px - a.x, py - a.y) * 0.3 + tight;
        // Una riva già piena di cunicoli non richiama più nessuno: nasce un'altra colonia.
        for (const o of same) d = Math.min(d, dist(o.x - px, o.y - py) * 0.3 + tight);
        let full = 0;
        for (const o of same) if (dist(o.x - px, o.y - py) < 30) full++;
        d += Math.max(0, full - 6) * 25;
        if (d >= best) continue;
        best = d;
        x = px;
        y = py;
        z = 0.8;
      }
    } else if (kind === 'pipistrello') {
      // Tutti nella stessa grotta, ognuno appeso al suo posto.
      const s = w.acqua.sites.filter((o) => o.kind === 'grotta').reduce((p, q) => (dist(q.x - a.x, q.y - a.y) < dist(p.x - a.x, p.y - a.y) ? q : p));
      x = s.x + r.range(-1.6, 1.6);
      y = s.y + r.range(0, 1);
      z = 2.4;
    } else if (kind === 'gruccione' || kind === 'marmotta' || kind === 'camoscio' || kind === 'aquila' || kind === 'vipera') {
      // Gruccioni e marmotte si stabiliscono vicino ai loro simili, gli altri dove capita.
      const mates = kind === 'gruccione' || kind === 'marmotta' ? same.filter((d) => (kind === 'gruccione' || dist(d.x - a.x, d.y - a.y) < 90)) : [];
      const by = mates.length ? r.pick(mates) : a;
      // Una colonia piena si divide: chi arriva dopo ne fonda un'altra.
      const full = mates.length > 0 && mates.filter((d) => dist(d.x - by.x, d.y - by.y) < 45).length > (kind === 'marmotta' ? 7 : 6);
      const spot = (full ? this.habitat(kind, by.x, by.y, 110) : this.habitat(kind, by.x, by.y, mates.length ? 15 : kind === 'aquila' ? 160 : 40)) ?? this.habitat(kind);
      if (spot) [x, y] = spot;
      z = kind === 'aquila' ? 7.5 : kind === 'gruccione' ? 0.5 : 0;
    } else if (kind === 'topo' || kind === 'lepre' || kind === 'cinghiale' || kind === 'capriolo' || kind === 'lucertola') {
      for (let i = 0; i < 24; i++) {
        // Ogni tentativo guarda un po' più lontano: chi trova pieno va a stare altrove.
        const wide = Math.max(16, gap * 0.8) * (1 + i / 12);
        const px = a.x + r.gauss() * wide;
        const py = a.y + r.gauss() * wide * 0.8;
        const dark = w.shade[w.cell(px, py)];
        // Il capriolo cerca l'ombra del folto, la lucertola un sasso al sole.
        if (i < 18 && (((kind === 'capriolo' || kind === 'cinghiale') && dark < 0.2) || (kind === 'lucertola' && dark > 0.2))) continue;
        if (w.inside(px, py, 10) && w.firm(px, py) && (i > 18 || w.steep(px, py) < 0.9) && free(px, py)) {
          x = px;
          y = py;
          break;
        }
      }
    } else {
      let best = Infinity;
      for (const t of w.trees) {
        if (!w.sturdy(t)) continue;
        // Gli uccelli usano un cavo nel tronco o la cima, gli altri le radici.
        let d = dist(t.x - a.x, t.y - a.y) * r.range(0.8, 1.3) + this.unfit(kind, t);
        // Le altre tane si contano solo se il posto può ancora vincere.
        if (d >= best || (!free(t.x, t.y) && (d += 1000) >= best)) continue;
        best = d;
        tree = t.id;
        const bird = VERT[kind].bird || kind === 'scoiattolo';
        x = t.x + (bird ? 0 : 3.2);
        y = t.y + (bird ? 0.2 : 1.4);
        z = bird ? NEST[kind]! * t.s : 0;
      }
      if (CAVERS.has(kind)) {
        for (const s of w.acqua.sites) {
          if (s.kind !== 'grotta' || this.dens.some((d) => d.kind !== 'pipistrello' && !d.vuota && dist(d.x - s.x, d.y - s.y) < 4)) continue;
          const d = dist(s.x - a.x, s.y - a.y) * 0.35;
          if (d >= Math.max(best, 90)) continue;
          best = d;
          tree = 0;
          x = s.x;
          y = s.y + 1;
          w.noteOnce(`grotta-${kind}`, YEAR, `${a.name}, ${VERT[kind].article}, ha preso casa in una grotta: dentro la temperatura non cambia mai.`, 'nota');
        }
      }
    }
    // In una grotta non c'è niente da scavare; un picchio che ha già un cavo in quell'albero lo riprende.
    const den = nuovaCasa(w.newId(), kind, x, y, z, tree, w.site(x, y, 3) || (kind === 'picchio' && this.holes.has(tree)) ? 1 : this.casa.inizio(kind));
    this.dens.push(den);
    this.denById.set(den.id, den);
    a.home = den.id;
    return den;
  }

  /** Metà dei caprioli segue le stagioni: d'estate si stabilisce in quota, al fresco, e prima della neve torna a valle. */
  private transhume(a: Animal): void {
    const w = this.w;
    const den = this.denById.get(a.home);
    if (!den) return;
    const { height, rock } = w.terra;
    const up = w.yearPhase > 0.22 && w.yearPhase < 0.56;
    const now = height[w.cell(den.x, den.y)];
    if (up ? now > 0.2 : now < 0.16) return;
    let best = Infinity;
    let spot: [number, number] | undefined;
    for (let i = 0; i < 45; i++) {
      const x = a.x + w.rng.gauss() * 170 * w.scale;
      const y = a.y + w.rng.gauss() * 140 * w.scale;
      if (!w.inside(x, y, 12) || !w.firm(x, y)) continue;
      const k = w.cell(x, y);
      const d = dist(x - a.x, y - a.y);
      if (rock[k] > 0.3 || w.steep(x, y) > 1.1 || (up ? height[k] < 0.24 || height[k] > 0.52 : height[k] > 0.12) || d >= best) continue;
      best = d;
      spot = [x, y];
    }
    if (!spot) return;
    const fresh = nuovaCasa(w.newId(), 'capriolo', spot[0], spot[1], 0, 0, 0);
    this.dens.push(fresh);
    this.denById.set(fresh.id, fresh);
    a.home = fresh.id;
    w.noteOnce(up ? 'sale' : 'scende', YEAR / 2, up ? `Il capriolo ${a.name} lascia la valle: in quota l’erba è ancora tenera e l’aria fresca.` : w.yearPhase < 0.22 ? `Il capriolo ${a.name} scende a valle: lassù la neve non si è ancora sciolta.` : `Il capriolo ${a.name} scende a valle, prima che la neve copra i pascoli.`, 'stagione');
  }

  /** Verso la casa della nuova stagione si cammina di giorno, senza aspettare la sera. Vero se è in viaggio. */
  private trek(a: Animal & { kind: Beast }): boolean {
    const den = this.denById.get(a.home);
    const going = a.state === TREK;
    // Davanti alla neve si parte anche a pancia mezza vuota: l'erba è a valle.
    const cold = this.w.yearPhase > 0.6;
    if (!den || a.crush || a.sire || a.thirst > 0.9 || a.energy < (going ? (cold ? 0.28 : 0.36) : cold ? 0.46 : 0.62)) return false;
    if (dist(den.x - a.x, den.y - a.y) < (going ? 25 : 70 * this.w.scale)) return false;
    a.state = TREK;
    this.move(a, den.x, den.y, 0, VERT[a.kind].walk * 1.5);
    return true;
  }

  /** Quanto un albero è inadatto a fare da casa. */
  private unfit(kind: Beast, t: Tree): number {
    const old = t.age / t.maxAge;
    switch (kind) {
      // Solo il picchio sa scavare, e nel legno vecchio o morto. Gli altri usano i suoi cavi o quelli delle vecchie piante.
      case 'picchio': return t.state === 'secco' ? 0 : old > 0.5 ? 25 : 90;
      case 'cinciallegra': return this.holes.has(t.id) ? 0 : old > 0.45 || t.state === 'secco' ? 20 : 130;
      case 'allocco': return t.s > 0.8 && (old > 0.5 || t.state === 'secco') ? 0 : 130;
      case 'corvo': return t.s > 0.85 ? 0 : 150;
      case 'cicogna': {
        const p = this.w.nearestPond(t.x, t.y);
        return (t.s > 0.85 && t.sp !== 2 ? 0 : 200) + dist(p.x - t.x, p.y - t.y) + this.w.shade[this.w.cell(t.x + 8, t.y)] * 40;
      }
      case 'pettirosso': return this.w.frutti.brush[this.w.cell(t.x + 2, t.y + 2)] > 0.1 ? 0 : 20;
      case 'scoiattolo': return (t.s > 0.7 ? 0 : 60) + (t.sp === 3 ? 200 : 0);
      default: return 0;
    }
  }

  goHome(a: Animal & { kind: Beast }, label: string, speed = VERT[a.kind].walk * (a.kind === 'pipistrello' || a.kind === 'topo' ? 1.8 : 1.3)): boolean {
    const w = this.w;
    let den = this.denById.get(a.home) ?? this.settle(a, a.kind);
    // Dove c'è solo una buca appena cominciata si dorme fuori, accanto alla terra smossa.
    if (label === HOME[a.kind].sleep && den.fatto < 0.4 && VERT[a.kind].mass >= 0.6 && SOTTOTERRA.has(a.kind)) label = ALLO_SCAVO;
    if (a.state === label) return true;
    // Tra lui e la tana c'è una parete: se dentro non lo aspetta nessuno, se ne cerca un'altra. Da gravida è questione di vita.
    if (a.giro - w.time > 9.85 && !this.young(a.home).length && w.rng.chance(0.6)) {
      a.home = 0;
      den = this.settle(a, a.kind);
    }
    if (!hidden(a)) a.state = HOME[a.kind].back;
    let [x, y] = [den.x, den.y];
    if (HERD.has(a.kind) && label === HOME[a.kind].sleep) {
      // Madre e figli dormono vicini, non uno sopra l'altro.
      const h = a.id * 2.4;
      const r = 3.5 + (a.id % 3) * 1.8;
      const [px, py] = w.flat(x + Math.cos(h) * r, y + Math.sin(h) * r, 14);
      if (w.inside(px, py, 10) && w.firm(px, py) && !w.nearestTree(px, py, 4)) [x, y] = [px, py];
    }
    // Se l'ingresso è su una scarpata basta arrivarci sotto: l'ultimo passo è già dentro.
    if (this.move(a, x, y, den.z, speed) > (!VERT[a.kind].bird && den.z < 1 && w.steep(a.x, a.y) > 1.2 ? 4.5 : 1)) return false;
    a.x = x;
    a.y = y;
    a.z = den.z;
    a.state = label;
    a.moving = false;
    return true;
  }

  /** In viaggio gli uccelli tengono quota, poi scendono sulla meta. */
  /** Il punto davanti all'ingresso di una tana grande, fuori dalla roccia o dal cumulo, e da che parte guarda. */
  soglia(den: Den): { x: number; y: number; vx: number; vy: number; r: number } {
    const { w } = this;
    const i = w.acqua.sites.findIndex((o) => o.kind === 'grotta' && dist(o.x - den.x, o.y - den.y) < 3);
    const o = i < 0 ? den : w.acqua.sites[i];
    let [vx, vy] = w.rilievo.bocca(o.x, o.y, i < 0 ? den.id : i + 1);
    if (i < 0 && den.tree) w.treesNear(den.x, den.y, 12, (t) => {
      if (t.id !== den.tree) return;
      // Tra le radici si entra dal lato opposto al tronco.
      const l = dist(den.x - t.x, den.y - t.y) || 1;
      vx += ((den.x - t.x) / l) * 0.9;
      vy += ((den.y - t.y) / l) * 0.9;
      [vx, vy] = w.rilievo.inVista(vx, vy);
    });
    if (den.kind === 'rondine') {
      const p = w.nearestPond(den.x, den.y);
      [vx, vy] = [p.x - den.x, p.y - den.y];
    } else if (den.kind === 'gruccione') {
      // Chi vive in colonia scava nella stessa parete: tutti i fori guardano dalla stessa parte.
      const [p, q] = w.rilievo.pendio(den.x, den.y, 9);
      [vx, vy] = [-p * 4, 0.5 - q * 4];
    }
    const l = Math.hypot(vx, vy) || 1;
    const r = i < 0 ? DAVANTI[den.kind] ?? 6 : 15;
    return { x: o.x + (vx / l) * r, y: o.y + (vy / l) * r, vx: vx / l, vy: vy / l, r };
  }

  move(a: Animal & { kind: Beast }, x: number, y: number, z: number, speed: number): number {
    const d = dist(x - a.x, y - a.y);
    if (DAVANTI[a.kind] && a.home && d < 60) {
      const den = this.denById.get(a.home);
      if (den && den.x === x && den.y === y) {
        // Si entra dalla bocca, non attraverso la roccia: chi arriva da dietro ci gira attorno.
        const s = this.soglia(den);
        const [ax, ay] = [(a.x - x) / (d || 1), (a.y - y) / (d || 1)];
        const verso = ax * s.vx + ay * s.vy;
        if (d > s.r * 0.75 && verso < 0.8) {
          const lato = ax * s.vy - ay * s.vx > 0 ? -1 : 1;
          if (verso < 0.1) this.w.go(a, x - s.vy * lato * s.r * 1.25 + s.vx * s.r * 0.5, y + s.vx * lato * s.r * 1.25 + s.vy * s.r * 0.5, 0, speed);
          else this.w.go(a, s.x, s.y, 0, speed);
          return d;
        }
      }
    }
    const far = d > 9;
    // Lo scoiattolo scende, attraversa di corsa e risale sul tronco.
    if (a.kind === 'scoiattolo') return this.w.go(a, x, y, d > 2.4 ? 0 : z, speed);
    if (a.kind === 'pipistrello' && far) z = Math.max(9, z);
    return this.w.go(a, x, y, VERT[a.kind].bird && far ? Math.max(13, z) : z, speed);
  }

  // ------------------------------------------------------------- vita di uno

  update(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    if (a.age < v.wean) return this.child(a);
    const asleep = SLEEP.test(a.state);
    if (a.tail < 1) a.tail = Math.min(1, a.tail + DT / 260);
    if (a.fear > 0) a.fear = Math.max(0, a.fear - DT / 110);
    if (a.breath < 1 && a.state !== 'fugge' && !(PENSA.has(a.kind) && a.target && a.vel > v.run * 0.55)) a.breath = Math.min(1, a.breath + DT / 26);
    if (a.seeds) w.frutti.carry(w, a);
    if ((w.tick + a.id) % 10 === 0) w.salute.brush(w, a);
    // In letargo il corpo si raffredda e consuma pochissimo.
    if (v.sleeps && inWindow(w.yearPhase, v.sleeps)) return this.hibernate(a);
    // I geni e il posto fissano il conto: in quota il gelo costa, nell'arido costa la sete.
    // Dove le prede sono rade chi va lontano a cercarle si tiene in piedi più a lungo con un pasto solo.
    a.energy -= (DT / v.drain) * (asleep ? 0.35 : 1) * w.toll * (w.scale > 3 ? (RADO[a.kind] ?? 1) : 1);
    if (SETE[a.kind] && (w.tick + a.id) % 10 === 0) this.dry(a, SETE[a.kind]!, asleep);
    if (a.energy <= 0) return w.kill(a, a.thirst > 1.15 ? 'sete' : 'fame');

    if (a.ferite > 0 && (w.tick + a.id) % 10 === 0) {
      this.lotta.guarisce(w, a);
      if (a.dead) return;
    }
    if (this.lotta.subisce(w, a) || this.lotta.stordito(w, a) || this.lotta.accorre(w, a)) return;
    if (a.target && !RAZZIA.has(a.state) && this.denById.has(a.target)) a.target = 0;
    if (this.razzie.difende(a)) return vuole(w, a, 'figli');
    if (this.escape(a) || this.shun(a)) return;
    // Chi ha i denti nella preda non pensa ad altro.
    if (a.state === AZZANNA || a.state === ACCERCHIA) {
      const preda = w.animal(a.target);
      if (preda && !preda.dead) return this.hunt(a, false);
      this.calm(a);
    }
    if (a.pasto > 0) return this.mastica(a);
    // Chi scappa o cambia idea lascia cadere ciò che portava.
    if (a.bocca && a.cargo <= 0 && a.state !== TRASLOCO && !inCantiere(a)) a.bocca = '';
    if (a.rival) return this.duel(a);
    if (v.sleeps && !v.bird && a.kind !== 'pipistrello' && a.home && !hidden(a) && a.energy > 0.15 && this.turnsBack(a)) return;
    if ((w.tick + a.id) % 10 === 0) {
      if (!hidden(a) && !asleep) this.relive(a);
      if (a.kind === 'lupo' && !a.errand) this.border(a);
    }
    if (this.banchetto(a)) return vuole(w, a, 'fame');
    if (a.errand && this.errand(a)) return vuole(w, a, a.errand?.why === 'scorta' || a.errand?.why === 'cibo' ? 'fame' : 'legami');
    if (v.migrates && this.leave(a, this.young(a.home).some((k) => !k.dead))) return vuole(w, a, 'viaggio');

    if (a.cargo > 0 && !mature(a) && a.kind !== 'lupo') a.cargo = 0;
    if (a.cargo > 0) {
      const den = this.denById.get(a.home);
      const mouths = this.young(a.home).filter((k) => k.kind !== 'uovo' && !k.dead);
      if (!den || !mouths.length) {
        a.energy = Math.min(1, a.energy + a.cargo * v.meal);
        a.cargo = 0;
      } else {
        a.state = 'porta cibo ai piccoli';
        vuole(w, a, 'figli');
        // Lupi e volpi lasciano la carne sulla soglia, dove i piccoli escono a prenderla.
        const s = PASTO_FUORI.has(a.kind) ? this.soglia(den) : undefined;
        const arrivato = s && dist(s.x - a.x, s.y - a.y) < s.r ? w.go(a, s.x, s.y, 0, v.run * 0.6) < 2 : this.move(a, den.x, den.y, den.z, v.run * 0.85) < 1;
        if (arrivato) {
          const k = mouths.reduce((p, q) => (q.energy < p.energy ? q : p));
          if (PASTO_FUORI.has(a.kind)) this.spartisce(a, mouths);
          else k.energy = Math.min(1, k.energy + a.cargo * 0.6);
          if (k.kind === 'cuculo' && a.kind !== 'cuculo') {
            w.scene(`cuculo-${den.id}`, 5, `${a.name} imbocca un piccolo di cuculo, più grande di lui`, a);
            w.noteOnce('imbocca', YEAR, `${a.name} porta bruchi senza sosta a un piccolo enorme che non è suo: è un cuculo.`, 'nota');
          }
          a.cargo = 0;
          // A ogni imbeccata i piccoli gridano: il viavai si nota.
          den.odore = Math.min(1, den.odore + 0.05);
          compie(w, a);
          if (SBRANA[a.kind] && a.bocca) {
            // La preda è più grande dei pulcini: il genitore resta sul nido a farla a pezzi per loro.
            a.state = IMBECCA;
            a.pasto = SBRANA[a.kind]!;
            a.boccone = 0;
            return;
          }
          a.bocca = '';
          a.state = 'esplora';
          a.timer = 0;
        }
        return;
      }
    }

    if (this.casa.trasloca(a)) return vuole(w, a, 'figli');
    // Gravidanza, parto o deposizione. L'orsa aspetta il letargo.
    if (a.sire && a.kind !== 'orso') {
      // Il pipistrello si accoppia in autunno, ma la gravidanza comincia solo al risveglio.
      if (a.kind !== 'pipistrello' || (w.yearPhase > 0.05 && w.yearPhase < 0.45)) a.load = Math.min(1, a.load + DT / v.gestation);
      const nido = a.kind === 'cuculo' || REPTILE.has(a.kind) ? undefined : this.denById.get(a.home) ?? this.settle(a, a.kind);
      if (nido) nido.attesa = w.time;
      if (v.bird && w.yearPhase > (v.migrates ? 0.555 - v.wean / YEAR : 0.6) && nido && !pronta(nido)) {
        // Il nido è arrivato tardi: pulcini nati adesso non farebbero in tempo a volare prima del freddo. Se ne riparla l'anno prossimo.
        a.sire = null;
        a.load = 0;
        w.tell(a, 'ha rinunciato alla covata: il nido non era pronto in tempo');
        return;
      }
      // Le uova aspettano il nido; un parto no: chi non ha finito la tana partorisce in quella che c'è.
      if (a.load >= 1 && !(v.bird && nido && !pronta(nido))) {
        vuole(w, a, 'parto');
        if (a.kind === 'cuculo') return this.sneak(a);
        if (REPTILE.has(a.kind) || this.goHome(a, HOME[a.kind].inside)) this.birth(a);
        return;
      }
    }

    // Un figlio che vive ancora con la madre non si occupa dei fratelli più piccoli; tra i lupi sì.
    const brood = a.home && (mature(a) || a.kind === 'lupo' || !FOLLOW.has(a.kind)) ? this.young(a.home) : [];
    // Chi sta già andando a bere ci arriva: le uova aspettano un minuto.
    const beve = a.mira === 'sete' && (a.state === TO_WATER || a.state === SIPS || a.state === SKIMS);
    if (v.bird && a.female && !beve && a.thirst < (a.mira === 'cova' ? 1 : 0.85) && brood.some((k) => k.kind === 'uovo' && !k.dead)) {
      const fed = this.fathers.has(a.home);
      // L'allocco cova quando fa ancora freddo: lei non lascia le uova, ed è il maschio a portarle i topi.
      const tenace = a.kind === 'allocco';
      if (a.energy > limite(w, a, 'cova', fed ? (tenace ? 0.22 : 0.42) : tenace ? 0.4 : 0.6, tenace ? 0.16 : 0.3, this.daCasa(a))) {
        vuole(w, a, 'cova');
        if (this.goHome(a, 'cova')) {
          compie(w, a);
          if (fed) a.energy = Math.min(0.9, a.energy + 0.009 * DT);
        }
        return;
      }
    }

    // In estate sale in quota la maggior parte dei caprioli; davanti alla neve scendono tutti.
    if (a.kind === 'capriolo' && (a.id % 3 || w.yearPhase > 0.6) && !brood.length && (w.tick + a.id) % 50 === 0) this.transhume(a);
    if (a.kind === 'capriolo' && !brood.length && this.trek(a)) return vuole(w, a, 'viaggio');
    const night = w.light < 0.35;
    // Chi vive di notte esce già al crepuscolo: il buio vero dura poco. I topi rientrano al primo chiarore: con la luce li vedrebbero tutti.
    const awake = REPTILE.has(a.kind)
      ? !night && w.here > 0.3 && w.rain <= 0
      : v.night
        ? (a.kind === 'pipistrello' ? w.light < (w.hour < 12 ? 0.02 : 0.5) : a.kind === 'topo' ? w.light < (w.hour < 12 ? 0.02 : 0.7) : w.hour < 8.2 || w.hour > 16.2) || (a.kind === 'lupo' && a.energy < 0.6)
          ? a.kind !== 'pipistrello' || w.rain <= 0.5
          : false
        : !night && w.rain <= (ANIMALS[a.kind].flies ? 0.5 : 99);
    // Con la gola secca non si dorme, e chi è già in cammino verso l'acqua ci arriva anche se è ora di rientrare.
    // Nella stagione degli amori chi è in viaggio verso una compagna, o le risponde, non si ferma a ogni tramonto.
    const rut = !v.bird && a.kind !== 'pipistrello' && !REPTILE.has(a.kind) && a.energy > 0.34 && inWindow(w.yearPhase, v.breeds) && (a.female ? a.state === MEETS : a.crush > 0 && !!w.animal(a.crush)?.female);
    const parched = rut || a.state === TO_WATER || a.state === SIPS || a.state === SKIMS || (a.thirst > 1 && haSete(a.kind) && (!v.bird || !night));
    let hungriest = 1;
    for (const k of brood) if (k.kind !== 'uovo' && !k.dead) hungriest = Math.min(hungriest, k.energy);
    const madre = a.mira === 'figli';
    if (!v.carries && a.female && hungriest < (madre ? 0.92 : 0.6) && (!beve || hungriest < 0.25) && a.energy > limite(w, a, 'figli', 0.25, 0.18, this.daCasa(a)) && a.thirst < (madre ? 1.2 : 1.1)) {
      vuole(w, a, 'figli');
      if (this.goHome(a, 'allatta')) {
        compie(w, a);
        for (const k of brood) k.energy = Math.min(1, k.energy + 0.09 * DT);
        a.energy -= 0.008 * DT * brood.length;
      }
      return;
    }
    // Una preda in vista viene prima del sonno e del gironzolare.
    const provide = v.carries && hungriest < (madre ? 0.88 : 0.8) && a.energy > limite(w, a, 'figli', 0.4, 0.3);
    if (this.occasione(a)) {
      vuole(w, a, provide ? 'figli' : 'fame');
      return this.hunt(a, provide);
    }
    if (this.trail(a)) return vuole(w, a, 'legami');
    // Chi è già a casa ci resta finché può; chi è uscito per fame non rientra al primo boccone.
    // A un uccello che rientra per la pioggia non basta uno spiraglio di sereno per cambiare idea.
    // Per gli altri l'alba o il sole sono una buona ragione, se non sono ormai arrivati: chi insisteva da lontano perdeva la mattina, mangiava meno e faceva meno figli.
    const rientra = a.mira === 'sonno' && (ANIMALS[a.kind].flies ? sosta(w, a, 'sonno') || (!a.compiuto && (w.time - a.miraDa < 40 || this.daCasa(a) < 45)) : !a.compiuto && this.daCasa(a) < 25);
    if ((!awake || rientra) && !parched && a.energy > limite(w, a, 'sonno', asleep || hidden(a) ? 0.2 : 0.32, 0.2, this.daCasa(a))) {
      vuole(w, a, 'sonno');
      // Chi cerca una compagna lontano non torna indietro ogni sera.
      const far = this.denById.get(a.home);
      if ((!v.bird || a.kind === 'cuculo') && !a.female && (v.range >= 400 || a.kind === 'vipera') && !brood.length && far && dist(far.x - a.x, far.y - a.y) > 50 && inWindow(w.yearPhase, v.breeds)) {
        a.state = 'dorme all’aperto';
        // Non su una scarpata: si sposta fino al primo ripiano.
        if (w.steep(a.x, a.y) > 1) {
          const [x, y] = w.flat(a.x, a.y, 20);
          w.go(a, x, y, 0, v.walk);
        }
        return;
      }
      if (a.kind === 'allocco' || a.kind === 'corvo') {
        this.perch(a, HOME[a.kind].sleep);
        if (a.state === HOME[a.kind].sleep) compie(w, a);
      } else if (this.goHome(a, HOME[a.kind].sleep)) compie(w, a);
      return;
    }
    if (hidden(a) || SLEEP.test(a.state)) {
      a.state = 'esplora';
      a.timer = 0;
    }
    // Con la preda a un passo si beve dopo.
    if ((a.thirst > 1 || beve || !this.aTiro(a)) && this.drink(a)) return vuole(w, a, 'sete');
    const casa = a.home && a.kind !== 'cuculo' && (mature(a) || a.kind === 'lupo') ? this.denById.get(a.home) : undefined;
    if (casa && (a.sire || brood.length || this.casa.attesa(casa)) && a.energy > limite(w, a, 'casa', 0.4, 0.24) && this.casa.lavora(a, true)) return vuole(w, a, 'casa');
    const season = inWindow(w.yearPhase, v.breeds) && !brood.length && (a.kind !== 'lupo' || this.chiefs.has(a.id)) && (a.female || !this.landless(a));
    // Chi è già in cammino verso una femmina stringe la cinghia; chi si è fermato a mangiare riparte solo quando è in forze.
    // Con una soglia sola tutti restavano a metà strada: un boccone, due passi, di nuovo fame.
    const wooing = season && !a.female && a.crush > 0 && !!w.animal(a.crush)?.female;
    const rare = season ? this.need(a.kind) : 0;
    if (provide || a.energy < (wooing ? 0.28 : 0.44 - 0.1 * rare)) {
      if (wooing) a.crush = 0;
      vuole(w, a, provide ? 'figli' : 'fame');
      return this.forage(a, provide);
    }
    if (season && !a.female && !wooing && a.energy < 0.5 - 0.12 * rare && !LAZY.test(a.state)) {
      vuole(w, a, 'fame');
      return this.forage(a, false);
    }
    if (season && a.female && this.meet(a)) return vuole(w, a, 'amore');
    // Nella stagione giusta l'amore viene prima della fame, se non è troppa.
    if (season && !a.female && DUELS[a.kind] && this.challenge(a)) return vuole(w, a, 'amore');
    if (season && w.courtship(a, this.range(a.kind) * (1 + 2.5 * this.need(a.kind)), v.walk * (a.kind === 'cuculo' || (w.scale > 3 && !v.bird) ? 2.6 : 1.7))) return vuole(w, a, 'amore');
    // Chi ha smesso di mangiare aspetta di avere di nuovo fame, chi ha cominciato si sazia: senza questo scarto cambierebbe idea a ogni passo.
    if (a.energy < 0.66 || (a.energy < 0.8 && !LAZY.test(a.state)) || this.golosi.ingordo(a)) {
      vuole(w, a, 'fame');
      return this.forage(a, false);
    }
    if (casa && !v.bird && this.casa.lavora(a, false)) return vuole(w, a, 'casa');
    vuole(w, a, 'ozio');
    this.idle(a);
  }
  /** Quanto è lontano da casa sua. */
  private daCasa(a: Animal): number {
    const den = this.denById.get(a.home);
    return den ? dist(den.x - a.x, den.y - a.y) : Infinity;
  }
  /** Vero se sta per raggiungere la preda che insegue. */
  private aTiro(a: Animal): boolean {
    const b = a.target ? this.w.animal(a.target) : undefined;
    return !!b && !b.dead && !hidden(b) && dist(b.x - a.x, b.y - a.y) < 20;
  }

  /** La parete più vicina che non costringa a passare accanto al lupo: lassù il camoscio è al sicuro. */
  private crag(a: Animal, foe: Animal): [number, number] | null {
    const w = this.w;
    const away = Math.atan2(a.y - foe.y, a.x - foe.x);
    let top = 0.35;
    let best: [number, number] | null = null;
    for (const r of [12, 26, 44]) for (let i = -3; i <= 3; i++) {
      const h = away + i * 0.5;
      const [x, y] = [a.x + Math.cos(h) * r, a.y + Math.sin(h) * r];
      if (!w.inside(x, y, 9) || !w.firm(x, y) || w.steep(x, y) > 1.9) continue;
      const s = w.terra.rock[w.cell(x, y)] - r * 0.006;
      if (s <= top) continue;
      top = s;
      best = [x, y];
    }
    return best;
  }

  /** Una femmina pronta non aspetta ferma: a chi la chiama da lontano va incontro. Vero se è in cammino. */
  private meet(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if (a.sire || a.partner || a.cooldown > 0 || a.energy < 0.34 || !mature(a) || !a.suitor) return false;
    const m = w.animal(a.suitor);
    if (!m || m.dead || m.crush !== a.id) return false;
    if (dist(m.x - a.x, m.y - a.y) < 9) return false;
    a.state = MEETS;
    this.move(a, m.x, m.y, m.z, VERT[a.kind].walk * 1.6);
    return true;
  }

  /** Una volta al secondo: quanta acqua ha perso il corpo e quanta ne ha trovata senza cercarla. */
  private dry(a: Animal & { kind: Beast }, s: Sete, asleep: boolean): void {
    const w = this.w;
    if (a.state === SIPS || a.state === SKIMS) return;
    // Dove l'acqua è lontana ci si è abituati a farne a meno più a lungo.
    let t = a.thirst + ((w.scale > 3 ? 0.72 : 1) / s.ritmo) * (1 + Math.max(0, w.hereTemp - 18) * 0.06) * (asleep || hidden(a) ? 0.5 : 1) * (a.state === 'fugge' || a.vel > 11 ? 2 : 1) * (a.state === 'allatta' ? 2.5 : 1);
    if (t > 0.05 && !hidden(a)) {
      const k = w.cell(a.x, a.y);
      if (w.snowAt(a.x, a.y) > 0.25) t -= t > 0.45 ? 0.2 : 0;
      else if (w.hereTemp > 0) {
        // Le gocce sulle foglie bastano a chi è piccolo; la rugiada c'è solo dove la terra non è riarsa.
        if (w.rain > 0) t -= t > 0.25 ? 0.004 + 0.02 * s.succo : 0;
        else if (w.drought <= 0 && w.hour > 4 && w.hour < 8.5) t -= 0.03 * s.succo * Math.min(1, w.wet[k] * 1.6);
        if (JUICY.test(a.state)) t -= (a.state.startsWith('bruca') ? 0.04 * s.succo * Math.min(1, w.wet[k] * 1.6) : 0.02) * (w.drought > 0 ? 0.35 : 1);
      }
    }
    a.thirst = t = Math.max(0, Math.min(1.3, t));
    // Senza acqua il corpo cede prima che per fame.
    if (t > 1) a.energy -= 0.017 * ((t - 1) / 0.3) ** 2;
  }

  /** Vero se è occupato a bere o a raggiungere l'acqua. */
  private drink(a: Animal & { kind: Beast }): boolean {
    const s = SETE[a.kind];
    if (!s) return false;
    const w = this.w;
    if (a.state === SIPS || a.state === SKIMS) {
      a.timer -= DT;
      a.thirst = Math.max(0, a.thirst - (1.25 * DT) / s.sorso);
      // Chi è arrivato in volo finisce di posarsi: a mezz'aria il becco non arriva all'acqua.
      if (a.state === SIPS && a.z > 0) a.z = a.z < 0.02 ? 0 : a.z * 0.7;
      if (a.state === SKIMS) w.go(a, a.x + Math.cos(a.dir) * 6, a.y + Math.sin(a.dir) * 6, 0.5, VERT[a.kind].walk);
      if (a.timer > 0) return true;
      a.timer = 0;
      a.tx = a.x;
      a.ty = a.y;
      a.state = 'esplora';
      compie(w, a);
      return false;
    }
    if (a.state !== TO_WATER) {
      if (a.thirst < 0.35 || (a.thirst < 1 && (a.energy < 0.3 || (w.tick + a.id) % 10))) return false;
      const { d, level } = w.basin(a.x, a.y);
      const near = (d < level + 0.35 && level > 0.35) || w.acqua.stream[w.cell(a.x, a.y)] < 8;
      // All'alba e al tramonto si va all'abbeverata; chi passa accanto all'acqua ne approfitta.
      const dusk = (w.hour > 4.5 && w.hour < 8) || (w.hour > 17 && w.hour < 20.5);
      if (a.thirst < (near ? 0.4 : dusk ? 0.52 : 0.72)) return false;
      this.toWater(a);
    }
    a.timer -= DT;
    if (a.timer <= 0) this.toWater(a);
    const v = VERT[a.kind];
    if (a.kind === 'rondine') {
      const d = w.go(a, a.tx, a.ty, dist(a.tx - a.x, a.ty - a.y) > 16 ? 9 : 0.5, v.walk);
      if (a.z < 1.6 && w.isWater(a.x, a.y)) {
        a.state = SKIMS;
        a.timer = s.sorso;
        w.noteOnce('beve-rondine', YEAR, `La rondine ${a.name} beve senza posarsi: sfiora lo stagno a becco aperto e riprende quota.`, 'nota');
      } else if (d < 1.5) this.toWater(a);
      return true;
    }
    const d = this.move(a, a.tx, a.ty, 0, v.walk * (v.bird ? 1.6 : dist(a.tx - a.x, a.ty - a.y) > 90 ? Math.min(2.4, (0.7 * v.run) / v.walk) : a.thirst > 0.95 || dist(a.tx - a.x, a.ty - a.y) > 50 ? 1.8 : 1.35));
    const flies = ANIMALS[a.kind].flies;
    if (d < 9 && (w.tick + a.id) % 5 === 0 && this.taken(a)) {
      this.toWater(a);
      return true;
    }
    if (flies && a.z > 1) return true;
    // In riva ci si ferma appena l'acqua è a portata di muso.
    const dir = d < 1.2 || (!flies && w.isWater(a.x + Math.cos(a.dir) * 2.6, a.y + Math.sin(a.dir) * 2.6)) ? w.edge(a.x, a.y, a.dir) : null;
    if (dir !== null && this.taken(a, a.x, a.y, 4)) this.toWater(a);
    else if (dir !== null) {
      a.state = SIPS;
      a.dir = dir;
      a.timer = s.sorso * (0.5 + 0.6 * Math.min(1.2, a.thirst));
      a.moving = false;
    } else if (d < 0.6) this.toWater(a);
    return true;
  }
  private toWater(a: Animal): void {
    a.state = TO_WATER;
    a.target = 0;
    [a.tx, a.ty] = this.w.beach(a.x, a.y);
    a.timer = 60;
  }
  /** Se nel posto scelto per bere c'è già qualcuno. */
  private taken(a: Animal, x = a.tx, y = a.ty, r = 5.5): boolean {
    let full = false;
    this.w.around(x, y, r, (b) => {
      if (b !== a && isBeast(b) && b.z < 1.5 && !hidden(b) && (b.state === SIPS || (b.state === TO_WATER && b.id < a.id))) full = true;
    });
    return full;
  }

  /** Chi si ritrova troppo vicino a un suo simile se ne scosta. Madri e figli si sopportano, gli innamorati anche. Vero se cambia strada. */
  private elbow(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if ((w.tick + a.id) % 15) return false;
    const r = (SPACE[a.kind] ?? 0) * (a.kind === 'capriolo' && w.season === 3 ? 0.6 : 1);
    if (!r) return false;
    let vx = 0;
    let vy = 0;
    w.around(a.x, a.y, r, (b, d) => {
      if (b === a || b.kind !== a.kind || hidden(b) || a.partner === b.id || a.crush === b.id || b.crush === a.id) return;
      if (d > r * 0.45 && (b.motherId === a.id || a.motherId === b.id || (a.motherId && a.motherId === b.motherId && !mature(a)))) return;
      // Esattamente sovrapposti: ognuno prende la sua direzione.
      const [ux, uy] = d > 0.1 ? [(a.x - b.x) / d, (a.y - b.y) / d] : [Math.cos(a.id * 2.4), Math.sin(a.id * 2.4)];
      vx += ux * (1.05 - d / r);
      vy += uy * (1.05 - d / r);
    });
    const l = Math.hypot(vx, vy);
    if (l < 0.12) return false;
    const h = Math.atan2(vy, vx) + w.rng.gauss() * 0.5;
    [a.tx, a.ty] = w.flat(Math.min(W - 14, Math.max(14, a.x + Math.cos(h) * r * 0.9)), Math.min(H - 14, Math.max(14, a.y + Math.sin(h) * r * 0.9)), 8);
    a.timer = 5;
    return true;
  }

  /** Chi passa l'inverno sotto terra si avvia in tempo: più è lontano dalla tana, prima parte. */
  private turnsBack(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    const v = VERT[a.kind];
    const den = this.denById.get(a.home);
    const d = den ? dist(den.x - a.x, den.y - a.y) : 0;
    const parte = a.mira === 'inverno' && !a.compiuto;
    // Chi è partito arriva fino alla porta; chi è già lì attorno mangia ancora un po'.
    if (d < (parte ? 4 : 25)) {
      if (parte) compie(w, a);
      return false;
    }
    // Tra giri attorno alle pareti e guadi la strada vera è circa il doppio.
    const early = Math.min(0.16, (d * 2.2) / (v.walk * 1.9) / YEAR);
    // Avvicinandosi il conto si accorcia: chi è già in cammino non ci ripensa per questo, solo per la fame.
    if (!inWindow((w.yearPhase + early + (parte ? 0.05 : 0)) % 1, v.sleeps!) || a.energy < limite(w, a, 'inverno', 0.24, 0.18, d)) return false;
    vuole(w, a, 'inverno');
    this.goHome(a, HOME[a.kind].sleep, v.walk * 1.9);
    return true;
  }

  private hibernate(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    a.energy -= DT / (v.drain * 25);
    if (a.energy <= 0) return w.kill(a, 'fame');
    a.cargo = 0;
    vuole(w, a, 'inverno');
    // In salita e nella neve la strada è lunga: ognuno allunga il passo per arrivare prima del gelo.
    if (!this.goHome(a, 'in letargo', a.kind === 'pipistrello' ? undefined : v.walk * 1.9)) return;
    compie(w, a);
    if (w.tick % 100 === a.id % 100) a.ticks = 0;
    if (a.kind === 'orso') {
      // Partorisce nel sonno e allatta senza svegliarsi.
      for (const k of this.young(a.home)) k.energy = Math.min(1, k.energy + 0.02 * DT);
      if (a.sire) {
        a.load += DT / v.gestation;
        if (a.load >= 1) {
          this.birth(a);
          a.state = 'in letargo';
        }
      }
    }
    const what = { riccio: 'il riccio si è chiuso a palla sotto le foglie: dormirà', orso: 'l’orso è entrato nella tana: dormirà, leggero,', marmotta: 'la marmotta ha tappato la tana con il fieno: con la famiglia dormirà', pipistrello: 'il pipistrello si è avvolto nelle ali, in fondo alla grotta: dormirà' }[a.kind as string];
    if (what) w.noteOnce(`letargo-${a.kind}`, YEAR, `${a.name} ${what} fino a primavera.`, 'stagione');
    else w.noteOnce('letargo-rettili', YEAR, 'Lucertole, bisce e vipere sono scese sotto terra: il loro corpo è freddo quanto il suolo.', 'stagione');
  }

  private child(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    if (this.casa.inViaggio(a)) {
      a.state = HOME[a.kind].inside;
      return;
    }
    if (!this.fuori(a)) a.state = HOME[a.kind].inside;
    if (a.kind === 'cuculo' && a.age < 14 && (w.tick + a.id) % 20 === 0) this.oust(a);
    a.energy -= (DT / (v.drain * 0.9)) * w.toll;
    // In un nido mal fatto il freddo entra, e scaldarsi costa.
    const den = this.denById.get(a.home);
    const spifferi = den ? 1 - this.casa.riparo(den) : 1;
    if (spifferi > 0.2 && w.hereTemp < 8) a.energy -= (DT / v.drain) * 0.6 * spifferi * Math.min(1, (8 - w.hereTemp) / 12);
    if (a.energy <= 0) return w.kill(a, 'fame');
    if (a.age + DT < v.wean) return;
    if (den) den.cura = Math.max(0, den.cura - 0.05);
    // Cresciuto: se il territorio è pieno parte, altrimenti resta.
    const n = this.numbers.get(a.kind) ?? 0;
    if (w.rng.chance(1 - 1 / (1 + (n / this.cap(a.kind)) ** 5))) {
      a.dead = true;
      a.state = 'partito';
      return;
    }
    this.kinfolk(a);
    if (!FOLLOW.has(a.kind) || !w.animal(a.motherId)) a.home = 0;
    a.age = v.wean;
    a.energy = Math.max(a.energy, 0.7);
    a.state = 'esplora';
    a.cooldown = 20;
    if (a.kind === 'cuculo') this.cuckoo.raised++;
    if (SINGERS.has(a.kind)) this.learn(a);
    w.tell(a, 'ha lasciato il nido e la famiglia'.replace('il nido e la famiglia', v.bird ? 'il nido' : 'la tana'));
    w.noteOnce(`svezzati-${a.kind}`, YEAR, v.fledge, 'nascita');
  }

  private birth(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const v = VERT[a.kind];
    a.load = 0;
    a.cooldown = v.wean + 40;
    if (a.kind === 'vipera') {
      const dad = a.sire!;
      const n = Math.round(w.rng.int(...v.litter) / (1 + ((this.numbers.get('vipera') ?? 0) / this.cap('vipera')) ** 3));
      this.bear('vipera', n, a, dad.genes, { mother: a.name, motherId: a.id, father: dad.name, fatherId: dad.id, gen: Math.max(a.gen, dad.gen) + 1, home: 0 });
      a.children += n;
      a.sire = null;
      a.cooldown = 260;
      a.energy -= 0.15;
      a.state = 'ha partorito tra i sassi';
      w.noteOnce('parto-vipera', YEAR, v.birthNote, 'nascita');
      return;
    }
    if (REPTILE.has(a.kind)) {
      w.lay(a, a.x, a.y, 0);
      a.cooldown = a.kind === 'lucertola' ? 110 : 170;
      a.state = 'ha deposto le uova';
      w.noteOnce(`uova-${a.kind}`, YEAR, v.birthNote, 'nascita');
      return;
    }
    if (v.bird) {
      const den = this.denById.get(a.home)!;
      const e = w.lay(a, den.x, den.y, den.z);
      e.home = den.id;
      this.kids.set(den.id, [...this.young(den.id), e]);
      w.tell(a, `ha deposto ${e.clutch} uova`);
      w.noteOnce(`uova-${a.kind}`, YEAR, v.birthNote, 'nascita');
      return;
    }
    const dad = a.sire!;
    // Una madre ben nutrita porta avanti più piccoli.
    const n = Math.max(1, Math.round(w.rng.int(...v.litter) * (0.62 + 0.5 * a.energy) + w.rng.range(-0.3, 0.3)));
    this.bear(a.kind, n, a, dad.genes, { mother: a.name, motherId: a.id, father: dad.name, fatherId: dad.id, gen: Math.max(a.gen, dad.gen) + 1, home: a.home });
    a.children += n;
    const p = w.animal(dad.id);
    if (p) p.children += n;
    w.tell(a, n === 1 ? 'ha partorito un piccolo' : `ha partorito ${n} piccoli`);
    if (p) w.tell(p, n === 1 ? `è diventato padre: un piccolo con ${a.name}` : `è diventato padre: ${n} piccoli con ${a.name}`);
    a.sire = null;
    a.energy -= 0.12;
    w.noteOnce(`parto-${a.kind}`, YEAR, v.birthNote, 'nascita');
  }

  bear(kind: Beast, n: number, at: Animal, dad: Animal['genes'], from: Pick<Animal, 'mother' | 'motherId' | 'father' | 'fatherId' | 'gen' | 'home'>): void {
    const w = this.w;
    for (let i = 0; i < n; i++) {
      const k = w.addAnimal(kind, at.x, at.y, w.mixGenes(at.genes, dad));
      Object.assign(k, from);
      k.z = k.pz = at.z;
      k.energy = 0.8;
      k.state = HOME[kind].inside;
      // Il colore delle uova si eredita dalla madre: è ciò che un pettirosso guarda per scoprire l'inganno.
      if (kind === 'cuculo' || HOSTS.has(kind)) k.genes.hue = (at.genes.hue + w.rng.gauss() * 0.02 + 1) % 1;
      w.tell(k, `è nat${k.female ? 'a' : 'o'} da ${from.mother} e ${from.father}`);
      if (!w.heir(k, from.motherId, from.fatherId, at.genes, dad)) continue;
      const list = this.kids.get(k.home);
      if (list) list.push(k);
      else this.kids.set(k.home, [k]);
    }
    w.births += n;
  }

  /** Le coppie di uccelli e volpi restano insieme e allevano i piccoli in due. */
  mated(f: Animal, m: Animal): void {
    if (!isBeast(f) || !VERT[f.kind].carries) return;
    const den = this.denById.get(f.home) ?? this.settle(f, f.kind);
    m.home = den.id;
    f.load = 0;
  }

  // ------------------------------------------------------------------ fuga

  /** Chi si accorge del pericolo avvisa i vicini, anche di altre specie: il messaggio è lo stesso per tutti. */
  warn(a: Animal & { kind: Beast }, foe: Animal): void {
    this.w.around(a.x, a.y, 34, (b) => {
      if (b === a || !isBeast(b) || !FOES[b.kind]?.of.includes(foe.kind as Beast)) return;
      b.fear = Math.min(1, b.fear + (b.kind === a.kind ? 0.45 : 0.25));
      // Chi viene avvisato da uno dei suoi impara anche dove e di chi avere paura.
      if (b.kind === a.kind && !dependent(b)) this.w.mente.remember(this.w, b, { of: 'pericolo', what: 'avvisato', x: foe.x, y: foe.y, kind: foe.kind, force: 0.35, from: a.name });
    });
  }

  /**
   * La fuga ha tre tempi: finché nessuno l'ha visto un animale si immobilizza; poi corre, scegliendo il folto;
   * al riparo si ferma e aspetta, con il cuore in gola.
   */
  /** Dove sono i cacciatori all'inizio del passo. */
  muster(): void {
    const { hunters } = this;
    if (this.posts.length < hunters.length * 2) this.posts = new Float64Array(hunters.length * 4);
    for (const list of this.#chase.values()) list.length = 0;
    for (let i = 0; i < hunters.length; i++) {
      this.posts[i * 2] = hunters[i].x;
      this.posts[i * 2 + 1] = hunters[i].y;
      for (const k of PREYS.get(hunters[i].kind) ?? []) this.#chase.get(k)!.push(i);
    }
  }
  private escape(a: Animal & { kind: Beast }): boolean {
    const foes = FOES[a.kind];
    if (!foes) return false;
    const w = this.w;
    if (hidden(a) || a.state === UP) {
      if (a.state !== 'trattiene il fiato nella tana' && a.state !== HOME.lucertola.inside && a.state !== UP) return false;
      a.timer -= DT;
      if (a.timer > 0) return true;
      a.state = 'esplora';
      return false;
    }
    const v = VERT[a.kind];
    if (SCEGLIE.has(a.kind)) return this.golosi.allerta(a);
    if (UNGULATI.has(a.kind)) return pensa(w, a, foes, this);
    if (PENSA.has(a.kind)) return this.prudenza(a);
    const running = a.state === 'fugge';
    const { hunters, posts } = this;
    const [ax, ay] = [a.x, a.y];
    const chase = this.#chase.get(a.kind)!;
    // Allo scoperto si vede arrivare il pericolo da lontano; gli audaci lo lasciano avvicinare; chi è in gruppo ha più occhi.
    const wary = clampP2(1.9 - 0.95 * a.genes.bold + 0.5 * a.fear, 0.6, 1.8);
    const range = (cover: number): number =>
      running
        ? foes.near * 1.7 + 6
        : foes.near * a.genes.sense * (a.state === IDLE.marmotta ? 1.7 : 1) * wary * (1.55 - 0.7 * cover) * (1 + 0.06 * Math.min(6, a.band));
    // Quasi sempre non c'è nessuno nemmeno a vederci benissimo: allora non serve guardare quanto è folto il posto.
    let far = range(0) * 1.35 + LEAP;
    let alone = true;
    for (let c = 0; c < chase.length && alone; c++) {
      const r = hunters[chase[c]].target === a.id ? far * INSEGUITO : far;
      alone = Math.abs(posts[chase[c] * 2] - ax) > r || Math.abs(posts[chase[c] * 2 + 1] - ay) > r;
    }
    const cover = alone && !running && a.state !== 'corre al riparo' && a.kind !== 'marmotta' ? 0 : w.paura.cover(w, a.x, a.y);
    let near = range(cover);
    // Il più minaccioso, non sempre il più vicino: chi punta lui conta come se fosse più vicino di quanto è.
    let least = near;
    let foe: Animal | undefined;
    far = near * 1.35 + LEAP;
    if (!alone) for (const i of chase) {
      const b = hunters[i];
      const peso = b.target === a.id && VEDETTE.has(a.kind) && STALKS.has(b.kind as Beast) ? (running ? INSEGUITO : PUNTATO) : 1;
      // A inizio passo era lontano: nemmeno un balzo lo porta qui.
      const gx = posts[i * 2] - ax;
      if (gx > far * peso || gx < -far * peso) continue;
      const gy = posts[i * 2 + 1] - ay;
      if (gy > far * peso || gy < -far * peso) continue;
      // Prima il conto più economico: quasi tutti i cacciatori sono lontani.
      const dx = b.x - a.x;
      const reach = (running ? least : least * 1.35) * peso;
      if (dx > reach || dx < -reach) continue;
      const d = dist(dx, b.y - a.y);
      if (d >= reach) continue;
      const k = b.kind as Beast;
      // Un'aquila posata non spaventa nessuno.
      // Chi gli piomba addosso dall'alto, tra l'erba non lo vede arrivare.
      if (b.dead || b.gone || (k === 'aquila' && !b.moving) || (k === 'volpe' && b.z > 0.5) || !(foes.of.includes(k) || (b.target === a.id && foes.sly.includes(k))) || hidden(b) || SLEEP.test(b.state)) continue;
      // Chi ha già incontrato una volpe la riconosce prima, e quella volpe prima ancora.
      const conta = d / peso / (running ? 1 : w.mente.knows(w, a, b));
      if (conta >= least) continue;
      if (!running) {
        // Lontano si dà un'occhiata ogni mezzo secondo; vicino si sta sempre attenti.
        if (d > foes.near * 1.4 && peso > 1 && (w.tick + a.id) % 5) continue;
        // Dietro un dosso, un tronco o la nebbia non lo si vede: restano le orecchie, che arrivano a metà strada, e meno se striscia.
        const passi = b.state === CREEP ? 1.25 + 1.3 * w.paura.cover(w, b.x, b.y) : 1;
        if (d * passi > foes.near * 0.5 && !w.vista.vede(a, b)) continue;
      }
      least = conta;
      near = d;
      far = least * 1.35 + LEAP;
      foe = b;
    }
    const whistle = this.alarm;
    // Chi si è messo a correre al fischio non si ferma a metà strada.
    const warned = a.kind === 'marmotta' && !foe && a.home > 0 && w.time - whistle.t < (running ? 10 : 2.5) && dist(whistle.x - a.x, whistle.y - a.y) < 50;
    if (!foe && !warned) return this.recover(a, cover);
    // Chi l'ha già seminato e corre verso il folto non ricomincia da capo per un'ombra lontana.
    if (foe && a.state === 'corre al riparo' && foe.target !== a.id && dist(foe.x - a.x, foe.y - a.y) > foes.near) return this.recover(a, cover);
    if (foe && !running && a.state !== STILL && a.state !== HIDING) {
      this.warn(a, foe);
      w.mente.sight(w, a, foe);
      if (a.errand) a.errand = null;
      if (a.kind === 'marmotta' && w.time - whistle.t > 3) {
        // Il fischio salva tutta la colonia, anche chi non ha visto niente.
        this.alarm = { x: a.x, y: a.y, t: w.time };
        w.noteOnce('fischio', YEAR, `Un fischio acuto: la marmotta ${a.name} ha visto ${VERT[foe.kind as Beast].article}. In un attimo il pascolo è vuoto.`, 'pericolo');
      }
    }
    const hunted = foe?.target === a.id;
    if (a.kind === 'orso') {
      if (!foe) return false;
      a.state = STANDS;
      a.moving = false;
      a.dir += Math.atan2(Math.sin(Math.atan2(foe.y - a.y, foe.x - a.x) - a.dir), Math.cos(Math.atan2(foe.y - a.y, foe.x - a.x) - a.dir)) * 0.3;
      w.scene(`orso-${a.id}`, 11, `Il branco circonda l’orso ${a.name}`, a);
      return true;
    }
    // Se chi lo spaventa non se ne va, dopo un po' i nervi cedono.
    const snaps = a.state === STILL && a.fear > 0.98 && w.rng.chance(0.06 * DT);
    if (foe && !running && !snaps && FREEZES.has(a.kind) && !hunted && cover > 0.3 && near > foes.near * 0.42) {
      a.state = STILL;
      a.fear = Math.min(1, a.fear + DT * 0.2);
      a.timer = 3;
      return true;
    }
    // Nascosto bene, non si muove finché non lo sfiorano.
    if (foe && a.state === HIDING && !hunted && near > 4 + 4 * (1 - cover)) {
      a.timer = Math.max(a.timer, 4);
      return true;
    }
    if (!running) {
      a.fear = Math.min(1, a.fear + 0.35);
      if (hunted) w.paura.scare(a.x, a.y, 0.14);
      if (foe) w.mente.remember(w, a, { of: 'pericolo', what: hunted ? 'inseguito' : 'avvisato', x: a.x, y: a.y, who: foe.id, name: foe.name, kind: foe.kind, force: hunted ? 0.95 : 0.5 });
    }
    a.state = 'fugge';
    a.energy -= DT / 160;
    a.breath = Math.max(0, a.breath - DT / (WIND[a.kind] ?? 20));
    // Senza fiato si rallenta, e chi è malato non ne ha mai abbastanza.
    const run = v.run * (0.62 + 0.38 * Math.min(1, a.breath * 2.2));
    const den = this.denById.get(a.home);
    if (a.kind === 'biscia' && foe && foe.kind === 'cicogna' && near < 3 && hunted && w0(w, 0.35)) {
      // Pancia all'aria e lingua fuori: finge di essere morta.
      foe.target = 0;
      foe.timer = 12;
      a.state = 'si finge morta';
      w.noteOnce('finta', YEAR, `La biscia ${a.name} si è rovesciata a pancia in su, con la lingua fuori: si finge morta, e la cicogna ci è cascata.`, 'nota');
      return true;
    }
    if (a.kind === 'cinghiale' && foe && near < 7 && hunted && mature(a) && a.energy > 0.45 && w.rng.chance(0.25 * a.genes.bold * a.genes.size * DT * 4)) {
      // Un adulto si gira e carica: i lupi preferiscono non rischiare.
      foe.target = 0;
      foe.timer = 9;
      foe.breath = 0.3;
      foe.energy -= 0.03;
      a.dir = Math.atan2(foe.y - a.y, foe.x - a.x);
      a.state = 'carica il lupo';
      w.tell(a, `ha caricato il lupo ${foe.name} e l’ha fatto scappare`);
      w.scene(`carica-${a.id}`, 9, `Il cinghiale ${a.name} carica il lupo ${foe.name}`, a);
      w.noteOnce('carica', YEAR / 2, `Il cinghiale ${a.name} si è girato e ha caricato: il lupo ${foe.name} ha preferito lasciar perdere.`, 'pericolo');
      return true;
    }
    if ((a.kind === 'topo' || a.kind === 'lucertola' || a.kind === 'marmotta') && den && dist(den.x - a.x, den.y - a.y) < (warned ? 80 : 40)) {
      if (w.go(a, den.x, den.y, 0, run) < 1) {
        a.state = a.kind === 'lucertola' ? HOME.lucertola.inside : 'trattiene il fiato nella tana';
        a.timer = 7 + 8 * a.fear;
      }
      return true;
    }
    if (!foe) return false;
    if (a.kind === 'scoiattolo') {
      const t = w.nearestTree(a.x, a.y, 40);
      if (t) {
        if (this.move(a, t.x + (a.id % 2 ? 1.4 : -1.4), t.y + 0.8, 13 * t.s, run) < 0.8 && a.z > 4) {
          a.state = UP;
          a.timer = 6 + 6 * a.fear;
          a.moving = false;
        }
        return true;
      }
    }
    if (a.kind === 'camoscio') {
      // Fugge verso le pareti, dove i lupi non sanno seguirlo.
      let top = -Infinity;
      // La roccia può essere più in là di un balzo: se ne vede una, si punta quella.
      const cliff = this.crag(a, foe);
      let to = cliff ? Math.atan2(cliff[1] - a.y, cliff[0] - a.x) : 0;
      for (let i = 0; i < 8 && !cliff; i++) {
        const h = (i / 8) * Math.PI * 2;
        const [x, y] = [a.x + Math.cos(h) * 16, a.y + Math.sin(h) * 16];
        if (!w.inside(x, y, 8)) continue;
        const s = -0.7 * Math.max(0, w.steep(x, y) - 1.5) + w.terra.rock[w.cell(x, y)] * 1.6 + w.terra.height[w.cell(x, y)] * 1.2 + Math.cos(h - Math.atan2(a.y - foe.y, a.x - foe.x));
        if (s <= top) continue;
        top = s;
        to = h;
      }
      if (w.terra.rock[w.cell(a.x, a.y)] > CLIFF && near > 5 && w.steep(a.x, a.y) < 1.9) {
        a.state = 'al sicuro sulla parete';
        w.noteOnce('parete', YEAR, `Il camoscio ${a.name} è salito sulla roccia nuda, e il lupo si è fermato sotto.`, 'nota');
        return true;
      }
      w.go(a, a.x + Math.cos(to) * 9, a.y + Math.sin(to) * 9, 0, run);
      return true;
    }
    // Ogni mezzo secondo riconsidera la strada: verso il folto, lontano da chi insegue.
    if (!running || (w.tick + a.id) % 5 === 0 || dist(a.tx - a.x, a.ty - a.y) < 2) [a.tx, a.ty] = w.paura.refuge(w, a, foe.x, foe.y);
    // La lepre corre a zigzag, gli altri quasi dritti.
    const zig = Math.sin(w.time * 3 + a.id) * (a.kind === 'lepre' ? 0.75 : 0.15);
    const dir = Math.atan2(a.ty - a.y, a.tx - a.x) + zig;
    w.go(a, a.x + Math.cos(dir) * 9, a.y + Math.sin(dir) * 9, 0, run);
    return true;
  }

  /**
   * Un lupo che passa, anche sazio, non lo si aspetta: chi lo vede smette quello che fa e si porta al largo, di buon passo.
   * Così nessuno va a brucare, a bere o a corteggiare accanto a chi potrebbe mangiarlo.
   */
  private shun(a: Animal & { kind: Beast }): boolean {
    const dreads = DREADS[a.kind];
    if (!dreads || PENSA.has(a.kind) || hidden(a) || SLEEP.test(a.state)) return false;
    const w = this.w;
    const away = a.state === ALOOF;
    if ((w.tick + a.id) % 5 === 0) {
      const { near } = FOES[a.kind]!;
      // Chi è allo stremo rischia di più; chi si è già mosso si ferma solo quando è lontano davvero.
      const far = near * LARGO * a.genes.sense * (1.25 - 0.5 * w.paura.cover(w, a.x, a.y)) * (a.energy < 0.15 ? 0.75 : 1) * (away ? 1.3 : 1);
      let foe: Animal | undefined;
      let least = far;
      for (const b of this.feared) {
        const dx = b.x - a.x;
        if (dx > least || dx < -least || b === a || b.dead || b.gone || !dreads.has(b.kind as Beast) || hidden(b) || b.age < VERT[b.kind as Beast].wean) continue;
        let d = dist(dx, b.y - a.y);
        // Chi dorme fa meno paura. Chi striscia coperto non si vede, e a quello pensa la vista.
        if (SLEEP.test(b.state)) d *= 2;
        if (d >= least || (d > 14 && !w.vista.vede(a, b))) continue;
        least = d;
        foe = b;
      }
      if (!foe) return away ? this.calm(a) : false;
      if (!away) {
        a.target = 0;
        a.crush = 0;
        a.perch = 0;
        a.rival = 0;
        a.errand = null;
        a.fear = Math.min(1, a.fear + 0.12);
      }
      a.state = ALOOF;
      [a.tx, a.ty] = (a.kind === 'camoscio' && this.crag(a, foe)) || w.paura.refuge(w, a, foe.x, foe.y);
    } else if (!away) return false;
    w.go(a, a.tx, a.ty, 0, VERT[a.kind].walk * 1.7);
    return true;
  }

  /** Nessuno in vista: chi stava scappando raggiunge un riparo, si nasconde, e solo dopo un po' riprende a vivere. */
  recover(a: Animal & { kind: Beast }, cover: number): boolean {
    const w = this.w;
    if (a.state === 'fugge') {
      if (a.kind === 'camoscio' || a.kind === 'marmotta' || a.kind === 'scoiattolo') return false;
      a.state = cover > 0.42 ? HIDING : 'corre al riparo';
      a.timer = 5 + 11 * a.fear;
      a.target = 0;
      w.paura.escapes++;
      w.tell(a, `è scampat${a.female ? 'a' : 'o'} a un agguato`);
      if (a.kind === 'capriolo' || a.kind === 'lepre') w.noteOnce(`scampo-${a.kind}`, YEAR / 2, a.kind === 'lepre' ? `La lepre ${a.name} si è infilata nel folto e non si muove più. Chi la cercava ci è passato accanto.` : `Il capriolo ${a.name} ha seminato chi lo inseguiva ed è fermo tra gli alberi, col fiato corto. Per un po’ non tornerà a brucare laggiù.`, 'nota');
    }
    if (a.state === 'corre al riparo') {
      a.timer -= DT;
      if ((w.tick + a.id) % 8 === 0 || dist(a.tx - a.x, a.ty - a.y) < 1.5) [a.tx, a.ty] = w.paura.refuge(w, a, a.x - Math.cos(a.dir) * 9, a.y - Math.sin(a.dir) * 9);
      if (cover > 0.42) a.state = HIDING;
      else if (a.timer <= 0) return this.calm(a);
      else w.go(a, a.tx, a.ty, 0, VERT[a.kind].run * 0.6);
      return true;
    }
    if (a.state === HIDING || a.state === STILL) {
      a.timer -= DT;
      if (a.timer > 0) return true;
      // La fame dice di uscire, la paura di restare: finché sono pari fa tutt'altro. È l'attività di sostituzione degli etologi.
      if (!ABITUDINI[a.kind] || a.energy > 0.7 || a.fear < 0.3 || VERT[a.kind].bird) return this.calm(a);
      a.state = INCERTO;
      a.timer = 1.5 + 2.5 * a.fear * (2 - a.genes.bold);
      return true;
    }
    if (a.state === INCERTO) {
      a.timer -= DT;
      return a.timer > 0 || this.calm(a);
    }
    if (a.state === 'carica il lupo' || a.state === STANDS) return this.calm(a);
    return false;
  }
  calm(a: Animal): false {
    a.state = 'esplora';
    a.timer = 0;
    return false;
  }

  // ------------------------------------------------------------ vita sociale

  /** Nella stagione degli amori due maschi vicini non si ignorano. */
  private challenge(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    const { mente } = w;
    if (a.cooldown > 0 || a.energy < 0.45 || !mature(a) || (w.tick + a.id) % 10) return false;
    const b = this.others(a.kind).find((o) => o !== a && !o.female && !o.rival && !o.partner && !o.dead && !hidden(o) && o.cooldown <= 0 && o.energy > 0.4 && mature(o) && o.state !== 'fugge' && dist(o.x - a.x, o.y - a.y) < 22 && !mente.yields(w, a, o) && !mente.yields(w, o, a));
    if (!b) return false;
    a.rival = b.id;
    b.rival = a.id;
    a.timer = b.timer = a.kind === 'lepre' ? 5 : 8;
    return true;
  }
  private duel(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const b = w.animal(a.rival);
    if (!b || b.dead || b.rival !== a.id) {
      a.rival = 0;
      return;
    }
    a.state = DUELS[a.kind]!;
    const gap = a.kind === 'lepre' ? 2.6 : a.kind === 'cinghiale' ? 5 : 5.6;
    const side = a.id < b.id ? -1 : 1;
    const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    // Si allontanano di un passo e tornano a colpirsi.
    const beat = 1 + 0.35 * Math.max(0, Math.sin(w.time * 5));
    if (w.go(a, mx + side * gap * 0.5 * beat, my, 0, VERT[a.kind].walk * 1.3) < 3) {
      a.dir = side < 0 ? 0 : Math.PI;
      a.timer -= DT;
    }
    if (a.id < b.id) w.scene(`duello-${a.id}`, 7, `${a.name} e ${b.name}, ${ANIMALS[a.kind].plural.toLowerCase()}, si battono per una femmina`, a);
    if (a.id < b.id && (w.tick + a.id) % 10 === 0) this.crowd(a, b);
    if (a.timer > 0 || a.id > b.id) return;
    const might = (o: Animal): number => o.genes.size ** 2 * (0.5 + o.energy) * w.salute.vigor(o) * (o.age > o.maxAge * 0.8 ? 0.75 : 1);
    const wins = w.rng.chance(might(a) ** 2 / (might(a) ** 2 + might(b) ** 2));
    const [won, lost] = wins ? [a, b] : [b, a];
    a.rival = b.rival = 0;
    a.timer = b.timer = 0;
    this.duels++;
    won.state = lost.state = 'esplora';
    won.energy -= 0.04;
    lost.energy -= 0.06;
    lost.cooldown = 70;
    lost.fear = Math.min(1, lost.fear + 0.3);
    lost.tx = lost.x + (lost.x - won.x) * 6;
    lost.ty = lost.y + (lost.y - won.y) * 6;
    const at = { x: won.x, y: won.y };
    w.mente.remember(w, won, { of: 'rivale', what: 'vittoria', ...at, who: lost.id, name: lost.name, kind: lost.kind, force: 0.7 });
    w.mente.remember(w, lost, { of: 'rivale', what: 'sconfitta', ...at, who: won.id, name: won.name, kind: won.kind, force: 0.95 });
    // Chi guardava sa chi è il più forte, senza aver preso un colpo.
    for (const o of this.others(a.kind)) if (o.errand?.why === 'guarda' && (o.errand.who === a.id || o.errand.who === b.id)) {
      w.mente.remember(w, o, { of: 'rivale', what: 'spettatore', ...at, who: won.id, name: won.name, kind: won.kind, force: 0.6 });
      o.errand = null;
    }
    w.tell(won, `ha battuto ${lost.name} in un duello`);
    w.tell(lost, `ha perso un duello contro ${won.name}`);
    w.noteOnce(`duello-${a.kind}`, YEAR, a.kind === 'lepre' ? `Le lepri ${a.name} e ${b.name} si sono prese a pugni in piedi sulle zampe: ha vinto ${won.name}.` : `${a.name} e ${b.name} si sono battuti per una femmina: ha vinto ${won.name}, e ${lost.name} se n’è andato a testa bassa.`, 'nota');
  }

  /** Chi vive in gruppo non perde di vista gli altri. Vero se ha scelto dove andare. */
  private gather(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if (!(HERD.has(a.kind) || SOCIAL.has(a.kind)) || VERT[a.kind].bird || (w.tick + a.id) % 40) return;
    a.band = 0;
    // Fuori dal gruppo si cercano solo quelli a cui si è legati.
    const loose = !HERD.has(a.kind) || (a.kind === 'capriolo' && w.season !== 3);
    let mate: Animal | undefined;
    let near = 150;
    for (const b of this.others(a.kind)) {
      if (b === a || b.dead || hidden(b)) continue;
      let d = dist(b.x - a.x, b.y - a.y);
      if (d < 26) a.band++;
      if (d > 150) continue;
      const bond = w.mente.bond(w, a, b);
      // Chi divide la tana fa gruppo anche se non è cresciuto insieme: così un branco si riconosce.
      const pack = a.kind === 'lupo' && !!a.home && a.home === b.home;
      if (loose && !pack && bond < 0.2) continue;
      if (d < 26 && (!loose || pack) && a.energy > 0.4) w.mente.remember(w, a, { of: 'compagno', what: 'gruppo', x: b.x, y: b.y, who: b.id, name: b.name, kind: b.kind, force: 0.4 });
      d = Math.max(0, d - 45 * bond);
      if (d < near) {
        near = d;
        mate = b;
      }
    }
    if (mate && near > 13) {
      // Ognuno si mette da un lato diverso: un branco è largo, non un mucchio.
      const h = a.id * 2.4 + w.rng.gauss() * 0.5;
      const r = (SPACE[a.kind] ?? 7) * w.rng.range(0.8, 1.5);
      [a.tx, a.ty] = w.flat(mate.x + Math.cos(h) * r, mate.y + Math.sin(h) * r, 9);
      a.timer = 7;
    } else if (a.kind === 'capriolo' && a.band > 2) w.noteOnce('branco-inverno', YEAR, 'D’inverno i caprioli, di solito solitari, si radunano: con più occhi si può brucare più tranquilli.', 'nota');
  }

  /** I giovani si rincorrono, si mordono piano, si nascondono: così imparano a cacciare e a scappare. */
  private play(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if (!PLAYS.has(a.kind) || a.age > VERT[a.kind].adult || a.energy < 0.6 || a.fear > 0.3) return false;
    let b = a.crush ? w.animal(a.crush) : undefined;
    if (!b || b.dead || hidden(b) || dist(b.x - a.x, b.y - a.y) > 40) {
      a.crush = 0;
      if ((w.tick + a.id) % 15) return false;
      b = this.others(a.kind).find((o) => o !== a && !o.dead && !hidden(o) && o.age < VERT[a.kind].adult && dist(o.x - a.x, o.y - a.y) < 34);
      if (!b) return false;
      a.crush = b.id;
    }
    // Ogni pochi secondi i ruoli si scambiano.
    const chases = Math.sin(w.time * 0.7 + Math.min(a.id, b.id)) > 0 === a.id < b.id;
    a.state = chases ? 'gioca: rincorre un compagno' : 'gioca: scappa da un compagno';
    const h = w.time * 1.4 + a.id;
    if ((w.tick + a.id) % 50 === 0) w.mente.remember(w, a, { of: 'compagno', what: 'gioco', x: a.x, y: a.y, who: b.id, name: b.name, kind: b.kind, force: 0.55 });
    if (chases) w.go(a, b.x, b.y, 0, VERT[a.kind].run * 0.6);
    else w.go(a, a.x + (a.x - b.x) * 0.5 + Math.cos(h) * 7, a.y + (a.y - b.y) * 0.5 + Math.sin(h) * 6, 0, VERT[a.kind].run * 0.55);
    w.scene(`gioco-${Math.min(a.id, b.id)}`, 4, `Giovani ${ANIMALS[a.kind].plural.toLowerCase()} che giocano`, a);
    return true;
  }

  /** Un piccolo impara il canto dai maschi che ha intorno, con qualche errore: così nascono i dialetti. */
  private learn(a: Animal): void {
    const w = this.w;
    let sum = 0;
    let n = 0;
    for (const b of this.others(a.kind as Beast)) {
      if (b.female || b === a || dist(b.x - a.x, b.y - a.y) > 170) continue;
      sum += b.song;
      n++;
    }
    if (n) a.song = sum / n;
    a.song = Math.min(1, Math.max(0, a.song + w.rng.gauss() * (w.rng.chance(0.06) ? 0.25 : 0.025)));
  }

  /** Il corvo si posa sulla schiena dei grandi erbivori e li libera dalle zecche: lui mangia, loro stanno meglio. */
  private groom(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    let b = a.crush ? w.animal(a.crush) : undefined;
    if (!b || b.dead || hidden(b) || b.ticks < 0.05 || b.state === 'fugge' || a.energy < 0.2) {
      a.crush = 0;
      if (a.energy < 0.35 || (w.tick + a.id) % 40) return false;
      b = [...this.others('capriolo'), ...this.others('cinghiale')].find((o) => o.ticks > 0.3 && !o.dead && !hidden(o) && o.state !== 'fugge' && dist(o.x - a.x, o.y - a.y) < 130);
      if (!b) return false;
      a.crush = b.id;
    }
    const top = b.kind === 'capriolo' ? 8.6 : 7;
    const d = dist(b.x - a.x, b.y - a.y);
    a.state = 'vola verso un dorso pieno di zecche';
    if (w.go(a, b.x, b.y + 0.2, d > 9 ? 14 : top, d > 3 ? VERT.corvo.walk : 9) > 1.6) return true;
    a.state = `toglie le zecche a ${b.name}`;
    a.z = top;
    a.dir = b.dir;
    b.ticks = Math.max(0, b.ticks - 0.05 * DT);
    a.energy = Math.min(1, a.energy + 0.02 * DT);
    w.scene(`pulizia-${a.id}`, 6, `Il corvo ${a.name} toglie le zecche a ${b.name}`, a);
    w.noteOnce('pulizia', YEAR, `Il corvo ${a.name} è salito in groppa a ${b.name} e becca le zecche una a una. Conviene a tutti e due.`, 'nota');
    return true;
  }

  /** Dove c'è chi fatica, c'è chi approfitta: il corvo segue i lupi, il pettirosso il cinghiale che scava. */
  private tagAlong(a: Animal & { kind: Beast }, capo?: Animal): boolean {
    const w = this.w;
    const crow = a.kind === 'corvo';
    // Il corvo ha già scelto chi seguire; il pettirosso va dietro al primo cinghiale che scava.
    if (!capo && a.kind !== 'pettirosso') return false;
    const lead = capo ?? this.others('cinghiale').find((b) => !b.dead && !hidden(b) && b.state === DIG && dist(b.x - a.x, b.y - a.y) < 75);
    if (!lead) return false;
    if (crow) {
      a.state = 'segue i lupi dall’alto';
      const t = w.time * 0.5 + a.id;
      this.move(a, lead.x + Math.cos(t) * 13, lead.y + Math.sin(t) * 10, 17, VERT.corvo.walk);
      w.noteOnce('corvi-lupi', YEAR, `Il corvo ${a.name} segue il branco dall’alto. I lupi cacceranno anche per lui.`, 'nota');
    } else {
      a.state = 'segue il cinghiale che scava';
      w.go(a, lead.x + (a.id % 2 ? 4 : -4), lead.y + 1.5, 0, 9);
      a.energy = Math.min(1, a.energy + 0.02 * DT);
      w.scene(`pettirosso-${a.id}`, 4, `Il pettirosso ${a.name} segue il cinghiale ${lead.name}`, a);
      w.noteOnce('commensale', YEAR, `Il pettirosso ${a.name} saltella dietro al cinghiale ${lead.name}: ogni zolla rivoltata è una tavola apparecchiata.`, 'nota');
    }
    return true;
  }

  // ---------------------------------------------------------------- memoria

  /** Uscendo dalla tana ognuno porta con sé chi c'era dentro. */
  private kinfolk(a: Animal & { kind: Beast }): void {
    const { mente } = this.w;
    const w = this.w;
    const know = (p: Animal, q: Animal, what: Fatto, force: number): void => void mente.remember(w, p, { of: 'compagno', what, x: q.x, y: q.y, who: q.id, name: q.name, kind: q.kind, force });
    const mum = w.animal(a.motherId);
    if (mum && !mum.dead && mum.kind === a.kind) {
      know(a, mum, 'madre', 0.95);
      know(mum, a, 'figlio', 0.75);
    }
    for (const b of this.young(a.home).concat(this.others(a.kind))) {
      if (b === a || b.dead || b.motherId !== a.motherId || b.kind !== a.kind || !b.motherId || Math.abs(b.age - a.age) > 30) continue;
      know(a, b, 'fratello', 0.7);
      if (!dependent(b)) know(b, a, 'fratello', 0.7);
    }
  }

  private free(a: Animal): boolean {
    return !preso(a) && !a.target && !a.partner && !a.cargo && !a.rival && !a.errand && !a.crush && a.fear < 0.4;
  }

  /** Un ricordo riaffiora, e a volte cambia ciò che l'animale sta per fare. */
  private relive(a: Animal & { kind: Beast }): void {
    const w = this.w;
    // Chi ha sete non si lascia distrarre.
    if (a.state === TO_WATER || a.state === SIPS || a.state === SKIMS) return;
    const m = w.mente.surface(w, a);
    if (!m) {
      this.search(a);
      return;
    }
    const force = vivo(a, m, w.time);
    if (m.of === 'pericolo') {
      if (!FOES[a.kind] && m.what !== 'confine') return;
      // Il cuore accelera, e i passi vanno da un'altra parte.
      a.fear = Math.min(1, a.fear + 0.3 * force);
      const d = Math.max(1, dist(a.x - m.x, a.y - m.y));
      a.tx = a.x + ((a.x - m.x) / d) * 24;
      a.ty = a.y + ((a.y - m.y) / d) * 24;
      a.timer = 5;
      return;
    }
    if (!this.free(a)) return;
    if (m.of === 'lutto' && SOCIAL.has(a.kind) && a.energy > 0.35) {
      a.errand = this.plan('veglia', m, m.what === 'perso' ? `si ferma dove è mort${m.name.endsWith('a') ? 'a' : 'o'} ${m.name}` : `aspetta ancora ${m.name}`, 4, 14);
      return;
    }
    const b = m.who ? w.animal(m.who) : undefined;
    if (!b || b.dead) return;
    if (m.of === 'compagno' && SOCIAL.has(a.kind) && isBeast(b) && this.free(b) && a.energy > 0.4 && (!VERT[a.kind].bird || (a.z < 3 && b.z < 3))) {
      const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      const side = a.x < b.x ? -1 : 1;
      const gap = a.kind === 'marmotta' ? 1.6 : 2.7;
      a.errand = { why: 'saluta', x: x + side * gap, y, who: b.id, name: b.name, until: w.time + 9, hold: 2.6, label: `saluta ${b.name}` };
      b.errand = { why: 'saluta', x: x - side * gap, y, who: a.id, name: a.name, until: w.time + 9, hold: 2.6, label: `saluta ${a.name}` };
      const back = w.mente.about(w, b, 'compagno', a.id);
      if (back) w.mente.flash(w, b, back);
      this.greetings++;
      w.scene(`saluto-${Math.min(a.id, b.id)}`, 5, `${a.name} e ${b.name}, ${ANIMALS[a.kind].plural.toLowerCase()}, si ritrovano`, a);
    } else if (m.of === 'rivale' && w.mente.yields(w, a, b) && mature(a) && DUELS[a.kind] && !a.female) {
      const d = Math.max(1, dist(a.x - b.x, a.y - b.y));
      a.errand = { why: 'cede', x: Math.min(W - 14, Math.max(14, a.x + ((a.x - b.x) / d) * 22)), y: Math.min(H - 14, Math.max(14, a.y + ((a.y - b.y) / d) * 18)), who: b.id, name: b.name, until: w.time + 6, hold: 0, label: `cede il passo a ${b.name}` };
      w.noteOnce(`cede-${a.kind}`, YEAR, `${a.name} ha riconosciuto ${b.name}, che l’aveva già battuto, e ha ceduto il passo: nessuno dei due si è fatto male.`, 'nota');
    }
  }

  private plan(why: Impegno['why'], m: Ricordo, label: string, hold: number, secs: number): Impegno {
    return { why, x: m.x, y: m.y, who: m.who, name: m.name, until: this.w.time + secs, hold, label };
  }

  /** Se un compagno non si vede più, va a cercarlo dove l'ha lasciato. */
  private search(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if (!SOCIAL.has(a.kind) || !this.free(a) || a.energy < 0.5 || (w.tick + a.id) % 50) return;
    for (const m of a.memory) {
      if (m.of !== 'compagno') continue;
      const b = w.animal(m.who);
      if (b && !b.dead) {
        // L'ultimo posto in cui l'ha visto.
        if (!hidden(b) && dist(b.x - a.x, b.y - a.y) < 40) (m.x = b.x), (m.y = b.y);
        continue;
      }
      if (vivo(a, m, w.time) < 0.4 || this.away.some((o) => o.id === m.who) || dist(m.x - a.x, m.y - a.y) > VERT[a.kind].range * 0.5) continue;
      a.errand = this.plan('cerca', m, `cerca ancora ${m.name}`, 5, 40);
      w.mente.flash(w, a, m);
      w.scene(`cerca-${a.id}`, 6, `${a.name} cerca ${m.name}, che non torna`, a);
      return;
    }
  }

  /** Muore un vertebrato: chi c'era se ne ricorda, chi gli era legato si ferma accanto a lui. */
  mourn(dead: Animal & { kind: Beast }): void {
    const w = this.w;
    const { mente } = w;
    if (dead.killer && dead.killer in VERT) {
      const foe = dead.killer as Beast;
      w.around(dead.x, dead.y, 34, (b) => {
        if (b === dead || !isBeast(b) || dependent(b) || hidden(b) || !FOES[b.kind] || !(FOES[b.kind]!.of.includes(foe) || FOES[b.kind]!.sly.includes(foe))) return;
        mente.remember(w, b, { of: 'pericolo', what: 'preso', x: dead.x, y: dead.y, kind: foe, name: dead.kind === b.kind ? dead.name : '', force: dead.kind === b.kind ? 0.85 : 0.5 });
      });
    }
    if (!SOCIAL.has(dead.kind)) return;
    for (const b of this.others(dead.kind)) {
      if (b === dead || b.dead || dist(b.x - dead.x, b.y - dead.y) > 80) continue;
      const m = mente.about(w, b, 'compagno', dead.id);
      if (!m) continue;
      const force = Math.min(1, 0.4 + 0.6 * vivo(b, m, w.time));
      mente.forget(b, m);
      const grief = mente.remember(w, b, { of: 'lutto', what: 'perso', x: dead.x, y: dead.y, who: dead.id, name: dead.name, kind: dead.kind, force });
      w.tell(b, `ha perso ${dead.name}`);
      if (!grief || hidden(b)) continue;
      mente.flash(w, b, grief);
      if (b.rival || b.partner) continue;
      b.errand = this.plan('veglia', grief, `veglia ${dead.name}`, 12, 34);
      this.vigils++;
      w.scene(`veglia-${dead.id}`, 8, `${b.name} veglia ${dead.name}`, b);
      w.noteOnce(`veglia-${dead.kind}`, YEAR, `${b.name} è rimast${b.female ? 'a' : 'o'} accanto a ${dead.name} dopo la sua morte. Se ne ricorderà ripassando di qui.`, 'morte', b);
    }
  }

  /** Va dove il ricordo lo porta. Vero finché è occupato. */
  private errand(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    const e = a.errand!;
    if (w.time > e.until || (a.fear > 0.75 && e.why !== 'cede' && e.why !== 'veglia') || a.energy < 0.12) {
      a.errand = null;
      this.calm(a);
      return false;
    }
    const v = VERT[a.kind];
    const near = e.why === 'veglia' ? 3 + (a.id % 3) * 1.4 : e.why === 'guarda' ? 11 + (a.id % 4) * 2 : e.why === 'cibo' ? 7 : 1.2;
    if (dist(e.x - a.x, e.y - a.y) > near) {
      a.state = e.why === 'scorta' ? 'ricorda dove ha sepolto una scorta' : e.why === 'cibo' ? 'torna in un posto che ricorda' : e.label;
      this.move(a, e.x, e.y, 0, v.walk * (e.why === 'cede' || e.why === 'scorta' ? 1.4 : e.why === 'saluta' ? 1.2 : 1.1));
      return true;
    }
    if (e.why === 'cibo') return this.arrived(a, e);
    a.moving = false;
    a.state = e.why === 'scorta' ? 'dissotterra una scorta' : e.label;
    if (e.why === 'saluta' || e.why === 'guarda' || e.why === 'veglia') {
      const b = e.why === 'veglia' ? e : (w.animal(e.who) ?? e);
      a.dir = Math.atan2(b.y - a.y, b.x - a.x);
    }
    e.hold -= DT;
    if (e.hold > 0) return true;
    a.errand = null;
    this.calm(a);
    const m = a.memory.find((o) => o.who === e.who && o.of === (e.why === 'scorta' ? 'scorta' : 'compagno'));
    if (e.why === 'scorta') {
      if (m) w.mente.forget(a, m);
      if (w.mente.unearth(a, e.who)) {
        a.energy = Math.min(1, a.energy + (a.kind === 'topo' ? 0.34 : 0.3));
        w.noteOnce(`scorta-${a.kind}`, YEAR, `${a.name}, ${v.article}, è andat${a.female ? 'a' : 'o'} dritt${a.female ? 'a' : 'o'} a una scorta sepolta in autunno: se la ricordava.`, 'nota');
        w.tell(a, 'ha ritrovato una scorta sepolta in autunno');
      }
    } else if (e.why === 'saluta') {
      a.fear = Math.max(0, a.fear - 0.2);
      if (m) w.mente.remember(w, a, { ...m, x: a.x, y: a.y, force: Math.min(1, m.force) });
    } else if (e.why === 'cerca') {
      if (m) w.mente.forget(a, m);
      const lost = w.mente.remember(w, a, { of: 'lutto', what: 'sparito', x: e.x, y: e.y, who: e.who, name: e.name, kind: a.kind, force: 0.6 });
      if (lost) w.mente.flash(w, a, lost);
      w.tell(a, `ha cercato ${e.name}, senza trovarl${e.name.endsWith('a') ? 'a' : 'o'}`);
    }
    return false;
  }

  /** Arrivato: se il posto è ancora buono il ricordo si rinforza, altrimenti comincia a svanire. */
  private arrived(a: Animal & { kind: Beast }, e: Impegno): false {
    const w = this.w;
    a.errand = null;
    a.perch = 0;
    this.calm(a);
    const m = a.memory.find((o) => o.of === 'cibo' && o.x === e.x && o.y === e.y);
    if (!m) return false;
    if (m.what === 'erba' && w.paura.grass[w.paura.zone(a.x, a.y)] > 0.5) {
      m.n++;
      m.t = w.time;
    } else m.force *= m.what === 'erba' ? 0.4 : 0.75;
    return false;
  }

  /** Torna dove una volta ha mangiato bene. */
  private revisit(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if (a.errand || a.fear > 0.5) return false;
    const reach = Math.min(260, VERT[a.kind].range * 0.7);
    const m = w.mente.pantry(w, a, reach);
    if (!m) return false;
    a.errand = this.plan('cibo', m, '', 0, 12 + dist(m.x - a.x, m.y - a.y) / (VERT[a.kind].walk * 0.8));
    w.mente.flash(w, a, m);
    return true;
  }

  /** Con il freddo si torna alle scorte, finché ci si ricorda dove sono. */
  private dig(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if (a.errand || (w.season !== 3 && w.yearPhase > 0.1) || (w.tick + a.id) % 10) return false;
    const m = w.mente.cache(w, a, 170);
    if (!m) return false;
    a.errand = this.plan('scorta', m, '', 3, 10 + dist(m.x - a.x, m.y - a.y) / (VERT[a.kind].walk * 0.8));
    w.mente.flash(w, a, m);
    return true;
  }

  /** Usciti dalla tana, i piccoli vanno in fila dietro alla madre. Vero se la stanno seguendo. */
  private trail(a: Animal & { kind: Beast }): boolean {
    // Chi sta già tornando a dormire non riesce per correrle dietro.
    if (!FOLLOW.has(a.kind) || mature(a) || (a.mira === 'sonno' && !a.compiuto)) return false;
    const w = this.w;
    const v = VERT[a.kind];
    const mum = a.age < v.wean + 0.55 * (v.adult - v.wean) ? w.animal(a.motherId) : undefined;
    if (!mum || mum.dead || mum.gone || mum.kind !== a.kind) {
      // Cresciuto, o rimasto solo: si cerca una casa sua. I lupi restano nel branco.
      // Gli id crescono: una tana più vecchia di lui è quella in cui è nato, una più giovane se l'è trovata da solo.
      if (a.home && a.home < a.id && a.kind !== 'lupo') a.home = 0;
      return false;
    }
    if (hidden(mum) || a.energy < 0.3) return false;
    const d = dist(mum.x - a.x, mum.y - a.y);
    if (d > 240 || SLEEP.test(mum.state)) return false;
    if (d < 18 && (w.tick + a.id) % 60 === 0 && w.rng.chance(Math.min(0.9, 0.55 * a.genes.mind))) {
      const got = w.mente.teach(w, mum, a);
      if (got) {
        w.mente.flash(w, a, got);
        w.tell(a, got.of === 'pericolo' ? `ha imparato da ${mum.name} un posto da evitare` : `ha imparato da ${mum.name} un posto dove mangiare`);
        w.noteOnce(`insegna-${a.kind}`, YEAR, `${a.name} segue ${mum.name}, sua madre, e impara da lei ${got.of === 'pericolo' ? 'da quale posto stare lontano' : 'dove si mangia bene'}.`, 'nascita');
      }
    }
    // Vicino a lei mangia e gioca; se resta indietro la raggiunge.
    if (d < (mum.moving ? 6 : 13) || (!mum.moving && a.energy < 0.6 && d < 24)) return false;
    const place = 3 + (a.id % 5) * 2.1;
    a.state = 'segue la madre';
    a.target = 0;
    w.go(a, mum.x - Math.cos(mum.dir) * place, mum.y - Math.sin(mum.dir) * place * 0.8, 0, d > 22 ? v.run * 0.8 : Math.max(v.walk * 1.25, 5));
    if (d < 20 && a.id % 5 === 0) w.scene(`fila-${mum.id}`, 5, `I piccoli di ${mum.name} la seguono in fila`, mum);
    return true;
  }

  /** Chi è vicino a un duello smette di fare quel che faceva e guarda. */
  private crowd(a: Animal & { kind: Beast }, b: Animal): void {
    const w = this.w;
    for (const o of this.others(a.kind)) {
      if (o === a || o === b || o.dead || hidden(o) || !this.free(o) || SLEEP.test(o.state) || o.energy < 0.35 || dist(o.x - a.x, o.y - a.y) > 42) continue;
      o.errand = { why: 'guarda', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, who: a.id, name: a.name, until: w.time + 9, hold: 9, label: 'guarda il duello' };
    }
  }

  /** Due branchi si incontrano: chi è in meno si ritira, e quel posto diventa un confine. */
  private border(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if (!a.home || !mature(a)) return;
    const b = this.others('lupo').find((o) => o.home && o.home !== a.home && !o.dead && !hidden(o) && mature(o) && !o.errand && dist(o.x - a.x, o.y - a.y) < 34);
    if (!b || a.partner || b.partner || w.stirpe.kinship(a.id, b.id) > 0.2 || (b.female !== a.female && inWindow(w.yearPhase, VERT.lupo.breeds))) return;
    const side = (o: Animal): number => this.others('lupo').filter((q) => q.home === o.home && !q.dead && dist(q.x - o.x, q.y - o.y) < 60).reduce((s, q) => s + q.genes.size * (0.5 + q.energy), 0);
    const [p, q] = [side(a), side(b)];
    const [won, lost] = w.rng.chance((p * p) / (p * p + q * q)) ? [a, b] : [b, a];
    for (const o of this.others('lupo')) {
      if (o.home !== lost.home || o.dead || hidden(o) || dist(o.x - lost.x, o.y - lost.y) > 60) continue;
      const m = w.mente.remember(w, o, { of: 'pericolo', what: 'confine', x: won.x, y: won.y, who: won.id, name: won.name, kind: 'lupo', force: 0.9 });
      if (m) w.mente.flash(w, o, m);
      const d = Math.max(1, dist(o.x - won.x, o.y - won.y));
      o.target = 0;
      o.errand = { why: 'cede', x: Math.min(W - 14, Math.max(14, o.x + ((o.x - won.x) / d) * 70)), y: Math.min(H - 14, Math.max(14, o.y + ((o.y - won.y) / d) * 60)), who: won.id, name: won.name, until: w.time + 14, hold: 0, label: 'si ritira dal confine' };
    }
    lost.energy -= 0.05;
    won.energy -= 0.02;
    won.errand = { why: 'guarda', x: lost.x, y: lost.y, who: lost.id, name: lost.name, until: w.time + 5, hold: 5, label: 'ringhia al branco rivale' };
    this.clashes++;
    w.tell(won, `ha scacciato ${lost.name}, dell’altro branco`);
    w.tell(lost, `si è ritirat${lost.female ? 'a' : 'o'} davanti al branco di ${won.name}`);
    w.scene(`confine-${won.home}`, 9, `Due branchi si incontrano: ${won.name} scaccia ${lost.name}`, won);
    w.noteOnce('confine', YEAR / 2, `Due branchi si sono incontrati. ${lost.name} si è ritirat${lost.female ? 'a' : 'o'} davanti a ${won.name}: da oggi i suoi ricorderanno dove passa il confine.`, 'pericolo', won);
  }

  // ------------------------------------------------------------------ cuculo

  /** La femmina di cuculo cerca un nido altrui con le uova appena deposte, e ne scambia una con la sua. */
  private sneak(a: Animal & { kind: Beast }): void {
    const w = this.w;
    let den = a.crush ? this.denById.get(a.crush) : undefined;
    const eggs = (d: Den): Animal | undefined => this.young(d.id).find((k) => k.kind === 'uovo' && !k.dead && HOSTS.has(k.of as Beast) && k.load < 0.9);
    if (!den || !eggs(den) || this.young(den.id).some((k) => k.of === 'cuculo' || k.kind === 'cuculo')) {
      den = undefined;
      a.crush = 0;
      if ((w.tick + a.id) % 20 === 0) {
        let best = Infinity;
        for (const d of this.dens) {
          if (!HOSTS.has(d.kind) || !eggs(d) || this.young(d.id).some((k) => k.of === 'cuculo' || k.kind === 'cuculo')) continue;
          const far = dist(d.x - a.x, d.y - a.y);
          // Inutile partire per un nido dove le uova si schiuderanno prima dell'arrivo.
          if (far / 32 > (0.85 - eggs(d)!.load) * EGGS[d.kind as keyof typeof EGGS].time) continue;
          const e = far * (d.kind === 'pettirosso' ? 1 : 2.2);
          if (e >= best) continue;
          best = e;
          den = d;
        }
        a.crush = den?.id ?? 0;
      }
    }
    if (!den) {
      if (a.energy < (a.state === SPIES ? 0.5 : 0.62)) return this.hunt(a, false);
      return this.perch(a, SPIES);
    }
    a.state = 'spia un nido';
    const d = dist(den.x - a.x, den.y - a.y);
    if (d < 40) w.scene(`uovo-${a.id}`, 8, `La femmina di cuculo ${a.name} si avvicina al nido di ${VERT[den.kind].article}`, a);
    // I nidi li tiene d'occhio da giorni: quando è il momento arriva in volo diretto.
    if (this.move(a, den.x, den.y, den.z, d > 40 ? 32 : VERT.cuculo.walk) > 1) return;
    const own = eggs(den);
    if (!own) return;
    // Porta via un uovo e lascia il suo, in dieci secondi.
    own.clutch = Math.max(1, own.clutch - 1);
    // Una sola unione basta per tutta la stagione: ne deporrà altri, ognuno in un nido diverso.
    const dad = a.sire;
    const e = w.lay(a, den.x, den.y, den.z);
    a.sire = w.yearPhase < 0.36 ? dad : null;
    a.load = -1.5;
    a.crush = 0;
    a.cooldown = 24;
    this.cuckoo.laid++;
    w.tell(a, `ha lasciato un uovo nel nido di ${own.mother}`);
    const host = w.animal(own.motherId);
    const odd = hueDist(own.genes.hue, a.genes.hue);
    if (w.rng.chance(clampP2((odd - 0.05) * 2.6 * (host?.genes.sense ?? 1), 0.04, 0.95))) {
      e.dead = true;
      e.state = 'scoperto';
      this.cuckoo.found++;
      if (host) w.tell(host, 'ha riconosciuto un uovo di cuculo e l’ha buttato fuori');
      w.noteOnce('scoperto', YEAR, `${own.mother} ha riconosciuto l’uovo del cuculo: il colore non era quello giusto. L’ha buttato fuori dal nido.`, 'nota');
      return;
    }
    e.home = den.id;
    this.kids.set(den.id, [...this.young(den.id), e]);
    w.noteOnce('cuculo', YEAR, `La femmina di cuculo ${a.name} ha lasciato il suo uovo nel nido di ${VERT[den.kind].article}. ${own.mother} non si è accorta di nulla.`, 'pericolo');
  }

  /** Appena nato, cieco e nudo, il piccolo di cuculo spinge fuori dal nido tutto ciò che tocca. */
  private oust(a: Animal): void {
    const w = this.w;
    const other = this.young(a.home).find((k) => k !== a && !k.dead && k.kind !== 'cuculo');
    if (!other) return;
    w.kill(other, 'spinto fuori dal nido');
    w.scene(`sfratto-${a.id}`, 9, 'Un piccolo di cuculo spinge le altre uova fuori dal nido', a);
    w.noteOnce('sfratto', YEAR, `Il piccolo di cuculo ${a.name} ha poche ore di vita e ha già spinto fuori dal nido le uova degli altri. I genitori adottivi nutriranno solo lui.`, 'morte');
  }

  // ------------------------------------------------------------------ cibo

  private gain(a: Animal & { kind: Beast }, amount: number, provide: boolean): void {
    if (provide) a.cargo = Math.min(1, amount * 2);
    else a.energy = Math.min(1, a.energy + amount);
  }

  /** Una preda piccola non sparisce: la si tiene in bocca, la si mangia con calma o la si porta via intera. */
  afferra(a: Animal & { kind: Beast }, prey: Animal, amount: number, provide: boolean): void {
    this.gain(a, provide || !MASTICA.has(a.kind) ? amount : 0, provide);
    if (!MASTICA.has(a.kind) || (!isBeast(prey) && prey.kind !== 'rana' && !isFish(prey.kind))) {
      if (!provide && MASTICA.has(a.kind)) this.gain(a, amount, false);
      return;
    }
    a.bocca = prey.kind;
    if (provide) return;
    a.boccone = amount;
    a.pasto = Math.min(9, 1.6 + 7 * amount);
  }
  private mastica(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const den = a.state === IMBECCA ? this.denById.get(a.home) : undefined;
    // Chi ha preso in volo prima si posa.
    if (!den && a.z > 0.5 && ANIMALS[a.kind].flies) {
      a.state = 'atterra con la preda';
      w.go(a, a.x + Math.cos(a.dir) * 2, a.y + Math.sin(a.dir) * 2, 0, VERT[a.kind].walk * 0.5);
      if (a.z > 0.5 && !w.isWater(a.x, a.y)) return;
    }
    if (den) {
      const k = this.young(den.id).find((o) => !o.dead);
      if (k && k.kind !== 'uovo') a.dir = Math.atan2(k.y - a.y, k.x - a.x);
    } else a.state = a.kind === 'biscia' || a.kind === 'vipera' ? 'inghiotte la preda intera' : 'mangia la preda';
    a.moving = false;
    a.vel = 0;
    const morso = Math.min(a.boccone, (a.boccone * DT) / Math.max(DT, a.pasto));
    a.boccone -= morso;
    a.energy = Math.min(1, a.energy + morso);
    a.pasto -= DT;
    if (a.pasto > 0) return;
    a.energy = Math.min(1, a.energy + a.boccone);
    a.pasto = a.boccone = 0;
    a.bocca = '';
    this.calm(a);
  }

  /** La preda grande è finita: resta a terra, e chi l'ha abbattuta ci mangia sopra. */
  abbattuta(a: Animal & { kind: Beast }, prey: Animal & { kind: Beast }): void {
    const w = this.w;
    w.paura.catches++;
    w.paura.scare(prey.x, prey.y, 0.45);
    const branco = this.hunters.filter((h) => h.kind === a.kind && h.home === a.home && !h.dead && dist(h.x - prey.x, h.y - prey.y) < 60);
    for (const h of branco) {
      w.tell(h, h === a ? `ha preso ${VERT[prey.kind].article}, ${prey.name}` : `ha abbattuto ${VERT[prey.kind].article} con il branco: ${prey.name}`);
      w.mente.remember(w, h, { of: 'cibo', what: 'preda', x: prey.x, y: prey.y, kind: prey.kind, name: prey.name, force: 0.7 });
      if (h.target === prey.id) h.target = 0;
      if (h.state === AZZANNA || h.state === ACCERCHIA) this.calm(h);
      h.timer = 2;
    }
    if (prey.ill && prey.kind === 'capriolo') w.noteOnce('selezione', YEAR, `Il branco ha scelto ${prey.name}, che era malat${prey.female ? 'a' : 'o'}. Togliendo i malati, i lupi proteggono anche i caprioli sani.`, 'nota');
    const resta = w.corpses.length;
    w.eat(a.kind, prey, a);
    w.carcass(prey, 1, a.home);
    // Di un piccolo non resta quasi niente.
    if (w.corpses.length === resta) this.afferra(a, prey, MEAL[prey.kind] ?? 0.2, false);
    if (prey.kind === 'capriolo') w.noteOnce('capriolo', YEAR / 3, `Il branco di ${a.name} ha preso il capriolo ${prey.name}. Dopo i lupi mangeranno volpi, corvi, insetti e terra.`, 'morte');
    if (prey.kind === 'orso') w.note(`Il branco di ${a.name} ha abbattuto l’orso ${prey.name}. Ci sono voluti tutti, e nessuno ne è uscito fresco.`, 'morte');
    if (prey.kind === 'camoscio') w.noteOnce('camoscio', YEAR / 3, `Il branco di ${a.name} ha sorpreso il camoscio ${prey.name} lontano dalle rocce.`, 'morte');
    if (prey.kind === 'cinghiale') w.noteOnce('cinghiale', YEAR / 3, `Il cinghiale ${prey.name} si è difeso fino all’ultimo. Ora il branco di ${a.name} mangia, e resterà qui finché c’è carne.`, 'morte');
  }

  /** Dopo la caccia il branco resta sulla preda: prima si mangia, poi si porta la carne a chi aspetta nella tana. */
  private banchetto(a: Animal & { kind: Beast }): boolean {
    if (a.kind !== 'lupo' || !a.home || a.target || a.cargo > 0 || hidden(a) || SLEEP.test(a.state) || a.thirst > 1.15) return false;
    const w = this.w;
    let c: Corpse | undefined;
    let near = 420;
    for (const o of w.corpses) {
      if (o.di !== a.home || o.meat <= 0.04 * o.full) continue;
      const d = dist(o.x - a.x, o.y - a.y);
      if (d < near) {
        near = d;
        c = o;
      }
    }
    if (!c) return false;
    const mangia = a.state === MANGIA || a.state === 'aspetta il suo turno';
    if (a.energy < (mangia ? 0.97 : near < 40 ? 0.88 : 0.75)) return this.scavenge(a, false, c);
    if (mature(a) && a.energy > 0.5 && this.young(a.home).some((k) => !k.dead && k.kind !== 'uovo' && k.energy < (a.stay > 0 && mangia ? 0.97 : 0.85))) return this.scavenge(a, true, c);
    if (near > 22 || c.t > 45) return false;
    // Sazi, ci si sdraia lì accanto e ci si pulisce il muso.
    a.state = 'si lecca il muso accanto alla preda';
    a.moving = false;
    a.vel = 0;
    return true;
  }

  /** La carne arriva alla tana: i piccoli escono e se la contendono. */
  private spartisce(a: Animal & { kind: Beast }, mouths: Animal[]): void {
    const w = this.w;
    const cosa = a.bocca || 'carne';
    let resta = a.cargo * 0.6;
    // Prima il più affamato; quel che avanza passa agli altri.
    for (const k of [...mouths].sort((p, q) => p.energy - q.energy)) {
      const e = Math.min(resta, 1 - k.energy);
      k.energy += e;
      resta -= e;
      k.pasto = 5 + (k.id % 3);
      k.bocca = 'carne';
    }
    const den = this.denById.get(a.home)!;
    const s = this.soglia(den);
    a.errand = { why: 'guarda', x: s.x + s.vx * 8 - s.vy * (a.id % 2 ? 5 : -5), y: s.y + s.vy * 8 + s.vx * (a.id % 2 ? 5 : -5), who: mouths[0].id, name: mouths[0].name, until: w.time + 8, hold: 3, label: 'lascia la carne ai piccoli' };
    w.scene(`carne-${den.id}`, 9, `${a.name} porta ${cosa === 'carne' ? 'un pezzo di carne' : VERT[cosa as Beast]?.article ?? 'una preda'} ai piccoli`, a);
    w.noteOnce(`carne-${a.kind}`, YEAR / 2, `${a.name}, ${VERT[a.kind].article}, è tornat${a.female ? 'a' : 'o'} alla tana con ${cosa === 'carne' ? 'un pezzo di carne in bocca' : `${VERT[cosa as Beast]?.article ?? 'una preda'} in bocca`}: i piccoli sono usciti a contendersela.`, 'nascita', a);
  }

  /** I piccoli di lupo e volpe stanno anche davanti alla tana: a mangiare ciò che arriva, a giocare quando è tranquillo. Vero se sono fuori. */
  private fuori(a: Animal & { kind: Beast }): boolean {
    if (!PASTO_FUORI.has(a.kind)) return false;
    const w = this.w;
    const den = this.denById.get(a.home);
    const v = VERT[a.kind];
    const gioca = a.pasto <= 0 && !!den && a.age > v.wean * 0.4 && a.energy > 0.45 && w.rain <= 0 && w.hereTemp > -2 && Math.sin(w.time * 0.13 + a.home) > 0.25 && !this.feared.some((b) => b.home !== a.home && dist(b.x - den.x, b.y - den.y) < 60);
    if (!den || (a.pasto <= 0 && !gioca)) {
      if (den && dist(a.x - den.x, a.y - den.y) > 0.6) {
        a.state = 'rientra nella tana';
        if (w.go(a, den.x, den.y, den.z, v.walk) > 0.6) return true;
        a.x = den.x;
        a.y = den.y;
        a.z = den.z;
      }
      a.moving = false;
      a.bocca = '';
      return false;
    }
    if (a.pasto <= 0) a.bocca = '';
    const s = this.soglia(den);
    if (gioca) {
      // Corse in tondo, agguati ai fratelli, rotoloni.
      a.state = 'gioca davanti alla tana';
      den.odore = Math.min(1, den.odore + 0.006 * DT);
      const h = w.time * 0.9 * (a.id % 2 ? 1 : -1) + a.id * 1.7;
      const r = 5 + 3 * Math.sin(w.time * 0.31 + a.id);
      if (Math.sin(w.time * 0.7 + a.id * 2.1) > -0.35) w.go(a, s.x + s.vx * 2 + Math.cos(h) * r, s.y + s.vy * 2 + Math.sin(h) * r * 0.7, 0, v.walk * 1.1);
      else a.moving = false;
      return true;
    }
    a.pasto = Math.max(0, a.pasto - DT);
    a.state = 'mangia la carne portata dai grandi';
    // In cerchio attorno al pezzo di carne, davanti all'ingresso.
    const h = a.id * 2.4;
    const [x, y] = [s.x + Math.cos(h) * 3.2, s.y + Math.sin(h) * 2.6];
    if (dist(x - a.x, y - a.y) > 0.7) w.go(a, x, y, 0, v.walk);
    else {
      a.moving = false;
      a.dir = Math.atan2(s.y - a.y, s.x - a.x);
    }
    return true;
  }

  private forage(a: Animal & { kind: Beast }, provide: boolean): void {
    const w = this.w;
    if (SCEGLIE.has(a.kind)) return this.golosi.mangia(a, provide);
    if (BECCHI.has(a.kind)) return this.becchi.mangia(a, provide);
    if (this.razzie.prova(a, provide)) return;
    if (!provide && HOARD.has(a.kind) && this.dig(a)) return;
    if (a.kind in RANK && this.scavenge(a, provide)) return;
    if (!provide && BERRY[a.kind] && a.kind !== 'topo' && w.frutti.snack(w, a, VERT[a.kind].bird ? 90 : 60)) return;
    switch (a.kind) {
      case 'cinghiale':
        return this.root(a);
      case 'lepre':
      case 'topo':
      case 'capriolo':
      case 'camoscio':
      case 'marmotta':
        return this.graze(a);
      case 'riccio': {
        // Setaccia il terreno col naso: quasi tutto ciò che mangia non si vede.
        if ((w.tick + a.id) % 5 === 0) {
          let prey: Animal | undefined;
          w.around(a.x, a.y, 2.6, (b) => {
            if (!hidden(b) && b.z < 3 && RICCIO.has(b.kind) && (b.kind !== 'vipera' || w.rng.chance(0.1))) prey = b;
          });
          if (prey && w.rng.chance(0.5)) {
            w.eat('riccio', prey, a);
            this.gain(a, prey.kind === 'rana' ? 0.4 : 0.14, false);
            if (prey.kind === 'vipera') w.noteOnce('veleno', YEAR, `Il riccio ${a.name} ha mangiato una vipera: tra gli aculei il veleno non lo ferma.`, 'nota');
          }
        }
        a.state = 'fiuta tra l’erba';
        a.energy = Math.min(1, a.energy + 0.009 * DT);
        return w.wander(a, VERT.riccio.walk, 0);
      }
      default:
        return this.hunt(a, provide);
    }
  }

  /** Se accanto alla carcassa c’è già qualcuno di più grosso. */
  private bossed(a: Animal, c: Corpse, mine: number): boolean {
    const bigger = (b: Animal): boolean => !b.dead && b !== a && RANK[b.kind as Beast]! > mine && dist(b.x - c.x, b.y - c.y) < 10;
    for (const b of this.hunters) if (bigger(b)) return true;
    for (const b of this.w.animals) if (b.kind === 'orso' && bigger(b)) return true;
    return false;
  }
  /** Una carcassa sfama molti: prima i grossi, poi volpi e corvi. */
  private scavenge(a: Animal & { kind: Beast }, provide: boolean, mia?: Corpse): boolean {
    const w = this.w;
    let c = mia;
    let near = mia ? dist(mia.x - a.x, mia.y - a.y) : a.kind === 'corvo' ? 260 : ANIMALS[a.kind].sense * 1.6;
    if (!mia) for (const o of w.corpses) {
      if (o.meat <= 0) continue;
      const d = dist(o.x - a.x, o.y - a.y);
      if (d < near) {
        near = d;
        c = o;
      }
    }
    if (!c) return false;
    const v = VERT[a.kind];
    const mine = RANK[a.kind]!;
    const boss = near < 20 && a.energy > 0.12 && this.bossed(a, c, mine);
    // Ognuno mangia dal lato da cui arriva, e si scosta da chi c'è già: nessuno scavalca la preda. Chi aspetta fa cerchio più in là.
    let h = a.id * 2.4;
    if (near < 24 && !v.bird) {
      h = Math.atan2(a.y - c.y, a.x - c.x);
      let spinta = 0;
      for (const b of w.fauna.cacciatori) {
        if (b === a || b.dead || hidden(b) || dist(b.x - c.x, b.y - c.y) > 14 || (b.state !== MANGIA && b.state !== 'fiuta una carcassa')) continue;
        const g = h - Math.atan2(b.y - c.y, b.x - c.x);
        const l = Math.atan2(Math.sin(g), Math.cos(g));
        if (Math.abs(l) < 0.95) spinta += (l || a.id - b.id) > 0 ? 0.95 - Math.abs(l) : Math.abs(l) - 0.95;
      }
      h += Math.max(-0.6, Math.min(0.6, spinta * 0.6));
    }
    // Il muso arriva sul corpo, non sopra: conta quanto è lungo chi giace e quanto chi mangia.
    const s = SIZE[c.kind as Beast] ?? 6;
    const bordo = 1 / Math.hypot(Math.cos(h - c.dir) / (0.26 * s), Math.sin(h - c.dir) / (0.12 * s));
    const off = bordo + (v.bird ? 0.12 : 0.33) * SIZE[a.kind] + (boss ? 7 + (a.id % 3) * 2.5 : 0);
    const [gx, gy] = [c.x + Math.cos(h) * off, c.y + Math.sin(h) * off];
    const stays = (a.state === MANGIA || a.state === 'aspetta il suo turno') && dist(gx - a.x, gy - a.y) < 2;
    if (!stays && this.move(a, gx, gy, 0, mia && near > 30 ? v.run * 0.5 : v.walk * 1.4) > 1) {
      a.state = a.kind === 'corvo' ? 'ha visto una carcassa' : 'fiuta una carcassa';
      return true;
    }
    a.moving = false;
    a.dir = Math.atan2(c.y - a.y, c.x - a.x);
    if (boss) {
      a.state = 'aspetta il suo turno';
      return true;
    }
    a.state = MANGIA;
    if ((w.tick + a.id) % 30 === 0) {
      w.mente.remember(w, a, { of: 'cibo', what: 'carcassa', x: c.x, y: c.y, kind: c.kind, force: 0.7 });
      // I corvi si passano la voce.
      if (a.kind === 'corvo') for (const b of this.others('corvo')) if (b !== a && !hidden(b) && dist(b.x - a.x, b.y - a.y) < 320) w.mente.remember(w, b, { of: 'cibo', what: 'carcassa', x: c.x, y: c.y, kind: c.kind, force: 0.5, from: a.name });
    }
    const bite = 0.05 * DT;
    c.meat -= bite * (0.35 + v.mass * 0.25);
    if (!provide) a.energy = Math.min(1, a.energy + bite);
    else if ((a.stay = Math.max(0, a.stay) + bite) > 0.25) {
      a.cargo = 0.7;
      a.bocca = 'carne';
      a.stay = 0;
    }
    if (a.kind === 'corvo') w.noteOnce('corvi', YEAR, 'I corvi hanno trovato una carcassa e chiamano gli altri: nulla va sprecato.', 'nota');
    return true;
  }
  /** L'orso mangia di tutto: bacche, radici, larve, e se trova un alveare anche miele. */
  private feast(a: Animal & { kind: Beast }, cosa: Fonte): void {
    const w = this.w;
    const v = VERT[a.kind];
    const hive = cosa === 'miele' && w.season < 3 ? w.nests.filter((n) => n.type === 'alveare' && n.food > 22).sort((p, q) => dist(p.x - a.x, p.y - a.y) - dist(q.x - a.x, q.y - a.y))[0] : undefined;
    if (hive) {
      a.state = 'segue l’odore del miele';
      if (w.go(a, hive.x + 3, hive.y + 0.6, 0, v.walk) > 1) return;
      hive.food -= 9;
      a.energy = Math.min(1, a.energy + 0.45);
      a.state = 'ruba il miele';
      w.noteOnce('miele', YEAR / 2, `L’orso ${a.name} ha infilato la zampa in un alveare. Le api pungono, ma la pelliccia è spessa.`, 'pericolo');
      return;
    }
    if (cosa === 'pesce' && this.angle(a)) return;
    if (cosa === 'ghiande' && this.acorns(a, 60, 0.03)) return;
    a.state = w.season === 2 ? 'fa scorta di ghiande e bacche' : w.season === 0 ? 'scava radici e larve' : 'cerca bacche';
    a.energy = Math.min(1, a.energy + 0.0085 * DT);
    if ((w.tick + a.id) % 10 === 0) {
      let prey: Animal | undefined;
      w.around(a.x, a.y, 4, (b) => {
        if (!hidden(b) && (b.kind === 'rana' || b.kind === 'larva' || b.kind === 'topo')) prey = b;
      });
      if (prey && w.rng.chance(0.3)) {
        w.eat('orso', prey, a);
        this.gain(a, 0.08, false);
      }
    }
    w.wander(a, v.walk * 0.7, 0);
  }

  /** Quando le trote risalgono, l'orso si mette in mezzo al torrente e aspetta. */
  private angle(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    if (w.yearPhase < 0.47 || w.yearPhase > 0.75 || a.energy > 0.95) return false;
    a.stay -= DT;
    let t = a.target ? w.animal(a.target) : undefined;
    if (t && (t.dead || t.kind !== 'trota' || !w.inStream(t.x, t.y))) t = undefined;
    if (!t && (w.tick + a.id) % 10 === 0) {
      let near = 260;
      w.around(a.x, a.y, near, (b, d) => {
        if (b.kind !== 'trota' || girth(b) < 0.6 || d >= near || !w.inStream(b.x, b.y)) return;
        near = d;
        t = b;
      });
    }
    a.target = t ? t.id : 0;
    if (!t) return false;
    a.state = 'pesca le trote nel torrente';
    if (w.go(a, t.x, t.y, 0, VERT.orso.walk) > 2.2 || a.stay > 0) return true;
    a.stay = 6;
    if (!w.rng.chance(0.4)) return true;
    a.target = 0;
    w.eat('orso', t, a);
    this.gain(a, 0.3, false);
    w.noteOnce('pesca', YEAR, `L’orso ${a.name} aspetta in mezzo al torrente e prende al volo le trote che risalgono. Ingrassa per l’inverno.`, 'nota');
    return true;
  }

  /** Il cinghiale rivolta la terra col grugno: cerca ghiande, radici e larve, e lascia un'aratura dove altri semi troveranno posto. */
  private root(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if (this.acorns(a, 45, 0.035)) return;
    a.state = DIG;
    a.energy = Math.min(1, a.energy + 0.0125 * DT);
    if ((w.tick + a.id) % 10 === 0) {
      w.dig(a.x, a.y);
      let prey: Animal | undefined;
      w.around(a.x, a.y, 3, (b) => {
        if (!hidden(b) && (b.kind === 'larva' || b.kind === 'rana' || b.kind === 'topo' || b.kind === 'cavalletta' || b.kind === 'vipera' || b.kind === 'bruco')) prey = b;
      });
      if (prey && w.rng.chance(0.25)) {
        w.eat('cinghiale', prey, a);
        this.gain(a, 0.06, false);
      }
      w.noteOnce('grufola', YEAR, `Il cinghiale ${a.name} rivolta la terra col grugno. Sembra un danno, ma nelle zolle smosse germoglieranno semi che dormivano da anni.`, 'nota');
    }
    if (!this.elbow(a)) this.gather(a);
    w.wander(a, VERT.cinghiale.walk * 0.55, 0);
  }

  /** Ghiande a terra: un albero generoso richiama tutti. Vero se ne ha trovate. */
  private acorns(a: Animal & { kind: Beast }, r: number, gain: number): boolean {
    const w = this.w;
    let t = a.perch > 0 ? w.tree(a.perch) : undefined;
    if (!t || t.nuts < 0.05 || t.state !== 'vivo') {
      a.perch = 0;
      if ((w.tick + a.id) % 15) return false;
      t = w.frutti.nutTree(w, a.x, a.y, r, false);
      if (!t) return false;
      a.perch = t.id;
    }
    // Le ghiande sono sparse sotto tutta la chioma.
    const h = a.id * 2.4;
    const crown = (4 + (a.id % 5) * 1.3) * t.s;
    if (w.go(a, t.x + Math.cos(h) * crown, t.y + Math.sin(h) * crown, 0, VERT[a.kind].walk) > 1.5) {
      a.state = 'segue l’odore delle ghiande';
      return true;
    }
    a.moving = false;
    a.state = 'mangia ghiande';
    if ((w.tick + a.id) % 30 === 0) w.mente.remember(w, a, { of: 'cibo', what: 'ghiande', x: t.x, y: t.y, force: 0.6 });
    t.nuts = Math.max(0, t.nuts - (a.kind === 'topo' ? 0.0007 : a.kind === 'orso' ? 0.006 : 0.004) * DT);
    a.energy = Math.min(1, a.energy + gain * DT * (a.kind === 'topo' && w.season === 3 ? LEAN.topo : 1));
    if (a.kind === 'topo') this.bury(a);
    if (a.energy >= 0.98) a.perch = 0;
    return true;
  }

  private graze(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const mouse = a.kind === 'topo';
    if (mouse && !a.target && w.yearPhase > 0.5 && this.acorns(a, 26, 0.05)) return;
    // Se la strada è chiusa quella pianta non vale più niente: per un po' si bruca quel che c'è sotto il muso.
    const stuck = a.giro > 0 && w.time < a.giro + 12;
    if (stuck) a.target = 0;
    let p = w.plant(a.target);
    if (!p && !stuck) {
      // Il topo cerca corolle sfiorite, piene di semi; la lepre foglie, e trifoglio più di tutto.
      // Una pianta accanto a un compagno è già sua: così non finiscono tutti in fila sullo stesso cespo.
      let peers: Animal[] | undefined;
      const mine = (o: Plant): boolean => {
        if (!peers) {
          const list: Animal[] = (peers = []);
          w.around(a.x, a.y, 34, (b) => {
            if (b !== a && b.kind === a.kind && !hidden(b) && b.motherId !== a.id) list.push(b);
          });
        }
        const gap = Math.min(10, SPACE[a.kind] ?? 6);
        if (w.steep(o.x, o.y) > w.ledge(a.kind)) return false;
        return !peers.some((b) => b.target === o.id || (Math.abs(b.x - o.x) < gap && Math.abs(b.y - o.y) < gap));
      };
      p = w.bestPlant(a, mouse ? 20 : 26, (o, d) =>
        mouse ? (o.size > 0.5 && o.bloom < 0.12 && mine(o) ? 1 / (3 + d) : 0) : o.size > 0.45 && mine(o) ? ((o.sp === 3 ? 3 : 1) * o.size) / (6 + d) : 0) ?? undefined;
      a.target = p ? p.id : 0;
      a.timer = 4;
    }
    if (!p) {
      if (!mouse && (w.tick + a.id) % 40 === 0) {
        const grass = w.paura.grass[w.paura.zone(a.x, a.y)];
        if (grass > 0.6) w.mente.remember(w, a, { of: 'cibo', what: 'erba', x: a.x, y: a.y, force: 0.6 * grass });
        // Qui è già rasata: gli torna in mente un posto migliore.
        else if (grass < 0.36 && this.revisit(a)) return;
      }
      a.state = mouse ? 'cerca ghiande e semi' : 'bruca l’erba';
      // Dove l'erba è già rasata si mangia poco; chi ha paura alza spesso la testa.
      const calm = (0.86 + 0.14 * a.genes.bold) * (1 - 0.35 * a.fear * (1 - 0.08 * Math.min(6, a.band)));
      a.energy = Math.min(1, a.energy + 0.0125 * DT * (mouse ? (w.season === 3 ? LEAN.topo : 1) : w.paura.crop(a.x, a.y, 0.004 * v2(a.kind)) * calm));
      if (!this.elbow(a)) this.gather(a);
      if (mouse) this.bury(a);
      return w.wander(a, VERT[a.kind].walk * 0.7, 0);
    }
    // Ci si ferma con il muso sulla pianta, arrivando da dove si è.
    const reach = mouse ? 0.7 : a.kind === 'capriolo' || a.kind === 'camoscio' ? 2.4 : 1.4;
    if (dist(p.x - a.x, p.y - a.y) > reach && w.go(a, p.x, p.y, 0, VERT[a.kind].walk) > reach) {
      a.state = mouse ? 'segue l’odore dei semi' : a.kind === 'lepre' ? 'saltella verso una pianta' : 'si avvicina a una pianta';
      return;
    }
    a.moving = false;
    a.state = mouse ? 'sgranocchia semi' : 'bruca le foglie';
    a.energy = Math.min(1, a.energy + 0.06 * DT * (mouse && w.season === 3 ? LEAN.topo : 1));
    a.timer -= DT;
    if (!mouse) {
      if ((w.tick + a.id) % 10 === 0) w.salute.swallow(w, a, p.x, p.y);
      p.size = Math.max(0.15, p.size - 0.035 * DT);
      p.health -= 0.012 * DT;
    }
    if (mouse) this.bury(a);
    if (a.timer > 0 && a.energy < 1) return;
    a.target = 0;
    a.tx = a.x;
    a.ty = a.y;
    if (mouse && w.rng.chance(0.06)) {
      // Una scorta dimenticata germoglia lontano dalla pianta madre.
      w.plantSeed(p, a.x + w.rng.gauss() * 8, a.y + w.rng.gauss() * 7);
    }
  }

  /** In autunno il topo nasconde ghiande lontano dalla quercia. Quelle che dimentica diventano alberi. */
  private bury(a: Animal): void {
    const w = this.w;
    if (w.yearPhase < 0.45 || w.yearPhase > 0.75) return;
    const hoards = w.rng.chance((a.kind === 'topo' ? 3 : 1) * CACHE * DT);
    const drops = w.rng.chance(ACORN * DT);
    if (!hoards && !drops) return;
    // Il topo raccoglie ghiande; lo scoiattolo anche le pigne degli abeti.
    const squirrel = a.kind === 'scoiattolo';
    let seed = -1;
    let near = 45;
    w.treesNear(a.x, a.y, 45, (t) => {
      const d = dist(t.x - a.x, t.y - a.y);
      if (d >= near || !(t.sp === 0 || (squirrel && t.sp === 2)) || t.state !== 'vivo' || t.s <= 0.6) return;
      near = d;
      seed = t.sp;
    });
    if (seed < 0) return;
    // Le scorte le nasconde bene e se ne ricorda, finché ha posto; altre le lascia cadere, e nascono alberi.
    if (hoards) {
      const [x, y] = [a.x + w.rng.gauss() * 13, a.y + w.rng.gauss() * 10];
      if (w.inside(x, y, 10) && w.firm(x, y)) w.mente.bury(w, a, seed, x, y);
    }
    if (!drops) return;
    const [x, y] = [a.x + w.rng.gauss() * 16, a.y + w.rng.gauss() * 13];
    if (!w.sprout(seed, x, y)) return;
    a.state = seed === 2 ? 'seppellisce una pigna' : 'seppellisce una ghianda';
    if (squirrel) w.noteOnce('scorte', YEAR, `Lo scoiattolo ${a.name} nasconde ghiande e pigne nel terreno. Quante ne ritroverà dipende dalla sua memoria.`, 'nota');
  }

  private hunt(a: Animal & { kind: Beast }, provide: boolean): void {
    const w = this.w;
    if (RAPACI.has(a.kind)) return rapace(w, a, provide);
    const v = VERT[a.kind];
    let prey = a.target ? w.animal(a.target) : undefined;
    a.timer -= DT;
    if (prey && (prey.dead || hidden(prey))) prey = undefined;
    const pensa = PENSA.has(a.kind) && !!prey && isBeast(prey);
    if (pensa && a.state !== LOST) {
      if (!this.segue(a, prey as Animal & { kind: Beast })) prey = undefined;
    } else if (prey && isBeast(prey) && !v.bird && a.state !== LOST && (w.tick + a.id) % 5 === 0) {
      // Una preda ferma nel folto sparisce: resta solo il punto dove la si è vista.
      const d = dist(prey.x - a.x, prey.y - a.y);
      // Chi le gira attorno al coperto non la vede nemmeno lui: la segue col naso.
      const aNaso = (a.state === CREEP || a.state === SPOTS) && prey.state !== HIDING && prey.state !== STILL;
      const sparita = STALKS.has(a.kind) ? d > ACCANTO && !aNaso && !w.vista.vede(a, prey) : d > 3.5 && d > v.sight * a.genes.sense * 0.8 * w.paura.shows(w, a, prey);
      if (sparita && !w.rng.chance(STALKS.has(a.kind) ? 0.5 : 0.25)) {
        a.tx = prey.x + w.rng.gauss() * 6;
        a.ty = prey.y + w.rng.gauss() * 5;
        a.state = LOST;
        a.target = 0;
        // Va fino a dove l'ha vista l'ultima volta, e lì cerca.
        a.timer = 9 + d / (v.run * 0.5);
        prey = undefined;
      }
    }
    if (a.state === LOST) {
      // La volpe e il lupo fiutano ancora un po' intorno, poi lasciano perdere.
      const found = (w.tick + a.id) % 10 === 0 ? this.scorge(a) ?? this.sniff(a, 12) : undefined;
      if (found) {
        prey = found;
        a.target = found.id;
        a.timer = a.kind === 'lupo' ? 20 : 9;
      } else {
        if (a.timer <= 0) a.state = 'esplora';
        else if (w.go(a, a.tx, a.ty, 0, dist(a.tx - a.x, a.ty - a.y) > 25 ? v.run * 0.5 : v.walk * 1.2) < 1.5) {
          a.tx = a.x + w.rng.gauss() * 9;
          a.ty = a.y + w.rng.gauss() * 7;
        }
        return;
      }
    }
    if (prey && !pensa && a.breath < 0.08 && !v.bird && !assalito(prey)) {
      // Il fiato è finito.
      prey = undefined;
      a.target = 0;
      a.timer = 7;
      a.state = 'riprende fiato';
    }
    if (prey && !pensa && a.timer <= 0) {
      // Troppo lontana o troppo veloce: rinuncia e riprende fiato.
      prey = undefined;
      a.target = 0;
      a.timer = 3;
    }
    if (!prey && a.kind !== 'volpe' && a.timer <= 0 && (w.tick + a.id) % 8 === 0 && !(prey = this.scorge(a))) {
      let top = 0;
      w.around(a.x, a.y, v.sight * a.genes.sense, (b, d) => {
        let s = this.appetite(a, b) / (8 + d);
        if (s <= top || b === a || hidden(b)) return;
        if (isBeast(b)) {
          // Chi caccia a terra ha già guardato lontano; gli altri vedono solo ciò che non è coperto. L'allocco e il pipistrello ascoltano.
          if (STALKS.has(a.kind) || (d > ACCANTO && a.kind !== 'allocco' && a.kind !== 'pipistrello' && w.vista.scoperto(a, b, d) < 0.15)) return;
          // Allo scoperto e in movimento si è visti da lontano, fermi nel folto quasi per niente.
          if (d > v.sight * a.genes.sense * w.paura.shows(w, a, b)) return;
          // I cacciatori scelgono i deboli: malati, vecchi, sfiniti.
          if (b.ill) s *= 1 + b.ill.load;
          if (b.energy < 0.25) s *= 1.3;
        }
        // Una farfalla del colore dei fiori si nota solo da vicino, una che stona da lontano.
        if (b.kind === 'farfalla' && a.kind === 'cinciallegra') {
          const h = w.localHue(b.x, b.y);
          if (h >= 0 && d > v.sight * a.genes.sense * (0.2 + 1.7 * hueDist(h, b.genes.hue))) return;
        }
        if (s > top) {
          top = s;
          prey = b;
        }
      });
    }
    if (prey && a.target !== prey.id) {
      a.target = prey.id;
      a.timer = a.kind === 'lupo' ? 34 : a.kind === 'volpe' ? 15 : 9;
    }
    if (!prey) {
      a.target = 0;
      if (this.tagAlong(a)) return;
      if (!provide && a.energy < 0.6 && !BECCHI.has(a.kind) && (w.tick + a.id) % 60 === 0 && this.revisit(a)) return;
      const spot = PERCH[a.kind];
      if (spot) {
        this.perch(a, spot);
        if (a.kind === 'scoiattolo') this.bury(a);
      } else if (a.kind === 'rondine') this.swoop(a, 'caccia moscerini in volo');
      else if (a.kind === 'pipistrello') this.swoop(a, 'caccia zanzare con l’eco');
      else {
        a.state = a.timer > 0 && a.breath < 0.3 ? 'riprende fiato' : SEEK[a.kind]!;
        const t = a.timer;
        // L'odore arriva da molto più lontano della vista, ma dice solo la direzione.
        if ((a.kind === 'lupo' || a.kind === 'volpe') && (w.tick + a.id) % 50 === 0) {
          const far = this.sniff(a, (a.kind === 'lupo' ? 230 : 95) * a.genes.sense);
          if (far) {
            a.tx = far.x + w.rng.gauss() * 22;
            a.ty = far.y + w.rng.gauss() * 18;
            a.stay = 9;
          }
        }
        if ((a.kind === 'lupo' || a.kind === 'volpe') && a.stay > 0) {
          a.stay -= DT;
          if (w.go(a, a.tx, a.ty, 0, v.walk * (a.energy < 0.6 ? 1.5 : 1.1)) < 2) a.stay = 0;
        } else if (STALKS.has(a.kind) && w.scale > 1) this.perlustra(a);
        else this.stroll(a);
        a.timer = t;
      }
      // Nel buio le zanzare sciamano: al pipistrello la notte deve bastare fino a quella dopo.
      // Bacche, lombrichi, bruchi dei rami: il cibo che la simulazione non mostra.
      a.energy = Math.min(1, a.energy + v.scraps * DT * (a.energy < 0.5 ? 1 : 0.4) * (a.kind === 'scoiattolo' && w.season === 3 ? LEAN.scoiattolo : 1) * (a.kind === 'picchio' && w.tree(a.perch)?.state === 'secco' ? 2 : 1) * (a.kind === 'pipistrello' && w.light < 0.6 ? 1.8 : 1));
      if (provide && w.rng.chance(v.scraps * DT * 4)) a.cargo = 0.5;
      return;
    }
    if (PENSA.has(a.kind) && isBeast(prey)) {
      if (!this.caccia(a, prey)) return;
    } else {
      const d0 = dist(prey.x - a.x, prey.y - a.y);
      const cat = a.kind === 'volpe' || a.kind === 'lupo' || a.kind === 'biscia' || a.kind === 'vipera';
      const piano = AGGUATO[a.kind];
      // Contro chi ha occhi per vederlo, il lupo e la volpe strisciano solo dove sono coperti.
      const passo = piano && isBeast(prey) ? this.agguato(a, prey, d0, piano) : cat && d0 > (piano?.addosso ?? 3) && prey.state !== 'fugge' ? CREEP : '';
      const stalking = passo !== '';
      const trotta = passo === SPOTS;
      // Il tempo di avvicinarsi non conta come inseguimento.
      if (stalking && STALKS.has(a.kind)) a.timer += DT * (trotta ? 0.85 : 0.6);
      a.state = trotta ? SPOTS : stalking ? CREEP : LABEL[a.kind] ?? 'punta una preda';
      const run = trotta ? v.run * 0.6 : stalking && STALKS.has(a.kind) && d0 > 32 ? v.walk * 1.4 : stalking || a.kind === 'cicogna' ? v.walk * 0.9 : v.run * (v.bird ? 1 : 0.6 + 0.4 * Math.min(1, a.breath * 2.5));
      if (!stalking && !v.bird) a.breath = Math.max(0, a.breath - DT / (WIND[a.kind] ?? 16));
      if (!stalking && isBeast(prey) && VERT[prey.kind].mass > 0.04 && (v.mass > 0.5 || a.kind === 'allocco')) {
        w.scene(`caccia-${prey.id}`, 6 + Math.min(4, VERT[prey.kind].mass), `${VERT[a.kind].article.replace(/^./, (c) => c.toUpperCase())} insegue ${VERT[prey.kind].article}: ${a.name} contro ${prey.name}`, prey);
      }
      // Una preda grande non cade al primo contatto: si comincia a mordere.
      if (a.kind === 'lupo' && isBeast(prey) && grossa(prey) && prey.z < 1.2 && d0 < (assalito(prey) ? 14 : braccio(a, prey, 0.6) + 0.8)) return this.lotta.assalta(w, a, prey);
      let [gx, gy] = [prey.x, prey.y];
      if (stalking && piano && isBeast(prey)) [gx, gy] = [a.tx, a.ty];
      else if (a.kind === 'lupo' && d0 > 9 && d0 < 60) {
        // Il branco si apre a ventaglio: chi insegue spinge, gli altri tagliano la strada.
        const side = ((a.id % 3) - 1) * Math.min(0.75, d0 / 40);
        const h = Math.atan2(prey.y - a.y, prey.x - a.x) + side;
        gx = a.x + Math.cos(h) * d0;
        gy = a.y + Math.sin(h) * d0;
      }
      const left = w.go(a, gx, gy, ANIMALS[a.kind].flies && (a.kind !== 'cicogna' || d0 > 14) ? prey.z + (d0 > 8 ? 6 : 0.4) : 0, run);
      const d = gx === prey.x ? left : dist(prey.x - a.x, prey.y - a.y);
      if (d > 1.3 || Math.abs(a.z - prey.z) > 3) return;
    }
    a.target = 0;
    let fast = CATCH[prey.kind] ?? 0.85;
    // Il branco chiude la fuga: più lupi, più probabilità.
    if (a.kind === 'lupo') for (const b of this.hunters) if (b !== a && b.kind === 'lupo' && dist(b.x - prey.x, b.y - prey.y) < 18) fast += 0.2;
    if (prey.kind === 'lucertola' && prey.tail > 0.9 && w.rng.chance(0.55)) {
      prey.tail = 0;
      a.timer = 5;
      this.gain(a, 0.06, false);
      a.state = 'si ritrova in bocca solo una coda';
      w.noteOnce('coda', YEAR, `La lucertola ${prey.name} ha lasciato la coda ${KEEP[a.kind] ?? 'al predatore'} ed è scappata. Le ricrescerà.`, 'nota');
      return;
    }
    if (prey.ill || prey.breath < 0.2) fast += 0.2;
    const presa = w.rng.chance(clampP(fast * (1.6 - 0.6 * prey.genes.speed)));
    if (pensa) impara(a, prey.kind, presa, this.attesa(a, prey as Animal & { kind: Beast }).allarme);
    if (presa) {
      if (isBeast(prey)) {
        w.paura.catches++;
        w.paura.scare(prey.x, prey.y, 0.45);
        w.tell(a, `ha preso ${VERT[prey.kind].article}, ${prey.name}`);
        w.mente.remember(w, a, { of: 'cibo', what: 'preda', x: prey.x, y: prey.y, kind: prey.kind, name: prey.name, force: 0.7 });
      }
      if (a.kind === 'cinciallegra' && prey.kind === 'farfalla') w.stirpe.taken(w, prey);
      w.eat(a.kind, prey, a);
      // Un'aquila non solleva un camoscetto: lo mangia dov'è, e ne resta per gli altri.
      if (prey.kind === 'camoscio') w.carcass(prey, 0.85);
      this.afferra(a, prey, MEAL[prey.kind] ?? 0.2, provide);
      a.timer = 2;
      if (prey.kind === 'topo' && a.kind === 'lupo') w.noteOnce('lupo-topo', YEAR, `Il lupo ${a.name} non trovava altro: ha mangiato un topo.`, 'morte');
      if (a.kind === 'aquila') w.noteOnce(`aquila-${prey.kind}`, YEAR, `Un’ombra corre sul pendio: l’aquila ${a.name} ha preso ${VERT[prey.kind as Beast]?.article ?? 'una preda'}.`, 'morte');
      if (a.kind === 'gruccione' && (prey.kind === 'ape' || prey.kind === 'vespa')) w.noteOnce(`pungiglione-${prey.kind}`, YEAR, prey.kind === 'ape' ? `Il gruccione ${a.name} batte un’ape sul ramo per toglierle il pungiglione, poi la mangia.` : `Il gruccione ${a.name} ha preso un calabrone asiatico: è uno dei pochi che ci riescono.`, 'nota');
      if (prey.kind === 'lepre' && a.kind !== 'aquila') w.noteOnce('lepre', YEAR / 2, `${a.kind === 'lupo' ? 'Il lupo' : 'La volpe'} ${a.name} ha preso la lepre ${prey.name}.`, 'morte');
      if (prey.kind === 'topo' && (a.kind === 'allocco' || a.kind === 'volpe')) w.noteOnce(`topo-${a.kind}`, YEAR, a.kind === 'allocco' ? `Un’ombra senza rumore: l’allocco ${a.name} ha preso un topo.` : `La volpe ${a.name} ha preso un topo.`, 'morte');
    } else {
      a.state = 'manca la preda';
      a.timer = 4;
    }
  }
  /** Cosa si aspetta da quella preda chi non ne sa altro che ciò che vede: la taglia, le zanne, la strada fino al rifugio. */
  private attesa(a: Animal, b: Animal & { kind: Beast }): Attesa {
    const foe = FOES[b.kind];
    const grande = grossa(b);
    return {
      presa: grande ? Math.min(0.85, 0.42 + 0.9 * b.ferite + (mature(b) ? 0 : 0.25) + (b.ill ? 0.15 : 0)) : Math.min(0.9, (CATCH[b.kind] ?? 0.6) + (b.ill ? 0.2 : 0)),
      pasto: Math.min(1, 0.35 + 0.16 * VERT[b.kind].mass) * (this.appetite(a as Animal & { kind: Beast }, b) > 0 ? 1 : 0),
      allarme: (foe?.near ?? 10) * 2.1,
      arma: b.kind === 'cinghiale' && mature(b) ? 0.35 : b.kind === 'orso' ? 0.8 : 0.03,
      scampo: b.kind === 'marmotta' ? 32 : b.kind === 'scoiattolo' ? 14 : b.kind === 'camoscio' ? 120 : Infinity,
    };
  }
  /** Tiene il filo di una preda con occhi, orecchie e naso. Falso se l'ha persa. */
  private segue(a: Animal & { kind: Beast }, prey: Animal & { kind: Beast }): boolean {
    if (a.kind === 'volpe' && prey.kind === 'topo') return this.golosi.ascolta(a, prey);
    const w = this.w;
    const c = cervello(a);
    if (c.traccia?.id !== prey.id) {
      c.traccia = null;
      c.scelta = null;
    }
    const d = dist(prey.x - a.x, prey.y - a.y);
    if (c.traccia && d > ACCANTO && (w.tick + a.id) % 3) {
      immagina(c.traccia, DT);
      return true;
    }
    const prima = c.traccia?.corre ?? 0;
    const ferma = prey.state === HIDING || prey.state === STILL;
    if (d < ACCANTO * 0.6 || w.vista.vede(a, prey)) percepisce(w, a, prey, 'vista', DT * (c.traccia ? 3 : 1));
    else if (!ferma && d < 16) percepisce(w, a, prey, 'udito', DT * 3);
    // Il naso segue chi si muove, e una ferita aperta da più lontano. Chi sta immobile nel folto quasi non lascia odore.
    else if (d < (ferma ? 7 : 34 + 60 * prey.ferite) * a.genes.sense) percepisce(w, a, prey, 'olfatto', DT * 3);
    else {
      // Basta che la veda uno del branco.
      const amico = this.hunters.find((m) => m !== a && m.kind === a.kind && m.home === a.home && m.target === prey.id && (m.cervello?.traccia?.sicuro ?? 0) > 0.9 && dist(m.x - a.x, m.y - a.y) < 90);
      if (amico) percepisce(w, a, prey, 'branco', DT * 3);
      else if (c.traccia) immagina(c.traccia, DT);
      else {
        // L'ha appena scelta, quindi un indizio l'ha avuto: parte da lì, senza esserne sicuro.
        percepisce(w, a, prey, 'olfatto', DT);
        c.traccia!.sicuro = 0.7;
      }
    }
    const t = c.traccia!;
    if (t.corre > 0 && !prima && t.come === 'vista') scoperto(a, prey.kind, d, this.attesa(a, prey).allarme);
    // Arrivato dove credeva che fosse, non c'è: o non ci crede più.
    if (t.sicuro > 0.2 && (t.sicuro > 0.65 || dist(t.x - a.x, t.y - a.y) > 4)) return true;
    a.tx = t.x;
    a.ty = t.y;
    a.state = LOST;
    a.target = 0;
    a.timer = 9 + dist(t.x - a.x, t.y - a.y) / (VERT[a.kind].run * 0.5);
    impara(a, prey.kind, false, this.attesa(a, prey).allarme);
    c.traccia = null;
    c.scelta = null;
    c.idee = [];
    return false;
  }
  /** Il lupo pensa e si muove. Vero se ha la preda sotto i denti. */
  private caccia(a: Animal & { kind: Beast }, prey: Animal & { kind: Beast }): boolean {
    if (a.kind === 'volpe' && prey.kind === 'topo') return this.golosi.insidia(a, prey);
    const w = this.w;
    const v = VERT[a.kind];
    const c = cervello(a);
    if (!c.traccia || c.traccia.id !== prey.id) if (!this.segue(a, prey)) return false;
    const t = c.traccia!;
    const vera = dist(prey.x - a.x, prey.y - a.y);
    const d0 = dist(t.x - a.x, t.y - a.y);
    if (grossa(prey) && prey.z < 1.2 && vera < (assalito(prey) ? 14 : braccio(a, prey, 0.6) + 0.8)) {
      this.lotta.assalta(w, a, prey);
      return false;
    }
    // Vicino si decide in fretta, lontano c'è tempo.
    if (!c.scelta || w.time - c.t > (d0 < 25 ? 0.3 : 0.6)) {
      const soci: Compagno[] = this.hunters.filter((m) => m !== a && m.kind === a.kind && m.target === prey.id && dist(m.x - prey.x, m.y - prey.y) < 90).slice(0, 4);
      // Giudica il riparo da dove crede che sia lei, non da dove è davvero.
      const ombra: Animal = { ...a, state: CREEP, moving: true, z: 0 };
      const lei: Animal = { ...prey, x: t.x, y: t.y };
      const idea = progetta(w, a, this.attesa(a, prey), soci,
        (x, y) => {
          ombra.x = x;
          ombra.y = y;
          return !w.vista.vede(lei, ombra);
        },
        (x, y) => w.inside(x, y, 9) && w.firm(x, y));
      if (!idea) {
        // Non ne vale la pena: lo decide lui, non un orologio.
        // Insegna qualcosa solo una caccia tentata davvero.
        if (t.corre > 0.4 && a.breath < 0.75) impara(a, prey.kind, false, this.attesa(a, prey).allarme);
        c.no = prey.id;
        c.finoA = w.time + 18;
        c.traccia = null;
        a.target = 0;
        a.timer = 4;
        a.state = a.breath < 0.5 ? 'riprende fiato' : RINUNCIA;
        a.moving = false;
        return false;
      }
    }
    const s = c.scelta!;
    const fugge = t.corre > 0.4;
    a.timer = 9;
    a.state = s.passo < 0.05 ? ASPETTA : s.basso ? CREEP : fugge || s.passo > 0.9 ? LABEL[a.kind]! : SPOTS;
    const spinta = Math.min(s.passo, fiatone(a.breath));
    a.breath = clampP2(a.breath + Math.min(0, respiro(a.kind, s.passo)) * DT, 0, 1);
    a.energy -= brucia(s.passo) * DT;
    if (s.passo > 0.7 && VERT[prey.kind].mass > 0.04) w.scene(`caccia-${prey.id}`, 6 + Math.min(4, VERT[prey.kind].mass), `${v.article.replace(/^./, (l) => l.toUpperCase())} insegue ${VERT[prey.kind].article}: ${a.name} contro ${prey.name}`, prey);
    if (s.passo < 0.05) {
      a.moving = false;
      a.vel = 0;
      a.dir += Math.atan2(Math.sin(Math.atan2(t.y - a.y, t.x - a.x) - a.dir), Math.cos(Math.atan2(t.y - a.y, t.x - a.x) - a.dir)) * 0.2;
      return false;
    }
    // A un passo dai denti si va dritti addosso.
    const [gx, gy] = d0 < 7 ? [t.x, t.y] : [a.x + Math.cos(s.verso) * Math.max(12, d0), a.y + Math.sin(s.verso) * Math.max(12, d0)];
    w.go(a, gx, gy, 0, v.run * spinta);
    sente(a, s.passo);
    return dist(prey.x - a.x, prey.y - a.y) <= 1.3 && Math.abs(a.z - prey.z) <= 3;
  }

  /** Chi potrebbe essere mangiato: si guarda intorno, si fa un'idea del pericolo e sceglie. Falso se può pensare ad altro. */
  private prudenza(a: Animal & { kind: Beast }): boolean {
    const w = this.w;
    const foes = FOES[a.kind]!;
    const c = cervello(a);
    const corre = a.state === 'fugge';
    const via = corre || a.state === ALOOF;
    const attento = via || a.state === STILL || a.state === HIDING;
    const chi = c.traccia;
    const dChi = chi ? dist(chi.x - a.x, chi.y - a.y) : Infinity;
    if ((w.tick + a.id) % (dChi < 30 ? 1 : dChi < 90 ? 2 : 5) === 0) {
      let foe: Animal | undefined;
      let least = Infinity;
      for (const b of this.hunters) {
        const dx = b.x - a.x;
        if (dx > 130 || dx < -130 || b === a || b.dead || b.gone) continue;
        const k = b.kind as Beast;
        const d = dist(dx, b.y - a.y);
        if (d > 130 || !(foes.of.includes(k) || k === 'orso' || (foes.sly.includes(k) && b.target === a.id && b.moving)) || hidden(b) || SLEEP.test(b.state) || b.age < VERT[k].wean) continue;
        const conta = d / w.mente.knows(w, a, b) / (b.id === chi?.id ? 1.3 : 1);
        if (conta >= least) continue;
        // Chi non sta scappando ha altro da fare: da lontano se ne accorge solo se quello si muove allo scoperto e lui alza la testa.
        const attenzione = attento ? 1 : (a.genes.sense * (0.75 + 0.5 * a.fear) * (1 + 0.05 * Math.min(6, a.band))) / (1 + (d / 60) ** 2);
        const sentito = d * (b.state === CREEP ? 1.25 + 1.3 * w.paura.cover(w, b.x, b.y) : 1) < foes.near * 0.6 * a.genes.sense;
        if (!sentito && (!w.vista.vede(a, b) || !w.rng.chance(clampP2(attenzione, 0.03, 1)))) continue;
        least = conta;
        foe = b;
      }
      if (foe) {
        const nuovo = chi?.id !== foe.id;
        percepisce(w, a, foe, 'vista', DT);
        if (nuovo) {
          this.warn(a, foe);
          w.mente.sight(w, a, foe);
        }
      } else if (chi) immagina(chi, DT * (dChi < 30 ? 1 : dChi < 90 ? 2 : 5));
      if (c.traccia && c.traccia.sicuro < 0.25) {
        c.traccia = null;
        c.scelta = null;
        c.idee = [];
      }
    }
    const t = c.traccia;
    const cover = via || a.state === 'corre al riparo' ? w.paura.cover(w, a.x, a.y) : 0;
    if (!t) {
      if (a.state === ALOOF) return this.calm(a);
      return this.recover(a, cover);
    }
    const d = dist(t.x - a.x, t.y - a.y);
    if (!c.scelta || w.time - c.t > (d < 14 ? 0.18 : d < 50 ? 0.4 : 0.8)) {
      // Se i vicini scappano, un motivo c'è.
      let panico = 0;
      for (const b of this.others(a.kind)) if (b !== a && b.state === 'fugge' && dist(b.x - a.x, b.y - a.y) < 40) panico = Math.min(1, panico + 0.5);
      decideFuga(w, a, { folto: (x, y) => (w.inside(x, y, 4) ? w.paura.cover(w, x, y) : 0), passa: (x, y) => w.inside(x, y, 9) && w.firm(x, y), teme: (x, y) => (w.inside(x, y, 4) ? w.mente.fear(w, a, x, y) : 1) }, panico);
    }
    const s = c.scelta!;
    if (s.nome === NONFUGGE) {
      if (attento) this.calm(a);
      return false;
    }
    if (a.errand) a.errand = null;
    if (s.passo < 0.05) {
      a.state = STILL;
      a.moving = false;
      a.vel = 0;
      a.timer = 3;
      a.fear = Math.min(1, a.fear + DT * 0.05);
      return true;
    }
    if (!via) {
      a.fear = Math.min(1, a.fear + (s.passo > 0.6 ? 0.35 : 0.12));
      a.target = 0;
      a.crush = 0;
      a.rival = 0;
      const cacciato = w.animal(t.id)?.target === a.id;
      if (cacciato) w.paura.scare(a.x, a.y, 0.14);
      if (s.passo > 0.6) w.mente.remember(w, a, { of: 'pericolo', what: cacciato ? 'inseguito' : 'avvisato', x: a.x, y: a.y, who: t.id, name: t.name, kind: t.kind, force: cacciato ? 0.95 : 0.5 });
    }
    a.state = s.passo > 0.6 ? 'fugge' : ALOOF;
    a.breath = clampP2(a.breath + (a.state === 'fugge' ? respiro(a.kind, s.passo) : 0) * DT, 0, 1);
    a.energy -= brucia(s.passo) * DT;
    w.go(a, a.x + Math.cos(s.verso) * 14, a.y + Math.sin(s.verso) * 14, 0, VERT[a.kind].run * Math.min(s.passo, 0.62 + 0.38 * Math.min(1, a.breath * 2.2)));
    sente(a, s.passo);
    return true;
  }
  /**
   * Come ci si avvicina a una preda che può voltarsi: di soppiatto solo dove lei non può vederlo, dietro un dosso, i tronchi,
   * i cespugli, le canne, l'erba alta davvero. Allo scoperto non si striscia: da lontano si trotta cercando un riparo,
   * da vicino si parte di corsa. Restituisce come muoversi, vuoto per l'inseguimento; la strada è in `tx`, `ty`.
   */
  private agguato(a: Animal & { kind: Beast }, prey: Animal & { kind: Beast }, d0: number, piano: { lontano: number; scatto: number; addosso: number }): string {
    if (prey.state === 'fugge' || d0 <= piano.addosso || assalito(prey)) return '';
    const gia = a.state === CREEP || a.state === SPOTS;
    // Chi è già scattato non torna a strisciare a metà corsa.
    if (a.state === LABEL[a.kind] && d0 < piano.scatto * 1.3) return '';
    const w = this.w;
    if (gia && (w.tick + a.id) % 5) return a.state;
    // Un'ombra di sé stesso, bassa, per chiedersi: da laggiù mi vedrebbe?
    const ombra: Animal = { ...a, state: CREEP, moving: true, z: 0 };
    const coperto = !w.vista.vede(prey, ombra);
    const verso = Math.atan2(prey.y - a.y, prey.x - a.x);
    const lungo = Math.min(24, d0 * 0.4);
    let top = -Infinity;
    let riparo = false;
    [a.tx, a.ty] = [prey.x, prey.y];
    for (let i = 0; i < 7; i++) {
      // Prima dritto, poi sempre più di lato.
      const via = Math.ceil(i / 2) * (i % 2 ? 0.42 : -0.42);
      const [x, y] = [a.x + Math.cos(verso + via) * lungo, a.y + Math.sin(verso + via) * lungo];
      if (!w.inside(x, y, 9) || !w.firm(x, y)) continue;
      ombra.x = x;
      ombra.y = y;
      const nascosto = !w.vista.vede(prey, ombra);
      const s = Math.cos(via) + (nascosto ? 1.2 : 0) - 0.3 * Math.max(0, w.steep(x, y) - 0.8);
      if (s <= top) continue;
      top = s;
      riparo = nascosto;
      [a.tx, a.ty] = [x, y];
    }
    if (coperto && riparo) return d0 > piano.lontano ? SPOTS : CREEP;
    // Il riparo finisce qui: se è a tiro si parte, altrimenti si va avanti a viso aperto.
    return d0 < piano.scatto ? '' : SPOTS;
  }

  /**
   * Chi passa con una preda sotto gli occhi non tira dritto: la caccia anche se non era uscito per quello.
   * Fa eccezione chi è sazio, chi non ha fiato e chi ha già una carcassa da finire.
   */
  private occasione(a: Animal & { kind: Beast }): boolean {
    if (!STALKS.has(a.kind) || hidden(a) || SLEEP.test(a.state) || a.thirst > 1.1) return false;
    if (a.target ? this.w.animal(a.target) : a.state === LOST) return true;
    if (a.kind === 'volpe') return this.golosi.occasione(a);
    const w = this.w;
    if ((w.tick + a.id) % 8 || a.energy > SAZIO || a.breath < 0.4 || (a.timer > 0 && a.state === 'manca la preda')) return false;
    if (!mature(a) && a.energy > 0.5) return false;
    if (w.corpses.some((c) => c.meat > 0.4 && dist(c.x - a.x, c.y - a.y) < 110)) return false;
    const preda = this.scorge(a);
    if (!preda) return false;
    a.target = preda.id;
    a.timer = a.kind === 'lupo' ? 34 : 15;
    a.stay = 0;
    a.crush = 0;
    return true;
  }

  /** La preda migliore tra quelle che ha davvero sotto gli occhi, da qui all'orizzonte. Nel branco basta che la veda uno. */
  private scorge(a: Animal & { kind: Beast }): Animal | undefined {
    if (!STALKS.has(a.kind)) return undefined;
    const w = this.w;
    this.conta(a);
    const viste: [number, Animal][] = [];
    for (const kind of PREDE[a.kind]!) for (const b of this.others(kind)) {
      if (b === a || b.dead || b.gone || hidden(b) || (a.cervello?.no === b.id && w.time < a.cervello.finoA)) continue;
      const d = dist(b.x - a.x, b.y - a.y);
      let s = this.appetite(a, b) / (30 + d);
      if (s <= 0 || d > w.vista.portata(a, b)) continue;
      // Si scelgono i deboli: malati, sfiniti.
      if (b.ill) s *= 1 + b.ill.load;
      if (b.energy < 0.25) s *= 1.3;
      // L'odore del sangue si segue da lontano.
      if (b.ferite > 0.1) s *= 1 + 2 * b.ferite;
      viste.push([s, b]);
    }
    if (a.kind === 'lupo') for (const m of this.hunters) {
      if (m === a || m.kind !== 'lupo' || m.home !== a.home || !m.target || dist(m.x - a.x, m.y - a.y) > 170) continue;
      const b = w.animal(m.target);
      if (b && !b.dead && !hidden(b) && this.appetite(a, b) > 0.5 && !(a.cervello?.no === b.id && w.time < a.cervello.finoA)) return b;
    }
    // Dalla più invitante in giù, la prima che si vede: tirare la linea costa, e quasi sempre ne basta una.
    viste.sort((p, q) => q[0] - p[0] || p[1].id - q[1].id);
    for (const [, b] of viste) if (w.vista.vede(a, b)) return b;
    return undefined;
  }
  /** Quanti lupi del suo branco ha vicino, lui compreso. */
  #branco = 1;
  private conta(a: Animal): void {
    this.#branco = 1;
    if (a.kind === 'lupo') for (const m of this.hunters) if (m !== a && m.kind === 'lupo' && m.home === a.home && mature(m) && dist(m.x - a.x, m.y - a.y) < 140) this.#branco++;
  }

  /** Senza tracce non si gira in tondo: si trotta lontano, da un crinale all'altro, guardandosi intorno. */
  private perlustra(a: Animal & { kind: Beast }): void {
    const w = this.w;
    const lungo = a.kind === 'lupo' ? 170 : 90;
    for (let i = 0; i < 5; i++) {
      const h = a.dir + w.rng.gauss() * (0.6 + i * 0.5);
      const d = lungo * w.rng.range(0.5, 1.2);
      const [x, y] = [a.x + Math.cos(h) * d, a.y + Math.sin(h) * d];
      if (!w.inside(x, y, 16) || !w.firm(x, y) || w.steep(x, y) > 1) continue;
      a.tx = x;
      a.ty = y;
      a.stay = d / VERT[a.kind].walk;
      return;
    }
    this.stroll(a);
  }

  /** Chi caccia a terra sente l'odore: la preda più vicina entro un raggio, anche nascosta. */
  private sniff(a: Animal & { kind: Beast }, r: number): Animal | undefined {
    let best: Animal | undefined;
    let top = 0;
    this.conta(a);
    for (const kind of PREDE[a.kind] ?? []) {
      for (const b of this.others(kind)) {
        if (b.dead || hidden(b) || (a.cervello?.no === b.id && this.w.time < a.cervello.finoA)) continue;
        const dx = b.x - a.x;
        if (dx > r || dx < -r) continue;
        const d = dist(dx, b.y - a.y);
        if (d >= r) continue;
        const s = (this.appetite(a, b) * (1 + 2 * b.ferite)) / (12 + d);
        if (s <= top) continue;
        top = s;
        best = b;
      }
    }
    return best;
  }

  /** Quanto una preda è invitante, e quanto si fa notare. */
  private appetite(a: Animal & { kind: Beast }, b: Animal): number {
    const { kind } = a;
    if (kind === 'cinciallegra') {
      if (b.kind === 'bruco') return 0.7 + b.load * 0.5;
      if (b.kind === 'crisalide') return this.w.season === 3 ? 0.4 : 0.15;
      if (b.kind === 'ragno') return 0.05;
      if (b.kind === 'cavalletta') return b.z < 1 ? 0.06 : 0;
      if (b.kind !== 'farfalla') return 0;
      // Vede meglio chi stona con i fiori: è la pressione che fa evolvere i colori delle ali.
      const h = this.w.localHue(b.x, b.y);
      return (0.1 + (h < 0 ? 0.5 : hueDist(h, b.genes.hue))) * b.genes.size * 1.1;
    }
    if (kind === 'allocco') return b.kind === 'topo' ? 1 : b.kind === 'rana' ? 0.15 : b.kind === 'pipistrello' ? 0.06 : 0;
    if (kind === 'volpe') return b.kind === 'lepre' ? (mature(b) ? 0.8 : 1.4) : b.kind === 'topo' ? 0.8 : b.kind === 'rana' ? 0.3 : b.kind === 'lucertola' ? 0.2 : b.kind === 'marmotta' ? 0.5 : b.kind === 'scoiattolo' && b.z < 2 ? 0.4 : 0;
    switch (kind) {
      // Un lupo ferito non rischia un altro calcio.
      case 'lupo': return a.ferite > 0.45 && grossa(b) ? 0 : this.gola(1 - a.energy, this.#branco, b);
      case 'corvo': return b.kind === 'lucertola' || b.kind === 'rana' ? 0.2 : b.kind === 'bruco' || b.kind === 'larva' ? 0.1 : b.kind === 'topo' ? 0.1 : b.kind === 'cavalletta' ? 0.04 : 0;
      case 'aquila': return b.kind === 'marmotta' ? 1 : b.kind === 'lepre' ? 0.7 : b.kind === 'camoscio' ? (b.age < 200 ? 0.7 : 0) : b.kind === 'scoiattolo' ? 0.2 : b.kind === 'vipera' || b.kind === 'biscia' ? 0.15 : 0;
      // Le api sono tante ma piccole: il conto per l'alveare resta sopportabile.
      case 'gruccione': return b.kind === 'vespa' ? 1.2 : b.kind === 'cavalletta' ? 0.16 : b.kind === 'ape' && b.moving ? 0.035 : b.kind === 'fuco' ? 0.08 : b.kind === 'libellula' ? 0.05 : b.kind === 'farfalla' && b.moving ? 0.03 : 0;
      case 'pipistrello': return b.z < 0.8 ? 0 : b.kind === 'effimera' ? 0.6 : b.kind === 'cavalletta' ? 0.2 : b.kind === 'farfalla' && b.moving ? 0.05 : 0;
      case 'vipera': return b.kind === 'topo' ? 0.7 : b.kind === 'lucertola' ? 0.5 : b.kind === 'cavalletta' && b.age > 60 ? 0.05 : 0;
      case 'picchio': return b.kind === 'larva' ? 0.1 : 0;
      case 'pettirosso': return b.kind === 'bruco' ? 0.25 : b.kind === 'larva' || b.kind === 'cavalletta' ? 0.1 : b.kind === 'ragno' ? 0.04 : 0;
      case 'cuculo': return b.kind === 'bruco' ? 0.8 : 0;
      // La coccinella è amara: la rondine la prende di rado.
      case 'rondine': return b.z < 1.5 || !b.moving ? 0 : b.kind === 'vespa' ? 0.6 : b.kind === 'farfalla' || b.kind === 'fuco' ? 0.025 : b.kind === 'coccinella' ? 0.003 : b.kind === 'ape' ? 0.006 : b.kind === 'effimera' ? 0.5 : b.kind === 'libellula' ? 0.012 : 0;
      case 'cicogna': return b.kind === 'rana' ? 0.4 : b.kind === 'biscia' ? 0.6 : b.kind === 'topo' || b.kind === 'lucertola' ? 0.5 : b.kind === 'larva' || b.kind === 'bruco' || b.kind === 'cavalletta' ? 0.12 : isFish(b.kind) && girth(b) < 0.95 && b.z < 0.5 && this.w.shallow(b.x, b.y) ? 0.8 : 0;
      case 'lucertola': return b.z > 2.5 ? 0 : b.kind === 'formica' ? 0.25 : b.kind === 'cavalletta' ? 0.22 : b.kind === 'ragno' || b.kind === 'bruco' || b.kind === 'larva' ? 0.2 : 0;
      case 'biscia': return b.kind === 'rana' ? 0.5 : b.kind === 'girino' ? 0.3 : b.kind === 'topo' || b.kind === 'lucertola' ? 0.3 : isFish(b.kind) && girth(b) < 0.75 && this.w.shallow(b.x, b.y) ? 0.3 : 0;
      default: return 0;
    }
  }
  /**
   * Per un lupo tutto è preda: dipende dalla fame e da quanti sono. Il capriolo piace sempre; il cinghiale adulto e l'orso
   * si affrontano in tanti; lepri e marmotte riempiono un buco; topi e rane si mangiano solo quando non resta altro.
   */
  private gola(fame: number, branco: number, b: Animal): number {
    const grande = mature(b);
    const spinta = this.chased(b);
    switch (b.kind) {
      case 'capriolo': return (spinta ? 5 : 2) * (grande ? 1 : 1.5);
      // Sulla roccia nuda non lo si segue.
      case 'camoscio': return this.w.terra.rock[this.w.cell(b.x, b.y)] > CLIFF ? 0 : (spinta ? 3 : 1.1) * (grande ? 1 : 1.5);
      case 'cinghiale': return grande ? (spinta ? 2.4 : branco > 1 ? 0.8 : fame > 0.5 ? 0.35 : 0) : 1.6;
      case 'orso': return grande ? (branco > 3 && fame > 0.4 ? (spinta ? 3 : 1) : 0) : branco > 2 && fame > 0.4 ? 0.9 : 0;
      case 'lepre': return 0.3 + 0.6 * fame;
      case 'marmotta': return 0.2 + 0.5 * fame;
      case 'volpe': return fame > 0.55 ? 0.35 : 0;
      case 'scoiattolo': return fame > 0.6 && b.z < 1.5 ? 0.12 : 0;
      case 'cicogna':
      case 'corvo': return fame > 0.65 && b.z < 1 ? 0.12 : 0;
      case 'riccio': return fame > 0.72 ? 0.08 : 0;
      case 'topo': return fame > 0.68 ? 0.06 : 0;
      case 'lucertola':
      case 'biscia': return fame > 0.8 ? 0.03 : 0;
      default: return 0;
    }
  }
  private chased(b: Animal): boolean {
    return this.hunters.some((h) => h.kind === 'lupo' && h.target === b.id);
  }

  private perch(a: Animal & { kind: Beast }, label: string): void {
    const w = this.w;
    if (a.state === label) {
      a.stay -= DT;
      if (a.stay > 0) return;
      if (label === HOME.allocco.sleep || label === HOME.corvo.sleep) return;
      a.state = 'cambia posatoio';
      a.perch = 0;
    }
    let t = w.tree(a.perch);
    if (!t || !w.sturdy(t)) {
      let best = Infinity;
      const look = (o: Tree): void => {
        if (!w.sturdy(o)) return;
        // Il legno morto è pieno di larve: il picchio lo cerca.
        const d = Math.abs(dist(o.x - a.x, o.y - a.y) - 12) + w.rng.range(0, 45) - (a.kind === 'picchio' && o.state === 'secco' ? 50 : 0);
        if (d < best) {
          best = d;
          t = o;
        }
      };
      w.treesNear(a.x, a.y, 110, look);
      if (!t || !w.sturdy(t)) w.trees.forEach(look);
      if (!t || !w.sturdy(t)) return;
      a.perch = t.id;
    }
    const side = a.id % 2 ? 1 : -1;
    const pecker = a.kind === 'picchio' || a.kind === 'scoiattolo';
    const z = (pecker ? 7 + (a.id % 9) : a.kind === 'allocco' ? 20 : a.kind === 'corvo' ? 31 : 15 + (a.id % 7)) * t.s;
    a.state = a.kind === 'scoiattolo' ? 'corre verso un altro albero' : 'vola tra gli alberi';
    if (this.move(a, t.x + side * (pecker ? 1.5 : 1.5 + (a.id % 5) * 1.6) * t.s, t.y + 1.2, z, VERT[a.kind].walk) < 0.8) {
      a.state = label;
      a.stay = w.rng.range(4, 10);
      a.moving = false;
    }
  }

  /** Vola basso e a zigzag sopra il prato e sull'acqua. */
  private swoop(a: Animal & { kind: Beast }, label: string): void {
    const w = this.w;
    a.state = label;
    const t = a.timer;
    if ((w.tick + a.id) % 90 === 0 && w.rng.chance(0.6)) {
      const den = a.kind === 'pipistrello' ? this.denById.get(a.home) : undefined;
      const p = w.nearestPond(den?.x ?? a.x, den?.y ?? a.y);
      if (den && dist(p.x - den.x, p.y - den.y) > 130) {
        // Il pipistrello deve tornare prima dell'alba: resta nei dintorni della grotta.
        a.tx = Math.min(W - 20, Math.max(20, den.x + w.rng.gauss() * 45));
        a.ty = Math.min(H - 20, Math.max(20, den.y + w.rng.gauss() * 45));
      } else {
        a.tx = p.x + w.rng.gauss() * p.rx;
        a.ty = p.y + w.rng.gauss() * p.ry;
      }
    }
    a.timer = 1;
    w.wander(a, VERT[a.kind].walk, 6 + 4 * Math.sin(w.time * 0.9 + a.id));
    a.timer = t;
  }

  /** A zonzo, ma ognuno nel suo ambiente: biscia e cicogna non si allontanano dall'acqua. */
  private stroll(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if ((a.kind === 'biscia' || a.kind === 'cicogna') && dist(a.tx - a.x, a.ty - a.y) < 1.3) {
      [a.tx, a.ty] = w.rng.chance(a.kind === 'biscia' ? 0.3 : 0.1) ? w.water(a.x, a.y) : w.shore(a.x, a.y);
      a.timer = 12;
    }
    w.wander(a, VERT[a.kind].walk * (a.kind === 'cicogna' ? 0.7 : 1), 0);
  }

  /** Le piccole cose di chi non ha niente da fare: ognuna dura qualche secondo, poi ne viene un'altra. */
  private abitudine(a: Animal & { kind: Beast }): string {
    const w = this.w;
    const solita = IDLE[a.kind] ?? 'si ferma ad ascoltare';
    const altre = ABITUDINI[a.kind];
    if (!altre || a.fear > 0.25) return solita;
    // Chi sta all'erta lo fa più spesso di tutto il resto. Il caso qui non serve: basta che ognuno sia diverso.
    const n = Math.floor(w.time / 5.5 + a.id * 0.37);
    const k = Math.abs(Math.floor(Math.sin(n * 12.9898 + a.id * 78.233) * 43758.5453)) % (altre.length * 2 + 1);
    const cosa = altre[k];
    if (!cosa) return solita;
    if (cosa === FANGO && (w.season === 3 || w.hereTemp < 8)) return solita;
    return cosa;
  }

  private idle(a: Animal & { kind: Beast }): void {
    const w = this.w;
    if (RAPACI.has(a.kind)) return rapace(w, a, false, true);
    if (BECCHI.has(a.kind) && this.becchi.ozia(a)) return;
    if (a.kind === 'rondine') return this.swoop(a, 'volteggia sull’acqua');
    if (a.kind === 'pipistrello') return this.swoop(a, 'vola a zigzag nel buio');
    if (a.kind === 'scoiattolo') {
      this.bury(a);
      return this.perch(a, 'si guarda intorno');
    }
    if (a.kind === 'lupo' && a.stay > 0 && w.light < 0.25) {
      a.stay -= DT;
      a.state = 'ulula';
      w.scene(`ulula-${a.home}`, 4, 'I lupi ululano', a);
      w.noteOnce('ululato', YEAR, `${a.name} ulula, e dal buio il branco risponde.`, 'nota');
      return;
    }
    if (a.kind === 'corvo' && this.groom(a)) return;
    if (a.ferite > 0.15 && !VERT[a.kind].bird && Math.sin(w.time * 0.2 + a.id) > 0) {
      a.state = 'si lecca le ferite';
      a.moving = false;
      return;
    }
    if (this.play(a)) return;
    // Troppo vicino a un altro non ci si riposa.
    if (this.elbow(a)) a.stay = Math.min(a.stay, 0);
    else this.gather(a);
    if (VERT[a.kind].bird && a.kind !== 'cicogna') {
      const sings = w.season < 2 && !a.female;
      if (sings && a.kind === 'cuculo') return this.perch(a, 'canta: cu-cù');
      if (sings && a.kind === 'pettirosso') return this.perch(a, 'canta');
      return this.perch(a, a.kind === 'allocco' ? 'ascolta il buio' : a.kind === 'corvo' ? 'gracchia' : a.kind === 'picchio' && sings ? 'tambura sul tronco' : sings && a.kind === 'cinciallegra' ? 'canta' : 'si guarda intorno');
    }
    a.stay -= DT;
    // Su una parete nessuno si mette comodo: prima si cerca un ripiano.
    if (a.stay > 0 && (w.tick + a.id) % 10 === 0 && w.steep(a.x, a.y) > w.ledge(a.kind)) {
      a.stay = 0;
      [a.tx, a.ty] = w.flat(a.x, a.y, 24);
      a.timer = 8;
    }
    if (a.stay > 0) {
      a.state = this.abitudine(a);
      return;
    }
    if (a.stay < -6) a.stay = REPTILE.has(a.kind) ? w.rng.range(12, 30) : w.rng.range(2, 6);
    a.state = 'gironzola';
    // Non si allontana troppo da casa.
    const den = this.denById.get(a.home);
    if (den && dist(den.x - a.x, den.y - a.y) > this.range(a.kind) * 0.6) {
      a.tx = den.x;
      a.ty = den.y;
      a.timer = 6;
    }
    this.stroll(a);
  }
}

const MANGIA = 'mangia una carcassa';
const ALLO_SCAVO = 'dorme accanto allo scavo';
/** Chi tiene la preda in bocca o tra gli artigli e la mangia con calma. */
const MASTICA = new Set<Beast>(['lupo', 'volpe', 'aquila', 'allocco', 'cicogna', 'corvo', 'biscia', 'vipera']);
/** I piccoli a cui si porta la carne davanti alla tana. */
/** Chi fa a pezzi la preda sul nido, e per quanto. */
const SBRANA: Partial<Record<Beast, number>> = { aquila: 5, cicogna: 2.5, corvo: 2.5 };
const IMBECCA = 'imbecca i piccoli';
const PASTO_FUORI = new Set<Beast>(['lupo', 'volpe']);
/** Quando va incontro a un maschio che la cerca. */
const MEETS = 'risponde a un richiamo';
/** Quanti censimenti di fila sotto il minimo prima che arrivi un vagabondo. */
const WAIT = 160;
const SPIES = 'spia i nidi degli altri';
/** Cosa fa chi non ha niente da fare. */
const LAZY = new RegExp(`^(gironzola|si ferma ad ascoltare|si guarda intorno|gracchia|canta|tambura|volteggia sull|vola a zigzag|gioca|ulula|${SPIES}|${[...Object.values(IDLE), ...Object.values(ABITUDINI).flat()].join('|')})`);
/** Sopra questa quota di roccia nuda un lupo non sale. */
const CLIFF = 0.5;
const UP = 'al sicuro su un tronco';
export { CREEP };
export const SPOTS = 'ha visto una preda e accorcia le distanze';
export const RINUNCIA = 'lascia perdere: non ne vale la pena';
const STANDS = 'si alza in piedi e affronta i lupi';
/** Chi caccia a terra, con gli occhi e col naso, su tutto l'orizzonte. */
const STALKS = new Set<Beast>(['lupo', 'volpe']);
const PREDE: Partial<Record<Beast, readonly Beast[]>> = {
  lupo: ['capriolo', 'cinghiale', 'camoscio', 'lepre', 'marmotta', 'orso', 'volpe', 'scoiattolo', 'riccio', 'topo', 'cicogna', 'corvo', 'lucertola', 'biscia'],
  volpe: ['lepre', 'topo', 'marmotta', 'scoiattolo', 'lucertola'],
};
/** Sopra questa energia una preda che passa si guarda e basta. */
const SAZIO = 0.82;
/** A questa distanza una preda non sparisce più. */
const ACCANTO = 9;
/** Il capriolo che cambia quota con la stagione. */
const TREK = 'cambia pascolo con la stagione';
/** Chi ha visto un predatore e gli gira al largo, senza ancora scappare. */
export const ALOOF = 'si tiene alla larga';
const LOST = 'ha perso la preda, fiuta intorno';
export const DIG = 'rivolta la terra col grugno';
/** Quanto bruca, rispetto a una lepre. */
const v2 = (k: Beast): number => (k === 'lepre' ? 0.45 : k === 'marmotta' ? 0.5 : 1);
const clampP2 = (p: number, a: number, b: number): number => Math.min(b, Math.max(a, p));
const w0 = (w: World, p: number): boolean => w.rng.chance(p);
/** Ghiande sepolte al secondo da ogni topo, in autunno. */
const ACORN = 0.018;
/** Quante scorte al secondo nasconde chi raccoglie: più di quante un topo smemorato possa ricordare. */
const CACHE = 0.12;
/** Quanto resta da trovare d'inverno, rispetto alle altre stagioni, per chi vive di scorte: senza memoria si fa la fame. */
const LEAN = { topo: 0.2, scoiattolo: 0.05 };
/** Altezza del nido, per un albero di grandezza 1. */
const NEST: Partial<Record<Beast, number>> = { cinciallegra: 12, allocco: 19, picchio: 15, corvo: 33, cicogna: 41, scoiattolo: 21, pettirosso: 2.6, cuculo: 20 };
const KEEP: Partial<Record<Beast, string>> = { biscia: 'alla biscia', corvo: 'al corvo', cicogna: 'alla cicogna', volpe: 'alla volpe', vipera: 'alla vipera' };
const clampP = (p: number): number => Math.min(0.95, Math.max(0.05, p));
const RICCIO = new Set(['larva', 'bruco', 'formica', 'uovo', 'rana', 'coccinella', 'cavalletta', 'vipera']);
export const MEAL: Partial<Record<Animal['kind'], number>> = { lepre: 0.9, topo: 0.42, rana: 0.25, bruco: 0.3, farfalla: 0.3, crisalide: 0.3, ragno: 0.2, capriolo: 0.5, girino: 0.15, larva: 0.12, formica: 0.06, coccinella: 0.12, vespa: 0.15, ape: 0.12, fuco: 0.14, lucertola: 0.3, biscia: 0.45, scardola: 0.4, trota: 0.45, luccio: 0.5, ninfa: 0.1, libellula: 0.16, effimera: 0.07, gerride: 0.05, cavalletta: 0.12, orso: 0.6, volpe: 0.6, riccio: 0.35, cicogna: 0.45, corvo: 0.35, marmotta: 0.7, camoscio: 0.6, scoiattolo: 0.4, vipera: 0.35, pipistrello: 0.25, cinghiale: 0.55 };
