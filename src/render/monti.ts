import type { Rng } from '../sim/rng.ts';
import { eye, fur, sagoma, shape, volume, type At } from './bosco.ts';
import { TAU, blob, posa, wash, type Ctx } from './sprites.ts';

/** Chi abita grotte, monti, terra arida e cime degli alberi. Usa le caselle rimaste libere tra le altre. */
export const M = {
  chamois: 1045, // grande il doppio: occupa 45, 46, 61, 62
  bat: 8,
  batWing: 9,
  marmot: 10,
  marmotUp: 11,
  eagle: 12,
  eagleFly: 13,
  eagleWing: 47,
  beeEater: 60,
  beeEaterFly: 63,
  beeEaterWing: 122,
  squirrel: 123,
  squirrelTail: 124,
  hopper: 125,
  viperHead: 126,
  viper: 127,
} as const;

const dot = (c: Ctx, x: number, y: number, rx: number, ry: number, col: string): void => {
  blob(c, x, y, rx, ry);
  c.fillStyle = col;
  c.fill();
};
/** Penne a ventaglio attorno a una spalla. */
function fan(c: Ctx, x: number, y: number, n: number, from: number, step: number, len: (i: number) => number, w: number, col: (i: number) => string, tip?: string): void {
  for (let i = 0; i < n; i++) {
    c.save();
    c.translate(x, y);
    c.rotate(from + i * step);
    const l = len(i);
    shape(c, [-w * 0.6, 0], [-w, -l * 0.5, -w * 0.9, -l * 0.9, 0, -l], [w * 0.9, -l * 0.9, w, -l * 0.5, w * 0.6, 0]);
    wash(c, col(i), 'rgba(25,12,0,.35)', 0.6, 2);
    if (tip) dot(c, 0, -l * 0.9, w * 0.55, l * 0.07, tip);
    c.restore();
  }
}

