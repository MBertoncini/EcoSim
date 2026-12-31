import { dependent, haSete, isBeast } from '../sim/fauna.ts';
import { Pensieri } from './cervello.ts';
import { ANIMALS, EGGS, FLOWERS, SEASONS, VERT, type Beast, type Kind } from '../sim/species.ts';
import { M } from '../render/monti.ts';
import { isAquatic, isFish } from '../sim/pesci.ts';
import { W as WIDE, H as DEEP, DAY, LARVA_AGE, MONTH, PUPA_AGE, SEASON, World, YEAR, hueName, mature, type Animal, type Counts, type Hunter, type Nest, type Plant, type Spot } from '../sim/world.ts';
import { Evoluzione } from './evoluzione.ts';
import { LAST, PLACES } from '../sim/clima.ts';
import { Raccolta, type RaccoltaEvents } from './raccolta.ts';
import { css, hsl } from '../render/renderer.ts';
import { B } from '../render/bosco.ts';
import { gambe, type Limb } from '../render/membra.ts';
import { S, stamp } from '../render/sprites.ts';
import { onLand } from '../sim/geni.ts';
import { title as formName } from '../sim/forme.ts';
import { speciesOf } from '../sim/stirpe.ts';
import { place, rifugio } from './parole.ts';
import { opera, stato, viaggi } from '../sim/casa.ts';
import { N } from '../render/nuovi.ts';
import { LAYERS, type Layer } from '../render/renderer.ts';
import { MALADIES, type Malady } from '../sim/salute.ts';
import { BUSHES } from '../sim/frutti.ts';
import { haForma } from '../render/forme3d.ts';
import type { Posa } from '../render/ritratti.ts';
import { indole, intento } from '../sim/istinto.ts';
import { PERDUTO, posti, racconta, vivo, type Ricordo } from '../sim/mente.ts';
import { Album } from './album.ts';
import { Cronache } from './cronache.ts';
import type { Storia } from '../sim/cronaca.ts';
import { ALTA, LARGA, scenetta } from './ricordi.ts';
import { Invito } from './invito.ts';
import { Voce } from './voce.ts';

const haCorpo = (k: string): boolean => k in VERT || haForma(k as Kind);

export interface HudEvents {
  speed(v: number): void;
  sound(): boolean;
  meadows: Omit<RaccoltaEvents, 'toast'>;
  species(k: keyof Counts | `malati_${Malady}`): void;
  release(): void;
  follow(id: number): void;
  xray(): boolean;
  /** Entra negli occhi dell'animale scelto, o ne esce. */
  occhio(): void;
  go(x: number, y: number): void;
  /** Corre a vedere: chi, o almeno dove. */
  see(at: Spot): void;
  layer(l: Layer): void;
  director(): void;
  /** Va dal protagonista di una storia. */
  storia(s: Storia): void;
}

/** I quattro angoli di ciò che si inquadra, in unità di mondo. */
export type View = [number, number][];

const DOTS: Record<Beast, string> = {
  cinciallegra: '#e2c52c', topo: '#8a5a35', lepre: '#5b3a1e', riccio: '#231a15', volpe: '#d2491c', allocco: '#7a4fa0',
  capriolo: '#b9743c', lupo: '#5d6672', orso: '#3d2415', corvo: '#15151b', picchio: '#c93226', rondine: '#6f8fb8', cicogna: '#fbf8ef', lucertola: '#7f9a2e', biscia: '#3f5a3a',
  cinghiale: '#4a3a2e', pettirosso: '#e06a2c', cuculo: '#77848e',
  pipistrello: '#4d3b52', camoscio: '#8a5f3b', marmotta: '#c2985a', aquila: '#6b3f1a', gruccione: '#2f9fa8', vipera: '#8f3b2a', scoiattolo: '#b5581f',
};
const DOT_SIZE: Partial<Record<Beast, number>> = { volpe: 5, lupo: 5.6, orso: 7, capriolo: 4.6, topo: 2.6, lucertola: 2.2, rondine: 2.6, cicogna: 5, pipistrello: 2.4, camoscio: 4.4, marmotta: 2.8, aquila: 5.4, gruccione: 2.8, vipera: 2.4, scoiattolo: 2.8, cinghiale: 5, pettirosso: 2.6, cuculo: 3 };

/** Una riga per specie: gli adulti in grande, gli altri stadi di vita sotto. */
type Row = { key: keyof Counts; label: string; stages?: (keyof Counts)[] };
const CENSUS: [string, Row[]][] = [
  ['Prato', [
    { key: 'fiori', label: 'Fiori' },
    { key: 'afidi', label: 'Afidi' },
    { key: 'ape', label: 'Api', stages: ['covata', 'fuco', 'regina'] },
    { key: 'farfalla', label: 'Farfalle', stages: ['uova_farfalla', 'bruco', 'crisalide'] },
    { key: 'coccinella', label: 'Coccinelle', stages: ['uova_coccinella', 'larva', 'pupa'] },
    { key: 'cavalletta', label: 'Cavallette', stages: ['uova_cavalletta'] },
    { key: 'formica', label: 'Formiche', stages: ['covata_formica'] },
    { key: 'ragno', label: 'Ragni', stages: ['uova_ragno'] },
    { key: 'rana', label: 'Rane', stages: ['uova_rana', 'girino'] },
    { key: 'vespa', label: 'Calabroni' },
  ]],
  ['Mammiferi', [
    { key: 'topo', label: 'Topi selvatici', stages: ['piccoli_topo'] },
    { key: 'lepre', label: 'Lepri', stages: ['piccoli_lepre'] },
    { key: 'riccio', label: 'Ricci', stages: ['piccoli_riccio'] },
    { key: 'scoiattolo', label: 'Scoiattoli', stages: ['piccoli_scoiattolo'] },
    { key: 'pipistrello', label: 'Pipistrelli', stages: ['piccoli_pipistrello'] },
    { key: 'marmotta', label: 'Marmotte', stages: ['piccoli_marmotta'] },
    { key: 'camoscio', label: 'Camosci', stages: ['piccoli_camoscio'] },
    { key: 'volpe', label: 'Volpi', stages: ['piccoli_volpe'] },
    { key: 'capriolo', label: 'Caprioli', stages: ['piccoli_capriolo'] },
    { key: 'cinghiale', label: 'Cinghiali', stages: ['piccoli_cinghiale'] },
    { key: 'lupo', label: 'Lupi', stages: ['piccoli_lupo'] },
    { key: 'orso', label: 'Orsi', stages: ['piccoli_orso'] },
  ]],
  ['Uccelli', [
    { key: 'cinciallegra', label: 'Cinciallegre', stages: ['uova_cinciallegra', 'piccoli_cinciallegra'] },
    { key: 'pettirosso', label: 'Pettirossi', stages: ['uova_pettirosso', 'piccoli_pettirosso'] },
    { key: 'cuculo', label: 'Cuculi', stages: ['uova_cuculo', 'piccoli_cuculo'] },
    { key: 'picchio', label: 'Picchi rossi', stages: ['uova_picchio', 'piccoli_picchio'] },
    { key: 'rondine', label: 'Rondini', stages: ['uova_rondine', 'piccoli_rondine'] },
    { key: 'cicogna', label: 'Cicogne', stages: ['uova_cicogna', 'piccoli_cicogna'] },
    { key: 'corvo', label: 'Corvi', stages: ['uova_corvo', 'piccoli_corvo'] },
    { key: 'gruccione', label: 'Gruccioni', stages: ['uova_gruccione', 'piccoli_gruccione'] },
    { key: 'allocco', label: 'Allocchi', stages: ['uova_allocco', 'piccoli_allocco'] },
    { key: 'aquila', label: 'Aquile', stages: ['uova_aquila', 'piccoli_aquila'] },
  ]],
  ['Rettili', [
    { key: 'lucertola', label: 'Lucertole', stages: ['uova_lucertola'] },
    { key: 'biscia', label: 'Bisce', stages: ['uova_biscia'] },
    { key: 'vipera', label: 'Vipere' },
  ]],
  ['Acque', [
    { key: 'scardola', label: 'Scardole', stages: ['uova_scardola'] },
    { key: 'trota', label: 'Trote', stages: ['uova_trota'] },
    { key: 'luccio', label: 'Lucci', stages: ['uova_luccio'] },
    { key: 'libellula', label: 'Libellule', stages: ['uova_libellula', 'ninfa'] },
    { key: 'effimera', label: 'Effimere', stages: ['uova_effimera', 'larvetta'] },
    { key: 'gerride', label: 'Gerridi', stages: ['uova_gerride'] },
  ]],
];

