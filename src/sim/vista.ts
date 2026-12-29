import { VERT, SIZE, type Beast } from './species.ts';
import { CREEP, HIDING, STILL } from './paura.ts';
import { trunk } from './ostacoli.ts';
import { Massi } from './massi.ts';
import { CELL, GH, GW, dist, type Animal, type World } from './world.ts';

/**
 * Chi vede chi. Dagli occhi di uno al corpo dell'altro si tira una linea vera, sul terreno vero: la fermano i dossi,
 * i tronchi, i massi, i cespugli, l'erba più alta di chi ci cammina dentro. Buio, pioggia e nebbia l'accorciano.
 * Sono gli stessi ostacoli che vede chi guarda il prato: mettendosi al posto del lupo si vede quello che vede lui.
 */

/** Fin dove si distingue un capriolo in movimento, di giorno e senza ostacoli, in unità di mondo. */
const LONTANO: Partial<Record<Beast, number>> = {
  lupo: 400, volpe: 260, orso: 230, capriolo: 330, camoscio: 430, lepre: 250, marmotta: 320, cinghiale: 130, scoiattolo: 140, topo: 50, riccio: 40, aquila: 620, cicogna: 260, corvo: 320, lucertola: 40, biscia: 40, vipera: 40,
};
/** Altezza degli occhi, che è anche quella del corpo da vedere. */
const ALTI: Partial<Record<Beast, number>> = {
  lupo: 5.2, volpe: 3.1, orso: 7.2, capriolo: 6.6, camoscio: 6.2, lepre: 2.5, marmotta: 2.4, cinghiale: 4.6, scoiattolo: 1.5, topo: 0.8, riccio: 1.3, lucertola: 0.4, biscia: 0.4, vipera: 0.4, cicogna: 7, corvo: 2.4, aquila: 4,
};
/** Oltre quest'angolo dal muso non si vede: chi caccia guarda avanti, chi è preda quasi tutto intorno. */
const DIETRO = { caccia: 2.25, preda: 2.9 };
const CACCIA = new Set<Beast>(['lupo', 'volpe', 'orso', 'aquila', 'allocco']);
/** A questa distanza non servono gli occhi: bastano le orecchie e il naso. */
const ACCANTO = 9;
/** Quanta parte del corpo deve spuntare perché si noti chi c'è: di chi striscia un orecchio non basta. */
const SPUNTA = 0.04;
const SPUNTA_BASSO = 0.14;
/** Fin dove si vede nella nebbia più fitta. */
const FITTA = 55;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
/** Quanto sono alti da terra gli occhi di un animale. */
export const occhi = (a: Animal): number => (a.kind in VERT ? alto(a) : 0.35);
/** Quanto è largo ciò che ha davanti, in gradi: chi caccia guarda più stretto. */
export const campo = (a: Animal): number => (CACCIA.has(a.kind as Beast) ? 72 : 88);
const alto = (a: Animal): number => (ALTI[a.kind as Beast] ?? 1.5) * a.genes.size * (young(a) ? 0.6 : 1);
/** Quanto sporge da terra il corpo da vedere: chi striscia tiene la pancia bassa. */
const sagoma = (b: Animal): number => alto(b) * (b.state === CREEP ? 0.55 : 1);
const young = (a: Animal): boolean => a.age < (VERT[a.kind as Beast]?.adult ?? 0) * 0.5;

/** Fin dove si vede con questa nebbia, 0..1. Vale per gli animali e per chi disegna. */
export const chiaro = (nebbia: number): number => (nebbia < 0.02 ? Infinity : FITTA / nebbia ** 1.7);

export class Vista {
  private readonly w: World;
  private readonly massi: Massi;

  constructor(w: World) {
    this.w = w;
    this.massi = w.massi;
  }

  /** Fin dove `a` distinguerebbe `b`, se in mezzo non ci fosse niente. */
  portata(a: Animal, b: Animal): number {
    const { w } = this;
    const v = VERT[a.kind as Beast];
    const buio = 1 - w.light;
    let r = (LONTANO[a.kind as Beast] ?? v.sight * 2) * a.genes.sense;
    r *= clamp((SIZE[b.kind as Beast] ?? 1.5) / 12, 0.12, 1.3) * (young(b) ? 0.65 : 1);
    // È il movimento a tradire: chi sta fermo si confonde, chi si acquatta quasi sparisce.
    r *= b.state === STILL || b.state === HIDING ? 0.35 : b.state === 'fugge' ? 1.2 : b.state === CREEP ? 0.7 : b.moving ? 1 : 0.65;
    r *= 1 - (v.night ? 0.35 : 0.7) * buio;
    if (w.rain > 0) r *= 0.75;
    r *= 1 + 0.25 * w.snowAt(b.x, b.y);
    // La nebbia ristagna in basso: dai monti si guarda sopra.
    const quota = Math.max(0, w.rilievo.sopra(a.x, a.y));
    return Math.min(r, chiaro(w.nebbia * Math.exp(-quota * 0.006)));
  }

  /** Chi si vede da qui, dal più vicino. */
  intorno(a: Animal, nascosto: (b: Animal) => boolean): Animal[] {
    if (!(a.kind in VERT)) return [];
    const via = (b: Animal): number => dist(b.x - a.x, b.y - a.y);
    return this.w.animals.filter((b) => b !== a && b.kind in VERT && !b.dead && !b.gone && !nascosto(b) && via(b) < 700 && this.vede(a, b)).sort((p, q) => via(p) - via(q));
  }

