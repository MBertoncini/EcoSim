import { Rng } from '../sim/rng.ts';
import type { Beast } from '../sim/species.ts';
import { drawBeasts } from './bestie.ts';
import { B, drawWood, eye, fur, sagoma, shape, volume } from './bosco.ts';
import { M, drawHighlands } from './monti.ts';
import { N, drawNew } from './nuovi.ts';
import { blob, posa, wash, type Ctx } from './sprites.ts';

/**
 * Il terzo foglio: l'anatomia. Corpi senza zampe, da piegare lungo lo scheletro,
 * e strisce verticali (zampe, serpenti) da avvolgere attorno alle ossa.
 */
export const LATO = 2048;
/** Un riquadro in pixel; `sheet` dice su quale foglio sta. */
export interface Box {
  sheet: 0 | 1 | 2;
  x: number;
  y: number;
  w: number;
  h: number;
}

const big = (n: number): Box => ({ sheet: 2, x: (n % 4) * 512, y: Math.floor(n / 4) * 512, w: 512, h: 512 });
/** Le caselle piccole occupano la metà destra della seconda riga. */
const small = (n: number): Box => ({ sheet: 2, x: 1024 + (n % 4) * 256, y: 512 + Math.floor(n / 4) * 256, w: 256, h: 256 });

export const NUDI = {
  hareTorso: big(0),
  hareHead: { ...big(1), w: 256, h: 256 } as Box,
  hareEar: { sheet: 2, x: 768, y: 0, w: 256, h: 256 } as Box,
  lid: { sheet: 2, x: 512, y: 256, w: 256, h: 256 } as Box,
  shell: { sheet: 2, x: 768, y: 256, w: 256, h: 256 } as Box,
  stork: big(2),
  crow: big(3),
  hedgehog: big(4),
  mouse: big(5),
  squirrel: small(0),
  marmot: small(1),
  piglet: small(2),
  robin: small(3),
  cuckoo: small(4),
  /** Lo scoiattolo in corsa, disteso. */
  squirrelRun: small(5),
} as const;

/** Da quale figura del primo o del secondo foglio viene ogni corpo nudo. */
const COPIES: [number, Box][] = [
  [B.stork, NUDI.stork], [B.crow, NUDI.crow], [B.hedgehog, NUDI.hedgehog], [B.mouse, NUDI.mouse],
  [M.squirrel, NUDI.squirrel], [M.marmot, NUDI.marmot], [N.piglet, NUDI.piglet], [N.robin, NUDI.robin], [N.cuckoo, NUDI.cuckoo],
];

export type Limb = 'capriolo' | 'lupo' | 'volpe' | 'orso' | 'cinghiale' | 'camoscio' | 'lepre' | 'topo' | 'marmotta' | 'scoiattolo' | 'riccio' | 'cinghialetto';
export type Rgb = [number, number, number];
type Pt = [number, number];
type Five<T> = [T, T, T, T, T];

/**
 * Una zampa ferma, in frazioni della sua altezza: x in avanti, y verso l'alto, zero sotto l'attacco.
 * Davanti: spalla, gomito, carpo, nodello, punta. Dietro: anca, ginocchio, garretto, nodello, punta.
 * Il gomito e il garretto guardano indietro, il ginocchio in avanti: da qui vengono tutte le pieghe.
 */
export interface Arto {
  rest: Five<Pt>;
  /** Mezzo spessore a ogni articolazione. */
  r: Five<number>;
  /** Muscolo in più a metà del primo e del secondo osso: davanti e dietro. */
  swell: [number, number, number, number];
  /** Quanto si piega l'articolazione bassa quando la zampa è tutta raccolta, in radianti. */
  fold: number;
  /** Lunghezza e altezza del piede. */
  foot: [number, number];
}
export interface Zampe {
  fore: Arto;
  hind: Arto;
  /** Colore a ogni articolazione, e quello del piede. */
  coat: Five<Rgb>;
  toe: Rgb;
  hoof: boolean;
}
const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
const coat = (...c: Five<string>): Five<Rgb> => c.map(rgb) as Five<Rgb>;

