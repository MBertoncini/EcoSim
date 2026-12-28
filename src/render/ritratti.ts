/** Chi va ritratto: una specie, da cucciolo o da adulta, con la sua tinta se ne ha una. */
export interface Posa {
  kind: string;
  young: boolean;
  hue: number;
}
export const chiave = (p: Posa): string => `${p.kind}${p.young ? '-piccolo' : ''}${p.kind === 'farfalla' ? p.hue.toFixed(1) : ''}`;

/** I colori pronti, e il riquadro in cui sta l'animale. */
export interface Quadretto {
  dati: Uint8ClampedArray<ArrayBuffer>;
  lato: number;
  x: number;
  y: number;
  s: number;
}

/**
 * Dai colori della scheda grafica a un quadretto: gli stessi toni del prato, e una passata di pennello.
 * `px` è premoltiplicato, con la prima riga in basso.
 */
export function quadretto(px: Uint8Array, lato: number): Quadretto {
  const n = lato * lato;
  const c = new Float32Array(n * 4);
  let [x0, y0, x1, y1] = [lato, lato, 0, 0];
  for (let y = 0; y < lato; y++) for (let x = 0; x < lato; x++) {
    const o = ((lato - 1 - y) * lato + x) * 4;
    const q = (y * lato + x) * 4;
    const a = px[o + 3] / 255;
    c[q + 3] = a;
    if (a < 0.02) continue;
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    for (let i = 0; i < 3; i++) {
      const v = (px[o + i] / 255) * 0.95;
      c[q + i] = Math.pow(Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)), 1 / 2.2) * a;
    }
  }
  const dati = new Uint8ClampedArray(n * 4);
  // Ogni punto prende il colore del quadrante più uniforme che ha intorno.
  const R = 3;
  for (let y = 0; y < lato; y++) for (let x = 0; x < lato; x++) {
    const q = (y * lato + x) * 4;
    if (c[q + 3] < 0.01) continue;
    let meglio = Infinity;
    let [r, v, b] = [0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const [sx, sy] = [k & 1 ? 0 : -R, k & 2 ? 0 : -R];
      let [p, mr, mg, mb, m2] = [0, 0, 0, 0, 0];
      for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) {
        const [u, w] = [x + sx + i, y + sy + j];
        if (u < 0 || w < 0 || u >= lato || w >= lato) continue;
        const o = (w * lato + u) * 4;
        const a = c[o + 3];
        if (a < 0.4) continue;
        p += a;
        mr += c[o];
        mg += c[o + 1];
        mb += c[o + 2];
        m2 += (c[o] ** 2 + c[o + 1] ** 2 + c[o + 2] ** 2) / a;
      }
      if (p < 2) continue;
      const vario = m2 / p - (mr / p) ** 2 - (mg / p) ** 2 - (mb / p) ** 2;
      if (vario < meglio) {
        meglio = vario;
        [r, v, b] = [mr / p, mg / p, mb / p];
      }
    }
    if (meglio === Infinity) [r, v, b] = [c[q] / c[q + 3], c[q + 1] / c[q + 3], c[q + 2] / c[q + 3]];
    dati[q] = r * 255;
    dati[q + 1] = v * 255;
    dati[q + 2] = b * 255;
    dati[q + 3] = c[q + 3] * 255;
  }
  // Ritagliato attorno a chi c'è, con un po' d'aria.
  const s = Math.max(8, Math.max(x1 - x0, y1 - y0) * 1.06);
  return { dati, lato, x: (x0 + x1) / 2 - s / 2, y: (y0 + y1) / 2 - s / 2, s };
}

/** Il quadretto su una tela, della misura che serve all'interfaccia. */
export function incornicia(q: Quadretto): HTMLCanvasElement {
  const tela = document.createElement('canvas');
  tela.width = tela.height = q.lato;
  tela.getContext('2d')!.putImageData(new ImageData(q.dati, q.lato, q.lato), 0, 0);
  const fuori = document.createElement('canvas');
  fuori.width = fuori.height = 220;
  const f = fuori.getContext('2d')!;
  f.imageSmoothingQuality = 'high';
  f.drawImage(tela, q.x, q.y, q.s, q.s, 0, 0, 220, 220);
  return fuori;
}
