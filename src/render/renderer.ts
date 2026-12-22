import { Rng, hashCode, makeNoise } from '../sim/rng.ts';
import { isBeast } from '../sim/fauna.ts';
import { ANIMALS, FLOWERS, VERT, type Beast } from '../sim/species.ts';
import { hidden, mature, CELL, YEAR, GH, GW, H, W, World, type Animal, type Corpse, type Tree } from '../sim/world.ts';
import { BLUR_FS, GROUND_FS, GROUND_VS, PERSP, POST_FS, QUAD_VS, SPRITE_FS, SPRITE_VS } from './shaders.ts';
import { B } from './bosco.ts';
import { S, drawAtlas } from './sprites.ts';

const STRIDE = 16;
const ROW = 0.5;
const NROWS = Math.ceil(H / ROW) + 2;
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
  data = new Float32Array(4096 * STRIDE);
  n = 0;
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
};
/** Orme: distanza tra una e l'altra, e grandezza. */
const PRINT: Partial<Record<Beast, [number, number]>> = { topo: [1.4, 0.9], lepre: [3.4, 1.7], riccio: [1.4, 0.9], volpe: [2.6, 1.9], capriolo: [3, 1.7], lupo: [3.2, 2.5], orso: [4, 4] };
const PELT: Partial<Record<Beast, RGB>> = { lupo: [0.95, 1, 1.05], volpe: [1.3, 0.95, 0.72], orso: [0.72, 0.68, 0.64], lepre: [1.1, 1.1, 1], riccio: [0.7, 0.7, 0.65], cicogna: [1.7, 2, 2.4] };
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
const WHITE: RGB = [1, 1, 1];
const BLACK: RGB = [0.04, 0.05, 0.08];

