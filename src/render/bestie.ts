import { B, eye, fur, sagoma, shape, volume, type At } from './bosco.ts';
import { blob, leaf, posa, wash, type Ctx } from './sprites.ts';

/** Gli animali arrivati con il bosco grande: di fianco, muso a destra. Le zampe si aggiungono a parte. */

const INKY = '#1a1411';

function nose(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  blob(c, x, y, rx, ry);
  c.fillStyle = INKY;
  c.fill();
}

function deer(at: At): void {
  at(B.deer, (c, r) => {
    blob(c, 98, 196, 24, 32, 0.2);
    wash(c, '#f3eadb', 'rgba(110,70,40,.25)', 0.6, 2.4);
    // orecchio dietro
    shape(c, [396, 74], [378, 50, 366, 30, 352, 22], [350, 46, 362, 78, 384, 94]);
    wash(c, '#7c4c2b', 'rgba(50,20,5,.35)', 0.8, 3);
    const body = (): void => sagoma(c, [[93, 206], [104, 174], [140, 159], [200, 160], [262, 166], [310, 158], [338, 128], [358, 96], [382, 72], [408, 64], [432, 74], [453, 94], [474, 105], [482, 118], [472, 131], [446, 137], [424, 143], [408, 162], [398, 192], [387, 224], [368, 254], [334, 274], [280, 274], [222, 262], [178, 252], [142, 260], [112, 250], [96, 230]]);
    body();
    wash(c, '#b57141', 'rgba(80,35,5,.35)', 0.85, 3);
    body();
    fur(c, r, 460, [94, 60, 470, 280], Math.PI * 0.94, 15, ['rgba(90,45,15,.32)', 'rgba(235,178,122,.4)', 'rgba(120,70,35,.28)']);
    c.save();
    body();
    c.clip();
    // Ventre chiaro, gola pallida.
    blob(c, 262, 284, 104, 22);
    c.fillStyle = 'rgba(240,222,196,.8)';
    c.fill();
    blob(c, 420, 158, 20, 16, -0.6);
    c.fillStyle = 'rgba(240,222,196,.5)';
    c.fill();
    c.restore();
    body();
    volume(c, 90, 280, [[148, 206, 60, 52], [342, 206, 48, 62]]);
    shape(c, [404, 72], [404, 44, 396, 22, 384, 10], [370, 28, 372, 60, 388, 84]);
    wash(c, '#a96a3b', 'rgba(80,35,5,.35)', 0.85, 3);
    shape(c, [396, 70], [396, 50, 390, 34, 384, 24], [377, 40, 380, 62, 390, 76]);
    c.fillStyle = '#e8cfae';
    c.fill();
    shape(c, [444, 130], [452, 116, 470, 112, 479, 118], [480, 136, 462, 140, 444, 138]);
    c.fillStyle = '#efe3d2';
    c.fill();
    nose(c, 475, 112, 10, 8);
    eye(c, 424, 92, 8);
  });
  at(B.antler, (c) => {
    c.lineCap = 'round';
    for (const [w, col] of [[17, '#3d2a1b'], [11, '#a5825a']] as const) {
      c.beginPath();
      c.moveTo(150, 246);
      c.bezierCurveTo(140, 180, 90, 130, 104, 40);
      c.moveTo(118, 142);
      c.lineTo(176, 88);
      c.moveTo(103, 88);
      c.lineTo(62, 44);
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke();
    }
  });
}

