import { dist, type Animal } from '../sim/world.ts';

type Schermo = (x: number, y: number, z?: number) => [number, number];
const FUORI = -1e4;

/**
 * Le strade di chi vola, disegnate nell'aria: ognuna sale, plana o cade come l'ha immaginata, con un filo a piombo che fa leggere la
 * quota e l'ombra del percorso per terra. Attorno alla preda, un cerchio largo quanto può sbagliare.
 */
export function immaginaInVolo(g: CanvasRenderingContext2D, a: Animal, punto: Schermo, da: [number, number]): void {
  const c = a.cervello!;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const i of [...c.idee].reverse()) {
    if (!i.via || i.via.length < 2) continue;
    const scelta = i.nome === c.scelta?.nome;
    // La strada era stata pensata da dov'era un momento fa: si comincia da dov'è adesso, dal punto più vicino.
    let primo = 0;
    if (scelta) for (let k = 1; k < i.via.length; k++) if (dist(i.via[k][0] - a.x, i.via[k][1] - a.y) < dist(i.via[primo][0] - a.x, i.via[primo][1] - a.y)) primo = k;
    const resto = i.via.slice(primo + 1);
    const aria = [da, ...resto.map(([x, y, z]) => punto(x, y, z))];
    const terra = [punto(a.x, a.y), ...resto.map(([x, y]) => punto(x, y))];
    if (aria.length < 2 || [...aria, ...terra].some((q) => q[0] < FUORI)) continue;
    const linea = (p: [number, number][]): void => {
      g.beginPath();
      g.moveTo(...p[0]);
      for (let k = 1; k < p.length - 1; k++) g.quadraticCurveTo(...p[k], (p[k][0] + p[k + 1][0]) / 2, (p[k][1] + p[k + 1][1]) / 2);
      g.lineTo(...p[p.length - 1]);
      g.stroke();
    };
    g.setLineDash(scelta ? [] : [3, 8]);
    g.strokeStyle = scelta ? '#a8321c' : '#f3ead6';
    g.globalAlpha = scelta ? 0.92 : 0.45;
    g.lineWidth = scelta ? 2.5 + 2.5 * i.passo : 1.5;
    linea(aria);
    if (!scelta) continue;
    const [u, v] = aria.slice(-2);
    const d = Math.atan2(v[1] - u[1], v[0] - u[0]);
    g.beginPath();
    g.moveTo(v[0] - 11 * Math.cos(d - 0.5), v[1] - 11 * Math.sin(d - 0.5));
    g.lineTo(...v);
    g.lineTo(v[0] - 11 * Math.cos(d + 0.5), v[1] - 11 * Math.sin(d + 0.5));
    g.stroke();
    g.globalAlpha = 0.3;
    g.strokeStyle = '#33271d';
    g.lineWidth = 2;
    linea(terra);
    g.lineWidth = 1;
    for (let k = 0; k < aria.length; k += 3) {
      g.beginPath();
      g.moveTo(...aria[k]);
      g.lineTo(...terra[k]);
      g.stroke();
    }
  }
  const t = c.traccia;
  if (t) {
    // Il cerchio è grande quanto la sua incertezza, misurata sul prato: chi va a orecchio non vede un punto.
    const r = Math.max(2.2, t.raggio ?? 2.2 + 12 * (1 - t.sicuro));
    const giro = Array.from({ length: 25 }, (_, k) => punto(t.x + Math.cos((k / 24) * 2 * Math.PI) * r, t.y + Math.sin((k / 24) * 2 * Math.PI) * r));
    if (!giro.some((q) => q[0] < FUORI)) {
      g.globalAlpha = 0.4 + 0.5 * t.sicuro;
      g.strokeStyle = '#d9a520';
      g.lineWidth = 2.5;
      g.setLineDash(t.raggio ? [6, 7] : []);
      g.beginPath();
      giro.forEach((q, k) => (k ? g.lineTo(...q) : g.moveTo(...q)));
      g.stroke();
    }
  }
  g.restore();
}
