import { UNGULATI } from '../sim/cervelli/ungulati.ts';
import { LASCIA, NONFUGGE, PENSA } from '../sim/cervello.ts';
import { PICCOLI } from '../sim/cervelli/piccoli.ts';
import type { Sonar } from '../sim/cervelli/pipistrello.ts';
import { RAPACI, credenza, siSente } from '../sim/cervelli/rapaci.ts';
import { BECCHI, saDiSe } from '../sim/cervelli/corvo-cicogna-picchio.ts';
import { UCCELLETTI, conArco, credono, sanno } from '../sim/cervelli/uccelletti.ts';
import { ANIMALS, VERT, type Kind } from '../sim/species.ts';
import { accese, stimoli, type Gruppo, type Zona } from '../sim/stimoli.ts';
import { dist, type Animal, type World } from '../sim/world.ts';
import { crede, gangli, sa, sceglie } from './cervello-insetti.ts';
import { immaginaInVolo } from './volo-immaginato.ts';

/**
 * Il cervello di un animale, da guardare mentre pensa: cosa gli arriva, quali parti si accendono, che strade prova in testa e quale prende.
 * Le forme sono quelle vere, semplificate: nel lupo comanda il naso, nella lepre occhi e orecchie, negli uccelli gli occhi,
 * negli insetti una fila di gangli lungo il corpo.
 */
