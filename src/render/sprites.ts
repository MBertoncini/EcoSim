import { Rng } from '../sim/rng.ts';
import { drawBeasts } from './bestie.ts';
import { drawWood } from './bosco.ts';
import { drawHighlands } from './monti.ts';
import { drawNew } from './nuovi.ts';

/**
 * L'atlante delle figure: ogni pianta e insetto è disegnato qui, a inchiostro e acquerello.
 * Le figure "da tingere" (petali, ali, erba) sono chiare: il colore arriva dai geni o dalla stagione.
 */
export const CELL_PX = 256;
export const COLS = 16;
export const ROWS = 16;

export const S = {
  grass: 0, // 0-7
  stem: 101, // 101-108, una per fiore
  petals: 16, // 16-23
  heart: 24, // 24-31
  bush: 109,
  cave: 110,
  sink: 111,
  rudd: 112,
  trout: 113,
  pike: 114,
  fishTail: 115,
  nymph: 116,
  dragonBody: 117,
  dragonWing: 118,
  mayfly: 119,
  larvetta: 120,
  strider: 121,
  bud: 14,
  seed: 15,
  wing: 32,
  butterflyBody: 33,
  bee: 34,
  beeWing: 35,
  ladybug: 36,
  ant: 37,
  spider: 38,
  hornet: 39,
  segment: 40,
  larvaHead: 41,
  chrysalis: 42,
  web: 43,
  aphid: 44,
  skep: 48,
  anthill: 49,
  rock: 50, // 50-51
  reed: 52, // 52-53
  lily: 54,
  lilyFlower: 55,
  mushroom: 56,
  fern: 57,
  birdBody: 58,
  birdWing: 59,
  glow: 64,
  shadow: 65,
  streak: 66,
  flake: 67,
  mote: 68,
  ring: 69,
  bundle: 70,
  eggsButterfly: 71,
  eggsLadybug: 72,
  eggSac: 73,
  spawn: 74,
  grub: 75,
  pupa: 76,
  tadpole: 77,
  tail: 78,
  frog: 79,
  frogLeap: 80,
  drone: 81,
  queen: 82,
  tongue: 83,
} as const;

export type Ctx = CanvasRenderingContext2D;
/** Quando `nudo` è vero gli animali si disegnano senza zampe: quelle articolate stanno in membra.ts. */
export const posa = { nudo: false };
export const INK = 'rgba(48,36,28,';
export const TAU = Math.PI * 2;

export function blob(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
}

/** Riempimento ad acquerello: velatura, pigmento che si raccoglie ai bordi, tratto a china. */
export function wash(c: Ctx, fill: string | CanvasGradient, edge = 'rgba(0,0,0,.18)', ink = 0.75, width = 2): void {
  c.fillStyle = fill;
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = edge;
  c.lineWidth = width * 5;
  c.stroke();
  c.restore();
  if (ink > 0) {
    c.strokeStyle = `${INK}${ink})`;
    c.lineWidth = width;
    c.stroke();
  }
}

function blade(c: Ctx, x: number, y: number, len: number, lean: number, w: number, base: string, tip: string): void {
  const tx = x + lean;
  const ty = y - len;
  const mx = x + lean * 0.25;
  const my = y - len * 0.6;
  const g = c.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, base);
  g.addColorStop(1, tip);
  c.beginPath();
  c.moveTo(x - w, y);
  c.quadraticCurveTo(mx - w, my, tx, ty);
  c.quadraticCurveTo(mx + w, my, x + w, y);
  c.closePath();
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = `${INK}.28)`;
  c.lineWidth = 1;
  c.stroke();
}

export function leaf(c: Ctx, x: number, y: number, len: number, ang: number, w: number, fill: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(w, -len * 0.45, 0, -len);
  c.quadraticCurveTo(-w, -len * 0.45, 0, 0);
  wash(c, fill, 'rgba(20,50,10,.2)', 0.5, 1.4);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -len * 0.9);
  c.strokeStyle = 'rgba(235,245,200,.45)';
  c.lineWidth = 1.3;
  c.stroke();
  c.restore();
}

function grass(c: Ctx, r: Rng, v: number): void {
  const n = v < 5 ? 15 : 10;
  for (let i = 0; i < n; i++) {
    const back = i / n;
    const s = Math.round(178 + 72 * back);
    const x = 128 + r.gauss() * 26;
    blade(
      c,
      x,
      250,
      r.range(95, v < 5 ? 215 : 230),
      (x - 128) * r.range(0.7, 1.9) + r.gauss() * 20,
      r.range(3.2, 6),
      `rgb(${s * 0.7},${s * 0.76},${s * 0.66})`,
      `rgb(${s},${s},${s * 0.86})`,
    );
  }
  if (v >= 5) {
    // Spighe
    for (let k = 0; k < 3; k++) {
      const x = 96 + k * 32 + r.gauss() * 5;
      const lean = (k - 1) * 26 + r.gauss() * 8;
      c.strokeStyle = 'rgb(205,200,160)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(128 + (k - 1) * 8, 250);
      c.quadraticCurveTo(x, 120, x + lean, 34 + k * 9);
      c.stroke();
      for (let j = 0; j < 11; j++) {
        const t = j / 11;
        const sx = x + lean - lean * 0.24 * t;
        const sy = 34 + k * 9 + t * 58;
        blob(c, sx + (j % 2 ? 4 : -4), sy, 3.2, 6.5, j % 2 ? 0.5 : -0.5);
        wash(c, 'rgb(250,232,180)', 'rgba(120,80,20,.2)', 0.4, 1);
      }
    }
  }
}

function stem(c: Ctx, r: Rng, sp: number): void {
  const greens = ['#7f9a5a', '#6f9150', '#8aa07a', '#6a9a52', '#5f9058', '#76905a', '#5a8a50', '#8f9f86'];
  const g = greens[sp];
  c.lineCap = 'round';
  if (sp === 4) {
    for (let i = 0; i < 6; i++) blade(c, 128 + (i - 2.5) * 9, 252, r.range(130, 200), (i - 2.5) * 20, 7, '#3d6b45', '#8fb873');
  }
  const path = (): void => {
    c.beginPath();
    c.moveTo(128, 252);
    c.bezierCurveTo(124, 180, 133, 90, 128, 4);
  };
  path();
  c.strokeStyle = `${INK}.6)`;
  c.lineWidth = sp === 4 ? 9 : 6.5;
  c.stroke();
  path();
  c.strokeStyle = g;
  c.lineWidth = sp === 4 ? 6.5 : 4;
  c.stroke();
  if (sp === 0) {
    for (let i = 0; i < 7; i++) {
      const y = 246 - i * 19;
      const side = i % 2 ? 1 : -1;
      const ang = side * (1.15 - i * 0.06);
      leaf(c, 128, y, 58 - i * 4, ang, 9, g);
      leaf(c, 128 + side * 22, y - 12, 24, ang - side * 0.8, 6, g);
      leaf(c, 128 + side * 20, y - 9, 22, ang + side * 0.7, 6, g);
    }
  } else if (sp === 1) {
    for (let i = 0; i < 8; i++) leaf(c, 128, 250 - i * 13, 62 - i * 5, (i % 2 ? 1 : -1) * (1.3 - i * 0.07), 13, g);
  } else if (sp === 2) {
    for (let i = 0; i < 7; i++) leaf(c, 128, 240 - i * 27, 72 - i * 6, (i % 2 ? 1 : -1) * 0.62, 6, g);
  } else if (sp === 3) {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const x = 128 + side * (38 + i * 3);
      const y = 214 - i * 34;
      c.beginPath();
      c.moveTo(128, y + 26);
      c.quadraticCurveTo(128 + side * 16, y + 16, x, y);
      c.strokeStyle = g;
      c.lineWidth = 2.6;
      c.stroke();
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + (k - 1) * 1.9;
        blob(c, x + Math.cos(a) * 15, y + Math.sin(a) * 15, 16, 11, a);
        wash(c, g, 'rgba(20,50,10,.2)', 0.5, 1.4);
        c.beginPath();
        c.arc(x + Math.cos(a) * 14, y + Math.sin(a) * 14, 7, a - 1, a + 1);
        c.strokeStyle = 'rgba(230,245,205,.75)';
        c.lineWidth = 2.6;
        c.stroke();
      }
    }
  } else if (sp === 6) {
    // Una rosetta di foglie lucide, rasoterra.
    for (let i = 0; i < 9; i++) leaf(c, 128, 250, 92, (i - 4) * 0.36, 26, g);
  } else if (sp === 7) {
    for (let i = 0; i < 16; i++) leaf(c, 128 + (i % 4) * 3 - 5, 252 - i * 6, 84 - i * 2, (i % 2 ? 1 : -1) * (0.7 - i * 0.03), 5, g);
  } else if (sp === 5) {
    for (let i = 0; i < 11; i++) leaf(c, 128, 246 - i * 19, 48 - i * 2, (i % 2 ? 1 : -1) * 0.95, 8, g);
  }
}

function petalRing(c: Ctx, n: number, r0: number, len: number, w: number, rng: Rng, shade: number, tip = 1): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng.gauss() * 0.04;
    const l = len * rng.range(0.92, 1.06);
    c.save();
    c.translate(128, 128);
    c.rotate(a);
    c.beginPath();
    c.moveTo(-w * 0.3, -r0);
    c.bezierCurveTo(-w, -r0 - l * 0.5, -w * tip, -r0 - l, 0, -r0 - l);
    c.bezierCurveTo(w * tip, -r0 - l, w, -r0 - l * 0.5, w * 0.3, -r0);
    c.closePath();
    const s = shade * rng.range(0.94, 1.04);
    const g = c.createLinearGradient(0, -r0, 0, -r0 - l);
    g.addColorStop(0, `rgb(${175 * s},${175 * s},${175 * s})`);
    g.addColorStop(1, `rgb(${250 * s},${250 * s},${250 * s})`);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = `${INK}.5)`;
    c.lineWidth = 1.7;
    c.stroke();
    c.beginPath();
    c.moveTo(0, -r0 - l * 0.12);
    c.lineTo(0, -r0 - l * 0.78);
    c.moveTo(-w * 0.32, -r0 - l * 0.3);
    c.lineTo(-w * 0.28, -r0 - l * 0.72);
    c.moveTo(w * 0.32, -r0 - l * 0.3);
    c.lineTo(w * 0.28, -r0 - l * 0.72);
    c.strokeStyle = 'rgba(60,40,40,.17)';
    c.lineWidth = 1.1;
    c.stroke();
    c.restore();
  }
}