const LABELS: Record<keyof Counts, string> = {
  fiori: 'fiori',
  afidi: 'afidi',
  ape: 'api',
  fuco: 'fuchi',
  regina: 'regine in attesa del volo nuziale',
  covata: 'covata nell’alveare',
  covata_formica: 'covata nel formicaio',
  farfalla: 'farfalle',
  uova_farfalla: 'uova di farfalla',
  bruco: 'bruchi',
  crisalide: 'crisalidi',
  coccinella: 'coccinelle',
  uova_coccinella: 'uova di coccinella',
  larva: 'larve di coccinella',
  pupa: 'pupe di coccinella',
  formica: 'formiche',
  ragno: 'ragni',
  uova_ragno: 'uova di ragno',
  rana: 'rane',
  uova_rana: 'uova di rana',
  girino: 'girini',
  vespa: 'calabroni',
  cinciallegra: 'cinciallegre',
  uova_cinciallegra: 'uova di cinciallegra',
  piccoli_cinciallegra: 'pulcini di cinciallegra',
  topo: 'topi selvatici',
  piccoli_topo: 'topolini nella tana',
  lepre: 'lepri',
  piccoli_lepre: 'leprotti',
  riccio: 'ricci',
  piccoli_riccio: 'piccoli di riccio',
  volpe: 'volpi',
  piccoli_volpe: 'volpacchiotti',
  allocco: 'allocchi',
  uova_allocco: 'uova di allocco',
  piccoli_allocco: 'pulcini di allocco',
  capriolo: 'caprioli',
  piccoli_capriolo: 'caprioli appena nati, nel folto',
  lupo: 'lupi',
  piccoli_lupo: 'lupacchiotti',
  orso: 'orsi',
  piccoli_orso: 'orsacchiotti',
  corvo: 'corvi',
  uova_corvo: 'uova di corvo',
  piccoli_corvo: 'pulcini di corvo',
  picchio: 'picchi rossi',
  uova_picchio: 'uova di picchio',
  piccoli_picchio: 'pulcini di picchio',
  rondine: 'rondini',
  uova_rondine: 'uova di rondine',
  piccoli_rondine: 'rondinini',
  cicogna: 'cicogne',
  uova_cicogna: 'uova di cicogna',
  piccoli_cicogna: 'cicognini',
  lucertola: 'lucertole',
  uova_lucertola: 'uova di lucertola',
  biscia: 'bisce',
  uova_biscia: 'uova di biscia',
  piccoli_lucertola: 'lucertole',
  piccoli_biscia: 'bisce',
  scardola: 'scardole',
  uova_scardola: 'uova di scardola',
  trota: 'trote',
  uova_trota: 'uova di trota',
  luccio: 'lucci',
  uova_luccio: 'uova di luccio',
  libellula: 'libellule',
  uova_libellula: 'uova di libellula',
  ninfa: 'ninfe di libellula',
  effimera: 'effimere',
  uova_effimera: 'uova di effimera',
  larvetta: 'larve di effimera',
  gerride: 'gerridi',
  uova_gerride: 'uova di gerride',
  cavalletta: 'cavallette',
  uova_cavalletta: 'uova di cavalletta, sotto terra',
  pipistrello: 'pipistrelli',
  piccoli_pipistrello: 'piccoli di pipistrello',
  camoscio: 'camosci',
  piccoli_camoscio: 'camosci appena nati',
  marmotta: 'marmotte',
  piccoli_marmotta: 'marmottini nella tana',
  aquila: 'aquile',
  uova_aquila: 'uova di aquila',
  piccoli_aquila: 'aquilotti',
  gruccione: 'gruccioni',
  uova_gruccione: 'uova di gruccione',
  piccoli_gruccione: 'pulcini di gruccione',
  vipera: 'vipere',
  piccoli_vipera: 'vipere',
  scoiattolo: 'scoiattoli',
  piccoli_scoiattolo: 'scoiattolini nel nido',
  cinghiale: 'cinghiali',
  piccoli_cinghiale: 'cinghialetti nella lestra',
  pettirosso: 'pettirossi',
  uova_pettirosso: 'uova di pettirosso',
  piccoli_pettirosso: 'pulcini di pettirosso',
  cuculo: 'cuculi',
  uova_cuculo: 'uova di cuculo nei nidi degli altri',
  piccoli_cuculo: 'piccoli di cuculo nei nidi degli altri',
};

/** Le metamorfosi, dall'uovo all'adulto. */
const CYCLES: Partial<Record<Kind, (keyof Counts)[]>> = {
  farfalla: ['uova_farfalla', 'bruco', 'crisalide', 'farfalla'],
  coccinella: ['uova_coccinella', 'larva', 'pupa', 'coccinella'],
  ragno: ['uova_ragno', 'ragno'],
  rana: ['uova_rana', 'girino', 'rana'],
  cinciallegra: ['uova_cinciallegra', 'piccoli_cinciallegra', 'cinciallegra'],
  allocco: ['uova_allocco', 'piccoli_allocco', 'allocco'],
  topo: ['piccoli_topo', 'topo'],
  lepre: ['piccoli_lepre', 'lepre'],
  riccio: ['piccoli_riccio', 'riccio'],
  volpe: ['piccoli_volpe', 'volpe'],
  capriolo: ['piccoli_capriolo', 'capriolo'],
  lupo: ['piccoli_lupo', 'lupo'],
  orso: ['piccoli_orso', 'orso'],
  corvo: ['uova_corvo', 'piccoli_corvo', 'corvo'],
  picchio: ['uova_picchio', 'piccoli_picchio', 'picchio'],
  rondine: ['uova_rondine', 'piccoli_rondine', 'rondine'],
  cicogna: ['uova_cicogna', 'piccoli_cicogna', 'cicogna'],
  lucertola: ['uova_lucertola', 'lucertola'],
  biscia: ['uova_biscia', 'biscia'],
  scardola: ['uova_scardola', 'scardola'],
  trota: ['uova_trota', 'trota'],
  luccio: ['uova_luccio', 'luccio'],
  libellula: ['uova_libellula', 'ninfa', 'libellula'],
  effimera: ['uova_effimera', 'larvetta', 'effimera'],
  gerride: ['uova_gerride', 'gerride'],
  cavalletta: ['uova_cavalletta', 'cavalletta'],
  pipistrello: ['piccoli_pipistrello', 'pipistrello'],
  camoscio: ['piccoli_camoscio', 'camoscio'],
  marmotta: ['piccoli_marmotta', 'marmotta'],
  aquila: ['uova_aquila', 'piccoli_aquila', 'aquila'],
  gruccione: ['uova_gruccione', 'piccoli_gruccione', 'gruccione'],
  scoiattolo: ['piccoli_scoiattolo', 'scoiattolo'],
  cinghiale: ['piccoli_cinghiale', 'cinghiale'],
  pettirosso: ['uova_pettirosso', 'piccoli_pettirosso', 'pettirosso'],
  cuculo: ['uova_cuculo', 'piccoli_cuculo', 'cuculo'],
};
/** Un volto per ogni malattia: chi ne soffre di più. */
const PATIENT: Record<Malady, keyof Counts> = { rogna: 'volpe', tularemia: 'lepre', chitridio: 'rana', vaiolo: 'cinciallegra', distoma: 'formica', cotesia: 'bruco' };
const LAYER_NAMES: Record<Exclude<Layer, ''>, [string, string]> = {
  paura: ['Paura', 'Dove gli animali sono stati inseguiti: chi viene cacciato evita le zone rosse'],
  erba: ['Erba', 'Quanta erba resta da brucare'],
  zecche: ['Zecche', 'Dove le zecche aspettano chi passa'],
  sentieri: ['Sentieri', 'Dove l’erba è stata calpestata di più'],
};
/** I quadrupedi si compongono: corpo, zampe, coda. Anca, spalla e terra sono nei pixel del disegno del corpo. */
const QUAD: Partial<Record<Limb, { cell: number; hip: [number, number]; shoulder: [number, number]; ground: number; up: number; tail?: [number, number, number, number] }>> = {
  volpe: { cell: B.fox, hip: [151, 252], shoulder: [342, 252], ground: 471, up: 0, tail: [B.foxTail, 0.5, -0.25, -0.02] },
  capriolo: { cell: B.deer, hip: [138, 200], shoulder: [340, 200], ground: 491, up: -0.04 },
  lupo: { cell: B.wolf, hip: [142, 216], shoulder: [342, 218], ground: 476, up: -0.03, tail: [B.wolfTail, 0.42, -0.36, 0.02] },
  orso: { cell: B.bear, hip: [127, 254], shoulder: [332, 240], ground: 486, up: -0.04 },
  cinghiale: { cell: N.boar, hip: [132, 234], shoulder: [322, 226], ground: 481, up: -0.02 },
  camoscio: { cell: M.chamois, hip: [138, 206], shoulder: [338, 206], ground: 491, up: -0.04 },
};
const PLAIN: Partial<Record<string, number>> = { topo: B.mouse, lepre: B.hare, riccio: B.hedgehog, allocco: B.owl, corvo: B.crow, picchio: B.pecker, cicogna: B.stork, rondine: B.swallow, marmotta: M.marmot, aquila: M.eagle, gruccione: M.beeEater, pettirosso: N.robin, cuculo: N.cuckoo };

export const stageOf = (a: Animal): keyof Counts => (a.kind === 'uovo' ? `uova_${a.of!}` : dependent(a) ? `piccoli_${a.kind as Beast}` : a.kind);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function portrait(size: number, cls = ''): HTMLCanvasElement {
  const c = el('canvas', cls);
  c.width = c.height = size * 2;
  c.setAttribute('aria-hidden', 'true');
  return c;
}

export class Hud {
  private when = el('p', 'stagione');
  private code = el('p', 'codice');
  private dial = portrait(84);
  private census = new Map<keyof Counts, { row: HTMLElement; n: HTMLElement; curve: HTMLCanvasElement | null }>();
  private links = new Map<string, { li: HTMLElement; n: HTMLElement }>();
  private web = false;
  private pagina: 'storie' | 'diario' | 'catena' = 'storie';
  readonly voce = new Voce();
  readonly invito = new Invito((c, k) => this.figure(c, k as keyof Counts));
  readonly album = new Album();
  readonly cronache: Cronache;
  private cronacheButton?: HTMLButtonElement;
  private list = el('ol');
  private diaryBox = el('section', 'foglio diario');
  private card = el('aside', 'foglio cartellino');
  private hint = el('div', 'suggerimento');
  private speedButtons = new Map<number, HTMLButtonElement>();
  private lastDiary = '';
  private cardFor = 0;
  private toastTimer = 0;
  private scenes = el('div', 'elenco');
  private lastScenes = '';
  private regia = el('button', '', 'Regia');
  private ills = new Map<Malady, { row: HTMLElement; n: HTMLElement; info: HTMLElement; curve: HTMLCanvasElement }>();
  /** Cosa mostra il cartellino di un vertebrato: i suoi numeri, la sua vita o ciò che ricorda. */
  private view: 'dati' | 'vita' | 'ricordi' | 'cervello' = 'dati';
  private pensieri = new Pensieri();
  /** Di chi si sta guardando il cervello, 0 se di nessuno. */
  pensa = 0;
  /** A ogni quadro: solo la luce del cervello aperto. */
  batti(ora: number): void {
    if (this.pensa) this.pensieri.batti(ora);
  }
  private lastMind = '';
  readonly book: Evoluzione;
  readonly meadows: Raccolta;
  private map = el('canvas', 'mappa');
  private land: HTMLCanvasElement | null = null;
  private landFor = '';
  /** Di quale prato è il terreno pronto, e quello che si sta ridisegnando. */
  private landOf = '';
  private sketch: HTMLCanvasElement | null = null;
  private sketched = false;
  private showTab: (i: number) => void = () => {};