  vede(a: Animal, b: Animal): boolean {
    const d = dist(b.x - a.x, b.y - a.y);
    if (d < ACCANTO && Math.abs(a.z - b.z) < 6) return b.state !== STILL && b.state !== HIDING ? true : d < 4 || this.scoperto(a, b, d) > 0.3;
    const r = this.portata(a, b);
    if (d > r) return false;
    if (a.moving && d > 16) {
      const giro = Math.atan2(b.y - a.y, b.x - a.x) - a.dir;
      if (Math.abs(giro - 2 * Math.PI * Math.round(giro / (2 * Math.PI))) > (CACCIA.has(a.kind as Beast) ? DIETRO.caccia : DIETRO.preda)) return false;
    }
    const f = this.scoperto(a, b, d);
    return f > (b.state === CREEP ? SPUNTA_BASSO : SPUNTA) && d < r * Math.sqrt(f);
  }

  /** Quanta parte di `b` resta visibile dagli occhi di `a`: 0 è nascosto, 1 è allo scoperto. */
  scoperto(a: Animal, b: Animal, d = dist(b.x - a.x, b.y - a.y)): number {
    if (d < 0.5) return 1;
    const { w } = this;
    const { pelo } = w.rilievo;
    const { shade, pond, baseMoist } = w;
    const { arid, rock } = w.terra;
    const { brush } = w.frutti;
    const { paura } = w;
    const z0 = w.rilievo.sopra(a.x, a.y) + a.z + alto(a);
    const z1 = w.rilievo.sopra(b.x, b.y) + b.z + sagoma(b) * 0.75;
    const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
    const n = Math.min(130, Math.ceil(d / 3.5));
    const passo = d / n;
    let denso = 0;
    let zona = -1;
    let erba = 0;
    for (let i = 1; i < n; i++) {
      const s = i * passo;
      const [x, y] = [a.x + ux * s, a.y + uy * s];
      const k = clamp(Math.floor(y / CELL), 0, GH - 1) * GW + clamp(Math.floor(x / CELL), 0, GW - 1);
      const su = z0 + ((z1 - z0) * s) / d - pelo[k];
      // Un dosso chiude tutto.
      if (su < -0.9) return 0;
      if (su > 46) continue;
      const ombra = shade[k];
      // Tra i fusti ci sono rami bassi e felci; più su, le chiome.
      if (ombra > 0.05) denso += passo * ombra * (su < 9 ? 0.011 : 0.045);
      if (su > 6) continue;
      if (brush[k] > 0.1) denso += passo * brush[k] * 0.22 * Math.min(1, (6 - su) / 2);
      if (pond[k] > 0.95 && pond[k] < 1.15 && su < 4) denso += passo * 0.04;
      if (su < 3) {
        const q = paura.zone(x, y);
        if (q !== zona) {
          zona = q;
          erba = 3 * paura.grass[q] * clamp(baseMoist[k] * 1.6, 0, 1) * (1 - Math.max(arid[k], rock[k])) * (1 - w.snowAt(x, y));
        }
        if (su < erba) denso += passo * 0.05 * (1 - Math.max(0, su) / erba);
      }
      if (denso > 3.5) return 0;
    }
    let resta = Math.exp(-denso);
    // Tronchi e massi fanno ombra: più sono vicini a chi guarda, più ne coprono.
    const mezzo = (SIZE[b.kind as Beast] ?? 1.5) * 0.28;
    const copre = (x: number, y: number, r: number): number => {
      const s = (x - a.x) * ux + (y - a.y) * uy;
      if (s < 3 || s > d - 0.4) return 0;
      const p = (y - a.y) * ux - (x - a.x) * uy;
      const f = d / s;
      return Math.max(0, Math.min(mezzo, (p + r) * f) - Math.max(-mezzo, (p - r) * f)) / (2 * mezzo);
    };
    for (let da = 0; da < d && resta > 0.04; da += 60) {
      const m = Math.min(30, (d - da) / 2);
      const [cx, cy] = [a.x + ux * (da + m), a.y + uy * (da + m)];
      const mio = (x: number, y: number): boolean => {
        const s = (x - a.x) * ux + (y - a.y) * uy;
        return s >= da && s < da + 60;
      };
      w.treesNear(cx, cy, m + 7, (t) => {
        // L'abete ha i rami fino a terra, il ginepro è un cespuglio.
        const r = t.state === 'vivo' && t.sp > 1 ? (t.sp === 2 ? 3.4 : 4.2) * t.s : trunk(t);
        if (r > 0 && mio(t.x, t.y)) resta *= 1 - copre(t.x, t.y, r);
      });
      this.massi.vicini(cx, cy, m + 5, (o) => {
        if (!mio(o.x, o.y)) return;
        const s = (o.x - a.x) * ux + (o.y - a.y) * uy;
        if (z0 + ((z1 - z0) * s) / d < o.z + o.s * o.piatto) resta *= 1 - copre(o.x, o.y, o.s * 0.85);
      });
    }
    return resta;
  }
}