function petals(c: Ctx, r: Rng, sp: number): void {
  if (sp === 0) {
    const four: [number, number, number, number][] = [
      [128, 78, 80, 58],
      [74, 134, 60, 66],
      [182, 134, 60, 66],
      [128, 166, 84, 62],
    ];
    four.forEach(([x, y, rx, ry], i) => {
      c.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * TAU;
        const q = 1 + Math.sin(a * 7 + i * 2) * 0.035 + Math.sin(a * 13 + i) * 0.022;
        c.lineTo(x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q);
      }
      c.closePath();
      const g = c.createRadialGradient(128, 128, 14, 128, 128, 125);
      g.addColorStop(0, '#8c8c8c');
      g.addColorStop(0.45, i === 3 ? '#f2f2f2' : '#d2d2d2');
      g.addColorStop(1, '#ffffff');
      wash(c, g, 'rgba(60,0,0,.10)', 0.5, 1.8);
      c.save();
      c.clip();
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * TAU + r.gauss() * 0.06;
        c.beginPath();
        c.moveTo(128, 128);
        c.quadraticCurveTo(128 + Math.cos(a + 0.1) * 70, 128 + Math.sin(a + 0.1) * 70, 128 + Math.cos(a) * 122, 128 + Math.sin(a) * 122);
        c.strokeStyle = 'rgba(70,20,20,.11)';
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.restore();
    });
  } else if (sp === 1) {
    petalRing(c, 19, 22, 90, 15, r, 0.9);
    petalRing(c, 17, 22, 84, 14, r, 1);
  } else if (sp === 2) {
    for (let i = 0; i < 11; i++) {
      c.save();
      c.translate(128, 128);
      c.rotate((i / 11) * TAU + r.gauss() * 0.06);
      c.beginPath();
      c.moveTo(-3, -20);
      c.lineTo(-23, -84);
      c.lineTo(-13, -98);
      c.lineTo(-8, -86);
      c.lineTo(0, -112);
      c.lineTo(8, -86);
      c.lineTo(13, -98);
      c.lineTo(23, -84);
      c.lineTo(3, -20);
      c.closePath();
      const g = c.createLinearGradient(0, -20, 0, -110);
      g.addColorStop(0, '#a5a5a5');
      g.addColorStop(1, '#ffffff');
      wash(c, g, 'rgba(0,0,60,.10)', 0.5, 1.7);
      c.restore();
    }
  } else if (sp === 3) {
    for (let ring = 5; ring >= 0; ring--) {
      const n = 6 + ring * 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.4;
        const d = ring * 16;
        const s = 175 + ring * 13 + r.range(-10, 10);
        blob(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.94, 7.5, 21, a + Math.PI / 2);
        wash(c, `rgb(${s},${s},${s})`, 'rgba(60,0,40,.12)', 0.38, 1.2);
      }
    }
  } else if (sp === 4) {
    const fall = (x: number, y: number, len: number, w: number, a: number, s: string): void => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      c.moveTo(-5, 0);
      c.bezierCurveTo(-w * 0.5, len * 0.35, -w * 1.4, len * 0.7, 0, len);
      c.bezierCurveTo(w * 1.4, len * 0.7, w * 0.5, len * 0.35, 5, 0);
      c.closePath();
      wash(c, s, 'rgba(110,60,0,.13)', 0.55, 1.8);
      for (let k = -3; k <= 3; k++) {
        c.beginPath();
        c.moveTo(k * 1.5, 12);
        c.quadraticCurveTo(k * 6, len * 0.4, k * 7, len * 0.62);
        c.strokeStyle = 'rgba(110,50,10,.35)';
        c.lineWidth = 1.3;
        c.stroke();
      }
      c.restore();
    };
    fall(120, 112, 84, 17, Math.PI - 0.22, '#e6e6e6');
    fall(136, 112, 84, 17, Math.PI + 0.22, '#dcdcdc');
    fall(118, 116, 108, 32, 1.25, '#f2f2f2');
    fall(138, 116, 108, 32, -1.25, '#f2f2f2');
    fall(128, 118, 120, 40, 0, '#ffffff');
  } else if (sp === 6) {
    petalRing(c, 5, 12, 62, 17, r, 0.72, 0.3);
    c.save();
    c.translate(128, 128);
    c.rotate(TAU / 10);
    c.translate(-128, -128);
    petalRing(c, 5, 8, 104, 46, r, 1, 0.34);
    c.restore();
  } else if (sp === 7) {
    // Una spiga: verticilli di fiorellini, più fitti in cima.
    for (let i = 0; i < 9; i++) {
      const y = 226 - i * 24;
      for (let k = 0; k < 6; k++) {
        const s = 170 + ((i * 7 + k * 31) % 80);
        blob(c, 128 + (k - 2.5) * (12 - i * 0.7), y - (k % 2) * 8, 10, 13, (k - 2.5) * 0.25);
        wash(c, `rgb(${s},${s},${s})`, 'rgba(40,0,60,.14)', 0.4, 1.3);
      }
    }
  } else {
    petalRing(c, 26, 20, 88, 8.5, r, 0.88);
    petalRing(c, 24, 20, 78, 8, r, 1);
  }
}

function heart(c: Ctx, r: Rng, sp: number): void {
  const dots = (n: number, rad: number, colors: string[], size: number): void => {
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt(i / n) * rad;
      const a = i * 2.39996;
      blob(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, size, size);
      c.fillStyle = r.pick(colors);
      c.fill();
    }
  };
  if (sp === 0) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const d = r.range(28, 42);
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 12, 128 + Math.sin(a) * 12);
      c.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
      c.strokeStyle = 'rgba(25,18,28,.8)';
      c.lineWidth = 1.7;
      c.stroke();
      blob(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3.6, 3.6);
      c.fillStyle = '#231a26';
      c.fill();
    }
    blob(c, 128, 128, 17, 17);
    wash(c, '#8c9b62', 'rgba(30,40,10,.4)', 0.8, 2);
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.moveTo(128, 128);
      c.lineTo(128 + Math.cos((i / 8) * TAU) * 15, 128 + Math.sin((i / 8) * TAU) * 15);
      c.strokeStyle = '#3a3324';
      c.lineWidth = 2;
      c.stroke();
    }
  } else if (sp === 1 || sp === 5) {
    blob(c, 128, 128, sp === 1 ? 31 : 25, sp === 1 ? 29 : 24);
    wash(c, '#dfa21f', 'rgba(140,70,0,.35)', 0.7, 2);
    dots(110, sp === 1 ? 27 : 21, ['#f7cf4a', '#e9b02a', '#c98414', '#fbe07a'], 2.5);
  } else if (sp === 2) {
    for (let i = 0; i < 26; i++) {
      const a = r.range(0, TAU);
      const d = r.range(8, 34);
      blade(c, 128, 128, -Math.sin(a) * d || 1, Math.cos(a) * d, 2.4, '#4d2f7d', '#a076cf');
    }
    dots(34, 20, ['#3e2768', '#6c479c', '#c9a7e4'], 2.8);
  } else if (sp === 3) {
    dots(16, 16, ['rgba(255,240,250,.8)', 'rgba(255,220,240,.6)'], 3);
  } else if (sp === 6) {
    blob(c, 128, 128, 17, 17);
    wash(c, '#24306b', 'rgba(0,0,30,.4)', 0.5, 1.5);
    dots(12, 13, ['#e9edc4', '#9fb6d8'], 3);
  } else if (sp === 7) {
    for (let i = 0; i < 8; i++) {
      blob(c, 122 + (i % 2) * 14, 214 - i * 24, 3, 4);
      c.fillStyle = 'rgba(245,235,255,.7)';
      c.fill();
    }
  } else {
    blob(c, 128, 138, 7, 22);
    wash(c, '#c66f10', 'rgba(90,30,0,.4)', 0.6, 1.5);
  }
}

function butterflyWing(c: Ctx): void {
  // Ali destre viste dall'alto; il corpo sta sul bordo sinistro della cella.
  const hind = (): void => {
    c.beginPath();
    c.moveTo(8, 132);
    c.bezierCurveTo(60, 116, 140, 130, 146, 172);
    c.bezierCurveTo(148, 202, 122, 206, 108, 210);
    c.lineTo(100, 246);
    c.lineTo(88, 214);
    c.bezierCurveTo(50, 220, 22, 190, 8, 142);
    c.closePath();
  };
  const fore = (): void => {
    c.beginPath();
    c.moveTo(6, 124);
    c.bezierCurveTo(40, 60, 130, 10, 226, 14);
    c.bezierCurveTo(246, 18, 214, 84, 196, 122);
    c.bezierCurveTo(140, 146, 60, 144, 6, 134);
    c.closePath();
  };
  const paint = (shape: () => void, cx: number, cy: number): void => {
    shape();
    const g = c.createRadialGradient(8, 128, 10, cx, cy, 200);
    g.addColorStop(0, '#c4c4c4');
    g.addColorStop(0.4, '#ffffff');
    g.addColorStop(1, '#efefef');
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    shape();
    c.strokeStyle = 'rgba(28,20,24,.93)';
    c.lineWidth = 34;
    c.stroke();
    c.restore();
  };
  paint(hind, 100, 180);
  for (const [x, y] of [[126, 184], [112, 200], [86, 204], [64, 194]] as const) {
    blob(c, x, y, 6, 4.5, 0.6);
    c.fillStyle = 'rgba(150,185,235,.95)';
    c.fill();
  }
  blob(c, 84, 178, 10, 9);
  wash(c, '#c8412c', 'rgba(0,0,0,.35)', 0.9, 3);
  paint(fore, 140, 70);
  c.save();
  fore();
  c.clip();
  c.strokeStyle = 'rgba(28,20,24,.85)';
  for (const [x, y, w] of [[224, 18, 4], [220, 46, 4], [210, 76, 4], [198, 104, 4], [150, 134, 3.5], [100, 138, 3]] as const) {
    c.beginPath();
    c.moveTo(6, 128);
    c.quadraticCurveTo(x * 0.5, y * 0.5 + 62, x, y);
    c.lineWidth = w;
    c.stroke();
  }
  c.beginPath();
  c.ellipse(112, 74, 9, 20, 0.7, 0, TAU);
  c.fillStyle = 'rgba(28,20,24,.88)';
  c.fill();
  for (const [x, y] of [[212, 40], [205, 62], [196, 84], [186, 106]] as const) {
    blob(c, x, y, 5, 5);
    c.fillStyle = 'rgba(255,248,220,.95)';
    c.fill();
  }
  c.restore();
  c.save();
  hind();
  c.clip();
  c.strokeStyle = 'rgba(28,20,24,.7)';
  c.lineWidth = 3;
  for (const [x, y] of [[146, 172], [118, 208], [84, 214], [48, 208]] as const) {
    c.beginPath();
    c.moveTo(8, 136);
    c.lineTo(x, y);
    c.stroke();
  }
  c.restore();
}

