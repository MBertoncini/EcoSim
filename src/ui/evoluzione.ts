import { css, hsl } from '../render/renderer.ts';
import { ANIMALS, SEASONS, VERT, type Beast, type Kind } from '../sim/species.ts';
import { latin, title as formName, type Form } from '../sim/forme.ts';
import { onLand } from '../sim/geni.ts';
import { HUES, speciesOf, traitsOf, type Kin, type Sample, type Trait } from '../sim/stirpe.ts';
import { DAY, GH, GW, H, SEASON, W, YEAR, type World } from '../sim/world.ts';
import { KILLERS } from './parole.ts';

const SPECIES: Kind[] = ['farfalla', 'coccinella', 'ragno', 'ape', 'formica', 'rana', 'cinciallegra', 'topo', 'lepre', 'riccio', 'volpe', 'allocco', 'capriolo', 'lupo', 'orso', 'corvo', 'picchio', 'rondine', 'cicogna', 'lucertola', 'biscia', 'scardola', 'trota', 'luccio', 'libellula', 'effimera', 'gerride', 'cavalletta', 'pipistrello', 'camoscio', 'marmotta', 'aquila', 'gruccione', 'vipera', 'scoiattolo', 'cinghiale', 'pettirosso', 'cuculo'];
const NAMES: Record<Trait, string> = { size: 'Taglia', speed: 'Velocità', sense: 'Sensi', cold: 'Difesa dal freddo', dry: 'Difesa dalla sete', immune: 'Difesa dalle malattie', bold: 'Audacia', mind: 'Memoria', firm: 'Tenacia', idle: 'Gene neutro' };
/** Una tinta per forma, sempre nello stesso ordine: si distinguono anche per chi confonde rosso e verde. */
const FORM_INK = ['#3f7fb5', '#d0702c', '#8a5aa6', '#7d8c2c'];

