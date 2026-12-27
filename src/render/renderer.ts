import { Rng, hashCode, makeNoise } from '../sim/rng.ts';
import { isBeast } from '../sim/fauna.ts';
import { ANIMALS, FLOWERS, VERT, type Beast } from '../sim/species.ts';
import { onLand } from '../sim/geni.ts';
import { girth, isAquatic, isFish } from '../sim/pesci.ts';
import { hidden, mature, CELL, SCALE, YEAR, GH, GW, H, W, World, type Animal, type Corpse, type Tree } from '../sim/world.ts';
import { carry, crawl, crawls, drawFigure, swim, think } from './figure.ts';
import { Mesh, VERT_N, type Placing, type Span } from './maglia.ts';
import { NUDI, drawAnatomy } from './membra.ts';
import { C, Moto, duel } from './moto.ts';
import { Corpo3D, unita } from './moto3d.ts';
import { forma, haForma } from './forme3d.ts';
import { Vivente, posaPiccolo } from './vivi3d.ts';
import { Pelliccia, type Manto } from './pelliccia.ts';
import { lieve, outline, solid, trunk, unclip, type Sagoma } from '../sim/ostacoli.ts';
import { BLUR_FS, GROUND_FS, GROUND_VS, MESH_VS, PERSP, POST_FS, QUAD_VS, SPRITE_FS, SPRITE_VS } from './shaders.ts';
import { B } from './bosco.ts';
import { M } from './monti.ts';
import { HOPPER_ADULT } from '../sim/cavallette.ts';
import { S, drawAtlas, second } from './sprites.ts';
import { N, shrub } from './nuovi.ts';
import { BUSHES } from '../sim/frutti.ts';
import { TRACK, ZONE } from '../sim/paura.ts';

const STRIDE = 16;
const ROW = 0.5;
const NROWS = Math.ceil((800 * SCALE) / ROW) + 2;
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
  /** Pixel CSS per unità di mondo. */
  zoom: number;
}

interface Target {
  fb: WebGLFramebuffer;
  tex: WebGLTexture;
  /** Profondità: la usano solo i corpi con la pelliccia, tra loro. */
  depth: WebGLRenderbuffer | null;
  w: number;
  h: number;
}

type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Program {
  p: WebGLProgram;
  u: Uniforms;
}

/** Lista di figure da disegnare, crescente e riutilizzata a ogni fotogramma. */
class Batch {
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
/** Lato della figura, in unità di mondo. */
export const SIZE: Record<Beast, number> = {
  cinciallegra: 5.6, topo: 5.4, lepre: 11, riccio: 7, volpe: 17, allocco: 9,
  capriolo: 21, lupo: 20, orso: 27, corvo: 8, picchio: 5.6, rondine: 5.6, cicogna: 15, lucertola: 3.4, biscia: 6,
  pipistrello: 4.6, camoscio: 18, marmotta: 7, aquila: 14, gruccione: 7, vipera: 5, scoiattolo: 7.4,
  cinghiale: 20, pettirosso: 4.8, cuculo: 8,
};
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
const PELT: Partial<Record<Beast, RGB>> = { lupo: [0.95, 1, 1.05], volpe: [1.3, 0.95, 0.72], orso: [0.72, 0.68, 0.64], lepre: [1.1, 1.1, 1], riccio: [0.7, 0.7, 0.65], cicogna: [1.7, 2, 2.4], camoscio: [0.8, 0.78, 0.75], marmotta: [1, 1, 0.9], aquila: [0.6, 0.55, 0.5], cinghiale: [0.62, 0.55, 0.5] };
/** Quanto le cime sporgono oltre il margine alto del prato, in unità di terreno. */
export const HEADROOM = 48;
const TREE_H = 44;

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
}
const WHITE: RGB = [1, 1, 1];
const BLACK: RGB = [0.04, 0.05, 0.08];

/** Il colore delle uova è scritto nei geni di chi le ha deposte: contro l'inganno del cuculo, conta riconoscere le proprie. */
const shell = (a: Animal): RGB => (a.of === 'pettirosso' || a.of === 'cinciallegra' || a.of === 'cuculo' ? hsl(a.genes.hue, 0.55, 0.82) : WHITE);
/** Un piccolo appeso accanto alla madre è grande la metà. */
const dependentSize = (a: Animal): number => (isBeast(a) && a.age < VERT[a.kind].wean ? 0.55 : 1);

export class Renderer {
  readonly atlas = drawAtlas();
  readonly cam: Camera = { x: W / 2, y: H / 2, zoom: 8 };
  width = 1;
  height = 1;
  selected = 0;
  /** Mostra l'interno di nidi, tane e rifugi. */
  xray = false;
  /** Quale mappa è stesa sul prato. */
  layer: Layer = '';
  private season = 0;
  private atlas2: WebGLTexture;
  /** Sentieri, paura, erba e zecche, a maglie di TRACK. */
  private landTex: WebGLTexture;
  private land = new Uint8Array(0);
  lenses: Lens[] = [];
  /** Tinta del corpo di chi si sta disegnando, secondo i suoi geni. */
  private tone: RGB | null = null;
  private moti = new Map<number, Moto>();
  private trots = new Map<number, Trot>();
  private ghosts: Ghost[] = [];
  private shells: { x: number; y: number; z: number; n: number; t: number }[] = [];
  private fallen = new WeakMap<Corpse, Fallen>();
  private mesh = new Mesh();
  private skinned: Program;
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
  /** L'erba a tre distanze: più si è lontani, meno ciuffi e più grandi. */
  private lawns: { data: Float32Array; start: Int32Array }[] = [];
  private gl: WebGL2RenderingContext;
  private ground: Program;
  private sprite: Program;
  private blur: Program;
  private post: Program;
  private quad: WebGLVertexArrayObject;
  private spriteVao: WebGLVertexArrayObject;
  private instances: WebGLBuffer;
  private capacity = 0;
  private atlasTex: WebGLTexture;
  private fieldTex: WebGLTexture;
  private field = new Uint8Array(0);
  private fieldTick = -999;
  private fieldTime = 0;
  private terraTex: WebGLTexture;
  private acquaTex: WebGLTexture;
  private suoloTex: WebGLTexture;
  private scene: Target | null = null;
  private bloomA: Target | null = null;
  private bloomB: Target | null = null;
  private dpr = 1;
  private rows: Batch[] = Array.from({ length: NROWS }, () => new Batch());
  private flat = new Batch();
  private shade = new Batch();
  private top = new Batch();
  private out = new Batch();
  private dirs = new Map<number, number>();
  /** Chi si vede dentro le lenti ha una posa a parte da quella che aveva fuori. */
  private inside = new Map<number, Moto>();
  private flies: { x: number; y: number; p: number }[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.ground = this.program(GROUND_VS, GROUND_FS);
    this.sprite = this.program(SPRITE_VS, SPRITE_FS);
    this.skinned = this.program(MESH_VS, SPRITE_FS);
    this.blur = this.program(QUAD_VS, BLUR_FS);
    this.post = this.program(QUAD_VS, POST_FS);
    this.furs = new Pelliccia(gl, (vs, fs) => this.program(vs, fs));

    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.spriteVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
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

    this.fieldTex = gl.createTexture()!;
    this.terraTex = gl.createTexture()!;
    this.acquaTex = gl.createTexture()!;
    this.suoloTex = gl.createTexture()!;
    this.landTex = gl.createTexture()!;
    for (const tex of [this.fieldTex, this.terraTex, this.acquaTex, this.suoloTex, this.landTex]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    }
  }

  // ---------------------------------------------------------- infrastruttura

