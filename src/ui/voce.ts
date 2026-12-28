/** Una frase di chi racconta, con chi andare a vedere. */
export interface Frase {
  text: string;
  /** Nome o titolo, sopra la frase. */
  capo?: string;
  vai?: () => void;
  /** Le frasi pesanti scavalcano quelle leggere. */
  peso?: number;
}

/** La voce che racconta: poche frasi per volta, il tempo di leggerle, in basso al centro. */
export class Voce {
  readonly box = document.createElement('button');
  private coda: Frase[] = [];
  private fino = 0;
  private corrente: Frase | null = null;
  private capo = document.createElement('b');
  private testo = document.createElement('span');

  constructor() {
    this.box.className = 'foglio voce-narrante';
    this.box.hidden = true;
    this.box.setAttribute('aria-live', 'polite');
    this.box.append(this.capo, this.testo);
    this.box.onclick = () => this.corrente?.vai?.();
  }
  dice(f: Frase): void {
    if (this.corrente?.text === f.text || this.coda.some((o) => o.text === f.text)) return;
    this.coda.push(f);
    this.coda.sort((a, b) => (b.peso ?? 0) - (a.peso ?? 0));
    this.coda.length = Math.min(this.coda.length, 3);
  }
  tace(): void {
    this.coda = [];
    this.fino = 0;
  }
  /** `ora` è in secondi veri: si legge alla stessa velocità anche quando il prato corre. */
  passa(ora: number): void {
    if (ora < this.fino) return;
    const f = this.coda.shift() ?? null;
    if (!f) {
      if (this.corrente) this.box.hidden = true;
      this.corrente = null;
      return;
    }
    this.corrente = f;
    this.capo.textContent = f.capo ?? '';
    this.capo.hidden = !f.capo;
    this.testo.textContent = f.text;
    this.box.disabled = !f.vai;
    this.box.title = f.vai ? 'Vai a vedere' : '';
    this.box.hidden = false;
    this.fino = ora + Math.min(11, 2.8 + f.text.length / 17);
  }
}