function legs(c: Ctx, spec: [number, number, number, number, number, number][], w: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [x, y, kx, ky, ex, ey] of spec) {
    for (const s of [1, -1]) {
      c.beginPath();
      c.moveTo(128 + s * x, y);
      c.lineTo(128 + s * kx, ky);
      c.lineTo(128 + s * ex, ey);
      c.stroke();
    }
  }
}

function antennae(c: Ctx, y: number, mx: number, my: number, ex: number, ey: number, w: number, color: string, club = 0): void {
  c.strokeStyle = color;
  c.lineWidth = w;
  for (const s of [1, -1]) {
    c.beginPath();
    c.moveTo(128 + s * 5, y);
    c.quadraticCurveTo(128 + s * mx, my, 128 + s * ex, ey);
    c.stroke();
    if (club) {
      blob(c, 128 + s * ex, ey, club, club);
      c.fillStyle = color;
      c.fill();
    }
  }
}

function insects(at: (i: number, fn: (c: Ctx, r: Rng) => void) => void): void {
  at(S.wing, (c) => butterflyWing(c));
  at(S.butterflyBody, (c) => {
    antennae(c, 60, 16, 26, 38, 8, 3.4, '#2a2022', 5.5);
    blob(c, 128, 158, 13, 62);
    wash(c, '#6d5b3c', 'rgba(20,10,0,.5)', 0.9, 3);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(117, 130 + i * 14);
      c.quadraticCurveTo(128, 136 + i * 14, 139, 130 + i * 14);
      c.strokeStyle = 'rgba(30,20,10,.55)';
      c.lineWidth = 3;
      c.stroke();
    }
    blob(c, 128, 98, 17, 28);
    wash(c, '#3a2f29', 'rgba(0,0,0,.4)', 0.9, 3);
    blob(c, 128, 66, 12, 12);
    wash(c, '#2c2422', 'rgba(0,0,0,.4)', 0.9, 2);
  });
  at(S.bee, (c, r) => {
    antennae(c, 52, 14, 30, 26, 22, 5, '#2a2018');
    legs(c, [[20, 96, 52, 84, 62, 64], [22, 108, 60, 116, 74, 138], [18, 120, 48, 152, 56, 190]], 6, '#3a2a1a');
    c.save();
    c.beginPath();
    c.moveTo(128, 122);
    c.bezierCurveTo(182, 126, 178, 200, 128, 236);
    c.bezierCurveTo(78, 200, 74, 126, 128, 122);
    c.closePath();
    wash(c, '#d99a2b', 'rgba(100,50,0,.4)', 0.9, 4);
    c.clip();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(70, 150 + i * 21);
      c.quadraticCurveTo(128, 166 + i * 21, 186, 150 + i * 21);
      c.strokeStyle = 'rgba(45,28,16,.92)';
      c.lineWidth = 10;
      c.stroke();
    }
    c.restore();
    blob(c, 128, 98, 34, 32);
    wash(c, '#b98438', 'rgba(70,35,0,.4)', 0.8, 3.5);
    for (let i = 0; i < 90; i++) {
      const a = r.range(0, TAU);
      const d = r.range(8, 34);
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * d, 98 + Math.sin(a) * d);
      c.lineTo(128 + Math.cos(a) * (d + 9), 98 + Math.sin(a) * (d + 9));
      c.strokeStyle = r.chance(0.5) ? 'rgba(245,205,120,.8)' : 'rgba(110,65,20,.7)';
      c.lineWidth = 2.2;
      c.stroke();
    }
    blob(c, 128, 58, 24, 18);
    wash(c, '#4b3420', 'rgba(0,0,0,.35)', 0.9, 3);
    for (const s of [1, -1]) {
      blob(c, 128 + s * 18, 58, 8, 13, s * 0.35);
      c.fillStyle = '#17110e';
      c.fill();
    }
  });
  at(S.beeWing, (c) => {
    const w = (x: number, y: number, rx: number, ry: number, a: number): void => {
      blob(c, x, y, rx, ry, a);
      c.fillStyle = 'rgba(232,240,248,.55)';
      c.fill();
      c.strokeStyle = 'rgba(70,50,35,.75)';
      c.lineWidth = 2.6;
      c.stroke();
    };
    w(84, 156, 72, 25, 0.42);
    w(122, 110, 112, 33, -0.12);
    c.strokeStyle = 'rgba(70,50,35,.45)';
    c.lineWidth = 2;
    for (const [x, y] of [[214, 78], [226, 98], [190, 126]] as const) {
      c.beginPath();
      c.moveTo(14, 122);
      c.lineTo(x, y);
      c.stroke();
    }
  });
  at(S.ladybug, (c) => {
    antennae(c, 44, 20, 26, 34, 24, 5, '#1c1618');
    legs(c, [[50, 90, 88, 72, 100, 54], [60, 136, 104, 138, 118, 156], [50, 180, 88, 206, 94, 228]], 8, '#1c1618');
    blob(c, 128, 66, 42, 32);
    wash(c, '#1f191b', 'rgba(0,0,0,.4)', 0.9, 4);
    for (const s of [1, -1]) {
      blob(c, 128 + s * 27, 62, 10, 12, s * 0.5);
      c.fillStyle = '#f6efdf';
      c.fill();
    }
    blob(c, 128, 146, 78, 86);
    const g = c.createRadialGradient(100, 106, 8, 128, 146, 96);
    g.addColorStop(0, '#ff8c68');
    g.addColorStop(0.35, '#dd3a22');
    g.addColorStop(1, '#9c1c12');
    wash(c, g, 'rgba(70,0,0,.25)', 0.9, 4);
    c.beginPath();
    c.moveTo(128, 62);
    c.lineTo(128, 231);
    c.strokeStyle = '#2a1214';
    c.lineWidth = 4;
    c.stroke();
    blob(c, 128, 80, 17, 14);
    c.fillStyle = '#1c1416';
    c.fill();
    for (const s of [1, -1]) {
      for (const [x, y, q] of [[42, 114, 15], [28, 158, 16], [48, 188, 13]] as const) {
        blob(c, 128 + s * x, y, q, q);
        c.fillStyle = '#1c1416';
        c.fill();
      }
    }
    blob(c, 98, 104, 13, 22, 0.55);
    c.fillStyle = 'rgba(255,255,255,.4)';
    c.fill();
  });
  at(S.ant, (c) => {
    const k = '#2a201d';
    c.lineJoin = 'round';
    antennae(c, 48, 40, 34, 40, 6, 6, k);
    legs(c, [[10, 100, 58, 78, 76, 42], [10, 114, 66, 118, 96, 142], [10, 126, 56, 158, 72, 212]], 6.5, k);
    blob(c, 128, 186, 34, 50);
    wash(c, '#4a3830', 'rgba(0,0,0,.4)', 0.9, 4);
    for (const y of [168, 188, 208]) {
      c.beginPath();
      c.moveTo(98, y);
      c.quadraticCurveTo(128, y + 9, 158, y);
      c.strokeStyle = 'rgba(230,200,160,.35)';
      c.lineWidth = 3;
      c.stroke();
    }
    blob(c, 128, 134, 8, 10);
    wash(c, k, 'rgba(0,0,0,.4)', 0.9, 2);
    blob(c, 128, 108, 16, 26);
    wash(c, '#3d2e28', 'rgba(0,0,0,.4)', 0.9, 3);
    blob(c, 128, 62, 26, 25);
    wash(c, '#46342c', 'rgba(0,0,0,.4)', 0.9, 3);
  });
  at(S.spider, (c) => {
    const k = '#6b4524';
    legs(c, [[14, 92, 62, 40, 58, 8], [18, 100, 86, 78, 110, 40], [18, 112, 84, 136, 112, 178], [14, 118, 54, 178, 62, 240]], 8, `${INK}.9)`);
    legs(c, [[14, 92, 62, 40, 58, 8], [18, 100, 86, 78, 110, 40], [18, 112, 84, 136, 112, 178], [14, 118, 54, 178, 62, 240]], 4.5, '#b07a45');
    blob(c, 128, 164, 46, 54);
    wash(c, '#a5692f', 'rgba(50,20,0,.45)', 0.9, 4);
    // La croce bianca del ragno crociato
    c.fillStyle = '#fbf1d8';
    for (const [x, y, rx, ry] of [[128, 138, 5, 10], [128, 164, 5, 9], [128, 186, 4, 7], [110, 150, 8, 4], [146, 150, 8, 4]] as const) {
      blob(c, x, y, rx, ry);
      c.fill();
    }
    blob(c, 128, 98, 23, 24);
    wash(c, k, 'rgba(30,10,0,.4)', 0.9, 3);
    for (const x of [119, 125, 131, 137]) {
      blob(c, x, 80, 2.4, 2.4);
      c.fillStyle = '#100a08';
      c.fill();
    }
  });
  at(S.hornet, (c) => {
    antennae(c, 44, 22, 20, 40, 14, 5, '#2a1a12');
    legs(c, [[20, 92, 58, 78, 70, 54], [22, 104, 66, 110, 84, 134], [18, 116, 54, 154, 62, 196]], 6.5, '#e0b53a');
    c.save();
    c.beginPath();
    c.moveTo(128, 118);
    c.bezierCurveTo(176, 130, 172, 206, 128, 246);
    c.bezierCurveTo(84, 206, 80, 130, 128, 118);
    c.closePath();
    wash(c, '#2b1c18', 'rgba(0,0,0,.4)', 0.95, 4);
    c.clip();
    c.fillStyle = '#e08a22';
    c.fillRect(70, 184, 120, 30);
    c.fillStyle = '#d9a93a';
    c.fillRect(70, 142, 120, 5);
    c.fillRect(70, 164, 120, 5);
    c.restore();
    blob(c, 128, 94, 30, 31);
    wash(c, '#1d1514', 'rgba(0,0,0,.4)', 0.95, 4);
    blob(c, 128, 52, 26, 20);
    wash(c, '#e0862a', 'rgba(90,30,0,.4)', 0.95, 3);
    for (const s of [1, -1]) {
      blob(c, 128 + s * 20, 52, 8, 13, s * 0.4);
      c.fillStyle = '#3b150d';
      c.fill();
    }
  });
  at(S.segment, (c) => {
    blob(c, 128, 128, 96, 100);
    const g = c.createRadialGradient(100, 90, 10, 128, 128, 105);
    g.addColorStop(0, '#d6eb95');
    g.addColorStop(1, '#86b04c');
    wash(c, g, 'rgba(30,60,0,.3)', 0.8, 7);
    c.beginPath();
    c.moveTo(118, 34);
    c.quadraticCurveTo(140, 128, 118, 222);
    c.strokeStyle = 'rgba(30,26,20,.9)';
    c.lineWidth = 24;
    c.stroke();
    for (const y of [74, 128, 182]) {
      blob(c, 127, y, 14, 14);
      c.fillStyle = '#ef8a2c';
      c.fill();
    }
  });
  at(S.larvaHead, (c) => {
    blob(c, 128, 128, 84, 88);
    wash(c, '#a8c763', 'rgba(30,60,0,.3)', 0.85, 7);
    for (const y of [92, 164]) {
      blob(c, 158, y, 13, 15);
      c.fillStyle = '#1e1a16';
      c.fill();
    }
  });
  at(S.chrysalis, (c) => {
    c.beginPath();
    c.moveTo(118, 30);
    c.bezierCurveTo(180, 44, 192, 120, 160, 180);
    c.quadraticCurveTo(142, 220, 124, 246);
    c.quadraticCurveTo(96, 190, 92, 130);
    c.bezierCurveTo(88, 80, 96, 48, 118, 30);
    c.closePath();
    const g = c.createLinearGradient(90, 0, 185, 0);
    g.addColorStop(0, '#dfe6a4');
    g.addColorStop(1, '#8fa054');
    wash(c, g, 'rgba(50,50,0,.3)', 0.85, 5);
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(98 + i * 4, 140 + i * 18);
      c.quadraticCurveTo(134, 152 + i * 18, 170 - i * 9, 136 + i * 18);
      c.strokeStyle = `${INK}.45)`;
      c.lineWidth = 4;
      c.stroke();
    }
    c.beginPath();
    c.moveTo(94, 96);
    c.quadraticCurveTo(200, 86, 178, 66);
    c.strokeStyle = 'rgba(250,250,235,.9)';
    c.lineWidth = 3;
    c.stroke();
  });
  at(S.web, (c) => {
    c.strokeStyle = 'rgba(250,250,245,.85)';
    c.lineWidth = 1.5;
    const spokes = 15;
    const rad = (i: number): number => 110 + Math.sin(i * 2.3) * 12;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU;
      c.beginPath();
      c.moveTo(128, 128);
      c.lineTo(128 + Math.cos(a) * rad(i), 128 + Math.sin(a) * rad(i));
      c.stroke();
    }
    c.lineWidth = 1.1;
    for (let k = 1; k < 13; k++) {
      c.beginPath();
      for (let i = 0; i <= spokes; i++) {
        const a = (i / spokes) * TAU;
        const d = (rad(i % spokes) * k) / 13;
        const am = a - Math.PI / spokes;
        const x = 128 + Math.cos(a) * d;
        const y = 128 + Math.sin(a) * d;
        if (i === 0) c.moveTo(x, y);
        else c.quadraticCurveTo(128 + Math.cos(am) * d * 0.93, 128 + Math.sin(am) * d * 0.93 + 1.5, x, y);
      }
      c.stroke();
    }
  });
  at(S.aphid, (c) => {
    legs(c, [[40, 100, 78, 74, 92, 80], [44, 130, 84, 134, 98, 150], [38, 160, 70, 192, 78, 208]], 8, 'rgba(60,70,30,.9)');
    blob(c, 128, 140, 54, 74);
    wash(c, '#b9d267', 'rgba(50,80,0,.4)', 0.8, 7);
    blob(c, 108, 112, 13, 24, 0.4);
    c.fillStyle = 'rgba(255,255,230,.5)';
    c.fill();
  });
}