  constructor(
    private root: HTMLElement,
    private atlas: HTMLCanvasElement,
    private on: HudEvents,
  ) {
    this.book = new Evoluzione((c, k, hue) => k !== 'uovo' && this.figure(c, k, hue), (id) => on.follow(id), (open) => {
      this.bookButton?.setAttribute('aria-pressed', String(open));
      if (open && this.meadows.open) this.meadows.toggle(false);
    });
    this.cronache = new Cronache(this.album, { figure: (c, k) => this.figure(c, k), vedi: (at) => on.see(at), segui: (id) => on.follow(id), storia: (s) => on.storia(s) }, (open) => {
      this.cronacheButton?.setAttribute('aria-pressed', String(open));
      if (open && this.book.open) this.book.toggle(false);
      if (open && this.meadows.open) this.meadows.toggle(false);
    });
    this.meadows = new Raccolta({ ...on.meadows, toast: (t) => this.toast(t) }, (open) => {
      this.meadowsButton?.setAttribute('aria-pressed', String(open));
      if (open && this.book.open) this.book.toggle(false);
      if (open && this.cronache.open) this.cronache.toggle(false);
    });
    const head = el('header', 'foglio cartiglio');
    const words = el('div');
    words.append(el('h1', '', 'EcoSim'), this.when, this.code);
    head.append(this.dial, words);

    const panel = el('nav', 'foglio censimento');
    panel.setAttribute('aria-label', 'Censimento delle specie');
    const tabs = el('div', 'schede');
    const pages = CENSUS.map(([name, rows], i) => {
      const page = el('div');
      const tab = el('button', '', name);
      tab.onclick = () => this.showTab(i);
      tabs.append(tab);
      for (const r of rows) page.append(this.censusRow(r));
      return page;
    });
    {
      const page = el('div');
      const tab = el('button', '', 'Salute');
      const i = pages.length;
      tab.onclick = () => this.showTab(i);
      tabs.append(tab);
      for (const m of Object.keys(MALADIES) as Malady[]) page.append(this.illRow(m));
      pages.push(page);
    }
    this.showTab = (i) => {
      pages.forEach((p, k) => (p.hidden = k !== i));
      [...tabs.children].forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)));
    };
    this.showTab(0);
    panel.append(tabs, ...pages);

    this.map.width = 408;
    this.map.height = 272;
    this.map.title = 'Mappa: clicca per spostarti';
    const jump = (e: PointerEvent): void => {
      const b = this.map.getBoundingClientRect();
      on.go(((e.clientX - b.left) / b.width) * WIDE, ((e.clientY - b.top) / b.height) * DEEP);
    };
    this.map.onpointerdown = (e) => {
      this.map.setPointerCapture(e.pointerId);
      jump(e);
    };
    this.map.onpointermove = (e) => {
      if (e.buttons) jump(e);
    };
    const chart = el('div', 'foglio carta');
    const layers = el('div', 'mappe');
    const set = (l: Layer): void => {
      [...layers.children].forEach((b, i) => b.setAttribute('aria-pressed', String(LAYERS[i + 1] === l)));
      this.shown = l;
      on.layer(l);
    };
    for (const l of LAYERS) {
      if (!l) continue;
      const b = el('button', '', LAYER_NAMES[l][0]);
      b.title = LAYER_NAMES[l][1];
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => set(this.shown === l ? '' : l);
      layers.append(b);
    }
    this.nextLayer = () => set(LAYERS[(LAYERS.indexOf(this.shown) + 1) % LAYERS.length]);
    chart.append(this.map, layers);

    const live = el('section', 'foglio adesso');
    const lh = el('header');
    this.regia.title = 'La telecamera va da sola dove succede qualcosa (D)';
    this.regia.setAttribute('aria-pressed', 'false');
    this.regia.onclick = () => on.director();
    lh.append(el('h2', '', 'Adesso'), this.regia);
    live.append(lh, this.scenes);

    const dh = el('header');
    const more = el('button', '', 'Tutto');
    const scelte = el('div', 'scelte');
    const pagine = [['storie', 'Storie', 'Le vite che si stanno raccontando'], ['diario', 'Diario', 'Tutto ciò che accade nel prato'], ['catena', 'Chi mangia chi', 'Le prede e i cacciatori']] as const;
    const apri = (p: Hud['pagina']): void => {
      this.pagina = p;
      this.web = p === 'catena';
      this.diaryBox.classList.toggle('catena', this.web);
      this.diaryBox.classList.toggle('storie', p === 'storie');
      more.hidden = p === 'catena';
      [...scelte.children].forEach((b, i) => b.setAttribute('aria-pressed', String(pagine[i][0] === p)));
      this.lastDiary = '';
    };
    for (const [p, nome, aiuto] of pagine) {
      const b = el('button', '', nome);
      b.title = aiuto;
      b.onclick = () => apri(p);
      scelte.append(b);
    }
    more.onclick = () => {
      if (this.pagina === 'storie') return this.cronache.mostra('Storie');
      const open = this.diaryBox.classList.toggle('aperto');
      more.textContent = open ? 'Riduci' : 'Tutto';
      this.lastDiary = '';
    };
    apri('storie');
    dh.append(scelte, more);
    this.diaryBox.append(dh, this.list);

    this.card.hidden = true;
    this.sguardo.hidden = true;
    this.hint.hidden = true;
    this.hint.setAttribute('role', 'status');
    root.append(head, chart, live, panel, this.diaryBox, this.card, this.sguardo, this.invito.box, this.voce.box, this.hint, this.toolbar(), this.book.box, this.cronache.box, this.meadows.box);
  }

  private censusRow({ key, label, stages }: Row): HTMLElement {
    const on = this.on;
    const box = el('div', stages ? 'specie stadi' : 'specie');
    const row = el('button', 'capo');
    row.title = key === 'afidi' ? 'Vai alla pianta con più afidi' : `Segui: ${label.toLowerCase()}`;
    const fig = portrait(34, 'fig');
    this.figure(fig, key);
    const voice = el('span', 'voce');
    const curve = el('canvas', 'curva');
    curve.width = 260;
    curve.height = 28;
    voice.append(el('b', '', label), curve);
    const n = el('span', 'n', '0');
    row.setAttribute('aria-label', label);
    row.append(fig, voice, n);
    row.onclick = () => on.species(key);
    box.append(row);
    this.census.set(key, { row: box, n, curve });
    if (stages) {
      const strip = el('div', 'fasi');
      for (const s of stages) {
        const b = el('button');
        b.title = `Vai a: ${LABELS[s]}`;
        b.setAttribute('aria-label', LABELS[s]);
        const pic = portrait(20);
        this.figure(pic, s);
        const num = el('span', '', '0');
        b.append(pic, num);
        b.onclick = () => on.species(s);
        strip.append(b);
        this.census.set(s, { row: b, n: num, curve: null });
      }
      box.append(strip);
    }
    return box;
  }

  private shown: Layer = '';
  /** Passa alla mappa successiva. */
  nextLayer: () => void = () => {};
  setDirector(v: boolean): void {
    this.regia.setAttribute('aria-pressed', String(v));
  }

  private illRow(m: Malady): HTMLElement {
    const info = MALADIES[m];
    const row = el('button', 'specie malanno');
    row.title = info.what;
    const fig = portrait(34, 'fig');
    this.figure(fig, PATIENT[m]);
    const voice = el('span', 'voce');
    const curve = el('canvas', 'curva');
    curve.width = 260;
    curve.height = 28;
    const more = el('small');
    voice.append(el('b', '', info.name), curve, more);
    const n = el('span', 'n', '0');
    row.append(fig, voice, n);
    row.onclick = () => this.on.species(`malati_${m}`);
    this.ills.set(m, { row, n, info: more, curve });
    return row;
  }

  private drawIlls(w: World): void {
    for (const [m, r] of this.ills) {
      const l = w.salute.log[m];
      if (r.row.parentElement!.hidden) return;
      r.n.textContent = String(l.sick);
      r.row.classList.toggle('assente', !l.sick);
      const change = l.first ? l.force / l.first - 1 : 0;
      r.info.textContent = !l.cases
        ? 'Mai vista finora'
        : m === 'cotesia' || m === 'distoma'
          ? `${l.cases} casi${l.deaths ? `, ${l.deaths} morti` : ''}`
          : `${l.cases} casi, ${l.deaths} morti, ${l.healed} guariti${l.sick && Math.abs(change) > 0.15 ? `. Ceppo ${change > 0 ? 'più aggressivo' : 'più mite'} dell’inizio` : ''}`;
      this.curve(r.curve, l.curve.map((v) => ({ v })) as unknown as Counts[], 'v' as keyof Counts);
    }
  }

  /** Cosa sta succedendo: un clic e si va a vedere. */
  private drawScenes(w: World): void {
    // Una riga per tipo di scena: tre cacce uguali direbbero la stessa cosa.
    const seen = new Set<string>();
    const top = [...w.scenes]
      .sort((a, b) => b.weight - a.weight)
      .filter((s) => {
        const type = s.text.split(':')[0];
        return !seen.has(type) && seen.add(type);
      })
      .slice(0, 3);
    const key = top.map((s) => s.key + s.text).join();
    if (key === this.lastScenes && this.scenes.childElementCount) return;
    this.lastScenes = key;
    if (!top.length) return this.scenes.replaceChildren(el('p', '', w.light < 0.3 ? 'Tutto dorme, o quasi.' : 'Tutto tranquillo.'));
    this.scenes.replaceChildren(
      ...top.map((s) => {
        const b = el('button', '', s.text);
        b.title = 'Vai a vedere';
        b.onclick = () => this.on.see(s);
        return b;
      }),
    );
  }

  /** Miniatura per l'elenco dei prati. */
  thumbnail(): string {
    const c = el('canvas');
    c.width = 204;
    c.height = 136;
    c.getContext('2d')!.drawImage(this.map, 0, 0, 204, 136);
    return c.toDataURL('image/jpeg', 0.8);
  }

  /** Il terreno visto dall'alto, un punto ogni due. */
  private ground(w: World, width: number, height: number): HTMLCanvasElement {
    const [wide, high] = [width / 2, height / 2];
    const small = el('canvas');
    small.width = wide;
    small.height = high;
    const s = small.getContext('2d')!;
    const pic = s.createImageData(wide, high);
    const { karst, stream } = w.acqua;
    const { arid, rock, relief, height: up } = w.terra;
    const put = (o: number, r: number, g: number, b: number): void => {
      pic.data[o] = r;
      pic.data[o + 1] = g;
      pic.data[o + 2] = b;
      pic.data[o + 3] = 255;
    };
    for (let j = 0, o = 0; j < high; j++) for (let i = 0; i < wide; i++, o += 4) {
      const [x, y] = [(i / wide) * WIDE, (j / wide) * WIDE];
      const n = w.cell(x, y);
      const { d, level } = w.basin(x, y);
      const snow = Math.min(1, w.snowAt(x, y) * 1.2);
      if (d < level || stream[n] < -0.6) {
        if (snow > 0.6) put(o, 207, 221, 226);
        else put(o, 127, 169, 180);
      } else if (d < 1) {
        if (level < 0.35) put(o, 195, 197, 140);
        else put(o, 179, 154, 110);
      } else if (d < 1.06) put(o, 93, 82, 56);
      else {
        const m = w.baseMoist[n] * 26;
        const [lime, dry, stone, white] = [karst[n] * 0.8, arid[n], rock[n] * (1 - karst[n]), snow * 0.85];
        const lamp = 1 + (relief[n] - 0.5) * (up[n] > 0.06 ? 0.9 : 0.3);
        const mix = (v: number, l: number, a: number, r: number, f: number): number => {
          v += (l - v) * lime;
          v += (a - v) * dry;
          v += (r - v) * stone;
          return (v + (f - v) * white) * lamp;
        };
        put(o, mix(204 - m, 214, 222, 168, 246), mix(206 - m * 0.5, 211, 184, 162, 249), mix(146 - m, 184, 126, 154, 252));
      }
    }
    s.putImageData(pic, 0, 0);
    const land = el('canvas');
    land.width = width;
    land.height = height;
    const l = land.getContext('2d')!;
    l.imageSmoothingEnabled = false;
    l.drawImage(small, 0, 0, width, height);
    return land;
  }
  private woods(w: World, land: HTMLCanvasElement, k: number): void {
    const l = land.getContext('2d')!;
    l.strokeStyle = 'rgba(48,36,28,.4)';
    for (const t of w.trees) {
      if (t.state === 'tronco' || t.s < 0.15) continue;
      l.beginPath();
      l.arc(t.x * k, t.y * k, 4.4 * t.s, 0, 7);
      l.fillStyle = t.state === 'secco' ? '#a08e78' : ['#6f8f4c', '#93a95a', '#4c6e50', '#7d8a5c'][t.sp];
      l.fill();
      l.stroke();
    }
  }

  private drawMap(w: World, v: View): void {
    const c = this.map;
    const g = c.getContext('2d')!;
    const k = c.width / WIDE;
    // Il paesaggio cambia piano: si ridisegna due volte al giorno, o se cambia il prato.
    const land = `${w.code}${Math.floor((w.time / DAY) * 2)}${[...w.snows].map((v) => Math.round(v * 5))}`;
    if (this.landFor !== land || !this.land) {
      // Terreno adesso, alberi al prossimo giro: in due tempi il disegno del prato non se ne accorge.
      const now = !this.land || this.landOf !== w.code;
      if (now || !this.sketch) this.sketch = this.ground(w, c.width, c.height);
      if (now || this.sketched) {
        this.woods(w, this.sketch, k);
        this.land = this.sketch;
        this.landFor = land;
        this.landOf = w.code;
        this.sketch = null;
      }
      this.sketched = !!this.sketch;
    }
    if (this.land) g.drawImage(this.land, 0, 0);
    g.fillStyle = '#33282a';
    for (const s of w.acqua.sites) {
      if (s.kind !== 'grotta' && s.kind !== 'inghiottitoio') continue;
      g.beginPath();
      g.arc(s.x * k, s.y * k, 4, Math.PI, 0);
      g.closePath();
      g.fill();
    }
    const dot = (x: number, y: number, r: number, col: string): void => {
      g.beginPath();
      g.arc(x * k, y * k, r, 0, 7);
      g.fillStyle = col;
      g.fill();
      g.strokeStyle = 'rgba(255,250,235,.85)';
      g.lineWidth = 0.9;
      g.stroke();
    };
    for (const n of w.nests) if (n.type === 'alveare') dot(n.x, n.y, 3.4, '#d9a23a');
    for (const a of w.animals) if (isBeast(a) && !dependent(a)) dot(a.x, a.y, (DOT_SIZE[a.kind] ?? 3.8) * 0.72, DOTS[a.kind]);
    g.strokeStyle = '#a8321c';
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.beginPath();
    for (const [x, y] of v) g.lineTo(x * k, y * k);
    g.closePath();
    g.stroke();
  }

  private toolbar(): HTMLElement {
    const bar = el('div', 'foglio strumenti');
    const group = (cls = ''): HTMLElement => {
      const g = el('div', `gruppo ${cls}`);
      bar.append(g);
      return g;
    };
    const button = (parent: HTMLElement, label: string, title: string, draw: ((c: HTMLCanvasElement) => void) | null, click: (b: HTMLButtonElement) => void): HTMLButtonElement => {
      const b = el('button');
      b.title = title;
      if (draw) {
        const c = portrait(32);
        draw(c);
        b.append(c);
      }
      b.append(el('span', '', label));
      b.onclick = () => click(b);
      parent.append(b);
      return b;
    };
    const on = this.on;

    const time = group('tempo');
    for (const [v, label, title] of [[0, 'II', 'Pausa (spazio)'], [1, '1×', 'Tempo naturale (1)'], [4, '4×', 'Più veloce (2)'], [16, '16×', 'Molto veloce (3)']] as const) {
      this.speedButtons.set(v, button(time, label, title, null, () => on.speed(v)));
    }
    const sky = group();
    const xray = button(sky, 'Rifugi', 'Guarda dentro nidi, tane e rifugi (R)', (c) => this.figure(c, 'rifugi'), () => on.xray());
    this.xrayButton = xray;
    this.setXray(false);
    const misc = group();
    this.bookButton = button(misc, 'Evoluzione', 'Come cambiano i geni e chi discende da chi (E)', (c) => this.kinship(c), () => void this.book.toggle());
    this.bookButton.setAttribute('aria-pressed', 'false');
    this.cronacheButton = button(misc, 'Cronache', 'Le storie del prato, gli anni passati, il tuo album (C)', (c) => this.libro(c), () => this.cronache.toggle());
    this.cronacheButton.setAttribute('aria-pressed', 'false');
    this.meadowsButton = button(misc, 'Prati', 'I tuoi prati: salvati, nuovi, su file (P)', (c) => this.sprout(c), () => this.meadows.toggle());
    this.meadowsButton.setAttribute('aria-pressed', 'false');
    const sound = button(misc, 'Suoni', 'Attiva i suoni del prato', (c) => this.note(c), (b) => b.setAttribute('aria-pressed', String(on.sound())));
    sound.setAttribute('aria-pressed', 'false');
    return bar;
  }

  // ------------------------------------------------------------- figurine

  /** Chi dipinge gli animali come sono nel prato, e i ritratti che lo stanno aspettando. */
  vero: ((p: Posa) => HTMLCanvasElement | null) | null = null;
  private inAttesa: [WeakRef<HTMLCanvasElement>, Parameters<Hud['figure']>[1], number][] = [];
  asciutti(): void {
    const l = this.inAttesa;
    this.inAttesa = [];
    for (const [r, key, hue] of l) {
      const c = r.deref();
      if (c) this.figure(c, key, hue);
    }
  }

  private put(c: HTMLCanvasElement, cell: number, k = 1, tint?: string, dx = 0, dy = 0, opts: { rot?: number; flip?: boolean; squash?: number } = {}): void {
    const s = c.width;
    stamp(c.getContext('2d')!, this.atlas, cell, s / 2 + dx * s, s / 2 + dy * s, s * k, { tint, ...opts });
  }

  figure(c: HTMLCanvasElement, key: keyof Counts | 'rifugi' | 'alveare' | 'formicaio', hue = 0.12): void {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    const young = key.startsWith('piccoli_') && key !== 'piccoli_cinciallegra';
    if (key.startsWith('uova_') && isAquatic(key.slice(5) as Kind)) return this.put(c, S.spawn, 0.95, '#f0c27a');
    if (key !== 'uova_farfalla' && key !== 'uova_coccinella' && key !== 'uova_ragno' && key !== 'uova_rana' && key.startsWith('uova_')) {
      for (const [x, y] of [[-0.2, 0.08], [0.2, 0.08], [0, -0.14]]) this.put(c, B.egg, 0.52, undefined, x, y);
      return;
    }
    const kind = key.replace('piccoli_', '');
    if (kind in ANIMALS && haCorpo(kind)) {
      const f = this.vero?.({ kind, young: key.startsWith('piccoli_'), hue });
      if (f) {
        const s = c.width * (young ? 0.8 : 1);
        g.imageSmoothingQuality = 'high';
        g.drawImage(f, (c.width - s) / 2, c.width - s - (young ? c.width * 0.06 : 0), s, s);
        return;
      }
      this.inAttesa.push([new WeakRef(c), key, hue]);
    }
    const q = QUAD[kind as Limb];
    if (q && key !== 'piccoli_cinghiale') {
      const k = young ? 0.68 : 0.92;
      const [tail, size, x, y] = q.tail ?? [0, 0, 0, 0];
      const y0 = young ? 0.08 : 0;
      const legs = (near: boolean): void => {
        g.save();
        g.translate(c.width * (0.5 + 0.06 * k - k / 2), c.width * (0.5 + q.up * k + y0 - k / 2));
        g.scale((c.width * k) / 512, (c.width * k) / 512);
        gambe(g, kind as Limb, q.hip, q.shoulder, q.ground, near);
        g.restore();
      };
      legs(false);
      if (q.tail) this.put(c, tail, size * k * 1.08, undefined, x * k * 1.08, (y + q.up) * k * 1.08 + y0);
      this.put(c, q.cell, k, undefined, 0.06 * k, q.up * k + y0);
      legs(true);
      return;
    }
    if (key === 'piccoli_cinghiale') {
      for (const x of [-0.2, 0.2]) this.put(c, N.piglet, 0.6, undefined, x, 0.05, { flip: x > 0 });
      return;
    }
    const plain = PLAIN[kind];
    if (plain !== undefined) {
      if (young) for (const x of [-0.2, 0.2]) this.put(c, plain, 0.6, undefined, x, 0.02, { flip: x > 0 });
      else this.put(c, plain, 1.04, undefined, 0, kind === 'rondine' || kind === 'cicogna' ? 0 : -0.06);
      if (kind === 'rondine') for (const x of young ? [-0.2, 0.2] : [0]) this.put(c, B.swallowWing, young ? 0.42 : 0.7, undefined, x + (x > 0 ? 0.07 : -0.09) * (young ? 0.8 : 1), young ? -0.12 : -0.24, { flip: x > 0 });
      return;
    }
    switch (key) {
      case 'fiori':
        this.put(c, S.petals, 1, css(hsl(0.01, 0.82, 0.58)));
        this.put(c, S.heart, 1);
        break;
      case 'cinciallegra':
        this.put(c, S.birdBody, 1);
        this.put(c, S.birdWing, 0.8, undefined, -0.04, -0.12);
        break;
      case 'piccoli_cinciallegra':
        for (const x of [-0.2, 0.2]) this.put(c, S.birdBody, 0.56, undefined, x, 0.08, { rot: -0.35, flip: x > 0 });
        break;
      case 'scoiattolo':
      case 'piccoli_scoiattolo':
        for (const x of young ? [-0.2, 0.2] : [0]) {
          const k = young ? 0.55 : 0.92;
          this.put(c, M.squirrelTail, k, undefined, x - (x > 0 ? -0.2 : 0.2) * k, 0, { flip: x > 0 });
          this.put(c, M.squirrel, k, undefined, x, 0, { flip: x > 0 });
        }
        break;
      case 'pipistrello':
      case 'piccoli_pipistrello': {
        const k = young ? 0.6 : 0.95;
        this.put(c, M.batWing, k * 0.8, undefined, -0.12, -0.16);
        this.put(c, M.bat, k * 0.8, undefined, 0.02, 0.12);
        break;
      }
      case 'cavalletta':
        this.put(c, M.hopper, 0.96, css(hsl(0.09, 0.36, 0.6)));
        break;
      case 'vipera':
        for (let i = 20; i > 0; i--) this.put(c, M.viper, 0.28 - i * 0.008, undefined, 0.3 - i * 0.031, -0.08 + Math.sin(i * 0.48) * 0.16 + i * 0.006, { rot: Math.PI / 2 + Math.cos(i * 0.48) * 0.8 });
        this.put(c, M.viperHead, 0.32, undefined, 0.34, -0.1, { rot: 1.4 });
        break;
      case 'lucertola':
        this.put(c, B.lizardTail, 0.62, undefined, -0.2, 0.2, { rot: 0.8 });
        this.put(c, B.lizard, 0.8, undefined, 0.12, -0.1, { rot: 0.8 });
        break;
      case 'biscia':
        for (let i = 26; i > 0; i--) this.put(c, B.snake, 0.24 - i * 0.006, undefined, 0.34 - i * 0.027, -0.1 + Math.sin(i * 0.38) * 0.17 + i * 0.006, { rot: Math.PI / 2 + Math.cos(i * 0.38) * 0.8 });
        this.put(c, B.snakeHead, 0.28, undefined, 0.37, -0.12, { rot: 1.4 });
        break;
      case 'rifugi':
        this.put(c, B.lens, 1);
        this.put(c, B.mouse, 0.62, undefined, 0, -0.02);
        break;
      case 'alveare':
        this.put(c, S.skep, 0.98);
        break;
      case 'formicaio':
        this.put(c, S.anthill, 0.98);
        break;
      case 'covata':
      case 'covata_formica':
        // Larve bianche, arrotolate nella celletta
        for (const [x, y] of [[-0.16, -0.12], [0.18, -0.02], [-0.08, 0.2]]) this.put(c, S.segment, 0.36, '#f4ead2', x, y);
        break;
      case 'uova_farfalla':
        this.put(c, S.eggsButterfly, 1.1);
        break;
      case 'uova_coccinella':
        this.put(c, S.eggsLadybug, 1.1);
        break;
      case 'uova_ragno':
        this.put(c, S.eggSac, 1.1);
        break;
      case 'uova_rana':
        this.put(c, S.spawn, 1.05);
        break;
      case 'larva':
        this.put(c, S.grub, 1);
        break;
      case 'pupa':
        this.put(c, S.pupa, 0.95);
        break;
      case 'girino':
        this.put(c, S.tail, 0.66, undefined, 0, 0.2);
        this.put(c, S.tadpole, 0.6, undefined, 0, -0.16);
        break;
      case 'scardola':
      case 'trota':
      case 'luccio': {
        const rot = 0.9;
        const [x, y] = [Math.sin(rot), -Math.cos(rot)];
        this.put(c, S.fishTail, 0.42, { scardola: '#db6642', trota: '#b8995c', luccio: '#9e8a4d' }[key], -x * 0.46, -y * 0.46, { rot });
        this.put(c, { scardola: S.rudd, trota: S.trout, luccio: S.pike }[key], 0.84, undefined, x * 0.08, y * 0.08, { rot });
        break;
      }
      case 'ninfa':
        this.put(c, S.nymph, 0.95);
        break;
      case 'larvetta':
        this.put(c, S.larvetta, 0.95);
        break;
      case 'libellula':
        this.put(c, S.dragonWing, 0.62, '#5b7fc4', 0.27, -0.12);
        this.put(c, S.dragonWing, 0.62, '#5b7fc4', -0.27, -0.12, { flip: true });
        this.put(c, S.dragonBody, 0.92, '#5f9fd8');
        break;
      case 'effimera':
        this.put(c, S.dragonWing, 0.5, '#efe3bd', 0.22, -0.14);
        this.put(c, S.dragonWing, 0.5, '#efe3bd', -0.22, -0.14, { flip: true });
        this.put(c, S.mayfly, 0.96);
        break;
      case 'gerride':
        this.put(c, S.strider, 0.96);
        break;
      case 'rana':
        this.put(c, S.frog, 1);
        break;
      case 'afidi':
        this.put(c, S.aphid, 0.62, undefined, -0.18, 0.12);
        this.put(c, S.aphid, 0.72, undefined, 0.16, -0.08);
        break;
      case 'ape':
      case 'fuco':
      case 'regina':
      case 'vespa':
        this.put(c, S.beeWing, 0.56, undefined, 0.24, -0.02);
        this.put(c, S.beeWing, 0.56, undefined, -0.24, -0.02, { flip: true });
        this.put(c, { ape: S.bee, fuco: S.drone, regina: S.queen, vespa: S.hornet }[key], 0.86);
        break;
      case 'farfalla': {
        const t = css(hsl(hue, 0.78, 0.66));
        this.put(c, S.wing, 0.54, t, 0.25);
        this.put(c, S.wing, 0.54, t, -0.25, 0, { flip: true });
        this.put(c, S.butterflyBody, 0.36);
        break;
      }
      case 'bruco':
        for (let i = 0; i < 6; i++) this.put(c, i === 5 ? S.larvaHead : S.segment, 0.27, undefined, -0.36 + i * 0.145, 0.06 - Math.sin(i * 1.25) * 0.08);
        break;
      case 'crisalide':
        this.put(c, S.chrysalis, 0.96);
        break;
      case 'coccinella':
        this.put(c, S.ladybug, 0.9);
        break;
      case 'formica':
        this.put(c, S.ant, 0.96);
        break;
      case 'ragno':
        this.put(c, S.spider, 0.96);
        break;
    }
  }

  private flowerFigure(c: HTMLCanvasElement, p: Plant): void {
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    const f = FLOWERS[p.sp];
    this.put(c, S.stem + p.sp, 0.96, undefined, 0, 0.14);
    this.put(c, S.petals + p.sp, 0.56, css(hsl(p.hue, f.sat, Math.max(f.light, 0.6))), 0, -0.22);
    this.put(c, S.heart + p.sp, 0.56, undefined, 0, -0.22);
  }

  private pen(c: HTMLCanvasElement): CanvasRenderingContext2D {
    const g = c.getContext('2d')!;
    g.lineWidth = 3.4;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#8b7a62';
    return g;
  }
  private note(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.beginPath();
    g.moveTo(24, 46);
    g.lineTo(24, 15);
    g.lineTo(48, 10);
    g.lineTo(48, 40);
    g.stroke();
    g.fillStyle = '#8b7a62';
    for (const [x, y] of [[18, 47], [42, 41]]) {
      g.beginPath();
      g.ellipse(x, y, 8, 6, -0.3, 0, 7);
      g.fill();
    }
  }
  private libro(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(32, 18);
      g.quadraticCurveTo(32 + s * 12, 8, 32 + s * 25, 14);
      g.lineTo(32 + s * 25, 48);
      g.quadraticCurveTo(32 + s * 12, 42, 32, 52);
      g.closePath();
      g.fillStyle = s < 0 ? '#e9d9b0' : '#c0733a';
      g.fill();
      g.stroke();
    }
  }
  private kinship(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.beginPath();
    for (const x of [14, 50]) {
      g.moveTo(x, 20);
      g.quadraticCurveTo(x, 34, 32, 34);
    }
    g.moveTo(32, 34);
    g.lineTo(32, 44);
    g.stroke();
    for (const [x, y, col] of [[14, 14, '#c0733a'], [50, 14, '#7fb0c4'], [32, 50, '#86a35a']] as const) {
      g.beginPath();
      g.arc(x, y, 8, 0, 7);
      g.fillStyle = col;
      g.fill();
      g.stroke();
    }
  }
  private sprout(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.fillStyle = '#86a35a';
    for (const s of [1, -1]) {
      g.beginPath();
      g.moveTo(32, 34);
      g.quadraticCurveTo(32 + s * 6, 10, 32 + s * 26, 12);
      g.quadraticCurveTo(32 + s * 24, 34, 32, 34);
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.moveTo(32, 34);
    g.lineTo(32, 56);
    g.stroke();
  }
  // -------------------------------------------------------- aggiornamento

  private bookButton?: HTMLButtonElement;
  private meadowsButton?: HTMLButtonElement;
  private occhio: HTMLButtonElement | null = null;
  private aperto = false;
  /** Cosa si sta guardando attraverso gli occhi di un animale. */
  readonly sguardo = el('div', 'foglio sguardo');
  setOcchio(v: boolean): void {
    this.aperto = v;
    this.occhio?.setAttribute('aria-pressed', String(v));
    this.sguardo.hidden = !v;
    this.root.classList.toggle('dentro', v);
  }
  /** Scrive chi vede l'animale che presta gli occhi. */
  racconta(titolo: string, testo: string): void {
    const t = `${titolo}|${testo}`;
    if (this.sguardo.dataset.t === t) return;
    this.sguardo.dataset.t = t;
    this.sguardo.replaceChildren(el('b', '', titolo), el('span', '', testo));
  }
  private xrayButton!: HTMLButtonElement;
  setXray(v: boolean): void {
    this.xrayButton.setAttribute('aria-pressed', String(v));
  }
  setSpeed(v: number): void {
    for (const [k, b] of this.speedButtons) b.setAttribute('aria-pressed', String(k === v));
  }
  toast(text: string): void {
    this.hint.textContent = text;
    this.hint.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.hint.hidden = true), 2600);
  }

  update(w: World, animal: Animal | undefined, plant: Plant | undefined, nest: Nest | undefined, view: View): void {
    document.body.classList.toggle('notte', w.light < 0.32);
    const day = Math.floor((w.time % SEASON) / DAY) + 1;
    const h = Math.floor(w.hour);
    this.when.textContent = `${SEASONS[w.season]}, giorno ${day}, ore ${h}`;
    const real = w.clima?.date(Math.floor(w.time / MONTH));
    this.code.textContent = real ? `${PLACES[w.clima!.place].name}, ${real.month} ${real.year}${real.again ? ' (clima ripetuto)' : ''}` : `Anno ${w.year}, prato «${w.code}»`;
    this.code.title = real ? `Anno ${w.year}, prato «${w.code}»${real.again ? `. I dati arrivano a febbraio ${LAST + 1}: da lì si ripetono gli ultimi dieci anni` : ''}` : '';
    this.drawDial(w);
    const now = w.counts();
    for (const [key, c] of this.census) {
      c.row.hidden = key === 'vespa' && now.vespa === 0;
      const far = now[key] ? 0 : w.fauna.away.filter((a) => a.kind === key).length;
      c.n.textContent = far ? 'in viaggio' : String(now[key]);
      c.n.classList.toggle('via', far > 0);
      if (far) c.n.title = `${far} ${LABELS[key]} in Africa: torneranno in primavera`;
      c.row.classList.toggle('assente', now[key] === 0);
      if (!c.row.hidden && c.curve) this.curve(c.curve, w.history, key);
    }
    this.cronache.update(w);
    if (this.pagina === 'storie') this.drawStorie(w);
    else if (this.web) this.drawWeb(w);
    else this.drawDiary(w);
    this.drawScenes(w);
    this.drawIlls(w);
    this.book.update(w);
    this.drawMap(w, view);
    this.drawCard(w, animal, plant, nest);
  }

  private drawDial(w: World): void {
    const c = this.dial;
    const g = c.getContext('2d')!;
    const s = c.width / 2;
    const ink = getComputedStyle(document.body).getPropertyValue('--ink');
    g.clearRect(0, 0, c.width, c.height);
    // Anello: l'anno. Centro: il cielo di adesso.
    ['#a9bf6c', '#e3b549', '#c0733a', '#b4c3cd'].forEach((col, i) => {
      g.beginPath();
      g.arc(s, s, s * 0.86, (i / 4) * Math.PI * 2 - Math.PI / 2 + 0.03, ((i + 1) / 4) * Math.PI * 2 - Math.PI / 2 - 0.03);
      g.strokeStyle = col;
      g.lineWidth = s * 0.13;
      g.stroke();
    });
    const a = w.yearPhase * Math.PI * 2 - Math.PI / 2;
    g.beginPath();
    g.moveTo(s + Math.cos(a) * s * 0.74, s + Math.sin(a) * s * 0.74);
    g.lineTo(s + Math.cos(a) * s * 0.98, s + Math.sin(a) * s * 0.98);
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.stroke();
    g.save();
    g.beginPath();
    g.arc(s, s, s * 0.68, 0, 7);
    g.clip();
    g.fillStyle = css(hsl(0.57, 0.42, 0.16 + 0.6 * w.light));
    g.fillRect(0, 0, c.width, c.height);
    const orb = ((w.hour - 6) / 24) * Math.PI * 2;
    for (const [phase, col, r] of [[0, '#f2bf4e', 0.17], [Math.PI, '#f3eddc', 0.12]] as const) {
      g.beginPath();
      g.arc(s - Math.cos(orb + phase) * s * 0.44, s * 1.16 - Math.sin(orb + phase) * s * 0.52, s * r, 0, 7);
      g.fillStyle = col;
      g.fill();
    }
    g.fillStyle = w.snow > 0.3 ? '#e6ecef' : '#7f9450';
    g.beginPath();
    g.ellipse(s, s * 1.62, s * 0.95, s * 0.46, 0, 0, 7);
    g.fill();
    g.restore();
  }

  private curve(c: HTMLCanvasElement, hist: Counts[], key: keyof Counts): void {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    if (hist.length < 2) return;
    let max = 1;
    for (const p of hist) max = Math.max(max, p[key]);
    g.beginPath();
    hist.forEach((p, i) => {
      const x = (i / (hist.length - 1)) * (c.width - 6) + 2;
      const y = c.height - 3 - (p[key] / max) * (c.height - 7);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.strokeStyle = getComputedStyle(document.body).getPropertyValue('--ink-2');
    g.lineWidth = 2.2;
    g.lineJoin = 'round';
    g.stroke();
  }

  /** Le catture osservate in questo prato, dalla più frequente. */
  private drawWeb(w: World): void {
    let total = 0;
    for (const n of w.eaten.values()) total += Math.round(n);
    const open = this.diaryBox.classList.contains('aperto');
    const key = `catena${w.code}${total}${open}`;
    if (key === this.lastDiary) return;
    this.lastDiary = key;
    const top = [...w.eaten].filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]).slice(0, open ? 40 : 4);
    if (!top.length) {
      this.list.replaceChildren(el('li', '', 'Ancora nessuna cattura.'));
      return;
    }
    this.list.replaceChildren(
      ...top.map(([k, n]) => {
        let link = this.links.get(k);
        if (!link) {
          const [hunter, prey] = k.split('>') as [Hunter, keyof Counts];
          const li = el('li');
          const a = portrait(26);
          const b = portrait(26);
          this.figure(a, hunter === 'uovo' ? 'uova_ragno' : hunter);
          this.figure(b, prey);
          const who = ANIMALS[hunter].name;
          const num = el('b');
          li.append(a, el('span', '', who), b, el('span', '', LABELS[prey]), num);
          link = { li, n: num };
          this.links.set(k, link);
        }
        link.n.textContent = String(Math.round(n));
        return link.li;
      }),
    );
  }

  /** Le storie in corso: di ognuna, chi e l'ultima cosa successa. */
  private drawStorie(w: World): void {
    const key = `storie${w.code}${w.cronaca.versione}`;
    if (key === this.lastDiary) return;
    this.lastDiary = key;
    const top = w.cronaca.storie.filter((s) => s.fine < 0).sort((a, b) => b.capitoli[b.capitoli.length - 1].t - a.capitoli[a.capitoli.length - 1].t).slice(0, 3);
    if (!top.length) return this.list.replaceChildren(el('li', '', 'Il prato si sta svegliando: tra poco c’è qualcuno da seguire.'));
    this.list.replaceChildren(
      ...top.map((s) => {
        const li = el('li');
        const b = el('button');
        b.title = 'Vai dal protagonista';
        const c = el('canvas');
        c.width = c.height = 92;
        this.figure(c, s.kind);
        const t = el('div');
        t.append(el('b', '', s.titolo), el('span', '', s.capitoli[s.capitoli.length - 1].text));
        b.append(c, t);
        b.onclick = () => this.on.storia(s);
        li.append(b);
        return li;
      }),
    );
  }

  private drawDiary(w: World): void {
    const last = w.diary[w.diary.length - 1];
    const key = `${w.code}${w.diary.length}${last?.time}`;
    if (key === this.lastDiary) return;
    this.lastDiary = key;
    const n = this.diaryBox.classList.contains('aperto') ? 80 : 3;
    this.list.replaceChildren(
      ...w.diary
        .slice(-n)
        .reverse()
        .map((d) => {
          const li = el('li', d.tone);
          const t = Math.floor((d.time % YEAR) / DAY) + 1;
          const text = el('span', '', d.text);
          li.append(el('time', '', `a.${Math.floor(d.time / YEAR) + 1} g.${t}`), text);
          if (d.at) {
            // Un clic porta sul posto, e da chi è ancora vivo.
            const at = d.at;
            const b = el('button', 'li');
            b.title = 'Vai sul posto';
            b.append(...li.childNodes);
            b.onclick = () => this.on.see(at);
            li.append(b);
          }
          return li;
        }),
    );
  }

  private drawCard(w: World, a: Animal | undefined, p: Plant | undefined, nest: Nest | undefined): void {
    this.card.hidden = !a && !p && !nest;
    if (!a && !p && !nest) {
      this.cardFor = 0;
      this.pensa = 0;
      return;
    }
    const id = (a ?? p ?? nest)!.id;
    const key = a ? id + Object.keys(ANIMALS).indexOf(a.kind) / 10 : id;
    if (this.cardFor !== key) {
      this.cardFor = key;
      const pic = portrait(92, 'ritratto');
      if (a) this.figure(pic, stageOf(a), a.genes.hue);
      else if (nest) this.figure(pic, nest.type);
      else this.flowerFigure(pic, p!);
      const head = el('div', 'testa');
      const t = el('div');
      const layer = a && (Object.keys(CYCLES) as Kind[]).find((l) => CYCLES[l]!.includes(stageOf(a)));
      const info = a ? ANIMALS[a.kind === 'uovo' ? a.of! : a.kind] : nest ? { name: nest.type === 'alveare' ? 'Alveare' : 'Formicaio', latin: ANIMALS[nest.type === 'alveare' ? 'ape' : 'formica'].latin } : FLOWERS[p!.sp];
      t.append(el('h2', '', a ? (a.kind === 'uovo' ? `Uova di ${a.mother}` : a.name) : info.name), el('em', '', info.latin));
      head.append(pic, t);
      const acts = el('div', 'azioni');
      const bye = el('button', '', 'Lascia andare');
      bye.onclick = () => this.on.release();
      acts.append(bye);
      if (a && a.kind !== 'uovo') {
        const o = (this.occhio = el('button', 'occhio'));
        o.innerHTML = '<svg viewBox="0 0 32 20" width="30" height="19" aria-hidden="true"><path d="M1.5 10Q16-6.5 30.5 10 16 26.5 1.5 10Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="10" r="5.4" fill="currentColor"/><circle cx="17.8" cy="8.2" r="1.6" fill="var(--paper)"/></svg>';
        o.title = `Guarda con gli occhi di ${a.name} (O)`;
        o.setAttribute('aria-label', o.title);
        o.onclick = () => this.on.occhio();
        this.setOcchio(this.aperto);
        head.append(o);
      } else this.occhio = null;
      if (a && w.stirpe.kin.has(a.id)) {
        const family = el('button', '', 'Famiglia');
        family.onclick = () => this.book.family(a.id);
        acts.append(family);
      }
      if (a && a.kind !== 'uovo') {
        const testa = el('button');
        const life = el('button');
        const mind = el('button');
        const show = (v: 'dati' | 'vita' | 'ricordi' | 'cervello'): void => {
          this.view = v;
          life.textContent = v === 'vita' ? 'Dati' : 'La sua vita';
          mind.textContent = v === 'ricordi' ? 'Dati' : 'Ricordi';
          testa.textContent = v === 'cervello' ? 'Dati' : 'Cervello';
        };
        life.onclick = () => show(this.view === 'vita' ? 'dati' : 'vita');
        mind.onclick = () => show(this.view === 'ricordi' ? 'dati' : 'ricordi');
        testa.onclick = () => show(this.view === 'cervello' ? 'dati' : 'cervello');
        show(this.view);
        acts.append(testa);
        if (isBeast(a)) acts.append(mind, life);
      }
      if (a?.motherId) {
        const up = el('button', 'madre', 'Alla madre');
        up.onclick = () => this.on.follow(a.motherId);
        acts.append(up);
      }
      const cycle = el('div', 'ciclo');
      if (a && layer) {
        for (const s of CYCLES[layer]!) {
          const c = portrait(30, s === stageOf(a) ? 'ora' : '');
          c.title = LABELS[s];
          this.figure(c, s, a.genes.hue);
          cycle.append(c);
        }
      }
      cycle.hidden = !cycle.childElementCount;
      this.card.replaceChildren(head, el('p', 'fa'), cycle, el('dl'), el('ol', 'vita'), el('div', 'mente'), this.pensieri.box, acts);
      this.lastMind = '';
    }
    const dl = this.card.querySelector('dl')!;
    const past = this.card.querySelector<HTMLElement>('.vita')!;
    const life = this.view === 'vita' && !!a && isBeast(a);
    const mind = this.view === 'ricordi' && !!a && isBeast(a);
    const memories = this.card.querySelector<HTMLElement>('.mente')!;
    past.hidden = !life;
    memories.hidden = !mind;
    const testa = this.view === 'cervello' && !!a && a.kind !== 'uovo';
    this.pensa = testa ? a!.id : 0;
    this.pensieri.box.hidden = !testa;
    this.card.classList.toggle('largo', testa);
    if (testa) {
      this.card.querySelector<HTMLElement>('.ciclo')!.hidden = true;
      this.pensieri.draw(w, a!);
    } else this.card.querySelector<HTMLElement>('.ciclo')!.hidden = !this.card.querySelector('.ciclo')!.childElementCount;
    dl.hidden = life || mind || testa;
    if (mind) this.drawMind(w, a!, memories);
    if (life) {
      const pages = a!.story.length ? [...a!.story].reverse() : [{ t: w.time, text: 'Finora non le è successo nulla di memorabile'.replace('le', a!.female ? 'le' : 'gli') }];
      past.replaceChildren(
        ...pages.map((s) => {
          const li = el('li');
          li.append(el('time', '', `a.${Math.floor(s.t / YEAR) + 1} g.${Math.floor((s.t % YEAR) / DAY) + 1}`), el('span', '', s.text.charAt(0).toUpperCase() + s.text.slice(1)));
          return li;
        }),
      );
    }
    const doing = this.card.querySelector('.fa')!;
    const rows: [string, string | Node][] = [];
    const bar = (v: number): Node => {
      const b = el('span', 'barra');
      const i = el('i');
      i.style.width = `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
      b.append(i);
      return b;
    };
    const tint = (h: number, s: number, l: number): Node => {
      const b = el('span', 'tinta');
      b.style.background = css(hsl(h, s, l));
      b.title = hueName(h);
      return b;
    };
    if (a) {
      doing.textContent = a.state.charAt(0).toUpperCase() + a.state.slice(1);
      const up = this.card.querySelector<HTMLElement>('.madre');
      if (up) up.hidden = !w.animal(a.motherId);
      const worker = a.kind === 'ape' || a.kind === 'formica';
      const beast = isBeast(a);
      const pup = dependent(a);
      const colony = worker || a.kind === 'fuco' || a.kind === 'regina';
      const still = a.kind === 'uovo' || a.kind === 'crisalide' || a.kind === 'pupa';
      const growing = still || a.kind === 'bruco' || a.kind === 'larva' || a.kind === 'girino' || a.kind === 'ninfa' || a.kind === 'larvetta';
      if (a.kind === 'uovo') rows.push(['Specie', EGGS[a.of!].name], ['Quante', String(a.clutch)]);
      else rows.push(['Specie', ANIMALS[a.kind].name], ['Sesso', worker ? 'operaia' : a.female ? (a.sire ? 'femmina fecondata' : 'femmina') : 'maschio']);
      if (a.kind === 'bruco') rows.push(['Età larvale', `${Math.min(5, Math.floor(a.load * 5) + 1)}ª di 5`]);
      const vuole = beast && !pup ? intento(a) : '';
      if (vuole) rows.push(['Vuole', vuole]);
      if (beast && !mature(a)) rows.push(['Stadio', pup ? (VERT[a.kind as Beast].bird ? 'nel nido, imbeccato' : 'cucciolo') : 'giovane']);
      if (beast && a.sire && a.load > 0) rows.push([VERT[a.kind as Beast].bird ? 'Uova in arrivo' : 'Gravidanza', bar(a.load)]);
      if (a.kind === 'ragno' || a.kind === 'rana' || isFish(a.kind)) rows.push(['Stadio', mature(a) ? (a.female ? 'adulta' : 'adulto') : 'giovane']);
      if (!still && a.kind !== 'girino' && a.kind !== 'ninfa' && a.kind !== 'larvetta' && a.kind !== 'effimera' && a.kind !== 'regina' && (a.kind !== 'fuco' || !a.home)) rows.push(['Energia', bar(a.energy)]);
      if (beast && !pup && haSete(a.kind)) rows.push(['Sete', bar(Math.min(1, a.thirst))]);
      if (beast && a.ferite > 0.06) rows.push(['Ferite', a.ferite > 0.6 ? 'gravi' : a.ferite > 0.3 ? 'profonde, zoppica' : 'si stanno chiudendo']);
      const casa = beast && a.home ? w.fauna.den(a.home) : undefined;
      if (casa && ANIMALS[casa.kind] && opera(casa.kind)) {
        rows.push([rifugio(casa.kind).replace(/^./, (c) => c.toUpperCase()), casa.fatto < 1 ? bar(casa.fatto) : stato(casa)]);
        const n = viaggi(casa);
        if (n) rows.push(['Materiale', n === 1 ? 'manca un viaggio' : `mancano ${n} viaggi`]);
      }
      if (a.ill) rows.push(['Malattia', `${MALADIES[a.ill.of].name.toLowerCase()}${a.ill.load > 0.6 ? ', grave' : a.ill.load < 0.25 ? ', agli inizi' : ''}`]);
      if (beast && !pup) {
        if (a.fear > 0.08) rows.push(['Paura', bar(a.fear)]);
        if (a.breath < 0.95) rows.push(['Fiato', bar(a.breath)]);
        if (a.ticks > 0.12) rows.push(['Zecche', a.ticks > 0.6 ? 'coperto'.replace(/o$/, a.female ? 'a' : 'o') : a.ticks > 0.3 ? 'parecchie' : 'qualcuna']);
        if (a.seeds) rows.push(['Porta semi di', BUSHES[a.seeds.sp].name.toLowerCase()]);
        const b = a.genes.bold;
        if (Math.abs(b - 1) > 0.1) rows.push(['Carattere', b > 1.25 ? 'temerario' : b > 1 ? 'audace' : b < 0.78 ? 'timidissimo' : 'prudente']);
        const modi = indole(a);
        if (modi) rows.push(['Indole', modi]);
        const kept = a.memory.filter((m) => vivo(a, m, w.time) >= PERDUTO);
        rows.push(['Ricordi', `${kept.length} su ${posti(a)}`]);
        const friend = this.strongest(w, a, kept, 'compagno');
        if (friend) rows.push(['Legat' + (a.female ? 'a' : 'o') + ' a', friend.name]);
        const foe = this.strongest(w, a, kept.filter((m) => m.what !== 'vittoria'), 'rivale');
        if (foe) rows.push(['Cede il passo a', foe.name]);
        const immune = (Object.keys(MALADIES) as Malady[]).filter((m, i) => a.scars & (1 << i) && m).map((m) => MALADIES[m].name.toLowerCase());
        if (immune.length) rows.push(['Immune a', immune.join(', ')]);
        if (a.kind === 'lupo' && mature(a)) rows.push(['Nel branco', w.fauna.leads(a) ? 'lo guida' : 'aiuta la coppia che lo guida']);
        if (a.kind === 'cinciallegra' || a.kind === 'pettirosso') rows.push(['Dialetto', tint(a.song * 0.85, 0.6, 0.5)]);
      }
      if (a.kind === 'effimera') rows.push(['Si nutre', 'mai: da adulta non ha bocca']);
      if (growing) rows.push(['Sviluppo', bar(a.load)]);
      else rows.push(['Età', `${(a.age / DAY).toFixed(1).replace('.', ',')} giorni`]);
      if (a.mother) rows.push([a.father ? 'Nat' + (a.female ? 'a' : 'o') + ' da' : a.female ? 'Figlia di' : 'Figlio di', a.father ? `${a.mother} e ${a.father}` : a.mother]);
      if (a.kind === 'fuco') rows.push(['Padre', 'nessuno: uovo non fecondato']);
      if (a.meals) rows.push(['Prede catturate', String(a.meals)]);
      if (a.tail < 1) rows.push(['Coda che ricresce', bar(a.tail)]);
      if (a.inbred >= 0.03) rows.push(['Genitori', a.inbred > 0.2 ? 'parenti strettissimi' : a.inbred > 0.1 ? 'parenti stretti' : 'cugini']);
      if (a.wary) rows.push(['Ha imparato', 'a evitare le coccinelle']);
      if (!colony && !growing && !pup) rows.push(['Figli', String(a.children)]);
      rows.push(['Generazione', String(a.gen)], ['Dove', place(w, a.x, a.y)]);
      if (onLand(a.kind) && a.kind !== 'uovo') {
        const { cold, dry } = a.genes;
        const f = w.stirpe.forme.of(speciesOf(a.kind)).length > 1 ? w.stirpe.forme.member(speciesOf(a.kind), a.genes, w.zone(a.x, a.y)) : undefined;
        if (f) rows.push([f.split >= 0 ? 'Specie nuova' : 'Varietà', formName(f)]);
        if (Math.abs(cold - 1) > 0.12 || Math.abs(dry - 1) > 0.12) rows.push(['Fatt' + (a.female ? 'a' : 'o') + ' per', [cold > 1.12 ? 'il freddo' : cold < 0.88 ? 'il caldo' : '', dry > 1.12 ? 'i luoghi aridi' : dry < 0.88 ? 'i luoghi umidi' : ''].filter(Boolean).join(' e ')]);
      }
      if (a.kind === 'farfalla' || a.kind === 'bruco' || a.kind === 'crisalide') rows.push(['Colore delle ali', tint(a.genes.hue, 0.78, 0.6)]);
    } else if (nest) {
      const bees = nest.type === 'alveare';
      const q = nest.queen;
      const count = (from: number, to: number): string => String(nest.brood.filter((b) => b.age >= from && b.age < to).length);
      const heir = nest.brood.some((b) => b.caste === 'regina');
      doing.textContent = q ? (w.actAt(nest.x, nest.y) > 0.5 ? 'La regina depone' : bees ? 'In glomere: strette attorno alla regina, tremano per scaldarla' : 'Ferme nelle camere più profonde') : heir ? 'Alleva una nuova regina' : nest.orphan ? 'Senza regina' : 'Aspetta il ritorno della regina';
      rows.push(['Regina', q ? `${q.name}, ${Math.floor(q.age / DAY)} giorni` : 'nessuna']);
      rows.push(['Uova', count(0, LARVA_AGE)], ['Larve', count(LARVA_AGE, PUPA_AGE)], ['Pupe', count(PUPA_AGE, 99)], ['Operaie', String(nest.workers)]);
      if (bees) rows.push(['Fuchi', String(nest.drones)]);
      if (bees && nest.mites > 0.01) rows.push(['Varroa', bar(nest.mites)]);
      rows.push(['Scorte', bar(nest.food / (bees ? 46 : 24))]);
    } else if (p) {
      doing.textContent = p.health < 0.35 ? 'Sta appassendo' : p.bloom > 0.5 ? (p.pollinated ? 'Impollinato, prepara i semi' : 'In fiore, aspetta un insetto') : p.size < 0.55 ? 'Germoglio' : w.actAt(p.x, p.y) < 0.3 ? 'Riposa sotto la brina' : 'Mette foglie';
      rows.push(['Salute', bar(p.health)], ['Nettare', bar(p.nectar)], ['Afidi', String(Math.round(p.aphids))]);
      if (p.guards > 0.5) rows.push(['Afidi protetti da', 'formiche']);
      rows.push(['Dove', place(w, p.x, p.y)], ['Generazione', String(p.gen)], ['Colore', tint(p.hue, FLOWERS[p.sp].sat, FLOWERS[p.sp].light)]);
    }
    dl.replaceChildren(
      ...rows.flatMap(([k, v]) => {
        const dd = el('dd');
        dd.append(v);
        return [el('dt', '', k), dd];
      }),
    );
  }

  private strongest(w: World, a: Animal, list: Ricordo[], of: Ricordo['of']): Ricordo | undefined {
    return list.filter((m) => m.of === of && w.animal(m.who)).sort((p, q) => vivo(a, q, w.time) - vivo(a, p, w.time))[0];
  }

  /** L'album dei ricordi: una scenetta per ognuno, e i posti ancora vuoti. */
  private drawMind(w: World, a: Animal, box: HTMLElement): void {
    const kept = a.memory.filter((m) => vivo(a, m, w.time) >= PERDUTO).sort((p, q) => vivo(a, q, w.time) - vivo(a, p, w.time));
    const room = posti(a);
    const now = a.recall?.m;
    const key = `${a.id}|${room}|${kept.map((m) => `${m.what}${m.who}${m.born.toFixed(1)}${m.name}${Math.round(vivo(a, m, w.time) * 8)}${m === now}`).join()}`;
    if (key === this.lastMind) return;
    this.lastMind = key;
    const says = el('p', 'racconto');
    const ago = (m: Ricordo): string => {
      const d = Math.floor((w.time - m.born) / DAY);
      return d < 1 ? 'oggi' : d === 1 ? 'ieri' : `${d} giorni fa`;
    };
    const tell = (m?: Ricordo): void => {
      says.textContent = m ? `${racconta(a, m)}, ${ago(m)}.` : 'Non ricorda ancora nulla.';
    };
    const grid = el('div', 'album');
    for (const m of kept) {
      const b = el('button', m === now ? 'ora' : '');
      b.setAttribute('aria-label', `${racconta(a, m)}, ${ago(m)}`);
      const c = el('canvas');
      c.width = LARGA * 1.5;
      c.height = ALTA * 1.5;
      const g = c.getContext('2d')!;
      g.scale(1.5, 1.5);
      scenetta(g, w, a, m, vivo(a, m, w.time), 0.4, (t, kind, hue) => kind !== 'uovo' && this.figure(t, kind, hue));
      b.append(c);
      b.onpointerenter = b.onfocus = () => tell(m);
      const tie = m.of === 'compagno' || m.of === 'rivale';
      b.onclick = () => this.on.see({ x: m.x, y: m.y, id: tie ? m.who : 0 });
      grid.append(b);
    }
    for (let i = kept.length; i < room; i++) grid.append(el('i'));
    tell(now && kept.includes(now) ? now : kept[0]);
    box.replaceChildren(grid, says);
  }

  toggle(): void {
    this.root.classList.toggle('via');
  }
}

