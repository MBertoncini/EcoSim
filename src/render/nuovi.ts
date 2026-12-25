import type { Rng } from '../sim/rng.ts';
import { eye, fur, shape, volume, type At } from './bosco.ts';
import { INK, TAU, blob, leaf, posa, wash, type Ctx } from './sprites.ts';

/** Il secondo foglio di figure: il primo è pieno. Otto caselle per lato; quelle da 3000 in su sono grandi il doppio. */
const wide = (n: number): number => 3000 + (n % 4) * 2 + Math.floor(n / 4) * 16;

export const N = {
  shrub: wide(0), // 0-3: rovo, mirtillo, rosa canina, sambuco
  boar: wide(4),
  berry: 2032,
  blossom: 2033,
  porcino: 2034,
  amanita: 2035,
  shelf: 2036,
  champignon: 2037,
  pappus: 2038,
  acorn: 2039,
  robin: 2040,
  robinFly: 2041,
  robinWing: 2042,
  cuckoo: 2043,
  cuckooFly: 2044,
  cuckooWing: 2045,
  piglet: 2046,
  cocoons: 2047,
  sprout: 2048,
  boarTail: 2049,
  song: 2050,
} as const;
export const shrub = (sp: number): number => N.shrub + sp * 2;

const dot = (c: Ctx, x: number, y: number, rx: number, ry: number, col: string): void => {
  blob(c, x, y, rx, ry);
  c.fillStyle = col;
  c.fill();
};

/** Foglie fitte a cupola: prima quelle in ombra, poi quelle al sole. */
function foliage(c: Ctx, r: Rng, n: number, cx: number, base: number, rx: number, ry: number, size: number, dark: string[], light: string[], hang = 0): void {
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = r.range(Math.PI, TAU);
    const d = Math.sqrt(r.next());
    const x = cx + Math.cos(a) * rx * d;
    const y = base + Math.sin(a) * ry * d - 6;
    const sun = t * 0.75 + ((base - y) / ry) * 0.35 + r.range(-0.2, 0.2);
    leaf(c, x, y, size * r.range(0.75, 1.25), r.range(-1.1, 1.1) + hang * Math.sign(x - cx), size * 0.42, r.pick(sun > 0.62 ? light : dark));
  }
}

function shrubs(at: At): void {
  at(shrub(0), (c, r) => {
    // Tralci arcuati che ricadono e toccano terra.
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const f = r.range(-1, 1);
      c.beginPath();
      c.moveTo(256 + f * 60, 500);
      c.bezierCurveTo(256 + f * 130, 250 + r.range(0, 60), 256 + f * 230, 230 + r.range(0, 80), 256 + f * 245, 420 + r.range(0, 70));
      c.strokeStyle = r.pick(['#6d3b3a', '#7c4a3c', '#54402c']);
      c.lineWidth = r.range(4, 8);
      c.stroke();
    }
    foliage(c, r, 330, 256, 492, 240, 280, 46, ['#38532e', '#466338', '#2f4829'], ['#6f8f4a', '#84a158', '#5d7f42']);
  });
  at(shrub(1), (c, r) => {
    for (let i = 0; i < 60; i++) {
      const f = r.range(-1, 1);
      c.beginPath();
      c.moveTo(256 + f * 130, 500);
      c.lineTo(256 + f * 225, 500 - r.range(110, 230) * (1.1 - Math.abs(f) * 0.6));
      c.strokeStyle = r.pick(['#5d6b33', '#6f5438', '#7b8a42']);
      c.lineWidth = r.range(2, 5);
      c.stroke();
    }
    foliage(c, r, 520, 256, 496, 238, 235, 27, ['#456236', '#53703c'], ['#86a552', '#9ab765', '#74954a']);
  });
  at(shrub(2), (c, r) => {
    c.lineCap = 'round';
    for (let i = 0; i < 20; i++) {
      const f = r.range(-1, 1);
      const top = r.range(60, 180);
      c.beginPath();
      c.moveTo(256 + f * 40, 502);
      c.bezierCurveTo(256 + f * 70, 330, 256 + f * 140, top, 256 + f * 236, top + 110 * Math.abs(f) + 30);
      c.strokeStyle = r.pick(['#7a6a3c', '#69542f', '#8a7d4a']);
      c.lineWidth = r.range(4, 8);
      c.stroke();
    }
    foliage(c, r, 230, 256, 440, 235, 345, 38, ['#4d6a3c', '#5b7845'], ['#8fae66', '#a2bd78', '#7d9c58']);
  });
  at(shrub(3), (c, r) => {
    c.lineCap = 'round';
    for (const [x, y] of [[90, 190], [170, 90], [262, 60], [350, 110], [430, 200]] as const) {
      for (const [w, col] of [[17, '#4a3a2b'], [11, '#a08f74']] as const) {
        c.beginPath();
        c.moveTo(256 + (x - 256) * 0.1, 504);
        c.quadraticCurveTo(256 + (x - 256) * 0.25, 300, x, y);
        c.strokeStyle = col;
        c.lineWidth = w;
        c.stroke();
      }
    }
    foliage(c, r, 260, 256, 400, 240, 345, 54, ['#3e6136', '#4a7040', '#35542f'], ['#7ba257', '#8db467', '#6b934c'], 1.1);
  });
}