/** Uova, larve, pupe, girini, rane, fuchi e regine: gli stadi e i sessi che mancavano alla tavola. */
function stages(at: (i: number, fn: (c: Ctx, r: Rng) => void) => void): void {
  at(S.eggsButterfly, (c) => {
    for (const [x, y] of [[92, 104], [134, 90], [170, 118], [78, 146], [120, 136], [158, 160], [112, 180]] as const) {
      blob(c, x, y, 24, 26);
      const g = c.createRadialGradient(x - 8, y - 10, 2, x, y, 28);
      g.addColorStop(0, '#fffbe0');
      g.addColorStop(1, '#d9d77c');
      wash(c, g, 'rgba(90,90,0,.25)', 0.8, 4);
      for (const k of [-10, 0, 10]) {
        c.beginPath();
        c.moveTo(x + k * 0.3, y - 23);
        c.quadraticCurveTo(x + k * 1.5, y, x + k * 0.3, y + 23);
        c.strokeStyle = `${INK}.25)`;
        c.lineWidth = 2;
        c.stroke();
      }
    }
  });
  at(S.eggsLadybug, (c, r) => {
    for (let i = 0; i < 12; i++) {
      const x = 74 + (i % 4) * 34 + (i > 3 && i < 8 ? 14 : 0) + r.gauss() * 3;
      const y = 92 + Math.floor(i / 4) * 38 + r.gauss() * 3;
      blob(c, x, y, 13, 27, r.gauss() * 0.12);
      const g = c.createLinearGradient(x - 13, y, x + 13, y);
      g.addColorStop(0, '#ffd565');
      g.addColorStop(1, '#e58a1c');
      wash(c, g, 'rgba(120,50,0,.25)', 0.8, 4);
    }
  });
  at(S.eggSac, (c, r) => {
    blob(c, 128, 132, 74, 66);
    const g = c.createRadialGradient(108, 108, 8, 128, 132, 80);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(1, '#d8ab4e');
    wash(c, g, 'rgba(110,70,0,.25)', 0.7, 4);
    for (let i = 0; i < 90; i++) {
      const a = r.range(0, TAU);
      const d = r.range(20, 74);
      const x = 128 + Math.cos(a) * d;
      const y = 132 + Math.sin(a) * d * 0.9;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + r.gauss() * 18, y + r.gauss() * 18, x + r.gauss() * 26, y + r.gauss() * 26);
      c.strokeStyle = r.chance(0.6) ? 'rgba(255,248,215,.75)' : 'rgba(140,95,30,.4)';
      c.lineWidth = 1.8;
      c.stroke();
    }
  });
  at(S.spawn, (c, r) => {
    const spots: [number, number][] = [];
    for (let i = 0; i < 400 && spots.length < 24; i++) {
      const a = r.range(0, TAU);
      const d = Math.sqrt(r.next()) * 88;
      const x = 128 + Math.cos(a) * d;
      const y = 128 + Math.sin(a) * d * 0.8;
      if (spots.every(([u, v]) => Math.hypot(u - x, v - y) > 25)) spots.push([x, y]);
    }
    for (const [x, y] of spots) {
      blob(c, x, y, 21, 20);
      wash(c, 'rgba(226,240,232,.55)', 'rgba(60,100,100,.15)', 0.45, 2.4);
      blob(c, x + 1, y + 2, 7, 7);
      c.fillStyle = '#241d1a';
      c.fill();
      blob(c, x - 8, y - 9, 4, 3, -0.6);
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fill();
    }
  });
  at(S.grub, (c) => {
    legs(c, [[24, 84, 66, 66, 84, 46], [26, 102, 76, 98, 98, 112], [24, 118, 66, 134, 84, 158]], 9, '#1e1b20');
    c.beginPath();
    c.moveTo(128, 60);
    c.bezierCurveTo(176, 74, 186, 140, 128, 240);
    c.bezierCurveTo(70, 140, 80, 74, 128, 60);
    c.closePath();
    wash(c, '#4d5361', 'rgba(0,0,20,.35)', 0.95, 4);
    for (let i = 0; i < 8; i++) {
      const y = 84 + i * 18;
      const w = 38 - Math.abs(i - 2) * 4.2;
      c.beginPath();
      c.moveTo(128 - w, y);
      c.quadraticCurveTo(128, y + 9, 128 + w, y);
      c.strokeStyle = 'rgba(18,16,22,.7)';
      c.lineWidth = 3;
      c.stroke();
      for (const s of [1, -1]) {
        blob(c, 128 + s * w * 0.62, y + 9, 5.5, 5);
        c.fillStyle = i === 2 || i === 5 ? '#f08a24' : '#22202a';
        c.fill();
      }
    }
    blob(c, 128, 50, 22, 18);
    wash(c, '#211d22', 'rgba(0,0,0,.4)', 0.95, 3);
  });
  at(S.pupa, (c) => {
    c.beginPath();
    c.moveTo(128, 34);
    c.bezierCurveTo(204, 44, 198, 170, 142, 226);
    c.lineTo(114, 226);
    c.bezierCurveTo(58, 170, 52, 44, 128, 34);
    c.closePath();
    const g = c.createRadialGradient(104, 86, 8, 128, 130, 110);
    g.addColorStop(0, '#ffc06a');
    g.addColorStop(1, '#d4621c');
    wash(c, g, 'rgba(90,30,0,.3)', 0.9, 4);
    for (const s of [1, -1]) {
      for (const [x, y, q] of [[22, 70, 9], [38, 108, 12], [20, 134, 8], [32, 160, 10], [14, 190, 7]] as const) {
        blob(c, 128 + s * x, y, q, q * 0.85);
        c.fillStyle = '#241a1a';
        c.fill();
      }
    }
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(82 + i * 7, 122 + i * 24);
      c.quadraticCurveTo(128, 134 + i * 24, 174 - i * 7, 122 + i * 24);
      c.strokeStyle = `${INK}.35)`;
      c.lineWidth = 3;
      c.stroke();
    }
  });
  // Pesci visti dall'alto, muso in su: il corpo e la coda sono separati, così la coda può battere.
  const fishBody = (c: Ctx, wide: number, nose: number, back: [string, string, string], fin: string, at0: number): Path2D => {
    for (const s of [1, -1]) {
      c.beginPath();
      c.moveTo(128 + s * wide * 0.8, at0);
      c.quadraticCurveTo(128 + s * (wide + 44), at0 + 6, 128 + s * (wide + 34), at0 + 40);
      c.quadraticCurveTo(128 + s * (wide + 8), at0 + 34, 128 + s * wide * 0.8, at0 + 18);
      c.closePath();
      wash(c, fin, 'rgba(60,20,10,.25)', 0.5, 2);
    }
    const p = new Path2D();
    p.moveTo(128, 12);
    p.bezierCurveTo(128 + nose, 14, 128 + wide, 60, 128 + wide, 108);
    p.bezierCurveTo(128 + wide, 168, 140, 206, 135, 246);
    p.lineTo(121, 246);
    p.bezierCurveTo(116, 206, 128 - wide, 168, 128 - wide, 108);
    p.bezierCurveTo(128 - wide, 60, 128 - nose, 14, 128, 12);
    p.closePath();
    const g = c.createLinearGradient(128 - wide, 0, 128 + wide, 0);
    g.addColorStop(0, back[0]);
    g.addColorStop(0.28, back[1]);
    g.addColorStop(0.5, back[2]);
    g.addColorStop(0.72, back[1]);
    g.addColorStop(1, back[0]);
    c.fillStyle = g;
    c.fill(p);
    c.strokeStyle = `${INK}.75)`;
    c.lineWidth = 3.5;
    c.stroke(p);
    return p;
  };
  const fishEyes = (c: Ctx, dx: number, y: number, col: string): void => {
    for (const s of [1, -1]) {
      blob(c, 128 + s * dx, y, 7, 9);
      c.fillStyle = col;
      c.fill();
      blob(c, 128 + s * (dx + 1), y, 4, 5);
      c.fillStyle = '#14110e';
      c.fill();
    }
  };
  at(S.rudd, (c) => {
    const p = fishBody(c, 38, 26, ['#e2c877', '#a8994f', '#5f6a3a'], '#d4532f', 78);
    c.save();
    c.clip(p);
    // Scaglie
    c.strokeStyle = 'rgba(50,45,20,.35)';
    c.lineWidth = 2;
    for (let j = 0; j < 13; j++) for (let i = -4; i <= 4; i++) {
      c.beginPath();
      c.arc(128 + i * 11 + (j % 2 ? 5.5 : 0), 74 + j * 12, 7, 0.2, Math.PI - 0.2);
      c.stroke();
    }
    c.restore();
    c.beginPath();
    c.moveTo(128, 112);
    c.quadraticCurveTo(136, 136, 128, 160);
    c.quadraticCurveTo(121, 136, 128, 112);
    wash(c, '#c65a36', 'rgba(60,20,10,.3)', 0.6, 2);
    fishEyes(c, 24, 48, '#e2832c');
  });
  at(S.trout, (c, r) => {
    const p = fishBody(c, 32, 22, ['#d8bd7c', '#9c8a4d', '#4e5531'], '#c69a55', 74);
    c.save();
    c.clip(p);
    for (let i = 0; i < 44; i++) {
      const x = 128 + r.range(-31, 31);
      const y = r.range(44, 220);
      const red = Math.abs(x - 128) > 17 && r.chance(0.6);
      if (red) {
        blob(c, x, y, 7, 7);
        c.fillStyle = 'rgba(240,222,180,.8)';
        c.fill();
      }
      blob(c, x, y, red ? 4 : 3.6, red ? 4 : 3.6);
      c.fillStyle = red ? '#c33a22' : '#221d16';
      c.fill();
    }
    c.restore();
    fishEyes(c, 20, 44, '#d9b25a');
  });
  at(S.pike, (c, r) => {
    const p = fishBody(c, 22, 12, ['#cfc886', '#7f8a48', '#3f5230'], '#b98a4a', 86);
    c.save();
    c.clip(p);
    for (let j = 0; j < 17; j++) for (const s of [1, -1]) {
      blob(c, 128 + s * r.range(8, 19), 78 + j * 10, r.range(3, 5), r.range(2, 3.4), s * 0.5);
      c.fillStyle = 'rgba(226,220,150,.8)';
      c.fill();
    }
    c.restore();
    // Muso piatto, a becco d'anatra
    c.strokeStyle = `${INK}.45)`;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(121, 22);
    c.quadraticCurveTo(128, 50, 135, 22);
    c.stroke();
    fishEyes(c, 11, 62, '#e0c04a');
  });
  at(S.fishTail, (c) => {
    c.beginPath();
    c.moveTo(119, 8);
    c.bezierCurveTo(122, 70, 104, 130, 62, 226);
    c.quadraticCurveTo(112, 206, 128, 170);
    c.quadraticCurveTo(144, 206, 194, 226);
    c.bezierCurveTo(152, 130, 134, 70, 137, 8);
    c.closePath();
    wash(c, '#efe9dc', 'rgba(40,30,10,.3)', 0.7, 4);
    c.strokeStyle = 'rgba(60,40,20,.35)';
    c.lineWidth = 2.4;
    for (const x of [80, 98, 158, 176]) {
      c.beginPath();
      c.moveTo(128 + (x - 128) * 0.15, 70);
      c.lineTo(x, 200);
      c.stroke();
    }
  });
  at(S.nymph, (c) => {
    legs(c, [[16, 100, 62, 76, 84, 50], [18, 118, 70, 124, 92, 152], [16, 136, 60, 164, 70, 204]], 6, '#4b3d24');
    antennae(c, 50, 14, 22, 30, 16, 4, '#4b3d24');
    for (const [dx, a] of [[0, 0], [22, 0.3], [-22, -0.3]] as const) {
      blob(c, 128 + dx * 0.7, 226, 6, 24, -a);
      wash(c, '#8d7b48', 'rgba(0,0,0,.25)', 0.7, 2.4);
    }
    blob(c, 128, 164, 17, 50);
    wash(c, '#8a7743', 'rgba(40,25,0,.4)', 0.85, 3.4);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(113, 130 + i * 13);
      c.quadraticCurveTo(128, 136 + i * 13, 143, 130 + i * 13);
      c.strokeStyle = 'rgba(50,35,12,.6)';
      c.lineWidth = 3;
      c.stroke();
    }
    for (const s of [1, -1]) {
      blob(c, 128 + s * 11, 132, 7, 26, -s * 0.12);
      wash(c, '#5f5230', 'rgba(0,0,0,.3)', 0.7, 2);
    }
    blob(c, 128, 100, 19, 21);
    wash(c, '#7c6a3b', 'rgba(40,25,0,.4)', 0.85, 3);
    blob(c, 128, 66, 23, 16);
    wash(c, '#80703f', 'rgba(40,25,0,.4)', 0.85, 3);
    fishEyes(c, 18, 62, '#2f2a1a');
  });
  // Corpo e ali della libellula restano chiari: il colore lo dà il sesso.
  at(S.dragonBody, (c) => {
    legs(c, [[10, 78, 28, 62, 36, 44], [10, 90, 34, 96, 44, 116]], 4, '#22201f');
    blob(c, 128, 172, 7.5, 74);
    wash(c, '#dfe8ea', 'rgba(0,10,30,.45)', 0.85, 3);
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(121, 116 + i * 14);
      c.lineTo(135, 116 + i * 14);
      c.strokeStyle = 'rgba(10,15,25,.6)';
      c.lineWidth = 2.6;
      c.stroke();
    }
    blob(c, 128, 84, 15, 25);
    wash(c, '#e6eef0', 'rgba(0,10,30,.5)', 0.9, 3.2);
    blob(c, 128, 52, 14, 9);
    wash(c, '#cfd8da', 'rgba(0,0,0,.4)', 0.85, 2.6);
    fishEyes(c, 17, 50, '#3a2320');
  });
  at(S.dragonWing, (c) => {
    for (const [rot, len] of [[-0.2, 226], [0.2, 206]] as const) {
      c.save();
      c.translate(8, 128);
      c.rotate(rot);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(60, -20, 150, -40, len, -14);
      c.bezierCurveTo(len + 12, 6, len - 40, 30, 120, 26);
      c.bezierCurveTo(70, 22, 30, 8, 0, 0);
      c.closePath();
      c.fillStyle = 'rgba(236,240,246,.86)';
      c.fill();
      c.strokeStyle = 'rgba(20,20,40,.75)';
      c.lineWidth = 2.6;
      c.stroke();
      c.clip();
      c.lineWidth = 1.3;
      c.strokeStyle = 'rgba(20,20,40,.42)';
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(110, -36 + i * 13, len, -26 + i * 10);
        c.stroke();
      }
      for (let i = 2; i < 17; i++) {
        c.beginPath();
        c.moveTo(i * 13, -36);
        c.lineTo(i * 13 + 5, 32);
        c.stroke();
      }
      c.restore();
    }
  });
  at(S.mayfly, (c) => {
    c.strokeStyle = 'rgba(70,55,35,.9)';
    c.lineWidth = 2.6;
    for (const x of [-34, 0, 34]) {
      c.beginPath();
      c.moveTo(128, 168);
      c.quadraticCurveTo(128 + x * 0.4, 210, 128 + x, 252);
      c.stroke();
    }
    legs(c, [[8, 88, 18, 60, 22, 30]], 3.4, '#4a3a26');
    blob(c, 128, 136, 8.5, 42);
    wash(c, '#e8d9a4', 'rgba(80,50,10,.4)', 0.8, 2.6);
    for (let i = 0; i < 6; i++) {
      blob(c, 128, 112 + i * 11, 6, 2);
      c.fillStyle = 'rgba(80,45,20,.55)';
      c.fill();
    }
    blob(c, 128, 86, 11, 17);
    wash(c, '#a08a55', 'rgba(60,35,5,.4)', 0.85, 2.6);
    blob(c, 128, 64, 10, 8);
    wash(c, '#5a4630', 'rgba(0,0,0,.4)', 0.85, 2);
  });
  at(S.larvetta, (c) => {
    c.strokeStyle = 'rgba(80,60,30,.9)';
    c.lineWidth = 4;
    for (const x of [-30, 0, 30]) {
      c.beginPath();
      c.moveTo(128, 186);
      c.quadraticCurveTo(128 + x * 0.5, 214, 128 + x, 246);
      c.stroke();
    }
    legs(c, [[14, 88, 48, 66, 58, 42], [14, 100, 52, 104, 64, 126]], 5, '#6d5630');
    // Branchie piumate lungo i fianchi
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
      blob(c, 128 + s * 26, 122 + i * 11, 15, 4.5, -s * 0.5);
      c.fillStyle = 'rgba(196,160,130,.85)';
      c.fill();
    }
    blob(c, 128, 142, 14, 52);
    wash(c, '#c9b076', 'rgba(80,50,10,.4)', 0.8, 3);
    blob(c, 128, 88, 18, 20);
    wash(c, '#a98f54', 'rgba(80,50,10,.4)', 0.8, 3);
    blob(c, 128, 60, 15, 12);
    wash(c, '#9a8049', 'rgba(80,50,10,.4)', 0.8, 2.6);
    fishEyes(c, 11, 56, '#2a2016');
  });
  at(S.strider, (c) => {
    c.strokeStyle = '#2b241d';
    c.lineWidth = 5;
    for (const s of [1, -1]) {
      for (const [y, kx, ky, fx, fy] of [[112, 60, 84, 112, 30], [122, 58, 170, 108, 232]] as const) {
        c.beginPath();
        c.moveTo(128 + s * 8, y);
        c.quadraticCurveTo(128 + s * kx, ky, 128 + s * fx, fy);
        c.stroke();
        // La fossetta sull'acqua sotto ogni zampa
        blob(c, 128 + s * (fx - 2), fy, 13, 8);
        c.fillStyle = 'rgba(235,245,245,.4)';
        c.fill();
      }
      c.beginPath();
      c.moveTo(128 + s * 7, 92);
      c.quadraticCurveTo(128 + s * 24, 74, 128 + s * 18, 50);
      c.stroke();
    }
    blob(c, 128, 132, 11, 54);
    wash(c, '#5e4c38', 'rgba(0,0,0,.45)', 0.9, 3);
    blob(c, 128, 72, 9, 10);
    wash(c, '#4a3a2a', 'rgba(0,0,0,.4)', 0.9, 2.4);
  });
  at(S.tadpole, (c) => {
    blob(c, 128, 128, 66, 84);
    const g = c.createRadialGradient(108, 96, 6, 128, 128, 92);
    g.addColorStop(0, '#7d7a55');
    g.addColorStop(1, '#37372a');
    wash(c, g, 'rgba(0,0,0,.3)', 0.85, 5);
    for (const s of [1, -1]) {
      blob(c, 128 + s * 40, 82, 12, 13);
      c.fillStyle = '#e9d58a';
      c.fill();
      blob(c, 128 + s * 42, 81, 7, 8);
      c.fillStyle = '#14110e';
      c.fill();
    }
  });
  at(S.tail, (c) => {
    c.beginPath();
    c.moveTo(114, 6);
    c.bezierCurveTo(74, 70, 96, 170, 128, 250);
    c.bezierCurveTo(160, 170, 182, 70, 142, 6);
    c.closePath();
    wash(c, 'rgba(120,118,84,.6)', 'rgba(0,0,0,.15)', 0.5, 3);
    c.beginPath();
    c.moveTo(128, 6);
    c.lineTo(128, 226);
    c.strokeStyle = 'rgba(50,50,36,.85)';
    c.lineWidth = 15;
    c.stroke();
  });
  const frog = (c: Ctx, r: Rng, leap: boolean): void => {
    // Zampe: raccolte da ferma, distese nel salto
    const limb = (pts: [number, number][], w: number): void => {
      for (const s of [1, -1]) {
        const path = (): void => {
          c.beginPath();
          pts.forEach(([x, y], i) => (i ? c.lineTo(128 + s * x, y) : c.moveTo(128 + s * x, y)));
        };
        path();
        c.strokeStyle = `${INK}.85)`;
        c.lineWidth = w + 5;
        c.stroke();
        path();
        c.strokeStyle = '#6f9a3c';
        c.lineWidth = w;
        c.stroke();
        const [ex, ey] = pts[pts.length - 1];
        for (const a of [-0.55, 0, 0.55]) {
          const base = leap && pts[0][1] > 130 ? Math.PI / 2 : s > 0 ? -0.5 : Math.PI + 0.5;
          c.beginPath();
          c.moveTo(128 + s * ex, ey);
          c.lineTo(128 + s * ex + Math.cos(base + a) * 17, ey + Math.sin(base + a) * 17);
          c.strokeStyle = '#55752f';
          c.lineWidth = 5;
          c.stroke();
        }
      }
    };
    if (leap) {
      limb([[24, 158], [58, 178], [34, 208], [48, 232]], 17);
      limb([[34, 92], [62, 78], [66, 48]], 11);
    } else {
      limb([[26, 176], [76, 142], [54, 196], [92, 206]], 19);
      limb([[38, 108], [68, 118], [74, 92]], 12);
    }
    c.beginPath();
    c.moveTo(128, 26);
    c.bezierCurveTo(168, 32, 188, 78, 176, 124);
    c.bezierCurveTo(172, 170, 156, 206, 128, 210);
    c.bezierCurveTo(100, 206, 84, 170, 80, 124);
    c.bezierCurveTo(68, 78, 88, 32, 128, 26);
    c.closePath();
    const g = c.createRadialGradient(108, 84, 8, 128, 120, 104);
    g.addColorStop(0, '#b9d75c');
    g.addColorStop(1, '#5d8a33');
    wash(c, g, 'rgba(20,50,0,.3)', 0.9, 4);
    for (let i = 0; i < 15; i++) {
      const s = i % 2 ? 1 : -1;
      blob(c, 128 + s * r.range(16, 40), r.range(88, 188), r.range(5, 9), r.range(4, 8), r.range(0, 3));
      c.fillStyle = 'rgba(46,58,24,.65)';
      c.fill();
    }
    for (const [x, col, w] of [[0, 'rgba(226,240,140,.9)', 5], [33, 'rgba(176,132,60,.8)', 6], [-33, 'rgba(176,132,60,.8)', 6]] as const) {
      c.beginPath();
      c.moveTo(128 + x, 82);
      c.quadraticCurveTo(128 + x * 1.15, 140, 128 + x * 0.55, 200);
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
    }
    for (const s of [1, -1]) {
      blob(c, 128 + s * 37, 60, 18, 19);
      wash(c, '#e2b93d', 'rgba(80,50,0,.3)', 0.9, 3.5);
      blob(c, 128 + s * 40, 59, 9, 6);
      c.fillStyle = '#120e0a';
      c.fill();
      blob(c, 128 + s * 8, 36, 2.5, 2.5);
      c.fill();
    }
  };
  at(S.frog, (c, r) => frog(c, r, false));
  at(S.frogLeap, (c, r) => frog(c, r, true));
  const bee = (c: Ctx, r: Rng, queen: boolean): void => {
    const end = queen ? 250 : 222;
    const w = queen ? 40 : 58;
    antennae(c, 50, 14, 30, 26, 20, 5, '#2a2018');
    legs(c, [[20, 92, 54, 80, 64, 60], [22, 104, 62, 112, 76, 134], [18, 116, 52, 148, 60, 184]], 6, queen ? '#a8652a' : '#3a2a1a');
    c.save();
    c.beginPath();
    c.moveTo(128, 112);
    c.bezierCurveTo(128 + w, 122, 128 + w, end - 40, 128 + (queen ? 4 : 26), end);
    c.lineTo(128 - (queen ? 4 : 26), end);
    c.bezierCurveTo(128 - w, end - 40, 128 - w, 122, 128, 112);
    c.closePath();
    wash(c, queen ? '#c9762a' : '#8a6a3a', 'rgba(80,35,0,.4)', 0.9, 4);
    c.clip();
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(66, 142 + i * 20);
      c.quadraticCurveTo(128, 156 + i * 20, 190, 142 + i * 20);
      c.strokeStyle = queen ? 'rgba(80,38,14,.7)' : 'rgba(38,26,18,.9)';
      c.lineWidth = queen ? 5 : 11;
      c.stroke();
    }
    c.restore();
    const t = queen ? 28 : 37;
    blob(c, 128, 94, t, 30);
    wash(c, queen ? '#6d4524' : '#a07c46', 'rgba(60,30,0,.4)', 0.85, 3.5);
    for (let i = 0; i < (queen ? 30 : 100); i++) {
      const a = r.range(0, TAU);
      const d = r.range(8, t);
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * d, 94 + Math.sin(a) * d);
      c.lineTo(128 + Math.cos(a) * (d + 8), 94 + Math.sin(a) * (d + 8));
      c.strokeStyle = 'rgba(225,190,125,.7)';
      c.lineWidth = 2.2;
      c.stroke();
    }
    blob(c, 128, 54, queen ? 22 : 30, queen ? 17 : 22);
    wash(c, '#4b3420', 'rgba(0,0,0,.35)', 0.9, 3);
    // Gli occhi enormi del fuco servono a vedere la regina contro il cielo
    for (const s of [1, -1]) {
      blob(c, 128 + s * (queen ? 16 : 15), 53, queen ? 7 : 15, queen ? 11 : 20, s * 0.3);
      c.fillStyle = queen ? '#17110e' : '#3a1f14';
      c.fill();
    }
  };
  at(S.drone, (c, r) => bee(c, r, false));
  at(S.queen, (c, r) => bee(c, r, true));
  at(S.tongue, (c) => {
    c.fillStyle = '#e88a86';
    c.fillRect(100, 0, 56, 256);
    blob(c, 128, 26, 60, 24);
    c.fillStyle = '#d96a6c';
    c.fill();
  });
}

