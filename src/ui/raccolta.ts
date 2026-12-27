import { FIRST, LAST, PLACES, parseCode, type Place } from '../sim/clima.ts';
import { SEASONS } from '../sim/species.ts';
import { SEASON, YEAR, type World } from '../sim/world.ts';
import type { Meta } from './archivio.ts';

export interface RaccoltaEvents {
  /** Salva adesso; falso se non è riuscito. */
  save(): Promise<boolean>;
  list(): Promise<Meta[]>;
  status(): string;
  open(code: string): void;
  remove(code: string): Promise<void>;
  /** `climate` è «luogo-anno», vuoto per il clima inventato; `land` è la terra da riusare, vuota per una nuova. */
  fresh(climate: string, land: string): void;
  restart(): void;
  share(): Promise<boolean>;
  exportFile(): Promise<void>;
  importFile(file: File): void;
  toast(text: string): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
export const season = (t: number): string => `${SEASONS[Math.floor((t % YEAR) / SEASON)]}, anno ${Math.floor(t / YEAR) + 1}`;

function ago(ms: number): string {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return 'poco fa';
  if (m < 60) return m === 1 ? 'un minuto fa' : `${m} minuti fa`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'un’ora fa' : `${h} ore fa`;
  return `il ${new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

/** I prati di chi gioca: quello aperto, quelli salvati, i file. */
export class Raccolta {
  readonly box = el('section', 'foglio quaderno raccolta');
  private body = el('div');
  private picker = el('input');
  private world: World | null = null;
  /** Le scelte per un prato nuovo restano mentre l'elenco si ridisegna. */
  private pick = { place: '' as Place | '', year: 2003, same: false };

  constructor(
    private on: RaccoltaEvents,
    private onToggle: (open: boolean) => void,
  ) {
    this.box.hidden = true;
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-label', 'I tuoi prati');
    const head = el('header');
    head.append(el('h2', '', 'I tuoi prati'), this.button('Chiudi', () => this.toggle(false)));
    this.picker.type = 'file';
    this.picker.accept = '.ecosim';
    this.picker.hidden = true;
    this.picker.onchange = () => {
      const f = this.picker.files?.[0];
      this.picker.value = '';
      if (f) this.on.importFile(f);
    };
    this.box.append(head, this.body, this.picker);
  }

  get open(): boolean {
    return !this.box.hidden;
  }
  toggle(open = !this.open): void {
    this.box.hidden = !open;
    this.onToggle(open);
    if (!open) return;
    void this.draw();
    // Si apre su dati freschi, ma senza far aspettare chi guarda.
    void this.on.save().then(() => this.draw());
  }
  setWorld(w: World): void {
    this.world = w;
    if (this.open) void this.draw();
  }

  private button(text: string, click: () => void): HTMLButtonElement {
    const b = el('button', '', text);
    b.onclick = click;
    return b;
  }
  /** Le azioni che cancellano qualcosa chiedono un secondo clic. */
  private sure(text: string, again: string, click: () => void): HTMLButtonElement {
    const b = this.button(text, () => {
      if (b.classList.contains('sicuro')) return click();
      b.classList.add('sicuro');
      b.textContent = again;
    });
    b.onblur = () => {
      b.classList.remove('sicuro');
      b.textContent = text;
    };
    return b;
  }

  private async draw(): Promise<void> {
    const w = this.world;
    if (!w) return;
    const all = await this.on.list().catch(() => []);
    if (w !== this.world) return;
    const mine = all.find((m) => m.code === w.code);
    const now = this.card(w.code, w.time, w.plants.length, w.animals.length, mine?.map ?? '', this.on.status() || (mine ? `Salvato ${ago(mine.saved)}` : 'Si salva da solo tra poco'));
    now.classList.add('aperto');
    now.querySelector('.fatti')!.append(
      this.button('Copia il link', async () => this.on.toast((await this.on.share()) ? 'Link copiato: chi lo apre parte dallo stesso prato, dal primo giorno' : 'Copia l’indirizzo dalla barra del browser')),
      this.button('Salva su file', () => void this.on.exportFile()),
      this.sure('Ricomincia da capo', 'Cancella tutto e ricomincia', () => {
        this.toggle(false);
        this.on.restart();
      }),
    );
    const make = el('div', 'fatti nuovi');
    make.append(
      this.button('Nuovo prato', () => {
        this.toggle(false);
        const { place, year, same } = this.pick;
        this.on.fresh(place && `${place}-${year}`, same ? parseCode(w.code).land : '');
      }),
      this.button('Apri un file', () => this.picker.click()),
    );
    const others = el('div', 'elenco');
    for (const m of all) {
      if (m.code === w.code) continue;
      const c = this.card(m.code, m.time, m.plants, m.animals, m.map, `Salvato ${ago(m.saved)}`);
      c.querySelector('.fatti')!.append(
        this.button('Apri', () => {
          this.toggle(false);
          this.on.open(m.code);
        }),
        this.sure('Elimina', 'Elimina per sempre', () => void this.on.remove(m.code).then(() => this.draw())),
      );
      others.append(c);
    }
    this.body.replaceChildren(now, this.climate(w), make, others, el('p', 'nota lieve', (location.protocol === 'app:' ? 'I prati restano su questo computer. ' : 'I prati restano in questo browser: se ne cancelli i dati spariscono. ') + 'Per tenerne uno al sicuro o portarlo altrove, salvalo su file.'));
  }

  /** Dove e quando comincia il prossimo prato. */
  private climate(w: World): HTMLElement {
    const { pick } = this;
    const box = el('div', 'clima');
    const place = el('select');
    place.append(new Option('Inventato', ''), ...Object.entries(PLACES).map(([k, p]) => new Option(p.name, k)));
    place.value = pick.place;
    const year = el('select');
    for (let y = FIRST; y <= LAST; y++) year.append(new Option(String(y), String(y)));
    year.value = String(pick.year);
    const same = el('input');
    same.type = 'checkbox';
    same.checked = pick.same;
    const field = (text: string, input: HTMLElement): HTMLElement => {
      const l = el('label', '', text);
      l.append(input);
      return l;
    };
    const from = field('Dal marzo del', year);
    const keep = el('label', 'stessa');
    keep.append(same, `Stessa terra e stessi abitanti di «${parseCode(w.code).land}»`);
    const about = el('p', 'nota lieve');
    const show = (): void => {
      from.hidden = !pick.place;
      about.textContent = pick.place
        ? `Clima misurato per ${PLACES[pick.place].where}. Temperature, piogge e siccità sono quelle vere, mese per mese; la terra e gli animali restano inventati. Dati Open-Meteo.com, da ERA5 di Copernicus.`
        : 'Le stagioni si somigliano, piogge e siccità arrivano per caso.';
    };
    place.onchange = () => {
      pick.place = place.value as Place | '';
      show();
    };
    year.onchange = () => (pick.year = Number(year.value));
    same.onchange = () => (pick.same = same.checked);
    show();
    box.append(el('h3', '', 'Un altro prato'), field('Clima', place), from, keep, about);
    return box;
  }

  private card(code: string, time: number, plants: number, animals: number, map: string, line: string): HTMLElement {
    const c = el('article', 'prato');
    const img = el('img');
    img.alt = '';
    if (map.startsWith('data:image/')) img.src = map;
    const words = el('div');
    const { land, place, start } = parseCode(code);
    words.append(el('h3', '', land), el('p', 'luogo', place ? `Clima vero: ${PLACES[place].name}, dal ${start}` : 'Clima inventato'), el('p', '', `${season(time)}. ${plants} fiori, ${animals} animali`), el('p', 'lieve', line), el('div', 'fatti'));
    c.append(img, words);
    return c;
  }

  /** Il file contiene un prato che qui esiste già: si chiede prima di sostituirlo. */
  ask(text: string, yes: string, act: () => void): void {
    const q = el('div', 'domanda');
    q.setAttribute('role', 'alert');
    q.append(
      el('p', '', text),
      this.button(yes, () => {
        this.toggle(false);
        act();
      }),
      this.button('Annulla', () => q.remove()),
    );
    this.body.querySelector('.domanda')?.remove();
    this.body.prepend(q);
    this.box.scrollTop = 0;
  }
}