function wolf(at: At): void {
  at(B.wolf, (c, r) => {
    for (const [x, k] of [[404, 0], [380, 1]] as const) {
      shape(c, [x - 20, 142], [x - 18, 110, x - 12, 84, x - 4, 72], [x + 12, 90, x + 22, 114, x + 26, 136]);
      wash(c, k ? '#6d665d' : '#4b453f', 'rgba(20,15,10,.35)', 0.85, 3);
    }
    const body = (): void => sagoma(c, [[90, 228], [100, 194], [138, 176], [200, 181], [262, 178], [306, 162], [340, 138], [366, 121], [392, 112], [420, 118], [440, 136], [466, 151], [494, 164], [505, 176], [496, 190], [466, 196], [442, 204], [426, 222], [413, 250], [392, 280], [356, 301], [310, 302], [256, 287], [204, 268], [172, 268], [140, 284], [106, 272]]);
    body();
    wash(c, '#8c8274', 'rgba(35,25,15,.4)', 0.85, 3);
    body();
    fur(c, r, 420, [90, 110, 440, 214], Math.PI * 0.93, 22, ['rgba(45,38,32,.5)', 'rgba(70,62,52,.45)', 'rgba(185,175,158,.4)'], 2.6);
    body();
    fur(c, r, 260, [96, 220, 420, 304], Math.PI * 0.85, 20, ['rgba(225,212,190,.5)', 'rgba(150,130,105,.45)'], 2.6);
    c.save();
    body();
    c.clip();
    // La sella scura sulle spalle.
    for (let i = 0; i < 130; i++) {
      const t = r.next();
      const x = 130 + t * 236;
      const y = 176 - Math.max(0, t - 0.5) * 70 + r.range(0, 24);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 22, y + 7);
      c.strokeStyle = 'rgba(38,32,28,.5)';
      c.lineWidth = 3;
      c.stroke();
    }
    c.restore();
    body();
    volume(c, 124, 304, [[152, 224, 64, 56], [340, 226, 52, 70]]);
    shape(c, [500, 180], [470, 172, 436, 168, 414, 180], [398, 200, 392, 236, 372, 268], [404, 250, 412, 222, 420, 210], [450, 202, 480, 200, 500, 188]);
    wash(c, '#e0d6c4', 'rgba(90,75,55,.25)', 0, 2);
    eye(c, 436, 152, 6.5, '#d0a03a');
    nose(c, 500, 173, 9, 7);
  });
  at(B.wolfTail, (c, r) => {
    shape(c, [496, 200], [410, 176, 300, 190, 190, 236], [120, 262, 60, 300, 22, 330], [90, 352, 200, 340, 300, 304], [390, 276, 450, 250, 496, 240]);
    wash(c, '#7d7367', 'rgba(35,25,15,.4)', 0.85, 3);
    fur(c, r, 220, [40, 180, 500, 340], Math.PI * 0.9, 28, ['rgba(45,38,32,.5)', 'rgba(190,178,158,.45)'], 2.8);
    shape(c, [22, 330], [44, 308, 70, 292, 96, 280], [96, 310, 100, 326, 92, 346], [66, 346, 40, 340, 22, 330]);
    c.fillStyle = '#332c27';
    c.fill();
  });
}

function bear(at: At): void {
  at(B.bear, (c, r) => {
    for (const [x, k] of [[398, 0], [366, 1]] as const) {
      blob(c, x, 138, 22, 22);
      wash(c, k ? '#6b4630' : '#4a2f1f', 'rgba(25,10,0,.4)', 0.85, 3);
    }
    const body = (): void => sagoma(c, [[60, 264], [70, 206], [112, 166], [170, 148], [230, 144], [278, 126], [318, 118], [356, 124], [394, 136], [424, 158], [447, 180], [474, 190], [494, 203], [497, 219], [480, 234], [448, 240], [424, 251], [408, 284], [384, 324], [340, 347], [280, 349], [212, 342], [160, 346], [112, 349], [76, 326], [62, 296]]);
    body();
    wash(c, '#734e36', 'rgba(30,12,0,.45)', 0.85, 3.4);
    body();
    fur(c, r, 620, [60, 116, 460, 352], Math.PI * 0.86, 22, ['rgba(40,22,10,.45)', 'rgba(165,118,80,.4)', 'rgba(90,58,36,.45)'], 2.8);
    body();
    volume(c, 120, 352, [[142, 250, 82, 84], [334, 236, 68, 92]]);
    shape(c, [494, 212], [470, 194, 446, 192, 434, 204], [428, 222, 440, 238, 458, 238], [480, 236, 498, 228, 494, 212]);
    wash(c, '#a5815c', 'rgba(60,30,10,.3)', 0, 2);
    eye(c, 424, 184, 6);
    nose(c, 490, 206, 11, 9);
  });
}

