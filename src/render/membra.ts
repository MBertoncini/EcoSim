import { Rng } from '../sim/rng.ts';
import type { Beast } from '../sim/species.ts';
import { drawBeasts } from './bestie.ts';
import { B, drawWood, eye, fur, shape } from './bosco.ts';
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
} as const;

/** Da quale figura del primo o del secondo foglio viene ogni corpo nudo. */
const COPIES: [number, Box][] = [
  [B.stork, NUDI.stork], [B.crow, NUDI.crow], [B.hedgehog, NUDI.hedgehog], [B.mouse, NUDI.mouse],
  [M.squirrel, NUDI.squirrel], [M.marmot, NUDI.marmot], [N.piglet, NUDI.piglet], [N.robin, NUDI.robin], [N.cuckoo, NUDI.cuckoo],
];

type Foot = 'zoccolo' | 'zampa' | 'artiglio';
interface LegArt {
  /** Mantello in alto, colore in basso, piede. */
  coat: string;
  low: string;
  foot: string;
  type: Foot;
  hairs: string[];
  /** Mezza larghezza a coscia, ginocchio, caviglia e piede, su 64. */
  w: [number, number, number, number];
}

export type Limb = 'capriolo' | 'lupo' | 'volpe' | 'orso' | 'cinghiale' | 'camoscio' | 'lepre' | 'topo' | 'marmotta' | 'scoiattolo' | 'riccio' | 'cinghialetto';
const LEGS: Record<Limb, { fore: LegArt; hind: LegArt }> = (() => {
  const make = (coat: string, low: string, foot: string, type: Foot, hairs: string[], fore: LegArt['w'], hind: LegArt['w']): { fore: LegArt; hind: LegArt } => ({
    fore: { coat, low, foot, type, hairs, w: fore },
    hind: { coat, low, foot, type, hairs, w: hind },
  });
  return {
    capriolo: make('#a96a3b', '#93592f', '#2a1c15', 'zoccolo', ['rgba(90,45,15,.35)', 'rgba(225,165,110,.4)'], [44, 21, 13, 17], [58, 26, 14, 17]),
    camoscio: make('#8a5f3b', '#33211a', '#17100c', 'zoccolo', ['rgba(60,30,10,.4)', 'rgba(205,155,105,.35)'], [46, 24, 15, 20], [58, 28, 16, 20]),
    cinghiale: make('#4c3a2d', '#33261e', '#17100c', 'zoccolo', ['rgba(25,16,10,.5)', 'rgba(150,120,92,.4)'], [46, 24, 15, 20], [58, 28, 16, 20]),
    cinghialetto: make('#a8733f', '#7a5030', '#3a2417', 'zoccolo', ['rgba(80,40,10,.35)', 'rgba(240,205,150,.35)'], [42, 24, 17, 21], [54, 28, 18, 21]),
    lupo: make('#8a8073', '#a69a86', '#6f665b', 'zampa', ['rgba(45,38,32,.45)', 'rgba(190,178,158,.45)'], [44, 26, 19, 28], [58, 30, 18, 28]),
    volpe: make('#cb6a2e', '#2b1c17', '#1f1512', 'zampa', ['rgba(120,50,15,.35)', 'rgba(240,160,95,.4)'], [42, 25, 18, 27], [57, 29, 17, 27]),
    orso: make('#68452f', '#4a3022', '#38241a', 'zampa', ['rgba(40,22,10,.5)', 'rgba(150,105,70,.4)'], [52, 42, 35, 46], [60, 45, 36, 48]),
    lepre: make('#ab8557', '#b8976a', '#c7a97c', 'zampa', ['rgba(75,48,25,.4)', 'rgba(232,200,150,.45)'], [34, 20, 15, 22], [60, 34, 18, 28]),
    topo: make('#b5814f', '#d8a590', '#dca798', 'zampa', ['rgba(90,55,25,.35)', 'rgba(235,190,130,.4)'], [36, 21, 15, 26], [58, 32, 17, 28]),
    marmotta: make('#a07c4f', '#6b4e34', '#4a3424', 'zampa', ['rgba(70,42,20,.45)', 'rgba(230,195,140,.4)'], [46, 32, 24, 34], [58, 38, 25, 36]),
    scoiattolo: make('#b5581f', '#9a4a1c', '#8c4420', 'zampa', ['rgba(95,35,5,.4)', 'rgba(240,160,90,.45)'], [34, 23, 17, 26], [60, 36, 19, 30]),
    riccio: make('#7a5b42', '#6a4c36', '#5a3f2c', 'zampa', ['rgba(40,22,10,.4)', 'rgba(200,170,130,.3)'], [40, 30, 24, 36], [46, 32, 25, 38]),
  };
})();
const LIMBS = Object.keys(LEGS) as Limb[];