/** Zoccoli: ossa lunghe e sottili, garretto alto. `k` ingrossa tutto. */
const hoofed = (k: number, col: Five<Rgb>, toe: string): Zampe => ({
  fore: { rest: [[0, 1], [-0.15, 0.71], [-0.06, 0.38], [-0.06, 0.105], [0.01, 0]], r: [0.1 * k, 0.07 * k, 0.038 * k, 0.027 * k, 0.027 * k], swell: [0.01, 0.015, 0.014 * k, 0.012 * k], fold: 1.75, foot: [0.1 * k, 0.075 * k] },
  hind: { rest: [[0, 1], [0.14, 0.66], [-0.14, 0.41], [-0.105, 0.11], [-0.03, 0]], r: [0.13 * k, 0.09 * k, 0.041 * k, 0.028 * k, 0.027 * k], swell: [0.02, 0.05, 0.012 * k, 0.03 * k], fold: 0.95, foot: [0.1 * k, 0.075 * k] },
  coat: col, toe: rgb(toe), hoof: true,
});
/** Zampe da corridore: carpo e garretto bassi, dita larghe. */
const pawed = (k: number, col: Five<Rgb>, toe: string): Zampe => ({
  fore: { rest: [[0, 1], [-0.16, 0.66], [-0.055, 0.26], [-0.03, 0.085], [0.07, 0]], r: [0.1 * k, 0.076 * k, 0.045 * k, 0.038 * k, 0.034 * k], swell: [0.01, 0.015, 0.016 * k, 0.014 * k], fold: 1.6, foot: [0.17 * k, 0.1 * k] },
  hind: { rest: [[0, 1], [0.17, 0.62], [-0.15, 0.32], [-0.09, 0.085], [0.02, 0]], r: [0.14 * k, 0.1 * k, 0.045 * k, 0.036 * k, 0.034 * k], swell: [0.02, 0.05, 0.014 * k, 0.034 * k], fold: 1.0, foot: [0.175 * k, 0.095 * k] },
  coat: col, toe: rgb(toe), hoof: false,
});
/** Piccoli: zampe corte davanti, dietro un piede lungo che si posa tutto. */
const small4 = (k: number, long: number, col: Five<Rgb>, toe: string): Zampe => ({
  fore: { rest: [[0, 1], [-0.16, 0.62], [-0.04, 0.24], [-0.01, 0.09], [0.1, 0]], r: [0.13 * k, 0.1 * k, 0.062 * k, 0.05 * k, 0.04 * k], swell: [0.02, 0.02, 0.01, 0.01], fold: 1.5, foot: [0.2 * k, 0.1 * k] },
  hind: { rest: [[0, 1], [0.26, 0.56], [-0.17, 0.25], [-0.13, 0.08], [long * 0.72 - 0.13, 0]], r: [0.2 * k, 0.16 * k, 0.07 * k, 0.055 * k, 0.045 * k], swell: [0.03, 0.05, 0.01, 0.03], fold: 0.9, foot: [long, 0.11 * k] },
  coat: col, toe: rgb(toe), hoof: false,
});
export const ZAMPE: Record<Limb, Zampe> = {
  capriolo: hoofed(1, coat('#b67343', '#b06d3e', '#9c5f35', '#8a522d', '#7d4a2a'), '#33231b'),
  camoscio: hoofed(1.1, coat('#94663f', '#875a37', '#4a3124', '#38251c', '#32211a'), '#1f1612'),
  cinghiale: hoofed(1.22, coat('#5d4838', '#523e30', '#3b2c22', '#30231b', '#2c2019'), '#1d1511'),
  cinghialetto: hoofed(1.25, coat('#ac7743', '#a06c3c', '#865a35', '#6f4a2d', '#684529'), '#3a2619'),
  lupo: pawed(1.04, coat('#8c8274', '#928878', '#ab9e8a', '#b3a692', '#b3a692'), '#a99c88'),
  volpe: pawed(1, coat('#cf6e31', '#c2622b', '#4a2a1d', '#2c1d18', '#2c1d18'), '#2a1c17'),
  orso: {
    fore: { rest: [[0, 1], [-0.1, 0.58], [-0.02, 0.2], [0, 0.1], [0.14, 0]], r: [0.17, 0.15, 0.115, 0.1, 0.08], swell: [0.02, 0.03, 0.01, 0.02], fold: 1.3, foot: [0.32, 0.15] },
    hind: { rest: [[0, 1], [0.15, 0.52], [-0.1, 0.2], [-0.08, 0.1], [0.15, 0]], r: [0.2, 0.17, 0.115, 0.1, 0.08], swell: [0.02, 0.05, 0.01, 0.03], fold: 0.8, foot: [0.37, 0.15] },
    coat: coat('#6f4b34', '#69462f', '#573827', '#4b3022', '#472d20'), toe: rgb('#46301f'), hoof: false,
  },
  lepre: small4(0.84, 0.36, coat('#b18b5c', '#b08a5b', '#bb986a', '#c5a478', '#c9a97e'), '#c9a97e'),
  topo: small4(0.95, 0.42, coat('#b98552', '#b98552', '#cf9a7c', '#dba592', '#dca798'), '#dca798'),
  marmotta: small4(1.05, 0.44, coat('#a37f51', '#9a764a', '#7b5b3c', '#644831', '#5d432e'), '#523b29'),
  scoiattolo: small4(0.85, 0.4, coat('#b95c22', '#b1551f', '#a34c1c', '#96481f', '#8c4420'), '#8c4420'),
  riccio: small4(1.1, 0.4, coat('#7f6047', '#7a5b42', '#6f523b', '#6a4c36', '#6a4c36'), '#634732'),
};