type Ctx = CanvasRenderingContext2D;
type Punto = readonly [number, number, number, number];
interface Forma {
  /** Il contorno, in un riquadro 300 × 170. */
  sagoma: string;
  /** Solchi e confini. */
  solchi: string;
  /** Centro e raggi di ogni zona. Chi non ne ha una non la mostra. */
  zone: Partial<Record<Zona, Punto>>;
}
const MAMMIFERO: Forma = {
  sagoma: 'M44 104C28 100 24 86 38 78 48 72 60 76 70 78 78 48 112 28 152 28 194 28 222 46 230 74 248 72 266 84 264 104 262 122 244 130 228 126 226 138 230 150 238 162L212 164C208 150 200 140 190 134 160 142 122 140 100 126 82 124 70 116 64 106 58 108 50 107 44 104Z',
  solchi: 'M70 78C76 90 72 100 64 106M92 58C106 66 104 82 92 92M122 36C124 56 142 60 138 78 134 92 118 94 112 108M162 32C158 50 176 56 172 74 170 86 156 90 158 104M198 44C190 58 206 68 198 82 192 92 182 94 186 110M106 118C130 108 160 118 188 114M230 74C216 88 216 112 228 126M238 82C232 94 234 108 240 124M250 82C246 94 248 106 252 122',
  zone: { olfatto: [46, 90, 22, 13], scelta: [92, 74, 26, 24], moto: [246, 101, 19, 25], vista: [204, 66, 25, 22], udito: [146, 98, 27, 15], memoria: [186, 98, 21, 14], paura: [116, 114, 17, 11], fame: [154, 124, 20, 9] },
};
const FORME = {
  lupo: { ...MAMMIFERO },
  // Liscio, stretto davanti, con gli occhi e le orecchie che occupano quasi tutto il dietro.
  liscio: {
    sagoma: 'M36 106C22 102 22 88 36 84 48 80 60 86 70 90 86 62 122 44 160 44 196 44 220 56 228 78 248 74 268 88 266 108 262 124 244 130 228 126 226 138 230 150 238 162L212 164C208 150 200 142 190 134 158 142 116 140 94 126 78 122 66 116 58 108 50 110 42 109 36 106Z',
    solchi: 'M70 90C74 98 68 106 58 108M98 126C120 112 156 118 188 114M230 78C216 90 216 114 228 126M240 84C234 96 236 110 242 125M252 84C248 96 250 108 254 121',
    zone: { olfatto: [42, 97, 16, 10], scelta: [92, 92, 20, 19], moto: [247, 103, 18, 23], vista: [196, 74, 31, 23], udito: [146, 88, 28, 19], memoria: [186, 104, 18, 10], paura: [112, 116, 18, 10], fame: [154, 125, 20, 9] },
  },
  uccello: {
    sagoma: 'M44 98C38 94 40 86 50 84 54 48 96 24 142 30 176 34 196 50 200 70 222 58 252 66 256 92 256 112 238 124 220 122 220 136 224 150 232 162L206 164C202 148 194 140 184 136 178 146 146 148 134 134 104 132 66 124 58 100 53 101 48 101 44 98Z',
    solchi: 'M134 134C128 112 150 98 172 102 192 106 194 126 184 136M200 70C194 86 204 108 220 122M212 70C206 84 214 102 226 116M226 68C220 82 228 98 238 112M76 58C100 50 130 54 150 70',
    zone: { olfatto: [48, 92, 9, 7], scelta: [92, 68, 32, 25], moto: [228, 92, 22, 25], vista: [160, 121, 25, 17], udito: [176, 86, 16, 13], memoria: [140, 52, 25, 15], paura: [96, 108, 22, 12], fame: [128, 122, 11, 9] },
  },
  rettile: {
    sagoma: 'M20 92C14 84 22 76 34 80L74 86C84 66 112 60 134 72 144 56 176 56 184 76 198 70 212 78 214 90L280 96 280 110 212 112C190 124 150 126 132 114 112 122 86 116 74 100L34 98C28 98 24 96 20 92Z',
    solchi: 'M74 86C70 92 70 96 74 100M134 72C126 86 126 102 132 114M184 76C176 90 178 106 186 118',
    zone: { olfatto: [36, 89, 18, 9], scelta: [92, 82, 15, 13], memoria: [116, 80, 13, 11], paura: [106, 104, 21, 9], vista: [158, 78, 23, 15], udito: [160, 98, 16, 7], fame: [150, 114, 18, 7], moto: [204, 95, 15, 14] },
  },
  insetto: {
    sagoma: 'M20 70C22 46 44 38 58 54 64 40 88 40 94 54 108 38 130 46 132 70 130 94 108 102 94 88 90 96 86 98 84 104 96 106 102 114 100 120L128 118C132 98 164 98 168 116L184 116C188 98 218 98 222 116L236 117C240 106 258 106 260 117L284 119 284 125 260 126C258 136 240 136 236 126L222 126C218 142 188 142 184 126L168 126C164 142 132 142 128 126L98 127C92 138 62 138 56 126 52 116 60 106 70 104 68 98 64 96 58 88 44 102 22 94 20 70Z',
    solchi: 'M58 54C54 66 54 78 58 88M94 54C98 66 98 78 94 88M64 68C70 62 82 62 88 68M62 106C70 110 84 110 92 106',
    zone: { vista: [36, 70, 15, 20], memoria: [76, 56, 15, 10], scelta: [76, 74, 13, 8], olfatto: [76, 91, 12, 7], fame: [78, 120, 19, 10], moto: [148, 121, 19, 14], udito: [203, 121, 18, 14], paura: [248, 121, 11, 9] },
  },
} satisfies Record<string, Forma>;
const LISCI = new Set<Kind>(['lepre', 'topo', 'riccio', 'scoiattolo', 'marmotta', 'pipistrello']);
const STRISCIA = new Set<Kind>(['lucertola', 'biscia', 'vipera', 'rana', 'scardola', 'trota', 'luccio']);
type Tipo = keyof typeof FORME;
export const tipo = (k: Kind): Tipo => (STRISCIA.has(k) ? 'rettile' : !(k in VERT) ? 'insetto' : ANIMALS[k].flies && k !== 'pipistrello' ? 'uccello' : LISCI.has(k) ? 'liscio' : 'lupo');

const NOMI: Record<Zona, string> = { olfatto: 'odori', vista: 'vista', udito: 'suoni', memoria: 'memoria', paura: 'paura', fame: 'bisogni', moto: 'corpo', scelta: 'scelta' };
const NOMI_INSETTO: Partial<Record<Zona, string>> = { olfatto: 'antenne', udito: 'vibrazioni', moto: 'zampe' };
const TINTE: Record<Zona, string> = { olfatto: '#b8862b', vista: '#3f7fa0', udito: '#6a68a8', memoria: '#8c5a83', paura: '#b8361d', fame: '#c9682a', moto: '#5d8038', scelta: '#d9a520' };
/** Beve, dorme o cova: le strade di prima non contano più. */
const FERMO = /^(beve|dorme|cova|riposa|sverna|in letargo)/;
/** Un uccellino che si accoppia o dà l’allarme ha ancora in testa le strade di quando cercava da mangiare: non sono quelle di adesso. */
const altrove = (a: Animal): boolean => /^si accoppia/.test(a.state) || (/allarme/.test(a.state) && !a.cervello?.idee.some((i) => /allarme/.test(i.nome)));
const GRUPPI: [Gruppo, string][] = [['dentro', 'Dentro di sé'], ['simili', 'I suoi simili'], ['altri', 'Le altre specie'], ['luogo', 'Il luogo']];