const strip = (n: number): Box => ({ sheet: 2, x: (n % 16) * 128, y: 1024 + Math.floor(n / 16) * 512, w: 128, h: 512 });
export const zampa = (of: Limb, hind: boolean): Box => strip(LIMBS.indexOf(of) * 2 + (hind ? 1 : 0));
export const STRISCE = {
  stork: strip(24),
  crow: strip(25),
  robin: strip(26),
  cuckoo: strip(27),
  biscia: strip(28),
  vipera: strip(29),
} as const;
/** Quota delle articolazioni lungo la striscia: ginocchio, caviglia, piede. */
export const GIUNTI = [0.36, 0.72, 0.94] as const;

/** Una zampa distesa, piede in basso e dita verso destra. Il ginocchio e la caviglia stanno alle quote di GIUNTI. */
function leg(c: Ctx, r: Rng, a: LegArt, hind: boolean): void {
  const [t, k, n, f] = a.w;
  const X = 64;
  const [yk, yn, yf] = GIUNTI.map((v) => v * 512);
  const heel = hind && a.type === 'zampa' ? 6 : 3;
  const outline = (): void =>
    shape(
      c,
      [X - t * 0.9, 0],
      [X - t * 1.02, 60, X - k * 1.35, yk - 50, X - k, yk],
      [X - k * 0.95, yk + 50, X - n - heel, yn - 60, X - n - heel, yn],
      [X - n, yn + 30, X - n, yf - 40, X - n - 1, yf - 8],
      [X - f * 0.9, yf + 6, X - f * 0.8, 506, X - f * 0.5, 506],
      [X, 508, X + f * 0.8, 508, X + f * 1.5, 505],
      [X + f * 1.75, 498, X + f * 1.4, yf + 2, X + n + 1, yf - 14],
      [X + n, yf - 50, X + n, yn + 40, X + n + 1, yn],
      [X + n + 2, yn - 60, X + k * 1.05, yk + 60, X + k, yk],
      [X + k * 1.25, yk - 60, X + t * 1.05, 70, X + t * 0.95, 0],
    );
  outline();
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, a.coat);
  g.addColorStop(0.34, a.coat);
  g.addColorStop(0.62, a.low);
  g.addColorStop(1, a.low);
  wash(c, g, 'rgba(40,18,4,.32)', 0.8, 3);
  outline();
  fur(c, r, 170, [0, 0, 128, yn], Math.PI * 0.56, 20, a.hairs, 2);
  // Il lato in ombra dà volume al muscolo.
  c.save();
  outline();
  c.clip();
  const s = c.createLinearGradient(X - t, 0, X + t, 0);
  s.addColorStop(0, 'rgba(20,8,0,.26)');
  s.addColorStop(0.45, 'rgba(20,8,0,0)');
  s.addColorStop(0.8, 'rgba(255,235,200,.1)');
  c.fillStyle = s;
  c.fillRect(0, 0, 128, 512);
  c.fillStyle = a.foot;
  if (a.type === 'zoccolo') {
    c.fillRect(0, yf + 1, 128, 40);
    c.strokeStyle = 'rgba(255,240,220,.25)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(X + f * 0.5, yf + 4);
    c.lineTo(X + f * 0.8, 506);
    c.stroke();
  } else {
    c.globalAlpha = 0.6;
    c.fillRect(0, yf - 4, 128, 44);
    c.globalAlpha = 1;
    c.strokeStyle = 'rgba(20,10,5,.6)';
    c.lineWidth = 2.4;
    for (const d of [0.5, 0.95]) {
      c.beginPath();
      c.moveTo(X + f * d, yf + 10);
      c.lineTo(X + f * (d + 0.12), 506);
      c.stroke();
    }
  }
  c.restore();
  // In alto sfuma: la spalla e la coscia si fondono col corpo.
  c.save();
  c.globalCompositeOperation = 'destination-out';
  const top = c.createLinearGradient(0, 0, 0, 120);
  top.addColorStop(0, 'rgba(0,0,0,1)');
  top.addColorStop(0.25, 'rgba(0,0,0,.85)');
  top.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = top;
  c.fillRect(0, 0, 128, 120);
  c.restore();
}

