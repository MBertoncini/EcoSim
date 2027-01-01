import { NONFUGGE, brucia, cervello, credeDiCorrere, fiatone, immagina, impara, percepisce, respiro, sente, sperata, type Cervello, type Idea, type Traccia } from '../cervello.ts';
import type { FOES, Fauna } from '../fauna.ts';
import { GAMBE, resa } from '../passo.ts';
import { CREEP, HIDING, STILL, WIND } from '../paura.ts';
import { VERT, type Beast, type Kind } from '../species.ts';
import { DT, YEAR, dist, hidden, mature, type Animal, type World } from '../world.ts';

/**
 * Il cervello di chi ha gli zoccoli: capriolo, camoscio, cinghiale.
 *
 * Il modo di pensare è uno solo: ognuno immagina come va a finire ogni strada, sul terreno vero, con il corpo che sa di avere, contro
 * quelli che crede di avere intorno. A renderli diversi non è un elenco di mosse ma ciò che sono: il capriolo è leggero e ha un piccolo
 * nascosto, il camoscio ha un piede che sulla roccia tiene il doppio di quello del lupo, il cinghiale ci vede poco, fiuta molto e ha le zanne.
 * Da lì vengono, senza che nessuno li abbia scritti, la corsa nel folto, la salita in parete, la carica.
 */
type Bestia = Animal & { kind: Beast };
export const UNGULATI = new Set<Kind>(['capriolo', 'camoscio', 'cinghiale']);

export const ALZA = 'alzare la testa e ascoltare';
export const IMMOBILE = 'restare immobile';
export const PARETE = 'aspettare sulla parete';
export const SALE = 'salire sulla roccia';
export const CARICA = 'caricare a testa bassa';
export const FRONTE = 'voltarsi e tenere testa';
export const STORNA = 'tirarselo dietro, lontano dal piccolo';
/** Ciò che si vede da fuori quando fa quella scelta. */
const FA_FRONTE = 'fa fronte ai lupi, setole dritte';
const CARICANDO = 'carica il lupo';
const IN_PARETE = 'al sicuro sulla parete';
const LARGO = 'si tiene alla larga';
/** Così si vede, da fuori, un lupo che ha preso una zannata o ha mancato il morso. Vedi lotta.ts. */
const INDIETRO = 'arretra ferito';
const SBALZATO = 'sbalzato via dalla preda';

interface Indole {
  /** Fin dove arriva il naso, e fin dove arrivano le orecchie. */
  naso: number;
  orecchie: number;
  /** Quanto vale nella mischia, da adulto e in forze: 1 sono le zanne di un cinghiale. */
  arma: number;
  /** Fin dove si fa capire dai suoi, e se per capirlo bisogna vederlo. */
  avviso: number;
  aVista: boolean;
  segnale: string;
  /** Quanto conta stare con gli altri. */
  gruppo: number;
  /** Come si guarda intorno. */
  scruta: string;
}
const INDOLE: Partial<Record<Kind, Indole>> = {
  capriolo: { naso: 30, orecchie: 13, arma: 0.05, avviso: 75, aVista: true, segnale: 'a specchio aperto', gruppo: 0.35, scruta: 'alza la testa e ascolta' },
  camoscio: { naso: 24, orecchie: 12, arma: 0.14, avviso: 95, aVista: false, segnale: 'fischiando', gruppo: 1, scruta: 'scruta la valle da una roccia' },
  cinghiale: { naso: 72, orecchie: 15, arma: 1, avviso: 40, aVista: false, segnale: 'grugnendo ai suoi', gruppo: 0.6, scruta: 'annusa l’aria a grugno alto' },
};

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// ------------------------------------------------------------------ il corpo e il luogo

/** Quanto varrebbe nella mischia con quel fiato: è la stessa forza che ci metterebbe davvero, vedi lotta.ts. */
export function forza(a: Animal, fiato = a.breath): number {
  const nato = INDOLE[a.kind]!.arma * (mature(a) ? 1 : 0.3);
  return nato * (0.35 + 0.65 * a.energy) * (0.45 + 0.55 * fiato) * (1 - 0.75 * a.ferite) * a.genes.size * (0.75 + 0.25 * a.genes.bold);
}
/** Quanto crede di riuscire a respingerli. Contro uno solo spesso, contro quattro quasi mai; e le volte passate insegnano. */
export function respinge(a: Animal, kind: Kind, quanti: number, fiato = a.breath): number {
  const f = forza(a, fiato) * 1.5;
  return sperata(cervello(a), kind, f / (f + 0.5 * quanti ** 1.5 * (kind === 'orso' ? 4 : 1)));
}
/** Quanto la roccia lo difende: conta solo se il suo piede ci tiene meglio di quello di chi lo insegue. Chi vola non ha piedi. */
export function parete(w: World, a: Animal, chi: Kind, x: number, y: number): number {
  const suo = GAMBE[chi as Beast]?.piede;
  if (!suo || !w.inside(x, y, 4)) return 0;
  const meglio = clamp(((GAMBE[a.kind as Beast]?.piede ?? 1) - suo) / 0.8, 0, 1);
  if (!meglio) return 0;
  return meglio * clamp((w.terra.rock[w.cell(x, y)] - 0.25) / 0.3 + 0.25 * Math.max(0, w.steep(x, y) - 0.7), 0, 1);
}

// ------------------------------------------------------------------ ciò che immagina