function scenery(at: (i: number, fn: (c: Ctx, r: Rng) => void) => void): void {
  at(S.skep, (c, r) => {
    // Bugno di paglia, l'arnia delle vecchie incisioni.
    c.fillStyle = '#6f5236';
    c.beginPath();
    c.roundRect(28, 222, 200, 14, 4);
    wash(c, '#8a6a48', 'rgba(40,20,0,.35)', 0.8, 2.4);
    for (const x of [48, 194]) {
      c.beginPath();
      c.roundRect(x, 234, 14, 18, 2);
      wash(c, '#75583a', 'rgba(40,20,0,.35)', 0.8, 2);
    }
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const y = 214 - i * 16.2;
      const w = 86 * Math.sqrt(1 - Math.pow(t * 0.97, 2.6)) + 6;
      c.beginPath();
      c.roundRect(128 - w, y - 9, w * 2, 18, 9);
      const g = c.createLinearGradient(128 - w, 0, 128 + w, 0);
      g.addColorStop(0, '#b98a3e');
      g.addColorStop(0.35, '#ecca7d');
      g.addColorStop(1, '#9a6b2c');
      wash(c, g, 'rgba(90,50,0,.25)', 0.65, 2);
      for (let k = -w + 8; k < w - 4; k += 9) {
        c.beginPath();
        c.moveTo(128 + k, y + 7);
        c.lineTo(128 + k + 5 + r.gauss(), y - 7);
        c.strokeStyle = 'rgba(95,60,20,.42)';
        c.lineWidth = 1.4;
        c.stroke();
      }
    }
    c.beginPath();
    c.arc(128, 214, 17, Math.PI, 0);
    c.closePath();
    wash(c, '#2b1b10', 'rgba(0,0,0,.4)', 0.9, 2.4);
  });
  at(S.anthill, (c, r) => {
    c.beginPath();
    c.moveTo(18, 250);
    c.bezierCurveTo(60, 236, 84, 158, 128, 152);
    c.bezierCurveTo(172, 158, 196, 236, 238, 250);
    c.closePath();
    wash(c, '#a5815a', 'rgba(60,30,0,.3)', 0.55, 2);
    c.save();
    c.clip();
    for (let i = 0; i < 420; i++) {
      blob(c, r.range(20, 236), r.range(150, 252), r.range(1.4, 3.6), r.range(1.2, 2.6));
      c.fillStyle = r.pick(['rgba(70,45,25,.55)', 'rgba(225,195,150,.7)', 'rgba(130,90,55,.7)']);
      c.fill();
    }
    c.restore();
    blob(c, 128, 164, 15, 7);
    c.fillStyle = '#2a1b12';
    c.fill();
  });
  for (let v = 0; v < 2; v++) {
    at(S.rock + v, (c, r) => {
      c.beginPath();
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (i / (n - 1)) * Math.PI;
        const d = r.range(0.84, 1.05);
        c.lineTo(128 + Math.cos(a) * 104 * d, 244 + Math.sin(a) * (v ? 84 : 124) * d);
      }
      c.closePath();
      const g = c.createLinearGradient(60, 120, 200, 250);
      g.addColorStop(0, '#cfc8b8');
      g.addColorStop(1, '#7f7a70');
      wash(c, g, 'rgba(30,30,40,.22)', 0.7, 2.4);
      c.save();
      c.clip();
      for (let i = 0; i < 34; i++) {
        const x = r.range(120, 230);
        const y = r.range(160, 246);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 18, y - 22);
        c.strokeStyle = `${INK}.2)`;
        c.lineWidth = 1.4;
        c.stroke();
      }
      for (let i = 0; i < 90; i++) {
        blob(c, 100 + r.gauss() * 34, 158 + r.gauss() * 16, r.range(2, 7), r.range(2, 5));
        c.fillStyle = r.pick(['rgba(130,150,70,.5)', 'rgba(165,175,95,.45)', 'rgba(200,170,80,.35)']);
        c.fill();
      }
      c.restore();
    });
    at(S.reed + v, (c, r) => {
      for (let i = 0; i < 9; i++) blade(c, 128 + (i - 4) * 9, 252, r.range(150, 240), (i - 4) * r.range(6, 15), 5, '#41653f', '#a9bf75');
      for (let k = 0; k < 2 + v; k++) {
        const x = 104 + k * 26;
        const top = 26 + k * 17;
        c.strokeStyle = '#7c8a4c';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(120 + k * 6, 252);
        c.quadraticCurveTo(x, 150, x, top);
        c.stroke();
        c.beginPath();
        c.roundRect(x - 7, top + 10, 14, 54, 7);
        wash(c, '#7a4a26', 'rgba(40,15,0,.35)', 0.7, 2);
      }
    });
  }
  at(S.lily, (c) => {
    c.beginPath();
    c.moveTo(128, 128);
    c.ellipse(128, 128, 116, 72, 0, 0.35, TAU - 0.12);
    c.closePath();
    wash(c, '#6f9a5e', 'rgba(20,60,30,.3)', 0.6, 2.4);
    for (let i = 0; i < 13; i++) {
      const a = 0.45 + (i / 13) * (TAU - 0.6);
      c.beginPath();
      c.moveTo(128, 128);
      c.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 65);
      c.strokeStyle = 'rgba(215,235,180,.42)';
      c.lineWidth = 2;
      c.stroke();
    }
  });
  at(S.lilyFlower, (c) => {
    for (const [n, len, w, s] of [[9, 104, 21, '#f3dfe6'], [8, 78, 18, '#fbeef2'], [6, 50, 14, '#fffafa']] as const) {
      for (let i = 0; i < n; i++) {
        const a = Math.PI + ((i + 0.5) / n) * Math.PI;
        leaf(c, 128, 212, len * (0.72 + 0.28 * Math.abs(Math.sin(a))), a + Math.PI / 2 + Math.PI * 2, w, s);
      }
    }
    blob(c, 128, 206, 20, 9);
    c.fillStyle = '#eebd3c';
    c.fill();
  });
  at(S.mushroom, (c) => {
    for (const [x, y, s] of [[104, 250, 1], [172, 252, 0.62]] as const) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.beginPath();
      c.moveTo(-13, 0);
      c.quadraticCurveTo(-7, -60, -10, -104);
      c.lineTo(10, -104);
      c.quadraticCurveTo(7, -60, 14, 0);
      c.closePath();
      wash(c, '#efe4cc', 'rgba(90,60,20,.25)', 0.65, 2.4);
      c.beginPath();
      c.moveTo(-64, -98);
      c.bezierCurveTo(-56, -176, 56, -176, 64, -98);
      c.quadraticCurveTo(0, -84, -64, -98);
      c.closePath();
      wash(c, '#b9793f', 'rgba(70,25,0,.3)', 0.75, 2.4);
      c.restore();
    }
  });
  at(S.fern, (c) => {
    for (const lean of [-1, -0.35, 0.4, 1]) {
      for (let i = 0; i < 15; i++) {
        const t = i / 15;
        const x = 128 + lean * 96 * t * t + lean * 22 * t;
        const y = 250 - t * (206 - Math.abs(lean) * 70);
        const len = 34 * (1 - t) + 7;
        leaf(c, x, y, len, 1.2 + lean * t * 0.6, 6, '#6f8f4f');
        leaf(c, x, y, len, -1.2 + lean * t * 0.6, 6, '#7d9c58');
      }
    }
  });
  at(S.birdBody, (c) => {
    // Cinciallegra in volo, becco a destra.
    c.beginPath();
    c.moveTo(64, 132);
    c.lineTo(6, 112);
    c.lineTo(10, 142);
    c.lineTo(66, 154);
    c.closePath();
    wash(c, '#5d7387', 'rgba(0,10,30,.35)', 0.8, 2.4);
    blob(c, 128, 142, 76, 36, 0.05);
    wash(c, '#e9cf4c', 'rgba(120,90,0,.28)', 0.8, 2.6);
    c.beginPath();
    c.moveTo(56, 134);
    c.quadraticCurveTo(110, 94, 176, 112);
    c.quadraticCurveTo(120, 130, 56, 134);
    wash(c, '#7f9560', 'rgba(20,40,0,.3)', 0.5, 2);
    c.beginPath();
    c.moveTo(196, 150);
    c.quadraticCurveTo(150, 176, 84, 164);
    c.strokeStyle = '#1d1b22';
    c.lineWidth = 9;
    c.stroke();
    blob(c, 198, 122, 32, 28);
    wash(c, '#1d1b22', 'rgba(0,0,0,.4)', 0.9, 2.4);
    blob(c, 194, 130, 17, 12, 0.2);
    c.fillStyle = '#fbf6ea';
    c.fill();
    c.beginPath();
    c.moveTo(226, 116);
    c.lineTo(250, 125);
    c.lineTo(225, 131);
    c.closePath();
    wash(c, '#4c463f', 'rgba(0,0,0,.3)', 0.9, 2);
    blob(c, 209, 115, 4, 4);
    c.fillStyle = '#f4efe2';
    c.fill();
  });
  at(S.birdWing, (c) => {
    for (let i = 0; i < 9; i++) {
      c.save();
      c.translate(150, 236);
      c.rotate(-0.95 + i * 0.145);
      c.beginPath();
      const len = 214 - Math.abs(i - 3) * 13;
      c.moveTo(-9, 0);
      c.quadraticCurveTo(-15, -len * 0.7, 0, -len);
      c.quadraticCurveTo(15, -len * 0.7, 9, 0);
      c.closePath();
      wash(c, i % 2 ? '#7d93a6' : '#6b8196', 'rgba(0,10,30,.25)', 0.65, 2);
      c.restore();
    }
    c.beginPath();
    c.moveTo(92, 154);
    c.quadraticCurveTo(140, 132, 190, 158);
    c.strokeStyle = 'rgba(250,248,235,.9)';
    c.lineWidth = 9;
    c.stroke();
  });
  at(S.bundle, (c) => {
    blob(c, 128, 128, 40, 96);
    wash(c, '#f1ece0', 'rgba(90,90,90,.25)', 0.5, 4);
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(90, 52 + i * 18);
      c.lineTo(166, 66 + i * 18);
      c.strokeStyle = 'rgba(120,115,105,.4)';
      c.lineWidth = 2;
      c.stroke();
    }
  });
}

