import { css, hsl } from '../render/renderer.ts';
import { ANIMALS, SEASONS, type Kind } from '../sim/species.ts';
import { HUES, TRAITS, speciesOf, type Kin, type Sample, type Trait } from '../sim/stirpe.ts';
import { DAY, SEASON, YEAR, type World } from '../sim/world.ts';
import { KILLERS } from './parole.ts';

const SPECIES: Kind[] = ['farfalla', 'coccinella', 'ragno', 'ape', 'formica', 'rana', 'cinciallegra', 'topo', 'lepre', 'riccio', 'volpe', 'allocco', 'capriolo', 'lupo', 'orso', 'corvo', 'picchio', 'rondine', 'cicogna', 'lucertola', 'biscia'];
const NAMES: Record<Trait, string> = { size: 'Taglia', speed: 'Velocità', sense: 'Sensi' };

/** Cosa rende e cosa costa un gene: solo ciò che nel modello succede davvero. */
const WHY: Partial<Record<Kind, string>> = {
  farfalla: 'Le veloci sfuggono più spesso alle cince e sono corteggiatori preferiti, ma grandi e veloci consumano di più.',
  coccinella: 'Le femmine preferiscono maschi grandi e veloci. Sensi migliori trovano gli afidi da più lontano.',
  ragno: 'Un ragno grande piace di più, ma ha bisogno di più prede.',
  ape: 'Si riproduce solo la regina: conta come se la cava l’intera colonia.',
  formica: 'Si riproduce solo la regina: conta come se la cava l’intera colonia.',
  rana: 'Sensi migliori allungano la portata della lingua.',
  cinciallegra: 'Sensi migliori scoprono le prede da più lontano.',
  topo: 'I veloci sfuggono più spesso a volpi e allocchi.',
  lepre: 'Le veloci seminano la volpe, sensi migliori la notano prima.',
  riccio: 'Ha pochi nemici: qui decidono soprattutto le femmine e il caso.',
  volpe: 'Sensi migliori scoprono le prede da più lontano.',
  allocco: 'Sensi migliori scoprono le prede da più lontano.',
  capriolo: 'I veloci sfuggono più spesso ai lupi, sensi migliori li notano prima.',
  lupo: 'Sensi migliori scoprono le prede da più lontano. Sono pochi: qui il caso pesa molto.',
  orso: 'Sono pochissimi: qui decide quasi solo il caso.',
  corvo: 'Sensi migliori scoprono le prede da più lontano.',
  picchio: 'Vive di larve nascoste nel legno: decidono soprattutto le femmine e il caso.',
  rondine: 'Il viaggio in Africa ne porta via una su sei, senza guardare ai geni.',
  cicogna: 'Il viaggio in Africa ne porta via una su sei, senza guardare ai geni.',
  lucertola: 'Le veloci sfuggono più spesso. Chi viene presa può ancora lasciare la coda.',
  biscia: 'Sensi migliori scoprono le prede da più lontano.',
};

type Draw = (c: HTMLCanvasElement, key: Kind, hue?: number) => void;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
const when = (t: number): string => `${SEASONS[Math.floor((t % YEAR) / SEASON)]}, anno ${Math.floor(t / YEAR) + 1}`;
const pct = (v: number): string => `${Math.round(v * 100)}%`;
const days = (t: number): string => `${(t / DAY).toFixed(1).replace('.', ',')} giorni`;

/** Il quaderno dell'evoluzione: come cambiano i geni, e chi discende da chi. */
export class Evoluzione {
  readonly box = el('section', 'foglio quaderno');
  private body = el('div', 'pagina');
  private tip = el('div', 'lettura');
  private tabs: HTMLButtonElement[] = [];
  private page = 0;
  private kind: Kind = 'farfalla';
  private focus = 0;
  private table = false;
  private drawn = '';
  private world: World | null = null;

  constructor(
    private figure: Draw,
    private follow: (id: number) => void,
    private onToggle: (open: boolean) => void,
  ) {
    this.box.hidden = true;
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-label', 'Evoluzione');
    const head = el('header');
    const nav = el('div', 'schede');
    ['Geni', 'Famiglia'].forEach((name, i) => {
      const b = el('button', '', name);
      b.onclick = () => {
        this.page = i;
        this.redraw();
      };
      this.tabs.push(b);
      nav.append(b);
    });
    const close = el('button', 'chiudi', 'Chiudi');
    close.onclick = () => this.toggle(false);
    head.append(nav, close);
    this.tip.hidden = true;
    this.box.append(head, this.body, this.tip);
    window.addEventListener('resize', () => (this.drawn = ''));
  }

