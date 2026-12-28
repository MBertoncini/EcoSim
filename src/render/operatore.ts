import type { Animal } from '../sim/world.ts';

/** Angolo tra il verso dell'animale e quello dello sguardo: di tre quarti, dal davanti. */
const TRE_QUARTI = 1.95;
/** Dopo che chi guarda ha girato la telecamera da sé, per un po' non la si tocca. */
const RISPETTO = 25;
const calmo = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * L'operatore: quando si segue un animale gli gira attorno piano, così lo si vede di fianco o di fronte e non di spalle.
 * Non insegue ogni svolta: si muove solo se l'inquadratura resta brutta per un po', e si ferma quando è buona.
 */
export class Operatore {
  private chi = 0;
  private da = 0;
  private mano = -99;
  private vx = 0;
  private vy = 0;
  private male = 0;
  private meta: number | null = null;

  /** Chi guarda ha preso in mano la telecamera. */
  tocca(ora: number): void {
    this.mano = ora;
    this.meta = null;
  }

  segui(a: Animal | undefined, goal: { giro: number }, ora: number, dt: number): void {
    if (!a) {
      this.chi = 0;
      return;
    }
    if (a.id !== this.chi) {
      this.chi = a.id;
      this.da = ora;
      this.vx = Math.cos(a.dir);
      this.vy = Math.sin(a.dir);
      this.male = 9;
      this.meta = null;
    }
    if (ora - this.mano < RISPETTO || calmo?.matches) return;
    // Il verso medio degli ultimi secondi: chi zigzaga non fa girare la testa a chi guarda.
    const e = 1 - Math.exp(-dt / 2.2);
    this.vx += (Math.cos(a.dir) - this.vx) * e;
    this.vy += (Math.sin(a.dir) - this.vy) * e;
    const verso = Math.atan2(this.vy, this.vx);
    const vista = (g: number): number => giro(verso - Math.atan2(-Math.cos(g), Math.sin(g)));
    const ora1 = Math.abs(vista(goal.giro));
    this.male = ora1 < 0.95 ? this.male + dt : Math.max(0, this.male - dt * 2);
    if (this.meta === null && this.male > 2.5) {
      this.male = 0;
      // Tra i due fianchi quello più vicino a dove si è già.
      const base = verso + Math.PI / 2;
      const [p, q] = [TRE_QUARTI, -TRE_QUARTI].map((d) => goal.giro + giro(base - d - goal.giro));
      this.meta = Math.abs(p - goal.giro) < Math.abs(q - goal.giro) ? p : q;
    }
    if (this.meta === null) return;
    const manca = this.meta - goal.giro;
    // All'inizio, mentre ci si avvicina, il giro è svelto; dopo è una carrellata lenta.
    const passo = (ora - this.da < 2 ? 1.6 : 0.4) * dt;
    if (Math.abs(manca) <= passo) {
      goal.giro = this.meta;
      this.meta = null;
    } else goal.giro += Math.sign(manca) * passo;
  }
}
