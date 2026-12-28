import type { Animal, World } from './world.ts';

/** Quanto gira al secondo, in radianti: due metri d'ali non fanno curve strette. */
const VIRA = 1.1;
/** Salita e discesa massime, e discesa in picchiata, in unità al secondo. */
const SALE = 5;
const SCENDE = 7;
const CADE = 24;

const entro = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/**
 * Il volo dell'aquila: vira larga invece di puntare dritto, sale e scende con calma, rallenta prima di posarsi
 * e in picchiata scivola lungo una linea obliqua fino alla preda. Restituisce quanto manca alla meta, come `go`.
 */
export function volaAquila(w: World, a: Animal, x: number, y: number, z: number, speed: number, dt: number, W: number, H: number): number {
  const d = Math.hypot(x - a.x, y - a.y);
  const caccia = a.state === 'scende in picchiata';
  let v = speed * a.genes.speed;
  if (a.ill) v *= w.salute.vigor(a);
  // Chi si posa arriva piano: è allora che apre ali e coda.
  if (!caccia && z < 14) v *= entro(0.35 + d / 24, 0.35, 1);
  // La preda sta sei unità sotto la quota chiesta da lontano: si scende in obliquo, senza mai risalire.
  const { rilievo } = w;
  const alta = !caccia && z >= 14;
  const suolo = rilievo.sopra(a.x, a.y);
  // In quota guarda avanti: se il pendio sale comincia ad alzarsi prima.
  const davanti = alta ? Math.max(0, rilievo.sopra(entro(a.x + Math.cos(a.dir) * 16, 5, W - 5), entro(a.y + Math.sin(a.dir) * 16, 5, H - 5)) - suolo) : 0;
  const meta = caccia ? Math.min(a.z, z - (d > 8 ? 5.6 : 0) + d * 0.75) : z + davanti;
  a.z += entro((meta - a.z) * (d < 2 ? 0.3 : alta ? 0.05 : 0.12), -(caccia ? CADE : SCENDE) * dt, SALE * dt);
  if (d < 0.02) return d;
  const passo = Math.min(v * dt, d);
  const voglia = Math.atan2(y - a.y, x - a.x);
  const giro = Math.atan2(Math.sin(voglia - a.dir), Math.cos(voglia - a.dir));
  // Vicino alla meta stringe la curva, altrimenti le girerebbe intorno per sempre.
  const svolta = Math.max(caccia ? VIRA * 2 : VIRA, (2.6 * v) / d) * dt;
  a.dir += entro(giro * 0.35, -svolta, svolta);
  const dir = passo === d ? voglia : a.dir;
  a.x = entro(a.x + Math.cos(dir) * passo, 5, W - 5);
  a.y = entro(a.y + Math.sin(dir) * passo, 5, H - 5);
  // La quota è misurata dal suolo: senza questo ricalcherebbe ogni cresta come se ci camminasse sopra.
  if (alta) a.z = entro(a.z - (rilievo.sopra(a.x, a.y) - suolo), Math.min(a.z, 9), 60);
  a.moving = true;
  return Math.hypot(x - a.x, y - a.y);
}