function birds(at: At): void {
  at(B.crow, (c, r) => {
    shape(c, [70, 336], [120, 296, 170, 262, 214, 226], [246, 170, 292, 128, 340, 120], [376, 116, 396, 132, 404, 150], [434, 152, 470, 166, 488, 184], [462, 190, 432, 188, 404, 186], [396, 238, 372, 298, 306, 326], [240, 352, 150, 346, 70, 366]);
    wash(c, '#2b2d38', 'rgba(0,0,10,.5)', 0.9, 3);
    fur(c, r, 220, [80, 120, 400, 350], Math.PI * 0.8, 26, ['rgba(110,120,160,.35)', 'rgba(5,5,12,.5)', 'rgba(80,75,120,.3)'], 4);
    shape(c, [404, 150], [434, 152, 470, 166, 488, 184], [462, 190, 432, 188, 400, 186]);
    wash(c, '#15151b', 'rgba(120,120,140,.3)', 0.9, 3);
    eye(c, 372, 150, 8);
    c.strokeStyle = '#15151b';
    c.lineWidth = 9;
    for (const x of posa.nudo ? [] : [262, 296]) {
      c.beginPath();
      c.moveTo(x, 334);
      c.lineTo(x + 6, 440);
      c.lineTo(x + 36, 446);
      c.moveTo(x + 6, 440);
      c.lineTo(x - 18, 448);
      c.stroke();
    }
  });
  at(B.stork, (c, r) => {
    c.strokeStyle = '#c2402b';
    c.lineWidth = 11;
    for (const x of posa.nudo ? [] : [206, 244]) {
      c.beginPath();
      c.moveTo(x, 300);
      c.lineTo(x + 10, 400);
      c.lineTo(x + 4, 492);
      c.lineTo(x + 36, 498);
      c.stroke();
    }
    shape(c, [322, 82], [370, 84, 436, 104, 492, 128], [438, 124, 376, 114, 326, 112]);
    wash(c, '#d3492f', 'rgba(110,20,0,.35)', 0.85, 3);
    shape(c, [80, 290], [120, 232, 180, 190, 240, 190], [276, 186, 268, 150, 270, 118], [270, 78, 302, 58, 326, 76], [342, 92, 336, 116, 318, 126], [306, 160, 320, 210, 304, 252], [284, 300, 220, 322, 170, 314], [130, 312, 104, 308, 80, 290]);
    wash(c, '#f7f2e6', 'rgba(120,110,90,.3)', 0.85, 3);
    fur(c, r, 90, [120, 120, 320, 312], Math.PI * 0.85, 26, ['rgba(160,150,130,.3)', 'rgba(255,255,255,.6)'], 3);
    shape(c, [48, 316], [90, 262, 150, 236, 214, 238], [240, 246, 224, 284, 186, 296], [140, 310, 90, 318, 48, 316]);
    wash(c, '#26252c', 'rgba(0,0,0,.4)', 0.85, 3);
    eye(c, 312, 88, 6);
  });
  at(B.storkFly, (c, r) => {
    c.strokeStyle = '#c2402b';
    c.lineWidth = 9;
    for (const y of [270, 282]) {
      c.beginPath();
      c.moveTo(150, 266);
      c.lineTo(14, y);
      c.stroke();
    }
    shape(c, [420, 236], [450, 238, 480, 244, 506, 254], [478, 258, 450, 258, 418, 256]);
    wash(c, '#d3492f', 'rgba(110,20,0,.35)', 0.85, 3);
    shape(c, [96, 262], [140, 226, 210, 222, 270, 234], [330, 240, 370, 232, 402, 226], [424, 226, 430, 250, 412, 262], [372, 268, 330, 270, 286, 286], [230, 308, 150, 296, 96, 262]);
    wash(c, '#f7f2e6', 'rgba(120,110,90,.3)', 0.85, 3);
    fur(c, r, 60, [110, 226, 400, 296], Math.PI, 26, ['rgba(160,150,130,.3)'], 3);
    eye(c, 404, 240, 5);
  });
  at(B.storkWing, (c) => {
    for (let i = 0; i < 13; i++) {
      c.save();
      c.translate(290, 486);
      c.rotate(-0.8 + i * 0.105);
      const len = 460 - Math.abs(i - 4) * 18;
      shape(c, [-20, 0], [-30, -len * 0.5, -28, -len * 0.9, 0, -len], [28, -len * 0.9, 30, -len * 0.5, 20, 0]);
      wash(c, '#26252c', 'rgba(0,0,0,.4)', 0.6, 2.4);
      shape(c, [-22, 0], [-34, -len * 0.3, -30, -len * 0.5, 0, -len * 0.56], [30, -len * 0.5, 34, -len * 0.3, 22, 0]);
      wash(c, '#f7f2e6', 'rgba(120,110,90,.25)', 0.35, 2);
      c.restore();
    }
  });
  // Picchio: aggrappato al tronco, in verticale.
  at(B.pecker, (c) => {
    shape(c, [96, 246], [92, 200, 92, 150, 104, 110], [108, 76, 132, 56, 154, 58], [176, 62, 178, 90, 168, 108], [172, 150, 160, 196, 124, 226]);
    wash(c, '#23232a', 'rgba(0,0,0,.4)', 0.85, 3);
    shape(c, [150, 104], [172, 118, 170, 160, 152, 192], [140, 176, 136, 130, 150, 104]);
    wash(c, '#f0e6d2', 'rgba(110,90,60,.3)', 0.5, 2);
    shape(c, [148, 190], [150, 208, 134, 222, 122, 226], [120, 210, 130, 196, 148, 190]);
    c.fillStyle = '#c93226';
    c.fill();
    blob(c, 113, 82, 12, 9, -0.8);
    c.fill();
    blob(c, 150, 88, 15, 11);
    c.fillStyle = '#f0e6d2';
    c.fill();
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#f0e6d2';
      c.fillRect(100 + i * 3, 128 + i * 20, 24, 7);
    }
    shape(c, [172, 74], [192, 74, 212, 78, 224, 84], [208, 88, 190, 90, 172, 88]);
    wash(c, '#3a3a40', 'rgba(0,0,0,.4)', 0.8, 2);
    eye(c, 152, 74, 5);
  });
  at(B.peckerFly, (c) => {
    shape(c, [18, 140], [60, 122, 120, 104, 176, 104], [206, 104, 220, 116, 218, 128], [200, 150, 140, 158, 100, 152], [66, 148, 40, 146, 18, 140]);
    wash(c, '#f0e6d2', 'rgba(110,90,60,.3)', 0.8, 3);
    shape(c, [18, 140], [60, 122, 120, 104, 176, 104], [194, 104, 208, 108, 214, 116], [160, 122, 90, 128, 18, 140]);
    wash(c, '#23232a', 'rgba(0,0,0,.4)', 0.7, 2);
    shape(c, [58, 146], [76, 142, 90, 144, 100, 152], [84, 154, 70, 150, 58, 146]);
    c.fillStyle = '#c93226';
    c.fill();
    shape(c, [216, 118], [232, 120, 244, 124, 250, 128], [240, 130, 226, 130, 216, 128]);
    c.fillStyle = '#3a3a40';
    c.fill();
    eye(c, 200, 116, 5);
  });
  at(B.peckerWing, (c) => {
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(140, 244);
      c.rotate(-0.75 + i * 0.16);
      const len = 210 - Math.abs(i - 3) * 14;
      shape(c, [-10, 0], [-17, -len * 0.5, -15, -len * 0.9, 0, -len], [15, -len * 0.9, 17, -len * 0.5, 10, 0]);
      wash(c, '#24242b', 'rgba(0,0,0,.4)', 0.6, 2);
      for (let k = 0; k < 4; k++) {
        c.fillStyle = '#f0e6d2';
        c.fillRect(-10, -len * (0.42 + k * 0.14), 20, 8);
      }
      c.restore();
    }
  });
  // Rondine riparia: dorso bruno, ventre chiaro, coda appena forcuta.
  at(B.swallow, (c) => {
    shape(c, [12, 118], [40, 122, 66, 116, 100, 108], [140, 98, 190, 96, 214, 108], [224, 112, 236, 116, 244, 122], [232, 128, 222, 130, 212, 134], [180, 152, 130, 152, 96, 140], [66, 138, 40, 142, 14, 150], [30, 138, 40, 132, 12, 118]);
    wash(c, '#f4eee0', 'rgba(110,90,60,.3)', 0.8, 3);
    shape(c, [12, 118], [40, 122, 66, 116, 100, 108], [140, 98, 190, 96, 214, 108], [224, 112, 236, 116, 244, 122], [190, 122, 120, 128, 60, 132], [36, 136, 28, 142, 14, 150], [30, 138, 40, 132, 12, 118]);
    wash(c, '#7b604a', 'rgba(50,25,5,.4)', 0.8, 2.4);
    shape(c, [240, 118], [247, 120, 251, 123, 254, 126], [248, 128, 244, 128, 240, 127]);
    c.fillStyle = INKY;
    c.fill();
    shape(c, [198, 110], [206, 122, 206, 132, 198, 140], [188, 132, 188, 120, 198, 110]);
    c.fillStyle = 'rgba(123,96,74,.75)';
    c.fill();
    eye(c, 222, 115, 5);
  });
  at(B.swallowWing, (c) => {
    shape(c, [150, 244], [120, 180, 86, 90, 26, 14], [90, 60, 160, 130, 196, 240]);
    wash(c, '#5f4937', 'rgba(35,15,0,.4)', 0.8, 3);
    c.strokeStyle = 'rgba(200,170,135,.4)';
    c.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(150 + i * 7, 236);
      c.quadraticCurveTo(130 + i * 6, 160 - i * 4, 62 + i * 13, 54 + i * 13);
      c.stroke();
    }
  });
  at(B.nest, (c, r) => {
    for (let i = 0; i < 130; i++) {
      const x = r.range(30, 226);
      const deep = 1 - ((x - 128) / 104) ** 2;
      const y = 150 + r.range(0, 1) * 62 * Math.max(0.15, deep);
      const a = r.gauss() * 0.35;
      c.beginPath();
      c.moveTo(x - 34 * Math.cos(a), y - 34 * Math.sin(a));
      c.lineTo(x + 34 * Math.cos(a), y + 34 * Math.sin(a));
      c.strokeStyle = r.pick(['#4b382a', '#6d5440', '#8d7155', '#362820']);
      c.lineWidth = r.range(3, 6);
      c.stroke();
    }
  });
}

