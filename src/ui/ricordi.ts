import { SIZE, type Renderer } from '../render/renderer.ts';
import { immaginate } from './cervello.ts';
import { isBeast } from '../sim/fauna.ts';
import { PERDUTO, vivo, type Ricordo, type Tema } from '../sim/mente.ts';
import { VERT, type Beast, type Kind } from '../sim/species.ts';
import { YEAR, hidden, oraDi, type Animal, type World } from '../sim/world.ts';

type Ctx = CanvasRenderingContext2D;
export type Ritratto = (c: HTMLCanvasElement, kind: Kind, hue?: number) => void;

/** Ogni tema ha il suo inchiostro, lo stesso nelle nuvole, sul prato e nel cartellino. */
export const TINTA: Record<Tema, string> = { pericolo: '#a8321c', cibo: '#4d6b34', scorta: '#8a5a24', rivale: '#7a4a80', compagno: '#c08a1e', lutto: '#4a6582' };
/** Misure di una scenetta. */
export const LARGA = 132;
export const ALTA = 92;
const TAU = Math.PI * 2;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

const cards = new Map<string, HTMLCanvasElement>();
/** Il ritratto di una specie, disegnato una volta sola. */
function actor(paint: Ritratto, kind: Kind, hue: number): HTMLCanvasElement {
  const key = kind === 'farfalla' ? `${kind}${hue.toFixed(1)}` : kind;
  let c = cards.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 200;
    paint(c, kind, hue);
    cards.set(key, c);
  }
  return c;
}

/** Numeri sempre uguali per lo stesso ricordo: la macchia non trema da un fotogramma all'altro. */
const grain = (m: Ricordo, i: number): number => {
  const v = Math.sin(m.born * 12.9898 + m.x * 3.17 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Il bordo irregolare di una macchia d'acquerello. */
function stain(m: Ricordo, grow: number): Path2D {
  const g = new Path2D();
  const n = 18;
  const at = (i: number): [number, number] => {
    const h = (i / n) * TAU;
    const r = 0.9 + 0.12 * grain(m, i % n) + 0.05 * Math.sin(h * 3 + m.born);
    // Quasi rettangolare, con gli angoli consumati.
    const k = 1 / Math.pow(Math.pow(Math.abs(Math.cos(h)), 3.2) + Math.pow(Math.abs(Math.sin(h)), 3.2), 1 / 3.2);
    return [LARGA / 2 + Math.cos(h) * k * r * (LARGA / 2 - 5) * grow, ALTA / 2 + Math.sin(h) * k * r * (ALTA / 2 - 4) * grow];
  };
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i % n);
    const [u, v] = at((i + 1) % n);
    if (i === 0) g.moveTo((x + u) / 2, (y + v) / 2);
    else g.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2);
  }
  g.closePath();
  return g;
}

const GROUND = { prato: '#a9b878', bosco: '#7f9562', arido: '#d3b483', pascolo: '#9db583', roccia: '#a9a69c', carso: '#b9b79b' } as const;