const strip = (n: number): Box => ({ sheet: 2, x: (n % 16) * 128, y: 1024 + Math.floor(n / 16) * 512, w: 128, h: 512 });
const plate = (n: number): Box => ({ sheet: 2, x: n * 256, y: 1536, w: 256, h: 256 });
export const STRISCE = {
  /** Pelo chiaro, da tingere: riveste ogni osso. */
  pelo: strip(0),
  /** Tinta unita: contorni, tarsi degli uccelli. */
  liscio: strip(1),
  biscia: strip(28),
  vipera: strip(29),
} as const;
export const PIEDI = { zoccolo: plate(0), zampa: plate(1), dita: plate(2) } as const;
/** Quota della larghezza della striscia che è davvero dipinta: il resto sfuma. */
export const PIENO = 0.93;

/** Il rivestimento di un osso: bordi morbidi, luce davanti, ombra dietro. */
function sleeve(c: Ctx, r: Rng, hairy: boolean): void {
  // Il contorno ha il bordo netto, il pelo un po' più morbido.
  const e = hairy ? 6 : 2.5;
  c.fillStyle = hairy ? '#ececec' : '#ffffff';
  c.fillRect(0, 0, 128, 512);
  if (hairy) {
    c.lineWidth = 2;
    for (let i = 0; i < 520; i++) {
      const x = r.range(0, 128);
      const y = r.range(-20, 512);
      c.strokeStyle = r.pick(['rgba(40,20,5,.3)', 'rgba(40,20,5,.18)', 'rgba(255,255,255,.7)']);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + r.gauss() * 4 - 2, y + 20);
      c.stroke();
    }
    const g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(30,12,0,.42)');
    g.addColorStop(0.38, 'rgba(30,12,0,.06)');
    g.addColorStop(0.7, 'rgba(255,250,235,.16)');
    g.addColorStop(1, 'rgba(30,12,0,.14)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 512);
  }
  c.globalCompositeOperation = 'destination-in';
  const m = c.createLinearGradient(0, 0, 128, 0);
  m.addColorStop(0, 'rgba(0,0,0,0)');
  m.addColorStop(e / 128, 'rgba(0,0,0,1)');
  m.addColorStop(1 - e / 128, 'rgba(0,0,0,1)');
  m.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = m;
  c.fillRect(0, 0, 128, 512);
  c.globalCompositeOperation = 'source-over';
}

/** I piedi, chiari da tingere: suola in basso (y 240), punta a destra (x 244), tallone a sinistra (x 12). */
function feet(at: (b: Box, fn: (c: Ctx, r: Rng) => void) => void): void {
  at(PIEDI.zoccolo, (c) => {
    shape(c, [40, 238], [34, 180, 44, 90, 62, 36], [96, 14, 150, 14, 176, 40], [204, 100, 228, 170, 244, 238], [180, 242, 100, 242, 40, 238]);
    wash(c, '#ffffff', 'rgba(20,8,0,.3)', 0.9, 8);
    // Le due unghie.
    c.strokeStyle = 'rgba(0,0,0,.55)';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(132, 70);
    c.quadraticCurveTo(142, 160, 156, 236);
    c.stroke();
  });
  at(PIEDI.zampa, (c) => {
    shape(c, [14, 206], [14, 130, 40, 66, 92, 56], [150, 44, 214, 92, 240, 160], [250, 196, 246, 238, 222, 240], [150, 244, 80, 244, 40, 240], [20, 238, 14, 226, 14, 206]);
    wash(c, '#ffffff', 'rgba(20,8,0,.28)', 0.9, 7);
    c.strokeStyle = 'rgba(25,12,5,.6)';
    c.lineWidth = 7;
    for (const x of [172, 208]) {
      c.beginPath();
      c.moveTo(x - 10, 172);
      c.quadraticCurveTo(x + 4, 200, x, 236);
      c.stroke();
    }
  });
  at(PIEDI.dita, (c) => {
    // Zampa d'uccello: tre dita avanti, una dietro.
    for (const [w, col] of [[34, 'rgba(48,36,28,.85)'], [22, '#ffffff']] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      for (const [x, y, qx, qy] of [[238, 226, 150, 190], [214, 190, 150, 168], [20, 226, 60, 190]]) {
        c.beginPath();
        c.moveTo(92, 176);
        c.quadraticCurveTo(qx, qy, x, y);
        c.stroke();
      }
    }
  });
}