function reptiles(at: At): void {
  // Viste dall'alto, muso in alto: la lucertola si gira come gli insetti.
  at(B.lizard, (c, r) => {
    for (const s of [1, -1]) {
      for (const [y, d] of [[104, -1], [166, 1]] as const) {
        c.beginPath();
        c.moveTo(128 + s * 14, y);
        c.quadraticCurveTo(128 + s * 44, y - 6, 128 + s * 50, y + d * 28);
        c.lineTo(128 + s * 66, y + d * 34);
        c.strokeStyle = '#5b5a34';
        c.lineWidth = 9;
        c.stroke();
      }
    }
    shape(c, [128, 26], [146, 30, 150, 56, 148, 74], [158, 100, 158, 160, 140, 196], [134, 204, 122, 204, 116, 196], [98, 160, 98, 100, 108, 74], [106, 56, 110, 30, 128, 26]);
    wash(c, '#8a9148', 'rgba(35,40,5,.4)', 0.85, 3);
    c.save();
    c.clip();
    for (let i = 0; i < 120; i++) {
      blob(c, 128 + (i % 2 ? 1 : -1) * r.range(10, 26), r.range(60, 200), r.range(3, 7), r.range(3, 6));
      c.fillStyle = r.pick(['rgba(50,45,20,.6)', 'rgba(205,205,120,.45)']);
      c.fill();
    }
    c.strokeStyle = 'rgba(90,75,40,.7)';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(128, 60);
    c.lineTo(128, 200);
    c.stroke();
    c.restore();
    for (const s of [1, -1]) eye(c, 128 + s * 13, 50, 4.5);
  });
  at(B.lizardTail, (c) => {
    shape(c, [114, 6], [112, 90, 150, 150, 122, 250], [160, 160, 146, 80, 142, 6]);
    wash(c, '#7f8344', 'rgba(35,40,5,.4)', 0.85, 3);
    c.strokeStyle = 'rgba(50,45,20,.45)';
    c.lineWidth = 4;
    for (let y = 18; y < 170; y += 13) {
      c.beginPath();
      c.moveTo(114 + y * 0.05, y);
      c.lineTo(142 + y * 0.03, y + 3);
      c.stroke();
    }
  });
  at(B.snake, (c) => {
    blob(c, 128, 128, 92, 92);
    wash(c, '#6f7a55', 'rgba(25,30,10,.45)', 0.6, 5);
    for (const s of [1, -1]) {
      blob(c, 128, 128 + s * 62, 34, 15);
      c.fillStyle = 'rgba(28,30,18,.75)';
      c.fill();
    }
  });
  at(B.snakeHead, (c) => {
    shape(c, [128, 24], [168, 34, 186, 90, 176, 140], [168, 200, 150, 232, 128, 236], [106, 232, 88, 200, 80, 140], [70, 90, 88, 34, 128, 24]);
    wash(c, '#66714d', 'rgba(25,30,10,.45)', 0.85, 4);
    // Il collare che le dà il nome.
    for (const s of [1, -1]) {
      blob(c, 128 + s * 28, 168, 22, 17, s * 0.5);
      c.fillStyle = '#e9cf5a';
      c.fill();
      blob(c, 128 + s * 27, 198, 21, 15, s * 0.4);
      c.fillStyle = '#20201a';
      c.fill();
      eye(c, 128 + s * 34, 84, 9, '#c9a43c');
    }
  });
}