function light(at: (i: number, fn: (c: Ctx, r: Rng) => void) => void): void {
  const radial = (c: Ctx, stops: [number, string][]): void => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 120);
    for (const [o, s] of stops) g.addColorStop(o, s);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  };
  at(S.glow, (c) => radial(c, [[0, 'rgba(255,255,255,1)'], [0.08, 'rgba(255,255,255,.9)'], [0.2, 'rgba(255,255,255,.28)'], [0.5, 'rgba(255,255,255,.07)'], [1, 'rgba(255,255,255,0)']]));
  at(S.shadow, (c) => radial(c, [[0, 'rgba(255,255,255,.8)'], [0.5, 'rgba(255,255,255,.42)'], [1, 'rgba(255,255,255,0)']]));
  at(S.mote, (c) => radial(c, [[0, 'rgba(255,255,255,.95)'], [0.4, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]));
  at(S.streak, (c) => {
    const g = c.createLinearGradient(0, 10, 0, 246);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,.95)');
    c.fillStyle = g;
    c.fillRect(116, 10, 24, 236);
  });
  at(S.flake, (c) => {
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineWidth = 11;
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate(128, 128);
      c.rotate((i / 6) * TAU);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -100);
      c.moveTo(0, -58);
      c.lineTo(24, -84);
      c.moveTo(0, -58);
      c.lineTo(-24, -84);
      c.stroke();
      c.restore();
    }
  });
  at(S.ring, (c) => {
    c.strokeStyle = 'rgba(255,255,255,.9)';
    c.lineWidth = 5;
    blob(c, 128, 128, 112, 112);
    c.stroke();
  });
}