const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const maiuscola = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const L = 300;
const A = 170;

export class Pensieri {
  readonly box = el('div', 'pensieri');
  private tela = el('canvas');
  private gruppi = new Map<Gruppo, HTMLElement>();
  private crede = el('p', 'crede');
  private titolo = el('h3');
  private strade = el('ol', 'strade');
  private sa = el('p', 'sa');
  private luce: Record<Zona, number> = { olfatto: 0, vista: 0, udito: 0, memoria: 0, paura: 0, fame: 0, moto: 0, scelta: 0 };
  private meta = this.luce;
  private chi = 0;
  private quando = -1;
  private chiE: Animal | null = null;
  private inchiostro = '#33271d';
  private carta = '#f3ead6';

  constructor() {
    this.tela.width = L * 2;
    this.tela.height = A * 2;
    this.tela.setAttribute('role', 'img');
    const arriva = el('div', 'arriva');
    for (const [g, nome] of GRUPPI) {
      const d = el('div');
      const l = el('ul');
      d.append(el('h3', '', nome), l);
      this.gruppi.set(g, l);
      arriva.append(d);
    }
    this.box.append(this.tela, arriva, this.crede, this.titolo, this.strade, this.sa);
  }

  /** Il testo, poche volte al secondo. */
  draw(w: World, a: Animal): void {
    const nuovo = this.chi !== a.id;
    this.chi = a.id;
    this.chiE = a;
    const stile = getComputedStyle(this.box);
    this.inchiostro = stile.getPropertyValue('--ink').trim() || '#33271d';
    this.carta = stile.getPropertyValue('--paper').trim() || '#f3ead6';
    const s = stimoli(w, a);
    this.meta = accese(a, s);
    if (nuovo) this.luce = { ...this.meta };
    for (const [g] of GRUPPI) {
      const righe = s.filter((x) => x.gruppo === g).sort((p, q) => q.forza - p.forza).slice(0, 4).map((x) => {
        const li = el('li', '', x.nome);
        li.style.setProperty('--quanto', `${Math.round(x.forza * 100)}%`);
        li.style.setProperty('--tinta', TINTE[x.zona]);
        return li;
      });
      this.gruppi.get(g)!.replaceChildren(...(righe.length ? righe : [el('li', 'niente', 'niente')]));
    }
    this.pensa(a);
  }
  /** La luce, venti volte al secondo: una zona si accende e si spegne piano. */
  batti(ora: number): void {
    const dt = ora - this.quando;
    if (!this.chiE || (dt >= 0 && dt < 0.045)) return;
    this.quando = ora;
    const k = calmo.matches || dt < 0 ? 1 : 1 - Math.exp(-dt * 5);
    for (const z in this.luce) this.luce[z as Zona] += (this.meta[z as Zona] - this.luce[z as Zona]) * k;
    this.dipingi(this.chiE, ora);
  }