  private program(vs: string, fs: string): Program {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    if (!vs.includes('layout(location=0)')) gl.bindAttribLocation(p, 0, vs === SPRITE_VS ? 'aCorner' : 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    const u: Uniforms = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  private target(old: Target | null, w: number, h: number, deep = false): Target {
    const gl = this.gl;
    if (old) {
      gl.deleteTexture(old.tex);
      if (old.depth) gl.deleteRenderbuffer(old.depth);
      gl.deleteFramebuffer(old.fb);
    }
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let depth: WebGLRenderbuffer | null = null;
    if (deep) {
      depth = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    }
    return { fb, tex, depth, w, h };
  }

  resize(): void {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.width && h === this.height && dpr === this.dpr && this.scene) return;
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    this.canvas.width = pw;
    this.canvas.height = ph;
    this.scene = this.target(this.scene, pw, ph, true);
    const bw = Math.max(1, pw >> 2);
    const bh = Math.max(1, ph >> 2);
    this.bloomA = this.target(this.bloomA, bw, bh);
    this.bloomB = this.target(this.bloomB, bw, bh);
  }

  /** Zoom minimo: tutto il prato entra nello schermo. */
  get minZoom(): number {
    return Math.min(this.width / (W + 6), this.height / ((H + HEADROOM) * PERSP + 8));
  }
  toScreen(x: number, y: number, z = 0): [number, number] {
    return [this.width / 2 + (x - this.cam.x) * this.cam.zoom, this.height / 2 + ((y - this.cam.y) * PERSP - z) * this.cam.zoom];
  }
  toWorld(sx: number, sy: number): [number, number] {
    return [this.cam.x + (sx - this.width / 2) / this.cam.zoom, this.cam.y + (sy - this.height / 2) / (this.cam.zoom * PERSP)];
  }

  // --------------------------------------------------------- scenario statico

  /** Semina erba, canne, sassi e ninfee per un nuovo mondo. */
  setWorld(world: World): void {
    this.moti.clear();
    this.inside.clear();
    this.trots.clear();
    this.ghosts = [];
    this.shells = [];
    this.lastTime = -1;
    const r = new Rng(hashCode(`erba-${world.code}`));
    const noise = makeNoise(hashCode(world.code) ^ 77);
    const { height, arid, rock, relief, heat } = world.terra;
    this.field = new Uint8Array(GW * GH * 4);
    // Quante cose sparse servono, rispetto al prato della prima edizione.
    const vast = world.scale ** 2;
    const paint = new Uint8Array(GW * GH * 4);
    for (let k = 0; k < GW * GH; k++) {
      paint[k * 4] = height[k] * 255;
      paint[k * 4 + 1] = relief[k] * 255;
      paint[k * 4 + 2] = arid[k] * 255;
      paint[k * 4 + 3] = rock[k] * 255;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.terraTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, paint);
    const { stream, run, fx, fy, karst, doline, sites } = world.acqua;
    const paint2 = new Uint8Array(GW * GH * 4);
    for (let k = 0; k < GW * GH; k++) {
      const { index, pond } = world.basin(((k % GW) + 0.5) * CELL, (Math.floor(k / GW) + 0.5) * CELL);
      paint[k * 4] = Math.min(255, Math.max(0, ((stream[k] + 6) / 16) * 255));
      paint[k * 4 + 1] = (fx[k] * 0.5 + 0.5) * 255;
      paint[k * 4 + 2] = (fy[k] * 0.5 + 0.5) * 255;
      paint[k * 4 + 3] = karst[k] * 255;
      paint2[k * 4] = index * 32;
      paint2[k * 4 + 1] = run[k] * 127.5;
      paint2[k * 4 + 2] = doline[k] * 255;
      paint2[k * 4 + 3] = pond.kind === 'temporaneo' ? 255 : 0;
    }
    for (const [tex, data] of [[this.acquaTex, paint], [this.suoloTex, paint2]] as const) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    // I ciuffi sono centinaia di migliaia: stanno in un solo blocco di memoria, e si ordina soltanto l'elenco delle posizioni.
    const items = new Batch();
    const put = (x: number, y: number, cell: number, w: number, h: number, sway: number, kind: number, c: RGB, z = 0): void => items.add(x, y, z, cell, w, h, 0.5, 0.02, 0, sway, kind, 0, c, 1);
    for (let y = 2; y < H - 1; y += 1.05) {
      for (let x = 3; x < W - 3; x += 1.35) {
        const gx = x + r.gauss() * 0.7;
        const gy = y + r.gauss() * 0.5;
        const k = world.cell(gx, gy);
        const pond = world.pond[k];
        const e = Math.min(gx, gy * 1.1, W - gx, (H - gy) * 1.1);
        const m = world.baseMoist[k];
        const clump = noise(gx * 0.09, gy * 0.12);
        if (pond < 1.1 || stream[k] < 1.1 || e < 6 + r.range(0, 6)) continue;
        if (vast > 1 && r.chance(0.3)) continue;
        if (!r.chance((clump * 1.15 - 0.12) * (1 - 0.6 * world.shade[k]) * (1 - 0.62 * arid[k]) * (1 - 1.5 * rock[k]))) continue;
        // In quota l'erba resta bassa.
        const h = (1.15 + clump * 1.5 + m * 0.8) * r.range(0.75, 1.25) * (1 - 0.45 * smooth(0.35, 0.6, height[k]));
        const spiky = r.chance(0.06) && clump > 0.45;
        const g = sat(m * 1.05 + r.gauss() * 0.1);
        const c = mix3(mix3([0.93, 0.87, 0.5], [0.55, 0.76, 0.38], g), [1, 0.88, 0.58], arid[k] * 0.8).map((v) => v * r.range(0.9, 1.1)) as RGB;
        put(gx, gy, S.grass + (spiky ? r.int(5, 7) : r.int(0, 4)), h * (spiky ? 1.5 : 1.25), h * (spiky ? 1.75 : 1), 1, 1, c);
      }
    }
    for (let i = 0; i < 21000 * vast; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const pond = world.pond[world.cell(x, y)];
      if (pond > 0.94 && pond < 1.1 && heat[world.cell(x, y)] > -4 && world.basin(x, y).pond.kind !== 'temporaneo' && stream[world.cell(x, y)] > 1.5 && r.chance(0.4)) {
        const h = r.range(5, 8);
        put(x, y, S.reed + r.int(0, 1), h * 0.8, h, 0.55, 0, [1, 1, 1]);
      }
    }
    for (let i = 0; i < 1300 * vast; i++) {
      const x = r.range(12, W - 12);
      const y = r.range(12, H - 12);
      if (world.pond[world.cell(x, y)] < 1.15 || world.nests.some((n) => Math.hypot(n.x - x, n.y - y) < 7)) continue;
      const k = world.cell(x, y);
      if (rock[k] > 0.3 || stream[k] < 1.2) continue;
      const wood = world.shade[k] > 0.15;
      const t = r.next();
      if (arid[k] > 0.45) {
        const s = r.range(2.6, 6);
        if (t < 0.4) put(x, y, S.rock + r.int(0, 1), s, s * 0.8, 0, 0, [1.12, 0.92, 0.72]);
        else put(x, y, S.bush, s * 1.1, s, 0.25, 0, WHITE);
        continue;
      }
      if (!wood && r.chance(0.35)) continue;
      if (t < (wood ? 0.15 : 0.6)) {
        const s = r.range(1.8, 4.6);
        put(x, y, S.rock + r.int(0, 1), s, s * 0.85, 0, 0, WHITE);
      } else if (t < 0.75) {
        const s = r.range(4, 6.4);
        put(x, y, S.fern, s, s, 0.4, 0, [0.95, 1, 0.9]);
      } else put(x, y, S.mushroom, 1.9, 1.9, 0, 0, WHITE);
    }
    // Sassi nell'alveo, più fitti dove l'acqua corre ripida.
    for (let i = 0; i < 90000 * vast; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 6);
      const k = world.cell(x, y);
      if (stream[k] > 0.9 || stream[k] < -2.4 || world.pond[k] < 1.1 || !r.chance(0.22 + Math.min(0.5, height[k] * 1.4))) continue;
      const s = r.range(0.7, 2.3);
      put(x, y, S.rock + r.int(0, 1), s, s * 0.75, 0, 0, karst[k] > 0.4 ? [1.1, 1.1, 1.07] : [0.86, 0.87, 0.9]);
    }
    // Macigni di calcare sull'altopiano e sull'orlo delle doline.
    for (let i = 0; i < 9000 * vast; i++) {
      const x = r.range(12, W - 12);
      const y = r.range(12, H - 8);
      const k = world.cell(x, y);
      const rim = doline[k] > 0.02 && doline[k] < 0.4;
      if (karst[k] < 0.4 || world.pond[k] < 1.15 || stream[k] < 1.5 || !r.chance(rim ? 0.6 : 0.12 + rock[k] * 0.7)) continue;
      const s = r.range(1.6, rim ? 4 : 5.4);
      put(x, y, S.rock + r.int(0, 1), s, s * 0.72, 0, 0, [1.17, 1.16, 1.11]);
    }
    for (const s of sites) {
      if (s.kind === 'inghiottitoio') put(s.x, s.y + 3, S.sink, 15, 13, 0, 0, WHITE);
      else if (s.kind === 'sorgente') for (let i = 0; i < 6; i++) put(s.x + r.gauss() * 3, s.y - 1 + r.gauss(), S.rock + (i % 2), r.range(2.5, 5), r.range(2.4, 4), 0, 0, WHITE);
      else {
        const size = s.kind === 'grotta' ? 25 : 17;
        put(s.x, s.y, S.cave, size * (r.chance(0.5) ? -1 : 1), size * 0.62, 0, 0.3, WHITE);
        for (let i = 0; i < 5; i++) put(s.x + (i % 2 ? 1 : -1) * r.range(0.3, 0.56) * size, s.y + r.range(0.2, 1.6), S.rock + (i % 2), r.range(2.4, 4.6), r.range(2, 3.6), 0, 0, [1.12, 1.11, 1.07]);
      }
    }
    for (let i = 0; i < 9000 * vast; i++) {
      const x = r.range(12, W - 12);
      const y = r.range(12, H - 8);
      const k = world.cell(x, y);
      if (world.pond[k] < 1.2 || stream[k] < 1.5 || karst[k] > 0.4 || !r.chance(rock[k] * 0.28)) continue;
      const big = r.chance(0.35) && rock[k] > 0.6;
      const s = big ? r.range(11, 24) : r.range(2.4, 6);
      const c: RGB = [r.range(0.92, 1.05), r.range(0.92, 1.02), r.range(0.92, 1.04)];
      put(x, y, big ? B.crag + r.int(0, 1) * 2 : S.rock + r.int(0, 1), s * (big && r.chance(0.5) ? -1 : 1), s * (big ? 0.9 : 0.85), 0, 0, c);
    }
    this.lilies = [];
    for (let i = 0; i < 6000 * vast && this.lilies.length < 190 * world.scale; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const d = world.pond[world.cell(x, y)];
      if (d < 0.82 && d > 0.3 && heat[world.cell(x, y)] > -4 && world.basin(x, y).pond.kind !== 'temporaneo' && stream[world.cell(x, y)] > 1 && !this.lilies.some((l) => Math.hypot(l.x - x, l.y - y) < 3)) {
        this.lilies.push({ x, y, s: r.range(1.8, 3.4), rot: r.range(-0.5, 0.5), flower: r.chance(0.35) });
      }
    }
    const raw = items.data;
    const rowOf = (i: number): number => Math.min(NROWS - 1, Math.max(0, Math.floor(raw[i * STRIDE + 1] / ROW)));
    // Una chiave sola per fila e posizione: i numeri si ordinano molto più in fretta degli oggetti.
    const keys = new Float64Array(items.n);
    for (let i = 0; i < items.n; i++) keys[i] = (rowOf(i) * 4096 + Math.floor(Math.max(0, raw[i * STRIDE]))) * 4194304 + i;
    keys.sort();
    const order = Uint32Array.from(keys, (k) => k % 4194304);
    const bake = (list: Uint32Array, k: number): { data: Float32Array; start: Int32Array } => {
      const start = new Int32Array(NROWS + 1).fill(list.length);
      const data = new Float32Array(list.length * STRIDE);
      for (let i = list.length - 1; i >= 0; i--) {
        const from = list[i] * STRIDE;
        data.set(raw.subarray(from, from + STRIDE), i * STRIDE);
        data[i * STRIDE + 4] *= k;
        data[i * STRIDE + 5] *= k;
        start[rowOf(list[i])] = i;
      }
      for (let n = NROWS - 1; n >= 0; n--) start[n] = Math.min(start[n], start[n + 1]);
      return { data, start };
    };
    const cellOf = (i: number): number => raw[i * STRIDE + 3];
    this.lawns = [bake(order, 1), bake(order.filter((it, i) => cellOf(it) >= 48 || i % 4 === 0), 1.35), bake(order.filter((it, i) => cellOf(it) >= 1000 || i % 20 === 0), 2.1)];
    this.prints = [];
    this.lastPrint.clear();
    
    this.flies = Array.from({ length: Math.round(3400 * vast) }, () => ({ x: r.range(12, W - 12), y: r.range(12, H - 12), p: r.range(0, 100) })).filter((f) => heat[world.cell(f.x, f.y)] > -3 && arid[world.cell(f.x, f.y)] < 0.4);
    this.fieldTick = -999;
    this.dirs.clear();
  }
  private lilies: { x: number; y: number; s: number; rot: number; flower: boolean }[] = [];