export function drawHighlands(at: At): void {
  at(M.chamois, (c, r) => {
    // Le corna: sottili, dritte e uncinate all'indietro.
    c.lineCap = 'round';
    for (const x of [404, 420]) {
      for (const [w, col] of [[11, '#120d0b'], [6, '#3a302a']] as const) {
        c.beginPath();
        c.moveTo(x, 88);
        c.bezierCurveTo(x + 2, 50, x + 2, 22, x - 14, 14);
        c.quadraticCurveTo(x - 26, 12, x - 30, 30);
        c.lineWidth = w;
        c.strokeStyle = col;
        c.stroke();
      }
    }
    shape(c, [386, 96], [366, 82, 348, 74, 334, 72], [344, 92, 360, 108, 380, 114]);
    wash(c, '#5a3c26', 'rgba(30,12,0,.4)', 0.8, 3);
    const body = (): void => sagoma(c, [[90, 218], [100, 184], [136, 162], [200, 156], [262, 158], [314, 147], [344, 121], [366, 97], [392, 82], [418, 82], [442, 100], [467, 122], [479, 138], [466, 154], [438, 158], [415, 169], [403, 198], [392, 230], [370, 263], [330, 285], [280, 284], [222, 272], [178, 264], [140, 272], [106, 260]]);
    body();
    wash(c, '#94663f', 'rgba(60,28,5,.4)', 0.85, 3);
    body();
    fur(c, r, 440, [90, 90, 440, 288], Math.PI * 0.94, 16, ['rgba(60,30,10,.36)', 'rgba(215,165,115,.4)', 'rgba(90,55,30,.32)']);
    body();
    volume(c, 100, 290, [[148, 214, 62, 54], [340, 210, 50, 64]]);
    // Riga scura sul dorso e maschera sul muso chiaro.
    c.save();
    body();
    c.clip();
    c.beginPath();
    c.moveTo(94, 206);
    c.bezierCurveTo(104, 164, 150, 158, 200, 158);
    c.bezierCurveTo(262, 160, 312, 150, 350, 116);
    c.lineWidth = 17;
    c.strokeStyle = 'rgba(38,22,12,.72)';
    c.stroke();
    c.restore();
    shape(c, [404, 90], [430, 92, 452, 112, 474, 130], [480, 144, 470, 152, 452, 152], [428, 154, 410, 150, 396, 158], [390, 132, 392, 104, 404, 90]);
    wash(c, '#e9d9bd', 'rgba(90,60,30,.25)', 0.3, 2);
    shape(c, [402, 100], [424, 108, 446, 126, 464, 142], [444, 142, 420, 128, 398, 122]);
    c.fillStyle = '#2b1b12';
    c.fill();
    dot(c, 471, 134, 9, 8, '#17100c');
    eye(c, 422, 113, 7);
  });

  // Pipistrello di fianco, in volo; il naso a ferro di cavallo.
  at(M.bat, (c, r) => {
    for (const [x, k] of [[176, 0], [196, 1]] as const) {
      shape(c, [x - 16, 100], [x - 18, 62, x - 8, 34, x + 4, 20], [x + 14, 46, x + 20, 74, x + 16, 100]);
      wash(c, k ? '#a4806a' : '#7a5d4c', 'rgba(40,18,8,.4)', 0.85, 3);
    }
    shape(c, [52, 150], [70, 108, 120, 92, 168, 92], [206, 84, 236, 98, 240, 122], [240, 146, 214, 158, 186, 160], [140, 176, 84, 178, 52, 150]);
    wash(c, '#8a6b57', 'rgba(40,18,8,.4)', 0.85, 3);
    fur(c, r, 200, [54, 90, 226, 172], Math.PI * 0.95, 11, ['rgba(55,32,20,.45)', 'rgba(205,175,150,.45)']);
    c.beginPath();
    c.arc(232, 120, 11, 0.2, TAU - 0.9);
    c.strokeStyle = '#c99a86';
    c.lineWidth = 6;
    c.stroke();
    eye(c, 206, 112, 5);
    c.strokeStyle = '#4a352b';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(58, 152);
    c.quadraticCurveTo(30, 156, 12, 172);
    c.stroke();
  });
  at(M.batWing, (c) => {
    // La mano: quattro dita lunghissime e la pelle tesa in mezzo.
    shape(c, [148, 246], [150, 170, 120, 80, 66, 14], [62, 60, 52, 92, 26, 122], [48, 128, 58, 150, 58, 178], [82, 172, 96, 190, 100, 218], [120, 212, 136, 224, 148, 246]);
    wash(c, '#6b4f42', 'rgba(35,15,8,.45)', 0.85, 3);
    c.strokeStyle = 'rgba(220,180,160,.55)';
    c.lineWidth = 4;
    for (const [x, y] of [[66, 14], [26, 122], [58, 178], [100, 218]]) {
      c.beginPath();
      c.moveTo(148, 244);
      c.quadraticCurveTo(136, 130, x, y);
      c.stroke();
    }
  });

  at(M.marmot, (c, r) => {
    shape(c, [44, 196], [24, 200, 8, 214, 4, 226], [22, 232, 46, 226, 60, 214]);
    wash(c, '#4b3423', 'rgba(20,8,0,.4)', 0.85, 3);
    for (const x of posa.nudo ? [] : [84, 104, 168, 186]) {
      blob(c, x, 226, 14, 9);
      wash(c, '#5d432e', 'rgba(20,8,0,.4)', 0.8, 2.4);
    }
    shape(c, [40, 190], [44, 134, 96, 116, 138, 124], [162, 126, 172, 104, 196, 100], [224, 98, 242, 120, 246, 142], [244, 158, 226, 164, 208, 166], [204, 200, 178, 222, 128, 224], [76, 226, 40, 222, 40, 190]);
    wash(c, '#a07c4f', 'rgba(60,30,5,.4)', 0.85, 3);
    fur(c, r, 330, [42, 104, 232, 224], Math.PI * 0.9, 13, ['rgba(70,42,20,.45)', 'rgba(230,195,140,.45)', 'rgba(95,80,65,.4)']);
    shape(c, [40, 190], [44, 134, 96, 116, 138, 124], [162, 126, 172, 104, 196, 100], [224, 98, 242, 120, 246, 142], [244, 158, 226, 164, 208, 166], [204, 200, 178, 222, 128, 224], [76, 226, 40, 222, 40, 190]);
    volume(c, 104, 228, [[80, 182, 40, 38], [172, 172, 28, 38]]);
    blob(c, 186, 108, 10, 9);
    wash(c, '#7d5d3b', 'rgba(30,12,0,.4)', 0.8, 2.4);
    shape(c, [228, 118], [244, 124, 250, 144, 242, 156], [230, 160, 222, 146, 228, 118]);
    wash(c, '#e0ccaa', 'rgba(80,50,20,.25)', 0, 2);
    dot(c, 244, 136, 6, 5, '#1c120c');
    eye(c, 212, 122, 6);
  });
  at(M.marmotUp, (c, r) => {
    // In piedi, zampe raccolte sul petto.
    shape(c, [92, 218], [62, 214, 44, 224, 34, 238], [56, 248, 86, 246, 104, 238]);
    wash(c, '#4b3423', 'rgba(20,8,0,.4)', 0.85, 3);
    shape(c, [84, 232], [66, 178, 88, 124, 104, 88], [104, 50, 122, 28, 148, 28], [178, 30, 200, 54, 198, 72], [194, 86, 178, 88, 168, 92], [184, 130, 190, 190, 178, 232], [150, 246, 110, 246, 84, 232]);
    wash(c, '#a07c4f', 'rgba(60,30,5,.4)', 0.85, 3);
    fur(c, r, 300, [72, 34, 190, 236], Math.PI * 0.62, 13, ['rgba(70,42,20,.45)', 'rgba(230,195,140,.45)']);
    shape(c, [160, 98], [178, 136, 182, 190, 170, 230], [148, 226, 140, 140, 160, 98]);
    c.fillStyle = 'rgba(226,196,146,.7)';
    c.fill();
    for (const y of [130, 142]) {
      shape(c, [140, y - 12], [160, y - 8, 178, y, 184, y + 10], [174, y + 18, 150, y + 12, 136, y + 4]);
      wash(c, '#7b5b3a', 'rgba(30,12,0,.4)', 0.8, 2.4);
    }
    blob(c, 126, 42, 9, 10);
    wash(c, '#7d5d3b', 'rgba(30,12,0,.4)', 0.8, 2.4);
    dot(c, 194, 62, 6, 5, '#1c120c');
    eye(c, 160, 52, 6);
    for (const x of [106, 158]) {
      blob(c, x, 240, 19, 8);
      wash(c, '#5d432e', 'rgba(20,8,0,.4)', 0.8, 2.4);
    }
  });

  const eagleHead = (c: Ctx, x: number, y: number): void => {
    shape(c, [x + 20, y - 12], [x + 42, y - 14, x + 54, y, x + 50, y + 20], [x + 42, y + 8, x + 30, y + 8, x + 18, y + 8]);
    wash(c, '#33302f', 'rgba(0,0,0,.35)', 0.85, 2.4);
    shape(c, [x + 14, y - 11], [x + 26, y - 14, x + 30, y - 4, x + 28, y + 8], [x + 20, y + 10, x + 14, y + 6, x + 14, y - 11]);
    c.fillStyle = '#e0b43c';
    c.fill();
    eye(c, x + 6, y - 6, 6, '#c98a2b');
  };
  at(M.eagle, (c, r) => {
    for (const x of [116, 142]) {
      shape(c, [x - 12, 186], [x - 10, 210, x - 8, 226, x - 6, 236], [x + 4, 238, x + 12, 238, x + 14, 234], [x + 12, 214, x + 14, 200, x + 14, 186]);
      wash(c, '#7d5a35', 'rgba(30,12,0,.4)', 0.8, 2.4);
      dot(c, x + 6, 240, 15, 6, '#e0b43c');
    }
    shape(c, [40, 236], [48, 170, 84, 92, 130, 64], [142, 40, 170, 34, 184, 52], [194, 76, 182, 116, 176, 150], [168, 196, 130, 212, 96, 206], [78, 222, 58, 238, 40, 236]);
    wash(c, '#5d3f27', 'rgba(25,10,0,.45)', 0.85, 3);
    fur(c, r, 170, [50, 70, 180, 220], Math.PI * 0.68, 19, ['rgba(30,16,8,.5)', 'rgba(170,125,75,.4)'], 3);
    // La nuca dorata.
    shape(c, [120, 80], [128, 46, 156, 34, 176, 44], [172, 66, 150, 92, 124, 108]);
    wash(c, '#c08a3e', 'rgba(90,50,0,.3)', 0.3, 2);
    eagleHead(c, 168, 58);
  });
  at(M.eagleFly, (c, r) => {
    shape(c, [6, 104], [30, 98, 56, 108, 74, 118], [74, 138, 50, 150, 8, 152], [16, 136, 16, 120, 6, 104]);
    wash(c, '#4a3220', 'rgba(20,8,0,.4)', 0.85, 3);
    shape(c, [60, 124], [96, 98, 150, 96, 194, 102], [214, 104, 214, 134, 196, 142], [150, 156, 96, 156, 60, 134]);
    wash(c, '#5d3f27', 'rgba(25,10,0,.45)', 0.85, 3);
    fur(c, r, 110, [66, 100, 200, 150], Math.PI, 17, ['rgba(30,16,8,.5)', 'rgba(170,125,75,.4)'], 3);
    shape(c, [160, 102], [180, 96, 200, 100, 208, 110], [196, 128, 176, 132, 158, 128]);
    wash(c, '#c08a3e', 'rgba(90,50,0,.3)', 0.3, 2);
    eagleHead(c, 196, 118);
  });
  at(M.eagleWing, (c) => {
    fan(c, 156, 244, 12, -0.76, 0.11, (i) => 224 - Math.abs(i - 3) * 11, 14, (i) => (i % 2 ? '#553924' : '#47301f'));
    fan(c, 156, 244, 9, -0.62, 0.12, () => 124, 15, (i) => (i % 2 ? '#8a6238' : '#775230'));
  });

  // Gruccione: gola gialla, petto turchese, dorso castano, maschera nera.
  const gaudy = (c: Ctx, x: number, y: number): void => {
    shape(c, [x - 26, y - 14], [x - 12, y - 28, x + 16, y - 26, x + 24, y - 8], [x + 4, y - 6, x - 14, y - 4, x - 28, y]);
    wash(c, '#a5532a', 'rgba(70,20,0,.35)', 0.7, 2);
    shape(c, [x + 20, y - 10], [x + 42, y - 10, x + 56, y - 2, x + 64, y + 10], [x + 48, y + 2, x + 34, y, x + 20, y]);
    c.fillStyle = '#1d1a1c';
    c.fill();
    shape(c, [x + 26, y - 8], [x + 10, y - 10, x - 10, y - 6, x - 26, y + 2], [x - 8, y + 4, x + 10, y + 2, x + 26, y]);
    c.fill();
    shape(c, [x + 22, y + 1], [x + 8, y + 3, x - 8, y + 5, x - 20, y + 5], [x - 10, y + 20, x + 12, y + 20, x + 22, y + 1]);
    wash(c, '#f0c234', 'rgba(130,80,0,.3)', 0.5, 2);
    eye(c, x + 6, y - 5, 5, '#b03522');
  };
  at(M.beeEater, (c) => {
    shape(c, [92, 178], [76, 206, 62, 232, 50, 252], [72, 238, 96, 214, 112, 190]);
    wash(c, '#3c7f79', 'rgba(0,40,40,.35)', 0.8, 2.4);
    shape(c, [86, 184], [88, 134, 112, 92, 146, 74], [176, 74, 180, 104, 172, 134], [160, 174, 122, 200, 86, 184]);
    wash(c, '#47aeb5', 'rgba(0,60,70,.35)', 0.85, 3);
    shape(c, [78, 194], [78, 140, 100, 92, 134, 72], [140, 104, 128, 156, 78, 194]);
    wash(c, '#b06a35', 'rgba(70,25,0,.35)', 0.8, 2.4);
    shape(c, [106, 118], [118, 104, 126, 100, 134, 98], [130, 122, 116, 140, 102, 150]);
    c.fillStyle = '#e3b94c';
    c.fill();
    gaudy(c, 158, 74);
  });
  at(M.beeEaterFly, (c) => {
    shape(c, [6, 128], [34, 112, 60, 112, 84, 116], [80, 134, 48, 140, 6, 128]);
    wash(c, '#3c7f79', 'rgba(0,40,40,.35)', 0.8, 2.4);
    shape(c, [70, 116], [104, 96, 150, 96, 184, 104], [196, 124, 176, 142, 140, 146], [108, 148, 82, 138, 70, 116]);
    wash(c, '#47aeb5', 'rgba(0,60,70,.35)', 0.85, 3);
    shape(c, [70, 114], [104, 94, 146, 94, 178, 100], [150, 116, 110, 122, 70, 118]);
    wash(c, '#b06a35', 'rgba(70,25,0,.35)', 0.6, 2);
    gaudy(c, 182, 116);
  });
  at(M.beeEaterWing, (c) => {
    fan(c, 150, 246, 10, -0.66, 0.12, (i) => 222 - i * 15, 13, (i) => (i < 5 ? '#4aa39b' : '#6aa86a'), '#1f2426');
    fan(c, 150, 246, 7, -0.5, 0.13, () => 108, 14, () => '#b0703a');
  });

  at(M.squirrel, (c, r) => {
    for (const x of posa.nudo ? [] : [116, 178]) {
      blob(c, x, 232, 24, 9);
      wash(c, '#8c4420', 'rgba(50,15,0,.4)', 0.8, 2.4);
    }
    for (const [x, k] of [[176, 0], [190, 1]] as const) {
      // I ciuffi sulle orecchie.
      shape(c, [x - 10, 92], [x - 12, 66, x - 6, 40, x + 2, 26], [x + 6, 50, x + 12, 70, x + 10, 92]);
      wash(c, k ? '#a9501f' : '#7c3815', 'rgba(50,15,0,.4)', 0.85, 2.4);
    }
    shape(c, [88, 228], [74, 172, 108, 132, 148, 126], [154, 98, 172, 80, 196, 82], [222, 86, 238, 106, 236, 122], [228, 136, 206, 136, 194, 140], [198, 176, 192, 214, 176, 232], [146, 240, 110, 240, 88, 228]);
    wash(c, '#b5581f', 'rgba(80,25,0,.4)', 0.85, 3);
    fur(c, r, 260, [84, 84, 226, 232], Math.PI * 0.8, 12, ['rgba(95,35,5,.4)', 'rgba(240,160,90,.45)']);
    shape(c, [192, 134], [198, 164, 194, 204, 178, 230], [158, 214, 160, 160, 192, 134]);
    wash(c, '#f3e6d2', 'rgba(110,70,40,.2)', 0.2, 2);
    for (const y of posa.nudo ? [] : [158, 168]) {
      shape(c, [164, y - 10], [186, y - 10, 206, y - 6, 216, y - 8], [218, y + 4, 200, y + 8, 164, y + 6]);
      wash(c, '#a04c1c', 'rgba(50,15,0,.4)', 0.8, 2);
    }
    if (!posa.nudo) {
      blob(c, 220, 158, 11, 9);
      wash(c, '#8d6a3a', 'rgba(40,20,0,.4)', 0.8, 2);
    }
    dot(c, 234, 114, 5, 5, '#2a140c');
    eye(c, 208, 104, 8);
  });
  at(M.squirrelTail, (c, r) => {
    shape(c, [186, 244], [120, 246, 88, 196, 84, 140], [80, 92, 60, 62, 40, 48], [84, 8, 160, 34, 164, 104], [166, 152, 172, 196, 200, 214]);
    wash(c, '#a34c1b', 'rgba(80,25,0,.4)', 0.85, 3);
    fur(c, r, 300, [44, 26, 190, 244], -Math.PI * 0.6, 24, ['rgba(80,28,5,.45)', 'rgba(240,150,80,.45)'], 2.4);
  });

  // Cavalletta dall'alto, muso in su, come gli altri insetti.
  at(M.hopper, (c) => {
    c.lineCap = 'round';
    for (const s of [1, -1]) {
      for (const [w, col] of [[13, 'rgba(48,36,28,.85)'], [8, '#a08a5c']] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(128 + s * 18, 132);
        c.lineTo(128 + s * 62, 92);
        c.lineTo(128 + s * 54, 214);
        c.stroke();
        c.lineWidth = w * 0.55;
        c.beginPath();
        c.moveTo(128 + s * 16, 88);
        c.lineTo(128 + s * 44, 66);
        c.lineTo(128 + s * 50, 38);
        c.moveTo(128 + s * 16, 104);
        c.lineTo(128 + s * 48, 110);
        c.stroke();
      }
      c.strokeStyle = '#3a2d22';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(128 + s * 8, 42);
      c.quadraticCurveTo(128 + s * 18, 18, 128 + s * 34, 6);
      c.stroke();
    }
    shape(c, [128, 34], [150, 38, 152, 70, 150, 96], [154, 150, 148, 214, 128, 244], [108, 214, 102, 150, 106, 96], [104, 70, 106, 38, 128, 34]);
    wash(c, '#ffffff', 'rgba(60,45,20,.4)', 0.85, 3);
    c.save();
    c.clip();
    for (const y of [118, 158, 196]) {
      c.fillStyle = 'rgba(70,50,30,.5)';
      c.fillRect(96, y, 64, 14);
    }
    c.restore();
    c.strokeStyle = 'rgba(60,40,20,.6)';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(128, 98);
    c.lineTo(128, 240);
    c.moveTo(106, 96);
    c.lineTo(150, 96);
    c.stroke();
    for (const s of [1, -1]) eye(c, 128 + s * 15, 50, 6);
  });

  at(M.viper, (c) => {
    blob(c, 128, 128, 92, 92);
    wash(c, '#a88a62', 'rgba(50,30,10,.3)', 0.22, 4);
    // Barre scure di traverso sul dorso.
    c.save();
    blob(c, 128, 128, 92, 92);
    c.clip();
    c.fillStyle = '#4a3423';
    c.fillRect(70, 70, 40, 116);
    c.restore();
  });
  at(M.viperHead, (c, r: Rng) => {
    // Testa a triangolo, muso all'insù.
    shape(c, [128, 26], [146, 26, 156, 44, 162, 76], [186, 112, 204, 150, 192, 186], [174, 216, 152, 214, 148, 238], [140, 246, 116, 246, 108, 238], [104, 214, 82, 216, 64, 186], [52, 150, 70, 112, 94, 76], [100, 44, 110, 26, 128, 26]);
    wash(c, '#a88a62', 'rgba(50,30,10,.45)', 0.85, 4);
    for (const s of [1, -1]) {
      shape(c, [128 + s * 10, 236], [128 + s * 26, 190, 128 + s * 40, 160, 128 + s * 8, 108], [128 + s * 18, 150, 128 + s * 10, 190, 128 + s * 2, 226]);
      c.fillStyle = '#4a3423';
      c.fill();
      eye(c, 128 + s * 32, 96, 9, '#c9772c');
    }
    for (let i = 0; i < 40; i++) dot(c, 128 + r.gauss() * 26, r.range(60, 210), 2.5, 2.5, 'rgba(70,45,20,.3)');
  });
}