  /** Chi ha solo gangli pesa ciò che può fare adesso, anche senza nessuno davanti. */
  private pesa(a: Animal): void {
    const idee = sceglie(a) ? a.cervello!.idee : [];
    this.crede.textContent = crede(a);
    this.crede.hidden = !this.crede.textContent;
    this.strade.hidden = !idee.length;
    this.titolo.textContent = idee.length ? 'Cosa può fare adesso' : 'Nessuna scelta adesso';
    const [alto, basso] = [idee[0]?.vale, idee[idee.length - 1]?.vale];
    this.strade.replaceChildren(
      ...idee.map((i, n) => {
        const li = el('li', n ? '' : 'scelta');
        li.append(el('span', '', maiuscola(i.nome)), el('small', '', `${i.dice}: ${Math.round(i.riesce * 100)} su 100`));
        li.style.setProperty('--quanto', `${Math.round(18 + 82 * (alto - basso < 1e-6 ? 1 : (i.vale - basso) / (alto - basso)))}%`);
        return li;
      }),
    );
    this.sa.textContent = sa(a);
  }
  private pensa(a: Animal): void {
    if (gangli(a)) return this.pesa(a);
    const c = a.cervello;
    const t = c?.traccia;
    const vola = RAPACI.has(a.kind);
    const piccolo = UCCELLETTI.has(a.kind);
    // C'è chi sceglie anche quando non ha davanti nessuno: dove volare, cosa mangiare, se alzare la testa o finire il boccone.
    const vivo = !!c?.idee.length && !rientra(a) && !FERMO.test(a.state) && !(piccolo && altrove(a)) && (!!t || vola || UNGULATI.has(a.kind) || !!c.idee[0].dice);
    this.crede.hidden = !t;
    if (t) {
      const d = Math.round(dist(t.x - a.x, t.y - a.y));
      const chi = t.name;
      this.crede.textContent = t.sicuro > 0.9 ? `Sa dov’è ${chi}: a ${d} passi.` : `Non percepisce più ${chi}. Crede che sia a ${d} passi, ed è ${t.sicuro > 0.6 ? 'abbastanza sicuro' : 'sempre meno sicuro'}.`.replace('sicuro', a.female ? 'sicura' : 'sicuro').replace(/meno sicuro/, a.female ? 'meno sicura' : 'meno sicuro');
      if (vola) this.crede.textContent = credenza(a) || this.crede.textContent;
    }
    if (piccolo) {
      this.crede.textContent = vivo ? credono(a) : '';
      this.crede.hidden = !this.crede.textContent;
    }
    this.strade.hidden = !vivo;
    this.titolo.textContent = vivo ? 'Le strade che immagina' : PENSA.has(a.kind) || BECCHI.has(a.kind) || piccolo || PICCOLI.has(a.kind) || a.kind === 'pipistrello' ? 'Nessuna scelta difficile adesso' : 'Cosa fa';
    if (vivo) {
      const caccia = !!t && a.target === t.id;
      const [alto, basso] = [c!.idee[0].vale, c!.idee[c!.idee.length - 1].vale];
      this.strade.replaceChildren(
        ...c!.idee.map((i) => {
          const li = el('li', i.nome === c!.scelta?.nome ? 'scelta' : '');
          const nome = i.nome === NONFUGGE ? 'continuare ciò che fa' : i.nome;
          const dice = i.dice ?? (i.nome === LASCIA ? 'risparmia il fiato' : `${caccia ? 'la prende' : t ? 'se la cava' : 'nessuno lo sorprende'} ${Math.round(i.riesce * 100)} su 100`);
          li.append(el('span', '', maiuscola(nome)), el('small', dice.length > 24 ? 'lungo' : '', dice));
          li.style.setProperty('--quanto', `${Math.round(18 + 82 * (alto - basso < 1e-6 ? 1 : (i.vale - basso) / (alto - basso)))}%`);
          return li;
        }),
      );
    }
    // Cosa sa del proprio corpo, e cosa gli hanno insegnato le volte passate.
    const frasi: string[] = [];
    if (c && PENSA.has(a.kind)) {
      if (Math.abs(c.corsa - 1) > 0.05) frasi.push(c.corsa > 1 ? 'Sa di correre più della media.' : 'Sa di correre meno della media.');
      frasi.push(vola ? siSente(a) : a.breath < 0.35 ? 'Sente che il fiato sta finendo.' : a.breath < 0.75 ? 'Sente di aver già speso fiato.' : 'Si sente in forze.');
      const p = t && c.prove[t.kind];
      if (p && p.si + p.no >= 1 && a.kind in VERT && t.kind in VERT) {
        const n = Math.round(p.si + p.no);
        frasi.push(`Con ${ANIMALS[t.kind].plural.toLowerCase()} gli è andata bene ${Math.round(p.si)} volte su ${n}.`.replace(' gli ', a.female ? ' le ' : ' gli '));
      }
    } else if (BECCHI.has(a.kind)) frasi.push(saDiSe(a));
    else if (piccolo) frasi.push(sanno(a) || 'Pensa in fretta: ha sempre fame.');
    else if (!PENSA.has(a.kind) && !PICCOLI.has(a.kind) && a.kind !== 'pipistrello') frasi.push('Per ora sceglie d’istinto: non immagina ancora le conseguenze.');
    this.sa.textContent = frasi.join(' ');
  }

