import { sorte, type Capitolo, type Storia } from '../sim/cronaca.ts';
import { isBeast } from '../sim/fauna.ts';
import { ANIMALS, type Kind } from '../sim/species.ts';
import { YEAR, type Counts, type World } from '../sim/world.ts';
import type { Album, Istantanea } from './album.ts';
import { season } from './raccolta.ts';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
const SCHEDE = ['Storie', 'Anni', 'Album', 'Istantanee'] as const;
export type Scheda = (typeof SCHEDE)[number];

export interface CronacheEvents {
  figure(c: HTMLCanvasElement, k: keyof Counts): void;
  vedi(at: { x: number; y: number; id?: number }): void;
  segui(id: number): void;
  storia(s: Storia): void;
}

/** Il libro del prato: le storie seguite, gli anni passati, e ciò che chi guarda ha visto coi suoi occhi. */
export class Cronache {
  readonly box = el('section', 'foglio quaderno cronache');
  private body = el('div');
  private tabs = el('div', 'schede');
  private scheda: Scheda = 'Storie';
  private aperta = 0;
  private fatto = '';
  private world: World | null = null;

  constructor(private album: Album, private on: CronacheEvents, private onToggle: (open: boolean) => void) {
    this.box.hidden = true;
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-label', 'Cronache del prato');
    const head = el('header');
    for (const s of SCHEDE) {
      const b = el('button', '', s);
      b.onclick = () => this.mostra(s);
      this.tabs.append(b);
    }
    const x = el('button', 'chiudi', 'Chiudi');
    x.onclick = () => this.toggle(false);
    head.append(this.tabs, x);
    this.box.append(head, this.body);
  }
  get open(): boolean {
    return !this.box.hidden;
  }
  toggle(open = !this.open): void {
    this.box.hidden = !open;
    this.fatto = '';
    this.onToggle(open);
    if (open && this.world) this.update(this.world);
  }
  mostra(s: Scheda, storia = 0): void {
    this.scheda = s;
    if (storia) this.aperta = storia;
    if (!this.open) this.toggle(true);
    this.fatto = '';
    this.box.scrollTop = 0;
    if (this.world) this.update(this.world);
  }

