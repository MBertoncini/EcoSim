import * as THREE from 'three';
import { ALBERO } from '../paesaggio/alberi.ts';
import { Paesaggio } from '../paesaggio/paesaggio.ts';
import type { Dentro } from '../paesaggio/tane.ts';
import { Rng, hashCode } from '../sim/rng.ts';
import { isBeast } from '../sim/fauna.ts';
import { ANIMALS, FLOWERS, SIZE, TAGLIA, VERT, inBraccio, materia, type Beast, type Kind } from '../sim/species.ts';
import { campo, occhi } from '../sim/vista.ts';
import { onLand } from '../sim/geni.ts';
import { girth, isAquatic, isFish } from '../sim/pesci.ts';
import { hidden, mature, oraDi, H, W, World, type Animal, type Corpse } from '../sim/world.ts';
import { carry, crawl, crawls, drawFigure, swim, think } from './figure.ts';
import { Mesh, VERT_N, type Placing, type Span } from './maglia.ts';
import { NUDI, drawAnatomy } from './membra.ts';
import { C, Moto, drift, duel } from './moto.ts';
import { Corpo3D, unita } from './moto3d.ts';
import { Scalata } from './scalata.ts';
import { OSSA } from './pelle3d.ts';
import { Zolle } from './zolle.ts';
import { forma, haForma } from './forme3d.ts';
import { chiave, incornicia, type Posa, type Quadretto } from './ritratti.ts';
import { Vivente, posaPiccolo } from './vivi3d.ts';
import { Pelliccia, type Manto, type Programma } from './pelliccia.ts';
import { lieve, outline, solid, trunk, unclip, type Sagoma } from '../sim/ostacoli.ts';
import { MESH_VS, PERSP, SPRITE_FS, SPRITE_VS } from './shaders.ts';
import { B } from './bosco.ts';
import { M } from './monti.ts';
import { HOPPER_ADULT } from '../sim/cavallette.ts';
import { S, drawAtlas, second } from './sprites.ts';
import { N } from './nuovi.ts';
import { BUSHES } from '../sim/frutti.ts';