  private dipingi(a: Animal, ora: number): void {
    const g = this.tela.getContext('2d')!;
    const { inchiostro, carta } = this;
    const f: Forma = FORME[tipo(a.kind)];
    const insetto = tipo(a.kind) === 'insetto';
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, L, A);
    const corpo = new Path2D(f.sagoma);
    g.save();
    g.clip(corpo);
    const base = g.createLinearGradient(0, 24, 0, 160);
    base.addColorStop(0, '#ecd0b4');
    base.addColorStop(1, '#c99f84');
    g.fillStyle = base;
    g.fillRect(0, 0, L, A);
    // Pennellate: poche, larghe, sempre le stesse.
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const [x, y] = [(i * 73.7) % L, 24 + ((i * 41.3) % 140)];
      g.strokeStyle = i % 3 ? 'rgba(255,240,220,.13)' : 'rgba(120,70,50,.1)';
      g.lineWidth = 7 + (i % 4) * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 14, y - 8 + (i % 5) * 3, x + 30, y + 3);
      g.stroke();
    }
    for (const [z, [x, y, rx, ry]] of Object.entries(f.zone) as [Zona, Punto][]) {
      const v = this.luce[z];
      const batte = calmo.matches ? 1 : 0.9 + 0.1 * Math.sin(ora * (1.6 + 4 * v) + x);
      g.save();
      g.translate(x, y);
      g.scale(rx * 1.45, ry * 1.45);
      const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      c.addColorStop(0, TINTE[z]);
      c.addColorStop(0.55, TINTE[z] + 'cc');
      c.addColorStop(1, TINTE[z] + '00');
      g.globalAlpha = (0.1 + 0.9 * v) * batte;
      g.fillStyle = c;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    g.restore();
    g.strokeStyle = 'rgba(92,48,34,.42)';
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    g.stroke(new Path2D(f.solchi));
    g.strokeStyle = inchiostro;
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.stroke(corpo);
    // I nomi stanno fuori, sopra o sotto la loro zona: si leggono solo quelli accesi.
    g.font = '600 12.5px "Alegreya Sans", sans-serif';
    g.textAlign = 'center';
    const messi: [number, number, number][] = [];
    for (const [z, [x, y]] of (Object.entries(f.zone) as [Zona, Punto][]).sort((p, q) => this.luce[q[0]] - this.luce[p[0]])) {
      if (this.luce[z] < 0.22) continue;
      const nome = (insetto && NOMI_INSETTO[z]) || NOMI[z];
      const largo = g.measureText(nome).width / 2 + 5;
      const su = y < 96 || (z === 'moto' && !insetto);
      const ty = su ? 15 : 166;
      const tx = Math.min(L - largo, Math.max(largo, x));
      if (messi.some(([mx, my, ml]) => my === ty && Math.abs(mx - tx) < ml + largo)) continue;
      messi.push([tx, ty, largo]);
      g.globalAlpha = 0.35;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(tx, su ? 19 : 155);
      g.lineTo(x, y);
      g.stroke();
      g.globalAlpha = 1;
      g.strokeStyle = carta;
      g.lineWidth = 4;
      g.strokeText(nome, tx, ty);
      g.strokeStyle = g.fillStyle = inchiostro;
      g.fillText(nome, tx, ty);
    }
    this.tela.setAttribute('aria-label', `Il cervello di ${a.name}: ${messi.length ? 'accese ' + (Object.keys(f.zone) as Zona[]).filter((z) => this.luce[z] >= 0.22).map((z) => NOMI[z]).join(', ') : 'tranquillo'}`);
  }
}