/** Le zampe ferme, sull'icona di una scheda: due di fianco, nei pixel del disegno del corpo (lato 512). */
export function gambe(c: Ctx, of: Limb, hip: Pt, shoulder: Pt, ground: number, near: boolean): void {
  const set = ZAMPE[of];
  const dim = near ? 1 : 0.7;
  const css = ([r, g, b]: Rgb): string => `rgb(${[r, g, b].map((v) => Math.round(v * 255 * dim)).join(',')})`;
  for (const [z, at] of [[set.hind, hip], [set.fore, shoulder]] as const) {
    const L = ground - at[1];
    const j = z.rest.map(([x, y]) => [at[0] + x * L + (near ? 0 : 30), ground - y * L]);
    for (const grow of [5, 0]) {
      c.fillStyle = '#33251b';
      for (let i = near && grow ? 1 : 0; i < 3; i++) {
        const [a, b] = [j[i], j[i + 1]];
        const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [nx, ny] = [-(b[1] - a[1]) / n, (b[0] - a[0]) / n];
        const [ra, rb] = [z.r[i] * L + grow, z.r[i + 1] * L + grow];
        if (!grow) {
          const g = c.createLinearGradient(a[0], a[1], b[0], b[1]);
          g.addColorStop(0, css(set.coat[i]));
          g.addColorStop(1, css(set.coat[i + 1]));
          c.fillStyle = g;
        }
        c.beginPath();
        c.moveTo(a[0] + nx * ra, a[1] + ny * ra);
        c.lineTo(b[0] + nx * rb, b[1] + ny * rb);
        c.lineTo(b[0] - nx * rb, b[1] - ny * rb);
        c.lineTo(a[0] - nx * ra, a[1] - ny * ra);
        c.fill();
        blob(c, a[0], a[1], ra, ra);
        c.fill();
        blob(c, b[0], b[1], rb, rb);
        c.fill();
      }
      const [w, h] = [z.foot[0] * L, z.foot[1] * L];
      if (!grow) c.fillStyle = css(set.toe);
      blob(c, j[4][0] - w * 0.3, ground - h * 0.45, w * 0.55 + grow, h * 0.55 + grow);
      c.fill();
    }
  }
}

/** Il corpo di un serpente visto dall'alto, testa in alto e coda in fondo. */
function snake(c: Ctx, r: Rng, viper: boolean): void {
  const base = viper ? '#a88a62' : '#6f7a55';
  shape(c, [64, 4], [100, 30, 112, 90, 112, 170], [112, 300, 98, 420, 66, 510], [62, 510, 60, 510, 58, 508], [30, 420, 16, 300, 16, 170], [16, 90, 28, 30, 64, 4]);
  wash(c, base, 'rgba(25,20,5,.5)', 0.8, 4);
  c.save();
  shape(c, [64, 4], [100, 30, 112, 90, 112, 170], [112, 300, 98, 420, 66, 510], [62, 510, 60, 510, 58, 508], [30, 420, 16, 300, 16, 170], [16, 90, 28, 30, 64, 4]);
  c.clip();
  for (let y = 8; y < 510; y += 7) {
    for (let i = 0; i < 9; i++) {
      blob(c, 16 + i * 12 + ((y / 7) % 2) * 6, y, 5, 3);
      c.fillStyle = r.pick(['rgba(255,245,200,.12)', 'rgba(20,15,5,.16)', 'rgba(20,15,5,.08)']);
      c.fill();
    }
  }
  for (let i = 0; i < 22; i++) {
    const y = 24 + i * 22;
    if (viper) {
      c.fillStyle = '#4a3423';
      c.beginPath();
      c.moveTo(i % 2 ? 42 : 58, y);
      c.lineTo(i % 2 ? 76 : 92, y + 2);
      c.lineTo(i % 2 ? 72 : 88, y + 13);
      c.lineTo(i % 2 ? 38 : 54, y + 11);
      c.fill();
    } else {
      for (const s of [1, -1]) {
        blob(c, 64 + s * 32, y + (s > 0 ? 0 : 9), 8, 5);
        c.fillStyle = 'rgba(28,30,18,.75)';
        c.fill();
      }
    }
  }
  const g = c.createLinearGradient(16, 0, 112, 0);
  g.addColorStop(0, 'rgba(10,8,0,.45)');
  g.addColorStop(0.35, 'rgba(255,250,215,.12)');
  g.addColorStop(0.6, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(10,8,0,.45)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 512);
  c.restore();
}