/** Il posto com'era quel giorno: ambiente, stagione, ora. */
function backdrop(g: Ctx, w: World, m: Ricordo): void {
  const biome = w.biome(m.x, m.y);
  const hour = oraDi(m.born);
  const dark = hour < 5.5 || hour > 19;
  const dusk = !dark && (hour < 8 || hour > 16.5);
  const winter = Math.floor(((m.born % YEAR) / YEAR) * 4) === 3;
  const autumn = Math.floor(((m.born % YEAR) / YEAR) * 4) === 2;
  const sky = g.createLinearGradient(0, 0, 0, 62);
  sky.addColorStop(0, dark ? '#46587a' : dusk ? '#e8b98c' : '#bcd3d6');
  sky.addColorStop(1, dark ? '#7d88a0' : dusk ? '#f3dcb8' : '#eee8d2');
  g.fillStyle = sky;
  g.fillRect(0, 0, LARGA, ALTA);
  g.fillStyle = dark ? '#f2ecd4' : '#f4d58a';
  g.globalAlpha = 0.9;
  g.beginPath();
  const sun = 24 + grain(m, 41) * 84;
  if (dark) {
    // Una falce: il bordo di fuori in un verso, quello di dentro nell'altro.
    g.arc(sun, 17, 6, 0.9, TAU - 1.7);
    g.arc(sun + 3.6, 15.2, 5, TAU - 2.3, 1.5, true);
  } else g.arc(sun, 17, 7, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  if (biome === 'roccia' || biome === 'pascolo') {
    g.fillStyle = dark ? '#5f6a80' : '#a3a7a6';
    g.beginPath();
    g.moveTo(-4, 62);
    g.lineTo(22, 28);
    g.lineTo(40, 48);
    g.lineTo(70, 20);
    g.lineTo(104, 50);
    g.lineTo(118, 38);
    g.lineTo(140, 62);
    g.fill();
  }
  const land = winter ? '#eef0ec' : GROUND[biome];
  g.fillStyle = land;
  g.beginPath();
  g.moveTo(-4, 58);
  g.bezierCurveTo(30, 48 + grain(m, 42) * 8, 90, 66 - grain(m, 43) * 10, 140, 55);
  g.lineTo(140, 96);
  g.lineTo(-4, 96);
  g.fill();
  if (biome === 'bosco') {
    for (let i = 0; i < 5; i++) {
      const x = 8 + i * 28 + grain(m, 50 + i) * 12;
      const y = 56 + grain(m, 60 + i) * 4;
      g.strokeStyle = '#5b4632';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - 20);
      g.stroke();
      g.fillStyle = winter ? '#c9ccc4' : autumn ? '#bb7a3a' : dark ? '#4a6353' : '#6f8a52';
      g.beginPath();
      g.ellipse(x, y - 26, 11, 13, 0, 0, TAU);
      g.fill();
    }
  }
  if (biome === 'roccia' || biome === 'carso' || biome === 'arido') {
    g.fillStyle = biome === 'arido' ? '#b18f62' : '#8d8b83';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(12 + i * 34 + grain(m, 70 + i) * 14, 62 + grain(m, 74 + i) * 5, 5 + grain(m, 78 + i) * 4, 3, 0, Math.PI, TAU);
      g.fill();
    }
  } else if (!winter) {
    g.strokeStyle = dark ? '#54684a' : '#6d8248';
    g.lineWidth = 1.1;
    for (let i = 0; i < 16; i++) {
      const x = grain(m, 80 + i) * LARGA;
      const y = 64 + grain(m, 100 + i) * 26;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 1.5, y - 5);
      g.stroke();
    }
  }
}

/**
 * La scenetta di un ricordo, larga LARGA e alta ALTA. `t` la anima; `force` la rende nitida o sbiadita.
 * I protagonisti sono le stesse figure del censimento.
 */