function fungi(at: At): void {
  const cap = (c: Ctx, x: number, y: number, s: number, col: string, stem: string, tall: number, dome: number): void => {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    shape(c, [-24, 0], [-34, -30, -14, -tall * 0.6, -15, -tall], [-5, -tall - 6, 5, -tall - 6, 15, -tall], [14, -tall * 0.6, 34, -30, 24, 0]);
    wash(c, stem, 'rgba(90,60,20,.3)', 0.7, 2.6);
    shape(c, [-74, -tall + 6], [-70, -tall - dome, 70, -tall - dome, 74, -tall + 6], [40, -tall + 20, -40, -tall + 20, -74, -tall + 6]);
    wash(c, col, 'rgba(60,20,0,.3)', 0.8, 2.6);
    c.restore();
  };
  at(N.porcino, (c) => {
    cap(c, 100, 250, 1.12, '#8f5a2f', '#ead9b8', 92, 92);
    cap(c, 196, 252, 0.6, '#a86d3b', '#efe1c4', 78, 96);
    dot(c, 74, 108, 20, 8, 'rgba(255,235,205,.35)');
  });
  at(N.amanita, (c) => {
    for (const [x, y, s] of [[104, 251, 1.12], [204, 252, 0.6]] as const) {
      cap(c, x, y, s, '#c8301f', '#f7f0e2', 124, 74);
      for (const [dx, dy, q] of [[-42, -142, 8], [-14, -168, 9], [18, -150, 10], [46, -144, 7], [2, -132, 7]] as const) dot(c, x + dx * s, y + dy * s, q * s, q * s * 0.8, '#fdf6e8');
      shape(c, [x - 20 * s, y - 92 * s], [x - 8 * s, y - 84 * s, x + 8 * s, y - 84 * s, x + 20 * s, y - 92 * s], [x + 24 * s, y - 72 * s, x - 24 * s, y - 72 * s, x - 20 * s, y - 92 * s]);
      wash(c, '#fffaf0', 'rgba(120,90,40,.2)', 0.45, 2);
    }
  });
  at(N.shelf, (c, r) => {
    for (const [x, y, s] of [[70, 226, 1], [160, 196, 1.2], [112, 150, 0.8], [200, 122, 0.7]] as const) {
      shape(c, [x - 52 * s, y], [x - 40 * s, y - 34 * s, x + 40 * s, y - 34 * s, x + 52 * s, y], [x + 26 * s, y + 14 * s, x - 26 * s, y + 14 * s, x - 52 * s, y]);
      wash(c, r.pick(['#b8813f', '#c89552', '#a06b35']), 'rgba(60,25,0,.4)', 0.8, 2.6);
      c.beginPath();
      c.ellipse(x, y - 4 * s, 36 * s, 12 * s, 0, Math.PI, TAU);
      c.strokeStyle = 'rgba(255,235,190,.6)';
      c.lineWidth = 4 * s;
      c.stroke();
    }
  });
  at(N.champignon, (c) => {
    cap(c, 94, 250, 0.95, '#f5eddb', '#fbf6ea', 74, 88);
    cap(c, 186, 252, 0.66, '#efe5cf', '#fbf6ea', 60, 92);
  });
}