export class Renderer {
  readonly atlas = drawAtlas();
  readonly cam: Camera = { x: W / 2, y: H / 2, zoom: 8 };
  width = 1;
  height = 1;
  selected = 0;
  /** Mostra l'interno di nidi, tane e rifugi. */
  xray = false;
  private season = 0;
  lenses: Lens[] = [];
  private flips = new Map<number, number>();
  private prints: { x: number; y: number; s: number; r: number }[] = [];
  private lastPrint = new Map<number, [number, number]>();
  /** La stessa erba con meno ciuffi, più grandi: da lontano basta. */
  private farGrass = new Float32Array(0);
  private farStart = new Int32Array(NROWS + 1);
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
  private field = new Uint8Array(GW * GH * 4);
  private fieldTick = -999;
  private scene: Target | null = null;
  private bloomA: Target | null = null;
  private bloomB: Target | null = null;
  private dpr = 1;
  private rows: Batch[] = Array.from({ length: NROWS }, () => new Batch());
  private flat = new Batch();
  private shade = new Batch();
  private top = new Batch();
  private out = new Batch();
  private grass = new Float32Array(0);
  private grassStart = new Int32Array(NROWS + 1);
  private dirs = new Map<number, number>();
  private flies: { x: number; y: number; p: number }[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.ground = this.program(GROUND_VS, GROUND_FS);
    this.sprite = this.program(SPRITE_VS, SPRITE_FS);
    this.blur = this.program(QUAD_VS, BLUR_FS);
    this.post = this.program(QUAD_VS, POST_FS);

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

    this.atlasTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // Oltre il quinto livello le celle vicine si mescolerebbero.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);

    this.fieldTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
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
    gl.bindAttribLocation(p, 0, vs === SPRITE_VS ? 'aCorner' : 'aPos');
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

  private target(old: Target | null, w: number, h: number): Target {
    const gl = this.gl;
    if (old) {
      gl.deleteTexture(old.tex);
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
    return { fb, tex, w, h };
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
    this.scene = this.target(this.scene, pw, ph);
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
    const r = new Rng(hashCode(`erba-${world.code}`));
    const noise = makeNoise(hashCode(world.code) ^ 77);
    const items: { row: number; x: number; v: number[] }[] = [];
    const put = (x: number, y: number, cell: number, w: number, h: number, sway: number, kind: number, c: RGB, z = 0): void => {
      items.push({ row: Math.min(NROWS - 1, Math.max(0, Math.floor(y / ROW))), x, v: [x, y, z, cell, w, h, 0.5, 0.02, 0, sway, kind, 0, ...c, 1] });
    };
    for (let y = 2; y < H - 1; y += 1.05) {
      for (let x = 3; x < W - 3; x += 1.35) {
        const gx = x + r.gauss() * 0.7;
        const gy = y + r.gauss() * 0.5;
        const k = world.cell(gx, gy);
        const pond = world.pond[k];
        const e = Math.min(gx, gy * 1.1, W - gx, (H - gy) * 1.1);
        const m = world.baseMoist[k];
        const clump = noise(gx * 0.09, gy * 0.12);
        if (pond < 1.1 || e < 6 + r.range(0, 6)) continue;
        if (!r.chance((clump * 1.15 - 0.12) * (1 - 0.6 * world.shade[k]))) continue;
        const h = (1.15 + clump * 1.5 + m * 0.8) * r.range(0.75, 1.25);
        const spiky = r.chance(0.06) && clump > 0.45;
        const g = sat(m * 1.05 + r.gauss() * 0.1);
        const c = mix3([0.93, 0.87, 0.5], [0.55, 0.76, 0.38], g).map((v) => v * r.range(0.9, 1.1)) as RGB;
        put(gx, gy, S.grass + (spiky ? r.int(5, 7) : r.int(0, 4)), h * (spiky ? 1.5 : 1.25), h * (spiky ? 1.75 : 1), 1, 1, c);
      }
    }
    for (let i = 0; i < 5200; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const pond = world.pond[world.cell(x, y)];
      if (pond > 0.94 && pond < 1.1 && r.chance(0.4)) {
        const h = r.range(5, 8);
        put(x, y, S.reed + r.int(0, 1), h * 0.8, h, 0.55, 0, [1, 1, 1]);
      }
    }
    for (let i = 0; i < 330; i++) {
      const x = r.range(12, W - 12);
      const y = r.range(12, H - 12);
      if (world.pond[world.cell(x, y)] < 1.15 || world.nests.some((n) => Math.hypot(n.x - x, n.y - y) < 7)) continue;
      const wood = world.shade[world.cell(x, y)] > 0.15;
      const t = r.next();
      if (!wood && r.chance(0.35)) continue;
      if (t < (wood ? 0.15 : 0.6)) {
        const s = r.range(1.8, 4.6);
        put(x, y, S.rock + r.int(0, 1), s, s * 0.85, 0, 0, WHITE);
      } else if (t < 0.75) {
        const s = r.range(4, 6.4);
        put(x, y, S.fern, s, s, 0.4, 0, [0.95, 1, 0.9]);
      } else put(x, y, S.mushroom, 1.9, 1.9, 0, 0, WHITE);
    }
    this.lilies = [];
    for (let i = 0; i < 1500 && this.lilies.length < 64; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const d = world.pond[world.cell(x, y)];
      if (d < 0.82 && d > 0.3 && !this.lilies.some((l) => Math.hypot(l.x - x, l.y - y) < 3)) {
        this.lilies.push({ x, y, s: r.range(1.8, 3.4), rot: r.range(-0.5, 0.5), flower: r.chance(0.35) });
      }
    }
    items.sort((a, b) => a.row - b.row || a.x - b.x);
    const bake = (list: typeof items, start: Int32Array, k: number): Float32Array<ArrayBuffer> => {
      const data = new Float32Array(list.length * STRIDE);
      list.forEach((it, i) => {
        data.set(it.v, i * STRIDE);
        data[i * STRIDE + 4] *= k;
        data[i * STRIDE + 5] *= k;
      });
      start.fill(list.length);
      for (let i = list.length - 1; i >= 0; i--) start[list[i].row] = i;
      for (let n = NROWS - 1; n >= 0; n--) start[n] = Math.min(start[n], start[n + 1]);
      return data;
    };
    this.grass = bake(items, this.grassStart, 1);
    this.farGrass = bake(items.filter((it, i) => it.v[3] >= 48 || i % 4 === 0), this.farStart, 1.35);
    this.prints = [];
    this.lastPrint.clear();
    this.flips.clear();
    this.flies = Array.from({ length: 900 }, () => ({ x: r.range(12, W - 12), y: r.range(12, H - 12), p: r.range(0, 100) }));
    this.fieldTick = -999;
    this.dirs.clear();
  }
  private lilies: { x: number; y: number; s: number; rot: number; flower: boolean }[] = [];

  private uploadField(w: World): void {
    if (Math.abs(w.tick - this.fieldTick) < 10) return;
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
      this.field[k * 4 + 2] = Math.min(255, w.pond[k] * 127.5);
      this.field[k * 4 + 3] = poison * 255;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.field);
  }

  // --------------------------------------------------------------- comporre

  private row(y: number): Batch {
    return this.rows[Math.min(NROWS - 1, Math.max(0, Math.floor(y / ROW)))];
  }

  private compose(w: World, k: number, now: number, night: number): void {
    for (const b of this.rows) b.n = 0;
    this.flat.n = this.shade.n = this.top.n = 0;
    const [x0, y0] = this.toWorld(0, 0);
    const [x1, y1] = this.toWorld(this.width, this.height);
    const zoom = this.cam.zoom;
    const visible = (x: number, y: number, m = 6): boolean => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m * 2.6;

    for (const l of this.lilies) {
      if (!visible(l.x, l.y) || !w.isWater(l.x, l.y)) continue;
      const bob = Math.sin(now * 0.7 + l.x) * 0.06;
      const cold = sat(1 - w.act) * 0.6;
      this.flat.add(l.x, l.y, bob, S.lily, l.s, l.s, 0.5, 0.5, l.rot, 0, 0, 0, mix3(WHITE, [0.8, 0.65, 0.4], cold), 1);
      if (l.flower && w.act > 0.6) this.row(l.y).add(l.x, l.y, bob, S.lilyFlower, l.s * 0.75, l.s * 0.75, 0.5, 0.2, 0, 0, 0, 0, WHITE, 1);
    }
    if (w.rain > 0 && w.temp >= 4) {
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

    this.wood(w, x0, y0, x1, y1);
    this.plants(w, visible, zoom, now);
    for (const c of w.corpses) {
      if (!visible(c.x, c.y, 14) || c.kind === 'girino') continue;
      if (c.full) this.carcass(c);
      else this.body(this.row(c.y + 0.8), c.kind, c.x, c.y, 0.1, 2.4, 0.8, 1, sat(1 - c.t / 45) * 0.8, now, 0, 0, false);
    }
    this.footprints(w, visible);
    for (const a of w.animals) {
      if (isBeast(a)) this.beast(a, k, now, visible);
      else this.creature(w, a, k, now, visible);
    }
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
      const snow = w.temp < 4;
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

  private plants(w: World, visible: (x: number, y: number, m?: number) => boolean, zoom: number, now: number): void {
    const cold = sat(1 - w.act);
    // Da lontano le corolle sono un po' più grandi, così il prato resta fiorito a ogni distanza.
    const far = 1.18 + 0.55 * (1 - smooth(7, 26, zoom));
    for (const p of w.plants) {
      if (!visible(p.x, p.y, 8)) continue;
      const f = FLOWERS[p.sp];
      const top = w.plantTop(p);
      const b = this.row(p.y);
      const weak = sat(1 - p.health * 1.7);
      const green = mix3(WHITE, [1.02, 0.78, 0.5], Math.max(cold * 0.85, weak));
      const sw = top * (p.sp === 4 ? 0.95 : 0.85);
      b.add(p.x, p.y, 0, S.stem + p.sp, sw, top, 0.5, 0.015, 0, 1, 0, 0, green, 1);
      if (zoom > 6) this.shade.add(p.x, p.y, 0, S.stem + p.sp, sw, top, 0.5, 0.015, 0, 1, 0, 0, WHITE, 1);
      if (p.bloom > 0.12) {
        const s = f.head * far * (0.75 + 0.25 * p.tall) * (0.35 + 0.65 * smooth(0.1, 0.7, p.bloom));
        const c = hsl(p.hue, f.sat, f.light);
        const pale = Math.max(...c);
        const tint = mix3([c[0] / pale, c[1] / pale, c[2] / pale], c, 0.45);
        const rot = Math.sin(p.id * 3.7) * (p.sp === 4 ? 0.12 : 0.5);
        const squash = p.sp === 4 ? 1.05 : 0.8;
        const ay = p.sp === 4 ? 0.32 : 0.5;
        b.add(p.x, p.y, top, S.petals + p.sp, s, s * squash, 0.5, ay, rot, 1, 0, 0, mix3(tint, [0.75, 0.6, 0.45], weak * 0.6), 1);
        b.add(p.x, p.y, top, S.heart + p.sp, s, s * squash, 0.5, ay, rot, 1, 0, 0, WHITE, 1);
        if (zoom > 6) this.shade.add(p.x, p.y, top, S.petals + p.sp, s, s * 0.8, 0.5, 0.5, rot, 1, 0, 0, WHITE, 1);
      } else if (p.size > 0.5) {
        const over = (w.yearPhase - f.bloom[0] + 1) % 1 < 0.6;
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
    const x = mix(a.px, a.x, k);
    const y = mix(a.py, a.y, k);
    let z = mix(a.pz, a.z, k);
    if (!visible(x, y)) return;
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
    const wet = (a.kind === 'rana' || a.kind === 'girino') && w.isWater(x, y);
    // Chi cammina è disegnato appena sopra l'erba davanti a sé, altrimenti sparirebbe.
    const lift = z < 0.6 ? 1.1 : 0.35;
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
    if (a.kind === 'uovo') return this.eggs(a, x, y, z, now);
    if (a.kind === 'rana' && a.state === 'lancia la lingua') {
      const dx = a.tx - x;
      const dy = -(a.ty - y) * PERSP + 1.2 * a.timer;
      const len = Math.hypot(dx, dy) * Math.sin(sat(1 - a.timer / 0.7) * Math.PI);
      this.row(y + 1.2).add(x, y, z + 0.4, S.tongue, 0.32, len, 0.5, 0, Math.atan2(-dx, dy), 0, 0, 0, WHITE, 1);
    }
    // In acqua si disegna sotto la vegetazione; d'inverno si intravede appena sul fondo.
    const deep = a.state.startsWith('sverna') ? 0.4 : 0.92;
    this.body(wet ? this.flat : this.row(y + lift), a.kind, x, y, z, climb && !info.flies ? -Math.PI / 2 : dir, a.genes.size * grown, a.genes.hue, wet ? deep : 1, now, a.id, a.load, a.moving && (a.kind !== 'rana' || z > 0.15 || wet), a.female);
  }

  /** Prima la pelliccia, poi solo ossa, infine più niente. */
  private carcass(c: Corpse): void {
    const kind = c.kind as Beast;
    const s = SIZE[kind] * (kind === 'capriolo' ? 0.95 : 0.85);
    const f = Math.cos(c.dir) < 0 ? -1 : 1;
    const left = c.meat > 0 ? c.meat / c.full : 0;
    const row = this.row(c.y);
    this.flat.add(c.x, c.y, 0, S.shadow, s, s * 0.36, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.4 * (left ? 1 : 0.4));
    if (left < 0.6) row.add(c.x, c.y, 0, B.bones, s * f, s, 0.5, 0.18, 0, 0, 0, 0, WHITE, left ? 1 : sat((170 - c.t) / 50));
    if (left) row.add(c.x, c.y, 0, B.carcass, s * f, s, 0.5, 0.18, 0, 0, 0, 0, PELT[kind] ?? WHITE, smooth(0.05, 0.55, left));
  }

  private eggs(a: Animal, x: number, y: number, z: number, now: number): void {
    const s = 0.75 + 0.06 * a.clutch;
    if (a.of === 'rana') this.flat.add(x, y, 0, S.spawn, s * 2.1 + 0.1 * Math.sin(now + a.id), s * 1.6, 0.5, 0.5, a.id, 0, 0, 0, WHITE, 0.95);
    else if (a.of === 'lucertola' || a.of === 'biscia') {
      // Mezze sepolte nella terra.
      for (let i = 0; i < Math.min(6, a.clutch); i++) this.row(y + 0.3).add(x + Math.cos(i * 2.4 + a.id) * 0.7, y, Math.sin(i * 2.4 + a.id) * 0.3 - 0.1, B.egg, 0.75, 0.95, 0.5, 0.3, i * 2.4, 0, 0, 0, WHITE, 1);
    } else {
      const cell = a.of === 'farfalla' ? S.eggsButterfly : a.of === 'coccinella' ? S.eggsLadybug : S.eggSac;
      this.row(y + 0.35).add(x, y, z, cell, s, s, 0.5, 0.5, Math.sin(a.id) * 0.4, z > 0.8 ? 0.5 : 0, 0, 0, WHITE, 1);
    }
  }

  /** Compone un insetto dalle sue parti. Visto dall'alto, come in una teca entomologica. */
  private body(b: Batch, kind: Animal['kind'], x: number, y: number, z: number, dir: number, size: number, hue: number, alpha: number, now: number, id: number, load: number, moving: boolean, female = false): void {
    const vx = Math.cos(dir);
    const vy = -Math.sin(dir) * PERSP;
    const rot = Math.atan2(-vx, vy);
    const on = z > 0.8 ? 0.5 : 0;
    const part = (cell: number, w: number, h: number, ax: number, ay: number, r = rot, c: RGB = WHITE, a = alpha, dx = 0, dz = 0): void => b.add(x + dx, y, z + dz, cell, w, h, ax, ay, r, on, 0, 0, c, a);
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
        part(S.grub, s, s, 0.5, 0.5, rot + (moving ? Math.sin(now * 9 + id) * 0.14 : 0));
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
      case 'rana':
        part(moving ? S.frogLeap : S.frog, 3.7 * size, 3.7 * size, 0.5, 0.5);
        break;
      case 'coccinella': {
        const s = 1.12 * size;
        if (moving && z > 0.8) {
          const f = 0.8 + Math.sin(now * 60 + id) * 0.2;
          part(S.beeWing, s * f, s * 0.7, 0.02, 0.5, rot - 0.3, WHITE, alpha * 0.6);
          part(S.beeWing, -s * f, s * 0.7, 0.02, 0.5, rot + 0.3, WHITE, alpha * 0.6);
        }
        part(S.ladybug, s, s, 0.5, 0.5);
        break;
      }
      case 'formica': {
        const s = 1.05 * size;
        const j = moving ? Math.sin(now * 16 + id) * 0.12 : 0;
        part(S.ant, s, s, 0.5, 0.5, rot + j);
        if (load >= 1) part(S.mote, 0.34, 0.34, 0.5, 0.5, 0, [1, 0.86, 0.45], alpha, vx * 0.5, vy * 0.5);
        break;
      }
      case 'ragno':
        part(S.spider, 1.7 * size, 1.7 * size, 0.5, 0.5, moving ? rot : Math.PI);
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
      const bark: RGB = dead ? (t.sp === 2 ? [1, 0.72, 0.5] : [0.92, 0.9, 0.88]) : t.sp === 1 ? [0.84, 0.84, 0.82] : WHITE;
      const lag = ((t.id * 0.618) % 1) * 0.25;
      this.flat.add(t.x, t.y, 0, S.shadow, 34 * t.s, 19 * t.s, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.4);
      // Da vicino le chiome che coprono il centro della scena diventano trasparenti.
      const dy = (t.y - this.cam.y) * PERSP;
      const over = dy > -3 ? smooth(24, 9, Math.abs(t.x - this.cam.x)) * smooth(h + 14, h - 6, dy) : 0;
      const alpha = 1 - 0.86 * over * near;
      const row = this.row(t.y);
      const cell = t.sp === 2 ? B.fir : B.tree + t.sp * 2;
      row.add(t.x, t.y, 0, cell, h * (t.sp === 2 ? 0.82 : 1), h, 0.5, 0.018, 0, 0.02, 0.3, 0, bark, Math.max(alpha, t.sp === 2 ? 0 : 0.32));
      this.shade.add(t.x, t.y, 0, cell, h * (t.sp === 2 ? 0.82 : 1), h, 0.5, 0.018, 0, 0.02, 0, 0, WHITE, 0.7);
      const base = (t.sp === 1 ? 6.6 : 9.6) * t.s;
      row.add(t.x, t.y, 0, B.trunk + t.sp * 2, base * 0.94, base * 1.5, 0.5, 0.012, 0, 0, 0.3, 0.02, bark, 1);
      if (t.sp === 2 || dead) continue;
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
      if (d.x < x0 - 6 || d.x > x1 + 6 || d.y < y0 - 6 || d.y > y1 + 50) continue;
      switch (d.kind) {
        case 'cicogna':
        case 'corvo': {
          const s = d.kind === 'cicogna' ? 9 : 6;
          (d.kind === 'cicogna' ? this.top : this.row(d.y + 0.5)).add(d.x, d.y, d.z, B.nest, s, s, 0.5, 0.33, 0, 0, 0, 0.02, WHITE, 1);
          break;
        }
        case 'rondine':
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
        case 'lepre':
        case 'capriolo':
          break;
        default: {
          const s = { volpe: 11, lupo: 14, orso: 19, riccio: 8, biscia: 3, topo: 3.6 }[d.kind];
          this.row(d.y).add(d.x, d.y, 0, d.kind === 'riccio' ? B.leaves : B.burrow, s, s, 0.5, 0.04, 0, 0, 0, 0, WHITE, 1);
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
    if (w.snow < 0.08) {
      this.prints.length = 0;
      return;
    }
    if (w.snow > 0.25) {
      for (const a of w.animals) {
        if (!isBeast(a) || !PRINT[a.kind] || !a.moving || hidden(a) || w.isWater(a.x, a.y)) continue;
        const last = this.lastPrint.get(a.id);
        const [step, wide] = PRINT[a.kind]!;
        if (last && Math.hypot(last[0] - a.x, last[1] - a.y) < step) continue;
        this.lastPrint.set(a.id, [a.x, a.y]);
        const side = this.prints.length % 2 ? 0.4 : -0.4;
        this.prints.push({ x: a.x + Math.sin(a.dir) * side, y: a.y + Math.cos(a.dir) * side, s: wide, r: a.dir - Math.PI / 2 });
      }
      if (this.prints.length > 2600) this.prints.splice(0, this.prints.length - 2600);
    }
    const fade = smooth(0.08, 0.4, w.snow);
    this.prints.forEach((p, i) => {
      if (visible(p.x, p.y)) this.flat.add(p.x, p.y, 0, B.print, p.s, p.s * 0.75, 0.5, 0.5, p.r, 0, 0, 0.02, [0.27, 0.35, 0.52], 0.85 * fade * sat((i + 2600 - this.prints.length) / 500));
    });
  }

  private beast(a: Animal & { kind: Beast }, k: number, now: number, visible: (x: number, y: number, m?: number) => boolean): void {
    if (hidden(a)) return;
    const v = VERT[a.kind];
    // I cicognini stanno sul nido, in vista e un po' stretti.
    const chick = a.age < v.wean;
    const x = mix(a.px, a.x, k) + (chick ? ((a.id % 5) - 2) * 1.2 : 0);
    const y = mix(a.py, a.y, k);
    const z = mix(a.pz, a.z, k);
    if (!visible(x, y, 14 + z)) return;
    // I giovani si riconoscono perché sono più piccoli.
    const grown = chick ? 0.25 + 0.35 * (a.age / v.wean) : v.bird ? 1 : v.wean ? 0.62 + 0.38 * sat((a.age - v.wean) / (v.adult - v.wean)) : 0.4 + 0.6 * sat(a.age / v.adult);
    const size = SIZE[a.kind] * a.genes.size * grown;
    this.flat.add(x + z * 0.25, y, 0, S.shadow, size * 0.85, size * 0.3, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.5 / (1 + z * 0.05));
    if (a.id === this.selected) {
      const s = size * 1.25 + Math.sin(now * 3) * 0.2;
      this.top.add(x, y, z + size * (a.kind === 'cinciallegra' ? 0.2 : 0.35), S.ring, s, s, 0.5, 0.5, 0, 0, 0, 1, [0.78, 0.2, 0.12], 0.95);
    }
    const c = Math.cos(a.dir);
    if (Math.abs(c) > 0.25) this.flips.set(a.id, Math.sign(c));
    // Gli uccelli in quota passano sopra a tutto.
    const cling = a.kind === 'picchio' && !a.moving;
    const flip = cling ? (a.id % 2 ? -1 : 1) : this.flips.get(a.id) ?? 1;
    this.drawBeast(z > 6 ? this.top : this.row(y + 0.6), a.kind, x, y, z, flip, a.genes.size * grown, a.moving, now, a.id, a.state, a);
  }

  /** Un vertebrato di fianco, con zampe e ali che si muovono. */
  private drawBeast(b: Batch, kind: Beast, x: number, y: number, z: number, f: number, k: number, moving: boolean, now: number, id: number, state: string, a: Animal): void {
    const s = SIZE[kind] * k;
    const part = (cell: number, dx: number, dz: number, w: number, h: number, ax: number, ay: number, rot = 0, c: RGB = WHITE): void => b.add(x + dx * f, y, z + dz, cell, w * f, h, ax, ay, rot * f, 0, 0, 0.02, c, 1);
    const run = state === 'fugge' || state === 'scatta' || state.startsWith('insegue');
    const eats = state.startsWith('bruca') || state === 'mangia una carcassa' || state.startsWith('scava') || state.startsWith('cerca bacche') || state.startsWith('fa scorta');
    /** Quattro zampe che si alternano a coppie; al galoppo il corpo si alza. */
    const quad = (body: number, legs: [number, number], top: number, wide: number, foot: number, far: RGB, near: RGB, tail?: () => void): number => {
      const pace = now * (run ? 15 : 7.5) + id;
      const bob = moving ? Math.abs(Math.sin(pace)) * (run ? 0.045 : 0.012) * s : 0;
      const leg = (px: number, phase: number, c: RGB): void => part(B.leg, (px / 512 - 0.5) * s, top * s + bob, wide * s, (top + 0.02) * s, 0.49, 0.97, moving ? Math.sin(pace + phase) * (run ? 0.75 : 0.36) : 0, c);
      leg(legs[0] + 22, 0, far);
      leg(legs[1] + 22, 3.1, far);
      tail?.();
      leg(legs[0], 3.1, near);
      leg(legs[1], 0, near);
      part(body, 0, bob, s, s, 0.5, foot, moving ? Math.sin(pace) * (run ? 0.05 : 0.012) : eats ? -0.13 + Math.sin(now * 4 + id) * 0.02 : 0);
      return bob;
    };
    const flapper = (body: () => void, wing: number, dz: number, w: number, h: number, rate: number, tint: RGB): void => {
      const flap = 0.3 + 0.7 * Math.sin(now * rate + id);
      part(wing, 0, dz, w * 0.9, h * 0.92 * flap, 0.58, 0.06, 0.08, [tint[0] * 0.78, tint[1] * 0.78, tint[2] * 0.82]);
      body();
      part(wing, 0, dz, w, h * flap, 0.58, 0.06, 0, tint);
    };
    switch (kind) {
      case 'volpe': {
        const pace = now * (run ? 17 : 8) + id;
        const low = state.startsWith('si avvicina') ? -0.9 * k : 0;
        const bob = moving ? Math.abs(Math.sin(pace)) * (run ? 0.8 : 0.2) : 0;
        const leg = (px: number, phase: number, c: RGB): void => part(B.leg, (px / 512 - 0.5) * s, s * 0.35 + bob + low, s * 0.36, s * 0.36, 0.49, 0.97, moving ? Math.sin(pace + phase) * (run ? 0.85 : 0.42) : 0, c);
        leg(168, 0, [0.4, 0.2, 0.1]);
        leg(352, 3.1, [0.4, 0.2, 0.1]);
        part(B.foxTail, -0.27 * s, s * 0.43 + bob + low, s * 0.52, s * 0.52, 0.96, 0.52, (run ? 0 : 0.35) + Math.sin(now * 2 + id) * 0.08);
        leg(148, 3.1, [0.62, 0.31, 0.15]);
        leg(330, 0, [0.3, 0.17, 0.11]);
        part(B.fox, 0, bob + low, s, s, 0.5, 0.08);
        break;
      }
      case 'lepre': {
        const hop = now * (run ? 13 : 7) + id;
        if (moving) part(B.hareRun, 0, Math.abs(Math.sin(hop)) * (run ? 2.4 : 1.2), s, s, 0.5, 0.2, Math.cos(hop) * Math.sign(Math.sin(hop)) * 0.2);
        else part(B.hare, 0, 0, s, s, 0.5, 0.11, state.startsWith('bruca') ? -0.16 + Math.sin(now * 5) * 0.02 : 0);
        break;
      }
      case 'riccio':
        part(B.hedgehog, 0, 0, s, s, 0.5, 0.12, moving ? Math.sin(now * 9 + id) * 0.05 : 0);
        break;
      case 'topo':
        part(B.mouse, 0, moving ? Math.abs(Math.sin(now * 18 + id)) * 0.25 : 0, s, s, 0.5, 0.12, moving ? Math.sin(now * 18 + id) * 0.06 : 0);
        break;
      case 'allocco': {
        if (!moving) {
          part(B.owl, 0, 0, s, s, 0.5, 0.1);
          break;
        }
        const flap = 0.35 + 0.65 * Math.sin(now * 6 + id);
        part(B.owlWing, 0, 0.6, s * 0.9, s * flap, 0.6, 0.07, 0.1, [0.75, 0.75, 0.8]);
        part(B.owlFly, 0, 0, s, s, 0.5, 0.45);
        part(B.owlWing, 0, 0.5, s, s * 1.08 * flap, 0.6, 0.07);
        break;
      }
      case 'capriolo': {
        const up = quad(B.deer, [142, 312], 0.5, 0.27, 0.04, [0.44, 0.27, 0.16], [0.62, 0.39, 0.22]);
        // I palchi cadono in autunno e ricrescono in primavera.
        if (!a.female && mature(a) && !(state === 'dorme nel folto') && this.season < 3) part(B.antler, 0.27 * s, 0.86 * s + up, 0.2 * s, 0.24 * s, 0.55, 0.05, eats && !moving ? -0.13 : 0);
        break;
      }
      case 'lupo':
        quad(B.wolf, [140, 336], 0.42, 0.4, 0.07, [0.33, 0.3, 0.28], [0.55, 0.51, 0.45], () => part(B.wolfTail, -0.29 * s, 0.4 * s, 0.4 * s, 0.4 * s, 0.96, 0.57, (run ? 0.1 : 0.62) + Math.sin(now * 2 + id) * 0.07));
        break;
      case 'orso':
        quad(B.bear, [118, 316], 0.37, 0.62, 0.05, [0.24, 0.15, 0.1], [0.4, 0.26, 0.18]);
        break;
      case 'corvo':
        if (!moving || z < 0.4) part(B.crow, 0, moving ? Math.abs(Math.sin(now * 9 + id)) * 0.4 : 0, s, s, 0.5, 0.125, state.startsWith('mangia') ? -0.35 + Math.sin(now * 7) * 0.15 : state === 'gracchia' ? Math.sin(now * 5 + id) * 0.09 : 0);
        else flapper(() => part(B.crow, 0, 0, s, s * 0.8, 0.5, 0.5, -0.32), B.owlWing, 0.2, s, s * 1.05, 6.5, [0.26, 0.28, 0.4]);
        break;
      case 'picchio':
        if (!moving) part(B.pecker, 0, 0, s, s, 0.5, 0.4, state.startsWith('tambura') ? Math.max(0, Math.sin(now * 1.1 + id)) * Math.sin(now * 50) * 0.13 : Math.sin(now * 2 + id) * 0.04);
        else flapper(() => part(B.peckerFly, 0, 0, s, s, 0.5, 0.5), B.peckerWing, 0, s * 0.8, s * 0.85, Math.sin(now * 2 + id) > -0.3 ? 22 : 0, WHITE);
        break;
      case 'rondine':
        flapper(() => part(B.swallow, 0, 0, s, s, 0.5, 0.5, Math.sin(now * 1.7 + id) * 0.16), B.swallowWing, 0.1, s * 0.8, s * 0.95, Math.sin(now * 1.3 + id * 2) > -0.2 ? 15 : 0.6, WHITE);
        break;
      case 'cicogna':
        if (moving && z > 1.2) flapper(() => part(B.storkFly, 0, 0, s, s, 0.5, 0.48), B.storkWing, 0.1, s, s, state === 'parte verso sud' ? 1.2 : 3.6, WHITE);
        else part(B.stork, 0, moving ? Math.abs(Math.sin(now * 4 + id)) * 0.25 : 0, s, s, 0.5, 0.03, state === 'affonda il becco' ? -0.35 : state.startsWith('batte') ? Math.sin(now * 14) * 0.06 : moving ? Math.sin(now * 4 + id) * 0.04 : 0);
        break;
      case 'lucertola':
      case 'biscia':
        this.reptile(b, kind, x, y, z, k, moving, now, a);
        break;
      case 'cinciallegra': {
        if (!moving) {
          part(S.birdBody, 0, s * 0.32, s, s, 0.5, 0.45, 0.32);
          part(S.birdWing, -s * 0.03, s * 0.4, s * 0.55, s * 0.34, 0.6, 0.5, 1.5);
          break;
        }
        // Volo ondulato: qualche battito, poi ali chiuse.
        const beat = Math.sin(now * 2.2 + id) > -0.35;
        const flap = beat ? Math.sin(now * 30 + id) : 0.2;
        part(S.birdWing, 0, 0, s * 0.8, s * 0.85 * flap, 0.55, 0.08, 0, [0.82, 0.85, 0.9]);
        part(S.birdBody, 0, 0, s, s, 0.5, 0.45);
        part(S.birdWing, 0, 0, s * 0.9, s * 0.95 * flap, 0.55, 0.08);
        break;
      }
    }
  }

  /** I rettili si vedono dall'alto, aderenti al suolo. */
  private reptile(b: Batch, kind: 'lucertola' | 'biscia', x: number, y: number, z: number, k: number, moving: boolean, now: number, a: Animal): void {
    const lift = z + 0.35;
    const c = Math.cos(a.dir);
    const sn = Math.sin(a.dir);
    if (kind === 'lucertola') {
      const s = SIZE.lucertola * k;
      const wag = moving ? Math.sin(now * 15 + a.id) * 0.16 : 0;
      const rot = Math.atan2(-c, -sn * PERSP);
      const tail = 0.15 + 0.85 * a.tail;
      b.add(x - c * s * 0.24, y, lift + sn * PERSP * s * 0.24, B.lizardTail, s * 0.8, s * tail, 0.5, 0.97, rot - wag * 2, 0, 0, 0.02, WHITE, 1);
      b.add(x, y, lift, B.lizard, s, s, 0.5, 0.5, rot + wag, 0, 0, 0.02, WHITE, 1);
      return;
    }
    const sham = a.state === 'si finge morta';
    const n = 17;
    const step = 0.56 * k;
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      if (moving || sham) {
        const al = (n / 2 - i) * step;
        const lat = Math.sin(i * 0.72 - (moving ? now * 7 : 0) + a.id) * 0.62 * k * Math.min(1, 0.35 + i / 6);
        pts.push([c * al - sn * lat, -(sn * al + c * lat) * PERSP]);
      } else {
        // Al sole sta arrotolata, con la testa appoggiata in cima.
        const t = i * 0.82 + a.id;
        const d = (0.35 + i * 0.075) * k;
        pts.push([Math.cos(t) * d * 1.25, Math.sin(t) * d * 0.8]);
      }
    }
    for (let i = n - 1; i > 0; i--) {
      const w = 0.92 * k * Math.min(1, 0.3 + (n - i) * 0.12) * (i < 3 ? 0.86 : 1);
      b.add(x + pts[i][0], y, lift + pts[i][1], B.snake, w, w, 0.5, 0.5, Math.atan2(pts[i - 1][1] - pts[i][1], pts[i - 1][0] - pts[i][0]), 0, 0, 0.02, sham ? [1.7, 1.7, 1.6] : WHITE, 1);
    }
    const h = Math.atan2(pts[1][0] - pts[0][0], pts[0][1] - pts[1][1]);
    b.add(x + pts[0][0], y, lift + pts[0][1], B.snakeHead, 1.15 * k, 1.35 * k, 0.5, 0.4, h, 0, 0, 0.02, WHITE, 1);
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
    for (const a of w.animals) {
      if (!hidden(a) || !(this.xray || a === chosen || (chosen && isBeast(chosen) && a.home === chosen.home))) continue;
      if (a.home && w.fauna.den(a.home)) {
        const list = guests.get(a.home);
        if (list) list.push(a);
        else guests.set(a.home, [a]);
      } else if ((a.kind === 'bruco' || a.kind === 'ragno') && visible(a.x, a.y) && (zoom > 7 || a === chosen)) {
        const r = Math.max(1.5, 15 / zoom);
        open(a.x, a.y, 1.4, r, [a.id]);
        this.body(this.top, a.kind, a.x, a.y, 1.4, 0.4, r * (a.kind === 'bruco' ? 0.85 : 0.8), a.genes.hue, 1, now * 0.15, a.id, a.load, false, a.female);
      }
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
      grown.forEach((a, i) => this.drawBeast(this.top, d.kind, d.x + (i - (grown.length - 1) / 2) * s * 0.4 * k, d.y, z - s * 0.3 * k + (VERT[d.kind].bird ? 0 : 0.1), i % 2 ? -1 : 1, k * (grown.length > 1 ? 0.68 : 0.86), false, now, a.id, 'dorme', a));
      const eggs = kids.find((a) => a.kind === 'uovo');
      const n = eggs ? eggs.clutch : kids.length;
      for (let i = 0; i < n; i++) {
        const px = d.x + (i - (n - 1) / 2) * Math.min(0.34, 1.05 / n) * s * k;
        const pz = z - s * 0.42 * k + Math.abs(i - (n - 1) / 2) * 0.05 * s * k;
        if (eggs) this.top.add(px, d.y, pz, B.egg, s * 0.24 * k, s * 0.26 * k, 0.5, 0.2, 0, 0, 0, 0.3, WHITE, 1);
        else this.drawBeast(this.top, d.kind, px, d.y, pz, i % 2 ? 1 : -1, k * (0.24 + 0.2 * sat(kids[i].age / VERT[d.kind].wean)), false, now, kids[i].id, 'dorme', kids[i]);
      }
    }
    if (!this.xray) return;
    for (const n of w.nests) {
      const hive = n.type === 'alveare';
      const r = Math.max(hive ? 3.3 : 2.4, 21 / zoom);
      if (!visible(n.x, n.y, 12)) continue;
      const z = hive ? 3.2 : 1.6;
      const k = r / (hive ? 3.3 : 2.4);
      open(n.x, n.y, z, r, [], n.id);
      // D'inverno le api formano il glomere: strette attorno alla regina, tremano per scaldarsi.
      const cold = w.act < 0.3;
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

  private flush(b: Batch): void {
    if (!b.n) return;
    const gl = this.gl;
    const size = b.n * STRIDE;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    if (size > this.capacity) this.capacity = Math.ceil(size * 1.4);
    gl.bufferData(gl.ARRAY_BUFFER, this.capacity * 4, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data, 0, size);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n);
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
    let light = mix3([0.37, 0.47, 0.78], [1.03, 1.01, 0.96], day);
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

    const clouds = 0.24 * day * (1 - wet);
    const g = this.ground;
    gl.useProgram(g.p);
    gl.bindVertexArray(this.quad);
    this.bind(0, this.fieldTex);
    gl.uniform1i(g.u.uField, 0);
    gl.uniform2f(g.u.uCam, cam.x, cam.y);
    gl.uniform2f(g.u.uHalf, halfX, halfY / PERSP);
    gl.uniform2f(g.u.uSize, W, H);
    gl.uniform4f(g.u.uSeason, season[0], season[1], season[2], season[3]);
    gl.uniform1f(g.u.uSnow, w.snow);
    gl.uniform1f(g.u.uLevel, w.level);
    const sky = mix3(mix3([0.1, 0.14, 0.3], [0.62, 0.78, 0.88], day), [0.98, 0.68, 0.46], golden * 0.8);
    gl.uniform3f(g.u.uSky, ...sky);
    gl.uniform1f(g.u.uNight, night);
    gl.uniform3f(g.u.uLight, ...light);
    gl.uniform1f(g.u.uTime, now);
    gl.uniform1f(g.u.uClouds, clouds);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const s = this.sprite;
    gl.useProgram(s.p);
    gl.bindVertexArray(this.spriteVao);
    this.bind(0, this.atlasTex);
    gl.uniform1i(s.u.uAtlas, 0);
    gl.uniform2f(s.u.uCam, cam.x, cam.y * PERSP);
    gl.uniform2f(s.u.uScale, 1 / halfX, 1 / halfY);
    gl.uniform1f(s.u.uTime, now);
    gl.uniform1f(s.u.uWind, 0.75 + wet * 0.9);
    gl.uniform4f(s.u.uSeason, season[0], season[1], season[2], season[3]);
    gl.uniform1f(s.u.uSnow, w.snow);
    gl.uniform3f(s.u.uLight, ...light);
    gl.uniform1f(s.u.uClouds, clouds);
    const rim = golden * (1 - wet) * 0.42;
    gl.uniform3f(s.u.uGlow, rim, rim * 0.62, rim * 0.22);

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
    out.n = 0;
    const r0 = Math.max(0, Math.floor((y0 - 1) / ROW));
    const r1 = Math.min(NROWS - 1, Math.floor((y1 + HEADROOM * 1.6) / ROW));
    const lastGrass = Math.floor((y1 + 16) / ROW);
    const far = cam.zoom < 6.5;
    const gr = far ? this.farGrass : this.grass;
    const start = far ? this.farStart : this.grassStart;
    for (let r = r0; r <= r1; r++) {
      const a = r > lastGrass ? 0 : this.lower(gr, start[r], start[r + 1], x0 - 4);
      const b = r > lastGrass ? 0 : this.lower(gr, a, start[r + 1], x1 + 4);
      if (b > a) {
        out.room(b - a);
        out.data.set(gr.subarray(a * STRIDE, b * STRIDE), out.n * STRIDE);
        out.n += b - a;
      }
      const row = this.rows[r];
      if (row.n) {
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