  private uploadField(w: World): void {
    // Ad alta velocità bastano cinque aggiornamenti al secondo.
    const t = performance.now();
    if (Math.abs(w.tick - this.fieldTick) < 10 || (this.fieldTick > 0 && t - this.fieldTime < 400)) return;
    this.fieldTime = t;
    this.fieldTick = w.tick;
    for (let k = 0; k < GW * GH; k++) {
      let poison = 0;
      if (w.sprays.length) {
        const x = ((k % GW) + 0.5) * CELL;
        const y = (Math.floor(k / GW) + 0.5) * CELL;
        for (const s of w.sprays) poison = Math.max(poison, (1 - s.t / 50) * smooth(s.r, s.r * 0.6, Math.hypot(x - s.x, y - s.y)));
      }
      this.field[k * 4] = w.wet[k] * 255;
      this.field[k * 4 + 1] = w.soil[k] * 255;
      this.field[k * 4 + 2] = Math.min(255, Math.max(0, w.pond[k] * 127.5));
      this.field[k * 4 + 3] = poison * 255;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.field);
    const { trail, wide, danger, grass, cols } = w.paura;
    const high = trail.length / wide;
    if (this.land.length !== trail.length * 4) this.land = new Uint8Array(trail.length * 4);
    const step = ZONE / TRACK;
    for (let j = 0, k = 0; j < high; j++) {
      for (let i = 0; i < wide; i++, k++) {
        const z = Math.floor(j / step) * cols + Math.floor(i / step);
        this.land[k * 4] = trail[k] * 255;
        this.land[k * 4 + 1] = danger[z] * 255;
        this.land[k * 4 + 2] = grass[z] * 255;
        this.land[k * 4 + 3] = w.salute.ticks[z] * 255;
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, this.landTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.land);
  }

  // --------------------------------------------------------------- comporre

  private row(y: number): Batch {
    return this.rows[Math.min(NROWS - 1, Math.max(0, Math.floor(y / ROW)))];
  }

  private compose(w: World, k: number, now: number, night: number): void {
    for (const b of this.rows) b.clear();
    for (const b of [this.flat, this.shade, this.top]) b.clear();
    this.mesh.clear();
    this.coats.length = 0;
    this.tick(w, k, now);
    const [x0, y0] = this.toWorld(0, 0);
    const [x1, y1] = this.toWorld(this.width, this.height);
    const zoom = this.cam.zoom;
    const temp = w.tempAt(this.cam.x, this.cam.y);
    const visible = (x: number, y: number, m = 6): boolean => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m * 2.6;

    for (const l of this.lilies) {
      if (!visible(l.x, l.y) || !w.isWater(l.x, l.y)) continue;
      const bob = Math.sin(now * 0.7 + l.x) * 0.06;
      const cold = sat(1 - w.act) * 0.6;
      this.flat.add(l.x, l.y, bob, S.lily, l.s, l.s, 0.5, 0.5, l.rot, 0, 0, 0, mix3(WHITE, [0.8, 0.65, 0.4], cold), 1);
      if (l.flower && w.act > 0.6) this.row(l.y).add(l.x, l.y, bob, S.lilyFlower, l.s * 0.75, l.s * 0.75, 0.5, 0.2, 0, 0, 0, 0, WHITE, 1);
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

    for (const n of w.nests) {
      if (!visible(n.x, n.y, 12)) continue;
      const hive = n.type === 'alveare';
      const s = hive ? 7 : 5;
      this.flat.add(n.x + 0.6, n.y, 0, S.shadow, s * 1.25, s * 0.5, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.45);
      this.row(n.y).add(n.x, n.y, 0, hive ? S.skep : S.anthill, s, s, 0.5, 0.03, 0, 0, 0, 0, WHITE, 1);
      this.shade.add(n.x, n.y, 0, hive ? S.skep : S.anthill, s, s, 0.5, 0.03, 0, 0, 0, 0, WHITE, 1);
    }

    this.crowd(w, k, visible);
    this.wood(w, x0, y0, x1, y1);
    this.plants(w, visible, zoom, now);
    this.thickets(w, visible, zoom, now);
    for (const c of w.corpses) {
      if (!visible(c.x, c.y, 14) || c.kind === 'girino' || c.kind === 'larvetta') continue;
      if (c.full) this.carcass(c);
      else this.husk(c, now);
    }
    this.footprints(w, visible);
    for (const a of w.animals) {
      if (isBeast(a)) this.beast(w, a, k, visible);
      else this.creature(w, a, k, now, visible);
    }
    this.vanish(visible);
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
        this.top.add(x, y, z, S.glow, 6.5, 6.5, 0.5, 0.5, 0, 0, 2, 1, [0.78, 1, 0.3], b);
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
    if (w.rain > 0) {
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
  private thickets(w: World, visible: (x: number, y: number, m?: number) => boolean, zoom: number, now: number): void {
    for (const b of w.frutti.bushes) {
      if (!visible(b.x, b.y, 16)) continue;
      const f = BUSHES[b.sp];
      const s = f.size * b.s;
      const row = this.row(b.y);
      const flip = b.id % 2 ? -1 : 1;
      this.flat.add(b.x, b.y, 0, S.shadow, s * 1.1, s * 0.42, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.42);
      row.add(b.x, b.y, 0, shrub(b.sp), s * flip, s, 0.5, 0.03, 0, 0.12, 1, 0, WHITE, 1);
      this.shade.add(b.x, b.y, 0, shrub(b.sp), s * flip, s, 0.5, 0.03, 0, 0.12, 0, 0, WHITE, 0.8);
      if (zoom < 2.6) continue;
      // Fiori e bacche stanno sempre negli stessi punti: si vede quando qualcuno le mangia.
      const spots = zoom > 7 ? 34 : 14;
      const put = (i: number, cell: number, size: number, c: RGB): void => {
        const a = i * 2.39996 + b.id;
        const d = Math.sqrt((i + 0.6) / spots) * 0.44;
        row.add(b.x + Math.cos(a) * d * s, b.y, s * (0.47 + Math.sin(a) * d * 0.86), cell, size, size, 0.5, 0.5, a, 0.12, 0, 0, c, 1);
      };
      const small = (zoom > 7 ? 1 : 1.5) * (b.sp === 1 ? 0.5 : 0.72);
      if (b.bloom > 0.15) for (let i = 0; i < spots * b.bloom; i++) put(i, N.blossom, small * (b.sp === 3 ? 1.5 : 1.05), BLOSSOM[b.sp]);
      if (b.fruit > 0.02) {
        const [green, half, full] = BERRIES[b.sp];
        const c = b.ripe < 0.5 ? mix3(green, half, b.ripe * 2) : mix3(half, full, b.ripe * 2 - 1);
        for (let i = 0; i < spots * b.fruit; i++) put(i, N.berry, small * (0.6 + 0.4 * Math.max(b.ripe, 0.4)), i % 5 === 0 ? half : c);
      }
    }
    if (zoom > 3.4) {
      for (const f of w.frutti.funghi) {
        if (!visible(f.x, f.y)) continue;
        const grown = smooth(0, 9, f.t) * (1 - 0.5 * smooth(64, 75, f.t));
        const s = [1.9, 2, 2.3, 1.3][f.sp] * grown;
        this.row(f.y).add(f.x, f.y, 0, [N.porcino, N.amanita, N.shelf, N.champignon][f.sp], s, s, 0.5, 0.02, 0, 0, 0, 0, mix3(WHITE, [0.5, 0.42, 0.36], smooth(56, 75, f.t)), 1);
      }
    }
    if (zoom > 6 && (w.yearPhase > 0.45 || w.yearPhase < 0.3)) {
      for (const t of w.trees) {
        if (t.nuts < 0.05 || !visible(t.x, t.y, 12)) continue;
        for (let i = 0; i < t.nuts * 14; i++) {
          const a = i * 2.4 + t.id;
          const d = 2 + ((i * 0.618 + t.id * 0.37) % 1) * 9 * t.s;
          this.flat.add(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d * 0.7, 0, N.acorn, 0.85, 0.85, 0.5, 0.5, a, 0, 0, 0, t.sp === 0 ? WHITE : [0.7, 0.6, 0.55], 1);
        }
      }
    }
    for (const s of w.frutti.seeds) {
      // Il seme sale, si lascia portare e scende dove germoglierà.
      const t = sat((w.time - s.born) / 7);
      if (t >= 1) continue;
      const x = mix(s.x, s.tx, t) + Math.sin(now * 1.3 + s.tx) * 0.5;
      const y = mix(s.y, s.ty, t);
      if (visible(x, y)) this.top.add(x, y, 2.5 * (1 - t) + Math.sin(t * Math.PI) * 5, N.pappus, 1.5, 1.5, 0.5, 0.4, Math.sin(now * 1.7 + s.x) * 0.3, 0, 0, 0.15, WHITE, sat((1 - t) * 5));
    }
  }

  private plants(w: World, visible: (x: number, y: number, m?: number) => boolean, zoom: number, now: number): void {
    const tiny = zoom < 3.4;
    // Da lontano le corolle sono un po' più grandi, così il prato resta fiorito a ogni distanza.
    const far = 1.18 + 0.55 * (1 - smooth(7, 26, zoom)) + 0.7 * (1 - smooth(1.5, 5, zoom));
    for (const p of w.plants) {
      if (!visible(p.x, p.y, 8)) continue;
      const f = FLOWERS[p.sp];
      const top = w.plantTop(p);
      const b = this.row(p.y);
      const weak = sat(1 - p.health * 1.7);
      const cold = sat(1 - w.actAt(p.x, p.y));
      if (tiny && p.bloom <= 0.12) continue;
      if (p.size < 0.22 && zoom > 5) {
        const s = 0.8 + p.size * 3.4;
        b.add(p.x, p.y, 0, N.sprout, s, s, 0.5, 0.02, 0, 0.6, 0, 0, WHITE, 1);
        continue;
      }
      const green = mix3(WHITE, [1.02, 0.78, 0.5], Math.max(cold * 0.85, weak));
      const sw = top * (p.sp === 4 ? 0.95 : 0.85);
      if (!tiny) b.add(p.x, p.y, 0, S.stem + p.sp, sw, top, 0.5, 0.015, 0, 1, 0, 0, green, 1);
      if (zoom > 6) this.shade.add(p.x, p.y, 0, S.stem + p.sp, sw, top, 0.5, 0.015, 0, 1, 0, 0, WHITE, 1);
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
        if (zoom > 6) this.shade.add(p.x, p.y, top, S.petals + p.sp, s, s * 0.8, 0.5, 0.5, rot, 1, 0, 0, WHITE, 1);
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
    if (hidden(a)) return;
    let x = mix(a.px, a.x, k);
    let y = mix(a.py, a.y, k);
    let z = mix(a.pz, a.z, k);
    if (!visible(x, y)) return;
    const passo = a.kind === 'uovo' ? null : this.trot(a, x, y, z);
    if (passo && this.cam.zoom > 5) {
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
    // Chi cammina è disegnato appena sopra l'erba davanti a sé, altrimenti sparirebbe.
    const lift = z < 0.6 ? 1.1 : 0.35;
    // Pesci: un'ombra sul fondo; dove uno salta o un gerride scatta, l'acqua si increspa.
    if (info.fins && wet && isFish(a.kind)) this.flat.add(x + 0.5, y + 1.1, 0, S.shadow, 2.6 * grown, 1.5 * grown, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.2);
    if ((info.fins && z >= 0.3) || (a.kind === 'gerride' && a.moving && wet)) {
      const t = (now * 1.6 + a.id * 0.37) % 1;
      this.flat.add(x, y, 0, S.ring, 1.4 + t * 2.6, (1.4 + t * 2.6) * PERSP, 0.5, 0.5, 0, 0, 0, 0, WHITE, 0.45 * (1 - t));
    }
    if (z > 0.6 || flying) this.flat.add(x + z * 0.25, y, 0, S.shadow, 1.6, 0.8, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.34 / (1 + z * 0.12));
    if (a.kind === 'ragno' && (WEB.has(a.state) || (a.female && a.partner))) {
      this.row(y).add(x, y, 2.6, S.web, 5, 5, 0.5, 0.5, a.id, 0.3, 0, 0.25, WHITE, 0.72);
      if (a.state === 'avvolge la preda') this.row(y).add(x + 0.4, y, z - 0.9, S.bundle, 0.8, 0.8, 0.5, 0.5, 0.5, 0.3, 0, 0, WHITE, 1);
    }
    if (a.id === this.selected) {
      const s = 3.6 + Math.sin(now * 3) * 0.2;
      this.top.add(x, y, z, S.ring, s, s, 0.5, 0.5, 0, 0, 0, 1, [0.78, 0.2, 0.12], 0.95);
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
      const dx = a.tx - x;
      const dy = -(a.ty - y) * PERSP + 1.2 * a.timer;
      const len = Math.hypot(dx, dy) * Math.sin(sat(1 - a.timer / 0.7) * Math.PI);
      const via = this.furs.pronta('rana') ? 1.1 * grown : 0;
      this.row(y + 1.2).add(x + Math.cos(dir) * via, y + Math.sin(dir) * via, z + 0.4, S.tongue, 0.32, len, 0.5, 0, Math.atan2(-dx, dy), 0, 0, 0, WHITE, 1);
    }
    // In acqua si disegna sotto la vegetazione; d'inverno si intravede appena sul fondo.
    const deep = a.state.startsWith('sverna') ? 0.4 : 0.92;
    this.coat(a);
    this.body(wet ? this.flat : this.row(y + lift), a.kind, x, y, z, climb && !info.flies ? -Math.PI / 2 : dir, a.genes.size * grown, a.genes.hue, wet ? deep : 1, now, a.id, a.load, a.moving && (a.kind !== 'rana' || z > 0.15 || wet), a.female, passo ?? undefined, a.state);
    this.tone = null;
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

  /** Il tempo dell'animazione: fermo in pausa, appena più svelto quando la simulazione corre. */
  private tick(w: World, k: number, now: number): void {
    const time = w.time + k * 0.1;
    const real = Math.min(0.1, Math.max(0, now - this.lastNow));
    let sim = this.lastTime < 0 ? 0 : time - this.lastTime;
    if (sim < 0 || sim > 20) sim = 0;
    const flow = real > 0 ? sim / real : 0;
    this.sim = sim;
    this.dt = sim > 0 ? real * (flow < 1 ? flow : 1 + Math.min(0.7, (flow - 1) * 0.12)) : 0;
    this.tempo += this.dt;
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
    const stride = fish ? 2.2 * a.genes.size : a.kind === 'ragno' ? 0.8 : a.kind === 'gerride' ? 2.4 : 0.55;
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
          const stub = { id: seed, kind: c.kind, dir: c.dir, age: 1e4, female: true, state: '', meals: 0, moving: false, z: 0, fear: 0, tail: 1, ill: null, genes: { size: 1, speed: 1, cold: 1, dry: 1, hue: 0.1 } };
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
    this.body(this.row(c.y + 0.8), c.kind, c.x, c.y, z, spin, 0.8, 1, sat(1 - c.t / 45) * 0.85, now, 0, 0, false, false, undefined, '', smooth(0.1, 1.2, f.t));
  }

  /** Le zampe cedono, il corpo si adagia sul fianco, un ultimo sussulto. Chi correva cade di slancio. */
  private collapse(m: Moto, t: number): void {
    m.want.fill(0);
    m.quick.fill(0);
    m.act = 'niente';
    m.go *= Math.exp(-this.dt * 5);
    m.t += this.dt;
    m.shot = '';
    const hit = m.crash > 6;
    const v = m.pose;
    const ease = 1 - Math.exp(-this.dt * 5);
    for (let i = 0; i < v.length; i++) if (i !== C.dead && i !== C.crouch) v[i] += (0 - v[i]) * ease;
    v[C.air] = 0;
    v[C.crouch] = hit ? 0 : smooth(0, 0.8, t) * (1 - smooth(0.8, 1.5, t));
    // Un uccello colto in volo è già un corpo inerte mentre cade.
    v[C.dead] = ANIMALS[m.a.kind].flies && m.z > 0.5 ? smooth(0, 0.25, t) : hit ? smooth(0, 0.5, t) : smooth(0.6, 1.6, t);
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

  /** Prima il corpo intero, poi la carcassa aperta, poi solo ossa, infine più niente. */
  private carcass(c: Corpse): void {
    const kind = c.kind as Beast;
    const f = this.fall(c);
    const m = f.m!;
    const s = SIZE[kind] * m.a.genes.size;
    const left = c.meat > 0 ? c.meat / c.full : 0;
    const x = c.x + m.ox;
    const row = this.row(c.y);
    const whole = smooth(0.5, 0.72, left);
    const flat = smooth(0.2, 1, m.pose[C.dead]);
    this.flat.add(x, c.y, 0, S.shadow, s * 0.9, s * 0.34, 0.5, 0.5, 0, 0, 0, 0, BLACK, (left ? 0.5 : 0.18) * mix(0.8, 1, flat));
    const k = s * (kind === 'capriolo' ? 0.95 : 0.85);
    const side = m.yaw < 0 ? -1 : 1;
    if (left < 0.6) row.add(x, c.y, 0, B.bones, k * side, k, 0.5, 0.18, 0, 0, 0, 0, WHITE, left ? 1 : sat((170 - c.t) / 50));
    if (left && whole < 1) row.add(x, c.y, 0, B.carcass, k * side, k, 0.5, 0.18, 0, 0, 0, 0, PELT[kind] ?? WHITE, smooth(0.05, 0.5, left));
    if (whole > 0.02) {
      this.collapse(m, f.t);
      this.coat(m.a);
      this.figure(row, m, x, c.y, 0, m.a.genes.size, whole);
      this.tone = null;
    }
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
      this.figure(this.row(m.y + 0.6), m, m.x + m.ox, m.y, z, g.size, 1 - smooth(9, 14, g.t));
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
          this.knit(this.row(o.y + 0.3), () =>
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
      for (let i = 0; i < Math.min(6, a.clutch); i++) this.row(y + 0.3).add(x + Math.cos(i * 2.4 + a.id) * 0.7, y, Math.sin(i * 2.4 + a.id) * 0.3 - 0.1, B.egg, 0.75, 0.95, 0.5, 0.3, i * 2.4 + this.rock(a, i), 0, 0, 0, WHITE, 1);
    } else {
      // Poco prima della schiusa dentro c'è chi spinge.
      const cell = a.of === 'farfalla' ? S.eggsButterfly : a.of === 'coccinella' ? S.eggsLadybug : S.eggSac;
      this.row(y + 0.35).add(x, y, z, cell, s, s, 0.5, 0.5, Math.sin(a.id) * 0.4 + this.rock(a, 0) * 0.5, z > 0.8 ? 0.5 : 0, 0, 0, WHITE, 1);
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
      ape: 1.35, fuco: 1.55, regina: 1.85, vespa: 1.95, farfalla: female ? 2.1 : 1.85, crisalide: 1.35, larva: 0.6 + 0.7 * sat(load), pupa: 1.05, girino: 0.7 + 0.5 * load, scardola: 3.4, trota: 4.3, luccio: 7.6, ninfa: 0.7 + 0.9 * load,
      larvetta: 0.6 + 0.6 * load, libellula: 2.7, effimera: 1.7, cavalletta: 1.9, gerride: 1.9, rana: 3.7, coccinella: 1.12, formica: 1.05, ragno: 1.7,
    };
    const f = forma(kind);
    const unit = kind === 'bruco' ? (0.3 + (Math.floor(sat(load) * 4.99) / 4) * 0.42) * (0.8 + 0.2 * size) * 3.5 : lato[kind]! * (kind === 'crisalide' || kind === 'pupa' ? 1 : size) * f.lungo;
    if (unit * this.cam.zoom < MINUTO) return false;
    const lens = b === this.top;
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
    this.coats.push({ kind, x, y, z, unit, bones, tint: this.dye(tint), vela: this.dye(sail), alpha: wet ? 1 : alpha, lid: kind === 'rana' && (now * 0.23 + id * 0.37) % 1 < 0.04 ? 1 : 0, horns: true, stripe: 0, above: lens, glow: lens ? 0.5 : 0, acqua: wet ? (alpha < 0.6 ? 0.7 : deep) : 0 });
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
    const vx = Math.cos(dir);
    const vy = -Math.sin(dir) * PERSP;
    const rot = Math.atan2(-vx, vy);
    const on = z > 0.8 ? 0.5 : 0;
    const part = (cell: number, w: number, h: number, ax: number, ay: number, r = rot, c: RGB = WHITE, a = alpha, dx = 0, dz = 0): void => b.add(x + dx, y, z + dz, cell, w, h, ax, ay, r, on, 0, 0, this.dye(c), a);
    // Da vicino le zampe si muovono davvero.
    const near = this.cam.zoom > 7;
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
        const s = { scardola: 3.4, trota: 4.3, luccio: 7.6 }[kind] * size;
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
        if (croak > 0.02) part(B.egg, (0.5 + croak * 1.1) * size, (0.5 + croak * 0.9) * size, 0.5, 0.5, rot, [0.86, 0.9, 0.5], alpha, vx * 1.35 * size, vy * 1.35 * size);
        part(moving ? S.frogLeap : S.frog, 3.7 * size * (1 - l * 0.14 + breath + croak * 0.04), 3.7 * size * (1 + l * 0.16 + breath), 0.5, 0.5);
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

  // --------------------------------------------------------------- il bosco

  private wood(w: World, x0: number, y0: number, x1: number, y1: number): void {
    const phase = w.yearPhase * 4;
    const near = smooth(9, 15, this.cam.zoom);
    for (const t of w.trees) {
      const h = TREE_H * t.s;
      if (t.x < x0 - 22 || t.x > x1 + 22 || t.y < y0 - 14 || t.y > y1 + HEADROOM * 1.6) continue;
      if (t.state === 'tronco') {
        this.log(t);
        continue;
      }
      const dead = t.state === 'secco';
      const bark: RGB = dead ? (t.sp >= 2 ? [1, 0.72, 0.5] : [0.92, 0.9, 0.88]) : t.sp === 1 ? [0.84, 0.84, 0.82] : WHITE;
      const lag = ((t.id * 0.618) % 1) * 0.25;
      this.flat.add(t.x, t.y, 0, S.shadow, 34 * t.s, 19 * t.s, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.4);
      // Da vicino le chiome che coprono il centro della scena diventano trasparenti.
      const dy = (t.y - this.cam.y) * PERSP;
      const [far, full] = this.selected ? [36, 21] : [24, 9];
      const over = dy > -3 ? smooth(far, full, Math.abs(t.x - this.cam.x)) * smooth(h + 14, h - 6, dy) : 0;
      // Con una mappa accesa conta il terreno: gli alberi diventano velature.
      const veil = this.veils.get(t.id)?.[0] ?? 0;
      const alpha = (1 - (this.selected ? 0.95 : 0.86) * Math.max(over * near, veil)) * (this.layer ? 0.22 : 1);
      const row = this.row(t.y);
      const cell = t.sp === 3 ? B.juniper : t.sp === 2 ? B.fir : B.tree + t.sp * 2;
      row.add(t.x, t.y, 0, cell, h * (t.sp === 2 ? 0.82 : 1), h, 0.5, 0.018, 0, 0.02, 0.3, 0, bark, Math.max(alpha, t.sp >= 2 ? 0.1 : mix(0.32, 0.2, veil)));
      this.shade.add(t.x, t.y, 0, cell, h * (t.sp === 2 ? 0.82 : 1), h, 0.5, 0.018, 0, 0.02, 0, 0, WHITE, 0.7);
      const base = (t.sp === 1 ? 6.6 : 9.6) * t.s;
      if (t.sp < 3) row.add(t.x, t.y, 0, B.trunk + t.sp * 2, base * 0.94, base * 1.5, 0.5, 0.012, 0, 0, 0.3, 0.02, bark, 1 - 0.45 * veil);
      if (t.sp >= 2 || dead) continue;
      const leaves = smooth(0.12 + lag, 0.75 + lag, phase) * (1 - smooth(2.5 + lag, 3.05 + lag, phase)) * (1 - 0.45 * smooth(0.85, 1, t.age / t.maxAge));
      if (leaves < 0.03) continue;
      const green: RGB = t.sp === 1 ? [0.72, 0.86, 0.42] : [0.5, 0.68, 0.34];
      const fresh = 1 - smooth(0.5, 1.1, phase);
      const gold: RGB = t.sp === 1 ? [1.08, 0.86, 0.32] : [0.98, 0.6, 0.27];
      const c = mix3(mix3(green, [0.86, 0.96, 0.5], fresh * 0.6), gold, smooth(1.95 + lag, 2.5 + lag, phase));
      const n = t.sp === 1 ? 8 : 11;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + t.id;
        // Le foglie dietro fanno da corona larga, le ultime riempiono il centro.
        const spread = (t.sp === 1 ? 5.4 : 12.2) * (i < n * 0.6 ? 1 : 0.5);
        const s = (t.sp === 1 ? 13 : 18) * t.s * (0.55 + 0.45 * leaves) * (0.9 + 0.15 * Math.sin(a * 3));
        const v = 0.86 + 0.05 * i;
        const z = h * (t.sp === 1 ? 0.67 : 0.66) + Math.sin(a) * spread * (t.sp === 1 ? 2 : 0.72) * t.s;
        row.add(t.x + Math.cos(a) * spread * t.s, t.y, z, B.crown, s, s, 0.5, 0.5, a, 0.02, 0.3, 0, [c[0] * v, c[1] * v, c[2] * v], alpha * sat(leaves * 1.6));
      }
    }
    for (const d of w.fauna.dens) {
      if (w.site(d.x, d.y, 3)) continue;
      if (d.x < x0 - 6 || d.x > x1 + 6 || d.y < y0 - 6 || d.y > y1 + 50) continue;
      switch (d.kind) {
        case 'cicogna':
        case 'aquila':
        case 'scoiattolo':
        case 'corvo': {
          const s = { cicogna: 9, aquila: 9, corvo: 6, scoiattolo: 4.4 }[d.kind];
          // L'aquila nidifica su uno spuntone di roccia.
          if (d.kind === 'aquila') this.row(d.y).add(d.x, d.y, 0, B.crag, 17, 15, 0.5, 0.04, 0, 0, 0, 0, WHITE, 1);
          (d.kind === 'cicogna' || d.kind === 'aquila' ? this.top : this.row(d.y + 0.5)).add(d.x, d.y, d.z, B.nest, s, s, 0.5, 0.33, 0, 0, 0, 0.02, WHITE, 1);
          break;
        }
        case 'rondine':
        case 'gruccione':
          this.row(d.y).add(d.x, d.y, 0.6, B.hole, 1.3, 1.1, 0.5, 0.5, 0, 0, 0, 0.02, WHITE, 1);
          break;
        case 'cinciallegra':
        case 'picchio':
        case 'allocco': {
          const big = d.kind === 'allocco';
          this.row(d.y).add(d.x, d.y, d.z, B.hole, big ? 3 : 1.7, big ? 3.4 : 2, 0.5, 0.5, 0, 0.02, 0, 0.02, WHITE, 1);
          break;
        }
        case 'lucertola':
          this.row(d.y).add(d.x, d.y, 0, S.rock + (d.id % 2), 3, 2.5, 0.5, 0.04, 0, 0, 0, 0, WHITE, 1);
          break;
        case 'vipera':
          this.row(d.y).add(d.x, d.y, 0, S.rock + (d.id % 2), 4, 3.2, 0.5, 0.04, 0, 0, 0, 0, WHITE, 1);
          break;
        case 'lepre':
        case 'capriolo':
        case 'camoscio':
        case 'pipistrello':
        case 'cuculo':
          break;
        case 'pettirosso':
          this.row(d.y + 0.3).add(d.x, d.y, d.z - 0.8, B.nest, 2.6, 2.6, 0.5, 0.33, 0, 0, 0, 0.02, WHITE, 1);
          break;
        default: {
          const s = { volpe: 11, lupo: 14, orso: 19, riccio: 8, biscia: 3, topo: 3.6, marmotta: 5.6, cinghiale: 13 }[d.kind];
          this.row(d.y).add(d.x, d.y, 0, d.kind === 'riccio' || d.kind === 'cinghiale' ? B.leaves : B.burrow, s, s, 0.5, 0.04, 0, 0, 0, 0, WHITE, 1);
        }
      }
    }
  }

  /** Un tronco caduto: il muschio lo copre, poi la terra lo riprende. */
  private log(t: Tree): void {
    const s = 34 * t.s;
    const f = t.id % 2 ? 1 : -1;
    const old = t.t / (YEAR * 1.8);
    const a = sat((1 - old) * 6);
    const row = this.row(t.y + 0.4);
    const c: RGB = t.sp === 1 ? [1.55, 1.75, 2.05] : t.sp === 2 ? [0.95, 0.82, 0.75] : WHITE;
    this.flat.add(t.x, t.y, 0, S.shadow, s, s * 0.3, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.45 * a);
    row.add(t.x, t.y, 0, B.log, s * f, s * (1 - 0.35 * old), 0.5, 0.175, 0, 0, 0, 0, mix3(c, [0.62, 0.52, 0.42], old * 0.8), a);
    if (old > 0.12) row.add(t.x, t.y, 0, B.moss, s * f, s * (1 - 0.35 * old), 0.5, 0.175, 0, 0, 0, 0, WHITE, a * smooth(0.12, 0.5, old));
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
        const [step, wide] = PRINT[a.kind]!;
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
    if (speck && this.cam.zoom * size < 7 && m.pose[C.dead] < 0.01) {
      // Pochi pixel in tutto: nessuno vedrebbe le zampe, e sono centinaia.
      b.add(x, y, z, speck, size * (m.yaw < 0 ? -1 : 1), size, 0.5, 0.12, 0, 0, 0, 0, t, alpha);
      return;
    }
    if (this.furs.pronta(kind)) return this.fur(b, m, x, y, z, k, alpha);
    // I palchi cadono in autunno e ricrescono in primavera.
    const antlers = kind === 'capriolo' && !m.a.female && mature(m.a) && this.season < 3;
    const up = kind === 'marmotta' && m.go < 0.2 && (m.act === 'sentinella' || m.act === 'allerta' || (m.act === 'niente' && m.a.state === 'esplora')) && m.pose[C.dead] < 0.01;
    this.knit(b, () => drawFigure(this.mesh, m, { x, y, z, size, tint: t, alpha, fine: this.cam.zoom * size > 55, antlers }, k, up));
  }

  /** Lo stesso animale in tre dimensioni, con la pelliccia. */
  private fur(b: Batch, m: Moto, x: number, y: number, z: number, k: number, alpha: number): void {
    const { a } = m;
    const kind = a.kind as Beast;
    const size = SIZE[kind] * k;
    const altro = haForma(kind);
    const body = (m.corpo ??= altro ? new Vivente(kind, m) : new Corpo3D(kind, m));
    const young = VERT[kind].adult ? sat(1 - a.age / VERT[kind].adult) : 0;
    const upright = kind === 'marmotta' && m.go < 0.2 && (m.act === 'sentinella' || m.act === 'allerta' || (m.act === 'niente' && a.state === 'esplora')) && m.pose[C.dead] < 0.01;
    const wish = { dir: m.dir ?? a.dir, ritta: upright, unita: altro ? (kind === 'vipera' ? 7.6 * k : kind === 'biscia' ? 9.8 * k : size * forma(kind).lungo) : unita(kind, size), testa: 1 + 0.28 * young };
    if (body instanceof Vivente) {
      // Il picchio sta aggrappato al tronco, girato verso il legno.
      body.tronco = kind === 'picchio' && !a.moving && z > 3 && !this.lens && m.pose[C.dead] < 0.1;
      if (body.tronco) wish.dir = a.id % 2 ? Math.PI + 0.45 : -0.45;
    }
    body.avanza(x, y, this.dt, wish);
    // Fuori dallo schermo il corpo si muove, ma non si disegna.
    const [sx, sy] = this.toScreen(x, y, z);
    const edge = size * this.cam.zoom * 0.75;
    if (sx < -edge || sx > this.width + edge || sy < -edge || sy > this.height + edge * 1.4) return;
    const antlers = kind === 'capriolo' ? !a.female && mature(a) && this.season < 3 : kind === 'cinghiale' ? !a.female && mature(a) : true;
    this.coats.push({
      kind, x, y, z, unit: wish.unita, bones: body.posa(wish), tint: this.tone ?? WHITE, alpha, lid: altro ? (m.act === 'dorme' || m.pose[C.dead] > 0.5 || (m.t * 0.27 + a.id * 0.37) % 1 < 0.04 ? 1 : 0) : sat(m.get(C.lid)), horns: antlers,
      stripe: kind === 'cinghiale' ? smooth(0.55, 0.35, a.age / VERT.cinghiale.adult) : 0, above: b === this.top, glow: this.lens ? 0.5 : 0,
    });
    b.spans.push({ at: b.n, from: -1, to: -1, fur: this.coats.length - 1 });
    if (m.prey) {
      const [nx, ny, nz] = body.muso;
      const south = -ny * wish.unita;
      const place: Placing = { x, y, z, ux: nx < 0 ? -1 : 1, uy: 1, cx: 0, gy: 0, tint: WHITE, alpha, fine: true };
      this.knit(b, () => carry(this.mesh, m.prey!, place, nx * wish.unita * 0.96, nz * wish.unita * 0.785 - south * PERSP, size * 0.75, m.t));
    }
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
      unclip(w, list, still.map((c) => outline({ id: -1, kind: c.kind, age: 1e4, genes: { size: 1 } } as Animal, c.x, c.y, c.dir)));
      if (this.cam.zoom > 5) unclip(w, fish);
    }
    const hide = new Map<number, number>();
    const look = (x: number, y: number, z: number, full: boolean): void => {
      w.treesNear(x, y + 30, 48, (t) => {
        if (t.state === 'tronco' || t.y <= y) return;
        const h = TREE_H * t.s;
        const up = (t.y - y) * PERSP + z;
        const wide = h * (t.sp === 2 ? 0.3 : t.sp === 3 ? 0.42 : 0.44);
        const v = smooth(wide + 5, wide - 1, Math.abs(t.x - x)) * smooth(h + 6, h - 4, up);
        if (v > 0) hide.set(t.id, Math.max(hide.get(t.id) ?? 0, v * (full ? 1 : 0.72)));
      });
    };
    const near = smooth(4, 8, this.cam.zoom);
    if (near > 0) for (const s of list) look(s.x, s.y, 0, false);
    const chosen = this.selected ? w.animal(this.selected) : undefined;
    if (chosen && this.cam.zoom > 2.5) look(mix(chosen.px, chosen.x, k), mix(chosen.py, chosen.y, k), mix(chosen.pz, chosen.z, k), true);
    // Si schiariscono e tornano pieni con calma, mai di scatto.
    const e = 1 - Math.exp(-this.dt * 4);
    for (const id of hide.keys()) if (!this.veils.has(id)) this.veils.set(id, [0]);
    for (const [id, v] of this.veils) {
      const goal = (hide.get(id) ?? 0) * (chosen && (hide.get(id) ?? 0) > 0.73 ? 1 : near);
      v[0] += (goal - v[0]) * e;
      if (v[0] < 0.004 && !goal) this.veils.delete(id);
    }
  }

  private beast(w: World, a: Animal & { kind: Beast }, k: number, visible: (x: number, y: number, m?: number) => boolean): void {
    const v = VERT[a.kind];
    // I cicognini stanno sul nido, in vista e un po' stretti.
    const chick = a.age < v.wean;
    let x = mix(a.px, a.x, k) + (chick ? ((a.id % 5) - 2) * 1.2 : 0);
    let y = mix(a.py, a.y, k);
    let z = mix(a.pz, a.z, k);
    if (!visible(x, y, 14 + z)) return;
    const shut = hidden(a);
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
    if (m.seen <= 0) return void m.advance(x, y, z, this.dt, this.sim);
    const grown = this.growth(a);
    const size = SIZE[a.kind] * a.genes.size * grown;

    const moved = m.advance(x, y, z, this.dt, this.sim);
    if (a.meals > m.meals) {
      if (!m.shot || m.shot === 'balzo') m.play('morso');
      m.meals = a.meals;
    }
    if (a.cargo > 0 && !m.prey && a.state === 'porta cibo ai piccoli') {
      m.prey = { kind: v.mass > 0.35 || a.kind === 'allocco' ? 'topo' : 'bruco', genes: a.genes } as Animal;
      m.preyT = 0.5;
    } else if (m.prey && !m.prey.id && a.cargo > 0) m.preyT = 0.5;
    think(m, a.kind, size, moved, this.dt, false);
    if (m.seen < 1) m.want[C.crouch] = Math.max(m.want[C.crouch], 0.8);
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
    if (m.act === 'strappa') {
      const c = w.corpses.find((o) => o.full && Math.abs(o.x - a.x) + Math.abs(o.y - a.y) < 6);
      if (c) m.dir = Math.atan2(c.y - (y + ty), c.x - (x + tx));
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
    const k2 = a.genes.size * grown * (0.8 + 0.2 * alpha);
    const leap = Math.max(0, m.get(C.dz)) * size;
    this.flat.add(x + z * 0.25, y, 0, S.shadow, size * 0.85, size * 0.3, 0.5, 0.5, 0, 0, 0, 0, BLACK, (0.5 * alpha) / (1 + z * 0.05 + leap * 0.12));
    if (a.id === this.selected) {
      const s = size * 1.25 + Math.sin(this.tempo * 3) * 0.2;
      this.top.add(x, y, z + size * (a.kind === 'cinciallegra' ? 0.2 : 0.35), S.ring, s, s, 0.5, 0.5, 0, 0, 0, 1, [0.78, 0.2, 0.12], 0.95);
    }
    if (!a.moving && z > 3 && (a.kind === 'picchio' || a.kind === 'scoiattolo')) m.side = a.id % 2 ? -1 : 1;
    this.coat(a);
    // Gli uccelli in quota passano sopra a tutto.
    this.figure(z > 6 ? this.top : this.row(y + 0.6), m, x, y, z, k2, alpha);
    this.tone = null;
    const now = this.tempo;
    if (a.state.startsWith('canta') && !a.moving && this.cam.zoom > 8) {
      // Il canto, scritto sul rigo: chi ha imparato un altro dialetto ha note di un altro colore.
      for (let i = 0; i < 2; i++) {
        const t = (now * 0.4 + a.id * 0.37 + i * 0.5) % 1;
        this.top.add(x + 1.6 + t * 2.4, y, z + size * 0.7 + t * 2.6 + Math.sin(now * 3 + i) * 0.3, N.song, 1.5, 1.5, 0.5, 0.5, Math.sin(now * 2 + i) * 0.2, 0, 0, 0.3, hsl(a.song * 0.85, 0.9, 1.4), Math.sin(t * Math.PI) * 0.9);
      }
    }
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
    // Dentro le lenti si vede bene anche di notte.
    for (let i = from; i < this.top.n; i++) this.top.data[i * STRIDE + 11] = Math.max(0.5, this.top.data[i * STRIDE + 11]);
  }

  private fillLenses(w: World, now: number, visible: (x: number, y: number, m?: number) => boolean, zoom: number, chosen: Animal | undefined): void {
    const open = (x: number, y: number, z: number, r: number, ids: number[], nest = 0): void => {
      this.top.add(x, y, z, B.lens, r * 2.1, r * 2.1, 0.5, 0.5, 0, 0, 0, 0.55, WHITE, 1);
      const [sx, sy] = this.toScreen(x, y, z);
      this.lenses.push({ x: sx, y: sy, r: r * zoom, ids, nest });
      if (chosen && ids.includes(chosen.id)) this.top.add(x, y, z, S.ring, r * 2.35, r * 2.35, 0.5, 0.5, 0, 0, 0, 1, [0.78, 0.2, 0.12], 0.95);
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

  private aim(first: number): void {
    const gl = this.gl;
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, first * STRIDE * 4 + i * 16);
  }
  private flush(b: Batch): void {
    if (!b.n && !b.spans.length) return;
    const gl = this.gl;
    const size = b.n * STRIDE;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    if (size > this.capacity) this.capacity = Math.ceil(size * 1.4);
    gl.bufferData(gl.ARRAY_BUFFER, this.capacity * 4, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data, 0, size);
    let from = 0;
    const plain = (to: number): void => {
      if (to <= from) return;
      this.aim(from);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
      from = to;
    };
    for (let i = 0; i < b.spans.length; i++) {
      const s = b.spans[i];
      plain(s.at);
      if (s.fur !== undefined) this.furs.disegna(this.coats[s.fur]);
      else {
        gl.useProgram(this.skinned.p);
        gl.bindVertexArray(this.meshVao);
        gl.drawElements(gl.TRIANGLES, s.to - s.from, gl.UNSIGNED_INT, s.from * 4);
      }
      gl.useProgram(this.sprite.p);
      gl.bindVertexArray(this.spriteVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    }
    plain(b.n);
  }

  private bind(unit: number, tex: WebGLTexture): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
  }

  /** k: frazione tra un passo di simulazione e il successivo. */
  draw(w: World, k: number, now: number): void {
    this.resize();
    const gl = this.gl;
    const cam = this.cam;
    const time = w.time + k * 0.1;
    const hour = ((time % 40) / 40) * 24;
    const sun = Math.sin(((hour - 6) / 12) * Math.PI);
    const day = smooth(-0.15, 0.4, sun);
    const night = 1 - smooth(-0.3, 0.12, sun);
    const golden = smooth(-0.22, 0.06, sun) * (1 - smooth(0.14, 0.62, sun));
    const wet = w.rain > 0 ? sat(w.rain) : 0;
    let light = mix3([0.4, 0.48, 0.66], [1.03, 1.01, 0.96], day);
    light = mix3(light, [1.1, 0.83, 0.63], golden * 0.78 * (1 - wet));
    light = mix3(light, mix3([0.3, 0.38, 0.6], [0.76, 0.81, 0.86], day), wet * 0.75);
    const phase = w.yearPhase * 4;
    const around = (c: number): number => Math.max(0, 1 - Math.abs(((phase - c + 6) % 4) - 2));
    const season = [around(0.5), around(1.5), smooth(1.9, 2.5, phase) * (1 - smooth(2.9, 3.5, phase)), smooth(2.8, 3.3, phase) + (1 - smooth(0, 0.35, phase))].map(sat);

    this.season = w.season;
    this.uploadField(w);
    this.compose(w, k, now, night);

    const halfX = this.width / 2 / cam.zoom;
    const halfY = this.height / 2 / cam.zoom;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene!.fb);
    gl.viewport(0, 0, this.scene!.w, this.scene!.h);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    const clouds = 0.24 * day * (1 - wet);
    const g = this.ground;
    gl.useProgram(g.p);
    gl.bindVertexArray(this.quad);
    this.bind(1, this.terraTex);
    gl.uniform1i(g.u.uTerra, 1);
    this.bind(0, this.fieldTex);
    gl.uniform1i(g.u.uField, 0);
    gl.uniform1fv(g.u['uSnows[0]'], w.snows);
    gl.uniform2f(g.u.uCam, cam.x, cam.y);
    gl.uniform2f(g.u.uHalf, halfX, halfY / PERSP);
    gl.uniform2f(g.u.uSize, W, H);
    gl.uniform4f(g.u.uSeason, season[0], season[1], season[2], season[3]);
    this.bind(2, this.acquaTex);
    gl.uniform1i(g.u.uAcqua, 2);
    this.bind(3, this.suoloTex);
    gl.uniform1i(g.u.uSuolo, 3);
    this.bind(4, this.landTex);
    gl.uniform1i(g.u.uLand, 4);
    gl.uniform1i(g.u.uLayer, LAYERS.indexOf(this.layer));
    gl.uniform1fv(g.u['uLevels[0]'], w.levels);
    gl.uniform1fv(g.u['uBrims[0]'], w.brims);
    gl.uniform1fv(g.u['uAlgae[0]'], w.algae);
    const sky = mix3(mix3([0.1, 0.14, 0.3], [0.62, 0.78, 0.88], day), [0.98, 0.68, 0.46], golden * 0.8);
    gl.uniform3f(g.u.uSky, ...sky);
    gl.uniform1f(g.u.uNight, night);
    gl.uniform3f(g.u.uLight, ...light);
    gl.uniform1f(g.u.uTime, now);
    gl.uniform1f(g.u.uClouds, clouds);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // Le maglie degli animali si caricano una volta sola e si disegnano a tratti.
    const mesh = this.mesh;
    gl.bindVertexArray(this.meshVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshVerts);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data.subarray(0, mesh.verts * VERT_N), gl.STREAM_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index.subarray(0, mesh.count), gl.STREAM_DRAW);
    this.bind(0, this.atlasTex);
    this.bind(2, this.atlas2);
    this.bind(3, this.atlas3);
    const rim = golden * (1 - wet) * 0.42;
    for (const s of [this.skinned, this.sprite]) {
      gl.useProgram(s.p);
      gl.uniform1i(s.u.uAtlas, 0);
      gl.uniform1i(s.u.uAtlas2, 2);
      gl.uniform1i(s.u.uAtlas3, 3);
      gl.uniform2f(s.u.uCam, cam.x, cam.y * PERSP);
      gl.uniform2f(s.u.uScale, 1 / halfX, 1 / halfY);
      gl.uniform1f(s.u.uTime, now);
      gl.uniform1f(s.u.uWind, 0.75 + wet * 0.9);
      gl.uniform4f(s.u.uSeason, season[0], season[1], season[2], season[3]);
      gl.uniform1fv(s.u['uSnows[0]'], w.snows);
      gl.uniform1i(s.u.uTerra, 1);
      gl.uniform2f(s.u.uSize, W, H);
      gl.uniform3f(s.u.uLight, ...light);
      gl.uniform1f(s.u.uClouds, clouds);
      gl.uniform3f(s.u.uGlow, rim, rim * 0.62, rim * 0.22);
      gl.uniform1f(s.u.uIsShadow, 0);
    }
    // Il sole gira: la luce sul pelo viene dalla stessa parte da cui cadono le ombre.
    const from = day > 0.08 ? Math.max(-0.75, Math.min(0.75, (12 - hour) / 8)) : -0.35;
    this.furs.prepara({ cam: [cam.x, cam.y * PERSP], scale: [1 / halfX, 1 / halfY], zoom: cam.zoom, dpr: this.dpr, far: halfY / PERSP + 120, size: [W, H], snows: w.snows, light, time: now, clouds, glow: [rim, rim * 0.62, rim * 0.22], sun: [from, -0.32, 0.95] });
    const s = this.sprite;
    gl.useProgram(s.p);
    gl.bindVertexArray(this.spriteVao);

    gl.uniform1f(s.u.uIsShadow, 0);
    this.flush(this.flat);
    // Ombre proiettate: lunghe all'alba e al tramonto, corte a mezzogiorno.
    if (day > 0.08 && wet < 0.7) {
      const side = (hour - 12) / 6;
      gl.uniform1f(s.u.uIsShadow, 1);
      gl.uniform2f(s.u.uShadow, side * 1.15, 0.16 + 0.16 * (1 - Math.abs(side)));
      this.flush(this.shade);
      gl.uniform1f(s.u.uIsShadow, 0);
    }

    const [x0, y0] = this.toWorld(0, 0);
    const [x1, y1] = this.toWorld(this.width, this.height);
    const out = this.out;
    out.clear();
    const r0 = Math.max(0, Math.floor((y0 - 1) / ROW));
    const r1 = Math.min(NROWS - 1, Math.floor((y1 + HEADROOM * 1.6) / ROW));
    const lastGrass = Math.floor((y1 + 36) / ROW);
    const { data: gr, start } = this.lawns[cam.zoom < 2.8 ? 2 : cam.zoom < 6.5 ? 1 : 0];
    for (let r = r0; r <= r1; r++) {
      const a = r > lastGrass ? 0 : this.lower(gr, start[r], start[r + 1], x0 - 12);
      const b = r > lastGrass ? 0 : this.lower(gr, a, start[r + 1], x1 + 12);
      if (b > a) {
        out.room(b - a);
        out.data.set(gr.subarray(a * STRIDE, b * STRIDE), out.n * STRIDE);
        out.n += b - a;
      }
      const row = this.rows[r];
      if (row.n || row.spans.length) {
        for (const s of row.spans) {
          const last = out.spans[out.spans.length - 1];
          if (last && last.fur === undefined && s.fur === undefined && last.at === out.n + s.at && last.to === s.from) last.to = s.to;
          else out.spans.push({ at: out.n + s.at, from: s.from, to: s.to, fur: s.fur });
        }
        out.room(row.n);
        out.data.set(row.data.subarray(0, row.n * STRIDE), out.n * STRIDE);
        out.n += row.n;
      }
    }
    this.flush(out);
    this.flush(this.top);
    gl.disable(gl.BLEND);

    // Bagliore
    const bl = this.blur;
    gl.useProgram(bl.p);
    gl.bindVertexArray(this.quad);
    gl.uniform1i(bl.u.uTex, 0);
    const pass = (src: WebGLTexture, dst: Target, dx: number, dy: number, th: number): void => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, dst.w, dst.h);
      this.bind(0, src);
      gl.uniform2f(bl.u.uDir, dx / dst.w, dy / dst.h);
      gl.uniform1f(bl.u.uThreshold, th);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    pass(this.scene!.tex, this.bloomA!, 1, 0, mix(0.8, 0.5, night));
    pass(this.bloomA!.tex, this.bloomB!, 0, 1, 0);
    pass(this.bloomB!.tex, this.bloomA!, 2.4, 0, 0);
    pass(this.bloomA!.tex, this.bloomB!, 0, 2.4, 0);

    const p = this.post;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(p.p);
    this.bind(0, this.scene!.tex);
    this.bind(1, this.bloomB!.tex);
    gl.uniform1i(p.u.uTex, 0);
    gl.uniform1i(p.u.uBloom, 1);
    gl.uniform2f(p.u.uPx, 1 / this.scene!.w, 1 / this.scene!.h);
    gl.uniform1f(p.u.uBloomK, mix(0.16, 0.95, night) + golden * 0.18);
    gl.uniform1f(p.u.uTilt, smooth(12, 40, cam.zoom) * 7 * this.dpr);
    gl.uniform1f(p.u.uTime, now);
    const dawn = smooth(4.4, 6.4, hour) * (1 - smooth(7.2, 9.6, hour));
    gl.uniform1f(p.u.uFog, Math.max(dawn * 0.75, wet * 0.42, night * 0.22));
    gl.uniform3f(p.u.uFogColor, ...mix3(mix3([0.13, 0.18, 0.32], [0.86, 0.87, 0.86], day), [1, 0.86, 0.7], golden * 0.75));
    gl.uniform1f(p.u.uRays, golden * (1 - wet) * 0.3 + day * 0.04);
    gl.uniform3f(p.u.uRayColor, 1, 0.78, 0.46);
    gl.uniform2f(p.u.uCam, cam.x, cam.y);
    gl.uniform2f(p.u.uHalf, halfX, halfY / PERSP);
    gl.uniform1f(p.u.uAspect, this.width / this.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (this.dirs.size > w.animals.length * 2 + 200) this.dirs.clear();
  }

  private lower(gr: Float32Array, a: number, b: number, x: number): number {
    while (a < b) {
      const m = (a + b) >> 1;
      if (gr[m * STRIDE] < x) a = m + 1;
      else b = m;
    }
    return a;
  }
}
