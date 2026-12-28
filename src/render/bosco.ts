import { Rng } from '../sim/rng.ts';
import { INK, TAU, blob, leaf, posa, wash, type Ctx } from './sprites.ts';

/** Figure grandi, 512 px: alberi e vertebrati, visti di fianco con il muso a destra. */
const big = (n: number): number => 1000 + 128 + (n % 8) * 2 + Math.floor(n / 8) * 32;

export const B = {
  tree: big(0), // 0 quercia, 1 betulla
  fir: big(2),
  crown: big(3),
  trunk: big(4), // 4-6, uno per specie
  fox: big(7),
  hare: big(8),
  hareRun: big(9),
  hedgehog: big(10),
  mouse: big(11),
  owl: big(12),
  owlFly: big(13),
  owlWing: big(14),
  foxTail: big(15),
  lens: big(16),
  deer: big(17),
  wolf: big(18),
  wolfTail: big(19),
  bear: big(20),
  crow: big(21),
  stork: big(22),
  storkFly: big(23),
  storkWing: big(24),
  log: big(25),
  moss: big(26),
  // 27-28 sono libere: le carcasse hanno un corpo vero.
  crag: big(29), // 29-30
  juniper: big(31),
  burrow: 85,
  leaves: 86,
  hole: 87,
  print: 88,
  egg: 89,
  antler: 90,
  pecker: 91,
  peckerFly: 92,
  peckerWing: 93,
  swallow: 94,
  swallowWing: 95,
  nest: 96,
  lizard: 97,
  lizardTail: 98,
  snake: 99,
  snakeHead: 100,
} as const;

type Pt = [number, number];
export type At = (i: number, fn: (c: Ctx, r: Rng) => void) => void;

export function shape(c: Ctx, start: Pt, ...curves: [number, number, number, number, number, number][]): void {
  c.beginPath();
  c.moveTo(...start);
  for (const k of curves) c.bezierCurveTo(...k);
  c.closePath();
}

/** Una sagoma morbida che passa per tutti i punti: per i corpi, dove le curve si susseguono. */
export function sagoma(c: Ctx, p: Pt[]): void {
  const n = p.length;
  c.beginPath();
  c.moveTo(...p[0]);
  for (let i = 0; i < n; i++) {
    const [a, b, d, e] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
  }
  c.closePath();
}

