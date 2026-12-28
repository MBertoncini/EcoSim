import type { Kind } from '../sim/species.ts';

export interface Proposta {
  kind: Kind;
  titolo: string;
  testo: string;
  nome: string;
  segui: () => void;
}
const VISTO = 'ecosim.comandi';

/** Il biglietto con cui un prato si presenta: chi seguire, per chi non sa da dove cominciare, o cos'è successo l'ultima volta. */
export class Invito {
  readonly box = document.createElement('section');

  constructor(private figure: (c: HTMLCanvasElement, k: Kind) => void) {
    this.box.className = 'foglio invito';
    this.box.hidden = true;
    this.box.setAttribute('role', 'dialog');
  }
  get aperto(): boolean {
    return !this.box.hidden;
  }
  chiudi(): void {
    this.box.hidden = true;
  }
  mostra(p: Proposta): void {
    const el = <K extends keyof HTMLElementTagNameMap>(t: K, testo = '', cls = ''): HTMLElementTagNameMap[K] => {
      const e = document.createElement(t);
      e.textContent = testo;
      e.className = cls;
      return e;
    };
    const c = el('canvas');
    c.width = c.height = 264;
    this.figure(c, p.kind);
    const d = el('div');
    d.append(el('h2', p.titolo), el('p', p.testo));
    let prima = true;
    try {
      prima = !localStorage.getItem(VISTO);
      localStorage.setItem(VISTO, '1');
    } catch {
      // Senza memoria i comandi si ripetono: non è un danno.
    }
    if (prima) d.append(el('p', 'Trascina per spostarti, rotella per avvicinarti, clic su un animale per seguirlo. Con Q e W giri attorno, con D la telecamera va da sola dove succede qualcosa.', 'come'));
    const az = el('div', '', 'azioni');
    const si = el('button', `Segui ${p.nome}`);
    si.onclick = () => {
      this.chiudi();
      p.segui();
    };
    const no = el('button', 'Guardo da solo');
    no.onclick = () => this.chiudi();
    az.append(si, no);
    d.append(az);
    this.box.setAttribute('aria-label', p.titolo);
    this.box.replaceChildren(c, d);
    this.box.hidden = false;
  }
}