function hare(at: (b: Box, fn: (c: Ctx, r: Rng) => void) => void): void {
  at(NUDI.hareTorso, (c, r) => {
    blob(c, 72, 262, 25, 20);
    wash(c, '#f2eadb', 'rgba(90,60,30,.2)', 0.6, 2);
    const body = (): void => sagoma(c, [[78, 292], [86, 248], [122, 222], [176, 214], [236, 222], [290, 230], [334, 222], [366, 208], [394, 216], [402, 246], [390, 284], [366, 314], [322, 332], [262, 330], [206, 322], [160, 336], [112, 340], [86, 322]]);
    body();
    wash(c, '#b08a5c', 'rgba(60,35,10,.35)', 0.85, 3);
    body();
    fur(c, r, 420, [80, 205, 400, 345], Math.PI, 18, ['rgba(75,48,25,.4)', 'rgba(232,200,150,.45)', 'rgba(110,75,40,.35)']);
    c.save();
    body();
    c.clip();
    blob(c, 268, 344, 112, 24);
    c.fillStyle = 'rgba(245,232,208,.8)';
    c.fill();
    c.restore();
    body();
    volume(c, 208, 344, [[146, 276, 70, 58], [350, 262, 44, 50]]);
  });
  at(NUDI.hareHead, (c, r) => {
    // Attaccata per la nuca, in basso a sinistra.
    shape(c, [60, 150], [60, 100, 92, 78, 128, 86], [162, 96, 188, 118, 192, 138], [184, 160, 150, 168, 116, 172], [84, 176, 62, 170, 60, 150]);
    wash(c, '#b08a5c', 'rgba(60,35,10,.35)', 0.8, 3);
    fur(c, r, 90, [58, 80, 190, 172], Math.PI, 12, ['rgba(80,50,25,.35)', 'rgba(230,200,150,.4)']);
    shape(c, [100, 166], [120, 152, 160, 158, 184, 148], [170, 166, 130, 172, 100, 170]);
    c.fillStyle = 'rgba(245,232,208,.8)';
    c.fill();
    eye(c, 136, 118, 9, '#b9772a');
    blob(c, 189, 136, 5, 4);
    c.fillStyle = '#4a2d22';
    c.fill();
    c.strokeStyle = 'rgba(60,40,30,.5)';
    c.lineWidth = 1.5;
    for (const k of [-0.2, 0.1, 0.4]) {
      c.beginPath();
      c.moveTo(176, 144);
      c.lineTo(176 + 44 * Math.cos(k), 146 + 44 * Math.sin(k));
      c.stroke();
    }
  });
  at(NUDI.hareEar, (c) => {
    shape(c, [106, 244], [84, 170, 92, 80, 128, 26], [164, 80, 172, 170, 146, 244]);
    wash(c, '#a98054', 'rgba(60,35,10,.35)', 0.8, 3);
    shape(c, [118, 230], [104, 170, 112, 96, 130, 56], [150, 100, 152, 170, 136, 230]);
    c.fillStyle = 'rgba(226,190,160,.65)';
    c.fill();
    shape(c, [109, 66], [113, 50, 120, 36, 128, 26], [137, 36, 144, 50, 149, 66]);
    c.fillStyle = '#231a15';
    c.fill();
  });
}

