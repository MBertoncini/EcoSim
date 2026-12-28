import type { Beast } from './species.ts';
import type { Animal, World } from './world.ts';

/**
 * La fisica di chi cammina: si parte e ci si ferma in un certo tempo, in corsa non si gira sul posto,
 * in salita si rallenta e oltre una certa pendenza si taglia di traverso o si scivola.
 */
interface Gamba {
  /** Pendenza che sa affrontare di petto: 1 vuol dire 45 gradi. */
  piede: number;
  /** Quanto in fretta prende velocità, in unità al secondo per secondo. Frena il doppio più in fretta. */
  scatto: number;
  /** Tenuta in curva: più è alta, più stretto gira in corsa. */
  presa: number;
}
export const GAMBE: Partial<Record<Beast, Gamba>> = {
  topo: { piede: 1.8, scatto: 42, presa: 70 },
  scoiattolo: { piede: 2.4, scatto: 42, presa: 70 },
  riccio: { piede: 1, scatto: 14, presa: 30 },
  lepre: { piede: 1.2, scatto: 38, presa: 72 },
  marmotta: { piede: 2, scatto: 28, presa: 42 },
  volpe: { piede: 1.4, scatto: 34, presa: 56 },
  capriolo: { piede: 1.2, scatto: 32, presa: 48 },
  camoscio: { piede: 2.1, scatto: 34, presa: 60 },
  lupo: { piede: 1.2, scatto: 28, presa: 44 },
  cinghiale: { piede: 1, scatto: 22, presa: 32 },
  orso: { piede: 1.2, scatto: 16, presa: 26 },
};

const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Fin dove si guarda per scegliere dove mettere i piedi. */
const AVANTI = 5;
const LATI = [0.4, 0.8, 1.2];
/** Chi vive in alto conosce i passaggi: gira più largo pur di non attraversare una parete. */
const LARGHI: Partial<Record<Beast, number[]>> = { camoscio: [0.4, 0.8, 1.2, 1.7], marmotta: [0.4, 0.8, 1.2, 1.5] };

/** Quanto rende un passo su una pendenza, rispetto al piano: la salita pesa, una discesa dolce aiuta, una ripida fa frenare. */
export function resa(piede: number, sale: number): number {
  const s = sale / piede;
  if (s >= 0) return Math.max(0.3, 1 / (1 + 0.85 * s + 0.35 * s * s));
  return s > -0.3 ? 1 - 0.2 * s : Math.max(0.45, 1.06 + 0.6 * (s + 0.3));
}

/** Se davanti è troppo ripido si piega verso il lato meno faticoso: visti dall'alto, i tornanti di un sentiero. */
function traverso(w: World, a: Animal, g: Gamba, verso: number): number {
  const { rilievo } = w;
  const qui = rilievo.z(a.x, a.y);
  const larghi = LARGHI[a.kind as Beast];
  const fatica = (h: number): number => {
    const [x, y] = [a.x + Math.cos(h) * AVANTI, a.y + Math.sin(h) * AVANTI];
    const s = (rilievo.z(x, y) - qui) / AVANTI / g.piede;
    // Una parete non si percorre nemmeno di traverso, se intorno c'è un passaggio.
    const parete = Math.min(larghi ? 1.6 : 0.8, Math.max(0, w.steep(x, y) - g.piede * 0.7));
    return parete * 1.5 + (s > 0.7 ? (s - 0.7) * 2 : s < -0.9 ? (-0.9 - s) * 2 : 0);
  };
  let meno = fatica(verso);
  if (!meno) return verso;
  let scelto = verso;
  for (const l of larghi ?? LATI) for (const segno of [1, -1]) {
    const h = verso + l * segno;
    // Si continua dal lato in cui si sta già andando, altrimenti si tremerebbe sul posto.
    const c = fatica(h) + l * 0.35 + Math.abs(giro(h - a.dir)) * 0.12;
    if (c >= meno) continue;
    meno = c;
    scelto = h;
  }
  return scelto;
}

/**
 * Dove punta e quanta strada fa in questo passo chi vuole andare verso `verso` a velocità `voluta`, con la meta a distanza `d`.
 * Aggiorna `a.vel`.
 */
export function falcata(w: World, a: Animal & { kind: Beast }, verso: number, voluta: number, d: number, dt: number): [number, number] {
  const g = GAMBE[a.kind]!;
  // Quando il gelo è già arrivato, chi è ancora fuori tira dritto verso la tana.
  const tardi = a.kind === 'marmotta' && w.yearPhase > 0.74 && w.yearPhase < 0.98;
  let h = d > 6 && !tardi ? traverso(w, a, g, verso) : verso;
  // In corsa il corpo tira dritto: si gira tanto meno quanto più si va forte.
  const storto = giro(h - a.dir);
  const angolo = Math.abs(storto);
  // Per arrivare alla meta senza girarle attorno la curva deve starci: altrimenti prima si frena.
  const raggio = d / (2 * Math.max(0.05, angolo > Math.PI / 2 ? 1 : Math.sin(angolo)));
  let v = Math.min(voluta, Math.sqrt(g.presa * raggio) + 0.5);
  if (angolo > 1.2) v = Math.min(v, voluta * 0.3 + 1);
  const svolta = (g.presa / Math.max(7, a.vel)) * dt;
  if (angolo > svolta) h = a.dir + Math.sign(storto) * svolta;

  const [x, y] = [a.x + Math.cos(h) * 2, a.y + Math.sin(h) * 2];
  const sale = (w.rilievo.z(x, y) - w.rilievo.z(a.x, a.y)) / 2;
  v *= resa(g.piede, sale);
  // Correre in salita toglie il fiato.
  if (sale > 0.1 && a.vel > 7) a.breath = Math.max(0, a.breath - (dt * Math.min(1, sale / g.piede)) / 14);
  a.vel = v > a.vel ? Math.min(v, a.vel + g.scatto * dt) : Math.max(v, a.vel - g.scatto * 2 * dt);
  return [h, Math.min(a.vel * dt, d)];
}

/** Dove è più ripido di quanto il piede tenga, il terreno porta giù. */
export function scivola(w: World, a: Animal & { kind: Beast }, dt: number): [number, number] | null {
  const [gx, gy] = w.rilievo.pendio(a.x, a.y);
  const ripido = Math.hypot(gx, gy);
  // Sul bagnato e sulla neve si tiene meno.
  const tiene = GAMBE[a.kind]!.piede * 1.5 * (1 - 0.3 * Math.max(w.rain > 0 ? 0.4 : 0, w.snowAt(a.x, a.y)));
  if (ripido <= tiene) return null;
  // Di traverso si avanza di un terzo del passo: scivolando meno di così, chi arranca arriva comunque.
  const giu = Math.min(1.6, a.vel * 0.2, (ripido - tiene) * 1.2) * dt;
  return [(-gx / ripido) * giu, (-gy / ripido) * giu];
}
