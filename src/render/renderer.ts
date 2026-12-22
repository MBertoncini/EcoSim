import { Rng, hashCode, makeNoise } from '../sim/rng.ts';
import { ANIMALS, FLOWERS } from '../sim/species.ts';
import { BIRD_TIME, CELL, GH, GW, H, W, World, type Animal } from '../sim/world.ts';
import { BLUR_FS, GROUND_FS, GROUND_VS, PERSP, POST_FS, QUAD_VS, SPRITE_FS, SPRITE_VS } from './shaders.ts';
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

const WHITE: RGB = [1, 1, 1];
const BLACK: RGB = [0.04, 0.05, 0.08];

export class Renderer {
  readonly atlas = drawAtlas();
  readonly cam: Camera = { x: W / 2, y: H / 2, zoom: 8 };
  width = 1;
  height = 1;
  selected = 0;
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
    return Math.min(this.width / (W + 6), this.height / (H * PERSP + 12));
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
        if (!r.chance(clump * 1.15 - 0.12)) continue;
        const h = (1.15 + clump * 1.5 + m * 0.8) * r.range(0.75, 1.25);
        const spiky = r.chance(0.06) && clump > 0.45;
        const g = sat(m * 1.05 + r.gauss() * 0.1);
        const c = mix3([0.93, 0.87, 0.5], [0.55, 0.76, 0.38], g).map((v) => v * r.range(0.9, 1.1)) as RGB;
        put(gx, gy, S.grass + (spiky ? r.int(5, 7) : r.int(0, 4)), h * (spiky ? 1.5 : 1.25), h * (spiky ? 1.75 : 1), 1, 1, c);
      }
    }
    for (let i = 0; i < 900; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const pond = world.pond[world.cell(x, y)];
      if (pond > 0.94 && pond < 1.1 && r.chance(0.4)) {
        const h = r.range(5, 8);
        put(x, y, S.reed + r.int(0, 1), h * 0.8, h, 0.55, 0, [1, 1, 1]);
      }
    }
    for (let i = 0; i < 46; i++) {
      const x = r.range(12, W - 12);
      const y = r.range(12, H - 12);
      if (world.pond[world.cell(x, y)] < 1.15 || world.nests.some((n) => Math.hypot(n.x - x, n.y - y) < 7)) continue;
      const t = r.next();
      if (t < 0.45) {
        const s = r.range(1.8, 4.6);
        put(x, y, S.rock + r.int(0, 1), s, s * 0.85, 0, 0, WHITE);
      } else if (t < 0.75) {
        const s = r.range(4, 6.4);
        put(x, y, S.fern, s, s, 0.4, 0, [0.95, 1, 0.9]);
      } else put(x, y, S.mushroom, 1.9, 1.9, 0, 0, WHITE);
    }
    this.lilies = [];
    for (let i = 0; i < 260 && this.lilies.length < 26; i++) {
      const x = r.range(8, W - 8);
      const y = r.range(8, H - 8);
      const d = world.pond[world.cell(x, y)];
      if (d < 0.82 && d > 0.3 && !this.lilies.some((l) => Math.hypot(l.x - x, l.y - y) < 3)) {
        this.lilies.push({ x, y, s: r.range(1.8, 3.4), rot: r.range(-0.5, 0.5), flower: r.chance(0.35) });
      }
    }
    items.sort((a, b) => a.row - b.row || a.x - b.x);
    this.grass = new Float32Array(items.length * STRIDE);
    items.forEach((it, i) => this.grass.set(it.v, i * STRIDE));
    this.grassStart.fill(items.length);
    for (let i = items.length - 1; i >= 0; i--) this.grassStart[items[i].row] = i;
    for (let k = NROWS - 1; k >= 0; k--) this.grassStart[k] = Math.min(this.grassStart[k], this.grassStart[k + 1]);
    this.flies = Array.from({ length: 170 }, () => ({ x: r.range(12, W - 12), y: r.range(12, H - 12), p: r.range(0, 100) }));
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
      if (!visible(l.x, l.y)) continue;
      const bob = Math.sin(now * 0.7 + l.x) * 0.06;
      const cold = sat(1 - w.act) * 0.6;
      this.flat.add(l.x, l.y, bob, S.lily, l.s, l.s, 0.5, 0.5, l.rot, 0, 0, 0, mix3(WHITE, [0.8, 0.65, 0.4], cold), 1);
      if (l.flower && w.act > 0.6) this.row(l.y).add(l.x, l.y, bob, S.lilyFlower, l.s * 0.75, l.s * 0.75, 0.5, 0.2, 0, 0, 0, 0, WHITE, 1);
    }
    if (w.rain > 0 && w.temp >= 4) {
      for (let i = 0; i < 60; i++) {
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

    this.plants(w, visible, zoom, now);
    for (const c of w.corpses) {
      if (visible(c.x, c.y)) this.body(this.row(c.y + 0.8), c.kind, c.x, c.y, 0.1, 2.4, 0.8, 1, sat(1 - c.t / 45) * 0.8, now, 0, 0, false);
    }
    for (const a of w.animals) this.creature(a, k, now, visible);
    this.birdSprite(w, k);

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
      this.shade.add(p.x, p.y, 0, S.stem + p.sp, sw, top, 0.5, 0.015, 0, 1, 0, 0, WHITE, 1);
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
        this.shade.add(p.x, p.y, top, S.petals + p.sp, s, s * 0.8, 0.5, 0.5, rot, 1, 0, 0, WHITE, 1);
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

  private creature(a: Animal, k: number, now: number, visible: (x: number, y: number, m?: number) => boolean): void {
    if (a.state === 'nell’alveare' || a.state === 'nel formicaio') return;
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
    const grown = a.kind === 'coccinella' || a.kind === 'ragno' ? smooth(-10, 45, a.age) : 1;
    // Chi cammina è disegnato appena sopra l'erba davanti a sé, altrimenti sparirebbe.
    const lift = z < 0.6 ? 1.1 : 0.35;
    if (z > 0.6 || flying) this.flat.add(x + z * 0.25, y, 0, S.shadow, 1.6, 0.8, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.34 / (1 + z * 0.12));
    if (a.kind === 'ragno' && a.state !== 'cerca un posto' && a.state !== 'trasloca') {
      this.row(y).add(x, y, 2.6, S.web, 5, 5, 0.5, 0.5, a.id, 0.3, 0, 0.25, WHITE, 0.72);
      if (a.state === 'avvolge la preda') this.row(y).add(x + 0.4, y, z - 0.9, S.bundle, 0.8, 0.8, 0.5, 0.5, 0.5, 0.3, 0, 0, WHITE, 1);
    }
    if (a.id === this.selected) {
      const s = 3.6 + Math.sin(now * 3) * 0.2;
      this.top.add(x, y, z, S.ring, s, s, 0.5, 0.5, 0, 0, 0, 1, [0.78, 0.2, 0.12], 0.95);
    }
    const still = !a.moving;
    const climb = still && z > 0.8;
    this.body(this.row(y + lift), a.kind, x, y, z, climb && !info.flies ? -Math.PI / 2 : dir, a.genes.size * grown, a.genes.hue, 1, now, a.id, a.load, a.moving);
  }

  /** Compone un insetto dalle sue parti. Visto dall'alto, come in una teca entomologica. */
  private body(b: Batch, kind: Animal['kind'], x: number, y: number, z: number, dir: number, size: number, hue: number, alpha: number, now: number, id: number, load: number, moving: boolean): void {
    const vx = Math.cos(dir);
    const vy = -Math.sin(dir) * PERSP;
    const rot = Math.atan2(-vx, vy);
    const on = z > 0.8 ? 0.5 : 0;
    const part = (cell: number, w: number, h: number, ax: number, ay: number, r = rot, c: RGB = WHITE, a = alpha, dx = 0, dz = 0): void => b.add(x + dx, y, z + dz, cell, w, h, ax, ay, r, on, 0, 0, c, a);
    switch (kind) {
      case 'ape':
      case 'vespa': {
        const s = (kind === 'ape' ? 1.35 : 1.95) * size;
        part(kind === 'ape' ? S.bee : S.hornet, s, s, 0.5, 0.5);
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
        const s = 1.95 * size;
        const f = moving ? 0.24 + 0.76 * Math.abs(Math.sin(now * 8.5 + id)) : 0.5 + 0.42 * Math.sin(now * 1.3 + id);
        const c = hsl(hue, 0.78, 0.66);
        part(S.wing, s * f, s, 0.03, 0.5, rot, c);
        part(S.wing, -s * f, s, 0.03, 0.5, rot, c);
        part(S.butterflyBody, s * 0.62, s * 0.62, 0.5, 0.5);
        break;
      }
      case 'bruco': {
        const g = (0.34 + load * 0.36) * (0.8 + 0.2 * size);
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

  private birdSprite(w: World, k: number): void {
    const b = w.bird;
    if (!b) return;
    const t = (b.t + k * 0.1) / BIRD_TIME;
    const u = (t - 0.5) * 2;
    const x = b.x + u * 95 * b.dir;
    const z = 1.6 + u * u * 46;
    const flap = Math.abs(u) < 0.25 ? 0.75 : Math.sin(b.t * 24);
    const tilt = u * -0.5 * b.dir;
    const s = 9;
    this.flat.add(x + z * 0.25, b.y, 0, S.shadow, 9, 4, 0.5, 0.5, 0, 0, 0, 0, BLACK, 0.4 / (1 + z * 0.04));
    this.top.add(x, b.y, z, S.birdWing, s * 0.8 * b.dir, s * 0.85 * flap, 0.55, 0.08, tilt, 0, 0, 0, [0.82, 0.85, 0.9], 1);
    this.top.add(x, b.y, z, S.birdBody, s * b.dir, s, 0.5, 0.45, tilt, 0, 0, 0, WHITE, 1);
    this.top.add(x, b.y, z, S.birdWing, s * 0.9 * b.dir, s * 0.95 * flap, 0.55, 0.08, tilt, 0, 0, 0, WHITE, 1);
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
    const r1 = Math.min(NROWS - 1, Math.floor((y1 + 16) / ROW));
    const gr = this.grass;
    for (let r = r0; r <= r1; r++) {
      const a = this.lower(this.grassStart[r], this.grassStart[r + 1], x0 - 4);
      const b = this.lower(a, this.grassStart[r + 1], x1 + 4);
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

  private lower(a: number, b: number, x: number): number {
    while (a < b) {
      const m = (a + b) >> 1;
      if (this.grass[m * STRIDE] < x) a = m + 1;
      else b = m;
    }
    return a;
  }
}