/** Dà rilievo alla figura appena tracciata: luce sul dorso, ombra sotto il ventre, e i muscoli di groppa e spalla. */
export function volume(c: Ctx, top: number, bottom: number, muscles: [number, number, number, number][] = [], k = 1): void {
  c.save();
  c.clip();
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, `rgba(255,238,205,${0.26 * k})`);
  g.addColorStop(0.38, 'rgba(255,238,205,0)');
  g.addColorStop(0.55, 'rgba(35,14,2,0)');
  g.addColorStop(1, `rgba(35,14,2,${0.42 * k})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  for (const [x, y, rx, ry] of muscles) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const m = c.createRadialGradient(-0.12, -0.25, 0.1, 0, 0, 1.25);
    m.addColorStop(0, `rgba(255,236,200,${0.12 * k})`);
    m.addColorStop(0.6, 'rgba(255,236,200,0)');
    m.addColorStop(0.78, `rgba(35,14,2,${0.1 * k})`);
    m.addColorStop(1, 'rgba(35,14,2,0)');
    c.fillStyle = m;
    c.fillRect(-1.3, -1.3, 2.6, 2.6);
    c.restore();
  }
  c.restore();
}

/** Pelo o piume: trattini fitti dentro la figura appena tracciata. */
export function fur(c: Ctx, r: Rng, n: number, box: [number, number, number, number], ang: number, len: number, cols: string[], w = 2): void {
  c.save();
  c.clip();
  c.lineWidth = w;
  for (let i = 0; i < n; i++) {
    const x = r.range(box[0], box[2]);
    const y = r.range(box[1], box[3]);
    const a = ang + r.gauss() * 0.25;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    c.strokeStyle = r.pick(cols);
    c.stroke();
  }
  c.restore();
}

export function eye(c: Ctx, x: number, y: number, s: number, iris = '#1a120d'): void {
  blob(c, x, y, s, s);
  c.fillStyle = iris;
  c.fill();
  if (iris !== '#1a120d') {
    blob(c, x + 1, y, s * 0.6, s * 0.75);
    c.fillStyle = '#120d0a';
    c.fill();
  }
  blob(c, x + s * 0.3, y - s * 0.35, s * 0.28, s * 0.28);
  c.fillStyle = '#fff';
  c.fill();
}

const BARK = [
  { base: '#7a624a', dark: 'rgba(45,30,18,.6)', light: 'rgba(170,145,110,.5)' },
  { base: '#e6dfd0', dark: 'rgba(50,42,38,.75)', light: 'rgba(255,255,255,.6)' },
  { base: '#6b4d38', dark: 'rgba(40,24,14,.6)', light: 'rgba(150,110,80,.5)' },
];

type Limb = [number, number, number, number, number];

/** Rami che si dividono: la quercia larga e contorta, la betulla sottile e slanciata. */
function branch(out: Limb[], r: Rng, x: number, y: number, a: number, len: number, w: number, birch: boolean): void {
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    a += r.gauss() * (birch ? 0.05 : 0.1);
    // Le punte tornano a cercare la luce.
    a += (-Math.PI / 2 - a) * (birch ? 0.03 : 0.05);
    const nx = x + Math.cos(a) * (len / steps);
    const ny = y + Math.sin(a) * (len / steps);
    out.push([x, y, nx, ny, w * (1 - (i / steps) * 0.35)]);
    x = nx;
    y = ny;
  }
  if (w < 2.2) return;
  const n = birch ? 2 : r.int(2, 3);
  for (let i = 0; i < n; i++) branch(out, r, x, y, a + (i - (n - 1) / 2) * (birch ? 0.6 : 0.72) + r.gauss() * 0.12, len * r.range(0.66, 0.82), w * 0.6, birch);
}

/** Prima tutto il contorno, poi tutto il legno: così i rami si fondono senza giunture. */
function limbs(c: Ctx, list: Limb[], birch: boolean): void {
  c.lineCap = 'round';
  for (const pass of [0, 1, 2]) {
    for (const [x, y, nx, ny, w] of list) {
      if (pass === 2 && w < 5) continue;
      c.beginPath();
      const d = pass === 2 ? w * 0.22 : 0;
      c.moveTo(x - d, y);
      c.lineTo(nx - d, ny);
      c.strokeStyle = pass === 0 ? '#3b2d22' : pass === 1 ? (birch ? (w > 5 ? '#ded6c6' : '#7b5b4a') : '#75604a') : birch ? 'rgba(255,255,255,.35)' : 'rgba(175,150,115,.35)';
      c.lineWidth = pass === 0 ? w + 2.4 : pass === 1 ? w : w * 0.25;
      c.stroke();
    }
  }
}

function trees(at: At): void {
  for (const birch of [false, true]) {
    at(B.tree + (birch ? 2 : 0), (c, r) => {
      const w = birch ? 24 : 40;
      const list: Limb[] = [];
      if (birch) for (let i = 0; i < 6; i++) branch(list, r, 256, 330 - i * 38, -Math.PI / 2 + (i % 2 ? 0.75 : -0.75), 78 - i * 6, 7, true);
      branch(list, r, 256, 372, -Math.PI / 2, birch ? 150 : 96, w * 0.72, birch);
      if (!birch) for (const s of [1, -1]) branch(list, r, 256 + s * 6, 350, -Math.PI / 2 + s * 0.85, 92, 17, false);
      limbs(c, list, birch);
      shape(c, [256 - w * 0.95, 504], [256 - w * 0.5, 470, 256 - w * 0.42, 420, 256 - w * 0.36, 340], [256, 330, 256, 330, 256 + w * 0.36, 340], [256 + w * 0.42, 420, 256 + w * 0.5, 470, 256 + w * 0.95, 504]);
      wash(c, BARK[birch ? 1 : 0].base, 'rgba(30,18,8,.35)', 0.8, 2);
    });
  }
  at(B.fir, (c, r) => {
    shape(c, [240, 504], [246, 460, 248, 420, 248, 380], [256, 380, 256, 380, 264, 380], [264, 420, 266, 460, 274, 504]);
    wash(c, BARK[2].base, 'rgba(30,18,8,.35)', 0.8, 2);
    for (let i = 0; i < 13; i++) {
      const y = 462 - i * 34;
      const w = 150 * Math.pow(1 - i / 13.5, 0.85) + 8;
      const g = 78 + i * 4;
      c.beginPath();
      c.moveTo(256, y - 74);
      c.quadraticCurveTo(256 - w * 0.4, y - 24, 256 - w, y);
      for (let k = 0; k <= 10; k++) c.lineTo(256 - w + (w * 2 * k) / 10, y + (k % 2 ? 13 : -3) + r.gauss() * 3);
      c.quadraticCurveTo(256 + w * 0.4, y - 24, 256, y - 74);
      c.closePath();
      wash(c, `rgb(${g * 0.62},${g + 18},${g * 0.78})`, 'rgba(5,25,15,.4)', 0.4, 1.6);
      fur(c, r, 80, [256 - w, y - 60, 256 + w, y + 10], Math.PI / 2, 13, ['rgba(20,45,28,.45)', 'rgba(150,185,130,.35)'], 1.6);
    }
  });
  // Il ginepro: contorto, basso, verde grigio.
  at(B.juniper, (c, r) => {
    const list: Limb[] = [];
    for (const s of [-1, 0, 1]) branch(list, r, 256 + s * 8, 470, -Math.PI / 2 + s * 0.5, 110, 20, false);
    limbs(c, list, false);
    shape(c, [214, 506], [232, 480, 236, 450, 234, 420], [250, 410, 262, 410, 278, 420], [276, 450, 284, 482, 304, 506]);
    wash(c, '#75604a', 'rgba(30,18,8,.35)', 0.8, 2);
    for (const [x, y, rx, ry] of [[160, 300, 100, 74], [350, 290, 104, 78], [256, 190, 124, 96], [200, 240, 92, 76], [320, 226, 96, 76]]) {
      for (let i = 0; i < 150; i++) {
        const a = r.range(0, TAU);
        const d = Math.sqrt(r.next());
        const g = Math.round(92 + 46 * (1 - y / 512) - 34 * Math.sin(a) * d + r.gauss() * 9);
        leaf(c, x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, r.range(16, 30), r.range(-1.3, 1.3), 9, `rgb(${Math.round(g * 0.72)},${g + 12},${Math.round(g * 0.74)})`);
      }
    }
  });
  // Guglie di roccia, con la faccia in ombra a destra.
  for (let v = 0; v < 2; v++) {
    at(B.crag + v * 2, (c, r) => {
      const tips: Pt[] = v ? [[96, 300], [180, 170], [290, 230], [400, 330]] : [[120, 250], [230, 60], [320, 160], [410, 290]];
      tips.forEach(([x, y], i) => {
        const w = i === 1 ? 130 : 96;
        c.beginPath();
        c.moveTo(x - w, 500);
        for (const [dx, k] of [[-0.62, 0.45], [-0.34, 0.16], [-0.1, 0.02], [0.08, 0], [0.3, 0.2], [0.52, 0.42], [0.74, 0.72]]) c.lineTo(x + dx * w + r.gauss() * 6, y + (500 - y) * k + r.gauss() * 7);
        c.lineTo(x + w, 500);
        c.closePath();
        const g = c.createLinearGradient(x - w, y, x + w, 500);
        g.addColorStop(0, '#dcd6ca');
        g.addColorStop(0.5, '#a39d95');
        g.addColorStop(1, '#6f6b6b');
        wash(c, g, 'rgba(30,30,45,.22)', 0.75, 3);
        c.save();
        c.clip();
        for (let k = 0; k < 60; k++) {
          const px = x + r.range(0, w);
          const py = r.range(y + 20, 500);
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(px + 14, py + 34);
          c.strokeStyle = `${INK}.26)`;
          c.lineWidth = 2;
          c.stroke();
        }
        c.restore();
      });
      // Il piede si perde nel ghiaione.
      c.globalCompositeOperation = 'destination-out';
      const g = c.createLinearGradient(0, 440, 0, 508);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = g;
      c.fillRect(0, 440, 512, 72);
      c.globalCompositeOperation = 'source-over';
    });
  }
  at(B.crown, (c, r) => {
    // Chiara: il colore lo mette la stagione.
    for (let i = 0; i < 520; i++) {
      const a = r.range(0, TAU);
      const d = Math.sqrt(r.next()) * (0.86 + 0.14 * Math.sin(a * 5));
      const x = 256 + Math.cos(a) * d * 214;
      const y = 256 + Math.sin(a) * d * 186;
      const s = Math.round(150 + 85 * (1 - y / 512) + 40 * (i / 520) + r.gauss() * 10);
      leaf(c, x, y, r.range(28, 46), r.range(0, TAU), r.range(12, 19), `rgb(${s},${s},${s * 0.93})`);
    }
  });
  for (let sp = 0; sp < 3; sp++) {
    at(B.trunk + sp * 2, (c, r) => {
      const { base, dark, light } = BARK[sp];
      shape(c, [96, 506], [150, 470, 158, 300, 166, 4], [220, 4, 290, 4, 346, 4], [354, 300, 362, 470, 416, 506]);
      wash(c, base, 'rgba(30,18,8,.4)', 0.8, 3);
      c.save();
      c.clip();
      for (let i = 0; i < 190; i++) {
        const x = r.range(100, 412);
        const y = r.range(0, 506);
        c.beginPath();
        if (sp === 1) {
          c.moveTo(x, y);
          c.quadraticCurveTo(x + 14, y + 4, x + r.range(16, 54), y);
          c.lineWidth = i % 9 ? 2 : 9;
        } else {
          c.moveTo(x, y);
          c.quadraticCurveTo(x + r.gauss() * 9, y + 30, x + r.gauss() * 6, y + r.range(34, 86));
          c.lineWidth = r.range(2, 6);
        }
        c.strokeStyle = i % 3 ? dark : light;
        c.stroke();
      }
      c.restore();
      // L'edera sale sulle querce: lì le farfalle passano l'inverno.
      if (sp === 0) {
        for (let i = 0; i < 120; i++) {
          const y = 500 - Math.pow(r.next(), 0.85) * 480;
          const x = 200 + Math.sin(y * 0.016) * 46 + r.gauss() * 24;
          leaf(c, x, y, r.range(24, 38), r.range(-1.5, 1.5), 15, r.pick(['#3f5f35', '#4f7040', '#35522f']));
        }
      }
      // In alto il dettaglio si dissolve nel tronco disegnato da lontano.
      c.globalCompositeOperation = 'destination-out';
      const g = c.createLinearGradient(0, 0, 0, 170);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 170);
      c.globalCompositeOperation = 'source-over';
    });
  }
}

function mammals(at: At): void {
  at(B.fox, (c, r) => {
    for (const [x, k] of [[388, 0.86], [366, 1]] as const) {
      shape(c, [x - 20, 168], [x - 22, 130, x - 14, 100, x - 6, 84], [x + 12, 104, x + 22, 130, x + 26, 156]);
      wash(c, k < 1 ? '#8d4319' : '#c8642a', 'rgba(60,20,0,.35)', 0.85, 3);
      shape(c, [x - 13, 116], [x - 11, 104, x - 8, 92, x - 6, 84], [x + 4, 94, x + 9, 104, x + 12, 116]);
      c.fillStyle = '#2b1c17';
      c.fill();
    }
    const body = (): void => sagoma(c, [[102, 262], [112, 230], [146, 214], [206, 220], [262, 220], [312, 204], [342, 178], [368, 152], [398, 141], [426, 150], [446, 168], [474, 186], [500, 195], [503, 206], [486, 214], [452, 220], [428, 232], [413, 256], [396, 290], [364, 317], [322, 323], [264, 312], [214, 296], [178, 298], [146, 312], [114, 300]]);
    body();
    wash(c, '#d0702f', 'rgba(90,30,0,.35)', 0.85, 3);
    body();
    fur(c, r, 460, [90, 140, 440, 330], Math.PI * 0.94, 17, ['rgba(120,50,15,.35)', 'rgba(245,170,105,.4)', 'rgba(90,40,15,.25)']);
    body();
    volume(c, 150, 326, [[160, 262, 62, 54], [338, 258, 50, 62]]);
    shape(c, [482, 212], [450, 204, 428, 198, 412, 212], [392, 232, 368, 270, 346, 318], [380, 312, 402, 276, 414, 236], [434, 226, 460, 220, 482, 212]);
    wash(c, '#f3e7d4', 'rgba(120,80,40,.2)', 0, 2);
    eye(c, 436, 180, 6.5, '#c98a2b');
    blob(c, 498, 201, 8, 6);
    c.fillStyle = '#1c1411';
    c.fill();
  });
  at(B.foxTail, (c, r) => {
    shape(c, [496, 236], [400, 190, 270, 150, 140, 210], [80, 236, 40, 270, 14, 316], [90, 340, 190, 350, 280, 326], [370, 302, 440, 286, 496, 258]);
    wash(c, '#c4622a', 'rgba(90,30,0,.35)', 0.85, 3);
    fur(c, r, 240, [60, 170, 500, 340], Math.PI * 0.95, 26, ['rgba(110,45,15,.4)', 'rgba(240,160,95,.4)'], 2.5);
    shape(c, [14, 316], [40, 270, 70, 246, 104, 228], [96, 266, 116, 300, 100, 334], [70, 332, 40, 324, 14, 316]);
    wash(c, '#f6ecdc', 'rgba(120,80,40,.2)', 0.3, 2);
  });
  const hareHead = (c: Ctx, r: Rng, x: number, y: number, ears: number): void => {
    for (const k of [0.16, 0]) {
      c.save();
      c.translate(x - 22, y - 26);
      c.rotate(ears + k);
      shape(c, [-15, 6], [-28, -60, -22, -126, 0, -158], [22, -126, 24, -60, 13, 6]);
      wash(c, k ? '#8a6843' : '#b08a5c', 'rgba(60,35,10,.35)', 0.8, 3);
      shape(c, [-13, -128], [-9, -142, -5, -152, 0, -158], [5, -152, 10, -142, 14, -128]);
      c.fillStyle = '#231a15';
      c.fill();
      c.restore();
    }
    shape(c, [x - 58, y + 20], [x - 56, y - 24, x - 26, y - 44, x + 8, y - 36], [x + 40, y - 26, x + 64, y - 4, x + 66, y + 14], [x + 58, y + 36, x + 24, y + 44, x - 8, y + 46], [x - 36, y + 48, x - 54, y + 40, x - 58, y + 20]);
    wash(c, '#b08a5c', 'rgba(60,35,10,.35)', 0.8, 3);
    fur(c, r, 80, [x - 60, y - 40, x + 60, y + 44], Math.PI, 12, ['rgba(80,50,25,.35)', 'rgba(230,200,150,.4)']);
    eye(c, x + 12, y - 6, 9, '#b9772a');
    blob(c, x + 63, y + 12, 5, 4);
    c.fillStyle = '#4a2d22';
    c.fill();
  };
  at(B.hare, (c, r) => {
    blob(c, 96, 366, 27, 23);
    wash(c, '#f2eadb', 'rgba(90,60,30,.2)', 0.6, 2);
    for (const x of [352, 326]) {
      shape(c, [x - 20, 320], [x - 14, 370, x - 14, 420, x - 12, 448], [x + 4, 458, x + 26, 456, x + 28, 446], [x + 12, 430, x + 16, 370, x + 22, 320]);
      wash(c, x > 340 ? '#8f6d47' : '#a98358', 'rgba(60,35,10,.35)', 0.8, 3);
    }
    shape(c, [100, 390], [92, 280, 190, 226, 262, 236], [312, 240, 330, 214, 350, 200], [392, 220, 396, 270, 376, 320], [356, 380, 300, 432, 220, 440], [150, 446, 106, 432, 100, 390]);
    wash(c, '#ab8557', 'rgba(60,35,10,.35)', 0.85, 3);
    fur(c, r, 420, [95, 220, 390, 440], Math.PI * 0.8, 17, ['rgba(75,48,25,.4)', 'rgba(232,200,150,.45)', 'rgba(110,75,40,.35)']);
    shape(c, [130, 432], [104, 360, 170, 300, 220, 334], [260, 366, 236, 420, 226, 436], [270, 438, 292, 446, 290, 456], [230, 462, 160, 460, 130, 432]);
    wash(c, '#b8915f', 'rgba(60,35,10,.35)', 0.75, 3);
    hareHead(c, r, 374, 196, -0.22);
  });
  at(B.hareRun, (c, r) => {
    for (const [x0, x1, y1, col] of [[150, 30, 378, '#8f6d47'], [170, 60, 396, '#a98358'], [350, 470, 372, '#8f6d47'], [338, 446, 394, '#a98358']] as const) {
      shape(c, [x0 - 24, 296], [x0 - 20, 340, (x0 + x1) / 2, 360, x1, y1 - 9], [x1 + 14, y1 - 8, x1 + 16, y1 + 6, x1, y1 + 8], [(x0 + x1) / 2, 384, x0 + 20, 360, x0 + 26, 296]);
      wash(c, col, 'rgba(60,35,10,.35)', 0.8, 3);
    }
    blob(c, 72, 268, 25, 20);
    wash(c, '#f2eadb', 'rgba(90,60,30,.2)', 0.6, 2);
    shape(c, [78, 296], [90, 226, 180, 222, 260, 236], [320, 240, 350, 216, 380, 210], [412, 236, 400, 290, 366, 314], [300, 346, 200, 342, 140, 338], [100, 336, 76, 324, 78, 296]);
    wash(c, '#ab8557', 'rgba(60,35,10,.35)', 0.85, 3);
    fur(c, r, 360, [80, 215, 400, 340], Math.PI, 18, ['rgba(75,48,25,.4)', 'rgba(232,200,150,.45)']);
    hareHead(c, r, 408, 222, -1.15);
  });
  at(B.hedgehog, (c, r) => {
    for (const x of posa.nudo ? [] : [150, 230, 320, 372]) {
      blob(c, x, 442, 26, 13);
      wash(c, '#6a4c36', 'rgba(30,15,5,.4)', 0.8, 2.5);
    }
    shape(c, [330, 420], [320, 340, 372, 316, 412, 340], [440, 358, 470, 392, 492, 402], [494, 416, 480, 424, 462, 424], [420, 440, 360, 440, 330, 420]);
    wash(c, '#a8835c', 'rgba(60,35,15,.35)', 0.85, 3);
    blob(c, 488, 406, 9, 8);
    c.fillStyle = '#17110e';
    c.fill();
    eye(c, 424, 376, 8);
    shape(c, [70, 430], [40, 300, 130, 210, 240, 212], [330, 214, 384, 280, 372, 350], [360, 400, 340, 420, 330, 436], [240, 450, 130, 450, 70, 430]);
    c.fillStyle = '#4a372a';
    c.fill();
    for (let i = 0; i < 950; i++) {
      const a = r.range(Math.PI * 0.98, TAU + 0.35);
      const d = Math.sqrt(r.next());
      const x = 222 + Math.cos(a) * d * 146;
      const y = 410 + Math.sin(a) * d * 190;
      const out = Math.atan2(y - 450, x - 260) - 0.35;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(out) * 27, y + Math.sin(out) * 27);
      c.strokeStyle = r.pick(['#2f231b', '#5a4433', '#cdb48c', '#eadbb8', '#7a5f45']);
      c.lineWidth = 2.6;
      c.stroke();
    }
    blob(c, 384, 346, 15, 18);
    wash(c, '#7d5b40', 'rgba(30,15,5,.4)', 0.8, 2.5);
  });
  at(B.mouse, (c, r) => {
    c.beginPath();
    c.moveTo(118, 400);
    c.bezierCurveTo(40, 440, 60, 330, 14, 300);
    c.strokeStyle = '#8d6150';
    c.lineWidth = 9;
    c.stroke();
    for (const x of posa.nudo ? [] : [170, 206, 320, 344]) {
      blob(c, x, 446, 22, 8);
      wash(c, '#dca798', 'rgba(110,50,40,.3)', 0.7, 2);
    }
    blob(c, 352, 262, 40, 44, 0.2);
    wash(c, '#a87a5a', 'rgba(70,35,15,.4)', 0.8, 3);
    shape(c, [110, 400], [104, 300, 200, 262, 290, 282], [350, 290, 420, 312, 478, 372], [486, 386, 470, 396, 450, 398], [400, 420, 330, 440, 240, 444], [160, 448, 114, 440, 110, 400]);
    wash(c, '#b5814f', 'rgba(80,45,15,.35)', 0.85, 3);
    fur(c, r, 330, [108, 270, 440, 400], Math.PI * 0.92, 15, ['rgba(90,55,25,.4)', 'rgba(235,190,130,.45)']);
    shape(c, [130, 424], [200, 404, 330, 410, 452, 396], [400, 422, 330, 440, 240, 444], [190, 446, 150, 440, 130, 424]);
    wash(c, '#f3e9d8', 'rgba(110,80,50,.2)', 0, 2);
    blob(c, 318, 270, 44, 48, -0.1);
    wash(c, '#c08d68', 'rgba(70,35,15,.4)', 0.85, 3);
    blob(c, 320, 274, 28, 32, -0.1);
    c.fillStyle = '#e0aa98';
    c.fill();
    eye(c, 406, 336, 14);
    blob(c, 480, 380, 8, 7);
    c.fillStyle = '#c26a64';
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = 'rgba(60,40,30,.6)';
    for (const k of [-0.5, -0.2, 0.15, 0.4]) {
      c.beginPath();
      c.moveTo(456, 382);
      c.lineTo(456 - 14 + 60 * Math.cos(k), 382 + 60 * Math.sin(k + 0.7));
      c.stroke();
    }
  });
}

function owl(at: At): void {
  const face = (c: Ctx, x: number, y: number, k: number): void => {
    blob(c, x, y, 112 * k, 96 * k);
    wash(c, '#8d6a48', 'rgba(50,25,5,.4)', 0.85, 3);
    for (const s of [1, -1]) {
      blob(c, x + s * 46 * k, y + 8 * k, 50 * k, 58 * k, s * 0.15);
      wash(c, '#d9c3a0', 'rgba(110,70,30,.4)', 0.5, 2.4);
      eye(c, x + s * 42 * k, y + 2 * k, 21 * k);
    }
    shape(c, [x - 11 * k, y + 14 * k], [x, y + 4 * k, x, y + 4 * k, x + 11 * k, y + 14 * k], [x + 9 * k, y + 34 * k, x + 4 * k, y + 44 * k, x, y + 50 * k], [x - 4 * k, y + 44 * k, x - 9 * k, y + 34 * k, x - 11 * k, y + 14 * k]);
    wash(c, '#d8b45a', 'rgba(90,60,0,.35)', 0.85, 2.4);
  };
  at(B.owl, (c, r) => {
    shape(c, [206, 420], [212, 460, 220, 490, 230, 502], [250, 506, 270, 506, 282, 502], [292, 490, 300, 460, 306, 420]);
    wash(c, '#6d5038', 'rgba(40,20,5,.4)', 0.8, 3);
    shape(c, [130, 260], [120, 170, 190, 120, 256, 120], [322, 120, 392, 170, 382, 260], [380, 360, 330, 440, 256, 444], [182, 440, 132, 360, 130, 260]);
    wash(c, '#b0906a', 'rgba(60,30,5,.4)', 0.85, 3);
    fur(c, r, 170, [140, 230, 372, 420], Math.PI / 2, 30, ['rgba(70,42,20,.75)', 'rgba(240,225,195,.6)', 'rgba(90,60,30,.6)'], 5);
    for (const s of [1, -1]) {
      shape(c, [256 + s * 120, 200], [256 + s * 152, 270, 256 + s * 130, 370, 256 + s * 66, 444], [256 + s * 78, 370, 256 + s * 82, 290, 256 + s * 120, 200]);
      wash(c, '#7b5a3c', 'rgba(40,20,5,.4)', 0.85, 3);
    }
    face(c, 256, 146, 1.02);
    for (const x of [226, 286]) {
      blob(c, x, 446, 20, 10);
      wash(c, '#cdb489', 'rgba(60,30,5,.4)', 0.8, 2);
    }
  });
  at(B.owlFly, (c, r) => {
    shape(c, [130, 250], [90, 240, 40, 236, 16, 244], [20, 276, 60, 300, 130, 298]);
    wash(c, '#6d5038', 'rgba(40,20,5,.4)', 0.8, 3);
    shape(c, [100, 270], [150, 214, 260, 196, 350, 214], [380, 250, 380, 300, 340, 324], [260, 344, 160, 326, 100, 270]);
    wash(c, '#b0906a', 'rgba(60,30,5,.4)', 0.85, 3);
    fur(c, r, 130, [110, 210, 360, 330], Math.PI, 26, ['rgba(70,42,20,.7)', 'rgba(240,225,195,.6)'], 5);
    face(c, 388, 248, 0.78);
  });
  at(B.owlWing, (c) => {
    for (let i = 0; i < 11; i++) {
      c.save();
      c.translate(300, 480);
      c.rotate(-0.95 + i * 0.13);
      const len = 440 - Math.abs(i - 4) * 22;
      shape(c, [-20, 0], [-34, -len * 0.5, -32, -len * 0.9, 0, -len], [32, -len * 0.9, 34, -len * 0.5, 20, 0]);
      wash(c, i % 2 ? '#94714e' : '#836142', 'rgba(40,20,5,.3)', 0.6, 2.4);
      for (let k = 0; k < 5; k++) {
        c.fillStyle = 'rgba(60,36,16,.45)';
        c.fillRect(-26, -len * (0.4 + k * 0.12), 52, 11);
      }
      c.restore();
    }
  });
}

function homes(at: At): void {
  at(B.burrow, (c, r) => {
    shape(c, [14, 246], [40, 150, 100, 110, 140, 112], [200, 114, 230, 180, 244, 246]);
    wash(c, '#97744e', 'rgba(60,30,0,.35)', 0.6, 2.4);
    c.save();
    c.clip();
    for (let i = 0; i < 190; i++) {
      blob(c, r.range(14, 244), r.range(110, 250), r.range(1.5, 4.5), r.range(1.5, 3));
      c.fillStyle = r.pick(['rgba(70,45,25,.5)', 'rgba(225,195,150,.6)']);
      c.fill();
    }
    c.restore();
    blob(c, 136, 208, 58, 42);
    wash(c, '#22170f', 'rgba(0,0,0,.4)', 0.9, 3);
  });
  at(B.leaves, (c, r) => {
    for (let i = 0; i < 150; i++) {
      const x = 128 + r.gauss() * 50;
      const top = 210 - 95 * Math.exp(-(((x - 128) / 58) ** 2));
      leaf(c, x, r.range(top, 246), r.range(22, 36), r.range(-1.6, 1.6), r.range(9, 14), r.pick(['#a9713a', '#c08a45', '#8a5a30', '#b5642e', '#9a7a48']));
    }
  });
  at(B.hole, (c) => {
    blob(c, 128, 128, 84, 100);
    wash(c, '#54402e', 'rgba(20,10,0,.5)', 0.9, 4);
    blob(c, 128, 134, 62, 78);
    c.fillStyle = '#17100b';
    c.fill();
  });
  at(B.egg, (c, r) => {
    shape(c, [128, 30], [190, 40, 214, 130, 200, 176], [186, 236, 70, 236, 56, 176], [42, 130, 66, 40, 128, 30]);
    wash(c, '#f8efdc', 'rgba(130,95,60,.25)', 0.75, 4);
    for (let i = 0; i < 26; i++) {
      blob(c, 128 + r.gauss() * 34, 140 + r.gauss() * 40, r.range(2, 6), r.range(2, 5));
      c.fillStyle = 'rgba(165,95,60,.5)';
      c.fill();
    }
  });
  at(B.print, (c) => {
    c.fillStyle = '#ffffff';
    blob(c, 128, 160, 46, 40);
    c.fill();
    for (const [x, y] of [[74, 104], [108, 72], [150, 72], [184, 104]]) {
      blob(c, x, y, 17, 23);
      c.fill();
    }
  });
  at(B.lens, (c, r) => {
    blob(c, 256, 256, 236, 236);
    wash(c, '#6f543b', 'rgba(30,18,8,.55)', 0, 9);
    c.save();
    c.clip();
    for (let i = 0; i < 330; i++) {
      blob(c, r.range(20, 492), r.range(20, 492), r.range(2, 9), r.range(2, 6));
      c.fillStyle = r.pick(['rgba(50,33,20,.4)', 'rgba(150,118,85,.35)', 'rgba(190,160,120,.2)']);
      c.fill();
    }
    blob(c, 256, 290, 184, 146);
    c.fillStyle = 'rgba(200,170,125,.6)';
    c.fill();
    c.restore();
    blob(c, 256, 256, 236, 236);
    c.strokeStyle = '#f3ead6';
    c.lineWidth = 15;
    c.stroke();
    blob(c, 256, 256, 245, 245);
    c.strokeStyle = `${INK}.85)`;
    c.lineWidth = 4;
    c.stroke();
  });
}

export function drawWood(at: At): void {
  trees(at);
  mammals(at);
  owl(at);
  homes(at);
}