function bits(at: At): void {
  // Tre bacche chiare: il colore arriva dalla specie e dalla maturazione.
  at(N.berry, (c) => {
    for (const [x, y, s] of [[88, 150, 50], [166, 140, 52], [126, 88, 48]] as const) {
      blob(c, x, y, s, s);
      wash(c, '#f2f2f2', 'rgba(0,0,0,.35)', 0.85, 5);
      dot(c, x - s * 0.3, y - s * 0.35, s * 0.24, s * 0.18, 'rgba(255,255,255,.95)');
    }
  });
  at(N.blossom, (c) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      blob(c, 128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58, 52, 44, a);
      wash(c, '#fbfbfb', 'rgba(0,0,0,.12)', 0.5, 3);
    }
    for (let i = 0; i < 12; i++) dot(c, 128 + Math.cos(i * 0.52) * 28, 128 + Math.sin(i * 0.52) * 28, 6, 6, '#d9a92e');
    dot(c, 128, 128, 16, 16, '#b7b04a');
  });
  at(N.pappus, (c) => {
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineWidth = 3.4;
    for (let i = 0; i < 17; i++) {
      const a = -Math.PI / 2 + ((i - 8) / 8) * 1.15;
      c.beginPath();
      c.moveTo(128, 122);
      c.lineTo(128 + Math.cos(a) * 96, 122 + Math.sin(a) * 96);
      c.stroke();
    }
    c.strokeStyle = 'rgba(120,100,70,.9)';
    c.beginPath();
    c.moveTo(128, 122);
    c.lineTo(128, 208);
    c.stroke();
    blob(c, 128, 218, 8, 20);
    wash(c, '#8a6b3c', 'rgba(50,25,0,.4)', 0.8, 2);
  });
  at(N.acorn, (c) => {
    for (const [x, y, rot, s] of [[86, 176, 1.2, 1], [170, 190, -1.4, 0.9], [138, 120, 0.4, 0.95]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(s, s);
      shape(c, [-26, -8], [-30, 40, -8, 58, 0, 64], [8, 58, 30, 40, 26, -8]);
      wash(c, '#b98842', 'rgba(70,35,0,.35)', 0.8, 3);
      shape(c, [-34, -4], [-34, -40, 34, -40, 34, -4], [16, 4, -16, 4, -34, -4]);
      wash(c, '#7d6038', 'rgba(50,25,0,.35)', 0.8, 3);
      c.restore();
    }
  });
  at(N.cocoons, (c, r) => {
    for (let i = 0; i < 9; i++) {
      blob(c, 70 + (i % 5) * 28 + r.range(-6, 6), 110 + Math.floor(i / 5) * 40 + r.range(-6, 6), 27, 13, r.range(-0.7, 0.7));
      wash(c, '#f0d96a', 'rgba(120,80,0,.3)', 0.7, 2.4);
    }
  });
  at(N.sprout, (c) => {
    c.beginPath();
    c.moveTo(128, 252);
    c.quadraticCurveTo(122, 190, 128, 140);
    c.strokeStyle = '#8aa257';
    c.lineWidth = 12;
    c.stroke();
    leaf(c, 128, 146, 92, -0.95, 40, '#a4c364');
    leaf(c, 128, 146, 92, 0.95, 40, '#94b656');
  });
  at(N.song, (c) => {
    c.strokeStyle = `${INK}.85)`;
    c.fillStyle = `${INK}.85)`;
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(150, 190);
    c.lineTo(150, 56);
    c.quadraticCurveTo(200, 70, 198, 118);
    c.stroke();
    blob(c, 116, 196, 40, 28, -0.3);
    c.fill();
  });
}