/** Da 1000 in su le celle sono grandi il doppio: servono ad alberi e vertebrati. */
export function cellBox(i: number): [number, number, number] {
  const n = i % 1000;
  if (i >= 2000) return [(n % 8) * CELL_PX, Math.floor(n / 8) * CELL_PX, i >= 3000 ? CELL_PX * 2 : CELL_PX];
  return [(n % COLS) * CELL_PX, Math.floor(n / COLS) * CELL_PX, i >= 1000 ? CELL_PX * 2 : CELL_PX];
}

/** Il secondo foglio, otto caselle per otto: vedi nuovi.ts. */
export const second = document.createElement('canvas');

export function drawAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CELL_PX * COLS;
  canvas.height = CELL_PX * ROWS;
  second.width = second.height = CELL_PX * 8;
  const first = canvas.getContext('2d')!;
  const other = second.getContext('2d')!;
  const at = (i: number, fn: (c: Ctx, r: Rng) => void): void => {
    const [x, y, size] = cellBox(i);
    const c = i >= 2000 ? other : first;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(2, 2, size - 4, size - 4);
    c.clip();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    fn(c, new Rng(i * 7919 + 13));
    c.restore();
  };
  for (let v = 0; v < 8; v++) at(S.grass + v, (k, r) => grass(k, r, v));
  for (let sp = 0; sp < 8; sp++) {
    at(S.stem + sp, (k, r) => stem(k, r, sp));
    at(S.petals + sp, (k, r) => petals(k, r, sp));
    at(S.heart + sp, (k, r) => heart(k, r, sp));
  }
  // Imbocco di grotta: uno sperone di calcare a strati, storto, con una bocca bassa e scura.
  at(S.cave, (k, r) => {
    const top: [number, number][] = [[4, 250], [10, 196], [30, 186], [38, 132], [66, 120], [78, 66], [112, 44], [136, 58], [158, 34], [186, 74], [204, 80], [212, 138], [236, 156], [240, 206], [252, 250]];
    const rock = (): void => {
      k.beginPath();
      for (const [x, y] of top) k.lineTo(x, y);
      k.closePath();
    };
    rock();
    const g = k.createLinearGradient(30, 40, 236, 230);
    g.addColorStop(0, '#e9e4d6');
    g.addColorStop(0.5, '#aaa498');
    g.addColorStop(1, '#6b6763');
    wash(k, g, 'rgba(30,30,40,.25)', 0.8, 2.6);
    k.save();
    rock();
    k.clip();
    // Strati inclinati e fratture.
    for (let i = 0; i < 12; i++) {
      const y = 40 + i * 21;
      k.beginPath();
      k.moveTo(-4, y + 22);
      for (let x = 20; x <= 260; x += 24) k.lineTo(x, y + 22 - x * 0.12 + r.gauss() * 3.4);
      k.strokeStyle = `${INK}${r.range(0.2, 0.42)})`;
      k.lineWidth = r.range(1.2, 2.6);
      k.stroke();
    }
    for (let i = 0; i < 46; i++) {
      const x = r.range(130, 250);
      const y = r.range(70, 246);
      k.beginPath();
      k.moveTo(x, y);
      k.lineTo(x + 13, y + 26);
      k.strokeStyle = `${INK}.2)`;
      k.lineWidth = 1.5;
      k.stroke();
    }
    // Muschio sui ripiani.
    for (let i = 0; i < 60; i++) {
      const [x, y] = top[r.int(1, top.length - 2)];
      blob(k, x + r.gauss() * 13, y + r.range(0, 13), r.range(3, 8), r.range(2, 5));
      k.fillStyle = r.pick(['rgba(104,128,62,.6)', 'rgba(130,146,78,.55)', 'rgba(82,106,56,.55)']);
      k.fill();
    }
    k.restore();
    k.beginPath();
    k.moveTo(62, 254);
    for (const [x, y] of [[66, 214], [84, 182], [100, 172], [116, 150], [140, 156], [160, 172], [172, 200], [184, 214], [190, 254]]) k.lineTo(x, y);
    k.closePath();
    const d = k.createLinearGradient(0, 150, 0, 254);
    d.addColorStop(0, '#0d0a0d');
    d.addColorStop(0.65, '#231d20');
    d.addColorStop(1, '#4b423c');
    wash(k, d, 'rgba(0,0,0,.45)', 0.85, 3);
  });
  // Inghiottitoio: una bocca nel calcare vista dall'alto, dove l'acqua gira e scende.
  at(S.sink, (k, r) => {
    blob(k, 128, 178, 92, 54);
    wash(k, '#5b6d70', 'rgba(0,0,0,.35)', 0.7, 2.4);
    blob(k, 128, 184, 62, 34);
    wash(k, '#141114', 'rgba(0,0,0,.5)', 0.8, 2);
    for (let i = 0; i < 16; i++) {
      const a = r.range(0, TAU);
      k.beginPath();
      k.ellipse(128, 181, 66 + (i % 5) * 6, 37 + (i % 5) * 4, 0, a, a + r.range(0.4, 1.1));
      k.strokeStyle = 'rgba(232,242,242,.65)';
      k.lineWidth = 2;
      k.stroke();
    }
    for (let i = 0; i < 34; i++) {
      const a = r.range(0, TAU);
      const far = r.range(0.88, 1.12);
      blob(k, 128 + Math.cos(a) * 102 * far, 178 + Math.sin(a) * 60 * far, r.range(8, 21), r.range(6, 14), r.range(-0.5, 0.5));
      wash(k, r.pick(['#d9d3c5', '#b5afa2', '#9a958b']), 'rgba(30,30,40,.2)', 0.65, 1.6);
    }
  });
  // Cuscino spinoso della terra arida.
  at(S.bush, (k, r) => {
    for (let i = 0; i < 90; i++) {
      const a = -Math.PI / 2 + r.gauss() * 0.62;
      const l = r.range(70, 170) * (1 - Math.abs(a + Math.PI / 2) * 0.22);
      k.beginPath();
      k.moveTo(128 + r.gauss() * 16, 250);
      k.quadraticCurveTo(128 + Math.cos(a) * l * 0.5, 250 + Math.sin(a) * l * 0.7, 128 + Math.cos(a) * l * 1.1, 250 + Math.sin(a) * l);
      k.strokeStyle = r.pick(['#6d5a3c', '#8d7a4e', '#a39a63', '#7f8a56']);
      k.lineWidth = r.range(1.6, 3.4);
      k.stroke();
      leaf(k, 128 + Math.cos(a) * l * 1.1, 250 + Math.sin(a) * l, 17, r.range(-1.4, 1.4), 7, r.pick(['#a5ab72', '#8e9a62', '#c0b67c']));
    }
  });
  at(S.bud, (k) => {
    leaf(k, 128, 200, 128, 0, 46, '#f0f0f0');
    leaf(k, 120, 206, 92, -0.24, 28, '#7f9a5a');
    leaf(k, 136, 206, 92, 0.24, 28, '#8ba565');
  });
  at(S.seed, (k) => {
    k.beginPath();
    k.moveTo(100, 100);
    k.bezierCurveTo(74, 170, 104, 204, 128, 206);
    k.bezierCurveTo(152, 204, 182, 170, 156, 100);
    k.closePath();
    wash(k, '#b59a68', 'rgba(70,40,0,.3)', 0.7, 3);
    blob(k, 128, 97, 40, 13);
    wash(k, '#8d7448', 'rgba(70,40,0,.3)', 0.7, 3);
  });
  insects(at);
  stages(at);
  scenery(at);
  light(at);
  drawWood(at);
  drawBeasts(at);
  drawHighlands(at);
  drawNew(at);
  return canvas;
}

/** Disegna una cella dell'atlante, eventualmente tinta, su un canvas dell'interfaccia. */
export function stamp(
  target: Ctx,
  atlas: HTMLCanvasElement,
  cell: number,
  x: number,
  y: number,
  size: number,
  opts: { tint?: string; rot?: number; flip?: boolean; squash?: number } = {},
): void {
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = CELL_PX;
  const t = tmp.getContext('2d')!;
  if (cell >= 2000) atlas = second;
  const [sx, sy, ss] = cellBox(cell);
  const src = [sx, sy, ss, ss] as const;
  t.drawImage(atlas, ...src, 0, 0, CELL_PX, CELL_PX);
  if (opts.tint) {
    t.globalCompositeOperation = 'multiply';
    t.fillStyle = opts.tint;
    t.fillRect(0, 0, CELL_PX, CELL_PX);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(atlas, ...src, 0, 0, CELL_PX, CELL_PX);
  }
  target.save();
  target.translate(x, y);
  if (opts.rot) target.rotate(opts.rot);
  target.scale((opts.flip ? -1 : 1) * (opts.squash ?? 1), 1);
  target.drawImage(tmp, -size / 2, -size / 2, size, size);
  target.restore();
}