export function scenetta(g: Ctx, w: World, a: Animal, m: Ricordo, force: number, t: number, paint: Ritratto): void {
  const put = (kind: Kind, x: number, y: number, size: number, o: { flip?: boolean; rot?: number; alpha?: number; air?: boolean } = {}): void => {
    g.save();
    g.globalAlpha *= o.alpha ?? 1;
    g.fillStyle = 'rgba(40,30,22,.22)';
    g.beginPath();
    g.ellipse(x, o.air ? 82 : y + size * 0.36, size * 0.36, size * 0.07, 0, 0, TAU);
    g.fill();
    g.translate(x, y);
    if (o.flip) g.scale(-1, 1);
    if (o.rot) g.rotate(o.rot);
    g.drawImage(actor(paint, kind, a.genes.hue), -size / 2, -size / 2, size, size);
    g.restore();
  };
  // Le proporzioni vere, ma schiacciate: un topo accanto a un lupo si deve ancora vedere.
  const big = (k: Kind): number => 36 + 26 * Math.min(1, (k in VERT ? SIZE[k as Beast] : 2) / 16);
  const me = big(a.kind);
  const other = m.kind;
  const beat = Math.sin(t * 7);
  // Un topo cade sulla schiena, un capriolo su un fianco.
  const fallen = (k: Kind): number => (k in VERT && SIZE[k as Beast] > 8 ? 1.5 : 2.9);
  const strokes = (x: number, y: number, color: string, n = 7, r = 9): void => {
    g.strokeStyle = color;
    g.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const h = (i / n) * TAU + 0.3;
      g.beginPath();
      g.moveTo(x + Math.cos(h) * r * 0.5, y + Math.sin(h) * r * 0.5);
      g.lineTo(x + Math.cos(h) * r, y + Math.sin(h) * r);
      g.stroke();
    }
  };
  g.save();
  g.globalAlpha *= 0.55 + 0.45 * force;
  const edge = stain(m, 0.8 + 0.2 * force);
  g.save();
  g.clip(edge);
  backdrop(g, w, m);
  switch (m.what) {
    case 'inseguito': {
      const run = (t * 0.35) % 1;
      const flies = !!other && other in VERT && VERT[other as Beast].bird;
      if (other) put(other, 36 + 7 * run + beat * 1.2, (flies ? 34 : 54) - Math.abs(beat) * 2, big(other) * (flies ? 0.9 : 1.1), { rot: flies ? 0.5 : 0, air: flies });
      put(a.kind, 92 + 9 * run, 60 - Math.abs(Math.sin(t * 8)) * 5, me * 0.86, { rot: -0.08 });
      g.strokeStyle = 'rgba(60,45,35,.5)';
      g.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(66 - i * 3, 50 + i * 9);
        g.lineTo(76 - i * 3, 50 + i * 9);
        g.stroke();
      }
      break;
    }
    case 'preso':
      put(m.name ? a.kind : 'topo', 84, 72, 34, { rot: fallen(m.name ? a.kind : 'topo'), alpha: 0.85 });
      if (other) put(other, 52, 52 + beat * 0.8, big(other) * 1.15);
      break;
    case 'avvisato':
      if (other) put(other, 98, 48, big(other) * 0.85, { flip: true });
      put(a.kind, 36, 64, me * 0.8);
      g.fillStyle = TINTA.pericolo;
      g.fillRect(56, 32 + beat, 3.4, 13);
      g.fillRect(56, 48 + beat, 3.4, 3.4);
      break;
    case 'confine':
      put('lupo', 100, 52, 50, { flip: true });
      put(a.kind, 34, 60, 44, { flip: true });
      g.strokeStyle = TINTA.pericolo;
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(66, 30);
      g.lineTo(70, 90);
      g.stroke();
      g.setLineDash([]);
      break;
    case 'erba':
    case 'bacche':
    case 'ghiande':
      if (m.what !== 'erba') {
        g.fillStyle = m.what === 'bacche' ? '#5f7a44' : '#66804a';
        const oak = m.what === 'ghiande';
        if (oak) {
          g.save();
          g.fillStyle = '#5b4632';
          g.fillRect(93, 40, 7, 38);
          g.restore();
        }
        g.beginPath();
        g.ellipse(96, oak ? 32 : 48, oak ? 29 : 25, oak ? 20 : 23, 0, 0, TAU);
        g.fill();
        g.fillStyle = m.what === 'bacche' ? '#9c2440' : '#a8742f';
        for (let i = 0; i < 11; i++) {
          g.beginPath();
          g.arc(80 + grain(m, 20 + i) * 34, m.what === 'bacche' ? 34 + grain(m, 31 + i) * 30 : 68 + grain(m, 31 + i) * 14, 2.7, 0, TAU);
          g.fill();
        }
      } else {
        g.lineWidth = 1.8;
        for (let i = 0; i < 26; i++) {
          const x = 64 + i * 2.6;
          g.strokeStyle = i % 2 ? '#5f7d3a' : '#83a04c';
          g.beginPath();
          g.moveTo(x, 82);
          g.quadraticCurveTo(x, 66, x + 3 + Math.sin(t * 1.6 + i) * 1.6, 52 + grain(m, 20 + i) * 12);
          g.stroke();
        }
      }
      put(a.kind, 42, 60 + beat * 0.6, me, { rot: 0.06 });
      break;
    case 'preda':
    case 'carcassa':
      if (other) put(other, 92, 70, 38, { rot: fallen(other), alpha: 0.9 });
      put(a.kind, 46, 54 + beat * 0.7, me * 1.05);
      break;
    case 'sepolta': {
      put(a.kind, 48, 48 + Math.abs(beat) * 1.4, me);
      // La terra in sezione, con la ghianda al suo posto.
      g.fillStyle = '#7a5a3c';
      g.beginPath();
      g.moveTo(-4, 73);
      g.quadraticCurveTo(80, 66, 140, 74);
      g.lineTo(140, 96);
      g.lineTo(-4, 96);
      g.fill();
      for (const [x, y] of [[82, 81], [91, 83]]) {
        g.fillStyle = '#c98f45';
        g.beginPath();
        g.ellipse(x, y + 1, 3.6, 4.6, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#54391f';
        g.beginPath();
        g.ellipse(x, y - 2.4, 4.2, 2.3, 0, 0, TAU);
        g.fill();
      }
      break;
    }
    case 'sconfitta':
    case 'vittoria':
    case 'spettatore': {
      const won = m.what === 'vittoria';
      const push = Math.max(0, beat) * 3;
      if (m.what === 'spettatore') put(a.kind, 22, 72, me * 0.6);
      put(a.kind, 46 + push, won ? 52 : 60, me * (won ? 1.1 : 0.9));
      put(other ?? a.kind, 90 - push, won ? 60 : 52, me * (won ? 0.9 : 1.1), { flip: true });
      strokes(68, 44, '#b5452a');
      break;
    }
    case 'madre':
      put(other ?? a.kind, 54, 50, me * 1.3);
      put(a.kind, 100, 70, me * 0.62, { flip: true });
      break;
    case 'figlio':
      put(a.kind, 54, 50, me * 1.3);
      put(other ?? a.kind, 100, 70, me * 0.62, { flip: true });
      break;
    case 'fratello':
    case 'gioco': {
      const hop = Math.abs(Math.sin(t * 4)) * 6;
      put(a.kind, 44, 62 - (m.what === 'gioco' ? hop : 0), me * 0.8);
      put(other ?? a.kind, 90, 62 - (m.what === 'gioco' ? 6 - hop : 0), me * 0.8, { flip: true });
      break;
    }
    case 'amore':
    case 'gruppo':
      put(a.kind, 46, 57, me);
      put(other ?? a.kind, 88, 57, me, { flip: true });
      if (m.what === 'amore') {
        g.fillStyle = '#b5452a';
        const y = 25 + beat;
        g.beginPath();
        g.moveTo(67, y + 9);
        g.bezierCurveTo(56, y, 61, y - 7, 67, y);
        g.bezierCurveTo(73, y - 7, 78, y, 67, y + 9);
        g.fill();
      }
      break;
    case 'perso':
      put(other ?? a.kind, 84, 70, me * 0.95, { rot: 1.5, alpha: 0.65 });
      put(a.kind, 38, 57, me * 0.95, { rot: 0.1 });
      break;
    case 'sparito':
      put(a.kind, 38, 58, me * 0.95);
      // Resta solo la sagoma di chi non c'è.
      g.setLineDash([3, 4]);
      g.strokeStyle = '#f6efdc';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(94, 58, 21, 15, 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      put(other ?? a.kind, 94, 57, me * 0.85, { flip: true, alpha: 0.2 });
      break;
  }
  if (m.from) {
    // Non l'ha vissuto: qualcuno glielo ha insegnato, e resta in un angolo a raccontarlo.
    g.fillStyle = '#f3ead6';
    g.beginPath();
    g.arc(112, 21, 13, 0, TAU);
    g.fill();
    g.drawImage(actor(paint, a.kind, 0), 100, 9, 24, 24);
  }
  // I ricordi vecchi perdono i colori prima dei contorni.
  g.globalCompositeOperation = 'color';
  g.fillStyle = `rgba(160,128,88,${0.06 + 0.84 * (1 - force) ** 1.7})`;
  g.fillRect(0, 0, LARGA, ALTA);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = `rgba(243,234,214,${0.42 * (1 - force)})`;
  g.fillRect(0, 0, LARGA, ALTA);
  g.restore();
  g.globalAlpha *= 0.85;
  g.strokeStyle = TINTA[m.of];
  g.lineWidth = 2;
  if (m.from) g.setLineDash([5, 4]);
  g.stroke(edge);
  g.setLineDash([]);
  g.restore();
}