function boar(at: At): void {
  at(N.boar, (c, r) => {
    shape(c, [352, 130], [350, 92, 362, 66, 384, 58], [396, 84, 392, 116, 380, 140]);
    wash(c, '#3b2c22', 'rgba(10,5,0,.45)', 0.85, 3);
    // Spalle alte, groppa bassa, muso lungo.
    shape(c, [56, 226], [58, 168, 110, 128, 176, 122], [226, 96, 276, 82, 326, 92], [368, 100, 400, 128, 424, 168], [446, 192, 474, 204, 494, 214], [502, 224, 500, 242, 488, 248], [452, 256, 420, 262, 392, 276], [376, 312, 330, 332, 270, 330], [200, 338, 130, 336, 90, 306], [64, 284, 54, 256, 56, 226]);
    wash(c, '#5b4637', 'rgba(20,10,0,.45)', 0.9, 3.4);
    fur(c, r, 720, [54, 84, 470, 334], Math.PI * 0.86, 24, ['rgba(25,16,10,.55)', 'rgba(150,120,92,.45)', 'rgba(70,52,38,.5)'], 2.6);
    shape(c, [56, 226], [58, 168, 110, 128, 176, 122], [226, 96, 276, 82, 326, 92], [368, 100, 400, 128, 424, 168], [446, 192, 474, 204, 494, 214], [502, 224, 500, 242, 488, 248], [452, 256, 420, 262, 392, 276], [376, 312, 330, 332, 270, 330], [200, 338, 130, 336, 90, 306], [64, 284, 54, 256, 56, 226]);
    volume(c, 90, 340, [[146, 236, 78, 74], [324, 222, 62, 84]]);
    // La criniera di setole dritte sul dorso.
    c.lineCap = 'round';
    for (let i = 0; i < 74; i++) {
      const t = i / 73;
      const x = 118 + t * 236;
      const y = 126 - Math.sin(t * 2.3) * 32 + (t < 0.2 ? (0.2 - t) * 40 : 0);
      c.beginPath();
      c.moveTo(x, y + 12);
      c.lineTo(x - 12 + r.gauss() * 4, y - r.range(10, 26));
      c.strokeStyle = r.pick(['#1d1510', '#34261c', '#4b3828']);
      c.lineWidth = 3.4;
      c.stroke();
    }
    shape(c, [374, 128], [384, 96, 404, 78, 424, 76], [428, 104, 416, 132, 396, 146]);
    wash(c, '#4a382b', 'rgba(10,5,0,.45)', 0.85, 3);
    blob(c, 490, 230, 10, 18, -0.1);
    wash(c, '#8a6a5a', 'rgba(40,15,5,.4)', 0.8, 2.6);
    dot(c, 493, 224, 3.4, 4, '#1b100c');
    dot(c, 492, 238, 3.4, 4, '#1b100c');
    // Le zanne.
    shape(c, [444, 246], [448, 228, 456, 214, 464, 208], [464, 224, 462, 240, 456, 250]);
    wash(c, '#f5ead0', 'rgba(110,80,40,.3)', 0.8, 2.4);
    eye(c, 420, 176, 7);
  });
  at(N.piglet, (c, r) => {
    // Le strisce spariscono in pochi mesi.
    for (const x of posa.nudo ? [] : [74, 96, 158, 178]) {
      shape(c, [x - 9, 176], [x - 9, 200, x - 7, 222, x - 8, 240], [x - 2, 244, x + 4, 244, x + 8, 240], [x + 7, 216, x + 10, 196, x + 9, 176]);
      wash(c, '#6f4a2c', 'rgba(40,15,0,.35)', 0.8, 2.4);
    }
    shape(c, [40, 158], [40, 112, 84, 94, 128, 94], [166, 88, 196, 100, 214, 128], [226, 140, 242, 146, 246, 154], [246, 166, 232, 170, 212, 174], [190, 198, 146, 204, 108, 200], [64, 202, 40, 188, 40, 158]);
    wash(c, '#a8733f', 'rgba(70,30,0,.35)', 0.85, 3);
    c.save();
    c.clip();
    for (const y of [112, 134, 156, 178]) {
      c.beginPath();
      c.moveTo(38, y + 8);
      c.quadraticCurveTo(110, y - 12, 186, y + 6);
      c.strokeStyle = '#f0d9a8';
      c.lineWidth = 9;
      c.stroke();
    }
    c.restore();
    shape(c, [184, 110], [186, 88, 196, 78, 206, 78], [208, 94, 204, 112, 196, 120]);
    wash(c, '#7d532f', 'rgba(40,15,0,.35)', 0.8, 2.6);
    dot(c, 242, 157, 6, 8, '#5b382a');
    eye(c, 212, 136, 5);
    void r;
  });
  at(N.boarTail, (c) => {
    c.lineCap = 'round';
    c.strokeStyle = '#34261c';
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(236, 90);
    c.quadraticCurveTo(170, 96, 150, 190);
    c.stroke();
    c.lineWidth = 4;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(150, 184);
      c.lineTo(146 + i * 7, 240);
      c.stroke();
    }
  });
}