/** Lo scoiattolo disteso nella corsa: schiena lunga, petto bianco, ciuffi all'indietro. */
function squirrelRun(c: Ctx, r: Rng): void {
  for (const [x, k] of [[184, 0], [196, 1]] as const) {
    shape(c, [x + 8, 100], [x - 4, 82, x - 22, 62, x - 34, 54], [x - 20, 50, x + 8, 62, x + 20, 92]);
    wash(c, k ? '#a9501f' : '#7c3815', 'rgba(50,15,0,.4)', 0.85, 2.4);
  }
  const body = (): void => sagoma(c, [[38, 166], [48, 138], [80, 122], [116, 126], [148, 122], [170, 106], [188, 92], [208, 86], [228, 95], [241, 110], [247, 122], [236, 134], [214, 140], [198, 154], [186, 176], [162, 190], [122, 188], [92, 184], [62, 194], [44, 186]]);
  body();
  wash(c, '#b95c22', 'rgba(80,25,0,.4)', 0.85, 3);
  body();
  fur(c, r, 260, [36, 84, 230, 196], Math.PI * 0.96, 13, ['rgba(95,35,5,.4)', 'rgba(240,160,90,.45)']);
  c.save();
  body();
  c.clip();
  sagoma(c, [[104, 192], [140, 176], [176, 164], [200, 142], [236, 128], [214, 150], [192, 186], [150, 204]]);
  c.fillStyle = 'rgba(243,230,210,.92)';
  c.fill();
  c.restore();
  body();
  volume(c, 84, 196, [[74, 158, 42, 36], [170, 156, 26, 30]]);
  blob(c, 246, 118, 5, 5);
  c.fillStyle = '#2a140c';
  c.fill();
  eye(c, 214, 107, 8);
}

export function drawAnatomy(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LATO;
  const c = canvas.getContext('2d')!;
  const at = (b: Box, fn: (c: Ctx, r: Rng) => void, seed: number): void => {
    c.save();
    c.translate(b.x, b.y);
    c.beginPath();
    c.rect(2, 2, b.w - 4, b.h - 4);
    c.clip();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    fn(c, new Rng(seed));
    c.restore();
  };
  posa.nudo = true;
  const copy = (i: number, fn: (c: Ctx, r: Rng) => void): void => {
    const to = COPIES.find((o) => o[0] === i);
    if (to) at(to[1], fn, i * 7919 + 13);
  };
  drawWood(copy);
  drawBeasts(copy);
  drawHighlands(copy);
  drawNew(copy);
  posa.nudo = false;
  at(NUDI.squirrelRun, squirrelRun, 77);
  hare((b, fn) => at(b, fn, 71));
  at(NUDI.lid, (k) => {
    // Palpebra: una mezzaluna di pelo, da tingere.
    blob(k, 128, 128, 112, 104);
    wash(k, '#ffffff', 'rgba(0,0,0,.2)', 0, 2);
    k.beginPath();
    k.moveTo(26, 150);
    k.quadraticCurveTo(128, 214, 230, 142);
    k.lineWidth = 20;
    k.strokeStyle = 'rgba(25,14,8,.9)';
    k.stroke();
  }, 3);
  at(NUDI.shell, (k) => {
    // Mezzo guscio, rotto in alto.
    k.beginPath();
    k.moveTo(40, 96);
    for (let i = 0; i <= 8; i++) k.lineTo(40 + i * 22, i % 2 ? 122 : 92);
    k.bezierCurveTo(222, 190, 180, 236, 128, 236);
    k.bezierCurveTo(76, 236, 34, 190, 40, 96);
    k.closePath();
    wash(k, '#f6efe0', 'rgba(110,90,60,.35)', 0.8, 4);
  }, 4);
  at(STRISCE.pelo, (k, r) => sleeve(k, r, true), 40);
  at(STRISCE.liscio, (k, r) => sleeve(k, r, false), 41);
  feet((b, fn) => at(b, fn, 42));
  at(STRISCE.biscia, (k, r) => snake(k, r, false), 9);
  at(STRISCE.vipera, (k, r) => snake(k, r, true), 10);
  return canvas;
}

export const LIMB_OF: Partial<Record<Beast, Limb>> = {
  capriolo: 'capriolo', lupo: 'lupo', volpe: 'volpe', orso: 'orso', cinghiale: 'cinghiale', camoscio: 'camoscio',
  lepre: 'lepre', topo: 'topo', marmotta: 'marmotta', scoiattolo: 'scoiattolo', riccio: 'riccio',
};