/** Cosa rende e cosa costa un gene: solo ciò che nel modello succede davvero. */
const WHY: Partial<Record<Kind, string>> = {
  farfalla: 'Le veloci sfuggono più spesso alle cince e sono corteggiatori preferiti, ma grandi e veloci consumano di più.',
  coccinella: 'Le femmine preferiscono maschi grandi e veloci. Sensi migliori trovano gli afidi da più lontano.',
  ragno: 'Un ragno grande piace di più, ma ha bisogno di più prede.',
  ape: 'Si riproduce solo la regina: i suoi geni decidono quanto consuma e quanto regge il freddo l’intera colonia.',
  formica: 'Si riproduce solo la regina: i suoi geni decidono quanto consuma e quanto regge il freddo l’intera colonia.',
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
  scardola: 'Le veloci sfuggono più spesso al luccio, sensi migliori lo notano prima.',
  trota: 'Le veloci raggiungono le prede e sfuggono più spesso; le grandi consumano di più.',
  luccio: 'Sono pochi: qui il caso pesa molto. Sensi migliori scoprono le prede da più lontano.',
  libellula: 'Sensi migliori fanno trovare prima prede e femmine.',
  effimera: 'Vivono da adulte un giorno: chi trova una compagna per prima lascia figli.',
  gerride: 'Le femmine preferiscono i maschi grandi e veloci.',
  cavalletta: 'Sensi migliori la fanno saltare via prima. Una generazione all’anno.',
  pipistrello: 'Un solo piccolo all’anno: la selezione è lentissima e il caso pesa molto.',
  camoscio: 'I veloci raggiungono le rocce prima dei lupi, sensi migliori li notano prima.',
  marmotta: 'Sensi migliori vedono prima l’aquila, e il fischio salva anche le parenti vicine.',
  aquila: 'Sono pochissime: qui decide quasi solo il caso.',
  gruccione: 'Il viaggio in Africa ne porta via uno su sei, senza guardare ai geni.',
  vipera: 'Sensi migliori scoprono le prede da più lontano.',
  scoiattolo: 'I veloci arrivano al tronco prima della volpe.',
  cinghiale: 'Gli audaci caricano il lupo invece di scappare: a volte funziona.',
  pettirosso: 'Il colore delle uova si eredita. Dove depone il cuculo, conviene averle diverse dalle sue.',
  cuculo: 'Un uovo che somiglia a quelle del nido scelto non viene scoperto: il cuculo insegue il colore dei suoi ospiti, e gli ospiti scappano.',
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
  private paint: (() => void) | null = null;
  private painted = -1;
  private chart: { code: string; pic: HTMLCanvasElement } | null = null;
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
    ['Geni', 'Famiglia', 'Specie'].forEach((name, i) => {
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
    else if (this.page === 2) this.species(w);
    else this.tree(w);
  }

  private picker(w: World, choose: (k: Kind) => void): HTMLElement {
    const row = el('div', 'scelta');
    for (const k of SPECIES) {
      if (!w.stirpe.series.has(k) || (this.page === 1 && (k === 'ape' || k === 'formica')) || (this.page === 2 && (!onLand(k) || k === 'ape' || k === 'formica'))) continue;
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
    if (this.kind in VERT) this.body.append(this.memory(w, this.kind as Beast));
    this.body.append(el('p', 'nota', WHY[this.kind] ?? ''), el('p', 'nota lieve', 'Ogni nascita rimescola i geni dei genitori e aggiunge piccole mutazioni. Nessun gene è gratis: corpi grandi, veloci, attenti o ben protetti consumano di più, un buon cervello anche, e chi è fatto per il freddo soffre prima il caldo. In un solo prato il caso pesa quanto la selezione: un tratto che sale o scende di poco non prova nulla.'));
    this.box.scrollTop = scroll;
  }

  /** La memoria conviene? Il confronto è con un gene che non fa nulla. */
  private memory(w: World, kind: Beast): HTMLElement {
    const box = el('div', 'conviene');
    const h = el('h3', '', 'Ricordare conviene?');
    const [m, i] = [w.stirpe.payoff(kind, 'mind'), w.stirpe.payoff(kind, 'idle')];
    box.append(h);
    if (m.n < 40) {
      box.append(el('p', 'nota', `Servono almeno 40 vite concluse per dirlo: finora sono ${m.n}.`));
      return box;
    }
    const top = Math.max(0.2, ...[m, i].map((v) => Math.abs(v.slope) + 2 * v.error));
    for (const [name, v] of [['Memoria', m], ['Gene neutro', i]] as const) {
      const row = el('div', 'bilancia');
      const track = el('span', 'asta');
      const at = (x: number): string => `${50 + (x / top) * 50}%`;
      const span = el('i', name === 'Memoria' ? 'forte' : '');
      span.style.left = at(v.slope - 2 * v.error);
      span.style.width = `${((4 * v.error) / top) * 50}%`;
      const dot = el('b');
      dot.style.left = at(v.slope);
      track.append(span, dot);
      row.append(el('span', '', name), track, el('span', '', `${v.slope >= 0 ? '+' : '−'}${Math.abs(v.slope).toFixed(2).replace('.', ',')} figli`));
      box.append(row);
    }
    // Anche il gene neutro si scosta da zero per caso: conta quanto la memoria se ne distacca.
    const gap = m.slope - i.slope;
    const sure = Math.abs(gap) > 2 * Math.hypot(m.error, i.error);
    box.append(el('p', 'nota', !sure ? `Su ${m.n} vite concluse la memoria non si distingue ancora dal gene neutro.` : gap > 0 ? `Su ${m.n} vite concluse, ricordare di più ha reso più del gene neutro.` : `Su ${m.n} vite concluse, ricordare di più ha reso meno del gene neutro: qui un cervello più grande costa più di quanto renda.`), el('p', 'nota lieve', 'Figli in più per ogni 10% di gene; la barra è il margine di errore, la linea al centro vale zero. Il gene neutro non ha effetti e cambia solo per caso.'));
    return box;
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
      for (const t of traitsOf(this.kind)) {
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
    for (const t of traitsOf(this.kind)) {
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
    for (const h of ['Stagione', 'In vita', 'Generazione', ...traitsOf(this.kind).map((k) => NAMES[k]), ...(this.kind === 'farfalla' ? ['Ali più comuni'] : [])]) head.append(el('th', '', h));
    t.append(head);
    let seen = -1;
    for (const s of list) {
      const q = Math.floor(s.time / SEASON);
      if (q === seen) continue;
      seen = q;
      const r = el('tr');
      const cells = [when(s.time), String(s.n), String(s.gen), ...traitsOf(this.kind).map((k) => pct(s[k][0]))];
      if (s.hues) cells.push(tone(s.hues.indexOf(Math.max(...s.hues))));
      for (const v of cells) r.append(el('td', '', v));
      t.append(r);
    }
    return t;
  }

  // ---------------------------------------------------------------- specie

  /** Quanto si somigliano gli animali di una specie, dove vivono, e se qualcuno sta prendendo un'altra strada. */
  private species(w: World): void {
    if (!onLand(this.kind) || this.kind === 'ape' || this.kind === 'formica') this.kind = 'farfalla';
    const { forme } = w.stirpe;
    const now = forme.of(this.kind);
    const past = forme.all.filter((f) => f.kind === this.kind && f.ended >= 0);
    const key = `${w.code}s${this.kind}${this.body.clientWidth}${document.body.className}${forme.all.map((f) => `${f.id}${f.split}${f.ended}`).join()}`;
    if (key !== this.drawn) {
      this.drawn = key;
      this.tip.hidden = true;
      this.painted = -1;
      const title = el('div', 'titolo');
      const count = el('p');
      title.append(el('h2', '', ANIMALS[this.kind].plural), count);
      const full = this.body.clientWidth;
      const wide = full < 560 ? full : Math.floor((full - 24) / 2);
      const [cloud, g] = this.board(wide, Math.round((wide * 2) / 3) + 26, 'Ogni punto è un animale: a destra chi regge il freddo, in alto chi regge la sete');
      const [map, m] = this.board(wide, Math.round((wide * 2) / 3), 'Dove vivono gli animali di questa specie');
      const pair = el('div', 'coppia');
      for (const [name, c] of [['Quanto si somigliano', cloud], ['Dove vivono', map]] as const) {
        const box = el('div');
        box.append(el('h3', '', name), c);
        pair.append(box);
      }
      const cards = el('div', 'forme');
      const lines: [Form, HTMLElement][] = [];
      if (now.length > 1) now.forEach((f, i) => {
        const card = el('div', 'forma');
        const c = el('canvas');
        c.width = c.height = 88;
        this.figure(c, this.kind, this.kind === 'farfalla' ? this.hueOf(w, f) : undefined);
        const t = el('div');
        const name = el('b', '', `${ANIMALS[this.kind].name} ${formName(f)}`);
        const dot = el('i', 'punto');
        dot.style.background = FORM_INK[i % 4];
        name.prepend(dot);
        const line = el('span');
        t.append(name, el('em', '', latin(f)), el('span', '', f.split >= 0 ? `specie a sé, ${when(f.split)}` : `varietà, ${when(f.born)}`), line);
        card.append(c, t);
        cards.append(card);
        lines.push([f, line]);
      });
      else cards.append(el('p', 'nota', 'Per ora è una specie sola: i suoi geni formano un’unica nuvola. Se chi vive sui monti o nella terra arida si adatta abbastanza, qui compare una varietà.'));
      this.body.replaceChildren(this.picker(w, () => {}), title, pair, cards);
      if (past.length) this.body.append(el('p', 'nota', `In passato: ${past.map((f) => `«${formName(f)}», ${f.end} (${when(f.ended)})`).join('; ')}.`));
      const others = forme.all.filter((f) => f.kind !== this.kind && f.ended < 0);
      if (others.length) this.body.append(el('p', 'nota', `Si stanno dividendo anche: ${[...new Set(others.map((f) => ANIMALS[f.kind].plural.toLowerCase()))].join(', ')}.`));
      this.body.append(el('p', 'nota lieve', 'Una varietà diventa specie quando quasi nessuno si accoppia fuori dal suo gruppo e gli animali con geni a metà strada sono spariti. I nomi scientifici nuovi sono inventati. I figli di genitori troppo diversi a volte non nascono.'));
      this.paint = () => {
        const list = w.animals.filter((a) => !a.dead && a.kind !== 'uovo' && speciesOf(a.kind) === this.kind);
        count.textContent = `${list.length} in vita, ${now.length > 1 ? `${now.length} forme` : 'una sola forma'}`;
        const ink = (f: Form | undefined): string => (now.length > 1 && f ? FORM_INK[now.indexOf(f) % 4] : this.ink('--leaf'));
        const tally = new Map<Form, number>();
        const h = Math.round((wide * 2) / 3);
        g.clearRect(0, 0, wide, h + 26);
        const x = (v: number): number => 8 + ((v - 0.55) / 1.1) * (wide - 16);
        const y = (v: number): number => h - 6 - ((v - 0.55) / 1.1) * (h - 12);
        g.strokeStyle = this.ink('--line');
        g.strokeRect(0.5, 0.5, wide - 1, h - 1);
        g.setLineDash([4, 4]);
        g.beginPath();
        g.moveTo(x(1), 0);
        g.lineTo(x(1), h);
        g.moveTo(0, y(1));
        g.lineTo(wide, y(1));
        g.stroke();
        g.setLineDash([]);
        m.drawImage(this.land(w), 0, 0, wide, h);
        for (const a of list) {
          const f = now.length > 1 ? forme.member(this.kind, a.genes, w.zone(a.x, a.y)) : undefined;
          if (f) tally.set(f, (tally.get(f) ?? 0) + 1);
          g.fillStyle = ink(f);
          // La cartina resta chiara anche di notte.
          m.fillStyle = now.length > 1 ? g.fillStyle : '#4d6b34';
          g.globalAlpha = 0.75;
          g.beginPath();
          g.arc(x(a.genes.cold), y(a.genes.dry), 2.6, 0, 7);
          g.fill();
          m.strokeStyle = '#fffaf0';
          m.lineWidth = 1;
          m.beginPath();
          m.arc((a.x / W) * wide, (a.y / H) * h, 3, 0, 7);
          m.fill();
          m.stroke();
        }
        g.globalAlpha = 1;
        g.fillStyle = this.ink('--ink-2');
        g.textAlign = 'left';
        g.fillText('ama il caldo', 2, h + 17);
        g.fillText('regge la sete ↑', 6, 17);
        g.textAlign = 'right';
        g.fillText('regge il freddo →', wide - 2, h + 17);
        for (const [f, line] of lines) {
          const all = f.pure + f.mixed;
          line.textContent = `${tally.get(f) ?? 0} in vita${all >= 5 ? `, ${pct(f.mixed / all)} di accoppiamenti con altre forme` : ''}`;
        }
      };
    }
    // I punti si muovono, i pulsanti no: si ridisegna solo il necessario.
    if (Math.abs(w.time - this.painted) < 1) return;
    this.painted = w.time;
    this.paint?.();
  }

  private board(width: number, height: number, label: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = el('canvas');
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', label);
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = width * d;
    c.height = height * d;
    c.style.width = `${width}px`;
    c.style.height = `${height}px`;
    const g = c.getContext('2d')!;
    g.scale(d, d);
    g.font = '500 13px "Alegreya Sans", sans-serif';
    return [c, g];
  }

  /** Il colore d'ali più comune in una forma. */
  private hueOf(w: World, f: Form): number {
    let [sx, sy] = [0, 0];
    for (const a of w.animals) {
      if (speciesOf(a.kind) !== f.kind || w.stirpe.forme.member(f.kind, a.genes, w.zone(a.x, a.y)) !== f) continue;
      sx += Math.cos(a.genes.hue * Math.PI * 2);
      sy += Math.sin(a.genes.hue * Math.PI * 2);
    }
    return (Math.atan2(sy, sx) / (Math.PI * 2) + 1) % 1;
  }

  /** Una cartina pallida del prato: monti, terra arida, boschi e acqua. Si disegna una volta sola. */
  private land(w: World): HTMLCanvasElement {
    if (this.chart?.code === w.code) return this.chart.pic;
    const pic = el('canvas');
    pic.width = GW;
    pic.height = GH;
    const g = pic.getContext('2d')!;
    const img = g.createImageData(GW, GH);
    const { height, arid, forest, relief } = w.terra;
    const blend = (a: number[], b: number[], k: number): number[] => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, k)));
    for (let k = 0; k < GW * GH; k++) {
      let c = blend([214, 219, 178], [178, 193, 150], forest[k]);
      c = blend(c, [230, 206, 160], arid[k]);
      c = blend(c, [196, 190, 182], (height[k] - 0.3) * 1.8);
      c = blend(c, [246, 244, 240], (height[k] - 0.75) * 3);
      if (w.pond[k] < 1 || w.acqua.stream[k] < 0.4) c = [158, 190, 205];
      const s = 0.8 + relief[k] * 0.4;
      for (let i = 0; i < 3; i++) img.data[k * 4 + i] = c[i] * s;
      img.data[k * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.chart = { code: w.code, pic };
    return pic;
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
        : ({ vecchiaia: 'morte naturale', ferite: 'mort' + o + ' per le ferite', fame: 'mort' + o + ' di fame', gelo: 'mort' + o + ' di freddo', partito: 'partit' + o + ' altrove', veleno: 'uccis' + o + ' dal pesticida', debole: 'troppo debole: genitori parenti', sete: 'mort' + o + ' di sete', ibrido: 'mai nat' + o + ': genitori troppo diversi', caduto: 'cadut' + o + ' con il suo albero', disperso: 'non è tornat' + o + ' dal viaggio' } as Record<string, string>)[k.fate] ?? 'non c’è più';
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