function birds(at: At): void {
  const legs = (c: Ctx, xs: number[], y: number, col: string): void => {
    if (posa.nudo) return;
    c.strokeStyle = col;
    c.lineWidth = 6;
    c.lineCap = 'round';
    for (const x of xs) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 4, 238);
      c.lineTo(x + 24, 243);
      c.moveTo(x + 4, 238);
      c.lineTo(x - 12, 243);
      c.stroke();
    }
  };
  at(N.robin, (c, r) => {
    legs(c, [120, 146], 190, '#6d4a34');
    shape(c, [74, 168], [40, 176, 18, 190, 6, 204], [26, 206, 60, 200, 92, 190]);
    wash(c, '#6d5940', 'rgba(30,15,0,.4)', 0.85, 3);
    // Tondo, con il petto arancio che arriva alla fronte.
    shape(c, [66, 164], [66, 112, 104, 96, 130, 78], [146, 46, 190, 38, 210, 66], [222, 88, 212, 112, 206, 136], [200, 180, 160, 206, 122, 204], [90, 202, 66, 190, 66, 164]);
    wash(c, '#8a7450', 'rgba(40,20,0,.35)', 0.85, 3);
    fur(c, r, 170, [66, 50, 210, 204], Math.PI * 0.9, 10, ['rgba(60,45,25,.4)', 'rgba(190,165,120,.4)']);
    shape(c, [152, 200], [112, 206, 108, 190, 126, 176], [150, 178, 186, 170, 200, 140], [198, 176, 180, 192, 152, 200]);
    c.fillStyle = '#efe6d2';
    c.fill();
    shape(c, [168, 62], [186, 44, 212, 56, 214, 80], [214, 110, 206, 150, 180, 166], [148, 172, 142, 138, 158, 112], [168, 96, 160, 78, 168, 62]);
    wash(c, '#d9632a', 'rgba(130,40,0,.35)', 0.5, 3);
    fur(c, r, 90, [142, 50, 214, 168], Math.PI * 0.75, 9, ['rgba(255,170,100,.5)', 'rgba(160,55,10,.4)']);
    shape(c, [84, 130], [110, 116, 144, 126, 148, 146], [128, 172, 92, 180, 58, 184], [62, 162, 68, 142, 84, 130]);
    wash(c, '#75603f', 'rgba(35,18,0,.4)', 0.75, 3);
    shape(c, [212, 74], [224, 76, 234, 80, 240, 85], [230, 90, 220, 90, 212, 88]);
    wash(c, '#3a2c22', 'rgba(0,0,0,.3)', 0.7, 2);
    eye(c, 194, 74, 8);
  });
  at(N.robinFly, (c, r) => {
    shape(c, [70, 126], [44, 120, 20, 110, 6, 104], [8, 128, 20, 144, 74, 146]);
    wash(c, '#6d5940', 'rgba(30,15,0,.4)', 0.85, 3);
    shape(c, [58, 134], [86, 106, 130, 98, 166, 96], [190, 84, 218, 90, 222, 112], [222, 134, 196, 150, 164, 158], [126, 166, 80, 160, 58, 134]);
    wash(c, '#8a7450', 'rgba(40,20,0,.35)', 0.85, 3);
    shape(c, [184, 94], [206, 88, 222, 98, 220, 116], [212, 142, 176, 156, 142, 158], [150, 134, 170, 116, 184, 94]);
    wash(c, '#d9632a', 'rgba(130,40,0,.35)', 0.5, 3);
    fur(c, r, 90, [58, 92, 220, 162], Math.PI * 0.95, 9, ['rgba(60,45,25,.35)', 'rgba(255,190,130,.35)']);
    shape(c, [220, 106], [232, 106, 242, 110, 248, 114], [238, 118, 228, 120, 220, 118]);
    wash(c, '#3a2c22', 'rgba(0,0,0,.3)', 0.7, 2);
    eye(c, 204, 106, 7);
  });
  const wing = (c: Ctx, n: number, cols: string[], len: number): void => {
    for (let i = 0; i < n; i++) {
      c.save();
      c.translate(150, 238);
      c.rotate(-0.95 + (i / (n - 1)) * 1.25);
      const l = len * (1 - 0.45 * (i / (n - 1)));
      shape(c, [-12, 0], [-20, -l * 0.5, -16, -l * 0.9, 0, -l], [16, -l * 0.9, 20, -l * 0.5, 12, 0]);
      wash(c, cols[i % cols.length], 'rgba(20,10,0,.35)', 0.65, 2.2);
      c.restore();
    }
  };
  at(N.robinWing, (c) => wing(c, 8, ['#75603f', '#6a5638'], 190));
  at(N.cuckooWing, (c) => wing(c, 10, ['#7b848c', '#6b747c'], 222));
  const bars = (c: Ctx, box: [number, number, number, number]): void => {
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(55,60,66,.75)';
    c.lineWidth = 4.5;
    for (let y = box[1]; y < box[3]; y += 12) {
      c.beginPath();
      c.moveTo(box[0], y);
      c.quadraticCurveTo((box[0] + box[2]) / 2, y + 9, box[2], y - 5);
      c.stroke();
    }
    c.restore();
  };
  at(N.cuckoo, (c, r) => {
    legs(c, [132, 152], 190, '#d1a23a');
    shape(c, [84, 160], [50, 186, 22, 214, 4, 240], [22, 246, 40, 242, 100, 190]);
    wash(c, '#4d555d', 'rgba(15,15,20,.4)', 0.85, 3);
    for (let i = 0; i < 4; i++) dot(c, 26 + i * 17, 232 - i * 15, 5, 4, '#f3f0e6');
    shape(c, [80, 166], [84, 124, 112, 100, 142, 84], [158, 52, 192, 42, 210, 60], [222, 78, 208, 100, 204, 130], [200, 172, 166, 200, 128, 200], [98, 198, 78, 190, 80, 166]);
    wash(c, '#8d979f', 'rgba(25,30,35,.35)', 0.85, 3);
    fur(c, r, 120, [80, 50, 214, 200], Math.PI * 0.9, 10, ['rgba(60,68,76,.35)', 'rgba(195,205,212,.4)']);
    shape(c, [198, 126], [200, 168, 166, 198, 126, 200], [118, 186, 146, 160, 160, 130], [172, 124, 188, 122, 198, 126]);
    c.fillStyle = '#f1efe8';
    c.fill();
    bars(c, [116, 128, 206, 200]);
    shape(c, [100, 128], [128, 110, 160, 118, 158, 140], [130, 176, 80, 194, 40, 204], [56, 178, 78, 148, 100, 128]);
    wash(c, '#6b757d', 'rgba(15,20,25,.4)', 0.75, 3);
    shape(c, [212, 66], [226, 66, 240, 74, 246, 82], [234, 86, 222, 84, 212, 80]);
    wash(c, '#41392c', 'rgba(0,0,0,.3)', 0.7, 2);
    dot(c, 194, 68, 9, 9, '#e2b437');
    eye(c, 194, 68, 6);
  });
  at(N.cuckooFly, (c) => {
    shape(c, [92, 120], [56, 104, 26, 94, 4, 92], [2, 122, 10, 146, 92, 148]);
    wash(c, '#4d555d', 'rgba(15,15,20,.4)', 0.85, 3);
    shape(c, [74, 132], [100, 104, 150, 98, 182, 94], [204, 84, 226, 92, 226, 110], [224, 130, 196, 146, 168, 152], [130, 160, 92, 156, 74, 132]);
    wash(c, '#8d979f', 'rgba(25,30,35,.35)', 0.85, 3);
    shape(c, [180, 132], [160, 156, 110, 160, 82, 142], [110, 140, 150, 138, 180, 132]);
    c.fillStyle = '#f1efe8';
    c.fill();
    bars(c, [80, 132, 184, 160]);
    shape(c, [224, 104], [236, 104, 246, 110, 251, 116], [240, 120, 230, 118, 223, 116]);
    wash(c, '#41392c', 'rgba(0,0,0,.3)', 0.7, 2);
    dot(c, 208, 104, 8, 8, '#e2b437');
    eye(c, 208, 104, 5);
  });
}

export function drawNew(at: At): void {
  shrubs(at);
  fungi(at);
  bits(at);
  boar(at);
  birds(at);
}