  get open(): boolean {
    return !this.box.hidden;
  }
  toggle(open = !this.open): boolean {
    this.box.hidden = !open;
    this.onToggle(open);
    this.redraw();
    return open;
  }
  family(id: number): void {
    this.focus = id;
    this.page = 1;
    this.toggle(true);
  }
  private redraw(): void {
    this.drawn = '';
    if (this.world) this.update(this.world);
  }

  update(w: World): void {
    if (this.world !== w) {
      this.focus = 0;
      this.world = w;
    }
    if (this.box.hidden) return;
    this.tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === this.page)));
    if (this.page === 0) this.genes(w);
    else this.tree(w);
  }

  private picker(w: World, choose: (k: Kind) => void): HTMLElement {
    const row = el('div', 'scelta');
    for (const k of SPECIES) {
      if (!w.stirpe.series.has(k) || (this.page === 1 && (k === 'ape' || k === 'formica'))) continue;
      const b = el('button');
      b.title = ANIMALS[k].plural;
      b.setAttribute('aria-label', ANIMALS[k].plural);
      b.setAttribute('aria-pressed', String(k === this.kind));
      const c = el('canvas');
      c.width = c.height = 68;
      this.figure(c, k);
      b.append(c);
      b.onclick = () => {
        this.kind = k;
        choose(k);
        this.redraw();
      };
      row.append(b);
    }
    return row;
  }

  // ----------------------------------------------------------------- geni

  private genes(w: World): void {
    const list = w.stirpe.series.get(this.kind) ?? [];
    const key = `${w.code}${this.kind}${list.length}${list.at(-1)?.time}${this.table}${document.body.className}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const scroll = this.box.scrollTop;
    const now = list.at(-1);
    const title = el('div', 'titolo');
    title.append(el('h2', '', ANIMALS[this.kind].plural));
    if (now) title.append(el('p', '', `Generazione ${now.gen}, ${now.n} in vita`));
    const swap = el('button', '', this.table ? 'Grafici' : 'Tabella');
    swap.onclick = () => {
      this.table = !this.table;
      this.redraw();
    };
    title.append(swap);
    this.tip.hidden = true;
    this.body.replaceChildren(this.picker(w, () => {}), title);
    if (list.length < 4) {
      this.body.append(el('p', 'nota', 'Ancora poca storia: accelera il tempo e torna tra qualche giorno.'));
      return;
    }
    if (this.table) this.body.append(this.rows(list));
    else {
      if (this.kind === 'farfalla') this.body.append(...this.wings(w, list));
      this.body.append(this.traits(list));
    }
    this.body.append(el('p', 'nota', WHY[this.kind] ?? ''), el('p', 'nota lieve', 'Ogni nascita rimescola i geni dei genitori e aggiunge piccole mutazioni. In un solo prato il caso pesa quanto la selezione: un tratto che sale o scende di poco non prova nulla.'));
    this.box.scrollTop = scroll;
  }

  private canvas(cls: string, height: number, label: string): [HTMLCanvasElement, CanvasRenderingContext2D, number] {
    const c = el('canvas', cls);
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', label);
    const width = cls === 'tratto' ? this.cell() : this.body.clientWidth;
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = width * d;
    c.height = height * d;
    c.style.width = `${width}px`;
    c.style.height = `${height}px`;
    const g = c.getContext('2d')!;
    g.scale(d, d);
    g.font = '500 13px "Alegreya Sans", sans-serif';
    return [c, g, width];
  }
  private cell(): number {
    const full = this.body.clientWidth;
    return full < 560 ? full : Math.floor((full - 36) / 3);
  }
  private ink(name: string): string {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
  }

  /** Un segno per anno; se sono tanti, uno ogni due, cinque, dieci. */
  private years(g: CanvasRenderingContext2D, list: Sample[], x: (t: number) => number, y: number, room: number): void {
    const from = list[0].time;
    const to = list.at(-1)!.time;
    const span = (to - from) / YEAR;
    const step = [1, 2, 5, 10, 20, 50].find((s) => (span / s) * 52 < room) ?? 100;
    g.fillStyle = this.ink('--ink-2');
    g.textAlign = 'left';
    for (let n = 0; n * YEAR <= to; n += step) {
      const at = x(Math.max(from, n * YEAR));
      if (at < room - 34) g.fillText(`anno ${n + 1}`, at, y);
    }
  }

  private hover(c: HTMLCanvasElement, width: number, left: number, right: number, list: Sample[], read: (s: Sample) => [string, string][]): HTMLElement {
    const wrap = el('div', 'grafico');
    const line = el('i', 'mirino');
    line.hidden = true;
    wrap.append(c, line);
    c.tabIndex = 0;
    let index = list.length - 1;
    const show = (i: number): void => {
      index = Math.max(0, Math.min(list.length - 1, i));
      const s = list[index];
      const x = left + ((s.time - list[0].time) / (list.at(-1)!.time - list[0].time)) * (width - left - right);
      line.hidden = false;
      line.style.left = `${x}px`;
      this.tip.replaceChildren(el('p', '', when(s.time)), ...read(s).map(([v, k]) => {
        const r = el('div');
        r.append(el('b', '', v), el('span', '', k));
        return r;
      }));
      this.tip.hidden = false;
      const b = this.box.getBoundingClientRect();
      const q = c.getBoundingClientRect();
      const px = q.left - b.left + x;
      this.tip.style.left = `${px > b.width - 200 ? px - this.tip.offsetWidth - 12 : px + 12}px`;
      this.tip.style.top = `${q.top - b.top + this.box.scrollTop + 8}px`;
    };
    const hide = (): void => {
      line.hidden = true;
      this.tip.hidden = true;
    };
    c.onpointermove = (e) => {
      const t = list[0].time + ((e.offsetX - left) / (width - left - right)) * (list.at(-1)!.time - list[0].time);
      let best = 0;
      list.forEach((s, i) => {
        if (Math.abs(s.time - t) < Math.abs(list[best].time - t)) best = i;
      });
      show(best);
    };
    c.onpointerleave = c.onblur = hide;
    c.onfocus = () => show(index);
    c.onkeydown = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      e.stopPropagation();
      show(index + (e.key === 'ArrowLeft' ? -1 : 1));
    };
    return wrap;
  }

  /** I colori sono quelli veri delle ali e dei fiori: qui la tinta è il dato. */
  private wings(w: World, list: Sample[]): HTMLElement[] {
    const strip = (title: string, pick: (s: Sample) => number[] | null, height: number, axis: boolean): HTMLElement => {
      const [c, g, width] = this.canvas('fiume', height + (axis ? 20 : 0), title);
      const t0 = list[0].time;
      const x = (t: number): number => ((t - t0) / (list.at(-1)!.time - t0)) * width;
      list.forEach((s, i) => {
        const h = pick(s);
        const total = h?.reduce((a, b) => a + b, 0) ?? 0;
        if (!h || !total) return;
        const a = x(s.time);
        const b = i + 1 < list.length ? x(list[i + 1].time) : width;
        let y = 0;
        h.forEach((n, k) => {
          if (!n) return;
          const dy = (n / total) * height;
          g.fillStyle = css(hsl((k + 0.5) / HUES, 0.72, 0.6));
          g.fillRect(a, y, b - a + 0.6, dy + 0.4);
          y += dy;
        });
      });
      if (axis) this.years(g, list, x, height + 15, width);
      const box = el('div', 'striscia');
      box.append(
        el('h3', '', title),
        this.hover(c, width, 0, 0, list, (s) => {
          const h = pick(s);
          const total = h?.reduce((a, b) => a + b, 0) ?? 0;
          if (!h || !total) return [['0', 'nessuno in questo momento']];
          const top = h.map((n, k) => [n, k]).sort((p, q) => q[0] - p[0])[0];
          return [[String(total), 'in tutto'], [pct(top[0] / total), `di ${tone(top[1])}, il colore più comune`]];
        }),
      );
      return box;
    };
    const out = [strip('Colori delle ali', (s) => s.hues, 92, false), strip('Colori dei fiori aperti', (s) => s.flowers, 46, true)];
    const m = w.stirpe.mismatch;
    if (m.n >= 15) {
      const a = m.eaten / m.n;
      const b = m.alive / m.n;
      out.push(el('p', 'nota prova', `Quanto stonano con i fiori intorno, da 0 a 100: le ${m.n} farfalle prese dalle cince ${Math.round(a * 100)}, quelle in vita negli stessi momenti ${Math.round(b * 100)}.${w.stirpe.camouflage() > 2 ? ' Chi si confonde viene preso meno.' : ' Per ora la differenza può essere un caso.'}`));
    } else out.push(el('p', 'nota prova', `Le cince hanno preso ${m.n} farfalle: ne servono almeno 15 per confrontare i loro colori con quelli delle altre.`));
    return out;
  }

  private traits(list: Sample[]): HTMLElement {
    const row = el('div', 'tratti');
    let lo = 1;
    let hi = 1;
    for (const s of list) {
      for (const t of TRAITS) {
        lo = Math.min(lo, s[t][1]);
        hi = Math.max(hi, s[t][2]);
      }
    }
    lo = Math.floor(lo * 10 - 0.01) / 10;
    hi = Math.ceil(hi * 10 + 0.01) / 10;
    const H = 150;
    const left = 38;
    const right = 10;
    const leaf = this.ink('--leaf');
    for (const t of TRAITS) {
      const first = list[0][t][0];
      const last = list.at(-1)![t][0];
      const change = Math.round((last / first - 1) * 100);
      const [c, g, width] = this.canvas('tratto', H + 20, `${NAMES[t]}: da ${pct(first)} a ${pct(last)}`);
      const t0 = list[0].time;
      const x = (time: number): number => left + ((time - t0) / (list.at(-1)!.time - t0)) * (width - left - right);
      const y = (v: number): number => 6 + ((hi - v) / (hi - lo)) * (H - 12);
      g.lineWidth = 1;
      const step = hi - lo > 0.55 ? 0.2 : 0.1;
      for (let v = Math.ceil(lo / step - 0.01) * step; v <= hi + 0.001; v += step) {
        g.strokeStyle = this.ink('--line');
        g.beginPath();
        g.moveTo(left, Math.round(y(v)) + 0.5);
        g.lineTo(width - right, Math.round(y(v)) + 0.5);
        g.stroke();
        g.fillStyle = this.ink('--ink-2');
        g.textAlign = 'right';
        g.fillText(pct(v), left - 5, y(v) + 4);
      }
      // Banda: otto animali su dieci stanno qui dentro.
      g.beginPath();
      list.forEach((s, i) => (i ? g.lineTo(x(s.time), y(s[t][2])) : g.moveTo(x(s.time), y(s[t][2]))));
      for (let i = list.length - 1; i >= 0; i--) g.lineTo(x(list[i].time), y(list[i][t][1]));
      g.closePath();
      g.globalAlpha = 0.16;
      g.fillStyle = leaf;
      g.fill();
      g.globalAlpha = 1;
      g.setLineDash([6, 4]);
      g.lineWidth = 1.5;
      g.strokeStyle = this.ink('--ink-2');
      g.beginPath();
      g.moveTo(left, y(first));
      g.lineTo(width - right, y(first));
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      list.forEach((s, i) => (i ? g.lineTo(x(s.time), y(s[t][0])) : g.moveTo(x(s.time), y(s[t][0]))));
      g.strokeStyle = leaf;
      g.lineWidth = 2;
      g.lineJoin = g.lineCap = 'round';
      g.stroke();
      g.beginPath();
      g.arc(x(list.at(-1)!.time), y(last), 4, 0, 7);
      g.fillStyle = leaf;
      g.fill();
      g.strokeStyle = this.ink('--paper');
      g.stroke();
      this.years(g, list, x, H + 15, width);
      const box = el('div');
      const h = el('h3', '', NAMES[t]);
      h.append(el('span', '', `${pct(last)}, ${change === 0 ? 'come all’inizio' : `${change > 0 ? '+' : '−'}${Math.abs(change)}% dall’inizio`}`));
      box.append(h, this.hover(c, width, left, right, list, (s) => [[pct(s[t][0]), 'in media'], [`${pct(s[t][1])} - ${pct(s[t][2])}`, '8 su 10'], [pct(first), 'all’inizio']]));
      row.append(box);
    }
    const legend = el('p', 'nota lieve', 'Linea: media. Banda: 8 animali su 10. Tratteggio: media all’inizio. 100% è il valore tipico della specie.');
    const all = el('div');
    all.append(row, legend);
    return all;
  }

  private rows(list: Sample[]): HTMLElement {
    const t = el('table');
    const head = el('tr');
    for (const h of ['Stagione', 'In vita', 'Generazione', ...TRAITS.map((k) => NAMES[k]), ...(this.kind === 'farfalla' ? ['Ali più comuni'] : [])]) head.append(el('th', '', h));
    t.append(head);
    let seen = -1;
    for (const s of list) {
      const q = Math.floor(s.time / SEASON);
      if (q === seen) continue;
      seen = q;
      const r = el('tr');
      const cells = [when(s.time), String(s.n), String(s.gen), ...TRAITS.map((k) => pct(s[k][0]))];
      if (s.hues) cells.push(tone(s.hues.indexOf(Math.max(...s.hues))));
      for (const v of cells) r.append(el('td', '', v));
      t.append(r);
    }
    return t;
  }

  // -------------------------------------------------------------- famiglia

  private tree(w: World): void {
    const s = w.stirpe;
    let me = s.kin.get(this.focus);
    if (!me) {
      this.focus = s.founder(w, this.kind);
      me = s.kin.get(this.focus);
    } else this.kind = speciesOf(me.kind);
    const kids = me?.kids.map((id) => s.kin.get(id)).filter((k): k is Kin => !!k) ?? [];
    const alive = me ? s.descendants(me.id) : { total: 0, alive: 0 };
    const key = `${w.code}f${this.focus}${me?.died}${me ? w.animal(me.id)?.kind : ''}${kids.length}${kids.filter((k) => k.died < 0).length}${alive.total}/${alive.alive}${me && me.died < 0 ? Math.floor((w.time - me.born) / DAY) : ''}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.tip.hidden = true;
    this.body.replaceChildren(this.picker(w, () => (this.focus = 0)));
    if (!me) {
      this.body.append(el('p', 'nota', 'Non c’è ancora nessuna famiglia da raccontare.'));
      return;
    }
    const title = el('div', 'titolo');
    title.append(el('h2', '', me.name), el('p', '', alive.total ? `${alive.total} ${alive.total === 1 ? 'discendente' : 'discendenti'}, ${alive.alive} in vita` : 'Nessun discendente'));
    const best = el('button', '', 'Chi ha più discendenti');
    best.onclick = () => {
      this.focus = 0;
      this.redraw();
    };
    title.append(best);
    const chart = el('div', 'albero');
    const nodes = new Map<string, HTMLElement>();
    const links: [string, string][] = [];
    const rank = (cls: string): HTMLElement => {
      const r = el('div', `rango ${cls}`);
      chart.append(r);
      return r;
    };
    const parent = (id: number, name: string): Kin | string => s.kin.get(id) ?? (name ? `${name}, ormai dimenticato` : '');
    const mum = parent(me.motherId, me.mother);
    const dad = parent(me.fatherId, me.father);
    const elders = rank('nonni');
    for (const [p, tag] of [[mum, 'm'], [dad, 'p']] as const) {
      if (typeof p === 'string' || !p.mother) continue;
      for (const [q, end] of [[parent(p.motherId, p.mother), 'm'], [parent(p.fatherId, p.father), 'p']] as const) {
        this.node(w, elders, nodes, tag + end, q);
        links.push([tag + end, tag]);
      }
    }
    if (!elders.childElementCount) elders.remove();
    if (me.mother) {
      const couple = rank('genitori');
      this.node(w, couple, nodes, 'm', mum);
      this.node(w, couple, nodes, 'p', dad);
      links.push(['m', 'io'], ['p', 'io']);
    } else rank('genitori').append(el('p', 'nota lieve', me.born - s.start < 1 ? 'Era già qui quando il prato si è svegliato.' : 'È arrivat' + (me.female ? 'a' : 'o') + ' da fuori: dei genitori non si sa nulla.'));
    const middle = rank('io');
    this.node(w, middle, nodes, 'io', me, true);
    if (typeof mum !== 'string') {
      const sibs = mum.kids.length - 1;
      if (sibs > 0) middle.append(el('p', 'nota lieve', `${sibs} ${sibs === 1 ? 'altro figlio' : 'altri figli'} della stessa madre`));
    }
    if (kids.length) {
      const young = rank('figli');
      const shown = this.body.clientWidth < 560 ? 3 : 7;
      // Prima chi ha continuato la famiglia, poi chi è in vita.
      const sorted = [...kids].sort((a, b) => b.kids.length - a.kids.length || Number(b.died < 0) - Number(a.died < 0));
      sorted.slice(0, shown).forEach((k, i) => {
        this.node(w, young, nodes, `f${i}`, k);
        links.push(['io', `f${i}`]);
      });
      if (kids.length > shown) young.append(el('p', 'nota lieve', `e altri ${kids.length - shown}`));
    }
    this.body.append(title, chart);
    this.connect(chart, nodes, links);
  }

  private node(w: World, row: HTMLElement, nodes: Map<string, HTMLElement>, key: string, k: Kin | string, main = false): void {
    const b = el('button', main ? 'persona scelta-ora' : 'persona');
    nodes.set(key, b);
    row.append(b);
    if (typeof k === 'string') {
      b.disabled = true;
      b.append(el('b', '', k.split(',')[0] || 'Sconosciuto'), el('span', '', 'di fuori o dimenticato'));
      return;
    }
    const live = w.animal(k.id);
    const c = el('canvas');
    c.width = c.height = main ? 128 : 88;
    this.figure(c, live?.kind ?? k.kind, k.genes.hue);
    const o = k.female ? 'a' : 'o';
    const fate = k.died < 0
      ? `in vita, ${days(w.time - k.born)}`
      : k.fate === 'predato'
        ? `pres${o} ${KILLERS[k.killer!] ?? ''}`
        : ({ vecchiaia: 'morte naturale', fame: 'mort' + o + ' di fame', gelo: 'mort' + o + ' di freddo', partito: 'partit' + o + ' altrove', veleno: 'uccis' + o + ' dal pesticida', debole: 'troppo debole: genitori parenti', caduto: 'cadut' + o + ' con il suo albero', disperso: 'non è tornat' + o + ' dal viaggio' } as Record<string, string>)[k.fate] ?? 'non c’è più';
    b.classList.toggle('vivo', k.died < 0);
    const kids = k.kids.length;
    b.append(c, el('b', '', `${k.name} ${k.female ? '♀' : '♂'}`), el('span', '', fate), el('span', '', kids ? `${kids} ${kids === 1 ? 'figlio' : 'figli'}` : 'nessun figlio'));
    if (main) {
      if (!live) b.disabled = true;
      else {
        b.append(el('u', '', 'Segui'));
        b.onclick = () => {
          this.toggle(false);
          this.follow(k.id);
        };
      }
    } else {
      b.title = `Vedi la famiglia di ${k.name}`;
      b.onclick = () => {
        this.focus = k.id;
        this.redraw();
      };
    }
  }

  private connect(chart: HTMLElement, nodes: Map<string, HTMLElement>, links: [string, string][]): void {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    const o = chart.getBoundingClientRect();
    svg.setAttribute('width', String(chart.scrollWidth));
    svg.setAttribute('height', String(chart.scrollHeight));
    svg.setAttribute('aria-hidden', 'true');
    for (const [up, down] of links) {
      const a = nodes.get(up)!.getBoundingClientRect();
      const b = nodes.get(down)!.getBoundingClientRect();
      const x0 = a.left - o.left + a.width / 2;
      const y0 = a.bottom - o.top;
      const x1 = b.left - o.left + b.width / 2;
      const y1 = b.top - o.top;
      const mid = (y0 + y1) / 2;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x0} ${y0}C${x0} ${mid} ${x1} ${mid} ${x1} ${y1}`);
      svg.append(p);
    }
    chart.prepend(svg);
  }
}

function tone(k: number): string {
  const names = ['rosso', 'arancio', 'giallo', 'lime', 'verde', 'verde acqua', 'turchese', 'azzurro', 'blu', 'viola', 'magenta', 'rosa'];
  return names[Math.floor((k / HUES) * 12)];
}