/** Zampa d'uccello: sottile, a scaglie, con le dita aperte. */
function birdLeg(c: Ctx, col: string, w: number, feather: string): void {
  const [yk, yn, yf] = GIUNTI.map((v) => v * 512);
  shape(c, [64 - w * 2.6, 0], [64 - w * 2.4, 60, 64 - w * 1.2, yk - 40, 64 - w, yk], [64 - w * 0.3, yk + 6, 64 + w * 0.3, yk + 6, 64 + w, yk], [64 + w * 1.2, yk - 40, 64 + w * 2.4, 60, 64 + w * 2.6, 0]);
  wash(c, feather, 'rgba(0,0,0,.25)', 0.4, 2);
  c.lineCap = 'round';
  for (const [k, color] of [[5, 'rgba(48,36,28,.85)'], [0, col]] as const) {
    c.strokeStyle = color;
    c.lineWidth = w * 1.5 + k;
    c.beginPath();
    c.moveTo(64, yk - 30);
    c.lineTo(64, yf);
    c.moveTo(64, yn - 5);
    c.lineTo(64, yn + 5);
    c.stroke();
    c.lineWidth = w * 1.05 + k * 0.8;
    c.beginPath();
    c.moveTo(64, yf);
    c.quadraticCurveTo(80, 494, 114, 500);
    c.moveTo(64, yf);
    c.quadraticCurveTo(84, 486, 108, 484);
    c.moveTo(64, yf);
    c.quadraticCurveTo(50, 492, 30, 500);
    c.stroke();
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
    shape(c, [78, 300], [84, 220, 170, 206, 256, 222], [316, 234, 346, 216, 378, 208], [414, 228, 406, 294, 368, 318], [304, 350, 214, 350, 150, 350], [100, 348, 76, 332, 78, 300]);
    wash(c, '#ab8557', 'rgba(60,35,10,.35)', 0.85, 3);
    fur(c, r, 380, [80, 205, 400, 350], Math.PI, 18, ['rgba(75,48,25,.4)', 'rgba(232,200,150,.45)', 'rgba(110,75,40,.35)']);
    shape(c, [150, 344], [220, 326, 300, 330, 362, 306], [340, 344, 230, 356, 150, 350]);
    c.fillStyle = 'rgba(245,232,208,.75)';
    c.fill();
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
  LIMBS.forEach((of) => {
    at(zampa(of, false), (k, r) => leg(k, r, LEGS[of].fore, false), 40 + LIMBS.indexOf(of));
    at(zampa(of, true), (k, r) => leg(k, r, LEGS[of].hind, true), 80 + LIMBS.indexOf(of));
  });
  at(STRISCE.stork, (k) => birdLeg(k, '#c2402b', 11, '#f0eadc'), 5);
  at(STRISCE.crow, (k) => birdLeg(k, '#1b1b22', 11, '#2b2d38'), 6);
  at(STRISCE.robin, (k) => birdLeg(k, '#6d4a34', 9, '#d9cdb4'), 7);
  at(STRISCE.cuckoo, (k) => birdLeg(k, '#d1a23a', 9, '#d9dadb'), 8);
  at(STRISCE.biscia, (k, r) => snake(k, r, false), 9);
  at(STRISCE.vipera, (k, r) => snake(k, r, true), 10);
  return canvas;
}

export const LIMB_OF: Partial<Record<Beast, Limb>> = {
  capriolo: 'capriolo', lupo: 'lupo', volpe: 'volpe', orso: 'orso', cinghiale: 'cinghiale', camoscio: 'camoscio',
  lepre: 'lepre', topo: 'topo', marmotta: 'marmotta', scoiattolo: 'scoiattolo', riccio: 'riccio',
};