  update(w: World): void {
    this.world = w;
    if (!this.open) return;
    const key = `${w.code}${this.scheda}${this.aperta}${this.scheda === 'Storie' || this.scheda === 'Anni' ? w.cronaca.versione : this.album.versione}`;
    if (key === this.fatto) return;
    this.fatto = key;
    [...this.tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', String(SCHEDE[i] === this.scheda)));
    const alto = this.box.scrollTop;
    this.body.replaceChildren(...{ Storie: () => this.storie(w), Anni: () => this.anni(w), Album: () => this.specie(), Istantanee: () => this.foto(w) }[this.scheda]());
    this.box.scrollTop = alto;
  }

  private ritratto(k: Kind, lato: number): HTMLCanvasElement {
    const c = el('canvas');
    c.width = c.height = lato * 2;
    this.on.figure(c, k as keyof Counts);
    return c;
  }
  private riga(c: Capitolo): HTMLElement {
    const li = el('li', c.tone);
    const b = el('button');
    b.title = 'Vai sul posto';
    b.append(el('time', '', season(c.t)), el('span', '', c.text.replace(/^(Primavera|Estate|Autunno|Inverno)\. /, '')));
    b.onclick = () => {
      this.toggle(false);
      this.on.vedi({ x: c.x, y: c.y, id: c.who });
    };
    li.append(b);
    return li;
  }

  private storie(w: World): HTMLElement[] {
    const l = [...w.cronaca.storie].sort((a, b) => Number(a.fine >= 0) - Number(b.fine >= 0) || (b.fine < 0 ? b.capitoli[b.capitoli.length - 1].t - a.capitoli[a.capitoli.length - 1].t : b.fine - a.fine));
    if (!l.length) return [el('p', 'nota', 'Il racconto comincia appena il prato si sveglia.')];
    const scelta = l.find((s) => s.id === this.aperta) ?? l[0];
    const elenco = el('div', 'indice');
    let chiuse = false;
    for (const s of l) {
      if (s.fine >= 0 && !chiuse) {
        chiuse = true;
        elenco.append(el('h3', '', 'Storie concluse'));
      }
      const b = el('button', 'capitoletto');
      b.setAttribute('aria-pressed', String(s === scelta));
      const t = el('span');
      t.append(el('b', '', s.titolo), el('small', '', s.fine < 0 ? 'continua' : `finita in ${season(s.fine).toLowerCase()}`));
      b.append(this.ritratto(s.kind, 38), t);
      b.onclick = () => this.mostra('Storie', s.id);
      elenco.append(b);
    }
    const testo = el('article');
    const capo = el('div', 'titolo');
    capo.append(el('h2', '', scelta.titolo));
    const eroe = scelta.fine < 0 ? w.animal(scelta.eroe) : undefined;
    if (eroe) {
      const b = el('button', '', `Segui ${eroe.name}`);
      b.onclick = () => {
        this.toggle(false);
        this.on.storia(scelta);
      };
      capo.append(b);
    }
    const ol = el('ol', 'racconto');
    ol.append(...scelta.capitoli.map((c) => this.riga(c)));
    testo.append(capo, ol);
    const due = el('div', 'due');
    due.append(elenco, testo);
    return [due];
  }

  private anni(w: World): HTMLElement[] {
    const { annate, nessi } = w.cronaca;
    const out: HTMLElement[] = [];
    if (nessi.length) {
      const box = el('section', 'nessi');
      box.append(el('h2', '', 'Una cosa tira l’altra'));
      for (const n of [...nessi].reverse().slice(0, 4)) {
        const p = el('div', 'nesso');
        const segno = (v: [number, number]): string => `${v[0]} → ${v[1]}`;
        const lato = (k: string, v: [number, number]): HTMLElement => {
          const s = el('span', v[1] > v[0] ? 'su' : 'giu');
          if (k in ANIMALS) s.append(this.ritratto(k as Kind, 40));
          s.append(el('b', '', { alberelli: 'alberi giovani', erba: 'erba', fiori: 'fiori', afidi: 'afidi' }[k] ?? ANIMALS[k as Kind].plural.toLowerCase()), el('i', '', segno(v)));
          return s;
        };
        const f = el('span', 'freccia', '→');
        p.append(lato(n.causa, n.da), f, lato(n.effetto, n.a), el('p', '', `${season(n.t)}. ${n.text}`));
        box.append(p);
      }
      out.push(box);
    }
    for (const a of [...annate].reverse()) {
      const s = el('section', 'annata');
      const h = el('h2', '', a.titolo);
      h.append(el('small', '', `anno ${a.anno}`));
      const ul = el('ul');
      ul.append(...a.righe.map((r) => el('li', r.tone, r.text)));
      s.append(h, ul);
      out.push(s);
    }
    if (!annate.length) out.push(el('p', 'nota', `La prima cronaca si scrive quando finisce l’anno ${w.year}. Un anno dura otto minuti a velocità naturale, mezzo minuto di corsa.`));
    return out;
  }

  private specie(): HTMLElement[] {
    const { album } = this;
    const g = el('div', 'figurine');
    for (const k of album.specie) {
      const v = album.visti[k];
      const c = el('div', v ? 'figurina' : 'figurina ignota');
      c.append(this.ritratto(k, 62), el('b', '', v ? ANIMALS[k].name : 'Mai visto'));
      if (v) {
        c.title = `Visto la prima volta il ${new Date(v.quando).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}, nel prato ${v.prato}`;
        c.append(el('small', '', v.gesti.length ? v.gesti.join(', ') : 'solo di passaggio'));
      } else c.append(el('small', '', isBeast({ kind: k } as Parameters<typeof isBeast>[0]) ? 'cercalo nel censimento' : 'avvicinati ai fiori e all’acqua'));
      g.append(c);
    }
    const p = el('p', 'nota', `Hai visto ${album.quanti} specie e forme su ${album.specie.length}. Entra nell’album chi resta qualche istante ben visibile sullo schermo, e con lui ciò che stava facendo.`);
    return [p, g];
  }

  /** Che ne è stato di chi è nella fotografia. */
  private dopo(w: World, f: Istantanea): string {
    if (f.prato !== w.code) return `Nel prato ${f.prato}.`;
    const k = w.stirpe.kin.get(f.who);
    if (!k) return '';
    if (k.died < 0) return `${k.name} è ancora qui.`;
    const anni = (k.died - f.t) / YEAR;
    return `${sorte(k)}${k.died < f.t + 15 ? ', proprio allora' : anni < 0.3 ? ', poco dopo' : anni < 1.1 ? ', entro un anno' : `, ${Math.round(anni)} anni dopo`}.`;
  }
  private foto(w: World): HTMLElement[] {
    const { foto } = this.album;
    const p = el('p', 'nota', 'Duelli, cacce e incontri che ti capitano davanti si conservano da soli. Con F tieni il momento che vuoi tu.');
    if (!foto.length) return [p, el('p', 'nota lieve', 'Ancora nessuna istantanea.')];
    const g = el('div', 'istantanee');
    for (const f of foto) {
      const c = el('figure');
      const i = el('img');
      i.src = f.img;
      i.alt = f.testo;
      const d = el('figcaption');
      d.append(el('b', '', f.testo), el('small', '', `${season(f.t)}. ${this.dopo(w, f)}`));
      const az = el('div', 'azioni');
      if (f.prato === w.code && w.animal(f.who)) {
        const b = el('button', '', 'Rivedilo ora');
        b.onclick = () => {
          this.toggle(false);
          this.on.segui(f.who);
        };
        az.append(b);
      }
      const x = el('button', '', 'Togli');
      x.onclick = () => {
        this.album.togli(f);
        this.update(w);
      };
      az.append(x);
      c.append(i, d, az);
      g.append(c);
    }
    return [p, g];
  }
}