/** Il mondo del pipistrello: un cerchio per ogni eco, tanto più netto quanto più ci conta, e una tacca dove ha sentito un ramo. */
function echi(g: Ctx, s: Sonar, scelta: number | undefined, punto: (x: number, y: number, z?: number) => [number, number]): void {
  g.lineWidth = 2;
  for (const e of s.echi) {
    const [x, y] = punto(e.x, e.y, e.z);
    if (x < -1e4) continue;
    g.strokeStyle = e.id === scelta ? '#d9a520' : '#a9b8d8';
    for (let i = 0; i < 3; i++) {
      g.globalAlpha = e.sicuro * (0.9 - 0.28 * i);
      g.beginPath();
      g.arc(x, y, 5 + 6 * i, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.strokeStyle = '#a9b8d8';
  g.globalAlpha = 0.6;
  for (const r of s.rami) {
    const [x, y] = punto(r[0], r[1]);
    if (x < -1e4) continue;
    g.beginPath();
    g.moveTo(x - 7, y);
    g.lineTo(x + 7, y);
    g.stroke();
  }
}

/** Il pipistrello che torna a casa o dorme non insegue più nessun’eco. */
const rientra = (a: Animal): boolean => a.kind === 'pipistrello' && !/eco|zigzag/.test(a.state);

/** Sul prato: le strade che sta immaginando e il punto dove crede che sia l'altro. */
export function immaginate(g: Ctx, a: Animal, punto: (x: number, y: number, z?: number) => [number, number], da: [number, number]): void {
  const c = a.cervello;
  if (c && (RAPACI.has(a.kind) || BECCHI.has(a.kind))) return FERMO.test(a.state) ? undefined : immaginaInVolo(g, a, punto, da);
  if (c?.idee.length && UCCELLETTI.has(a.kind)) return FERMO.test(a.state) ? undefined : immaginaInVolo(g, { ...a, cervello: { ...c, idee: conArco(a) } }, punto, da);
  const insetto = gangli(a);
  if (!c?.idee.length || rientra(a) || (insetto ? !sceglie(a) : FERMO.test(a.state) || (!c.traccia && !UNGULATI.has(a.kind) && !c.idee[0].dice))) return;
  const t = c.traccia;
  const caccia = !!t && a.target === t.id;
  g.save();
  if (c.sonar && a.kind === 'pipistrello') echi(g, c.sonar, c.scelta?.albero, punto);
  g.lineCap = 'round';
  for (const i of [...c.idee].reverse()) {
    if (i.passo < 0.05) continue;
    const scelta = i === c.scelta || (i.nome === c.scelta?.nome && i.verso === c.scelta.verso);
    const lungo = insetto ? Math.min(19, dist(i.x - a.x, i.y - a.y)) : scelta ? 26 : 19;
    const p: [number, number][] = [da];
    // Parte dove guarda adesso e piega verso dove andrebbe, come farebbe camminando.
    let [x, y, h] = [a.x, a.y, a.dir];
    for (let k = 0; k < 8; k++) {
      h += Math.atan2(Math.sin(i.verso - h), Math.cos(i.verso - h)) * 0.42;
      x += (Math.cos(h) * lungo) / 8;
      y += (Math.sin(h) * lungo) / 8;
      p.push(punto(x, y));
    }
    if (p.some((q) => q[0] < -1e4)) continue;
    g.strokeStyle = scelta ? '#a8321c' : '#f3ead6';
    g.globalAlpha = scelta ? 0.92 : 0.5;
    g.lineWidth = scelta ? 2.5 + 3 * i.passo : 1.5 + 1.5 * i.passo;
    g.setLineDash(scelta ? [] : [3, 8]);
    g.beginPath();
    g.moveTo(...p[0]);
    for (const q of p.slice(1)) g.lineTo(...q);
    g.stroke();
    if (!scelta) continue;
    const [u, v] = [p[p.length - 2], p[p.length - 1]];
    const d = Math.atan2(v[1] - u[1], v[0] - u[0]);
    g.beginPath();
    g.moveTo(v[0] - 11 * Math.cos(d - 0.5), v[1] - 11 * Math.sin(d - 0.5));
    g.lineTo(...v);
    g.lineTo(v[0] - 11 * Math.cos(d + 0.5), v[1] - 11 * Math.sin(d + 0.5));
    g.stroke();
  }
  // Più l'idea è vecchia, più il cerchio è largo: può essere ovunque lì dentro.
  const [x, y] = t ? punto(t.x, t.y) : [-1e5, 0];
  if (t && x > -1e4) {
    const r = 11 + 46 * (1 - t.sicuro);
    g.globalAlpha = 0.35 + 0.55 * t.sicuro;
    g.strokeStyle = caccia ? '#d9a520' : '#a8321c';
    g.lineWidth = 2.5;
    g.setLineDash(t.sicuro > 0.9 ? [] : [6, 7]);
    g.beginPath();
    g.ellipse(x, y, r * 1.5, r * 0.75, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