function dead(at: At): void {
  at(B.log, (c, r) => {
    // Ceppaia spezzata a sinistra, tronco disteso.
    shape(c, [18, 420], [30, 380, 34, 330, 40, 268], [52, 296, 58, 262, 66, 286], [76, 250, 84, 296, 96, 272], [98, 330, 104, 384, 124, 420]);
    wash(c, '#7a624a', 'rgba(30,18,8,.4)', 0.85, 3);
    shape(c, [120, 372], [220, 336, 380, 336, 494, 352], [502, 372, 502, 396, 494, 410], [380, 420, 230, 424, 126, 424]);
    wash(c, '#7d654c', 'rgba(30,18,8,.45)', 0.85, 3);
    fur(c, r, 170, [120, 338, 500, 424], 0.03, 44, ['rgba(45,30,18,.5)', 'rgba(175,150,115,.4)'], 3);
    blob(c, 128, 398, 17, 27);
    wash(c, '#c9a878', 'rgba(80,50,20,.4)', 0.85, 3);
    c.strokeStyle = 'rgba(100,65,30,.6)';
    c.lineWidth = 2;
    blob(c, 128, 398, 9, 16);
    c.stroke();
    for (const [x, l, a] of [[260, 74, -1.1], [350, 96, -0.8], [430, 70, -0.6]] as const) {
      c.beginPath();
      c.moveTo(x, 350);
      c.lineTo(x + Math.cos(a) * l, 350 + Math.sin(a) * l);
      c.strokeStyle = '#6a533e';
      c.lineWidth = 10;
      c.stroke();
    }
  });
  at(B.moss, (c, r) => {
    for (let i = 0; i < 260; i++) {
      const x = 130 + r.next() * 360;
      leaf(c, x, 352 + r.gauss() * 12, r.range(10, 24), r.gauss() * 0.9, 7, r.pick(['#6b8a3e', '#7f9c49', '#567535']));
    }
    for (const x of [180, 214, 330, 372, 420]) {
      blob(c, x, 384 + r.range(-8, 8), 19, 8);
      wash(c, '#d59a55', 'rgba(110,55,10,.35)', 0.8, 2.4);
      blob(c, x + 6, 397, 14, 6);
      wash(c, '#e8c08a', 'rgba(110,55,10,.3)', 0.8, 2);
    }
  });
}

export function drawBeasts(at: At): void {
  deer(at);
  wolf(at);
  bear(at);
  birds(at);
  reptiles(at);
  dead(at);
}
