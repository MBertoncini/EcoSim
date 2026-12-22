import { ANIMALS, FLOWERS, SEASONS, type Kind } from '../sim/species.ts';
import { DAY, SEASON, World, YEAR, hueName, type Animal, type Counts, type Plant } from '../sim/world.ts';
import { css, hsl } from '../render/renderer.ts';
import { S, stamp } from '../render/sprites.ts';

export type Tool = 'osserva' | 'semina' | 'coccinella' | 'farfalla' | 'vespa' | 'pesticida';

export interface HudEvents {
  tool(t: Tool): void;
  rain(): void;
  drought(): void;
  speed(v: number): void;
  sound(): boolean;
  share(): Promise<boolean>;
  fresh(): void;
  species(k: keyof Counts): void;
  release(): void;
}

const HINTS: Record<Tool, string> = {
  osserva: '',
  semina: 'Clicca sul prato per seminare',
  coccinella: 'Clicca sul prato per liberare otto coccinelle',
  farfalla: 'Clicca sul prato per liberare otto farfalle',
  vespa: 'Clicca sul prato per introdurre il calabrone asiatico',
  pesticida: 'Clicca sul prato per spruzzare',
};

const CENSUS: { key: keyof Counts; label: string }[] = [
  { key: 'fiori', label: 'Fiori' },
  { key: 'afidi', label: 'Afidi' },
  { key: 'ape', label: 'Api' },
  { key: 'farfalla', label: 'Farfalle' },
  { key: 'bruco', label: 'Bruchi' },
  { key: 'crisalide', label: 'Crisalidi' },
  { key: 'coccinella', label: 'Coccinelle' },
  { key: 'formica', label: 'Formiche' },
  { key: 'ragno', label: 'Ragni' },
  { key: 'vespa', label: 'Calabroni' },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function portrait(size: number, cls = ''): HTMLCanvasElement {
  const c = el('canvas', cls);
  c.width = c.height = size * 2;
  c.setAttribute('aria-hidden', 'true');
  return c;
}

export class Hud {
  private when = el('p', 'stagione');
  private code = el('p', 'codice');
  private dial = portrait(84);
  private census = new Map<keyof Counts, { row: HTMLButtonElement; n: HTMLElement; curve: HTMLCanvasElement }>();
  private list = el('ol');
  private diaryBox = el('section', 'foglio diario');
  private card = el('aside', 'foglio cartellino');
  private hint = el('div', 'suggerimento');
  private toolButtons = new Map<Tool, HTMLButtonElement>();
  private speedButtons = new Map<number, HTMLButtonElement>();
  private lastDiary = '';
  private cardFor = 0;
  private toastTimer = 0;
  private tool: Tool = 'osserva';

  constructor(
    private root: HTMLElement,
    private atlas: HTMLCanvasElement,
    private on: HudEvents,
  ) {
    const head = el('header', 'foglio cartiglio');
    const words = el('div');
    words.append(el('h1', '', 'EcoSim'), this.when, this.code);
    head.append(this.dial, words);

    const panel = el('nav', 'foglio censimento');
    panel.setAttribute('aria-label', 'Censimento delle specie');
    for (const { key, label } of CENSUS) {
      const row = el('button');
      row.title = key === 'afidi' ? 'Vai alla pianta con più afidi' : `Segui: ${label.toLowerCase()}`;
      const fig = portrait(34, 'fig');
      this.figure(fig, key);
      const voice = el('span', 'voce');
      const curve = el('canvas', 'curva');
      curve.width = 260;
      curve.height = 28;
      voice.append(el('b', '', label), curve);
      const n = el('span', 'n', '0');
      row.setAttribute('aria-label', label);
      row.append(fig, voice, n);
      row.onclick = () => on.species(key);
      panel.append(row);
      this.census.set(key, { row, n, curve });
    }

    const dh = el('header');
    const more = el('button', '', 'Tutto');
    more.onclick = () => {
      const open = this.diaryBox.classList.toggle('aperto');
      more.textContent = open ? 'Riduci' : 'Tutto';
      this.lastDiary = '';
    };
    dh.append(el('h2', '', 'Diario del prato'), more);
    this.diaryBox.append(dh, this.list);

    this.card.hidden = true;
    this.hint.hidden = true;
    this.hint.setAttribute('role', 'status');
    root.append(head, panel, this.diaryBox, this.card, this.hint, this.toolbar());
  }

  private toolbar(): HTMLElement {
    const bar = el('div', 'foglio strumenti');
    const group = (cls = ''): HTMLElement => {
      const g = el('div', `gruppo ${cls}`);
      bar.append(g);
      return g;
    };
    const button = (parent: HTMLElement, label: string, title: string, draw: ((c: HTMLCanvasElement) => void) | null, click: (b: HTMLButtonElement) => void): HTMLButtonElement => {
      const b = el('button');
      b.title = title;
      if (draw) {
        const c = portrait(32);
        draw(c);
        b.append(c);
      }
      b.append(el('span', '', label));
      b.onclick = () => click(b);
      parent.append(b);
      return b;
    };
    const armed = (parent: HTMLElement, t: Tool, label: string, title: string, draw: (c: HTMLCanvasElement) => void): void => {
      this.toolButtons.set(t, button(parent, label, title, draw, () => on.tool(this.tool === t ? 'osserva' : t)));
    };
    const on = this.on;

    const time = group('tempo');
    for (const [v, label, title] of [[0, 'II', 'Pausa (spazio)'], [1, '1×', 'Tempo naturale (1)'], [4, '4×', 'Più veloce (2)'], [16, '16×', 'Molto veloce (3)']] as const) {
      this.speedButtons.set(v, button(time, label, title, null, () => on.speed(v)));
    }
    const life = group();
    armed(life, 'semina', 'Semina', 'Semina un gruppo di fiori', (c) => {
      this.put(c, S.petals + 2, 1, css(hsl(0.62, 0.72, 0.62)));
      this.put(c, S.heart + 2, 1);
    });
    armed(life, 'farfalla', 'Farfalle', 'Libera otto farfalle', (c) => this.figure(c, 'farfalla', 0.12));
    armed(life, 'coccinella', 'Coccinelle', 'Libera otto coccinelle', (c) => this.figure(c, 'coccinella'));
    const sky = group();
    button(sky, 'Pioggia', 'Fai piovere', (c) => this.drop(c), () => on.rain());
    button(sky, 'Siccità', 'Comincia una siccità', (c) => this.sun(c), () => on.drought());
    const harm = group();
    armed(harm, 'pesticida', 'Pesticida', 'Uccide gli insetti in una zona, utili compresi', (c) => this.bottle(c));
    armed(harm, 'vespa', 'Calabrone', 'Introduci Vespa velutina, predatrice di api', (c) => this.figure(c, 'vespa'));
    const misc = group();
    const sound = button(misc, 'Suoni', 'Attiva i suoni del prato', (c) => this.note(c), (b) => b.setAttribute('aria-pressed', String(on.sound())));
    sound.setAttribute('aria-pressed', 'false');
    button(misc, 'Nuovo', 'Nuovo prato', (c) => this.sprout(c), () => on.fresh());
    button(misc, 'Link', 'Copia il link a questo prato', (c) => this.link(c), async () => this.toast((await on.share()) ? 'Link copiato: chi lo apre parte dallo stesso prato' : 'Copia l’indirizzo dalla barra del browser'));
    return bar;
  }

  // ------------------------------------------------------------- figurine

  private put(c: HTMLCanvasElement, cell: number, k = 1, tint?: string, dx = 0, dy = 0, opts: { rot?: number; flip?: boolean; squash?: number } = {}): void {
    const s = c.width;
    stamp(c.getContext('2d')!, this.atlas, cell, s / 2 + dx * s, s / 2 + dy * s, s * k, { tint, ...opts });
  }

  figure(c: HTMLCanvasElement, key: keyof Counts, hue = 0.12): void {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    switch (key) {
      case 'fiori':
        this.put(c, S.petals, 1, css(hsl(0.01, 0.82, 0.58)));
        this.put(c, S.heart, 1);
        break;
      case 'afidi':
        this.put(c, S.aphid, 0.62, undefined, -0.18, 0.12);
        this.put(c, S.aphid, 0.72, undefined, 0.16, -0.08);
        break;
      case 'ape':
      case 'vespa':
        this.put(c, S.beeWing, 0.56, undefined, 0.24, -0.02);
        this.put(c, S.beeWing, 0.56, undefined, -0.24, -0.02, { flip: true });
        this.put(c, key === 'ape' ? S.bee : S.hornet, 0.86);
        break;
      case 'farfalla': {
        const t = css(hsl(hue, 0.78, 0.66));
        this.put(c, S.wing, 0.54, t, 0.25);
        this.put(c, S.wing, 0.54, t, -0.25, 0, { flip: true });
        this.put(c, S.butterflyBody, 0.36);
        break;
      }
      case 'bruco':
        for (let i = 0; i < 6; i++) this.put(c, i === 5 ? S.larvaHead : S.segment, 0.27, undefined, -0.36 + i * 0.145, 0.06 - Math.sin(i * 1.25) * 0.08);
        break;
      case 'crisalide':
        this.put(c, S.chrysalis, 0.96);
        break;
      case 'coccinella':
        this.put(c, S.ladybug, 0.9);
        break;
      case 'formica':
        this.put(c, S.ant, 0.96);
        break;
      case 'ragno':
        this.put(c, S.spider, 0.96);
        break;
    }
  }

  private flowerFigure(c: HTMLCanvasElement, p: Plant): void {
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    const f = FLOWERS[p.sp];
    this.put(c, S.stem + p.sp, 0.96, undefined, 0, 0.14);
    this.put(c, S.petals + p.sp, 0.56, css(hsl(p.hue, f.sat, Math.max(f.light, 0.6))), 0, -0.22);
    this.put(c, S.heart + p.sp, 0.56, undefined, 0, -0.22);
  }

  private pen(c: HTMLCanvasElement): CanvasRenderingContext2D {
    const g = c.getContext('2d')!;
    g.lineWidth = 3.4;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#8b7a62';
    return g;
  }
  private drop(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    for (const [x, y, k] of [[24, 12, 1], [43, 25, 0.7]]) {
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 17 * k, y + 22 * k, x + 13 * k, y + 38 * k, x, y + 38 * k);
      g.bezierCurveTo(x - 13 * k, y + 38 * k, x - 17 * k, y + 22 * k, x, y);
      g.fillStyle = '#7fb0c4';
      g.fill();
      g.stroke();
    }
  }
  private sun(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.beginPath();
    g.arc(32, 32, 12, 0, 7);
    g.fillStyle = '#e8a93a';
    g.fill();
    g.stroke();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.beginPath();
      g.moveTo(32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18);
      g.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26);
      g.stroke();
    }
  }
  private bottle(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.beginPath();
    g.roundRect(18, 26, 26, 32, 5);
    g.fillStyle = '#b9c25a';
    g.fill();
    g.stroke();
    g.strokeRect(25, 14, 12, 12);
    g.beginPath();
    g.moveTo(25, 14);
    g.lineTo(14, 14);
    for (const y of [6, 14, 22]) {
      g.moveTo(8, y);
      g.lineTo(7, y);
    }
    g.stroke();
  }
  private note(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.beginPath();
    g.moveTo(24, 46);
    g.lineTo(24, 15);
    g.lineTo(48, 10);
    g.lineTo(48, 40);
    g.stroke();
    g.fillStyle = '#8b7a62';
    for (const [x, y] of [[18, 47], [42, 41]]) {
      g.beginPath();
      g.ellipse(x, y, 8, 6, -0.3, 0, 7);
      g.fill();
    }
  }
  private sprout(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.fillStyle = '#86a35a';
    for (const s of [1, -1]) {
      g.beginPath();
      g.moveTo(32, 34);
      g.quadraticCurveTo(32 + s * 6, 10, 32 + s * 26, 12);
      g.quadraticCurveTo(32 + s * 24, 34, 32, 34);
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.moveTo(32, 34);
    g.lineTo(32, 56);
    g.stroke();
  }
  private link(c: HTMLCanvasElement): void {
    const g = this.pen(c);
    g.lineWidth = 5;
    g.translate(32, 32);
    g.rotate(-0.7);
    for (const x of [-25, -3]) {
      g.beginPath();
      g.roundRect(x, -9, 28, 18, 9);
      g.stroke();
    }
  }

  // -------------------------------------------------------- aggiornamento

  setTool(t: Tool): void {
    this.tool = t;
    for (const [k, b] of this.toolButtons) b.setAttribute('aria-pressed', String(k === t));
    window.clearTimeout(this.toastTimer);
    this.hint.textContent = HINTS[t];
    this.hint.hidden = t === 'osserva';
  }
  setSpeed(v: number): void {
    for (const [k, b] of this.speedButtons) b.setAttribute('aria-pressed', String(k === v));
  }
  toast(text: string): void {
    this.hint.textContent = text;
    this.hint.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.setTool(this.tool), 2600);
  }

  update(w: World, animal: Animal | undefined, plant: Plant | undefined): void {
    document.body.classList.toggle('notte', w.light < 0.32);
    const day = Math.floor((w.time % SEASON) / DAY) + 1;
    const h = Math.floor(w.hour);
    this.when.textContent = `${SEASONS[w.season]}, giorno ${day}, ore ${h}`;
    this.code.textContent = `Anno ${w.year}, prato «${w.code}»`;
    this.drawDial(w);
    const now = w.counts();
    for (const { key } of CENSUS) {
      const c = this.census.get(key)!;
      c.row.hidden = key === 'vespa' && now.vespa === 0;
      c.n.textContent = String(now[key]);
      c.row.classList.toggle('assente', now[key] === 0);
      if (!c.row.hidden) this.curve(c.curve, w.history, key);
    }
    this.drawDiary(w);
    this.drawCard(w, animal, plant);
  }

  private drawDial(w: World): void {
    const c = this.dial;
    const g = c.getContext('2d')!;
    const s = c.width / 2;
    const ink = getComputedStyle(document.body).getPropertyValue('--ink');
    g.clearRect(0, 0, c.width, c.height);
    // Anello: l'anno. Centro: il cielo di adesso.
    ['#a9bf6c', '#e3b549', '#c0733a', '#b4c3cd'].forEach((col, i) => {
      g.beginPath();
      g.arc(s, s, s * 0.86, (i / 4) * Math.PI * 2 - Math.PI / 2 + 0.03, ((i + 1) / 4) * Math.PI * 2 - Math.PI / 2 - 0.03);
      g.strokeStyle = col;
      g.lineWidth = s * 0.13;
      g.stroke();
    });
    const a = w.yearPhase * Math.PI * 2 - Math.PI / 2;
    g.beginPath();
    g.moveTo(s + Math.cos(a) * s * 0.74, s + Math.sin(a) * s * 0.74);
    g.lineTo(s + Math.cos(a) * s * 0.98, s + Math.sin(a) * s * 0.98);
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.stroke();
    g.save();
    g.beginPath();
    g.arc(s, s, s * 0.68, 0, 7);
    g.clip();
    g.fillStyle = css(hsl(0.57, 0.42, 0.16 + 0.6 * w.light));
    g.fillRect(0, 0, c.width, c.height);
    const orb = ((w.hour - 6) / 24) * Math.PI * 2;
    for (const [phase, col, r] of [[0, '#f2bf4e', 0.17], [Math.PI, '#f3eddc', 0.12]] as const) {
      g.beginPath();
      g.arc(s - Math.cos(orb + phase) * s * 0.44, s * 1.16 - Math.sin(orb + phase) * s * 0.52, s * r, 0, 7);
      g.fillStyle = col;
      g.fill();
    }
    g.fillStyle = w.snow > 0.3 ? '#e6ecef' : '#7f9450';
    g.beginPath();
    g.ellipse(s, s * 1.62, s * 0.95, s * 0.46, 0, 0, 7);
    g.fill();
    g.restore();
  }

  private curve(c: HTMLCanvasElement, hist: Counts[], key: keyof Counts): void {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    if (hist.length < 2) return;
    let max = 1;
    for (const p of hist) max = Math.max(max, p[key]);
    g.beginPath();
    hist.forEach((p, i) => {
      const x = (i / (hist.length - 1)) * (c.width - 6) + 2;
      const y = c.height - 3 - (p[key] / max) * (c.height - 7);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.strokeStyle = getComputedStyle(document.body).getPropertyValue('--ink-2');
    g.lineWidth = 2.2;
    g.lineJoin = 'round';
    g.stroke();
  }

  private drawDiary(w: World): void {
    const last = w.diary[w.diary.length - 1];
    const key = `${w.code}${w.diary.length}${last?.time}`;
    if (key === this.lastDiary) return;
    this.lastDiary = key;
    const n = this.diaryBox.classList.contains('aperto') ? 80 : 3;
    this.list.replaceChildren(
      ...w.diary
        .slice(-n)
        .reverse()
        .map((d) => {
          const li = el('li', d.tone);
          const t = Math.floor((d.time % YEAR) / DAY) + 1;
          li.append(el('time', '', `a.${Math.floor(d.time / YEAR) + 1} g.${t}`), el('span', '', d.text));
          return li;
        }),
    );
  }

  private drawCard(w: World, a: Animal | undefined, p: Plant | undefined): void {
    this.card.hidden = !a && !p;
    if (!a && !p) {
      this.cardFor = 0;
      return;
    }
    const id = (a ?? p)!.id;
    const key = a ? id + Object.keys(ANIMALS).indexOf(a.kind) / 10 : id;
    if (this.cardFor !== key) {
      this.cardFor = key;
      const pic = portrait(92, 'ritratto');
      if (a) this.figure(pic, a.kind, a.genes.hue);
      else this.flowerFigure(pic, p!);
      const head = el('div', 'testa');
      const t = el('div');
      const info = a ? ANIMALS[a.kind] : FLOWERS[p!.sp];
      t.append(el('h2', '', a ? a.name : info.name), el('em', '', info.latin));
      head.append(pic, t);
      const acts = el('div', 'azioni');
      const bye = el('button', '', 'Lascia andare');
      bye.onclick = () => this.on.release();
      acts.append(bye);
      this.card.replaceChildren(head, el('p', 'fa'), el('dl'), acts);
    }
    const dl = this.card.querySelector('dl')!;
    const doing = this.card.querySelector('.fa')!;
    const rows: [string, string | Node][] = [];
    const bar = (v: number): Node => {
      const b = el('span', 'barra');
      const i = el('i');
      i.style.width = `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
      b.append(i);
      return b;
    };
    const tint = (h: number, s: number, l: number): Node => {
      const b = el('span', 'tinta');
      b.style.background = css(hsl(h, s, l));
      b.title = hueName(h);
      return b;
    };
    if (a) {
      doing.textContent = a.state.charAt(0).toUpperCase() + a.state.slice(1);
      const worker = a.kind === 'ape' || a.kind === 'formica';
      rows.push(['Specie', ANIMALS[a.kind].name], ['Sesso', worker ? 'operaia' : a.female ? 'femmina' : 'maschio']);
      if (a.kind !== 'crisalide') rows.push(['Energia', bar(a.energy)]);
      if (a.kind === 'bruco' || a.kind === 'crisalide') rows.push(['Sviluppo', bar(a.load)]);
      else rows.push(['Età', `${(a.age / DAY).toFixed(1).replace('.', ',')} giorni`]);
      if (a.mother) rows.push([worker ? 'Figlia di' : 'Genitori', a.father ? `${a.mother} e ${a.father}` : a.mother]);
      if (!worker && a.kind !== 'bruco' && a.kind !== 'crisalide') rows.push(['Figli', String(a.children)]);
      rows.push(['Generazione', String(a.gen)]);
      if (a.kind === 'farfalla' || a.kind === 'bruco' || a.kind === 'crisalide') rows.push(['Colore delle ali', tint(a.genes.hue, 0.78, 0.6)]);
    } else if (p) {
      doing.textContent = p.health < 0.35 ? 'Sta appassendo' : p.bloom > 0.5 ? (p.pollinated ? 'Impollinato, prepara i semi' : 'In fiore, aspetta un insetto') : p.size < 0.55 ? 'Germoglio' : w.act < 0.3 ? 'Riposa sotto la brina' : 'Mette foglie';
      rows.push(['Salute', bar(p.health)], ['Nettare', bar(p.nectar)], ['Afidi', String(Math.round(p.aphids))]);
      if (p.guards > 0.5) rows.push(['Afidi protetti da', 'formiche']);
      rows.push(['Generazione', String(p.gen)], ['Colore', tint(p.hue, FLOWERS[p.sp].sat, FLOWERS[p.sp].light)]);
    }
    dl.replaceChildren(
      ...rows.flatMap(([k, v]) => {
        const dd = el('dd');
        dd.append(v);
        return [el('dt', '', k), dd];
      }),
    );
  }

  toggle(): void {
    this.root.classList.toggle('via');
  }
}

export const isAnimal = (k: keyof Counts): k is Kind => k !== 'fiori' && k !== 'afidi';