const STRIDE = 16;
const TAU = Math.PI * 2;
type RGB = [number, number, number];

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const mix3 = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const sat = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function hsl(h: number, s: number, l: number): RGB {
  const f = (n: number): number => {
    const k = (n + (((h % 1) + 1) % 1) * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}
export const css = (c: RGB): string => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

export interface Camera {
  x: number;
  y: number;
  /** Pixel CSS per unità di mondo, nel punto che si guarda. */
  zoom: number;
  /** Verso dello sguardo: 0 è nord, cresce verso est. */
  giro: number;
  /** Quanto si è alzato o abbassato lo sguardo rispetto al solito. */
  alza: number;
  /** Quanto sopra il terreno sta ciò che si guarda. */
  z: number;
}

/** Lista di figure da disegnare, crescente e riutilizzata a ogni fotogramma. */
class Batch {
  /** Le figure aggiunte dalla numero `da` in poi, e come rimetterle. */
  dal(da: number): Float32Array {
    return da === this.n ? VUOTO : this.data.slice(da * STRIDE, this.n * STRIDE);
  }
  posa(d: Float32Array): void {
    if (!d.length) return;
    this.room(d.length / STRIDE);
    this.data.set(d, this.n * STRIDE);
    this.n += d.length / STRIDE;
  }
  data = new Float32Array(32 * STRIDE);
  n = 0;
  /** Tratti di maglia da intercalare alle figure: gli animali, tra un filo d'erba e l'altro. */
  spans: Span[] = [];
  clear(): void {
    this.n = 0;
    this.spans.length = 0;
  }
  room(count: number): void {
    if ((this.n + count) * STRIDE <= this.data.length) return;
    const bigger = new Float32Array(Math.max(this.data.length * 2, (this.n + count) * STRIDE));
    bigger.set(this.data.subarray(0, this.n * STRIDE));
    this.data = bigger;
  }
  add(x: number, y: number, z: number, cell: number, w: number, h: number, ax: number, ay: number, rot: number, sway: number, kind: number, emis: number, c: RGB, a: number): void {
    this.room(1);
    const d = this.data;
    let i = this.n++ * STRIDE;
    d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = cell;
    d[i++] = w; d[i++] = h; d[i++] = ax; d[i++] = ay;
    d[i++] = rot; d[i++] = sway; d[i++] = kind; d[i++] = emis;
    d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i] = a;
  }
}

/** Stati in cui il ragno è sulla sua tela. */
const WEB = new Set(['in agguato', 'avvolge la preda', 'valuta un pretendente']);
export { SIZE };
/** Le mappe che si possono stendere sul prato. */
export const LAYERS = ['', 'paura', 'erba', 'zecche', 'sentieri'] as const;
export type Layer = (typeof LAYERS)[number];
/** Colore delle bacche: acerbe, a metà, mature. */
const BERRIES: [RGB, RGB, RGB][] = [
  [[0.62, 0.72, 0.38], [0.82, 0.16, 0.16], [0.2, 0.12, 0.24]],
  [[0.66, 0.76, 0.48], [0.62, 0.36, 0.52], [0.3, 0.36, 0.62]],
  [[0.6, 0.72, 0.34], [0.92, 0.55, 0.18], [0.88, 0.2, 0.12]],
  [[0.6, 0.72, 0.4], [0.5, 0.2, 0.3], [0.2, 0.14, 0.24]],
];
const BLOSSOM: RGB[] = [[1, 0.93, 0.95], [0.98, 0.8, 0.82], [1, 0.72, 0.8], [1, 0.99, 0.88]];
/** Orme: distanza tra una e l'altra, e grandezza. */
const PRINT: Partial<Record<Beast, [number, number]>> = { topo: [1.4, 0.9], lepre: [3.4, 1.7], riccio: [1.4, 0.9], volpe: [2.6, 1.9], capriolo: [3, 1.7], lupo: [3.2, 2.5], orso: [4, 4], camoscio: [2.8, 1.6], scoiattolo: [2.6, 1.1], cinghiale: [2.8, 1.9] };

/** Il disco di una "lente": mostra chi sta dentro una tana, un nido o un rifugio. */
export interface Lens {
  x: number;
  y: number;
  r: number;
  ids: number[];
  nest: number;
}
/** Il passo di chi è piccolo: quanto ha camminato, se si muove, dove stava. */
interface Trot {
  a: Animal;
  phase: number;
  go: number;
  x: number;
  y: number;
  z: number;
  stamp: number;
  leap: number;
  /** Scostamento da un tronco o da un altro corpo. */
  ox: number;
  oy: number;
}
const TURNI = 8;
const VUOTO = new Float32Array(0);
/** Quanti pixel deve occupare un piccolo animale perché valga la pena dargli un corpo. */
const MINUTO = 13;
/** Chi è appena scomparso e finisce di cadere. */
interface Ghost {
  m: Moto;
  size: number;
  t: number;
}
/** Le specie piccole e numerose, viste da molto lontano. */
const SPECK: Partial<Record<Beast, number>> = { topo: B.mouse, scoiattolo: M.squirrel, marmotta: M.marmot, lepre: B.hareRun, pipistrello: M.bat, riccio: B.hedgehog };
/** Da quanto giace un corpo, e chi era. */
interface Fallen {
  m: Moto | null;
  t: number;
  z: number;
  /** Quanta carne resta, 0..1: segue la simulazione senza scatti. */
  resta?: number;
  /** Il corpo una volta fermo: non serve più rifarne la posa. */
  fermo?: Manto;
}
const WHITE: RGB = [1, 1, 1];
/** Ossa ferme al loro posto, per ciò che non si piega. */
const RIGIDO = Float32Array.from({ length: OSSA * 12 }, (_, i) => (i % 12 === 0 || i % 12 === 5 || i % 12 === 10 ? 1 : 0));
const bocconi = new Map<string, Animal>();
/** Ciò che un animale tiene in bocca, quando non è più nel mondo: conta solo di che specie era. */
function inBocca(kind: string): Animal {
  let a = bocconi.get(kind);
  if (!a) {
    // Un piccolo portato per la collottola è della specie di chi lo porta, ma minuscolo.
    const piccolo = inBraccio(kind);
    a = { id: 0, kind: piccolo ? kind.slice(8) : kind, dir: 0, age: 1e4, female: true, state: '', meals: 0, moving: false, z: 0, fear: 0, tail: 1, ferite: 0, ill: null, genes: { size: piccolo ? 0.36 : 1, speed: 1, cold: 1, dry: 1, hue: 0.1 }, piccolo } as unknown as Animal;
    bocconi.set(kind, a);
  }
  return a;
}
const BLACK: RGB = [0.04, 0.05, 0.08];

/** Nidi e covi senza tetto: chi ci sta dentro si vede. */
const APERTI = new Set<Beast>(['cicogna', 'aquila', 'corvo', 'pettirosso', 'lepre', 'capriolo', 'cinghiale']);

/** Il colore delle uova è scritto nei geni di chi le ha deposte: contro l'inganno del cuculo, conta riconoscere le proprie. */
const shell = (a: Animal): RGB => (a.of === 'pettirosso' || a.of === 'cinciallegra' || a.of === 'cuculo' ? hsl(a.genes.hue, 0.55, 0.82) : WHITE);
/** Un piccolo appeso accanto alla madre è grande la metà. */
const dependentSize = (a: Animal): number => (isBeast(a) && a.age < VERT[a.kind].wean ? 0.55 : 1);

/** Dove stanno, tra le tessere della scheda, le mappe del paesaggio che servono anche alle figure. */
const POSTI: Record<string, number> = { uRumore: 4, uOmbre: 5, uSuolo: 6, uMonti: 7, uCalpesta: 9 };
const PELO = 8;

/** Lato dei ritratti prima di ridurli, in pixel. */
const LATO = 512;

export class Renderer {
  readonly atlas = drawAtlas();
  readonly cam: Camera = { x: W / 2, y: H / 2, zoom: 8, giro: 0, alza: 0, z: 0 };
  readonly paesaggio: Paesaggio;
  width = 1;
  height = 1;
  selected = 0;
  /** Il cerchio di chi si segue: si mostra appena scelto, poi da vicino svanisce e lascia guardare. */
  senzaCerchio = false;
  private sceltoDa = 0;
  /** Il tempo di chi guarda, che scorre anche in pausa. */
  private vero = 0;
  private orologio = 0;
  private scelto = 0;
  private cerchio(da: number, resta: number): number {
    if (this.senzaCerchio) return 0;
    return this.cam.zoom < da ? 0.6 : 0.6 - (0.6 - resta) * smooth(2.5, 4.5, this.orologio - this.sceltoDa);
  }
  /** Mostra l'interno di nidi, tane e rifugi. */
  xray = false;
  /** Quale mappa è stesa sul prato. */
  layer: Layer = '';
  private season = 0;
  private atlas2: WebGLTexture;
  lenses: Lens[] = [];
  /** Tinta del corpo di chi si sta disegnando, secondo i suoi geni. */
  private tone: RGB | null = null;
  private moti = new Map<number, Moto>();
  private trots = new Map<number, Trot>();
  /** Le prede in bocca: un corpo inerte per specie, già in posa. */
  /** Zolle, fili d'erba, gocce e ciuffi che gli animali sollevano. */
  private zolle = new Zolle();
  /** Quanto si vede il fiato, 0..1. */
  private gelo = 0;
  private inerti = new Map<Beast, { u: number; bones: Float32Array }>();
  private ghosts: Ghost[] = [];
  private shells: { x: number; y: number; z: number; n: number; t: number }[] = [];
  /** Quanti secondi di vita passano tra la posizione precedente e quella attuale. */
  span = 0.1;
  private fallen = new WeakMap<Corpse, Fallen>();
  private mesh = new Mesh();
  private skinned: Programma;
  /** I corpi con la pelliccia, e quelli da disegnare in questo fotogramma. */
  readonly furs: Pelliccia;
  private coats: Manto[] = [];
  private lens = false;
  /** Chi è in vista e occupa spazio, e di quanto va scostato. */
  private bodies = new Map<number, Sagoma>();
  /** Quanto ogni albero si è fatto trasparente per lasciar vedere chi ha dietro. */
  private veils = new Map<number, [number]>();
  private meshVao: WebGLVertexArrayObject;
  private meshVerts: WebGLBuffer;
  private meshIndex: WebGLBuffer;
  private atlas3: WebGLTexture;
  private frame = 0;
  /** Orologio delle animazioni: segue la simulazione, ma non corre mai troppo. */
  private tempo = 0;
  private dt = 0;
  private sim = 0;
  private lastNow = 0;
  private lastTime = -1;
  private prints: { x: number; y: number; s: number; r: number }[] = [];
  private lastPrint = new Map<number, [number, number]>();
  /** Canne, felci, funghi e grotte: stanno ferme, e la scheda le tiene pronte. */
  private arredi: { vao: WebGLVertexArrayObject; dati: WebGLBuffer; n: number } | null = null;
  /** Da lontano fiori e insetti sono punti: si rinfrescano a turno, un ottavo per fotogramma, e il resto aspetta sulla scheda. */
  private turni: { b: Batch; vao: WebGLVertexArrayObject; dati: WebGLBuffer; pronto: boolean }[] = [];
  private aTurno = false;
  /** Ombre e aloni di chi è un punto non si vedono: finiscono qui. */
  private scarto = new Batch();
  private angoli: WebGLBuffer;
  private gl: WebGL2RenderingContext;
  private sprite: Programma;
  private spriteVao: WebGLVertexArrayObject;
  private instances: WebGLBuffer;
  private capacity = 0;
  private atlasTex: WebGLTexture;
  private dpr = 1;
  /** Pixel per unità di mondo nell'ultimo punto passato da `visible`: da lontano bastano pochi segni. */
  private px = 1;
  /** Destra e alto dello schermo, e verso dello sguardo, nello spazio del paesaggio (x est, y su, z sud). */
  private dx = new THREE.Vector3(1, 0, 0);
  private su = new THREE.Vector3(0, 1, 0);
  private verso = new THREE.Vector3(0, 0, -1);
  /** Steso a terra, in piedi, luminoso nell'aria, davanti a tutto. */
  private flat = new Batch();
  private mid = new Batch();
  private aria = new Batch();
  private top = new Batch();
  /** La lente che si sta riempiendo: centro, e da dove cominciano le sue figure. */
  private perno: { x: number; y: number; z: number; da: number; corpi: number } | null = null;
  private dirs = new Map<number, number>();
  /** Chi si vede dentro le lenti ha una posa a parte da quella che aveva fuori. */
  private inside = new Map<number, Moto>();
  private flies: { x: number; y: number; p: number }[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    this.paesaggio = new Paesaggio(canvas);
    const gl = (this.gl = this.paesaggio.gl);
    this.sprite = this.program(SPRITE_VS, SPRITE_FS);
    this.skinned = this.program(MESH_VS, SPRITE_FS);
    this.furs = new Pelliccia(gl, (vs, fs) => this.program(vs, fs), (p) => this.illumina(p));

    this.spriteVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, (this.angoli = gl.createBuffer()!));
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.instances = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }

    this.meshVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.meshVao);
    this.meshVerts = gl.createBuffer()!;
    this.meshIndex = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshVerts);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.meshIndex);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, VERT_N * 4, i * 16);
    }
    gl.bindVertexArray(null);

    this.atlasTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // Oltre il quinto livello le celle vicine si mescolerebbero.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);
    this.atlas2 = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.atlas2);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, second);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);

    this.atlas3 = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.atlas3);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAnatomy());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // Le strisce delle zampe sono strette: oltre il quarto livello si toccherebbero.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);

    this.paesaggio.r.resetState();
  }

  // ---------------------------------------------------------- infrastruttura

  private program(vs: string, fs: string): Programma {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    const u: Programma['u'] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  resize(): void {
    this.width = this.canvas.clientWidth || 1;
    this.height = this.canvas.clientHeight || 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.paesaggio.misura(this.width, this.height, this.dpr);
  }

  /** Zoom minimo: tutto il prato entra nello schermo. */
  get minZoom(): number {
    return Math.min(this.width / (W * 1.08), this.height / (H * 0.95));
  }
  /** Chi presta i suoi occhi, o 0. */
  occhio = 0;
  /** Di quanto chi guarda ha girato la testa rispetto all'animale. */
  testa = { giro: 0, alza: 0 };
  private verso_ = 0;
  private quale = 0;
  /** Mette la telecamera negli occhi di chi li presta. In tana non c'è niente da vedere: si resta fuori. */
  private apri(w: World, k: number): void {
    const { paesaggio: q } = this;
    const a = this.occhio ? w.animal(this.occhio) : undefined;
    this.stanza = this.buco = null;
    q.tane.mia = a?.home ?? 0;
    if (!a || a.dead || a.gone) {
      q.occhi = null;
      return;
    }
    const nido = hidden(a) && isBeast(a) ? this.nelNido(w, a) : null;
    if (hidden(a) && !nido) return this.daDentro(w, a);
    // La simulazione gira a scatti: lo sguardo no.
    const prima = this.verso_;
    const [x0, y0] = nido ?? [a.x, a.y];
    const gira = Math.atan2(Math.sin(a.dir - this.verso_), Math.cos(a.dir - this.verso_));
    this.verso_ = this.quale === a.id ? this.verso_ + gira * (1 - Math.exp(-this.dt * 5)) : a.dir;
    // Da un nido si guarda fuori, non il tronco che lo regge; e se arriva un genitore, lui.
    if (nido && a.age < VERT[a.kind as Beast].wean) {
      const fuori = q.tane.conca(a.home)?.giro ?? a.dir;
      let verso = fuori;
      const chi = w.animals.find((b) => b.home === a.home && b.moving && mature(b) && Math.hypot(b.x - x0, b.y - y0) < 45);
      if (chi && Math.hypot(chi.x - x0, chi.y - y0) > 1.5) verso = Math.atan2(chi.y - y0, chi.x - x0);
      // Il nido del pettirosso è addossato al tronco: da quella parte c'è solo corteccia.
      if (a.kind === 'pettirosso') verso = fuori + Math.max(-1, Math.min(1, Math.atan2(Math.sin(verso - fuori), Math.cos(verso - fuori))));
      const via = Math.atan2(Math.sin(verso - prima), Math.cos(verso - prima));
      this.verso_ = this.quale === a.id ? prima + via * (1 - Math.exp(-this.dt * 2.5)) : verso;
    }
    const nuovo = this.quale !== a.id || !q.occhi;
    this.quale = a.id;
    const [x, y, z] = nido ?? [mix(a.px, a.x, k), mix(a.py, a.y, k), mix(a.pz, a.z, k)];
    // Chi vola guarda in basso.
    const giu = nido ? 0.06 : z > 4 ? -0.32 : -0.03;
    const alto = q.rl.sopra(x, y) + z + (this.profondo(x, y) > occhi(a) * 0.7 ? 0.9 : occhi(a));
    // Per bere si abbassa la testa: lo sguardo scende con lei fino all'acqua, e il muso entra in scena.
    const beve = isBeast(a) && a.state.startsWith('beve');
    this.china += ((beve ? 1 : 0) - this.china) * (1 - Math.exp(-this.dt * (beve ? 3.2 : 4.5)));
    // Chi apre gli occhi di uno che sta già bevendo, anche a tempo fermo, lo trova con la testa sull'acqua.
    if (nuovo) this.china = beve ? 1 : 0;
    if (!beve && this.china < 0.01) this.china = 0;
    if (beve || !this.china) this.posato = a.state === 'beve';
    if (this.china > 0) {
      const c = this.china * this.china * (3 - 2 * this.china);
      const s = SIZE[a.kind as Beast] * a.genes.size * this.growth(a as Animal & { kind: Beast });
      const vola = !this.posato;
      const [ux, uy] = [Math.cos(this.verso_), Math.sin(this.verso_)];
      const m = this.nelMuso.id === a.id ? this.nelMuso : { x: x + ux * s * 0.45, y: y + uy * s * 0.45, z: q.rl.sopra(x + ux * s * 0.45, y + uy * s * 0.45) + z };
      // Appena dietro e sopra gli occhi, così davanti restano la canna del naso e l'acqua che si muove.
      const lappa = Math.sin(this.tempo * 7) * 0.006 * s;
      const o = this.nelMuso.id === a.id && this.fronte ? this.fronte : { x: m.x - ux * s * 0.23, y: m.y - uy * s * 0.23, z: m.z + s * 0.2 };
      const [ex, ey, ez] = vola ? [x, y, alto] : [o.x, o.y, Math.max(o.z, q.rl.sopra(m.x, m.y) + Math.min(0.6, 0.12 * s)) + lappa];
      // Lo sguardo segue la canna del naso fino a dove la lingua tocca l'acqua.
      const avanti = (m.x - ex) * ux + (m.y - ey) * uy;
      const china = vola ? -0.45 : Math.max(-1.5, Math.min(-0.35, Math.atan2(m.z - ez, Math.max(0.02, avanti)) + 0.12));
      const lato = vola ? 0 : Math.max(-0.7, Math.min(0.7, Math.atan2((m.y - ey) * ux - (m.x - ex) * uy, Math.max(0.12 * s, avanti))));
      this.quota = null;
      q.occhi = { x: mix(x, ex, c), y: mix(y, ey, c), z: mix(alto, ez, c), giro: this.verso_ + lato * c + this.testa.giro * (1 - 0.7 * c), alza: mix(giu, china, c) + this.testa.alza * (1 - 0.7 * c), campo: campo(a), vicino: mix(0.5, 0.08, c) };
      return;
    }
    q.occhi = { x, y, z: this.quota === null || Math.abs(alto - this.quota) > 8 ? alto : this.quota + (alto - this.quota) * (1 - Math.exp(-this.dt * 8)), giro: this.verso_ + this.testa.giro, alza: giu + this.testa.alza, campo: campo(a) };
    this.quota = q.occhi.z;
  }
  /** Da dentro una tana si guarda verso la luce: la bocca, e ciò che ci passa davanti. */
  private daDentro(w: World, a: Animal): void {
    const { paesaggio: q } = this;
    const casa = isBeast(a) && a.home ? w.fauna.den(a.home) : undefined;
    const d = casa && Math.hypot(casa.x - a.x, casa.y - a.y) < 8 ? q.tane.dentro(casa) : null;
    if (!d) {
      q.occhi = null;
      return;
    }
    this.quale = a.id;
    this.quota = null;
    this.china = 0;
    this.verso_ = d.giro;
    // Si gira la testa, ma dietro c'è solo terra.
    const giro = Math.max(-1.1, Math.min(1.1, this.testa.giro));
    const alza = Math.max(-0.5, Math.min(0.5, this.testa.alza));
    const appeso = a.kind === 'pipistrello';
    const respiro = Math.sin(this.tempo * 1.7) * 0.012 * d.h;
    q.occhi = { x: d.x, y: d.y, z: d.z + (d.galleria ? d.h * (appeso ? 0.85 : 0.45) : 0) + respiro, giro: d.giro + giro, alza: alza + d.china + (d.galleria && !appeso ? 0.04 : 0), campo: campo(a), vicino: Math.min(0.08, d.lungo * 0.03), capovolto: appeso, dentro: true };
    if (d.galleria) this.stanza = { id: casa!.id, d };
    else this.buco = { giro, alza, w: d.w / d.lungo, h: d.h / d.lungo, campo: campo(a) };
  }
  /** La tana da cui si sta guardando fuori, se ha una galleria vera. */
  private stanza: { id: number; d: Dentro } | null = null;
  /** Se si guarda da un cavo nel legno: dove cade il foro e quanto è largo, in tangenti. */
  buco: { giro: number; alza: number; w: number; h: number; campo: number } | null = null;
  private quota: number | null = null;
  /** Quanto chi presta gli occhi ha il capo chino sull'acqua, 0..1. */
  china = 0;
  /** Vero se beve a terra: chi beve in volo sfiora l'acqua e di sé non vede niente. */
  private posato = false;
  /** Dove aveva la punta del muso all'ultimo disegno. */
  private nelMuso = { id: 0, x: 0, y: 0, z: 0 };
  /** E dove aveva la fronte, se la sua forma lo dice. */
  private fronte: { x: number; y: number; z: number } | null = null;
  /** Posa la telecamera: da qui valgono `toScreen`, `toWorld` e `scala`. */
  mira(): void {
    const { paesaggio: q, dx, su, verso } = this;
    q.inquadra(this.cam, this.width, this.height);
    q.cam.matrixWorld.extractBasis(dx, su, verso);
    verso.negate();
  }
  toScreen(x: number, y: number, z = 0): [number, number] {
    const [a, b, w] = this.paesaggio.proietta(x, y, z + this.paesaggio.rl.sopra(x, y));
    // Chi sta alle spalle non deve comparire riflesso davanti.
    if (w < 1) return [-1e5, -1e5];
    return [((a + 1) / 2) * this.width, ((1 - b) / 2) * this.height];
  }
  toWorld(sx: number, sy: number): [number, number] {
    return this.paesaggio.tocca((sx / this.width) * 2 - 1, 1 - (sy / this.height) * 2);
  }
  /** Quanti pixel vale un'unità di mondo in quel punto. */
  scala(x: number, y: number): number {
    const w = this.paesaggio.proietta(x, y, this.paesaggio.rl.sopra(x, y))[2];
    return w < 1 ? 0 : (this.height * this.paesaggio.cam.projectionMatrix.elements[5]) / 2 / w;
  }
  /** Un punto portato di `r` verso chi guarda, in pianta: serve a stare davanti a un tronco. */
  private davanti(x: number, y: number, r: number): [number, number] {
    const l = Math.hypot(this.verso.x, this.verso.z) || 1;
    return [x - (this.verso.x / l) * r, y - (this.verso.z / l) * r];
  }
  private visible = (x: number, y: number, m = 6): boolean => {
    const { rl, pv, cam } = this.paesaggio;
    const e = pv.elements;
    const z = rl.sopra(x, y);
    const w = e[3] * x + e[7] * z + e[11] * y + e[15];
    if (w < 1) return false;
    const [px, py] = [cam.projectionMatrix.elements[0], cam.projectionMatrix.elements[5]];
    this.px = (this.height * py) / 2 / w;
    if (Math.abs(e[0] * x + e[4] * z + e[8] * y + e[12]) > w + m * px) return false;
    const v = e[1] * x + e[5] * z + e[9] * y + e[13];
    // Chi sta sotto il bordo può ancora sporgere con la testa.
    return v < w + m * py && v > -w - m * 2.4 * py;
  };

  // --------------------------------------------------------- scenario statico

  /** Una fila di figure con i suoi dati, che resta sulla scheda. */
  private fila(): { vao: WebGLVertexArrayObject; dati: WebGLBuffer } {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    const dati = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.angoli);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, dati);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    gl.bindVertexArray(null);
    return { vao, dati };
  }

  /** Semina erba, canne, sassi e ninfee per un nuovo mondo. */
  setWorld(world: World): void {
    this.moti.clear();
    this.inside.clear();
    this.trots.clear();
    this.ghosts = [];
    this.shells = [];
    this.lastTime = -1;
    const r = new Rng(hashCode(`erba-${world.code}`));
    const { height, arid, rock, heat } = world.terra;
    this.paesaggio.mondo(world);
    // Quante cose sparse servono, rispetto al prato della prima edizione.
    const vast = world.scale ** 2;
    const { stream } = world.acqua;
    const items = new Batch();
    const put = (x: number, y: number, cell: number, w: number, h: number, sway: number, c: RGB): void => items.add(x, y, 0, cell, w, h, 0.5, 0.05, 0, sway, 1, 0, c, 1);
    for (let i = 0; i < 21000 * vast; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const k = world.cell(x, y);
      if (world.pond[k] > 0.94 && world.pond[k] < 1.1 && heat[k] > -4 && world.basin(x, y).pond.kind !== 'temporaneo' && stream[k] > 1.5 && r.chance(0.55)) {
        const h = r.range(5, 8);
        put(x, y, S.reed + r.int(0, 1), h * 0.8, h, 0.55, WHITE);
      }
    }
    for (let i = 0; i < 1500 * vast; i++) {
      const x = r.range(12, W - 12);
      const y = r.range(12, H - 12);
      const k = world.cell(x, y);
      if (world.pond[k] < 1.15 || rock[k] > 0.3 || stream[k] < 1.2 || arid[k] > 0.45 || height[k] > 0.6 || world.shade[k] < 0.15) continue;
      const s = r.range(3.4, 5.6);
      if (r.chance(0.6)) put(x, y, S.fern, s, s, 0.4, [0.85, 1, 0.8]);
      else put(x, y, S.mushroom, 1.9, 1.9, 0, WHITE);
    }
    const gl = this.gl;
    if (this.arredi) {
      gl.deleteVertexArray(this.arredi.vao);
      gl.deleteBuffer(this.arredi.dati);
    }
    this.arredi = { ...this.fila(), n: items.n };
    this.aTurno = false;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.arredi.dati);
    gl.bufferData(gl.ARRAY_BUFFER, items.data.subarray(0, items.n * STRIDE), gl.STATIC_DRAW);
    this.paesaggio.r.resetState();
    this.lilies = [];
    for (let i = 0; i < 6000 * vast && this.lilies.length < 190 * world.scale; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const d = world.pond[world.cell(x, y)];
      if (d < 0.82 && d > 0.3 && heat[world.cell(x, y)] > -4 && world.basin(x, y).pond.kind !== 'temporaneo' && stream[world.cell(x, y)] > 1 && !this.lilies.some((l) => Math.hypot(l.x - x, l.y - y) < 3)) {
        this.lilies.push({ x, y, s: r.range(1.8, 3.4), rot: r.range(-0.5, 0.5), flower: r.chance(0.35) });
      }
    }
    this.prints = [];
    this.lastPrint.clear();
    this.veils.clear();
    this.flies = Array.from({ length: Math.round(3400 * vast) }, () => ({ x: r.range(12, W - 12), y: r.range(12, H - 12), p: r.range(0, 100) })).filter((f) => heat[world.cell(f.x, f.y)] > -3 && arid[world.cell(f.x, f.y)] < 0.4);
    this.dirs.clear();
  }
  private lilies: { x: number; y: number; s: number; rot: number; flower: boolean }[] = [];

  // --------------------------------------------------------------- comporre

  private compose(w: World, k: number, now: number, night: number): void {
    for (const b of [this.flat, this.mid, this.aria, this.top]) b.clear();
    this.mesh.clear();
    this.coats.length = 0;
    this.tick(w, k, now);
    const zoom = this.cam.zoom;
    const { visible } = this;
    const temp = w.tempAt(this.cam.x, this.cam.y);
    this.gelo = smooth(8, 0, temp);

    for (const l of this.lilies) {
      if (!visible(l.x, l.y) || !w.isWater(l.x, l.y)) continue;
      const bob = Math.sin(now * 0.7 + l.x) * 0.06;
      const cold = sat(1 - w.act) * 0.6;
      this.flat.add(l.x, l.y, bob, S.lily, l.s, l.s, 0.5, 0.5, l.rot, 0, 0, 0, mix3(WHITE, [0.8, 0.65, 0.4], cold), 1);
      if (l.flower && w.act > 0.6) this.mid.add(l.x, l.y, bob, S.lilyFlower, l.s * 0.75, l.s * 0.75, 0.5, 0.2, 0, 0, 0, 0, WHITE, 1);
    }
    if (w.rain > 0 && temp >= 4) {
      for (let i = 0; i < 340; i++) {
        const t = now * 1.1 + i * 0.37;
        const c = Math.floor(t);
        const f = t - c;
        const x = ((Math.sin(i * 91.7 + c * 13.1) * 43758.5) % 1 + 1) % 1 * W;
        const y = ((Math.sin(i * 37.3 + c * 71.9) * 24634.6) % 1 + 1) % 1 * H;
        if (w.isWater(x, y)) this.flat.add(x, y, 0, S.ring, f * 2.4, f * 1.5, 0.5, 0.5, 0, 0, 0, 0.4, WHITE, 1 - f);
      }
    }

    this.crowd(w, k, visible);
    const lontano = zoom < 2.6;
    if (lontano) this.rinfresca(w, k, now);
    else this.plants(w, visible, now);
    if (this.aTurno && !lontano) for (const m of this.moti.values()) m.copia = null;
    this.aTurno = lontano;
    this.thickets(w, visible, now);
    for (const c of w.corpses) {
      if (!visible(c.x, c.y, 14) || c.kind === 'girino' || c.kind === 'larvetta') continue;
      if (c.full) this.carcass(c);
      else this.husk(c, now);
    }
    this.footprints(w, visible);
    for (const a of w.animals) {
      if (isBeast(a)) {
        if (lontano && a.id !== this.selected) this.alterna(w, a, k, visible);
        else this.beast(w, a, k, visible);
      }
      else if (!lontano || a.id === this.selected) this.creature(w, a, k, now, visible);
    }
    this.vanish(visible);
    this.zolle.avanza(this.dt);
    if (zoom > 6) this.zolle.disegna((x, y, z, w2, h, rot, c, al) => this.mid.add(x, y, z, S.mote, w2, h, 0.5, 0.5, rot, 0, 0, 0, c, al));
    this.shelters(w, now, visible);

    // Lucciole: solo nelle notti tiepide.
    const glow = night * smooth(14, 18, w.temp + 2) * (w.rain > 0 ? 0 : 1);
    if (glow > 0.02) {
      for (const f of this.flies) {
        const x = f.x + Math.sin(now * 0.31 + f.p) * 5 + Math.sin(now * 0.83 + f.p * 2) * 1.6;
        const y = f.y + Math.cos(now * 0.27 + f.p * 1.3) * 4;
        const z = 2.6 + Math.sin(now * 0.6 + f.p) * 1.5;
        const b = Math.pow(Math.max(0, Math.sin(now * 1.35 + f.p * 5)), 1.8) * glow;
        if (b < 0.02 || !visible(x, y)) continue;
        this.aria.add(x, y, z, S.glow, 3.8, 3.8, 0.5, 0.5, 0, 0, 2, 1, [0.78, 1, 0.3], b);
      }
    }
    // Pulviscolo e pollini nella luce del giorno.
    if (w.light > 0.3 && w.act > 0.4 && w.rain <= 0) {
      const n = zoom > 11 ? 70 : 34;
      for (let i = 0; i < n; i++) {
        const sx = ((i * 0.618 + now * (0.006 + (i % 5) * 0.0018)) % 1) * 2 - 1;
        const sy = ((((i * 0.377 + Math.sin(now * 0.13 + i) * 0.05 + now * 0.004) % 1) + 1) % 1) * 2 - 1;
        const s = (3 + (i % 4) * 1.6) / zoom;
        this.top.add(sx, sy, 0, S.mote, s, s, 0.5, 0.5, 0, 0, 3, 1, [1, 0.97, 0.82], 0.32 * w.light);
      }
    }
    // Dentro una tana non piove e non nevica.
    if (w.rain > 0 && !this.stanza && !this.buco) {
      const snow = temp < 4;
      const fade = sat(w.rain) * (snow ? 0.9 : 0.42);
      for (let i = 0; i < (snow ? 260 : 330); i++) {
        const v = snow ? 0.09 + (i % 7) * 0.012 : 1.5 + (i % 7) * 0.13;
        const sx = ((((i * 0.6180339 + (snow ? Math.sin(now * 0.6 + i) * 0.015 : -now * 0.1)) % 1) + 1) % 1) * 2.1 - 1.05;
        const sy = 1.05 - (((i * 0.7548 + now * v) % 1) + 0) * 2.1;
        if (snow) {
          const s = (6 + (i % 5) * 2.4) / zoom;
          this.top.add(sx, sy, 0, i % 3 ? S.mote : S.flake, s, s, 0.5, 0.5, now * 0.4 + i, 0, 3, 1, mix3([0.5, 0.58, 0.75], WHITE, w.light), fade);
        } else this.top.add(sx, sy, 0, S.streak, 11 / zoom, (34 + (i % 5) * 8) / zoom, 0.5, 0.5, -0.1, 0, 3, 1, mix3([0.45, 0.55, 0.75], [0.9, 0.95, 1], w.light), fade);
      }
    }
  }

  /** Cespugli con fiori e bacche, funghi, ghiande a terra, semi nel vento. */
  private thickets(w: World, visible: (x: number, y: number, m?: number) => boolean, now: number): void {
    for (const b of w.frutti.bushes) {
      if (!visible(b.x, b.y, 16)) continue;
      const f = BUSHES[b.sp];
      const s = f.size * b.s;
      const zoom = this.px;
      if (zoom < 2.6) continue;
      // Fiori e bacche stanno sempre negli stessi punti: si vede quando qualcuno le mangia.
      const spots = zoom > 7 ? 34 : 14;
      const put = (i: number, cell: number, size: number, c: RGB): void => {
        const a = i * 2.39996 + b.id;
        const d = Math.sqrt((i + 0.6) / spots) * 0.44;
        // Sparsi su tutta la cupola, così se ne vedono da ogni lato.
        const alto = 0.25 + 0.65 * ((i * 0.618 + b.id * 0.37) % 1);
        const via = 0.5 * s * Math.sqrt(1 - ((alto - 0.42) / 0.62) ** 2) * (0.85 + d * 0.3);
        this.mid.add(b.x + Math.cos(a) * via, b.y + Math.sin(a) * via, s * alto * 0.9, cell, size, size, 0.5, 0.5, a, 0.12, 0, 0, c, 1);
      };
      const small = (zoom > 7 ? 1 : 1.5) * (b.sp === 1 ? 0.5 : 0.72);
      if (b.bloom > 0.15) for (let i = 0; i < spots * b.bloom; i++) put(i, N.blossom, small * (b.sp === 3 ? 1.5 : 1.05), BLOSSOM[b.sp]);
      if (b.fruit > 0.02) {
        const [green, half, full] = BERRIES[b.sp];
        const c = b.ripe < 0.5 ? mix3(green, half, b.ripe * 2) : mix3(half, full, b.ripe * 2 - 1);
        for (let i = 0; i < spots * b.fruit; i++) put(i, N.berry, small * (0.6 + 0.4 * Math.max(b.ripe, 0.4)), i % 5 === 0 ? half : c);
      }
    }
    const { zoom } = this.cam;
    if (zoom > 3.4) {
      for (const f of w.frutti.funghi) {
        if (!visible(f.x, f.y)) continue;
        const grown = smooth(0, 9, f.t) * (1 - 0.5 * smooth(64, 75, f.t));
        const s = [1.9, 2, 2.3, 1.3][f.sp] * grown;
        this.mid.add(f.x, f.y, 0, [N.porcino, N.amanita, N.shelf, N.champignon][f.sp], s, s, 0.5, 0.02, 0, 0, 0, 0, mix3(WHITE, [0.5, 0.42, 0.36], smooth(56, 75, f.t)), 1);
      }
    }
    if (zoom > 6 && (w.yearPhase > 0.45 || w.yearPhase < 0.3)) {
      for (const t of w.trees) {
        if (t.nuts < 0.05 || !visible(t.x, t.y, 12)) continue;
        for (let i = 0; i < t.nuts * 14; i++) {
          const a = i * 2.4 + t.id;
          const d = 2 + ((i * 0.618 + t.id * 0.37) % 1) * 9 * t.s;
          this.flat.add(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d * 0.7, 0, N.acorn, 0.42, 0.42, 0.5, 0.5, a, 0, 0, 0, t.sp === 0 ? WHITE : [0.7, 0.6, 0.55], 1);
        }
      }
    }
    for (const s of w.frutti.seeds) {
      // Il seme sale, si lascia portare e scende dove germoglierà.
      const t = sat((w.time - s.born) / 7);
      if (t >= 1) continue;
      const x = mix(s.x, s.tx, t) + Math.sin(now * 1.3 + s.tx) * 0.5;
      const y = mix(s.y, s.ty, t);
      if (visible(x, y)) this.aria.add(x, y, 2.5 * (1 - t) + Math.sin(t * Math.PI) * 5, N.pappus, 1.5, 1.5, 0.5, 0.4, Math.sin(now * 1.7 + s.x) * 0.3, 0, 0, 0.15, WHITE, sat((1 - t) * 5));
    }
  }

  /** Da lontano un animale si ricalcola un fotogramma su due; nell'altro si ripete com'era. */
  private alterna(w: World, a: Animal & { kind: Beast }, k: number, visible: (x: number, y: number, m?: number) => boolean): void {
    const { flat, mid, aria, coats } = this;
    const c = this.moti.get(a.id)?.copia;
    if (c && (this.frame + a.id) % 2) {
      this.moti.get(a.id)!.stamp = this.frame;
      flat.posa(c.flat);
      aria.posa(c.aria);
      for (const m of c.corpi as Manto[]) {
        mid.spans.push({ at: mid.n, from: -1, to: -1, fur: coats.length });
        coats.push(m);
      }
      mid.posa(c.mid);
      return;
    }
    const [f, m, r, s, p] = [flat.n, mid.n, aria.n, mid.spans.length, coats.length];
    const { dt, sim } = this;
    // Il tempo saltato si recupera adesso.
    if (c) {
      this.dt *= 2;
      this.sim *= 2;
    }
    this.beast(w, a, k, visible);
    this.dt = dt;
    this.sim = sim;
    const moto = this.moti.get(a.id);
    // Chi porta qualcosa in bocca usa anche le maglie, che si rifanno ogni volta.
    if (moto) moto.copia = mid.spans.length - s === coats.length - p ? { flat: flat.dal(f), mid: mid.dal(m), aria: aria.dal(r), corpi: coats.slice(p) } : null;
  }

  private rinfresca(w: World, k: number, now: number): void {
    while (this.turni.length < TURNI) this.turni.push({ b: new Batch(), ...this.fila(), pronto: false });
    const { flat, mid, aria, turni, scarto } = this;
    // Largo, perché chi sta per entrare nell'inquadratura non può aspettare il suo turno.
    const visible = (x: number, y: number): boolean => this.visible(x, y, 60);
    this.flat = this.aria = scarto;
    for (let t = 0; t < TURNI; t++) {
      if (this.aTurno && t !== this.frame % TURNI) continue;
      this.mid = turni[t].b;
      this.mid.clear();
      scarto.clear();
      turni[t].pronto = false;
      this.plants(w, visible, now, t, TURNI);
      for (let i = t; i < w.animals.length; i += TURNI) {
        const a = w.animals[i];
        if (!isBeast(a) && a.id !== this.selected) this.creature(w, a, k, now, visible);
      }
    }
    Object.assign(this, { flat, mid, aria });
  }

  private plants(w: World, visible: (x: number, y: number, m?: number) => boolean, now: number, da = 0, passo = 1): void {
    for (let j = da; j < w.plants.length; j += passo) {
      const p = w.plants[j];
      if (!visible(p.x, p.y, 8)) continue;
      const zoom = this.px;
      const tiny = zoom < 3.4;
      if (tiny && p.bloom <= 0.12) continue;
      // Da lontano le corolle sono un po' più grandi, così il prato resta fiorito a ogni distanza.
      const far = 0.78 + 0.42 * (1 - smooth(7, 26, zoom)) + 0.75 * (1 - smooth(1.5, 5, zoom));
      const f = FLOWERS[p.sp];
      const top = w.plantTop(p);
      const b = this.mid;
      const weak = sat(1 - p.health * 1.7);
      const cold = sat(1 - w.actAt(p.x, p.y));
      if (p.size < 0.22 && zoom > 5) {
        const s = 0.8 + p.size * 3.4;
        b.add(p.x, p.y, 0, N.sprout, s, s, 0.5, 0.02, 0, 0.6, 0, 0, WHITE, 1);
        continue;
      }
      const green = mix3(WHITE, [1.02, 0.78, 0.5], Math.max(cold * 0.85, weak));
      const sw = top * (p.sp === 4 ? 0.95 : 0.85);
      if (!tiny) b.add(p.x, p.y, 0, S.stem + p.sp, sw, top, 0.5, 0.015, 0, 1, 1, 0, green, 1);
      if (p.bloom > 0.12) {
        const s = f.head * far * (0.75 + 0.25 * p.tall) * (0.35 + 0.65 * smooth(0.1, 0.7, p.bloom));
        const c = hsl(p.hue, f.sat, f.light);
        const pale = Math.max(...c);
        const tint = mix3([c[0] / pale, c[1] / pale, c[2] / pale], c, 0.45);
        const rot = Math.sin(p.id * 3.7) * (p.sp === 4 || p.sp === 7 ? 0.12 : 0.5);
        const squash = p.sp === 7 ? 1.35 : p.sp === 4 ? 1.05 : 0.8;
        const ay = p.sp === 4 || p.sp === 7 ? 0.32 : 0.5;
        b.add(p.x, p.y, top, S.petals + p.sp, s, s * squash, 0.5, ay, rot, 1, 0, 0, mix3(tint, [0.75, 0.6, 0.45], weak * 0.6), 1);
        if (!tiny) b.add(p.x, p.y, top, S.heart + p.sp, s, s * squash, 0.5, ay, rot, 1, 0, 0, WHITE, 1);
      } else if (p.size > 0.5) {
        const over = ((f.byDay ? w.yearPhase : w.plantPhase(p.x, p.y, f.home)) - f.bloom[0] + 1) % 1 < 0.6;
        const c = hsl(p.hue, f.sat, f.light);
        b.add(p.x, p.y, top, over ? S.seed : S.bud, f.head * 0.5, f.head * 0.5, 0.5, 0.25, 0, 1, 0, 0, over ? WHITE : mix3(c, WHITE, 0.45), 1);
      }
      if (p.aphids >= 1 && zoom > 9) {
        const n = Math.min(14, Math.floor(p.aphids));
        for (let i = 0; i < n; i++) {
          const z = top * (0.42 + 0.036 * i);
          const s = 0.34 + ((p.id + i) % 3) * 0.05;
          b.add(p.x + (i % 2 ? 0.15 : -0.15) + Math.sin(p.id + i * 2.1) * 0.07, p.y, z, S.aphid, s, s, 0.5, 0.5, (i % 2 ? -0.5 : 0.5) + Math.sin(now * 0.6 + i) * 0.1, 1, 0, 0, WHITE, 1);
        }
      }
    }
  }

  private creature(w: World, a: Animal, k: number, now: number, visible: (x: number, y: number, m?: number) => boolean): void {
    if (a.kind === 'uovo' && a.home) return this.covata(w, a);
    if (hidden(a) || (a.id === this.occhio && this.paesaggio.occhi)) return;
    let x = mix(a.px, a.x, k);
    let y = mix(a.py, a.y, k);
    let z = mix(a.pz, a.z, k);
    if (!visible(x, y)) return;
    const passo = a.kind === 'uovo' ? null : this.trot(a, x, y, z);
    const vicino = this.px;
    if (passo && vicino > 5) {
      const s = this.scosta(w, a, x, y, z);
      const e = 1 - Math.exp(-this.dt * 10);
      passo.ox += (s[0] - passo.ox) * e;
      passo.oy += (s[1] - passo.oy) * e;
      x += passo.ox;
      y += passo.oy;
    }
    const old = this.dirs.get(a.id) ?? a.dir;
    const turn = ((a.dir - old + Math.PI * 3) % TAU) - Math.PI;
    const dir = old + turn * 0.16;
    this.dirs.set(a.id, dir);
    const info = ANIMALS[a.kind];
    const flying = info.flies && a.moving;
    if (flying && a.kind !== 'coccinella') z += Math.sin(now * (a.kind === 'farfalla' ? 5.5 : 8) + a.id) * (a.kind === 'farfalla' ? 0.34 : 0.12);
    // I ragni crescono a scatti, muta dopo muta; le rane di continuo.
    let grown = 1;
    if (a.kind === 'ragno') grown = (0.4 + 0.12 * Math.min(5, Math.floor(a.age / 22))) * (a.female ? 1 : 0.72);
    else if (a.kind === 'rana') grown = (0.42 + 0.58 * sat(a.age / 170)) * (a.female ? 1 : 0.86);
    else if (a.kind === 'cavalletta') grown = 0.4 + 0.6 * sat(a.age / HOPPER_ADULT);
    else if (info.fins) grown = girth(a);
    const wet = info.fins ? z < 0.3 : (a.kind === 'rana' || a.kind === 'girino' || a.kind === 'gerride') && w.isWater(x, y);
    // Pesci: un'ombra sul fondo; dove uno salta o un gerride scatta, l'acqua si increspa.
    if (info.fins && wet && isFish(a.kind)) this.flat.add(x + 0.5, y + 1.1, 0, S.shadow, 2.6 * grown, 1.5 * grown, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.2);
    if ((info.fins && z >= 0.3) || (a.kind === 'gerride' && a.moving && wet)) {
      const t = (now * 1.6 + a.id * 0.37) % 1;
      this.flat.add(x, y, 0, S.ring, 1.4 + t * 2.6, (1.4 + t * 2.6) * PERSP, 0.5, 0.5, 0, 0, 0, 0, WHITE, 0.45 * (1 - t));
    }
    if (z > 0.6 || flying) this.flat.add(x + z * 0.25, y, 0, S.shadow, 1.6, 0.8, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.34 / (1 + z * 0.12));
    if (a.kind === 'ragno' && (WEB.has(a.state) || (a.female && a.partner))) {
      this.mid.add(x, y, 2.6, S.web, 5, 5, 0.5, 0.5, a.id, 0.3, 0, 0.25, WHITE, 0.72);
      if (a.state === 'avvolge la preda') this.mid.add(x + 0.4, y, z - 0.9, S.bundle, 0.8, 0.8, 0.5, 0.5, 0.5, 0.3, 0, 0, WHITE, 1);
    }
    if (a.id === this.selected) {
      const s = 3.6 + Math.sin(now * 3) * 0.2;
      this.top.add(x, y, z, S.ring, s, s, 0.5, 0.5, 0, 0, 0, 1, [0.68, 0.14, 0.08], this.cerchio(20, 0.2));
    }
    const still = !a.moving;
    const climb = still && z > 0.8;
    if (a.kind === 'uovo') {
      if (a.load > 0.9) this.trot(a, x, y, z);
      return this.eggs(a, x, y, z, now);
    }
    // Appena nato si dispiega.
    if (a.age < 1.4) grown *= 0.35 + 0.65 * smooth(0, 1.4, a.age);
    if (a.kind === 'rana' && a.state === 'lancia la lingua') {
      const [cg, sg] = [Math.cos(this.cam.giro), Math.sin(this.cam.giro)];
      const dx = (a.tx - x) * cg + (a.ty - y) * sg;
      const dy = -((a.ty - y) * cg - (a.tx - x) * sg) * PERSP + 1.2 * a.timer;
      const len = Math.hypot(dx, dy) * Math.sin(sat(1 - a.timer / 0.7) * Math.PI);
      const via = this.furs.pronta('rana') ? 0.74 * grown : 0;
      this.mid.add(x + Math.cos(dir) * via, y + Math.sin(dir) * via, z + 0.4, S.tongue, 0.32, len, 0.5, 0, Math.atan2(-dx, dy), 0, 0, 0, WHITE, 1);
    }
    // In acqua si disegna sotto la vegetazione; d'inverno si intravede appena sul fondo.
    const deep = a.state.startsWith('sverna') ? 0.4 : 0.92;
    this.coat(a);
    this.px = vicino;
    this.body(wet ? this.flat : this.mid, a.kind, x, y, z, climb && !info.flies ? -Math.PI / 2 : dir, a.genes.size * grown, a.genes.hue, wet ? deep : 1, now, a.id, a.load, a.moving && (a.kind !== 'rana' || z > 0.15 || wet), a.female, passo ?? undefined, a.state);
    this.tone = null;
  }

  /** Le uova in un nido aperto si vedono, se chi le cova si alza. */
  private covata(w: World, a: Animal): void {
    const d = w.fauna.den(a.home);
    if (!d || !APERTI.has(d.kind) || !this.visible(d.x, d.y)) return;
    const c = this.paesaggio.tane.conca(d.id);
    const s = SIZE[d.kind] * 0.115;
    if (!c || this.px * s < 2.5) return;
    const terra = this.paesaggio.rl.sopra(c.x, c.y);
    this.trot(a, c.x, c.y, c.z - terra);
    for (let i = 0; i < a.clutch; i++) {
      const h = i * 2.4 + a.id;
      const r = a.clutch > 1 ? s * 0.62 * Math.sqrt(i + 0.4) : 0;
      this.mid.add(c.x + Math.cos(h) * r, c.y + Math.sin(h) * r, c.z - terra + 0.05 * s, B.egg, s, s * 1.15, 0.5, 0.2, 0.5 * Math.sin(h) + this.rock(a, i), 0, 0, 0, shell(a), 1);
    }
  }
  /** Dove si vede chi sta in un nido aperto: la simulazione lo dà al riparo, ma il cielo sopra di lui c'è. */
  private nelNido(w: World, a: Animal & { kind: Beast }): [number, number, number] | null {
    if (!a.home || a.moving) return null;
    const d = w.fauna.den(a.home);
    if (!d || !APERTI.has(d.kind) || Math.hypot(a.x - d.x, a.y - d.y) > 6) return null;
    const c = this.paesaggio.tane.conca(d.id);
    if (!c) return null;
    const stretti = a.age < VERT[a.kind].wean ? SIZE[d.kind] * 0.075 : 0;
    const h = a.id * 2.4;
    return [c.x + Math.cos(h) * stretti, c.y + Math.sin(h) * stretti * 0.8, Math.max(0, c.z - this.paesaggio.rl.sopra(c.x, c.y))];
  }

  /** Di quanto spostare un piccolo animale perché non stia dentro un tronco o un altro pesce. */
  private scosta(w: World, a: Animal, x: number, y: number, z: number): [number, number] {
    const s = this.bodies.get(a.id);
    if (s) return [s.ox, s.oy];
    let [ox, oy] = [0, 0];
    if (ANIMALS[a.kind].fins || !a.moving || z > 8) return [0, 0];
    w.treesNear(x, y, 3.4, (t) => {
      const r = trunk(t) * (z > 1 ? 0.7 : 0.9) + 0.4;
      const d = Math.hypot(x - t.x, y - t.y);
      if (d >= r) return;
      const l = d || 1;
      ox += ((x - t.x) / l) * (r - d);
      oy += ((y - t.y) / l) * (r - d) + (d ? 0 : r);
    });
    return [ox, oy];
  }

  /** Chi galoppa, scava, lotta o si scrolla muove ciò che ha sotto e addosso. */
  private solleva(w: World, m: Moto, x: number, y: number, size: number): void {
    const { a } = m;
    const v = VERT[a.kind as Beast];
    const dt = this.dt;
    if (!dt || size < 4) return;
    const dir = m.dir ?? a.dir;
    const [c, s] = [Math.cos(dir), Math.sin(dir)];
    const [lungo, basso] = [size * 0.35, size * 0.05];
    const acqua = this.profondo(x, y) > 0.05;
    const suolo = acqua ? 'acqua' : w.snowAt(x, y) > 0.35 ? 'neve' : 'erba';
    const grande = Math.min(1.5, size / 11);
    if (m.shot === 'scrollata') this.zolle.alza('acqua', 90 * dt * m.blow('scrollata'), x, y, size * 0.34, size * 0.5, m.t * 9, 7, grande);
    const lotta = m.act === 'dimena' || m.act === 'voltata' || m.act === 'azzanna';
    if (lotta) {
      this.zolle.alza(suolo, 7 * dt, x, y, basso, size * 0.6, m.t * 5, 6, grande);
      if (!acqua) this.zolle.alza('terra', 4 * dt, x, y, basso, size * 0.6, m.t * 7, 6, grande);
      if (m.act !== 'azzanna' && a.ferite > 0.05) this.zolle.alza(v.bird ? 'penna' : 'pelo', 3 * dt, x, y, size * 0.35, size * 0.5, m.t * 4, 3, grande);
    } else if (m.act === 'scava') {
      // La terra vola all'indietro, tra le zampe.
      this.zolle.alza(suolo === 'neve' ? 'neve' : 'terra', 16 * dt, x + c * lungo, y + s * lungo, basso, size * 0.16, dir + Math.PI, 6.5, grande);
    } else if (m.act === 'rotola') this.zolle.alza('erba', 5 * dt, x, y, basso, size * 0.8, m.t * 3, 3.5, grande);
    else if (!v.bird && a.moving && m.speed > v.run * 0.62) {
      const forza = Math.min(1, m.speed / v.run);
      this.zolle.alza(suolo, (acqua ? 26 : 9) * dt * forza, x - c * lungo, y - s * lungo, basso, size * 0.2, dir + Math.PI, 5.5 * forza, grande);
      if (suolo === 'erba') this.zolle.alza('terra', 5 * dt * forza, x - c * lungo, y - s * lungo, basso, size * 0.2, dir + Math.PI, 6.5 * forza, grande * 0.8);
    }
  }

  /** Il tempo dell'animazione: fermo in pausa, appena più svelto quando la simulazione corre. */
  private tick(w: World, k: number, now: number): void {
    const time = w.time - (1 - k) * this.span;
    const real = Math.min(0.1, Math.max(0, now - this.lastNow));
    let sim = this.lastTime < 0 ? 0 : time - this.lastTime;
    if (sim < 0 || sim > 20) sim = 0;
    const flow = real > 0 ? sim / real : 0;
    this.sim = sim;
    this.dt = sim > 0 ? real * (flow < 1 ? flow : 1 + Math.min(0.7, (flow - 1) * 0.12)) : 0;
    this.tempo += this.dt;
    this.vero = real;
    this.orologio = now;
    if (this.scelto !== this.selected) [this.scelto, this.sceltoDa] = [this.selected, now];
    this.lastNow = now;
    this.lastTime = time;
    this.frame++;
  }

  /** Aggiunge una maglia in coda a una lista: verrà disegnata al suo posto tra le altre figure. */
  private knit(b: Batch, draw: () => void): void {
    const from = this.mesh.count;
    draw();
    if (this.mesh.count === from) return;
    const last = b.spans[b.spans.length - 1];
    if (last && last.fur === undefined && last.at === b.n && last.to === from) last.to = this.mesh.count;
    else b.spans.push({ at: b.n, from, to: this.mesh.count });
  }

  /** Il passo dei piccoli animali, misurato su quanto si spostano davvero. */
  private trot(a: Animal, x: number, y: number, z: number): Trot {
    let t = this.trots.get(a.id);
    if (!t) {
      t = { a, phase: (a.id * 0.37) % 1, go: 0, x, y, z, stamp: 0, leap: 0, ox: 0, oy: 0 };
      this.trots.set(a.id, t);
    }
    if (t.stamp === this.frame) return t;
    const d = Math.hypot(x - t.x, y - t.y);
    const fish = isFish(a.kind);
    const stride = fish ? 1.75 * a.genes.size : a.kind === 'ragno' ? 0.8 : a.kind === 'gerride' ? 2.4 : 0.55;
    if (d < 15) t.phase += Math.min(d / stride, (fish ? 3 : 4.5) * this.dt) + (fish ? 0.35 * this.dt : 0);
    t.go += ((a.moving && d > 1e-4 ? 1 : 0) - t.go) * (1 - Math.exp(-this.dt * 9));
    const up = this.sim > 0 ? (z - t.z) / this.sim : 0;
    const want = Math.max(-1, Math.min(1, z > 0.15 ? 0.4 + up * 0.15 : up < -0.4 ? -0.9 : 0));
    t.leap += (want - t.leap) * (1 - Math.exp(-this.dt * 14));
    t.x = x;
    t.y = y;
    t.z = z;
    t.stamp = this.frame;
    return t;
  }

  /** Chi giace a terra: se lo si è visto vivo, è lui che cade; altrimenti è già lì. */
  private fall(c: Corpse): Fallen {
    let f = this.fallen.get(c);
    if (!f) {
      f = { m: null, t: c.t < 1.5 ? 0 : 99, z: 0.1 };
      if (c.kind in VERT) {
        for (const m of this.moti.values()) {
          if (m.a.kind !== c.kind || !m.a.dead || Math.abs(m.a.x - c.x) + Math.abs(m.a.y - c.y) > 0.05) continue;
          f.m = m;
          m.crash = m.speed;
          this.moti.delete(m.a.id);
          break;
        }
        if (!f.m) {
          const seed = Math.abs(Math.round(c.x * 31 + c.y * 17));
          const stub = { id: seed, kind: c.kind, ferite: 0, dir: c.dir, age: 1e4, female: true, state: '', meals: 0, moving: false, z: 0, fear: 0, tail: 1, ill: null, genes: { size: 1, speed: 1, cold: 1, dry: 1, hue: 0.1 } };
          f.m = new Moto(stub as unknown as Animal);
          f.m.side = Math.cos(c.dir) < 0 ? -1 : 1;
          f.m.yaw = f.m.side;
          f.t = 99;
        }
      } else {
        for (const t of this.trots.values()) if (t.a.dead && t.a.kind === c.kind && Math.abs(t.a.x - c.x) + Math.abs(t.a.y - c.y) < 0.05) f.z = Math.max(0.1, t.z);
      }
      this.fallen.set(c, f);
    }
    f.t += this.dt;
    return f;
  }

  /** Un insetto morto: precipita girando su sé stesso, poi richiude le zampe. */
  private husk(c: Corpse, now: number): void {
    if (c.kind in VERT) return;
    const f = this.fall(c);
    const z = Math.max(0.1, f.z - 7 * f.t * f.t);
    const air = Math.sqrt(Math.max(0, f.z - 0.1) / 7);
    const spin = 2.4 + Math.min(f.t, air) * 9;
    this.body(this.mid, c.kind, c.x, c.y, z, spin, 0.8, 1, sat(1 - c.t / 45) * 0.85, now, 0, 0, false, false, undefined, '', smooth(0.1, 1.2, f.t));
  }

  /** Le zampe cedono, il corpo si adagia sul fianco, un ultimo sussulto. Chi correva cade di slancio. */
  private collapse(m: Moto, t: number): void {
    if (t <= this.dt) m.ceduto = m.pose[C.lie] > 0.3;
    m.want.fill(0);
    m.quick.fill(0);
    m.act = 'niente';
    m.presa = null;
    m.go *= Math.exp(-this.dt * 5);
    m.t += this.dt;
    m.shot = '';
    const hit = m.crash > 6;
    const v = m.pose;
    const ease = 1 - Math.exp(-this.dt * 5);
    for (let i = 0; i < v.length; i++) if (i !== C.dead && i !== C.crouch && !(m.ceduto && i === C.lie)) v[i] += (0 - v[i]) * ease;
    v[C.air] = 0;
    v[C.crouch] = hit || m.ceduto ? 0 : smooth(0, 0.8, t) * (1 - smooth(0.8, 1.5, t));
    // Un uccello colto in volo è già un corpo inerte mentre cade.
    v[C.dead] = ANIMALS[m.a.kind].flies && m.z > 0.5 ? smooth(0, 0.25, t) : hit ? smooth(0, 0.5, t) : m.ceduto ? smooth(0, 1.1, t) : smooth(0.6, 1.6, t);
    // Chi era già in ginocchio si rovescia da lì, senza rialzarsi.
    if (m.ceduto) v[C.lie] = Math.min(v[C.lie], 1 - v[C.dead]);
    // Chi cade di corsa scivola ancora un poco.
    m.ox += hit && t < 0.7 ? m.side * m.crash * 0.35 * (1 - t / 0.7) * this.dt : 0;
    if (t < 4) {
      const last = Math.exp(-t * 1.1) * v[C.dead];
      m.quick[C.head] = Math.sin(m.t * 17) * 0.1 * last;
      m.quick[C.arch] = Math.sin(m.t * 13) * 0.07 * last;
      m.quick[C.tail] = Math.sin(m.t * 9) * 0.3 * last;
    }
    if (hit && t < 0.6) m.quick[C.pitch] = -0.35 * Math.sin((t / 0.6) * Math.PI);
    m.since = 9;
  }

  /** Prima il corpo intero, poi la pelle che si apre su costole e carne, poi solo ossa che affondano nella terra. */
  private carcass(c: Corpse): void {
    const kind = c.kind as Beast;
    const f = this.fall(c);
    const m = f.m!;
    const s = SIZE[kind] * m.a.genes.size;
    const left = c.meat > 0 ? c.meat / c.full : 0;
    f.resta = f.resta === undefined ? left : f.resta + (left - f.resta) * (1 - Math.exp(-this.dt * 1.5));
    const apre = sat((0.86 - f.resta) / 0.84);
    // Quando resta solo lo scheletro il tempo lo abbassa, poi la terra se lo prende.
    const sepolto = left ? 0 : smooth(105, 170, c.t);
    const alpha = 1 - smooth(0.45, 1, sepolto);
    if (alpha < 0.01) return;
    const x = c.x + m.ox;
    const row = this.mid;
    this.flat.add(x, c.y, 0, S.shadow, s * 0.9, s * 0.34, 0.5, 0.5, 0, 0, 0, 0, BLACK, mix(0.5, 0.18, apre) * alpha * mix(0.8, 1, smooth(0.2, 1, m.pose[C.dead])));
    if (f.fermo) {
      row.spans.push({ at: row.n, from: -1, to: -1, fur: this.coats.length });
      this.coats.push(f.fermo);
    } else {
      this.collapse(m, f.t);
      this.coat(m.a);
      const n = this.coats.length;
      this.figure(row, m, x, c.y, 0, m.a.genes.size, 1);
      this.tone = null;
      const nuovo = this.coats[n];
      // Con il disegno in due dimensioni di riserva non c'è altro da mostrare.
      if (!nuovo) return;
      if (f.t > 6 && m.pose[C.dead] > 0.995) f.fermo = nuovo;
      const [gx, gy] = this.paesaggio.rl.pendio(x, c.y);
      const g = Math.hypot(gx, gy, 1);
      nuovo.resti = { apre, lato: m.corpo instanceof Corpo3D ? m.corpo.lato : 1, piano: [-gx / g, gy / g, 1 / g, 0] };
    }
    const manto = f.fermo ?? this.coats[this.coats.length - 1];
    manto.px = this.px;
    manto.alpha = alpha;
    manto.resti!.apre = apre;
    manto.resti!.piano[3] = 0.26 * smooth(0.7, 1, apre) + 0.45 * sepolto;
    manto.z = this.paesaggio.rl.sopra(x, c.y) - s * 0.05 * sepolto;
  }

  /** Chi non c'è più: preso da un predatore, caduto senza lasciare spoglie, o entrato in un uovo rotto. */
  private vanish(visible: (x: number, y: number, m?: number) => boolean): void {
    for (const [id, m] of this.moti) {
      if (m.stamp === this.frame) continue;
      if (m.a.dead) {
        if (m.a.state === 'predato') this.seize(m);
        else if (!/^(partito|disperso|schiuso|scoperto)/.test(m.a.state) && m.seen > 0.5) {
          m.crash = m.speed;
          this.ghosts.push({ m, size: m.a.genes.size * this.growth(m.a as Animal & { kind: Beast }), t: 0 });
        }
        this.moti.delete(id);
      } else if (this.frame - m.stamp > 90) this.moti.delete(id);
    }
    for (const [id, m] of this.inside) if (this.frame - m.stamp > 90) this.inside.delete(id);
    for (const [id, t] of this.trots) {
      if (t.stamp === this.frame) continue;
      if (t.a.dead && t.a.kind === 'uovo' && t.a.state === 'schiuso') this.shells.push({ x: t.x, y: t.y, z: t.z, n: Math.min(6, t.a.clutch), t: 0 });
      if (t.a.dead || this.frame - t.stamp > 90) this.trots.delete(id);
    }
    for (const g of this.ghosts) {
      g.t += this.dt;
      const { m } = g;
      if (!visible(m.x, m.y, 14)) continue;
      // Chi muore in volo o su un ramo prima precipita.
      const z = Math.max(0, m.z - 9 * g.t * g.t);
      this.collapse(m, z > 0 && !ANIMALS[m.a.kind].flies ? Math.min(g.t, 0.7) : g.t);
      this.coat(m.a);
      this.figure(this.mid, m, m.x + m.ox, m.y, z, g.size, 1 - smooth(9, 14, g.t));
      this.tone = null;
    }
    this.ghosts = this.ghosts.filter((g) => g.t < 14);
    for (const o of this.shells) {
      o.t += this.dt;
      if (!visible(o.x, o.y)) continue;
      const open = smooth(0, 0.5, o.t);
      for (let i = 0; i < o.n; i++) {
        const h = i * 2.4;
        const [dx, dz] = [Math.cos(h) * (0.5 + open * 0.35), Math.sin(h) * 0.3];
        for (const q of [0, 1]) {
          this.knit(this.mid, () =>
            this.mesh.stick(NUDI.shell, [1, 0, 0, 1, 0, 0], 0, 0, 0.6, 0.5, 0.5, 0.6, (q ? 1 : -1) * (0.3 + open * 1.1) + h, { x: o.x, y: o.y, z: o.z + dz + (q ? 0.1 : 0), ux: 1, uy: 1, cx: -dx - (q ? 0.18 : -0.18) * open, gy: 0, tint: WHITE, alpha: 1 - smooth(5, 8, o.t), fine: true }));
        }
      }
    }
    this.shells = this.shells.filter((o) => o.t < 8);
  }

  /** Il predatore più vicino la afferra: se è piccola se la porta via, se è grande la tiene a terra. */
  private seize(m: Moto): void {
    let best: Moto | undefined;
    let near = 7;
    for (const o of this.moti.values()) {
      if (o.a.kind !== m.a.killer) continue;
      const d = Math.hypot(o.x - m.x, o.y - m.y);
      if (d >= near) continue;
      near = d;
      best = o;
    }
    if (!best) return;
    best.shot = '';
    best.play('morso');
    if (VERT[m.a.kind as Beast].mass > 1.2) return;
    best.prey = m.a;
    best.preyT = 3.4;
  }

  private eggs(a: Animal, x: number, y: number, z: number, now: number): void {
    const s = 0.75 + 0.06 * a.clutch;
    if (isAquatic(a.of!)) {
      // Uova minute sul fondo o tra le piante: ambra quelle dei pesci, bianche quelle degli insetti.
      const k = a.of === 'libellula' || a.of === 'effimera' || a.of === 'gerride' ? 0.45 : 0.75;
      this.flat.add(x, y, 0, S.spawn, s * k * 1.4, s * k, 0.5, 0.5, a.id, 0, 0, 0, k > 0.5 ? [1, 0.78, 0.45] : WHITE, 0.75);
    } else if (a.of === 'rana') this.flat.add(x, y, 0, S.spawn, s * 2.1 + 0.1 * Math.sin(now + a.id), s * 1.6, 0.5, 0.5, a.id, 0, 0, 0, WHITE, 0.95);
    else if (a.of === 'lucertola' || a.of === 'biscia' || a.of === 'cavalletta') {
      // Mezze sepolte nella terra.
      for (let i = 0; i < Math.min(6, a.clutch); i++) this.mid.add(x + Math.cos(i * 2.4 + a.id) * 0.7, y, Math.sin(i * 2.4 + a.id) * 0.3 - 0.1, B.egg, 0.75, 0.95, 0.5, 0.3, i * 2.4 + this.rock(a, i), 0, 0, 0, WHITE, 1);
    } else {
      // Poco prima della schiusa dentro c'è chi spinge.
      const cell = a.of === 'farfalla' ? S.eggsButterfly : a.of === 'coccinella' ? S.eggsLadybug : S.eggSac;
      this.mid.add(x, y, z, cell, s, s, 0.5, 0.5, Math.sin(a.id) * 0.4 + this.rock(a, 0) * 0.5, z > 0.8 ? 0.5 : 0, 0, 0, WHITE, 1);
    }
  }

  private rock(a: Animal, i: number): number {
    const k = smooth(0.75, 1, a.load);
    return k ? k * 0.22 * Math.sin(this.tempo * 23 + i * 2) * Math.pow(Math.max(0, Math.sin(this.tempo * 2.7 + i * 1.7 + a.id)), 3) : 0;
  }

  /** Chi è fatto per il freddo è più scuro e scalda prima al sole; chi è fatto per l'arido ha il colore della sabbia. */
  private coat(a: Animal): void {
    const cold = onLand(a.kind) ? a.genes.cold - 1 : 0;
    const dry = onLand(a.kind) ? a.genes.dry - 1 : 0;
    const dark = 1 - 0.75 * Math.max(-0.2, Math.min(0.5, cold));
    const sand = Math.max(-0.2, Math.min(0.5, dry));
    // Chi è malato ha il pelo opaco e spento; con la rogna si vede la pelle.
    const ill = a.ill && a.kind !== 'formica' ? a.ill.load : 0;
    if (ill > 0.1) {
      const c: RGB = a.ill!.of === 'rogna' ? [1.12, 0.86, 0.8] : a.ill!.of === 'cotesia' ? [1.1, 1.05, 0.6] : [0.86, 0.94, 0.78];
      this.tone = mix3(WHITE, c, ill).map((v) => v * dark) as RGB;
      return;
    }
    this.tone = Math.abs(cold) + Math.abs(dry) < 0.05 ? null : [dark * (1 + 0.2 * sand), dark * (1 + 0.32 * sand), dark * (1 + 0.45 * sand) + 0.04 * (1 - dark)];
  }
  private dye(c: RGB): RGB {
    const t = this.tone;
    return t ? [c[0] * t[0], c[1] * t[1], c[2] * t[2]] : c;
  }

  /** Un piccolo animale in tre dimensioni. Falso se è troppo lontano o il suo corpo non è ancora pronto. */
  private minuto(b: Batch, kind: Animal['kind'], x: number, y: number, z: number, dir: number, size: number, hue: number, alpha: number, now: number, id: number, load: number, moving: boolean, female: boolean, trot: Trot | undefined, state: string, curl: number): boolean {
    if (!haForma(kind) || !this.furs.pronta(kind)) return false;
    const info = ANIMALS[kind];
    const lato: Partial<Record<Animal['kind'], number>> = {
      ape: 1.35, fuco: 1.55, regina: 1.85, vespa: 1.95, farfalla: female ? 2.1 : 1.85, crisalide: 1.35, larva: 0.6 + 0.7 * sat(load), pupa: 1.05, girino: 0.7 + 0.5 * load, scardola: 2.7, trota: 3.4, luccio: 5.8, ninfa: 0.7 + 0.9 * load,
      larvetta: 0.6 + 0.6 * load, libellula: 2.7, effimera: 1.7, cavalletta: 1.9, gerride: 1.9, rana: 2.5, coccinella: 1.12, formica: 1.05, ragno: 1.7,
    };
    const f = forma(kind);
    const unit = kind === 'bruco' ? (0.3 + (Math.floor(sat(load) * 4.99) / 4) * 0.42) * (0.8 + 0.2 * size) * 3.5 : lato[kind]! * (kind === 'crisalide' || kind === 'pupa' ? 1 : size) * f.lungo;
    const lens = b === this.top;
    const px = lens ? this.cam.zoom : this.px;
    if (unit * px < MINUTO) return false;
    const wet = b === this.flat;
    const still = !moving && z > 0.8 && !info.flies;
    const wall = !info.fins && (lens || still || WEB.has(state));
    const go = trot?.go ?? 0;
    const bones = posaPiccolo({
      // Il ragno aspetta a testa in giù.
      kind, id, dir: kind === 'ragno' && wall && !lens ? Math.PI / 2 : dir, parete: wall && !curl, fase: trot?.phase ?? 0, go, muove: moving, vola: kind === 'cavalletta' ? z > 0.3 && !curl && !lens : info.flies && moving && !lens,
      acqua: wet, slancio: trot?.leap ?? 0, carico: load, stato: state, curl, t: now,
    });
    let tint: RGB = WHITE;
    let sail: RGB = WHITE;
    if (kind === 'farfalla') sail = female ? hsl(hue, 0.6, 0.73) : hsl(hue, 0.86, 0.62);
    else if (kind === 'libellula') {
      sail = female ? hsl(0.09 + (hue - 0.5) * 0.03, 0.42, 0.6) : hsl(0.6 + (hue - 0.5) * 0.06, 0.62, 0.5);
      tint = female ? [0.45, 0.62, 0.34] : [0.24, 0.52, 0.8];
    } else if (kind === 'cavalletta') tint = hsl(0.09 + (hue - 0.5) * 0.09, 0.36, 0.6);
    const deep = kind === 'gerride' ? 0 : kind === 'rana' ? 0.12 : 0.3;
    this.coats.push({ px, sole: 1, gira: lens ? this.cam.giro : 0, kind, x, y, z: z + this.paesaggio.rl.sopra(x, y), unit, bones, tint: this.dye(tint), vela: this.dye(sail), alpha: wet ? 1 : alpha, lid: kind === 'rana' && (now * 0.23 + id * 0.37) % 1 < 0.04 ? 1 : 0, horns: true, stripe: 0, above: lens, glow: lens ? 0.5 : 0.14 * this.notte, acqua: wet ? (alpha < 0.6 ? 0.7 : deep) : 0 });
    b.spans.push({ at: b.n, from: -1, to: -1, fur: this.coats.length - 1 });
    const c = Math.cos(dir);
    const s = Math.sin(dir);
    if (kind === 'ape' && load > 0.35 && !lens) {
      // Cestelle di polline sulle zampe di dietro.
      const g = 0.3 * load + 0.1;
      for (const q of [1, -1]) b.add(x - c * 0.06 * unit + s * q * 0.24 * unit, y - s * 0.06 * unit - c * q * 0.24 * unit, z - 0.08 * unit, S.mote, g, g, 0.5, 0.5, 0, 0, 0, 0, [1, 0.72, 0.12], alpha);
    } else if (kind === 'formica' && load >= 1) b.add(x + c * 0.55 * unit, y + s * 0.55 * unit, z + 0.15 * unit, S.mote, 0.34, 0.34, 0.5, 0.5, 0, 0, 0, 0, [1, 0.86, 0.45], alpha);
    return true;
  }

  /** Compone un insetto dalle sue parti. Visto dall'alto, come in una teca entomologica. */
  private body(b: Batch, kind: Animal['kind'], x: number, y: number, z: number, dir: number, size: number, hue: number, alpha: number, now: number, id: number, load: number, moving: boolean, female = false, trot?: Trot, state = '', curl = 0): void {
    if (this.minuto(b, kind, x, y, z, dir, size, hue, alpha, now, id, load, moving, female, trot, state, curl)) return;
    // Le figure in piedi guardano sempre chi osserva: il loro verso si misura da lì.
    const versoDi = dir - (b === this.mid ? this.cam.giro : 0);
    const vx = Math.cos(versoDi);
    const vy = -Math.sin(versoDi) * PERSP;
    const rot = Math.atan2(-vx, vy);
    const on = z > 0.8 ? 0.5 : 0;
    const part = (cell: number, w: number, h: number, ax: number, ay: number, r = rot, c: RGB = WHITE, a = alpha, dx = 0, dz = 0): void => b.add(x + dx, y, z + dz, cell, w, h, ax, ay, r, on, 0, 0, this.dye(c), a);
    // Da vicino le zampe si muovono davvero.
    const near = (b === this.top ? this.cam.zoom : this.px) > 7;
    const place = (c: RGB = WHITE, a = alpha): Placing => ({ x, y, z, ux: 1, uy: 1, cx: 0, gy: 0, tint: this.dye(c), alpha: a, fine: true });
    const legs = (cell: number, s: number, c: RGB = WHITE, r = rot): void => {
      if (near && crawls(kind)) this.knit(b, () => crawl(this.mesh, kind, cell, place(c), s, r, (trot?.phase ?? 0) * TAU, trot?.go ?? 0, curl));
      else part(cell, s, s, 0.5, 0.5, r, c);
    };
    switch (kind) {
      case 'ape':
      case 'fuco':
      case 'regina':
      case 'vespa': {
        const s = { ape: 1.35, fuco: 1.55, regina: 1.85, vespa: 1.95 }[kind] * size;
        part({ ape: S.bee, fuco: S.drone, regina: S.queen, vespa: S.hornet }[kind], s, s, 0.5, 0.5);
        const f = moving ? 0.75 + Math.sin(now * 70 + id) * 0.25 : 0.9;
        const wing = moving ? 0 : -0.75;
        part(S.beeWing, s * 0.78 * f, s * 0.6, 0.02, 0.5, rot + wing, WHITE, alpha * (moving ? 0.6 : 0.85));
        part(S.beeWing, -s * 0.78 * f, s * 0.6, 0.02, 0.5, rot - wing, WHITE, alpha * (moving ? 0.6 : 0.85));
        if (kind === 'ape' && load > 0.35) {
          // Cestelle di polline sulle zampe
          for (const q of [1, -1]) part(S.mote, 0.34 * load + 0.12, 0.34 * load + 0.12, 0.5, 0.5, 0, [1, 0.72, 0.12], alpha, Math.cos(rot) * q * 0.36 * size, Math.sin(rot) * q * 0.36 * size);
        }
        break;
      }
      case 'farfalla': {
        const s = (female ? 2.1 : 1.85) * size;
        const f = moving ? 0.24 + 0.76 * Math.abs(Math.sin(now * 8.5 + id)) : 0.5 + 0.42 * Math.sin(now * 1.3 + id);
        // Dimorfismo: maschi più accesi, femmine più grandi e pallide.
        const c = female ? hsl(hue, 0.6, 0.73) : hsl(hue, 0.86, 0.62);
        part(S.wing, s * f, s, 0.03, 0.5, rot, c);
        part(S.wing, -s * f, s, 0.03, 0.5, rot, c);
        part(S.butterflyBody, s * 0.62, s * 0.62, 0.5, 0.5);
        break;
      }
      case 'bruco': {
        const g = (0.3 + (Math.floor(sat(load) * 4.99) / 4) * 0.42) * (0.8 + 0.2 * size);
        const n = 7;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          const wave = Math.max(0, Math.sin(now * (moving ? 7 : 2.4) - i * 0.95 + id)) * 0.16 * g;
          const along = (t - 0.5) * g * 3;
          const px = vx * along;
          const pz = vy * along + wave;
          part(i === n - 1 ? S.larvaHead : S.segment, g * 0.72, g * 0.72, 0.5, 0.5, Math.atan2(vy, vx), WHITE, alpha, px, pz);
        }
        break;
      }
      case 'crisalide':
        b.add(x, y, z, S.chrysalis, 1.35, 1.35, 0.5, 0.9, Math.sin(now * 1.2 + id) * 0.05, 1, 0, 0, WHITE, alpha);
        break;
      case 'larva': {
        const s = (0.6 + 0.7 * sat(load)) * size;
        legs(S.grub, s);
        break;
      }
      case 'pupa':
        b.add(x, y, z, S.pupa, 1.05, 1.05, 0.5, 0.5, Math.sin(id) * 0.4, 1, 0, 0, WHITE, alpha);
        break;
      case 'girino': {
        const s = (0.7 + 0.5 * load) * size;
        const wag = Math.sin(now * (moving ? 13 : 3) + id) * 0.35;
        // La coda si riassorbe mentre spuntano le zampe.
        const tail = s * (load > 0.6 ? 1.5 * (1 - (load - 0.6) * 1.7) : 1.5);
        part(S.tail, s * 1.1, tail, 0.5, 0.97, rot + wag, WHITE, alpha, -vx * s * 0.25, -vy * s * 0.25);
        if (load > 0.6) part(S.frogLeap, s * 1.4, s * 1.4, 0.5, 0.5, rot, [0.75, 0.72, 0.6]);
        else part(S.tadpole, s, s, 0.5, 0.5);
        break;
      }
      case 'scardola':
      case 'trota':
      case 'luccio': {
        const s = { scardola: 2.7, trota: 3.4, luccio: 5.8 }[kind] * size;
        const flee = state === 'guizza via' || state.startsWith('scatta') || state.startsWith('insegue');
        const strength = 0.5 + (trot?.go ?? 0) * (flee ? 1.5 : 0.7);
        const swing = trot ? trot.phase * TAU : now * 2.6 + id;
        const c: RGB = z > 0.3 ? WHITE : [0.78, 0.9, 0.9];
        const fin: RGB = kind === 'scardola' ? [0.86, 0.4, 0.26] : kind === 'trota' ? [0.72, 0.6, 0.36] : [0.62, 0.54, 0.3];
        const cell = { scardola: S.rudd, trota: S.trout, luccio: S.pike }[kind];
        if (near) this.knit(b, () => swim(this.mesh, cell, S.fishTail, this.dye(fin), place(c), s, rot, swing, strength));
        else {
          const beat = Math.sin(swing - 3) * 0.2 * strength;
          part(S.fishTail, s * 0.42, s * 0.36, 0.5, 0.95, rot + beat, fin, alpha, Math.sin(rot) * s * 0.44, -Math.cos(rot) * s * 0.44);
          part(cell, s, s, 0.5, 0.5, rot, c);
        }
        break;
      }
      case 'ninfa': {
        const s = (0.7 + 0.9 * load) * size;
        legs(S.nymph, s, [0.86, 0.94, 0.9]);
        break;
      }
      case 'larvetta': {
        const s = (0.6 + 0.6 * load) * size;
        legs(S.larvetta, s, [0.86, 0.94, 0.9]);
        break;
      }
      case 'libellula': {
        const s = 2.7 * size;
        // Il maschio è blu metallico, la femmina verde bronzo con le ali fumé.
        const wing = female ? hsl(0.09 + (hue - 0.5) * 0.03, 0.42, 0.6) : hsl(0.6 + (hue - 0.5) * 0.06, 0.62, 0.5);
        const f = moving ? 0.82 + 0.18 * Math.sin(now * 46 + id) : 0.94;
        part(S.dragonWing, s * 0.72 * f, s * 0.72, 0.03, 0.5, rot, wing, alpha * (moving ? 0.78 : 0.92), vx * s * 0.17, vy * s * 0.17);
        part(S.dragonWing, -s * 0.72 * f, s * 0.72, 0.03, 0.5, rot, wing, alpha * (moving ? 0.78 : 0.92), vx * s * 0.17, vy * s * 0.17);
        part(S.dragonBody, s, s, 0.5, 0.5, rot, female ? [0.55, 0.72, 0.42] : [0.36, 0.62, 0.86]);
        break;
      }
      case 'effimera': {
        const s = 1.7 * size;
        const f = moving ? 0.55 + 0.45 * Math.abs(Math.sin(now * 14 + id)) : 0.9;
        for (const q of [1, -1]) part(S.dragonWing, s * 0.5 * f * q, s * 0.62, 0.03, 0.5, rot, [1, 0.96, 0.84], alpha * 0.8, vx * s * 0.16, vy * s * 0.16);
        part(S.mayfly, s, s, 0.5, 0.5);
        break;
      }
      case 'cavalletta': {
        // In volo apre ali azzurre che a terra non si vedono.
        const s = 1.9 * size;
        if (z > 0.3) for (const q of [1, -1]) part(S.dragonWing, s * 0.62 * q, s * 0.8, 0.03, 0.5, rot, [0.45, 0.68, 0.95], alpha * 0.85);
        legs(M.hopper, s, hsl(0.09 + (hue - 0.5) * 0.09, 0.36, 0.6), rot + (state === 'canta' ? Math.sin(now * 34 + id) * 0.03 : 0));
        break;
      }
      case 'gerride':
        legs(S.strider, 1.9 * size);
        break;
      case 'rana':
        // Si allunga nello slancio, si schiaccia quando atterra; gracidando gonfia la gola.
        const l = trot?.leap ?? 0;
        const breath = Math.sin(now * 3 + id) * 0.012;
        const croak = state === 'gracida' ? Math.pow(Math.max(0, Math.sin(now * 5 + id)), 2) : 0;
        if (croak > 0.02) part(B.egg, (0.5 + croak * 1.1) * size, (0.5 + croak * 0.9) * size, 0.5, 0.5, rot, [0.86, 0.9, 0.5], alpha, vx * 0.9 * size, vy * 0.9 * size);
        part(moving ? S.frogLeap : S.frog, 2.5 * size * (1 - l * 0.14 + breath + croak * 0.04), 2.5 * size * (1 + l * 0.16 + breath), 0.5, 0.5);
        break;
      case 'coccinella': {
        const s = 1.12 * size;
        if (moving && z > 0.8) {
          const f = 0.8 + Math.sin(now * 60 + id) * 0.2;
          part(S.beeWing, s * f, s * 0.7, 0.02, 0.5, rot - 0.3, WHITE, alpha * 0.6);
          part(S.beeWing, -s * f, s * 0.7, 0.02, 0.5, rot + 0.3, WHITE, alpha * 0.6);
        }
        legs(S.ladybug, s);
        break;
      }
      case 'formica': {
        const s = 1.05 * size;
        legs(S.ant, s);
        if (load >= 1) part(S.mote, 0.34, 0.34, 0.5, 0.5, 0, [1, 0.86, 0.45], alpha, vx * 0.5, vy * 0.5);
        break;
      }
      case 'ragno':
        legs(S.spider, 1.7 * size, WHITE, moving || curl ? rot : Math.PI);
        break;
    }
  }

  /** Sulla neve restano le orme di chi non dorme. */
  private footprints(w: World, visible: (x: number, y: number, m?: number) => boolean): void {
    if (w.snows[w.snows.length - 1] < 0.08) {
      this.prints.length = 0;
      return;
    }
    {
      for (const a of w.animals) {
        if (!isBeast(a) || !PRINT[a.kind] || !a.moving || hidden(a) || w.isWater(a.x, a.y) || w.snowAt(a.x, a.y) < 0.25) continue;
        const last = this.lastPrint.get(a.id);
        const [step, wide] = PRINT[a.kind]!.map((v) => v * TAGLIA[a.kind]);
        if (last && Math.hypot(last[0] - a.x, last[1] - a.y) < step) continue;
        this.lastPrint.set(a.id, [a.x, a.y]);
        const side = this.prints.length % 2 ? 0.4 : -0.4;
        this.prints.push({ x: a.x + Math.sin(a.dir) * side, y: a.y + Math.cos(a.dir) * side, s: wide, r: a.dir - Math.PI / 2 });
      }
      if (this.prints.length > 2600) this.prints.splice(0, this.prints.length - 2600);
    }
    this.prints.forEach((p, i) => {
      if (!visible(p.x, p.y)) return;
      const fade = smooth(0.08, 0.4, w.snowAt(p.x, p.y));
      if (fade > 0) this.flat.add(p.x, p.y, 0, B.print, p.s, p.s * 0.75, 0.5, 0.5, p.r, 0, 0, 0.02, [0.27, 0.35, 0.52], 0.85 * fade * sat((i + 2600 - this.prints.length) / 500));
    });
  }

  /** I giovani si riconoscono perché sono più piccoli. */
  private growth(a: Animal & { kind: Beast }): number {
    const v = VERT[a.kind];
    if (a.age < v.wean) return 0.25 + 0.35 * (a.age / v.wean);
    if (v.bird) return 1;
    return v.wean ? 0.62 + 0.38 * sat((a.age - v.wean) / (v.adult - v.wean)) : 0.4 + 0.6 * sat(a.age / v.adult);
  }

  /** Disegna un vertebrato nella posa che ha adesso. `k` è la grandezza rispetto alla specie. */
  private figure(b: Batch, m: Moto, x: number, y: number, z: number, k: number, alpha: number): void {
    const kind = m.a.kind as Beast;
    const size = SIZE[kind] * k;
    const t = this.tone ?? WHITE;
    const speck = SPECK[kind];
    const px = this.lens ? this.cam.zoom : this.px;
    if (speck && px * size < 11 && m.pose[C.dead] < 0.01) {
      // Pochi pixel in tutto: nessuno vedrebbe le zampe, e sono centinaia.
      b.add(x, y, z, speck, size * (m.yaw < 0 ? -1 : 1), size, 0.5, 0.12, 0, 0, 0, 0, t, alpha);
      return;
    }
    if (this.furs.pronta(kind)) return this.fur(b, m, x, y, z, k, alpha);
    // I palchi cadono in autunno e ricrescono in primavera.
    const antlers = kind === 'capriolo' && !m.a.female && mature(m.a) && this.season < 3;
    const up = kind === 'marmotta' && m.go < 0.2 && (m.act === 'sentinella' || m.act === 'allerta' || (m.act === 'niente' && m.a.state === 'esplora')) && m.pose[C.dead] < 0.01;
    this.knit(b, () => drawFigure(this.mesh, m, { x, y, z, size, tint: t, alpha, fine: px * size > 55, antlers }, k, up));
  }

  /** Quanta acqua c'è in un punto, dal pelo al fondo. Sul ghiaccio si cammina. */
  private profondo(x: number, y: number): number {
    const { rl } = this.paesaggio;
    const { w } = rl;
    const k = w.cell(x, y);
    const lago = rl.sopra(x, y) - rl.z(x, y);
    // Il torrente è dipinto sul suo letto: la profondità si ricava dalla distanza dalla sponda.
    const d = lago > 0.02 ? lago : w.pond[k] > 1 ? 2.3 * sat((w.brims[w.acqua.run[k]] - w.acqua.stream[k] + 0.1) / 2.2) : 0;
    return d > 0 ? d * (1 - smooth(0.4, 0.7, w.snowAt(x, y))) : 0;
  }
  /** Lo stesso animale in tre dimensioni, con la pelliccia. */
  private fur(b: Batch, m: Moto, x: number, y: number, z: number, k: number, alpha: number): void {
    const { a } = m;
    const kind = a.kind as Beast;
    const size = SIZE[kind] * k;
    const px = this.lens ? this.cam.zoom : this.px;
    const altro = haForma(kind);
    const body = (m.corpo ??= altro ? new Vivente(kind, m) : new Corpo3D(kind, m));
    const young = VERT[kind].adult ? sat(1 - a.age / VERT[kind].adult) : 0;
    const upright = kind === 'marmotta' && m.go < 0.2 && (m.act === 'sentinella' || m.act === 'allerta' || (m.act === 'niente' && a.state === 'esplora')) && m.pose[C.dead] < 0.01;
    const wish = { dir: m.dir ?? a.dir, ritta: upright, unita: altro ? (kind === 'vipera' || kind === 'biscia' ? (kind === 'vipera' ? 7.6 : 9.8) * TAGLIA[kind] * k : size * forma(kind).lungo) : unita(kind, size), testa: 1 + 0.28 * young };
    // Nell'acqua bassa si cammina sul fondo; dove non si tocca si nuota, con la schiena e la testa fuori.
    const alta = this.lens || z > 0.6 || kind === 'biscia' ? 0 : body instanceof Vivente ? size * (kind === 'cicogna' ? 0.24 : 0.045) : body.H * wish.unita * 0.84;
    const giu = alta ? Math.min(alta, this.profondo(x, y)) : 0;
    if (body instanceof Vivente) {
      // Il picchio sta aggrappato al tronco, girato verso il legno.
      body.tronco = kind === 'picchio' && !a.moving && z > 3 && !this.lens && m.pose[C.dead] < 0.1;
      if (kind === 'biscia') {
        const d = z > 0.1 && !this.lens ? this.paesaggio.rl.w.fauna.den(a.target) : undefined;
        const albero = d?.tree ? this.paesaggio.rl.w.tree(d.tree) : undefined;
        if (d && albero) body.fusto = { ...this.paesaggio.alberi.fusto(albero, z), verso: Math.PI / 2 - Math.sin(d.id * 2.3) * 1.1 };
        else if (z <= 0.1 || this.lens) body.fusto = null;
      }
      // Rettili stesi sul pendio, uccelli quasi dritti sulle zampe.
      const posato = this.lens || body.tronco || z > 0.6 ? 0 : kind === 'biscia' || kind === 'vipera' || kind === 'lucertola' ? 1 : 0.3 + 0.7 * sat(m.pose[C.dead]);
      const [gx, gy] = posato ? this.paesaggio.rl.pendio(x, y) : [0, 0];
      const q = 1 - Math.exp(-this.dt * 8);
      body.suolo[0] += (gx * posato - body.suolo[0]) * q;
      body.suolo[1] += (-gy * posato - body.suolo[1]) * q;
      if (body.tronco) wish.dir = (a.id % 2 ? Math.PI + 0.45 : -0.45) + this.cam.giro;
    } else if (!this.lens) {
      // Le zampe poggiano sul terreno vero.
      const u = wish.unita;
      const { rl } = this.paesaggio;
      const { scala } = m;
      body.piega = scala?.piega ?? null;
      body.terreno = scala ? (px, py) => scala.corteccia(px * u, -py * u) / u : z < 0.6 ? (px, py) => (rl.sopra(px * u, -py * u) - (giu ? Math.min(alta, this.profondo(px * u, -py * u)) : 0)) / u : null;
      body.acqua = giu ? (px, py) => Math.min(alta, this.profondo(px * u, -py * u)) / u : null;
    }
    // Di chi è piccolo sullo schermo basta una posa ogni quattro fotogrammi: nessuno vede la differenza.
    const nuova = !m.ossa || px * size > (this.aTurno ? 60 : 34) || (this.frame + a.id) % (this.aTurno && px * size < 24 ? 8 : 4) === 0;
    m.attesa += this.dt;
    if (nuova) {
      if (m.scala && !this.lens) body.avanza(m.scala.vx, m.scala.vy, m.attesa, wish);
      else body.avanza(x, y, m.attesa, wish);
      m.attesa = 0;
    }
    const io = a.id === this.occhio && !!this.paesaggio.occhi;
    if (a.state === 'beve' && !this.lens && m.act === 'beve') {
      // Dove la lingua o il becco toccano l'acqua nascono piccoli cerchi, uno a ogni sorso.
      const [mx, my] = [x + body.muso[0] * wish.unita, y - body.muso[1] * wish.unita];
      if (this.profondo(mx, my) > 0.02) for (let i = 0; i < 3; i++) {
        const t = (this.tempo * 0.75 + a.id * 0.37 + i / 3) % 1;
        const s = size * (0.05 + 0.5 * t);
        this.flat.add(mx, my, 0.03, S.ring, s, s * PERSP, 0.5, 0.5, 0, 0, 0, 0, WHITE, 0.55 * (1 - t) * alpha);
      }
    }
    if (io) {
      const nel = ([nx, ny, nz]: readonly number[]): { x: number; y: number; z: number } => ({ x: x + nx * wish.unita, y: y - ny * wish.unita, z: z + nz * wish.unita + this.paesaggio.rl.sopra(x, y) - giu });
      this.nelMuso = { id: a.id, ...nel(body.muso) };
      this.fronte = body.fronte ? nel(body.fronte) : null;
    }
    // Fuori dallo schermo il corpo si muove, ma non si disegna.
    const [sx, sy] = this.toScreen(x, y, z);
    const edge = size * px * 0.75;
    if (!io) if (sx < -edge || sx > this.width + edge || sy < -edge || sy > this.height + edge * 1.4) return;
    const antlers = kind === 'capriolo' ? !a.female && mature(a) && this.season < 3 : kind === 'cinghiale' ? !a.female && mature(a) : true;
    this.coats.push({
      px, sole: 1, gira: this.lens ? this.cam.giro : 0,
      kind, x, y, z: z + this.paesaggio.rl.sopra(x, y) - giu, pelo: giu > 0.08 ? this.paesaggio.rl.sopra(x, y) : undefined, unit: wish.unita, bones: nuova || !m.ossa ? (m.ossa = body.posa(wish)) : m.ossa, tint: this.tone ?? WHITE, alpha, lid: altro ? (m.act === 'dorme' || m.pose[C.dead] > 0.5 || (m.t * 0.27 + a.id * 0.37) % 1 < 0.04 ? 1 : 0) : sat(m.get(C.lid)), horns: antlers,
      ferite: a.ferite, specchio: m.specchio,
      stripe: kind === 'cinghiale' ? smooth(0.55, 0.35, a.age / VERT.cinghiale.adult) : 0, above: b === this.top, mio: io, glow: this.lens ? 0.5 : 0.28 * this.notte,
    });
    b.spans.push({ at: b.n, from: -1, to: -1, fur: this.coats.length - 1 });
    if (this.gelo > 0 && !this.lens && this.cam.zoom > 9 && size > 5 && !giu && m.pose[C.dead] < 0.1) {
      // Col freddo il fiato si vede: a sbuffi, più fitti in chi ha corso.
      const corsa = Math.max(m.go, 1 - a.breath);
      const soffia = Math.sin(m.t * (1.5 + 3.5 * corsa) + a.id * 1.7) > 0.45 ? 1 : 0;
      const [nx, ny, nz] = body.muso;
      const u = wish.unita;
      const verso = Math.atan2(-ny, nx);
      if (soffia) this.zolle.alza('fiato', 9 * this.dt * this.gelo, x + nx * u, y - ny * u, z + nz * u, 0.2, verso, 2.2, size / 12);
    }
    if (m.prey) {
      const [nx, ny, nz] = body instanceof Corpo3D ? body.bocca : body.muso;
      const { dx, su } = this;
      const [ox, oy, oz] = [nx * wish.unita, nz * wish.unita, -ny * wish.unita];
      const place: Placing = { x, y, z, ux: nx * dx.x - ny * dx.z < 0 ? -1 : 1, uy: 1, cx: 0, gy: 0, tint: WHITE, alpha, fine: true };
      if (altro && (z < 0.6 || a.state === 'imbecca i piccoli') && m.act === 'strappa' && m.prey.kind in VERT) {
        // I rapaci mangiano a terra: la preda sta sotto gli artigli e il becco scende a strapparla.
        const avanti = size * 0.2;
        const [tx, ty] = [x + Math.cos(wish.dir) * avanti, y + Math.sin(wish.dir) * avanti];
        if (this.pende(b, m.prey, tx, ty, z < 0.6 ? this.paesaggio.rl.sopra(tx, ty) : this.paesaggio.rl.sopra(x, y) + z + 0.3, -wish.dir, size, m.resta, alpha, true)) return;
      }
      if (this.pende(b, m.prey, x + ox, y + oz, z + oy + this.paesaggio.rl.sopra(x, y) - giu, Math.atan2(ny, nx), size, m.resta, alpha)) return;
      this.knit(b, () => carry(this.mesh, m.prey!, place, Math.abs(ox * dx.x + oy * dx.y + oz * dx.z), ox * su.x + oy * su.y + oz * su.z, size * 0.75, m.t));
    }
  }

  /** Una preda vera, inerte, di traverso tra i denti o tra gli artigli. Falso se di quella specie non c'è un corpo. */
  private pende(b: Batch, prey: Animal, x: number, y: number, z: number, verso: number, room: number, resta: number, alpha: number, terra = false): boolean {
    // Di traverso, ma non del tutto: di fianco si riconosce ancora chi era.
    const storta = 1.05;
    const kind = prey.kind as Beast;
    const carico = materia(prey.kind);
    if ((prey.kind as string) === 'carne' || carico) {
      if (!this.furs.pronta(prey.kind)) return false;
      const u = carico ? room * (prey.kind === ('rami' as Kind) ? 1.05 : 0.8) : Math.min(unita('lupo', SIZE.lupo), room * 0.9);
      this.coats.push({ px: this.px, sole: 1, gira: -(verso + Math.PI / 2), kind: prey.kind, x, y, z, unit: u * Math.sqrt(resta), bones: RIGIDO, tint: WHITE, alpha, lid: 0, horns: true, stripe: 0, above: b === this.top, glow: 0.28 * this.notte });
      b.spans.push({ at: b.n, from: -1, to: -1, fur: this.coats.length - 1 });
      return true;
    }
    // Rane, pesci e insetti hanno già il loro piccolo corpo.
    if (!(kind in VERT)) return this.minuto(b, prey.kind, x, y, z - this.paesaggio.rl.sopra(x, y), verso + 1.2, 0.8 * prey.genes.size * Math.sqrt(resta), prey.genes.hue, alpha, 0, 1, 0.8, false, false, undefined, '', 0);
    if (!this.furs.pronta(kind) || kind === 'biscia' || kind === 'vipera') return false;
    let o = this.inerti.get(kind);
    if (!o) {
      const m = new Moto(inBocca(kind));
      m.pose[C.dead] = 1;
      const altro = haForma(kind);
      const u = altro ? SIZE[kind] * forma(kind).lungo : unita(kind, SIZE[kind]);
      const corpo = altro ? new Vivente(kind, m) : new Corpo3D(kind, m);
      const w = { dir: 0, ritta: false, unita: u, testa: 1 };
      corpo.avanza(0, 0, 0.1, w);
      this.inerti.set(kind, (o = { u, bones: corpo.posa(w).slice() }));
    }
    const s = Math.min(SIZE[kind] * prey.genes.size * (prey.id ? this.growth(prey as Animal & { kind: Beast }) : 1), room * 0.75);
    const k = (s / SIZE[kind]) * resta;
    this.coats.push({
      px: this.px, sole: 1, gira: -(verso + storta), kind, x, y, z: z - s * (terra ? 0 : 0.09), unit: o.u * k, bones: o.bones, tint: WHITE, alpha, lid: 1, horns: true, stripe: 0, above: b === this.top, glow: 0.28 * this.notte, ferite: (prey as { piccolo?: boolean }).piccolo ? 0 : 0.35,
    });
    b.spans.push({ at: b.n, from: -1, to: -1, fur: this.coats.length - 1 });
    return true;
  }

  /**
   * Prima di disegnare: chi è in vista, quanto va scostato perché nessuno entri in un tronco o in un altro,
   * e quali alberi devono farsi da parte perché coprono qualcuno.
   */
  private crowd(w: World, k: number, visible: (x: number, y: number, m?: number) => boolean): void {
    this.bodies.clear();
    const list: Sagoma[] = [];
    const fish: Sagoma[] = [];
    if (this.cam.zoom > 2.5) {
      for (const a of w.animals) {
        const beast = isBeast(a);
        if ((!beast && !isFish(a.kind)) || hidden(a) || (beast && a.age < VERT[a.kind].wean)) continue;
        const x = mix(a.px, a.x, k);
        const y = mix(a.py, a.y, k);
        if (!visible(x, y, 12)) continue;
        if (!solid(a)) {
          const s = lieve(a, x, y, a.dir);
          if (!s) continue;
          if (!beast) fish.push(s);
          else if (a.z < 0.6) list.push(s);
          else if (a.moving && a.z < 14) unclip(w, [s], [], 0.62);
          else continue;
          this.bodies.set(a.id, s);
          continue;
        }
        const s = outline(a, x, y, a.dir);
        list.push(s);
        this.bodies.set(a.id, s);
      }
      // Anche una carcassa intera occupa il suo posto.
      const still = w.corpses.filter((c) => c.full && c.meat > 0.4 * c.full && visible(c.x, c.y, 12) && solid({ kind: c.kind, z: 0 } as Animal));
      unclip(w, list, still.map((c) => outline({ id: -1, kind: c.kind, age: 1e4, genes: { size: 1 } } as Animal, c.x, c.y, c.dir)), 1, (x, y, f) => this.paesaggio.alberi.massiVicino(x, y, f));
      if (this.cam.zoom > 5) unclip(w, fish);
    }
    const hide = new Map<number, number>();
    const { rl, alto } = this.paesaggio;
    const [qx, qy] = this.davanti(0, 0, 1);
    const sale = Math.tan(Math.max(0.08, alto));
    const look = (x: number, y: number, z: number, full: boolean): void => {
      // Tra chi si guarda e la telecamera: le chiome che il raggio attraversa si fanno da parte.
      const fino = Math.min(110, 60 / sale);
      const base = rl.sopra(x, y) + z;
      w.treesNear(x + (qx * fino) / 2, y + (qy * fino) / 2, fino / 2 + 20, (t) => {
        if (t.state === 'tronco') return;
        const [ax, ay] = [t.x - x, t.y - y];
        const via = ax * qx + ay * qy;
        const h = ALBERO * t.s;
        // Un abete copre anche chi ha il tronco appena dietro: le fronde basse gli arrivano davanti.
        if (via <= (t.sp === 2 ? -h * 0.16 : 0.5)) return;
        const lato = Math.abs(ax * qy - ay * qx);
        const wide = h * (t.sp === 2 ? 0.26 : t.sp === 3 ? 0.36 : 0.38);
        if (lato > wide + 5) return;
        const su = base + via * sale - rl.z(t.x, t.y);
        const v = smooth(wide + 5, wide - 1, lato) * smooth(h + 6, h - 4, su);
        if (v > 0) hide.set(t.id, Math.max(hide.get(t.id) ?? 0, v * (full ? 1 : 0.72)));
      });
    };
    const near = smooth(4, 8, this.cam.zoom);
    if (near > 0) for (const s of list) if (this.visible(s.x, s.y) && this.px > 6) look(s.x, s.y, 0, false);
    // Il centro della scena resta sempre libero.
    if (this.cam.zoom > 8 && !this.selected) look(this.cam.x, this.cam.y, 0, true);
    const chosen = this.selected ? w.animal(this.selected) : undefined;
    const casa = chosen?.home ? w.fauna.den(chosen.home) : undefined;
    this.paesaggio.alberi.tenuto = casa?.tree && (casa.kind === 'pettirosso' || !APERTI.has(casa.kind)) && Math.hypot(chosen!.x - casa.x, chosen!.y - casa.y) < 4 && Math.abs(chosen!.z - casa.z) < 6 ? casa.tree : 0;
    const { scalati } = this.paesaggio.alberi;
    scalati.clear();
    for (const m of this.moti.values()) if (m.scala) scalati.add(m.scala.tree);
    // Chi si segue si vede anche tra le fronde: resta solo il legno.
    const sopra = chosen && this.moti.get(chosen.id)?.scala;
    if (sopra && this.cam.zoom > 2.5) hide.set(sopra.tree, 1);
    if (chosen && this.cam.zoom > 2.5) look(mix(chosen.px, chosen.x, k), mix(chosen.py, chosen.y, k), mix(chosen.pz, chosen.z, k), true);
    // Si schiariscono e tornano pieni con calma, mai di scatto.
    const e = 1 - Math.exp(-this.vero * 4);
    for (const id of hide.keys()) if (!this.veils.has(id)) this.veils.set(id, [0]);
    for (const [id, v] of this.veils) {
      const goal = (hide.get(id) ?? 0) * ((hide.get(id) ?? 0) > 0.73 ? 1 : near);
      v[0] += (goal - v[0]) * e;
      if (v[0] < 0.004 && !goal) this.veils.delete(id);
    }
  }

  /** Dove sta chi ha il muso su un altro corpo: davanti al punto più vicino della schiena, alla distanza a cui i denti toccano il pelo. */
  private addosso(m: Moto, size: number, x: number, y: number, cx: number, cy: number, dir: number, s: number, largo: number): [number, number, number] {
    const [ux, uy] = [Math.cos(dir), Math.sin(dir)];
    const lungo = Math.max(-0.24 * s, Math.min(0.24 * s, (x - cx) * ux + (y - cy) * uy));
    const [px, py] = [cx + ux * lungo, cy + uy * lungo];
    const h = Math.atan2(y - py, x - px);
    const kind = m.a.kind as Beast;
    const c = m.corpo;
    const u = c instanceof Corpo3D ? unita(kind, size) : c ? size * forma(kind).lungo : 0;
    const muso = c ? Math.min(0.5 * size, Math.max(0.12 * size, Math.hypot(c.muso[0], c.muso[1]) * u)) : 0.36 * size;
    const d = muso + largo * s;
    return [px + Math.cos(h) * d, py + Math.sin(h) * d, h + Math.PI];
  }

  private beast(w: World, a: Animal & { kind: Beast }, k: number, visible: (x: number, y: number, m?: number) => boolean): void {
    // Il proprio corpo non si vede, tranne il muso quando si china a bere.
    const mio = a.id === this.occhio && !!this.paesaggio.occhi;
    if (mio && !(this.china && this.posato)) return;
    const v = VERT[a.kind];
    // I cicognini stanno sul nido, in vista e un po' stretti.
    const chick = a.age < v.wean;
    let x = mix(a.px, a.x, k) + (chick ? ((a.id % 5) - 2) * 1.2 : 0);
    let y = mix(a.py, a.y, k);
    let z = mix(a.pz, a.z, k);
    if (!visible(x, y, 14 + z) && !mio) return;
    // Nei nidi aperti si vede chi c'è; dentro una tana solo con gli occhi di chi ci sta.
    const nido = hidden(a) && this.px > 5 ? this.nelNido(w, a) : null;
    if (nido) [x, y, z] = nido;
    const stanza = !nido && this.stanza && a.home === this.stanza.id && hidden(a) ? this.stanza : null;
    if (stanza) {
      const { giro, w: largo, lungo } = stanza.d;
      if (SIZE[a.kind] * a.genes.size * this.growth(a) > largo * 2.6) return;
      const t = 0.3 + 0.45 * ((a.id * 0.618) % 1);
      const lato = (a.id % 2 ? 0.5 : -0.5) * largo;
      x = stanza.d.x + Math.cos(giro) * lungo * t - Math.sin(giro) * lato;
      y = stanza.d.y + Math.sin(giro) * lungo * t + Math.cos(giro) * lato;
      z = 0.12 * stanza.d.h;
      this.px = 60;
    }
    // Da dentro la testa ogni misura sullo schermo sarebbe smisurata: vale quella di chi sta a due passi.
    if (mio) this.px = 60;
    const vicino = this.px;
    const shut = hidden(a) && !nido && !stanza;
    let m = this.moti.get(a.id);
    const met = !!m;
    if (!m) {
      m = new Moto(a);
      m.seen = shut ? 0 : 1;
      this.moti.set(a.id, m);
    }
    m.stamp = this.frame;
    // Entra ed esce dalla tana in mezzo secondo, abbassandosi.
    m.seen = sat(m.seen + (shut ? -this.dt : this.dt) * 2.2);
    // Nel nido non si sta aggrappati: chi ne esce ricomincia dal suo lato del tronco.
    if (nido || stanza || m.seen <= 0) m.scala = null;
    if (m.seen <= 0) return void m.advance(x, y, z, this.dt, this.sim);
    const grown = this.growth(a);
    // Dall'alto un capriolo sarebbe un punto: come sulle carte dipinte, chi è lontano si disegna un po' più grande.
    const size = SIZE[a.kind] * a.genes.size * grown;

    // Chi veleggia sale e scende rispetto all'orizzonte, non al pendio che ha sotto.
    const scala = nido || stanza ? null : this.arrampica(w, a, m, x, y, z, size, met);
    // Sul tronco la strada si misura lungo la corteccia.
    if (scala) [m.x, m.y] = [x - scala.passo, y];
    const moved = m.advance(x, y, z, this.dt, this.sim, a.kind === 'aquila' ? this.paesaggio.rl.sopra(x, y) : 0);
    if (a.meals > m.meals) {
      if (!m.shot || m.shot === 'balzo') m.play('morso');
      m.meals = a.meals;
    }
    if (a.bocca) {
      m.prey = inBocca(a.bocca);
      m.preyT = 0.25;
      // Un boccone alla volta, quel che si tiene in bocca finisce.
      m.resta = a.pasto > 0 ? Math.min(1, 0.45 + a.pasto / 4) : 1;
    } else if (a.cargo > 0 && !m.prey && a.state === 'porta cibo ai piccoli') {
      m.prey = { kind: v.mass > 0.35 || a.kind === 'allocco' ? 'topo' : 'bruco', genes: a.genes } as Animal;
      m.preyT = 0.5;
    } else if (m.prey && !m.prey.id && a.cargo > 0) m.preyT = 0.5;
    think(m, a.kind, size, moved, this.dt, false);
    if ((nido || stanza) && m.act === 'niente') m.want[C.crouch] = 0.85;
    if (m.seen < 1) m.want[C.crouch] = Math.max(m.want[C.crouch], 0.8);
    if (scala) m.aggrappa();
    // L'ultimo salto sulla preda.
    if (m.act === 'insegue' && a.target && !m.shot && (a.kind === 'volpe' || a.kind === 'lupo') && m.since > 0.4) {
      const prey = w.animal(a.target);
      if (prey && Math.hypot(prey.x - a.x, prey.y - a.y) < size * 0.42) {
        m.play('balzo');
        m.since = -1.4;
      }
    }

    // Nessuno entra in un tronco o in un altro animale: chi ci finirebbe si disegna accanto.
    const aside = this.bodies.get(a.id);
    let tx = aside?.ox ?? 0;
    let ty = aside?.oy ?? 0;
    let tz = 0;
    m.dir = null;
    m.presa = null;
    if (m.act === 'strappa' && !m.prey) {
      let c: Corpse | undefined;
      let near = 16;
      for (const o of w.corpses) {
        const d = o.full && o.meat > 0 ? Math.hypot(o.x - a.x, o.y - a.y) : 99;
        if (d < near) {
          near = d;
          c = o;
        }
      }
      if (c) {
        const s = SIZE[c.kind as Beast];
        const p = this.addosso(m, size, x, y, c.x + (this.fallen.get(c)?.m?.ox ?? 0), c.y, c.dir, s, 0.075);
        [tx, ty, m.dir] = [p[0] - x, p[1] - y, p[2]];
        // Man mano che la si mangia il muso scende.
        m.presa = s * (0.03 + 0.085 * (c.meat / c.full));
      }
    } else if (m.act === 'azzanna' && a.target) {
      const p = w.animal(a.target);
      const o = p && this.moti.get(p.id);
      if (p && o && Math.hypot(o.x - x, o.y - y) < 18) {
        const s = SIZE[p.kind as Beast] * p.genes.size * this.growth(p as Animal & { kind: Beast });
        const q = this.addosso(m, size, x, y, o.x + o.ox, o.y + o.oy, p.dir, s, 0.06);
        [tx, ty, m.dir] = [q[0] - x, q[1] - y, q[2]];
        m.presa = s * (0.2 + 0.05 * ((a.id * 7) % 3)) * (1 - 0.55 * o.pose[C.lie]);
      }
    }
    const rival = a.rival ? w.animal(a.rival) : undefined;
    if (rival && (m.act === 'cozza' || m.act === 'pugni')) {
      // Muso contro muso: la distanza giusta la decide la grandezza, non la simulazione.
      const hare = a.kind === 'lepre';
      const gap = duel(m, this.tempo + Math.min(a.id, rival.id), hare);
      const side = a.id < rival.id ? -1 : 1;
      const reach = hare ? (this.furs.pronta(a.kind) ? 0.08 : 0) : a.kind === 'cinghiale' ? 0.43 : this.furs.pronta(a.kind) ? 0.47 : 0.39;
      tx = (a.x + rival.x) / 2 + side * size * (reach + gap) - x;
      ty = (a.y + rival.y) / 2 - side * 0.2 - y;
      if (Math.abs(tx) < size && Math.abs(ty) < size) {
        m.side = -side;
        m.dir = side < 0 ? 0 : Math.PI;
      }
      else tx = ty = 0;
    }
    const mate = a.partner && !a.female && m.act === 'accoppia' ? w.animal(a.partner) : undefined;
    const her = mate && this.moti.get(mate.id);
    if (mate && her && Math.hypot(mate.x - x, mate.y - y) < size && a.kind !== 'lucertola' && a.kind !== 'biscia' && a.kind !== 'vipera') {
      m.side = her.side;
      tx = mate.x - her.side * size * (v.bird ? 0.05 : 0.3) - x;
      ty = mate.y + 0.3 - y;
      if (this.furs.pronta(a.kind)) {
        // In tre dimensioni le sta dietro da qualunque parte sia girata.
        m.dir = mate.dir;
        const back = v.bird ? 0.08 : 0.3;
        tx = mate.x - Math.cos(mate.dir) * size * back - x;
        ty = mate.y - Math.sin(mate.dir) * size * back - y;
      }
      if (v.bird) tz = size * 0.3 + Math.abs(Math.sin(this.tempo * 5)) * size * 0.03;
    }
    if (scala) {
      tx = m.ox = scala.x - x;
      ty = m.oy = scala.y - y;
      tz = 0;
      m.dir = scala.dir;
    }
    const e = 1 - Math.exp(-this.dt * 8);
    m.ox += (tx - m.ox) * e;
    m.oy += (ty - m.oy) * e;
    m.climbTo += (tz - m.climbTo) * e;
    if (!met) {
      // Chi compare quando la telecamera arriva sta già facendo quello che fa.
      m.settle();
      m.go = a.moving ? 1 : 0;
      m.ox = tx;
      m.oy = ty;
    }
    x += m.ox;
    y += m.oy;
    z += m.climbTo;

    const alpha = smooth(0, 1, m.seen);
    // Dall'alto un capriolo sarebbe un punto: come sulle carte dipinte, chi è lontano si disegna un po' più grande.
    const k2 = (1 + 0.75 * (1 - smooth(1.6, 5.5, this.px))) * a.genes.size * grown * (0.8 + 0.2 * alpha);
    const leap = Math.max(0, m.get(C.dz)) * size;
    const bagnato = z < 0.6 && !v.bird ? this.profondo(x, y) : 0;
    // Chi esce dall'acqua, o si ritrova il pelo zuppo quando spiove, se la scrolla di dosso.
    if (bagnato > 0.5 || (this.pioggia > 0.3 && !shut)) m.zuppo = Math.min(1, m.zuppo + this.dt * (bagnato > 0.5 ? 1 : 0.08));
    else if (m.zuppo > 0.6 && !a.moving && !m.shot && m.pose[C.lie] < 0.2 && m.act !== 'azzanna' && m.act !== 'dimena') {
      m.play('scrollata');
      m.zuppo = 0;
    }
    if (this.cam.zoom > 7 && !this.lens && !shut && z < 0.6) this.solleva(w, m, x, y, size);
    if (bagnato > 0.3) for (let i = 0; i < 2; i++) {
      // Chi entra in acqua la muove: cerchi che si allargano, più fitti se avanza.
      const t = (this.tempo * (a.moving ? 0.9 : 0.35) + a.id * 0.37 + i * 0.5) % 1;
      const s = size * (0.5 + 0.9 * t);
      this.flat.add(x - Math.cos(a.dir) * size * 0.25 * t, y - Math.sin(a.dir) * size * 0.25 * t, 0, S.ring, s, s * PERSP, 0.5, 0.5, 0, 0, 0, 0, WHITE, 0.4 * (1 - t) * alpha);
    }
    else this.flat.add(x + z * 0.25, y, 0, S.shadow, size * 0.85, size * 0.3, 0.5, 0.5, 0, 0, 0, 0, BLACK, (0.5 * alpha) / (1 + z * 0.05 + leap * 0.12));
    if (a.id === this.selected) {
      const s = size * 1.25 + Math.sin(this.tempo * 3) * 0.2;
      this.top.add(x, y, z + size * (a.kind === 'cinciallegra' ? 0.2 : 0.35), S.ring, s, s, 0.5, 0.5, 0, 0, 0, 1, [0.68, 0.14, 0.08], this.cerchio(10, 0));
    }
    if (!a.moving && z > 3 && a.kind === 'picchio') m.side = a.id % 2 ? -1 : 1;
    this.coat(a);
    this.px = vicino;
    if (!a.moving && z > 3 && a.kind === 'picchio') [x, y] = this.davanti(x, y, 1.5);
    this.figure(this.mid, m, x, y, z, k2, alpha);
    this.tone = null;
    const now = this.tempo;
    if (a.state.startsWith('canta') && !a.moving && this.cam.zoom > 8) {
      // Il canto, scritto sul rigo: chi ha imparato un altro dialetto ha note di un altro colore.
      for (let i = 0; i < 2; i++) {
        const t = (now * 0.4 + a.id * 0.37 + i * 0.5) % 1;
        this.aria.add(x + 1.6 + t * 2.4, y, z + size * 0.7 + t * 2.6 + Math.sin(now * 3 + i) * 0.3, N.song, 1.5, 1.5, 0.5, 0.5, Math.sin(now * 2 + i) * 0.2, 0, 0, 0.3, hsl(a.song * 0.85, 0.9, 1.4), Math.sin(t * Math.PI) * 0.9);
      }
    }
  }

  /** Lo scoiattolo sale e scende con le unghie nella corteccia: qui si decide su quale tronco e da che lato. */
  private arrampica(w: World, a: Animal, m: Moto, x: number, y: number, z: number, size: number, met: boolean): Scalata | null {
    if (a.kind !== 'scoiattolo') return null;
    const { alberi, rl } = this.paesaggio;
    let s = m.scala;
    let t = z > 0.02 && m.pose[C.dead] < 0.1 ? (s ? w.tree(s.tree) : undefined) : undefined;
    if (t && (t.state === 'tronco' || Math.hypot(t.x - x, t.y - y) > 6)) t = undefined;
    if (!t && z > 0.02 && m.pose[C.dead] < 0.1) {
      let vicino = 5;
      w.treesNear(x, y, 5, (o, d) => {
        if (d >= vicino || !w.sturdy(o)) return;
        vicino = d;
        t = o;
      });
    }
    if (s && (!t || t.id !== s.tree)) {
      if (m.corpo instanceof Corpo3D) m.corpo.trasloca(s.vx, s.vy, s.x, s.y, s.girato);
      s = m.scala = null;
    }
    if (!t) return null;
    const [px, py] = s ? [s.x, s.y] : [x + m.ox, y + m.oy];
    const f = alberi.fusto(t, z + rl.sopra(px, py) - rl.z(t.x, t.y));
    // Chi torna a casa sale dalla parte del nido, gli altri dove si vedono.
    const den = a.home ? w.fauna.den(a.home) : undefined;
    const casa = den?.tree === t.id && (hidden(a) || a.state === 'torna al nido' || a.state === 'porta materiale a casa');
    const meta = casa ? Math.PI / 2 - Math.sin(den!.id * 2.3) * 1.1 : Math.atan2(-this.verso.z, -this.verso.x) + (a.id % 2 ? 0.8 : -0.8);
    s ??= m.scala = new Scalata(t.id, f, px, py, size * 0.34, meta, !met || z > size);
    s.avanza(f, z, meta, drift(a.id, m.t * 0.12), this.dt);
    return s;
  }

  /** Un vertebrato dentro una lente: dorme, cova, allatta. */
  private guest(a: Animal, x: number, y: number, z: number, f: number, k: number): void {
    let m = this.inside.get(a.id);
    const met = !!m;
    if (!m) {
      m = new Moto(a);
      this.inside.set(a.id, m);
    }
    const kind = a.kind as Beast;
    m.stamp = this.frame;
    m.side = f;
    m.yaw = f;
    m.dir = f > 0 ? 0.35 : Math.PI - 0.35;
    m.t += this.dt;
    m.since += this.dt;
    think(m, kind, SIZE[kind] * k, 0, this.dt, true);
    const suckles = a.age < VERT[kind].wean && !VERT[kind].bird && a.energy < 0.95 && a.age > 6;
    if (a.state === 'allatta') {
      // La madre volta la testa verso i piccoli e li lecca.
      m.want[C.lid] = 0;
      m.want[C.neck] = -0.35 + Math.sin(m.t * 0.7) * 0.15;
      m.quick[C.head] = Math.sin(m.t * 5) * 0.08;
    } else if (suckles) {
      // Spingono col muso, uno sull'altro.
      m.want[C.lie] = 0.75;
      m.want[C.neck] = 0.1;
      m.quick[C.neck] = Math.pow(Math.max(0, Math.sin(m.t * 3.4 + a.id)), 3) * 0.22;
      m.quick[C.tail] = Math.sin(m.t * 11 + a.id) * 0.25;
    } else if (VERT[kind].bird && a.age < VERT[kind].wean) {
      // I nidiacei si allungano a turno verso chi arriva col cibo.
      m.act = Math.sin(m.t * 0.9 + a.id * 2) > 0.2 ? 'canta' : 'dorme';
    }
    const e = this.dt * 6;
    for (let i = 0; i < m.pose.length; i++) m.pose[i] += (m.want[i] - m.pose[i]) * (met ? Math.min(1, e) : 1);
    m.pose[C.air] = 0;
    this.coat(a);
    this.lens = true;
    this.figure(this.top, m, x, y, z, k, 1);
    this.lens = false;
    this.tone = null;
  }

  /** Dentro nidi, tane e rifugi: tutti se richiesto, altrimenti solo quello di chi stai seguendo. */
  private shelters(w: World, now: number, visible: (x: number, y: number, m?: number) => boolean): void {
    this.lenses = [];
    const zoom = this.cam.zoom;
    const chosen = this.selected ? w.animal(this.selected) : undefined;
    if (!this.xray && !(chosen && hidden(chosen))) return;
    const from = this.top.n;
    this.fillLenses(w, now, visible, zoom, chosen);
    this.raddrizza();
    // Dentro le lenti si vede bene anche di notte.
    for (let i = from; i < this.top.n; i++) this.top.data[i * STRIDE + 11] = Math.max(0.5, this.top.data[i * STRIDE + 11]);
  }

  /** Il contenuto di una lente è disposto di fronte: qui si gira verso chi guarda, sul piano dello schermo. */
  private raddrizza(): void {
    const p = this.perno;
    this.perno = null;
    if (!p) return;
    const { dx, su } = this;
    const { rl } = this.paesaggio;
    const terra = rl.sopra(p.x, p.y);
    const sposta = (x: number, z: number): [number, number, number] => {
      const [a, b] = [x - p.x, z - p.z];
      return [p.x + dx.x * a + su.x * b, p.y + dx.z * a + su.z * b, p.z + dx.y * a + su.y * b + terra];
    };
    const d = this.top.data;
    for (let i = p.da * STRIDE; i < this.top.n * STRIDE; i += STRIDE) {
      const [x, y, z] = sposta(d[i], d[i + 2]);
      d[i] = x;
      d[i + 1] = y;
      d[i + 2] = z - rl.sopra(x, y);
    }
    for (let i = p.corpi; i < this.coats.length; i++) {
      const c = this.coats[i];
      [c.x, c.y, c.z] = sposta(c.x, c.z - rl.sopra(c.x, c.y));
    }
  }

  private fillLenses(w: World, now: number, visible: (x: number, y: number, m?: number) => boolean, zoom: number, chosen: Animal | undefined): void {
    const open = (x: number, y: number, z: number, r: number, ids: number[], nest = 0): void => {
      this.raddrizza();
      this.top.add(x, y, z, B.lens, r * 2.1, r * 2.1, 0.5, 0.5, 0, 0, 0, 0.55, WHITE, 1);
      const [sx, sy] = this.toScreen(x, y, z);
      this.lenses.push({ x: sx, y: sy, r: r * this.scala(x, y), ids, nest });
      if (chosen && ids.includes(chosen.id)) this.top.add(x, y, z, S.ring, r * 2.35, r * 2.35, 0.5, 0.5, 0, 0, 0, 1, [0.68, 0.14, 0.08], 0.6);
      this.perno = { x, y, z, da: this.top.n, corpi: this.coats.length };
    };
    const guests = new Map<number, Animal[]>();
    const roosts = new Map<string, Animal[]>();
    for (const a of w.animals) {
      if (!hidden(a) || !(this.xray || a === chosen || (chosen && isBeast(chosen) && a.home === chosen.home))) continue;
      if (a.kind === 'pipistrello') {
        // Una lente sola per tutta la colonia.
        const s = w.site(a.x, a.y, 5);
        const key = s ? `${s.x}` : `${a.id}`;
        const list = roosts.get(key);
        if (list) list.push(a);
        else roosts.set(key, [a]);
      } else if (a.home && w.fauna.den(a.home)) {
        const list = guests.get(a.home);
        if (list) list.push(a);
        else guests.set(a.home, [a]);
      } else if ((a.kind === 'bruco' || a.kind === 'ragno') && visible(a.x, a.y) && (zoom > 7 || a === chosen)) {
        const r = Math.max(1.5, 15 / zoom);
        open(a.x, a.y, 1.4, r, [a.id]);
        this.body(this.top, a.kind, a.x, a.y, 1.4, 0.4, r * (a.kind === 'bruco' ? 0.85 : 0.8), a.genes.hue, 1, now * 0.15, a.id, a.load, false, a.female);
      }
    }
    for (const list of roosts.values()) {
      const s = w.site(list[0].x, list[0].y, 5) ?? list[0];
      const r = Math.max(6.5, 27 / zoom);
      if (!visible(s.x, s.y, r + 10)) continue;
      // In alto, per non coprire chi dorme sul pavimento della stessa grotta.
      const z = r * 1.9 + 3;
      open(s.x, s.y, z, r, list.map((a) => a.id));
      const cols = Math.min(9, Math.ceil(Math.sqrt(list.length * 1.8)));
      const k = Math.min(1.25, 4 / cols) * (r / 6.5);
      list.forEach((a, i) => {
        const row = Math.floor(i / cols);
        const px = s.x + ((i % cols) - (Math.min(cols, list.length - row * cols) - 1) / 2) * ((r * 1.5) / cols) + Math.sin(a.id) * 0.1 * r * 0.5;
        this.guest(a, px, s.y, z + r * 0.45 - row * 2.5 * k, a.id % 2 ? 1 : -1, k * dependentSize(a));
      });
    }
    for (const [home, list] of guests) {
      const d = w.fauna.den(home)!;
      const s = SIZE[d.kind];
      const r = Math.max(s * 0.72, 23 / zoom);
      if (!visible(d.x, d.y, r + d.z + 6)) continue;
      const z = d.z + (d.z ? 0 : r * 0.6);
      open(d.x, d.y, z, r, list.map((a) => a.id));
      const k = r / (s * 0.72);
      list.sort((a, b) => b.age - a.age);
      const kids = list.filter((a) => a.kind === 'uovo' || (isBeast(a) && a.age < VERT[a.kind].wean));
      const grown = list.filter((a) => !kids.includes(a));
      grown.forEach((a, i) => this.guest(a, d.x + (i - (grown.length - 1) / 2) * s * 0.4 * k, d.y, z - s * 0.3 * k + (VERT[d.kind].bird ? 0 : 0.1), i % 2 ? -1 : 1, k * (grown.length > 1 ? 0.68 : 0.86)));
      const eggs = kids.find((a) => a.kind === 'uovo');
      const cuckoo = eggs && kids.find((a) => a.of === 'cuculo' && a !== eggs);
      if (cuckoo) this.top.add(d.x, d.y, z - s * 0.2 * k, B.egg, s * 0.32 * k, s * 0.35 * k, 0.5, 0.2, 0.2, 0, 0, 0.3, shell(cuckoo), 1);
      const n = eggs ? eggs.clutch : kids.length;
      for (let i = 0; i < n; i++) {
        const px = d.x + (i - (n - 1) / 2) * Math.min(0.34, 1.05 / n) * s * k;
        const pz = z - s * 0.42 * k + Math.abs(i - (n - 1) / 2) * 0.05 * s * k;
        if (eggs) this.top.add(px, d.y, pz, B.egg, s * 0.24 * k, s * 0.26 * k, 0.5, 0.2, this.rock(eggs, i), 0, 0, 0.3, shell(eggs), 1);
        else this.guest(kids[i], px, d.y, pz, i % 2 ? 1 : -1, k * (0.24 + 0.2 * sat(kids[i].age / VERT[d.kind].wean)));
      }
    }
    this.raddrizza();
    if (!this.xray) return;
    if (zoom > 4) {
      // Sotto terra: i fili dei funghi portano zucchero dagli alberi grandi ai piccoli della stessa specie.
      for (const t of w.trees) {
        if (t.state !== 'vivo' || t.s > 0.5 || !visible(t.x, t.y, 10)) continue;
        const m = w.mentor(t);
        if (!m) continue;
        const d = Math.hypot(m.x - t.x, m.y - t.y);
        const n = Math.ceil(d / 0.8);
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          const bend = Math.sin(k * Math.PI) * Math.sin(t.id) * 3;
          const lit = Math.max(0, Math.sin((k + now * 0.35 + t.id) * TAU));
          this.top.add(mix(m.x, t.x, k) + bend, mix(m.y, t.y, k) + bend * 0.5, 0.1, S.mote, 0.7 + lit * 0.7, 0.7 + lit * 0.7, 0.5, 0.5, 0, 0, 0, 0.7, mix3([0.86, 0.78, 0.6], [1, 0.86, 0.3], lit), 0.5 + 0.5 * lit);
        }
      }
    }
    for (const n of w.nests) {
      const hive = n.type === 'alveare';
      const r = Math.max(hive ? 3.3 : 2.4, 21 / zoom);
      if (!visible(n.x, n.y, 12)) continue;
      const z = hive ? 3.2 : 1.6;
      const k = r / (hive ? 3.3 : 2.4);
      open(n.x, n.y, z, r, [], n.id);
      // D'inverno le api formano il glomere: strette attorno alla regina, tremano per scaldarsi.
      const cold = w.actAt(n.x, n.y) < 0.3;
      const count = Math.min(26, Math.max(3, Math.round(n.workers * 0.7)));
      const kind = hive ? 'ape' : 'formica';
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + (cold ? 0 : now * 0.05);
        const d = Math.sqrt((i + 1.5) / 27) * r * (cold ? 0.62 : 0.8);
        const shiver = cold && hive ? Math.sin(now * 38 + i * 5) * 0.03 * k : 0;
        this.body(this.top, kind, n.x + Math.cos(a) * d + shiver, n.y, z + Math.sin(a) * d, a + (cold ? Math.PI : 1.3), (cold ? 0.82 : 0.7) * k, 0, 1, now, i, 0, false);
      }
      if (n.queen) {
        if (hive) this.body(this.top, 'regina', n.x, n.y, z, 0.9, 0.9 * k, 0, 1, now, 1, 0, false, true);
        else this.body(this.top, 'formica', n.x, n.y, z, 0.9, 1.6 * k, 0, 1, now, 1, 0, false, true);
      }
    }
  }

  // ---------------------------------------------------------------- disegnare

  private bind(unit: number, tex: WebGLTexture): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
  }
  private tessera(t: THREE.Texture): WebGLTexture {
    return (this.paesaggio.r.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture;
  }

  /** Passa a un programma la luce del paesaggio e il suo terreno. Il programma dev'essere quello in uso. */
  private illumina({ u }: Programma): void {
    const { gl } = this;
    const { luce } = this.paesaggio;
    for (const nome in u) {
      const v = luce.u[nome.replace('[0]', '')]?.value as unknown;
      if (v === undefined) continue;
      const dove = u[nome];
      if (typeof v === 'number') gl.uniform1f(dove, v);
      else if (v instanceof THREE.Vector2) gl.uniform2f(dove, v.x, v.y);
      else if (v instanceof THREE.Vector3) gl.uniform3f(dove, v.x, v.y, v.z);
      else if (v instanceof THREE.Vector4) gl.uniform4f(dove, v.x, v.y, v.z, v.w);
      else if (v instanceof THREE.Color) gl.uniform3f(dove, v.r, v.g, v.b);
      else if (v instanceof THREE.Matrix4) gl.uniformMatrix4fv(dove, false, v.elements);
      else if (v instanceof Float32Array) gl.uniform1fv(dove, v);
      else gl.uniform1i(dove, POSTI[nome]);
    }
    if (u.uPelo) gl.uniform1i(u.uPelo, PELO);
  }

  private versa(b: Batch): void {
    const gl = this.gl;
    const size = b.n * STRIDE;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    if (size > this.capacity) this.capacity = Math.ceil(size * 1.4);
    gl.bufferData(gl.ARRAY_BUFFER, this.capacity * 4, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data, 0, size);
  }
  private maglia(s: Span): void {
    const gl = this.gl;
    gl.useProgram(this.skinned.p);
    gl.bindVertexArray(this.meshVao);
    gl.drawElements(gl.TRIANGLES, s.to - s.from, gl.UNSIGNED_INT, s.from * 4);
  }
  private modo(p: Programma, modo: number, pieno: boolean): void {
    const gl = this.gl;
    gl.useProgram(p.p);
    gl.uniform1f(p.u.uModo, modo);
    gl.uniform1f(p.u.uPieno, pieno ? 1 : 0);
  }

  /** Figure una sull'altra nell'ordine in cui sono state aggiunte, con le maglie e i corpi al loro posto. */
  private inOrdine(b: Batch, modo: number): void {
    if (!b.n && !b.spans.length) return;
    const gl = this.gl;
    this.versa(b);
    this.modo(this.skinned, modo, false);
    let from = 0;
    const plain = (to: number): void => {
      if (to <= from) return;
      this.modo(this.sprite, modo, false);
      gl.bindVertexArray(this.spriteVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
      for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, from * STRIDE * 4 + i * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
      from = to;
    };
    for (const s of b.spans) {
      plain(s.at);
      gl.enable(gl.BLEND);
      if (s.fur !== undefined) {
        this.furs.disegna(this.coats[s.fur]);
        this.velato(modo < 1.5);
      } else this.maglia(s);
    }
    plain(b.n);
  }
  /** Colori che si sommano al fondo, senza lasciare traccia nella profondità. */
  private velato(profondo: boolean): void {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (profondo) gl.enable(gl.DEPTH_TEST);
    else gl.disable(gl.DEPTH_TEST);
  }

  /** Animali, fiori e insetti, dentro la scena già dipinta e già profonda. */
  private vivi(): void {
    const { gl, mesh, paesaggio: q } = this;
    const { luce } = q;
    for (const n in POSTI) this.bind(POSTI[n], this.tessera(luce.u[n].value as THREE.Texture));
    this.bind(PELO, this.tessera(luce.carte.pelo));
    this.bind(0, this.atlasTex);
    this.bind(2, this.atlas2);
    this.bind(3, this.atlas3);
    gl.disable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    gl.colorMask(true, true, true, true);
    // Le maglie si caricano una volta sola e si disegnano a tratti.
    gl.bindVertexArray(this.meshVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshVerts);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data.subarray(0, mesh.verts * VERT_N), gl.STREAM_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index.subarray(0, mesh.count), gl.STREAM_DRAW);
    const { dx, su, verso } = this;
    for (const s of [this.skinned, this.sprite]) {
      gl.useProgram(s.p);
      this.illumina(s);
      gl.uniform1i(s.u.uAtlas, 0);
      gl.uniform1i(s.u.uAtlas2, 2);
      gl.uniform1i(s.u.uAtlas3, 3);
      gl.uniformMatrix4fv(s.u.uPV, false, q.pv.elements);
      gl.uniform3f(s.u.uDx, dx.x, dx.y, dx.z);
      gl.uniform3f(s.u.uSu, su.x, su.y, su.z);
      gl.uniform3f(s.u.uVerso, verso.x, verso.y, verso.z);
      gl.uniform2f(s.u.uScala, (2 * this.cam.zoom) / this.width, (2 * this.cam.zoom) / this.height);
      gl.uniform1f(s.u.uVento, 0.75 + this.pioggia * 0.9);
    }
    const sole = luce.u.uSole.value as THREE.Vector3;
    this.furs.prepara(q.pv.elements, [-verso.x, verso.z, -verso.y], [sole.x, -sole.z, sole.y], q.occhio.distanceTo(q.meta));

    this.velato(true);
    this.inOrdine(this.flat, 1);

    // Le figure in piedi scrivono la profondità e sfumano i bordi coi campioni: non serve metterle in fila.
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    this.modo(this.sprite, 0, true);
    if (this.arredi) {
      gl.bindVertexArray(this.arredi.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.arredi.n);
    }
    if (this.aTurno) for (const t of this.turni) {
      if (!t.b.n) continue;
      if (!t.pronto) {
        gl.bindBuffer(gl.ARRAY_BUFFER, t.dati);
        gl.bufferData(gl.ARRAY_BUFFER, t.b.data.subarray(0, t.b.n * STRIDE), gl.DYNAMIC_DRAW);
        t.pronto = true;
      }
      gl.bindVertexArray(t.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.b.n);
    }
    const { mid } = this;
    if (mid.n) {
      this.versa(mid);
      gl.bindVertexArray(this.spriteVao);
      for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, mid.n);
    }
    this.modo(this.skinned, 0, true);
    for (const s of mid.spans) if (s.fur === undefined) this.maglia(s);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    for (const s of mid.spans) if (s.fur !== undefined) this.furs.disegna(this.coats[s.fur]);

    this.velato(true);
    this.inOrdine(this.aria, 2);
    this.velato(false);
    this.inOrdine(this.top, 2);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }
  private ritratti = new Map<string, HTMLCanvasElement>();
  private richieste = new Map<string, Posa>();
  private posatoio: { fb: WebGLFramebuffer; pbo: WebGLBuffer } | null = null;
  /** Il ritratto che la scheda sta finendo: lo si legge quando è pronto, senza aspettarlo. */
  private inPosa: { k: string; fine: WebGLSync } | null = null;
  private alPittore = 0;
  private pittore: Worker | null = null;
  /** Chiamata quando un nuovo ritratto è asciutto. */
  suRitratto: () => void = () => {};
  /** Il ritratto di una specie, con lo stesso corpo che ha nel prato. Finché non è pronto non c'è, e viene dipinto appena si può. */
  ritratto(p: Posa): HTMLCanvasElement | null {
    const k = chiave(p);
    const c = this.ritratti.get(k);
    if (c) return c;
    this.richieste.set(k, p);
    return null;
  }
  private dipingiRitratto(): void {
    const { gl, inPosa } = this;
    if (inPosa) {
      if (gl.clientWaitSync(inPosa.fine, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(inPosa.fine);
      const px = new Uint8Array(LATO * LATO * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.posatoio!.pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.pittore ??= this.assumi();
      this.alPittore++;
      this.pittore.postMessage({ k: inPosa.k, px, lato: LATO }, [px.buffer]);
      this.inPosa = null;
      return;
    }
    for (const [k, p] of this.richieste) {
      const kind = p.kind as Animal['kind'];
      if (!this.furs.pronta(kind)) continue;
      this.richieste.delete(k);
      if (this.posa(kind, p)) this.inPosa = { k, fine: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! };
      return;
    }
  }
  private assumi(): Worker {
    const p = new Worker(new URL('./pittore.ts', import.meta.url), { type: 'module' });
    p.onmessage = ({ data }: MessageEvent<Quadretto & { k: string }>) => {
      this.ritratti.set(data.k, incornicia(data));
      this.alPittore--;
      if (!this.richieste.size && !this.inPosa && !this.alPittore) this.suRitratto();
    };
    return p;
  }
  /** Mette in posa un animale davanti alla telecamera e lo ritrae, fuori dal prato. */
  private posa(kind: Animal['kind'], p: Posa): boolean {
    const { gl, coats, cam, px } = this;
    const v = kind in VERT ? VERT[kind as Beast] : null;
    const quanti = coats.length;
    const a = { id: 3, kind, ferite: 0, name: '', genes: { size: 1, hue: p.hue, cold: 1, dry: 1 }, age: v ? (p.young ? v.wean + (v.adult - v.wean) * 0.2 : v.adult * 1.5) : 400, female: kind === 'cavalletta' || kind === 'rana', state: 'esplora', moving: false, x: cam.x, y: cam.y, z: 0, px: cam.x, py: cam.y, pz: 0, dir: 0, energy: 1, meals: 0, partner: 0, target: 0, rival: 0, cargo: 0, load: 0, memory: [] } as unknown as Animal;
    const scarto = new Batch();
    this.px = 60;
    let c: Manto | undefined;
    if (v) {
      const m = new Moto(a);
      const zoom = cam.zoom;
      this.lens = true;
      cam.zoom = 60;
      for (let i = 0; i < 12; i++) {
        coats.length = quanti;
        m.ossa = null;
        think(m, kind as Beast, SIZE[kind as Beast], 0, 0.1, false);
        m.t = 1;
        m.quick.fill(0);
        for (let j = 0; j < m.pose.length; j++) m.pose[j] += (m.want[j] - m.pose[j]) * 0.5;
        m.dir = 0;
        for (const c of [C.lie, C.crouch, C.lid]) m.pose[c] = 0;
        this.fur(scarto, m, cam.x, cam.y, 0, 1, 1);
      }
      cam.zoom = zoom;
      this.lens = false;
      c = coats[quanti];
    } else {
      const strisciante = !ANIMALS[kind].fins && kind !== 'rana' && kind !== 'girino';
      this.minuto(scarto, kind, cam.x, cam.y, strisciante ? 2 : 0, strisciante ? 1.2 : 0, 1, p.hue, 1, 0, 3, kind === 'ape' ? 0.8 : 0.7, false, kind === 'cavalletta', undefined, '', 0);
      c = coats[quanti];
      if (c) c.acqua = 0;
    }
    coats.length = quanti;
    this.px = px;
    if (!c) return false;
    const lato = LATO;
    if (!this.posatoio) {
      const fb = gl.createFramebuffer()!;
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, lato, lato);
      const d = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, lato, lato);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      const pbo = gl.createBuffer()!;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, lato * lato * 4, gl.STREAM_READ);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.posatoio = { fb, pbo };
    }
    const { luce } = this.paesaggio;
    // Di tre quarti, un poco dall'alto; chi sta su una foglia si guarda di fronte.
    const largo = v ? SIZE[kind as Beast] * (kind === 'cicogna' || kind === 'aquila' ? 0.74 : v.bird ? 0.5 : 0.62) : c.unit * 1.5;
    const verso = v ? new THREE.Vector3(0.55, 0.3, 0.9) : ANIMALS[kind].fins ? new THREE.Vector3(0.25, 0.35, 1) : new THREE.Vector3(0.12, 0.42, 1);
    verso.normalize();
    const o = new THREE.OrthographicCamera(-largo, largo, largo, -largo, 1, 200);
    o.position.set(c.x, c.z + largo * 0.3, c.y).addScaledVector(verso, 90);
    o.lookAt(c.x, c.z + largo * 0.3, c.y);
    o.updateMatrixWorld();
    const pv = new THREE.Matrix4().multiplyMatrices(o.projectionMatrix, o.matrixWorldInverse);
    for (const n in POSTI) this.bind(POSTI[n], this.tessera(luce.u[n].value as THREE.Texture));
    this.bind(PELO, this.tessera(luce.carte.pelo));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.posatoio.fb);
    gl.viewport(0, 0, lato, lato);
    gl.disable(gl.SCISSOR_TEST);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    this.furs.prepara(pv.elements, [verso.x, -verso.z, verso.y], [0.45, -0.45, 0.77], 90);
    this.furs.disegna({ ...c, px: lato / 2 / largo, glow: 1, above: false, gira: 0, alpha: 1, sole: 1 });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.posatoio.pbo);
    gl.readPixels(0, 0, lato, lato, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
    this.paesaggio.r.resetState();
    return true;
  }

  private pioggia = 0;
  private notte = 0;
  /** Per le misure: fotogrammi disegnati, e millisecondi spesi a prepararli. */
  disegnati = 0;
  lavoro = 0;

  /** k: frazione tra un passo di simulazione e il successivo. */
  draw(w: World, k: number, now: number): void {
    const inizio = performance.now();
    this.resize();
    const { paesaggio: q } = this;
    const time = w.time - (1 - k) * this.span;
    const hour = oraDi(time);
    const sun = Math.sin(((hour - 6) / 12) * Math.PI);
    const night = 1 - smooth(-0.3, 0.12, sun);
    this.notte = night;
    // La luce non salta quando comincia a piovere.
    this.pioggia += ((w.rain > 0 ? sat(w.rain) : 0) - this.pioggia) * (1 - Math.exp(-Math.min(0.1, Math.max(0, now - this.lastNow)) * 1.5));
    const phase = w.yearPhase * 4;
    const around = (c: number): number => Math.max(0, 1 - Math.abs(((phase - c + 6) % 4) - 2));
    (q.luce.u.uStagione.value as THREE.Vector4).set(sat(around(0.5)), sat(around(1.5)), smooth(1.9, 2.5, phase) * (1 - smooth(2.9, 3.5, phase)), sat(smooth(2.8, 3.3, phase) + (1 - smooth(0, 0.35, phase))));
    (q.luce.u.uNevi.value as Float32Array).set(w.snows);
    q.luce.imposta(hour, this.pioggia, w.nebbia);
    this.season = w.season;
    this.apri(w, k);
    this.mira();
    this.compose(w, k, now, night);

    // L'erba cede ai corpi, e si abbassa dove si guarda da vicino chi è più basso di lei.
    q.calpestio.raccogli(this.coats, this.dt, now, q.meta, (x, y) => q.rl.sopra(x, y));
    q.erba.fuoco.set(this.cam.x, this.cam.y, 1 - (1 - q.calpestio.respiro) * smooth(14, 26, this.cam.zoom));
    q.erba.raso.value = 380 / this.cam.zoom;
    q.dipingi(w, now, this.veils, LAYERS.indexOf(this.layer), () => this.vivi(), (m) => {
      if (!this.coats.length) return;
      this.bind(PELO, this.tessera(q.luce.carte.pelo));
      this.furs.ombreggia(m.elements, this.coats);
      q.r.resetState();
    });
    if (this.dirs.size > w.animals.length * 2 + 200) this.dirs.clear();
    if (this.richieste.size || this.inPosa) this.dipingiRitratto();
    this.disegnati++;
    this.lavoro += performance.now() - inizio;
  }
}
