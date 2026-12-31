/**
 * Chi si arrampica cammina su una parete che sale. Per le zampe il tronco è la continuazione del prato: il corpo si muove su un piano
 * disteso, dove «avanti» è prima verso l'albero e poi su per la corteccia, e alla fine quel piano si piega ad angolo retto.
 */

/** Dove passa il tronco alla quota di chi sale, e quanto è grosso. */
export interface Fusto {
  x: number;
  y: number;
  r: number;
}
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export class Scalata {
  /** Da che parte del tronco sta, in radianti del mondo. */
  g: number;
  /** Dove si disegna. */
  x: number;
  y: number;
  /** La posizione e il verso sul piano disteso, in unità di mondo. */
  vx: number;
  vy: number;
  dir: number;
  /** Quanto è piegato il piano: zero sul prato, un angolo retto sul tronco. */
  beta = 0;
  /** Dal piano disteso al mondo, per righe, con y a nord come nei corpi. */
  readonly piega = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  /** Quanta corteccia ha percorso in questo fotogramma. */
  passo = 0;
  private r = 1;
  private s = 0;
  private v = 0;
  private ex = 0;
  private ey = 0;
  private fermo = 0;
  private readonly g0: number;
  private readonly da: [number, number];

  /** Comincia da dove si trova (x, y): se è già in alto (`su`) compare al suo posto, altrimenti ci arriva da lì. */
  constructor(readonly tree: number, f: Fusto, x: number, y: number, private readonly raggio: number, meta: number, su: boolean) {
    this.g = this.g0 = su ? meta : Math.atan2(y - f.y, x - f.x);
    const via = f.r + raggio;
    const [fx, fy] = [f.x + Math.cos(this.g) * via, f.y + Math.sin(this.g) * via];
    if (!su) [this.ex, this.ey] = [x - fx, y - fy];
    this.da = [fx + this.ex, fy + this.ey];
    [this.x, this.y] = [this.vx, this.vy] = this.da;
    this.dir = this.g0 + Math.PI;
    if (su) this.fermo = 9;
  }

  /** `z` è la quota sul prato; `meta` il lato del tronco dove vuole arrivare; `estro` cambia ogni tanto: chi si ferma a volte si gira a testa in giù. */
  avanza(f: Fusto, z: number, meta: number, estro: number, dt: number): void {
    const { raggio: l } = this;
    // Ai piedi dell'albero il prato e la corteccia si raccordano con un quarto di cerchio.
    this.beta = z < l ? Math.acos(1 - Math.max(0, z) / l) : Math.PI / 2;
    const s = z < l ? l * this.beta : (l * Math.PI) / 2 + z - l;
    const ds = s - this.s;
    this.s = s;
    // Il tronco disegnato ha sette o otto facce: tra uno spigolo e l'altro è un po' più sottile.
    this.r = Math.max(0.2, f.r * 0.94);
    // Mentre sale o scende gira attorno al tronco, mai di scatto.
    const largo = Math.abs(ds) * 0.7;
    const dv = this.beta > 0.8 ? Math.max(-largo, Math.min(largo, wrap(meta - this.g) * this.r)) : 0;
    this.v += dv;
    this.passo = Math.hypot(ds, dv);
    this.g += dv / this.r;
    const k = Math.exp(-dt * 7);
    this.ex *= k;
    this.ey *= k;
    const [c, n] = [Math.cos(this.g0), Math.sin(this.g0)];
    if (Math.abs(ds) > dt * 0.3) {
      this.dir = Math.atan2(-n * ds + c * dv, -c * ds - n * dv);
      this.fermo = 0;
    } else if ((this.fermo += dt) > 2.5) this.dir = this.g0 + (estro > 0.35 ? 0 : Math.PI);
    this.vx = this.da[0] - c * s - n * this.v;
    this.vy = this.da[1] - n * s + c * this.v;
    const [cg, sg] = [Math.cos(this.g), Math.sin(this.g)];
    const via = this.r + l * (1 - Math.sin(this.beta));
    this.x = f.x + cg * via + this.ex;
    this.y = f.y + sg * via + this.ey;

    const [cb, sb] = [Math.cos(this.beta), Math.sin(this.beta)];
    const [I0, T0, I, T] = [[-c, n], [-n, -c], [-cg, sg], [-sg, -cg]];
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) this.piega[i * 3 + j] = cb * I[i] * I0[j] + T[i] * T0[j];
      this.piega[i * 3 + 2] = -sb * I[i];
      this.piega[6 + i] = sb * I0[i];
    }
    this.piega[8] = cb;
  }

  /** Quanto la corteccia si allontana dal piano in un punto del piano disteso: il tronco è tondo, e le zampe lo abbracciano. */
  corteccia(px: number, py: number): number {
    const q = Math.min(this.r * 0.9, Math.abs((py - this.vy) * Math.cos(this.g0) - (px - this.vx) * Math.sin(this.g0)));
    return (Math.sqrt(this.r * this.r - q * q) - this.r) * Math.sin(this.beta);
  }
  /** Di quanto ha girato attorno al tronco da quando ci è salito. */
  get girato(): number {
    return this.g - this.g0;
  }
}