export interface Luogo {
  passa: (x: number, y: number) => boolean;
  folto: (x: number, y: number) => number;
  teme: (x: number, y: number) => number;
  /** Quanto si sale andando di là: 1 sono 45 gradi. */
  sale: (x: number, y: number, h: number) => number;
  roccia: (x: number, y: number) => number;
}
/** Chi altro c'è, per quel che ne sa. */
export interface Intorno {
  /** Altri cacciatori che percepisce accanto a quello che teme. */
  soci: readonly { x: number; y: number }[];
  /** I suoi: dove sono, quanto gli importa, se sanno già. */
  simili: readonly { x: number; y: number; caro: number; sa: boolean }[];
  /** Il piccolo che ha lasciato nascosto, o quello che gli trotta dietro. */
  piccolo: { x: number; y: number; nascosto: boolean } | null;
  panico: number;
  /** Vede che quello che teme sta indietreggiando: l'ha già convinto. */
  cede?: boolean;
}
interface Fine {
  vicino: number;
  resta: number;
  /** Dopo quanto lo prendono, o quanto ha guardato avanti. */
  tempo: number;
  preso: boolean;
  fiato: number;
  costo: number;
  x: number;
  y: number;
  /** Dove sarà chi lo insegue. */
  lx: number;
  ly: number;
  /** Quanto accanto al piccolo nascosto lo farebbe passare. */
  sfiora: number;
}
const PASSI = 34;

/**
 * Se andasse di là a quello sforzo. Corrono tutti e due sul terreno vero, ognuno con le sue gambe e il suo fiato: su una salita ripida
 * il lupo perde terreno col camoscio e ne guadagna col cinghiale. `attesa` è quanto lo lascia avvicinare prima di partire.
 */
function futuro(a: Animal, t: Traccia, soci: Intorno['soci'], g: Luogo, corsa: number, verso: number, passo: number, attesa: number, meta?: readonly [number, number], covo?: Intorno['piccolo']): Fine {
  const [io, lui] = [GAMBE[a.kind as Beast]!, GAMBE[t.kind as Beast]];
  const suo = VERT[t.kind as Beast];
  const vento = WIND[t.kind as Beast] ?? 16;
  // Con chi è addosso si scarta e si riparte; con chi è lontano si sceglie una strada e la si tiene.
  const tiene = Math.hypot(a.x - t.x, a.y - t.y) < 16 ? 1.8 : 7;
  const altri = soci.slice(0, 2).map((s) => ({ x: s.x, y: s.y }));
  const d0 = Math.hypot(a.x - t.x, a.y - t.y);
  let [x, y, v, h, fiato] = [a.x, a.y, a.vel, a.dir, a.breath];
  let [px, py] = [t.x, t.y];
  let pv = Math.hypot(t.vx, t.vy);
  let ph = pv > 1 ? Math.atan2(t.vy, t.vx) : Math.atan2(a.y - t.y, a.x - t.x);
  let suoFiato = clamp(1 - t.corre / vento, 0.15, 1);
  let [vicino, costo, tempo] = [d0, 0, 0];
  let parte = attesa <= 0;
  let [mia, sua] = [1, 1];
  let sfiora = Infinity;
  for (let i = 0; i < PASSI; i++) {
    // Il futuro prossimo si vede bene, quello lontano a grandi linee.
    const dt = i < 14 ? (d0 < 18 ? 0.14 : 0.28) : 0.65;
    tempo += dt;
    const d = Math.hypot(x - px, y - py);
    const [rx, ry] = [x - px, y - py];
    if (d < vicino) vicino = d;
    if (d < 1.6) return { vicino: 0, resta: 0, tempo, preso: true, fiato, costo, x, y, lx: px, ly: py, sfiora };
    if (i % 3 === 0) {
      mia = resa(io.piede, g.sale(x, y, h));
      sua = lui ? resa(lui.piede, g.sale(px, py, ph)) : 1;
    }
    // Prima di accorgersene e scattare passa un attimo, e in un attimo un lupo in corsa fa molta strada.
    // Prima di accorgersene e scattare passa un attimo, e in un attimo un lupo in corsa fa molta strada.
    parte ||= d < attesa - pv * 0.3;
    if (parte) {
      const spinta = attesa > 0 ? 1 : passo;
      const arrivato = meta && Math.hypot(meta[0] - x, meta[1] - y) < 3;
      const punta = meta && !arrivato ? Math.atan2(meta[1] - y, meta[0] - x) : attesa > 0 || tempo > tiene ? Math.atan2(y - py, x - px) : verso;
      if (arrivato && d > 9) v = 0;
      else {
        const svolta = (io.presa / Math.max(7, v)) * dt;
        h += clamp(giro(punta - h), -svolta, svolta);
        v = Math.min(corsa * Math.min(spinta, 0.62 + 0.38 * Math.min(1, fiato * 2.2)) * mia, v + io.scatto * dt);
        fiato = clamp(fiato + respiro(a.kind, spinta) * dt, 0, 1);
        costo += brucia(spinta) * dt;
        const [nx, ny] = [x + Math.cos(h) * v * dt, y + Math.sin(h) * v * dt];
        if (i % 2 || g.passa(nx, ny)) [x, y] = [nx, ny];
        else {
          // Un ostacolo: si perde slancio e si gira al largo.
          v *= 0.5;
          h += giro(Math.atan2(y - py, x - px) - h) > 0 ? 0.6 : -0.6;
        }
      }
    }
    const svolta = ((lui?.presa ?? 60) / Math.max(7, pv)) * dt;
    const storto = giro(Math.atan2(y - py, x - px) - ph);
    ph += clamp(storto, -svolta, svolta);
    suoFiato = Math.max(0, suoFiato - dt / vento);
    // Anche lui, per stringere la curva, deve frenare.
    const raggio = d / (2 * Math.max(0.05, Math.abs(storto) > Math.PI / 2 ? 1 : Math.abs(Math.sin(storto))));
    pv = Math.min(suo.run * fiatone(suoFiato) * sua, pv + (lui?.scatto ?? 30) * dt, Math.sqrt((lui?.presa ?? 60) * raggio) + 0.5);
    const m = Math.min(pv * dt, d);
    px += Math.cos(ph) * m;
    py += Math.sin(ph) * m;
    // Si incontrano anche a metà di un passo: conta il punto in cui si sono passati più vicino.
    const [qx, qy] = [x - px, y - py];
    const [ux, uy] = [qx - rx, qy - ry];
    const k = clamp(-(rx * ux + ry * uy) / (ux * ux + uy * uy || 1), 0, 1);
    const tocca = Math.hypot(rx + ux * k, ry + uy * k);
    if (tocca < vicino) vicino = tocca;
    if (tocca < 1.6) return { vicino: 0, resta: 0, tempo, preso: true, fiato, costo, x, y, lx: px, ly: py, sfiora };
    if (covo) sfiora = Math.min(sfiora, Math.hypot(px - covo.x, py - covo.y));
    for (const s of altri) {
      const [sx, sy] = [x - s.x, y - s.y];
      const sd = Math.hypot(sx, sy) || 1;
      if (sd < vicino) vicino = sd;
      if (sd < 1.6) return { vicino: 0, resta: 0, tempo, preso: true, fiato, costo, x, y, lx: px, ly: py, sfiora };
      const sm = Math.min(pv * dt, sd);
      s.x += (sx / sd) * sm;
      s.y += (sy / sd) * sm;
    }
  }
  return { vicino, resta: Math.hypot(x - px, y - py), tempo, preso: false, fiato, costo, x, y, lx: px, ly: py, sfiora };
}