interface Nuvola {
  m: Ricordo;
  /** Orologio vero: anche con il tempo accelerato c'è modo di guardarla. */
  from: number;
  last: number;
}

/** Ciò che gli animali ricordano, disegnato sopra al prato. */
export class Nuvole {
  readonly canvas = document.createElement('canvas');
  private g: Ctx;
  private open = new Map<number, Nuvola>();
  private world: World | null = null;

  constructor(private paint: Ritratto) {
    this.canvas.id = 'ricordi';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.g = this.canvas.getContext('2d')!;
  }

  /** `pensa`: di chi si guarda il cervello. Le strade che immagina prendono il posto dei ricordi. */
  draw(w: World, r: Renderer, k: number, now: number, pensa = 0): void {
    if (w !== this.world) {
      this.world = w;
      this.open.clear();
    }
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(r.width * d) || this.canvas.height !== Math.round(r.height * d)) {
      this.canvas.width = Math.round(r.width * d);
      this.canvas.height = Math.round(r.height * d);
    }
    const g = this.g;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, r.width, r.height);
    this.segnala(w, r, k);
    const chosen = r.selected ? w.animal(r.selected) : undefined;
    if (chosen && isBeast(chosen) && !hidden(chosen)) {
      if (pensa === chosen.id) immaginate(g, chosen, (x, y, z) => r.toScreen(x, y, z), r.toScreen(chosen.px + (chosen.x - chosen.px) * k, chosen.py + (chosen.y - chosen.py) * k, chosen.pz + (chosen.z - chosen.pz) * k));
      else this.chart(w, r, chosen, k);
    }

    const at = (a: Animal): [number, number] => r.toScreen(a.px + (a.x - a.px) * k, a.py + (a.y - a.py) * k, a.pz + (a.z - a.pz) * k);
    const seen: { a: Animal; x: number; y: number; first: boolean }[] = [];
    for (const a of w.animals) {
      if (!isBeast(a) || (!a.recall && !this.open.has(a.id)) || hidden(a)) continue;
      const first = a === chosen;
      const zoom = r.scala(a.x, a.y);
      if (!first && SIZE[a.kind] * zoom < 34) continue;
      const [x, y] = at(a);
      if (x < -40 || y < -20 || x > r.width + 40 || y > r.height + 160) continue;
      seen.push({ a, x, y, first });
    }
    // Prima chi si sta seguendo, poi chi è più vicino al centro; due nuvole non si coprono mai.
    const [cx, cy] = [r.width / 2, r.height / 2];
    seen.sort((p, q) => Number(q.first) - Number(p.first) || Number(this.open.has(q.a.id)) - Number(this.open.has(p.a.id)) || Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy));
    const taken: [number, number, number, number][] = [];
    const alive = new Set<number>();
    for (const { a, x, y, first } of seen) {
      if (taken.length >= 5) break;
      let c = this.open.get(a.id);
      if (a.recall && a.recall.m !== c?.m && (!c || now - c.from > 3.2)) this.open.set(a.id, (c = { m: a.recall.m, from: now, last: now }));
      if (!c) continue;
      if (a.recall?.m === c.m && now - c.from < 7) c.last = now;
      const zoom = r.scala(a.x, a.y);
      const age = now - c.from;
      const end = Math.max(c.last, c.from + 3.4);
      const fade = Math.min(1, Math.max(0, 1 - (now - end) / 0.6));
      if (fade <= 0) continue;
      const pop = calm.matches ? 1 : 1 - Math.pow(1 - Math.min(1, age / 0.45), 3);
      const wide = Math.min(first ? 210 : 150, Math.max(first ? 150 : 96, SIZE[a.kind as Beast] * zoom * 0.95));
      const s = (wide / LARGA) * (0.5 + 0.5 * pop);
      const head = y - SIZE[a.kind as Beast] * a.genes.size * zoom * 0.62;
      const side = x > r.width * 0.72 ? -1 : 1;
      const bx = x + side * wide * 0.34 - (LARGA * s) / 2;
      const by = head - 26 - ALTA * s + (calm.matches ? 0 : Math.sin(now * 1.3 + a.id) * 2);
      const box: [number, number, number, number] = [bx, by, bx + LARGA * s, by + ALTA * s];
      if (taken.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue;
      taken.push(box);
      alive.add(a.id);
      g.save();
      g.globalAlpha = fade * pop;
      this.bubble(bx, by, s, x, head, side);
      g.translate(bx, by);
      g.scale(s, s);
      scenetta(g, w, a, c.m, Math.max(0.25, vivo(a, c.m, w.time)), calm.matches ? 0.4 : age, this.paint);
      g.restore();
    }
    for (const [id, c] of this.open) if (!alive.has(id) && now - c.last > 1) this.open.delete(id);
  }

  /** I segnalini sullo schermo, per chi ci fa clic. */
  segni: { x: number; y: number; r: number; id: number }[] = [];
  /**
   * Da lontano gli animali sono punti: un tondo col ritratto dice chi c'è, dove, e quanti sono.
   * Prima le scene in corso, col bordo rosso; poi branchi e solitari, finché c'è posto.
   */
  private segnala(w: World, r: Renderer, k: number): void {
    this.segni = [];
    const forza = Math.min(1, Math.max(0, (8.5 - r.cam.zoom) / 2.5));
    if (forza <= 0) return;
    const { g } = this;
    const at = (a: Animal): [number, number] => r.toScreen(a.px + (a.x - a.px) * k, a.py + (a.y - a.py) * k, a.pz + (a.z - a.pz) * k);
    const posti: { a: Animal; n: number; scena: boolean }[] = [];
    for (const s of [...w.scenes].sort((p, q) => q.weight - p.weight).slice(0, 7)) {
      const a = w.animal(s.id);
      if (a && !hidden(a) && s.weight >= 5) posti.push({ a, n: 1, scena: true });
    }
    const gruppi: { a: Animal; n: number }[] = [];
    for (const a of w.animals) {
      if (!isBeast(a) || SIZE[a.kind] < 8.5 || hidden(a) || a.age < VERT[a.kind].wean) continue;
      const q = gruppi.find((o) => o.a.kind === a.kind && Math.hypot(o.a.x - a.x, o.a.y - a.y) < 85);
      if (q) q.n++;
      else gruppi.push({ a, n: 1 });
    }
    gruppi.sort((p, q) => SIZE[q.a.kind as Beast] - SIZE[p.a.kind as Beast] || p.a.id - q.a.id);
    for (const o of gruppi) posti.push({ ...o, scena: false });
    g.save();
    g.globalAlpha = forza;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const { a, n, scena } of posti) {
      if (this.segni.length >= 26) break;
      const [x, y] = at(a);
      const raggio = scena ? 25 : 18;
      const cy = y - raggio - 13;
      if (x < 40 || y < 60 || x > r.width - 40 || y > r.height - 10) continue;
      if (this.segni.some((s) => Math.hypot(s.x - x, s.y - cy) < s.r + raggio + 4)) continue;
      this.segni.push({ x, y: cy, r: raggio, id: a.id });
      g.fillStyle = scena ? '#a8321c' : '#5b4a36';
      g.beginPath();
      g.moveTo(x - 5, cy + raggio - 1);
      g.lineTo(x, y);
      g.lineTo(x + 5, cy + raggio - 1);
      g.fill();
      g.shadowColor = 'rgba(20,14,8,.4)';
      g.shadowBlur = 7;
      g.shadowOffsetY = 2;
      g.beginPath();
      g.arc(x, cy, raggio + 2.5, 0, TAU);
      g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = '#f3ead6';
      g.beginPath();
      g.arc(x, cy, raggio, 0, TAU);
      g.fill();
      const l = raggio * 1.62;
      g.imageSmoothingQuality = 'high';
      g.drawImage(actor(this.paint, a.kind, a.genes.hue), x - l / 2, cy - l / 2, l, l);
      if (n < 2) continue;
      g.fillStyle = '#5b4a36';
      g.beginPath();
      g.arc(x + raggio * 0.8, cy - raggio * 0.72, 9, 0, TAU);
      g.fill();
      g.fillStyle = '#f3ead6';
      g.font = '600 12px "Alegreya Sans", sans-serif';
      g.fillText(String(n), x + raggio * 0.8, cy - raggio * 0.72 + 0.5);
    }
    g.restore();
  }

  /** La nuvola di carta e i cerchietti che la legano alla testa. */
  private bubble(x: number, y: number, s: number, hx: number, hy: number, side: number): void {
    const g = this.g;
    const [w, h] = [LARGA * s, ALTA * s];
    g.fillStyle = '#f3ead6';
    g.shadowColor = 'rgba(26,20,12,.38)';
    g.shadowBlur = 12;
    g.shadowOffsetY = 3;
    g.beginPath();
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const [px, py] = [x + w / 2 + Math.cos(a) * w * 0.44, y + h / 2 + Math.sin(a) * h * 0.4];
      g.moveTo(px + w * 0.15, py);
      g.arc(px, py, w * 0.15, 0, TAU);
    }
    g.rect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);
    const foot = [x + w / 2 - side * w * 0.26, y + h * 1.06];
    for (const [t, r] of [[0.28, 6.5], [0.62, 4.4], [0.9, 2.8]]) {
      const [px, py] = [foot[0] + (hx - foot[0]) * t, foot[1] + (hy - foot[1]) * t + 4];
      g.moveTo(px + r, py);
      g.arc(px, py, r, 0, TAU);
    }
    g.fill();
    g.shadowColor = 'transparent';
  }

  /** La mappa che chi si segue ha in testa: i posti che ricorda, e un filo verso chi conosce. */
  private chart(w: World, r: Renderer, a: Animal & { kind: Beast }, k: number): void {
    const g = this.g;
    const lift = SIZE[a.kind] * 0.3;
    const [ax, ay] = r.toScreen(a.px + (a.x - a.px) * k, a.py + (a.y - a.py) * k, a.pz + (a.z - a.pz) * k + lift);
    for (const m of a.memory) {
      const force = vivo(a, m, w.time);
      if (force < PERDUTO) continue;
      const tie = m.of === 'compagno' || m.of === 'rivale';
      const b = tie ? w.animal(m.who) : undefined;
      if (tie && (!b || b.dead || hidden(b))) continue;
      const [x, y] = b ? r.toScreen(b.px + (b.x - b.px) * k, b.py + (b.y - b.py) * k, b.pz + (b.z - b.pz) * k + lift) : r.toScreen(m.x, m.y);
      if (x < -60 || y < -60 || x > r.width + 60 || y > r.height + 60) {
        if (!tie || Math.hypot(x - ax, y - ay) > 3 * r.width) continue;
      }
      g.save();
      if (b) {
        g.globalAlpha = 0.25 + 0.6 * force;
        g.strokeStyle = TINTA[m.of];
        g.lineWidth = 1.2 + 2.4 * force;
        if (m.of === 'rivale') g.setLineDash([7, 6]);
        g.beginPath();
        g.moveTo(ax, ay);
        g.quadraticCurveTo((ax + x) / 2, Math.min(ay, y) - 26 - Math.abs(x - ax) * 0.1, x, y);
        g.stroke();
        g.restore();
        continue;
      }
      // Un segnalino piantato nel posto, più pallido se il ricordo svanisce.
      const s = 0.36 + 0.1 * force;
      g.globalAlpha = 0.35 + 0.6 * force;
      g.strokeStyle = TINTA[m.of];
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, 9, 4, 0, 0, TAU);
      g.moveTo(x, y);
      g.lineTo(x, y - 15);
      g.stroke();
      g.translate(x - (LARGA * s) / 2, y - 13 - ALTA * s);
      g.scale(s, s);
      g.fillStyle = '#f3ead6';
      g.fill(stain(m, 1.06));
      scenetta(g, w, a, m, force, 0.4, this.paint);
      g.restore();
    }
  }
}