/** Le direzioni provate, rispetto alla più lontana dal pericolo. */
const VIE = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.1, -2.1];
/** Quanto vale la pelle, rispetto a un pasto. */
const PELLE = 2.2;
const ORIZZONTE = 14 * 0.28 + 20 * 0.65;

const nomeFuga = (passo: number, via: number, d: number, folto: number): string =>
  passo < 0.5 ? 'allontanarsi piano' : d < 14 && Math.abs(via) > 0.8 ? 'scartare di lato' : folto > 0.42 ? 'correre verso il folto' : 'correre via';

/** Chi ha davanti un pericolo ci pensa su. Restituisce sempre qualcosa: anche continuare a brucare è una scelta. */
export function decide(w: World, a: Bestia, g: Luogo, chi: Intorno): Idea {
  const c = cervello(a);
  const t = c.traccia!;
  const io = INDOLE[a.kind]!;
  const corsa = credeDiCorrere(a);
  const d0 = Math.hypot(t.x - a.x, t.y - a.y);
  const via0 = Math.atan2(a.y - t.y, a.x - t.x);
  const v = Math.hypot(t.vx, t.vy);
  // Uno che corre dritto qui fa paura da molto più in là di uno che passa.
  const conta = Math.exp(-Math.max(0, d0 - 18) / (v > 9 ? 80 : 28));
  const viene = (v > 1 ? Math.max(0, Math.cos(giro(Math.atan2(t.vy, t.vx) - via0))) ** 3 * Math.max(clamp(v / 8, 0.35, 1), Math.min(1, 1.5 * Math.exp(-d0 / 28))) : 0.15) * conta;
  // Chi è già stato inseguito o morso sa che quello vuole lui, anche se in questo momento guarda altrove.
  const punta = Math.max(viene, a.fear * Math.exp(-d0 / 40) * conta);
  const quiFolto = g.folto(a.x, a.y);
  const lontano = Math.exp(-d0 / 50);
  const addosso = d0 < 9 && punta > 0.2 ? 1 : 0;
  // La fame e la sete: ciò che perde a non fare quello che stava facendo. Chi è allo stremo rischia di più.
  const fame = Math.max(1 - a.energy, a.thirst);
  const stremo = clamp((fame - 0.7) / 0.3, 0, 1);
  const quanti = 1 + chi.soci.length;
  // Un orso ogni tanto ci prova, quasi mai: stargli lontano sì, sfiancarsi per lui no.
  const voglia = t.kind === 'orso' && v < 9 ? 0.4 : 1;
  const pelle = voglia * (1 - 0.45 * stremo * (v > 9 ? 0.3 : 1)) * PELLE * (1.7 - 0.7 * a.genes.bold) * (1 + 0.5 * a.fear + 0.4 * chi.panico) * (0.35 + 0.65 * t.sicuro) * (v > 9 ? 1 : Math.exp(-Math.max(0, d0 - 48) / 45));
  // Quanto rischia il piccolo se chi passa di qui lo trova, e chi dei suoi non si è ancora accorto di niente.
  const dPiccolo = chi.piccolo ? Math.hypot(chi.piccolo.x - t.x, chi.piccolo.y - t.y) : Infinity;
  const cura = chi.piccolo ? Math.exp(-dPiccolo / 55) * t.sicuro : 0;
  const covo = chi.piccolo?.nascosto ? chi.piccolo : null;
  const ignari = chi.simili.reduce((s, b) => s + (b.sa || Math.hypot(b.x - a.x, b.y - a.y) > io.avviso ? 0 : b.caro), 0);
  const idee = new Map<string, Idea>();
  let meglio: Idea | undefined;
  // Con quello alle calcagna esitare costa la pelle; quando è rimasto lontano ci si può ripensare.
  const incalza = Math.min(1, 1.6 * Math.exp(-d0 / 32));
  const inParete = g.roccia(a.x, a.y) > 0.6;
  const metti = (idea: Idea, forma = idea.nome): void => {
    // Cambiare strada costa slancio e tempo: quella che sta già facendo parte in vantaggio, tanto più quanto le somiglia.
    if (c.scelta) {
      const storto = Math.abs(giro(c.scelta.verso - idea.verso));
      if (c.scelta.nome === forma && storto < 0.5) idea.vale += 0.03 * a.genes.firm;
      if (c.scelta.passo > 0.5 && idea.passo > 0.5 && d0 > 14) idea.vale += 0.1 * incalza * a.genes.firm * Math.max(0, 1 - storto / 1.1);
    }
    const p = idee.get(idea.nome);
    if (!p || p.vale < idea.vale) idee.set(idea.nome, idea);
    if (!meglio || meglio.vale < idea.vale) meglio = idea;
  };
  const prova = (nome: string, verso: number, passo: number, e: Fine, notato: number, folto: number, perde: number): void => {
    // Essere raggiunti non è ancora morire: chi ha zanne e fiato per usarle se la può cavare. Ma il fiato è quello che gli resterà allora.
    let preso = e.preso ? (0.97 - 0.3 * (e.tempo / ORIZZONTE)) * (1 - 0.7 * respinge(a, t.kind, quanti, e.fiato)) : clamp(0.75 * Math.exp(-e.resta / 14) + 0.3 * Math.exp(-e.vicino / 3), 0, 0.75);
    if (folto > 0.42 && e.vicino > 4) preso *= 0.45;
    // Se lo raggiunge lassù, è lassù che dovrebbe azzannarlo.
    preso *= 1 - 0.8 * g.roccia(e.x, e.y);
    // In tanti ne prendono uno solo: finire la corsa accanto agli altri conviene.
    let insieme = 0;
    for (const b of chi.simili) if (Math.hypot(b.x - e.x, b.y - e.y) < 34) insieme++;
    preso *= 1 - 0.07 * io.gruppo * Math.min(5, insieme);
    const rischio = clamp(notato, 0, 1) * preso;
    let vale = 0.4 - rischio * pelle - e.costo * 3 - perde - 0.12 * g.teme(e.x, e.y);
    // Sulla roccia ripida, a correre, si può anche mettere un piede in fallo.
    if (inParete && passo > 0) vale -= 0.09 * passo;
    if (chi.cede) vale += 0.6 * rischio * pelle;
    if (chi.piccolo && !chi.piccolo.nascosto) {
      // Chi gli trotta dietro corre meno di lui: più scappa, più lo lascia indietro, ed è quello che il lupo prenderà.
      vale -= 0.55 * cura * notato * clamp((0.3 * Math.hypot(e.x - a.x, e.y - a.y)) / 25, 0, 1);
    } else if (chi.piccolo && cura > 0.08) {
      // Se corre se lo tira dietro: conta quanto lontano dal piccolo finisce il pericolo.
      const poi = Math.hypot(chi.piccolo.x - e.lx, chi.piccolo.y - e.ly);
      const guadagna = clamp((poi - dPiccolo) / 60, -1, 1) * cura * notato;
      vale += 0.9 * guadagna - 0.5 * cura * notato * Math.exp(-e.sfiora / 9);
      if (passo > 0.6 && guadagna > 0.2) nome = STORNA;
    }
    const idea: Idea = { nome, verso, passo, x: e.x, y: e.y, vale, riesce: 1 - rischio, costo: e.costo, rischio };
    metti(idea, c.scelta?.segnala ? `${nome} ${io.segnale}` : nome);
    // Avvisare gli altri è una scelta: salva chi non sa niente, ma chi non era ancora stato visto adesso lo è.
    if (ignari > 0.05 && (passo > 0.3 || nome === PARETE)) {
      const scopre = 0.12 * (1 - clamp(notato, 0, 1)) * preso * pelle;
      metti({ ...idea, nome: `${nome} ${io.segnale}`, vale: vale + Math.min(0.5, 0.35 * ignari) * t.sicuro * Math.max(punta, lontano) - scopre, segnala: true });
    }
  };
  const resto = futuro(a, t, chi.soci, g, corsa, via0, 1, 9, undefined, covo);
  // Continuare vuol dire anche arrivare dove stava andando: se la strada passa accanto a quello là, conta quanto gli passa vicino.
  const [vx, vy] = [a.tx - a.x, a.ty - a.y];
  const k = clamp(((t.x - a.x) * vx + (t.y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  const passa = Math.min(d0, Math.hypot(a.x + vx * k - t.x, a.y + vy * k - t.y));
  // Allo scoperto e così vicino si è già visti, qualunque cosa si faccia.
  const visibile = (d: number): number => 0.95 * (1 - 0.8 * quiFolto) * Math.exp(-((d / 34) ** 2));
  prova(NONFUGGE, a.dir, 0.25, passa < d0 - 4 ? { ...resto, vicino: Math.min(resto.vicino, passa * 0.4), resta: Math.min(resto.resta, passa) } : resto, Math.max(punta, addosso, 0.6 * (1 - 0.6 * quiFolto) * lontano, visibile(passa)), quiFolto, d0 < 24 && v > 9 ? 0.4 : 0);
  // Fermi non si mangia, non si beve e non si arriva da nessuna parte; e chi è grosso e scuro a star fermo si nasconde poco.
  const attende = (inParete ? 0.03 + 0.12 * fame : 0.05 + 0.25 * fame) * (1 + 0.6 * io.arma);
  prova(inParete ? PARETE : IMMOBILE, a.dir, 0, inParete ? { ...resto, x: a.x, y: a.y } : futuro(a, t, chi.soci, g, corsa, via0, 1, 7, undefined, covo), Math.max(punta * (d0 < 22 && v > 9 ? 1 : 1 - 0.55 * quiFolto), addosso * (1 - 0.4 * quiFolto), 0.3 * (1 - 0.9 * quiFolto) * lontano, 0.75 * visibile(d0)), quiFolto, attende + (d0 < 9 ? 0.15 : 0));
  const visto = (passo: number): number => Math.max(punta, (0.45 + 0.5 * passo) * (1 - 0.6 * quiFolto) * lontano * 1.6);
  const arrampica = GAMBE[a.kind]!.piede > (GAMBE[t.kind as Beast]?.piede ?? Infinity) + 0.3;
  const sforzi = d0 < 14 ? [1] : [0.4, 0.8, 1];
  for (const via of VIE) {
    const h = via0 + via;
    const [cx, cy] = [Math.cos(h), Math.sin(h)];
    if (!g.passa(a.x + cx * 9, a.y + cy * 9) || !g.passa(a.x + cx * 20, a.y + cy * 20)) continue;
    const folto = Math.max(g.folto(a.x + cx * 16, a.y + cy * 16), 0.85 * g.folto(a.x + cx * 34, a.y + cy * 34));
    for (const passo of sforzi) {
      const e = futuro(a, t, chi.soci, g, corsa, h, passo, 0, undefined, covo);
      // Conta anche il folto in fondo alla strada, se ci arriva con un po' di vantaggio.
      const la = Math.max(folto, e.vicino > 8 ? 0.9 * g.folto(e.x, e.y) : 0);
      prova(arrampica && g.roccia(e.x, e.y) > 0.5 ? SALE : nomeFuga(passo, via, d0, la), h, passo, e, visto(passo), la, 0.03 + 0.12 * fame);
    }
  }
  // Chi sa di salire meglio cerca con gli occhi la roccia: agli altri non dice niente.
  if (arrampica) {
    const posti: [number, number, number][] = [];
    for (const r of [12, 26, 44, 66]) for (let i = -4; i <= 4; i++) {
      const h = via0 + i * 0.46;
      const [x, y] = [a.x + Math.cos(h) * r, a.y + Math.sin(h) * r];
      const s = g.passa(x, y) ? g.roccia(x, y) - r * 0.004 : 0;
      if (s > 0.25) posti.push([x, y, s]);
    }
    posti.sort((p, q) => q[2] - p[2]);
    for (const [x, y] of posti.slice(0, 3)) for (const passo of sforzi) {
      const h = Math.atan2(y - a.y, x - a.x);
      prova(SALE, h, passo, futuro(a, t, chi.soci, g, corsa, h, passo, 0, [x, y], covo), visto(passo), 0, 0.03 + 0.12 * fame);
    }
  }
  // Voltarsi: vale quanto crede di poterli respingere adesso, con il fiato che ha adesso. Con i piccoli dietro, fuggire costa di più.
  if (t.kind !== 'aquila' && d0 < 34 && io.arma > 0.1) {
    const vince = respinge(a, t.kind, quanti);
    const vicini = chi.piccolo && !chi.piccolo.nascosto ? Math.exp(-Math.hypot(chi.piccolo.x - a.x, chi.piccolo.y - a.y) / 30) : cura;
    // Chi non sta venendo per lui non va provocato.
    const serve = clamp(Math.max(viene, addosso, cura * 0.8), 0, 1) * (chi.cede ? 0.12 : 1);
    for (const [nome, passo] of [[CARICA, 1], [FRONTE, 0]] as const) {
      const arriva = d0 / (0.8 * corsa);
      const costo = passo ? brucia(1) * arriva : 0.002;
      // Caricare sorprende e disperde; stare fermi conserva il fiato ma lascia a loro la prima mossa.
      const p = clamp(vince * (passo ? 1.12 - d0 * 0.012 : 0.94), 0, 0.95);
      const rischio = (1 - p) * (0.42 + 0.09 * quanti) * Math.max(serve, passo ? 0.7 : 0.35);
      const vale = 0.4 - rischio * pelle - costo * 3 - (passo ? 0.05 + 0.5 * (1 - serve) : 0.06 + 0.12 * fame) + 0.55 * vicini * p * serve;
      metti({ nome, verso: giro(via0 + Math.PI), passo, x: t.x, y: t.y, vale, riesce: 1 - rischio, costo, rischio });
    }
  }
  c.t = w.time;
  c.idee = [...idee.values()].sort((p, q) => q.vale - p.vale).slice(0, 5);
  return (c.scelta = meglio!);
}

// ------------------------------------------------------------------ quando non c'è nessuno

/** Mentre fa questo può permettersi di alzare la testa. */
const PASCOLA = /^(bruca|mangia ghiande|rivolta|gironzola|esplora)/;

/**
 * Con la testa nell'erba non si vede niente: più tempo passa dall'ultima occhiata, meno sa cosa c'è intorno. Quando l'incertezza
 * pesa più del boccone alza la testa; e se il posto non gli piace, bruca spostandosi verso uno migliore. Vero se si è fermato a guardare.
 */
function sorveglia(w: World, a: Bestia, g: Luogo): boolean {
  const c = cervello(a);
  const io = INDOLE[a.kind]!;
  if (c.guarda) {
    if (a.state === io.scruta && w.time < c.guarda) {
      a.moving = false;
      a.vel = 0;
      return true;
    }
    c.visto = w.time;
    c.guarda = 0;
    if (a.state === io.scruta) a.state = 'esplora';
  }
  if ((w.tick + a.id) % 15 || !PASCOLA.test(a.state)) return false;
  // Chi mangiava altrove, dormiva o beveva intanto si è guardato intorno.
  if (c.visto === undefined || w.time - c.visto > 60) c.visto = w.time - w.rng.range(0, 8);
  const ignoto = 1 - Math.exp(-(w.time - c.visto) / (11 / a.genes.sense));
  const folto = g.folto(a.x, a.y);
  const qui = g.teme(a.x, a.y);
  const occhi = 1 / (1 + 0.22 * io.gruppo * Math.min(6, a.band));
  const pericolo = (x: number, y: number, f: number): number => (0.075 + 0.4 * g.teme(x, y) + 0.3 * a.fear) * occhi * (1.15 - 0.55 * f);
  const boccone = (0.02 + 0.09 * (1 - a.energy)) * (1.4 - 0.4 * a.genes.bold);
  const rischio = clamp(ignoto * (0.075 + 0.4 * qui + 0.3 * a.fear) * occhi * (1.15 - 0.55 * folto), 0, 1);
  const idee: Idea[] = [{ nome: NONFUGGE, verso: a.dir, passo: 0.2, x: a.x, y: a.y, vale: boccone - rischio, riesce: 1 - rischio, costo: 0, rischio }];
  idee.push({ nome: ALZA, verso: a.dir, passo: 0, x: a.x, y: a.y, vale: -0.15 * rischio, riesce: 1 - 0.15 * rischio, costo: 0, rischio: 0.15 * rischio });
  // Un posto migliore a pochi passi: per uno è il folto, per l'altro la roccia sotto le zampe.
  let posto: Idea | undefined;
  if ((w.tick + a.id) % 45 === 0) for (let i = 0; i < 6; i++) {
    const h = a.dir + (i - 2.5) * 1.05;
    const [x, y] = [a.x + Math.cos(h) * 20, a.y + Math.sin(h) * 20];
    if (!g.passa(x, y)) continue;
    const roccia = g.roccia(x, y);
    const r = clamp(ignoto * pericolo(x, y, Math.max(g.folto(x, y), roccia)), 0, 1);
    const vale = boccone * 0.8 - r - 0.012;
    if (!posto || vale > posto.vale) posto = { nome: roccia > 0.5 ? 'brucare più vicino alla roccia' : 'brucare più al coperto', verso: h, passo: 0.3, x, y, vale, riesce: 1 - r, costo: 0, rischio: r };
  }
  if (posto) idee.push(posto);
  idee.sort((p, q) => q.vale - p.vale);
  const s = idee[0];
  c.idee = idee;
  c.scelta = s;
  c.t = w.time;
  if (s === posto) {
    [a.tx, a.ty] = [s.x, s.y];
    if (!a.target) a.timer = 5;
    return false;
  }
  if (s.nome !== ALZA) return false;
  a.state = io.scruta;
  a.moving = false;
  a.vel = 0;
  c.guarda = w.time + 1 + 0.9 * a.genes.sense * (0.6 + rischio);
  return true;
}

// ------------------------------------------------------------------ percepire, scegliere, fare

/** Un avviso arriva a chi può coglierlo: lo specchio bianco a chi lo vede, il fischio a tutta la conca. Chi lo coglie sa da che parte guardare. */
function segnala(w: World, a: Bestia, t: Traccia): void {
  const io = INDOLE[a.kind]!;
  let quanti = 0;
  for (const b of w.fauna.others(a.kind)) {
    if (b === a || b.dead || b.gone || hidden(b) || b.age < VERT[a.kind].wean || dist(b.x - a.x, b.y - a.y) > io.avviso) continue;
    const c = cervello(b);
    if (c.traccia && c.traccia.sicuro > 0.55) continue;
    if (io.aVista && !w.vista.vede(b, a)) continue;
    // Capisce da che parte e quanto è urgente, non il punto esatto.
    const vago = 0.16 * dist(b.x - t.x, b.y - t.y);
    c.traccia = { ...t, x: t.x + w.rng.gauss() * vago, y: t.y + w.rng.gauss() * vago, sicuro: 0.65 * t.sicuro, come: io.aVista ? 'branco' : 'udito' };
    c.scelta = null;
    b.fear = Math.min(1, b.fear + 0.3);
    quanti++;
  }
  const foe = w.animal(t.id);
  if (foe) w.fauna.warn(a, foe);
  if (!quanti) return;
  if (a.kind === 'capriolo') w.noteOnce('specchio', YEAR, `${a.name} scappa con lo specchio bianco spalancato: nel verde è un lampo, e chi lo vede ha già alzato la testa.`, 'nota', a);
  if (a.kind === 'camoscio') w.noteOnce('fischio-camoscio', YEAR, `Un fischio secco dal naso: il camoscio ${a.name} ha dato l’allarme, e tutto il branco guarda dalla stessa parte.`, 'nota', a);
}

/** Il piccolo che ha lasciato accucciato: sa dov'è. */
const nascosto = (w: World, a: Animal): Animal | undefined => (a.female && a.home ? w.fauna.young(a.home).find((b) => b.motherId === a.id && !b.dead && hidden(b)) : undefined);

/** Dove sono i suoi, quanti sono gli altri: solo quello che può sapere. */
function intorno(w: World, a: Bestia, t: Traccia): Intorno {
  const io = INDOLE[a.kind]!;
  const soci: { x: number; y: number }[] = [];
  if (t.kind === 'lupo') for (const b of w.fauna.cacciatori) {
    if (b.kind !== t.kind || b.id === t.id || b.dead || b.gone || soci.length > 4) continue;
    const d = dist(b.x - a.x, b.y - a.y);
    if (d > 90 || dist(b.x - t.x, b.y - t.y) > 60 || hidden(b)) continue;
    if (d < io.orecchie || d < io.naso * 0.7 || w.vista.vede(a, b)) soci.push(b);
  }
  soci.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
  const simili: { x: number; y: number; caro: number; sa: boolean }[] = [];
  const covo = nascosto(w, a);
  let suo = covo ? dist(covo.x - a.x, covo.y - a.y) : Infinity;
  let piccolo: Intorno['piccolo'] = covo && suo < 180 ? { x: covo.x, y: covo.y, nascosto: true } : null;
  let panico = 0;
  for (const b of w.fauna.others(a.kind)) {
    if (b === a || b.dead || b.gone || hidden(b)) continue;
    const d = dist(b.x - a.x, b.y - a.y);
    if (d > 110) continue;
    const figlio = a.female && b.motherId === a.id && !mature(b);
    if (figlio && d < suo) {
      suo = d;
      piccolo = { x: b.x, y: b.y, nascosto: false };
    }
    if (d < 40 && b.state === 'fugge') panico = Math.min(1, panico + 0.5);
    simili.push({ x: b.x, y: b.y, caro: figlio || b.id === a.motherId ? 1 : 0.12 + 0.5 * w.mente.bond(w, a, b), sa: (b.cervello?.traccia?.sicuro ?? 0) > 0.55 });
  }
  const b = t.come === 'vista' && t.sicuro > 0.9 ? w.animal(t.id) : undefined;
  return { soci, simili, piccolo, panico, cede: b?.state === INDIETRO || b?.state === SBALZATO };
}

const luogo = (w: World, a: Bestia, chi: Kind): Luogo => ({
  passa: (x, y) => w.inside(x, y, 9) && w.firm(x, y) && w.steep(x, y) < GAMBE[a.kind]!.piede * 1.25,
  folto: (x, y) => (w.inside(x, y, 4) ? w.paura.cover(w, x, y) : 0),
  teme: (x, y) => (w.inside(x, y, 4) ? w.mente.fear(w, a, x, y) : 1),
  sale: (x, y, h) => {
    const [u, v] = [x + Math.cos(h) * 4, y + Math.sin(h) * 4];
    return w.inside(u, v, 4) && w.inside(x, y, 4) ? (w.rilievo.z(u, v) - w.rilievo.z(x, y)) / 4 : 0;
  },
  roccia: (x, y) => parete(w, a, chi, x, y),
});

/** Chi sente: con gli occhi, con le orecchie, col naso. Restituisce come, o niente. */
function coglie(w: World, a: Bestia, b: Animal, d: number, attento: boolean): 'vista' | 'udito' | 'olfatto' | '' {
  const io = INDOLE[a.kind]!;
  const passi = b.state === CREEP ? 1.25 + 1.3 * w.paura.cover(w, b.x, b.y) : b.moving ? 1 : 2;
  if (d < 9 || d * passi < io.orecchie * a.genes.sense * (attento ? 1.25 : 1)) return d < 16 && w.vista.vede(a, b) ? 'vista' : 'udito';
  // Chi pascola alza la testa ogni tanto; chi ha già un sospetto non guarda altro.
  const occhio = attento ? 1 : (a.genes.sense * (0.75 + 0.5 * a.fear) * (1 + 0.05 * Math.min(6, a.band))) / (1 + (d / 60) ** 2);
  if (w.vista.vede(a, b) && w.rng.chance(clamp(occhio, 0.03, 1))) return 'vista';
  // L'odore passa dove gli occhi non passano, ma arriva a folate; la pioggia lo lava via.
  const naso = io.naso * a.genes.sense * (w.rain > 0 ? 0.6 : 1);
  return d < naso && w.rng.chance(0.35 * (1 - d / naso)) ? 'olfatto' : '';
}

const lascia = (c: Cervello): void => {
  c.traccia = null;
  c.scelta = null;
  c.idee = [];
};

/** Il passo di chi pensa con gli zoccoli per terra. Vero se la scelta lo tiene occupato. */
export function pensa(w: World, a: Bestia, foes: NonNullable<(typeof FOES)[Beast]>, fauna: Fauna): boolean {
  const c = cervello(a);
  const io = INDOLE[a.kind]!;
  const corre = a.state === 'fugge';
  const via = corre || a.state === LARGO;
  const attento = via || a.state === STILL || a.state === HIDING || a.state === io.scruta || a.state === IN_PARETE || a.state === FA_FRONTE;
  const chi = c.traccia;
  const dChi = chi ? dist(chi.x - a.x, chi.y - a.y) : Infinity;
  const ogni = dChi < 30 ? 1 : dChi < 90 ? 2 : 5;
  if ((w.tick + a.id) % ogni === 0) {
    let foe: Animal | undefined;
    let come: 'vista' | 'udito' | 'olfatto' | '' = '';
    let least = Infinity;
    const guarda = (b: Animal): void => {
      const dx = b.x - a.x;
      if (dx > 130 || dx < -130 || b === a || b.dead || b.gone) return;
      const k = b.kind as Beast;
      const d = dist(dx, b.y - a.y);
      if (d > 130 || !(foes.of.includes(k) || k === 'orso' || (foes.sly.includes(k) && b.target === a.id && b.moving)) || hidden(b) || /^(dorme|riposa)/.test(b.state) || b.age < VERT[k].wean) return;
      const conta = d / w.mente.knows(w, a, b) / (b.id === chi?.id ? 1.3 : 1);
      if (conta >= least) return;
      const q = coglie(w, a, b, d, attento);
      if (!q) return;
      [least, foe, come] = [conta, b, q];
    };
    for (const b of fauna.cacciatori) guarda(b);
    // L'orso non è un cacciatore di professione, ma accanto a lui non ci si sta.
    for (const b of fauna.feared) if (b.kind === 'orso') guarda(b);
    if (foe && come) {
      if (chi?.id !== foe.id) w.mente.sight(w, a, foe);
      percepisce(w, a, foe, come, DT * ogni);
    } else if (chi) immagina(chi, DT * ogni);
    if (c.traccia && c.traccia.sicuro < 0.25) lascia(c);
  }
  const t = c.traccia;
  if (!t) {
    if (a.state === LARGO || a.state === FA_FRONTE || a.state === IN_PARETE) fauna.calm(a);
    if (via || a.state === HIDING || a.state === STILL || a.state === CARICANDO || a.state === 'corre al riparo' || a.fear > 0.25) {
      if (fauna.recover(a, w.paura.cover(w, a.x, a.y))) return true;
    }
    return sorveglia(w, a, luogo(w, a, foes.of[0]));
  }
  if (c.guarda) c.guarda = 0;
  const d = dist(t.x - a.x, t.y - a.y);
  const prima = c.scelta;
  if (!prima || w.time - c.t > (d < 14 ? 0.2 : d < 50 ? 0.45 : 0.9)) decide(w, a, luogo(w, a, t.kind), intorno(w, a, t));
  const s = c.scelta!;
  // Il segnale parte una volta, quando sceglie di darlo.
  if (s.segnala && !prima?.segnala) segnala(w, a, t);
  if (s.nome === NONFUGGE) {
    if (attento || a.state === CARICANDO) fauna.calm(a);
    return false;
  }
  a.errand = null;
  const foe = w.animal(t.id);
  const verso = Math.atan2(t.y - a.y, t.x - a.x);
  if (s.nome.startsWith(FRONTE) || s.nome.startsWith(CARICA)) {
    a.target = a.crush = a.rival = 0;
    if (s.passo < 0.05) {
      a.state = FA_FRONTE;
      a.moving = false;
      a.vel = 0;
      a.dir += clamp(giro(verso - a.dir), -0.25, 0.25);
    } else {
      a.state = CARICANDO;
      a.breath = clamp(a.breath + (respiro(a.kind, 1) - 1 / 26) * DT, 0, 1);
      a.energy -= brucia(1) * DT;
      w.go(a, t.x, t.y, 0, VERT[a.kind].run * fiatone(a.breath));
      sente(a, 1);
    }
    if (foe && !foe.dead && dist(foe.x - a.x, foe.y - a.y) < 5.5) scontro(w, a, foe, t);
    return true;
  }
  if (s.passo < 0.05) {
    a.state = s.nome.startsWith(PARETE) ? IN_PARETE : STILL;
    if (a.state === IN_PARETE) w.noteOnce('parete', YEAR, `Il camoscio ${a.name} è salito sulla roccia nuda, e il lupo si è fermato sotto.`, 'nota');
    a.moving = false;
    a.vel = 0;
    a.timer = 3;
    a.fear = Math.min(1, a.fear + DT * 0.05);
    return true;
  }
  if (!via) {
    a.fear = Math.min(1, a.fear + (s.passo > 0.6 ? 0.35 : 0.12));
    a.target = a.crush = a.rival = a.perch = 0;
    const cacciato = foe?.target === a.id;
    if (cacciato) w.paura.scare(a.x, a.y, 0.14);
    if (s.passo > 0.6) w.mente.remember(w, a, { of: 'pericolo', what: cacciato ? 'inseguito' : 'avvisato', x: a.x, y: a.y, who: t.id, name: t.name, kind: t.kind, force: cacciato ? 0.95 : 0.5 });
  }
  a.state = s.passo > 0.6 ? 'fugge' : LARGO;
  a.breath = clamp(a.breath + (a.state === 'fugge' ? respiro(a.kind, s.passo) : 0) * DT, 0, 1);
  a.energy -= brucia(s.passo) * DT;
  w.go(a, a.x + Math.cos(s.verso) * 14, a.y + Math.sin(s.verso) * 14, 0, VERT[a.kind].run * Math.min(s.passo, 0.62 + 0.38 * Math.min(1, a.breath * 2.2)));
  sente(a, s.passo);
  return true;
}

/** Muso contro muso. Se il colpo va a segno il lupo lo sente; se no si scansa, e perde un momento. */
function scontro(w: World, a: Bestia, foe: Animal, t: Traccia): void {
  // Un colpo ogni tanto, non a ogni passo: bisogna ripiantarsi.
  if (foe.kind !== 'lupo' || foe.state === INDIETRO || foe.state === SBALZATO || (w.tick + a.id) % 6) return;
  if (w.rng.chance(clamp(forza(a) * 1.1, 0, 0.8))) {
    w.fauna.lotta.colpisce(w, a, foe);
    // Chi si è preso una zannata ci pensa due volte: lo decide lui, sentendo la ferita. Qui conta che ha perso l'attimo.
    foe.breath = Math.max(0, foe.breath - 0.15);
    if (foe.target !== a.id) {
      impara(a, foe.kind, true, 0);
      w.tell(a, `ha caricato il lupo ${foe.name} e l’ha fatto scappare`);
    }
    w.noteOnce('carica', YEAR / 2, `Il cinghiale ${a.name} si è girato e ha caricato il lupo ${foe.name}.`, 'pericolo');
  } else {
    foe.state = SBALZATO;
    foe.timer = 0.9 + 0.8 * w.rng.next();
    foe.vel = 0;
    const h = Math.atan2(foe.y - a.y, foe.x - a.x);
    [foe.tx, foe.ty] = [foe.x + Math.cos(h) * 6, foe.y + Math.sin(h) * 6];
  }
  t.sicuro = 1;
}

// ------------------------------------------------------------------ per chi guarda

/** Ciò che arriva a questi tre e agli altri no: serve al pannello. */
export function sensazioni(w: World, a: Animal, di: (gruppo: 'dentro' | 'simili' | 'altri' | 'luogo', nome: string, forza: number, zona: 'olfatto' | 'vista' | 'udito' | 'memoria' | 'paura' | 'moto' | 'scelta') => void): void {
  const c = a.cervello;
  const t = c?.traccia;
  if (!t && c?.visto !== undefined && PASCOLA.test(a.state)) di('dentro', 'da un po’ non si guarda intorno', 1 - Math.exp(-(w.time - c.visto) / 11), 'paura');
  if (t && INDOLE[a.kind]!.arma > 0.1) di('dentro', a.kind === 'cinghiale' ? 'forza nelle zanne' : 'forza nelle corna', forza(a) / INDOLE[a.kind]!.arma, 'moto');
  const rocce = parete(w, a, t?.kind ?? 'lupo', a.x, a.y);
  if (rocce > 0) di('luogo', 'roccia che lui sa salire', rocce, 'moto');
  const b = nascosto(w, a);
  if (b) di('simili', 'il piccolo nascosto', clamp(1.1 - dist(b.x - a.x, b.y - a.y) / 200, 0.2, 1), 'memoria');
}
