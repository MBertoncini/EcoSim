import { NONFUGGE, cervello, immagina, impara, percepisce, sperata, type Idea, type Traccia } from '../cervello.ts';
import { BUSHES } from '../frutti.ts';
import { vivo } from '../mente.ts';
import { RAZZIA } from '../razzia.ts';
import { ANIMALS, VERT, type Beast, type Kind } from '../species.ts';
import type { Stimolo, Zona } from '../stimoli.ts';
import { DT, YEAR, dist, hidden, mature, type Animal, type Corpse, type Tree, type World } from '../world.ts';
import { serve } from './volpe-orso.ts';

/**
 * Corvo, cicogna e picchio: tre modi di cercare da mangiare con le ali.
 *
 * Il corvo vive di ciò che fanno gli altri: una carcassa, i lupi che ci stanno sopra, un nido lasciato solo, una voce passata da un compagno.
 * La cicogna divide la giornata fra camminare e volare: cerca a piedi finché il posto rende, e si alza quando un altro promette di più.
 * Il picchio non vede le larve. Di un tronco conosce solo l'aspetto, e il suono che fa dopo qualche colpo: deve decidere quanto insistere.
 * Ognuno mette in fila le strade che conosce, immagina quanto rendono, quanto costano e cosa rischia, e può sbagliarsi.
 */
type Bestia = Animal & { kind: Beast };
export const BECCHI = new Set<Kind>(['corvo', 'cicogna', 'picchio']);
type Fonte = 'carcassa' | 'contesa' | 'attesa' | 'lupi' | 'frutti' | 'tana' | 'preda' | 'ricordo' | 'cerca' | 'tronco' | 'qui' | 'prato';
type Come = 'vista' | 'udito' | 'memoria' | 'istinto';

export interface Mira {
  fonte: Fonte;
  nome: string;
  id: number;
  x: number;
  y: number;
  /** A che altezza finisce: un ramo, un nido, il prato. */
  z: number;
  come: Come;
  /** Quanto forte gli arriva, 0..1. */
  forza: number;
  resa: number;
  riesce: number;
  tempo: number;
  rischio: number;
  vale: number;
  dice: string;
}
/** Un tronco o una riva che ha provato: quanto gli ha reso, quanto l'ha già svuotato, e quando. */
export interface Posto {
  id: number;
  x: number;
  y: number;
  resa: number;
  preso: number;
  t: number;
}
export interface Becco {
  /** Quando ha scelto l'ultima volta. */
  t: number;
  meta: Mira | null;
  /** Ciò che sente in giro, dal più forte: lo legge anche il pannello. */
  indizi: { nome: string; forza: number; come: Come }[];
  /** Ciò che ha appena provato o lasciato, e fino a quando non ci ripensa. */
  no: number;
  finoA: number;
  casa: number;
  posti: Posto[];
  /** Il tronco o la riva dove sta adesso, e da quando. */
  qui: number;
  da: number;
  /** Quanto gli rende di solito un posto: lo impara, e serve a capire quando conviene andarsene. */
  solito: number;
  /** Quante bocche lo aspettano al nido. */
  bocche: number;
  /** Corvo fra i lupi: quando prova il prossimo boccone, e fin quando sta alla larga. */
  colpo: number;
  largo: number;
  /** Picchio: chi lo minaccia, cosa ha deciso di fare, e fino a quando. */
  pericolo: Traccia | null;
  riparo: (Idea & { fino: number }) | null;
}
const nuovo = (): Becco => ({ t: -9, meta: null, indizi: [], no: 0, finoA: 0, casa: 0, posti: [], qui: 0, da: 0, solito: 1, bocche: 0, colpo: 0, largo: 0, pericolo: null, riparo: null });
export const becco = (a: Animal): Becco => (cervello(a).becco ??= nuovo());

/** I gesti che il corpo sa già fare: qui si decide soltanto quale. */
export interface Mosse {
  carcassa(a: Bestia, provide: boolean, c: Corpse): boolean;
  caccia(a: Bestia, provide: boolean): void;
  /** Cerca come fa la sua specie, senza puntare niente: dal ramo il corvo, a piedi la cicogna. */
  cerca(a: Bestia, provide: boolean): void;
  segue(a: Bestia, capo: Animal): boolean;
  gola(a: Bestia, b: Animal): number;
  pasto(k: Kind): number;
  presa(k: Kind): number;
}

const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const verso = (a: Animal, x: number, y: number): number => Math.atan2(y - a.y, x - a.x);
const una = (k: Kind): string => {
  if (k in VERT) return VERT[k as Beast].article;
  const n = ANIMALS[k].name.toLowerCase();
  const lei = /^\S*a\b/.test(n) || /^(ape|crisalide|rondine)\b/.test(n);
  return lei ? (/^[aeiou]/.test(n) ? `un’${n}` : `una ${n}`) : /^(s[^aeiou]|z)/.test(n) ? `uno ${n}` : `un ${n}`;
};
const su100 = (p: number): string => `${Math.round(p * 100)} su 100`;
/** Quanto ci tiene alla pelle: gli audaci meno, chi è ferito o spaventato di più. */
const pelle = (a: Animal): number => 2 * (1.6 - 0.6 * a.genes.bold) * (1 + 0.6 * a.ferite + 0.4 * a.fear);
/** Un numero fra 0 e 1 che dipende solo da chi è e da quando: serve alle cose nascoste, senza toccare il caso del mondo. */
const sorte = (i: number, j: number): number => {
  const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

export const RUBA = 'ruba un boccone e salta via';
const LARGO = 'salta indietro: ha rischiato troppo';
const BATTE = 'cerca larve sotto la corteccia';
const GIRA = 'gira dietro al tronco';
const FERMO = 'sta immobile contro il tronco';
const SCAPPA = 'vola via basso tra gli alberi';
const ALZATA = 'si alza in volo verso un’altra riva';
/** In quanto tempo un tronco svuotato torna a riempirsi, e quanto è rapido a svuotarlo. */
const RICRESCE = 260;
const SVUOTA = 24;
/** Quanto sazia un boccone strappato al volo. */
const MORSO = 0.08;
/** Fin dove il corvo, dall'alto, distingue una carcassa. */
const OCCHIO = 260;

/** Ciò che un tronco nasconde davvero. Il picchio non lo sa: lo scopre battendo. Cambia con le stagioni. */
export function larve(w: World, t: Tree): number {
  const s = sorte(t.id, Math.floor((w.time / YEAR) * 4));
  return promette(t) * (0.35 + 1.3 * s);
}
/** Ciò che se ne può dire guardandolo: il legno morto promette più di quello vecchio, il vecchio più del giovane. */
export const promette = (t: Tree): number => (t.state === 'secco' ? 2.5 : t.age / t.maxAge > 0.6 ? 1.35 : 0.8);
const legno = (t: Tree): string => (t.state === 'secco' ? 'tronco secco' : `${t.age / t.maxAge > 0.6 ? 'vecchi' : 'giovan'}${t.sp === 0 || t.sp === 1 ? (t.age / t.maxAge > 0.6 ? 'a' : 'e') : t.age / t.maxAge > 0.6 ? 'o' : 'e'} ${['quercia', 'betulla', 'abete', 'ginepro'][t.sp]}`);

/** Quanto un posto più o meno vivo cambia i bocconi piccoli della cicogna, e quanto si aspetta in tutto al secondo. */
const vivace = (resa: number): number => 0.25 + 0.85 * Math.min(1.8, resa);
const rende = (resa: number): number => resa * 0.009 + VERT.cicogna.scraps * 0.35 * vivace(resa);

export class Becchi {
  /** Bocconi rubati e tentativi andati male, tronchi provati, rifugi dietro al tronco, voli verso altre rive. */
  rubati = 0;
  respinti = 0;
  tronchi = 0;
  nascosti = 0;
  voli = 0;
  private w: World;
  private m: Mosse;
  constructor(w: World, m: Mosse) {
    this.w = w;
    this.m = m;
  }

  // ---------------------------------------------------------------- cosa può fare

  private pesa(a: Bestia, b: Becco, provide: boolean): void {
    const { w } = this;
    const c = cervello(a);
    const v = VERT[a.kind];
    const out: Mira[] = [];
    const nido = provide ? w.fauna.den(a.home) : undefined;
    b.bocche = nido ? w.fauna.young(nido.id).filter((k) => !k.dead && k.kind !== 'uovo').length : 0;
    const tieni = pelle(a);
    const passo = a.kind === 'cicogna' ? v.run * 0.9 : v.walk;
    const di = (fonte: Fonte, nome: string, id: number, x: number, y: number, z: number, come: Come, forza: number, resa: number, riesce: number, lavoro: number, dice: string, rischio = 0): void => {
      if ((id && b.no === id && w.time < b.finoA) || resa <= 0) return;
      const d = dist(x - a.x, y - a.y);
      // Quello che porta ai piccoli va anche riportato indietro: un posto lontano dal nido vale meno.
      const ritorno = nido ? dist(nido.x - x, nido.y - y) / passo : 0;
      const tempo = d / (fonte === 'qui' || (a.kind === 'cicogna' && d < 24) ? v.walk : passo) + lavoro + ritorno;
      const paura = clamp(rischio + 0.3 * w.mente.fear(w, a, x, y));
      const utile = provide ? Math.max(serve(w, a, resa), 0.8 * resa) : serve(w, a, resa);
      // Alla cicogna il viaggio costa poco: plana, e le ali le tiene su l’aria.
      const fatica = fonte === 'prato' ? tempo - 0.85 * (d / passo) : tempo;
      let vale = ((utile * riesce) / (tempo + 5)) * 24 - (fatica / v.drain) * 0.3 - tieni * 0.3 * paura;
      if (b.meta?.fonte === fonte && b.meta.id === id) vale += 0.02 * a.genes.firm + 0.1 * Math.max(0, vale);
      out.push({ fonte, nome, id, x, y, z, come, forza: clamp(forza), resa, riesce: clamp(riesce), tempo, rischio: paura, vale, dice: d > 9 ? `a ${Math.round(d)} passi, ${dice}` : dice });
    };
    if (a.kind === 'corvo') this.corvo(a, c.prove.lupo ? sperata(c, 'lupo', 0.72) : 0.72, provide, di);
    else if (a.kind === 'picchio') this.picchio(a, b, di);
    else this.cicogna(a, b, di);

    // Le prede piccole che ha davvero sotto gli occhi.
    let preda: Animal | undefined;
    let top = 0;
    // La cicogna caccia coi piedi per terra: dall'alto nota solo ciò che ha quasi sotto, non una larva a trenta passi.
    const occhi = v.sight * a.genes.sense * (a.kind === 'cicogna' && a.z > 5 ? 0.35 : 1);
    w.around(a.x, a.y, occhi, (o, d) => {
      if (o === a || o.dead || hidden(o) || (c.no === o.id && w.time < c.finoA)) return;
      const s = this.m.gola(a, o) / (8 + d);
      if (s <= top || (o.kind in VERT && d > 5 && (w.vista.scoperto(a, o, d) < 0.15 || d > v.sight * a.genes.sense * w.paura.shows(w, a, o)))) return;
      [top, preda] = [s, o];
    });
    if (preda) {
      const p = sperata(c, preda.kind, this.m.presa(preda.kind)) * (preda.state === 'fugge' ? 0.5 : 1);
      const d = dist(preda.x - a.x, preda.y - a.y);
      di('preda', a.kind === 'cicogna' ? `affondare il becco su ${una(preda.kind)}` : a.kind === 'picchio' ? `beccare ${una(preda.kind)}` : `piombare su ${una(preda.kind)}`, preda.id, preda.x, preda.y, preda.z, 'vista', 1.1 - d / v.sight, this.m.pasto(preda.kind), p, a.kind === 'cicogna' ? 2 : 4, `ci riesce ${su100(p)}`);
    }
    // Una casa con dei piccoli dentro: pigolii, viavai, e i genitori che possono esserci o no.
    if (a.kind !== 'cicogna') this.nido(a, b, di);
    if (!provide && a.kind !== 'cicogna') this.bacche(a, di);
    if (!provide) {
      const r = w.mente.pantry(w, a, Math.min(260, v.range * 0.7));
      if (r) {
        const q = vivo(a, r, w.time);
        const cosa = r.what === 'carcassa' ? 'c’era una carcassa' : r.what === 'bacche' ? 'c’erano le bacche' : 'ha già mangiato';
        di('ricordo', r.from ? `andare dove ${r.from} ha trovato una carcassa` : `tornare dove ${cosa}`, -Math.round(r.born * 10) - 1, r.x, r.y, 0, 'memoria', q, r.what === 'carcassa' ? 0.4 : 0.25, (r.what === 'carcassa' ? 0.55 : 0.4) * q, 8, r.from ? `se ${r.from} ha detto il vero e ne resta` : 'se c’è ancora');
      }
    }
    out.sort((p, q) => q.vale - p.vale);
    b.t = w.time;
    // Scendendo sulla riva che aveva scelto trova già da mangiare: è arrivata lo stesso, e se ne ricorderà.
    if (b.meta?.fonte === 'prato' && out[0]?.fonte === 'preda' && dist(b.meta.x - a.x, b.meta.y - a.y) < 30) {
      this.voli++;
      this.arriva(b, b.meta.id, a.x, a.y, b.solito);
    }
    b.meta = out[0] ?? null;
    // Tre rive viste da lontano sono un indizio solo: sul pannello basta dirlo una volta.
    const visti = out.filter((o) => o.come !== 'istinto').sort((p, q) => q.forza - p.forza).map((o) => ({ nome: this.indizio(o), forza: o.forza, come: o.come }));
    b.indizi = visti.filter((o, i) => visti.findIndex((p) => p.nome === o.nome) === i).slice(0, 4);
    c.traccia = null;
    c.idee = out.slice(0, 5).map((o) => this.idea(a, o));
    c.scelta = c.idee[0] ?? null;
    c.t = w.time;
  }

  /** Dall'alto il corvo vede la carne, chi la tiene e chi la sta per fare. */
  private corvo(a: Bestia, coi: number, provide: boolean, di: Parameters<Becchi['bacche']>[1]): void {
    const { w } = this;
    for (const o of w.corpses) {
      const d = dist(o.x - a.x, o.y - a.y);
      if (o.meat <= 0.03 || d > OCCHIO) continue;
      const id = chiave(o);
      const f = 1.15 - d / OCCHIO;
      const bocca = provide ? 0.35 : Math.min(1 - a.energy, o.meat / 0.45, 0.8);
      const altri = d < 140 ? this.padroni(a, o) : [];
      if (!altri.length) {
        di('carcassa', `mangiare la carcassa di ${una(o.kind)}`, id, o.x, o.y, 0, 'vista', f, bocca, 0.95, bocca / 0.05, 'non c’è nessuno');
        continue;
      }
      const grossi = altri.filter((x) => x.kind === 'lupo' || x.kind === 'orso').length;
      const chi = altri.length === 1 ? una(altri[0].kind) : altri.every((x) => x.kind === 'lupo') ? `${altri.length} lupi` : `${altri.length} bocche più grosse`;
      const gia = w.fauna.cacciatori.length ? w.fauna.others('corvo').filter((x) => x !== a && !x.dead && dist(x.x - o.x, x.y - o.y) < 14).length : 0;
      // In tanti si confondono gli uni gli altri: ogni corvo in più distrae chi mangia, ogni lupo in più chiude un lato.
      const p = clamp(coi + 0.05 * Math.min(4, gia) - 0.07 * grossi - 0.25 * (1 - a.genes.bold), 0.12, 0.95);
      const boccone = provide ? 0.3 : Math.min(0.6, 1 - a.energy, o.meat / 0.45);
      di('contesa', `rubare un boccone a ${chi}`, id, o.x, o.y, 0, 'vista', f, boccone, p, boccone / (MORSO / 1.2), `a colpo riesce ${su100(p)}`, 0.5 * (1 - p));
      const resta = Math.min(bocca, 0.6 * (o.meat / 0.45) * Math.exp(-0.25 * altri.length));
      di('attesa', `aspettare che ${chi} ${altri.length > 1 ? 'abbiano' : 'abbia'} finito`, id, o.x, o.y, 0, 'vista', f, resta, 0.8, 10 + 7 * altri.length + resta / 0.05, 'ne resterà poca, ma senza rischi', 0.04);
    }
    // Dove vanno i lupi prima o poi c'è carne: lo sa, e li segue soprattutto quando cacciano o nella stagione magra.
    if (!provide) {
      let capo: Animal | undefined;
      let near = 300;
      for (const l of w.fauna.others('lupo')) {
        if (l.dead || hidden(l) || !l.moving) continue;
        const d = dist(l.x - a.x, l.y - a.y) * (l.target > 0 ? 0.6 : 1);
        if (d < near) [near, capo] = [d, l];
      }
      if (capo) {
        const caccia = capo.target > 0 && !!w.animal(capo.target);
        const p = (caccia ? 0.34 : 0.13) * (w.season === 3 ? 1.5 : w.season === 2 ? 1.2 : 0.8);
        di('lupi', 'seguire i lupi dall’alto', capo.id, capo.x, capo.y, 17, 'vista', caccia ? 0.9 : 0.5, 0.6, p, caccia ? 16 : 38, caccia ? 'cacciano: forse avanza carne' : 'prima o poi cacceranno', 0.02);
      }
    }
    // Scrutare dal ramo rende poco, ma rende sempre.
    di('cerca', 'scrutare il prato da un ramo alto', 0, a.x, a.y, 20, 'istinto', 0.2, VERT.corvo.scraps * (a.energy < 0.5 ? 1 : 0.4) * 25, 0.7, 25, 'poco, ma qualcosa si trova sempre');
  }

  /** Il picchio confronta il tronco dove sta con quelli che vede e quelli che ricorda. */
  private picchio(a: Bestia, b: Becco, di: Parameters<Becchi['bacche']>[1]): void {
    const { w } = this;
    const k = VERT.picchio.scraps * (a.energy < 0.5 ? 1 : 0.4);
    const ORIZZONTE = 16;
    const qui = b.qui ? w.tree(b.qui) : undefined;
    const suo = this.posto(b, b.qui);
    if (qui && suo && w.sturdy(qui)) {
      const n = w.time - b.da;
      // I primi colpi dicono poco: finché non si è fatto un'idea del legno gli dà fiducia.
      const q = suo.resa * (1 - suo.preso) * 0.72 * (1 + 1.5 * Math.exp(-n / 4));
      di('qui', `insistere su questo ${qui.state === 'secco' ? 'tronco secco' : 'tronco'}`, qui.id, qui.x, qui.y, a.z, 'udito', clamp(q / 2.2), q * k * ORIZZONTE, 1, ORIZZONTE, n < 3 ? 'ha appena cominciato a battere' : q > 1.15 * b.solito ? 'sotto la corteccia ce n’è ancora' : suo.preso > 0.45 ? 'l’ha quasi svuotato' : 'suona pieno: qui dentro c’è poco');
    }
    const cari: { t: Tree; q: number; noto: Posto | undefined; d: number }[] = [];
    w.treesNear(a.x, a.y, 110, (t, d) => {
      if (!w.sturdy(t) || t.id === b.qui || d < 1) return;
      const noto = this.posto(b, t.id);
      // Uno mai provato è una scommessa: ne conosce l'aspetto, non il dentro. Ogni picchio ha i suoi gusti.
      const q = noto ? noto.resa * (1 - noto.preso * Math.exp(-(w.time - noto.t) / RICRESCE)) : promette(t) * (0.85 + 0.3 * sorte(t.id, a.id));
      cari.push({ t, q: q * 0.72, noto, d });
    });
    cari.sort((p, q) => q.q / (ORIZZONTE + 5 + q.d / 10) - p.q / (ORIZZONTE + 5 + p.d / 10));
    for (const o of cari.slice(0, 3)) di('tronco', o.noto ? `tornare su un tronco che conosce` : `provare un${/^(vecchia|giovane (quercia|betulla))/.test(legno(o.t)) ? 'a' : ''} ${legno(o.t)}`, o.t.id, o.t.x, o.t.y, 8 * o.t.s, o.noto ? 'memoria' : 'vista', clamp(o.q / 2), o.q * k * ORIZZONTE, o.noto ? 0.95 : 0.9, ORIZZONTE, o.noto ? (o.noto.resa > 1.15 * b.solito ? 'l’altra volta rendeva bene' : 'l’altra volta c’era poco') : o.t.state === 'secco' ? 'legno morto: spesso è pieno' : 'da fuori non si capisce');
  }

  /** La cicogna confronta il posto dove cammina con le altre rive che conosce. */
  private cicogna(a: Bestia, b: Becco, di: Parameters<Becchi['bacche']>[1]): void {
    const { w } = this;
    // Quanto lontano guarda, in secondi: su un pasto solo nessun viaggio si ripagherebbe.
    const ORIZZONTE = 90;
    const suo = this.posto(b, b.qui);
    const resa = suo ? suo.resa : 0.5;
    const altre = (x: number, y: number): number => w.fauna.others('cicogna').filter((o) => o !== a && !o.dead && o.z < 2 && dist(o.x - x, o.y - y) < 42).length;
    di('qui', 'cercare ancora qui, a piedi', b.qui || 0, a.x, a.y, 0, 'vista', clamp(resa), rende(resa) * ORIZZONTE, 1, ORIZZONTE, resa > 1.25 * b.solito ? 'l’erba è piena di prede' : resa < 0.6 * b.solito ? 'qui non si muove quasi niente' : 'qualcosa si trova');
    const rive = w.ponds.map((p, i) => ({ p, i, d: dist(p.x - a.x, p.y - a.y) })).filter((o) => o.p.kind !== 'quota' && w.levels[o.i] >= 0.35 && o.i + 1 !== b.qui && o.d < 420).sort((p, q) => p.d - q.d).slice(0, 4);
    for (const { i } of rive) {
      const punto = w.bank(i, sorte(a.id, i) * 2 * Math.PI, 2);
      // Una riva a due passi non vale un volo, ma quella dove sta già planando sì: toglierla all'ultimo la faceva tornare indietro.
      const meta = b.meta?.fonte === 'prato' && b.meta.id === i + 1;
      if (!punto || (!meta && dist(punto[0] - a.x, punto[1] - a.y) < 30)) continue;
      const noto = this.posto(b, i + 1);
      // Ciò che ricorda sbiadisce verso il solito: dopo un po' una riva magra merita un'altra occasione.
      const q = noto ? b.solito + (noto.resa - b.solito) * Math.exp(-(w.time - noto.t) / 240) : b.solito * (0.95 + 0.3 * sorte(i, a.id));
      const folla = altre(...punto);
      di('prato', noto ? 'volare a una riva che conosce' : 'volare a una riva mai provata', i + 1, punto[0], punto[1], 0, noto ? 'memoria' : 'vista', clamp(q), rende(q / (1 + 0.35 * folla)) * ORIZZONTE, noto ? 0.97 : 0.92, ORIZZONTE + 3, folla ? 'ma c’è già un’altra cicogna' : noto ? (noto.resa > b.solito ? 'l’altra volta c’erano rane' : 'l’altra volta c’era poco') : 'non sa cosa troverà');
    }
  }

  private nido(a: Bestia, b: Becco, di: Parameters<Becchi['bacche']>[1]): void {
    const { razzie } = this.w.fauna;
    const casa = razzie.annusa(a);
    if (casa) b.casa = casa.id;
    const d = b.casa ? this.w.fauna.den(b.casa) : undefined;
    if (!d || !razzie.aperta(a, d)) return;
    let loro = 0;
    // Conta solo i genitori che vede: se sono via, per lui il nido è solo.
    for (const o of this.w.fauna.others(d.kind)) if (o.home === d.id && !o.dead && mature(o) && dist(o.x - d.x, o.y - d.y) < 60 && (dist(o.x - a.x, o.y - a.y) < 30 || this.w.vista.vede(a, o))) loro += (VERT[o.kind as Beast].mass + 0.08) * o.genes.bold * (VERT[o.kind as Beast].bird ? 2.6 : 1.7);
    const mio = (VERT[a.kind].mass + 0.08) * a.genes.size;
    const [gusto, scava] = razzie.gusto(a.kind, d.kind);
    const p = clamp(0.3 + 0.55 * gusto) * (mio / (mio + 0.8 * loro));
    di('tana', `razziare il nido di ${VERT[d.kind].article}`, d.id, d.x, d.y, d.z, 'udito', 0.3 + 0.7 * d.odore, 0.36 + 0.2 * Math.min(1, VERT[d.kind].mass), p, 6 + 1.5 * scava, loro ? `genitori al nido: ${su100(p)}` : 'i genitori non si vedono', 0.3 * (loro / (loro + mio)));
  }

  private bacche(a: Bestia, di: (fonte: Fonte, nome: string, id: number, x: number, y: number, z: number, come: Come, forza: number, resa: number, riesce: number, lavoro: number, dice: string, rischio?: number) => void): void {
    const { w } = this;
    if (w.yearPhase < 0.33) return;
    let top: { id: number; sp: number; x: number; y: number; fruit: number } | undefined;
    let meglio = 0;
    for (const o of w.frutti.bushes) {
      if (o.fruit <= 0.12 || o.ripe <= 0.8) continue;
      const d = dist(o.x - a.x, o.y - a.y);
      if (d > 90 || w.steep(o.x, o.y) >= 1.5) continue;
      const q = o.fruit / (20 + d);
      if (q > meglio) [meglio, top] = [q, o];
    }
    if (!top) return;
    const resa = Math.min(1 - a.energy, top.fruit * 3, 0.45);
    di('frutti', `mangiare ${BUSHES[top.sp].berry}`, top.id, top.x, top.y, 1.5, 'vista', top.fruit, resa, 0.97, resa / 0.04, 'sono mature');
  }

  /** Chi sta sulla carcassa e non gli lascerebbe il posto. */
  private padroni(a: Animal, c: Corpse): Animal[] {
    const out: Animal[] = [];
    for (const k of ['lupo', 'orso', 'volpe', 'aquila'] as const) for (const o of this.w.fauna.others(k)) if (o !== a && !o.dead && !o.gone && !hidden(o) && dist(o.x - c.x, o.y - c.y) < 14) out.push(o);
    return out;
  }
  private posto(b: Becco, id: number): Posto | undefined {
    return id ? b.posti.find((p) => p.id === id) : undefined;
  }
  /** Segna dov'è arrivato. Tiene a mente pochi posti: il più vecchio se lo dimentica. */
  private arriva(b: Becco, id: number, x: number, y: number, resa: number): Posto {
    const { w } = this;
    const prima = this.posto(b, b.qui);
    if (b.qui !== id) {
      if (prima) b.solito += 0.2 * (prima.resa * (1 - 0.5 * prima.preso) - b.solito);
      b.qui = id;
      b.da = w.time;
    }
    let p = this.posto(b, id);
    if (p) p.preso *= Math.exp(-(w.time - p.t) / RICRESCE);
    else {
      p = { id, x, y, resa, preso: 0, t: w.time };
      b.posti.push(p);
      if (b.posti.length > 7) b.posti.splice(b.posti.indexOf([...b.posti].filter((o) => o !== p).sort((o, q) => o.t - q.t)[0]), 1);
    }
    p.t = w.time;
    return p;
  }

  private idea(a: Animal, o: Mira): Idea {
    const d = dist(o.x - a.x, o.y - a.y);
    const terra = a.kind === 'cicogna' && o.fonte !== 'prato';
    const via: [number, number, number][] = [];
    // Chi vola immagina di salire, tenersi in quota e scendere: la strada non è una riga per terra.
    const alto = terra ? 0 : Math.max(a.z, o.z, Math.min(18, 5 + d * 0.12));
    if (d > 3) for (let i = 0; i <= 12; i++) {
      const f = i / 12;
      const z = (1 - f) * a.z + f * o.z;
      via.push([a.x + (o.x - a.x) * f, a.y + (o.y - a.y) * f, z + Math.max(0, alto - z) * Math.sin(Math.PI * f) ** 0.7]);
    }
    return { nome: o.nome, verso: d > 1 ? verso(a, o.x, o.y) : a.dir, passo: d > 3 ? 0.6 : 0, x: o.x, y: o.y, vale: o.vale, riesce: o.riesce, costo: o.tempo / VERT[a.kind as Beast].drain, rischio: o.rischio, dice: o.dice, ...(via.length ? { via } : {}) };
  }
  private indizio(o: Mira): string {
    const b = this.w.animal(o.id);
    switch (o.fonte) {
      case 'carcassa': return 'una carcassa senza padrone';
      case 'contesa': case 'attesa': return 'una carcassa contesa';
      case 'lupi': return 'il branco in cammino';
      case 'frutti': return o.nome.replace('mangiare ', '');
      case 'tana': return `pigolii dal nido di ${o.nome.replace(/^.* di /, '')}`;
      case 'ricordo': return o.nome.startsWith('andare') ? `${o.nome.replace(/^andare dove (.*) ha trovato.*$/, '$1')} ha trovato da mangiare` : 'un posto dove ha mangiato';
      case 'tronco': return o.come === 'memoria' ? 'un tronco che ricorda' : o.nome.replace('provare ', '');
      case 'qui': return o.come === 'udito' ? 'il suono del legno' : 'l’erba sotto i piedi';
      case 'prato': return o.come === 'memoria' ? 'una riva che ricorda' : 'dell’acqua, laggiù';
      default: return b ? `vede ${una(b.kind)}` : 'qualcosa che si muove';
    }
  }

  // ---------------------------------------------------------------- fare ciò che ha scelto

  mangia(a: Bestia, provide: boolean): void {
    const { w } = this;
    const b = becco(a);
    const c = cervello(a);
    if (this.allerta(a)) return;
    // Chi ha già il becco in un nido finisce quello che ha cominciato.
    if (RAZZIA.has(a.state) && w.fauna.razzie.prova(a, provide)) return;
    const preda = a.target > 0 ? w.animal(a.target) : undefined;
    if (preda && !preda.dead && !hidden(preda) && b.meta?.fonte === 'preda') return this.tenta(a, b, preda, provide);
    if (w.time < b.largo) {
      a.state = LARGO;
      const k = b.meta;
      if (k) w.go(a, a.x + (a.x - k.x), a.y + (a.y - k.y), 1.5, VERT[a.kind].run * 0.8);
      return;
    }
    const viaggio = b.meta && (b.meta.fonte === 'prato' || b.meta.fonte === 'tronco') && a.moving;
    if (!b.meta || w.time - b.t > (viaggio ? 4 : /^mangia/.test(a.state) ? 3 : 1.5)) this.pesa(a, b, provide);
    for (let prove = 0; prove < 3 && b.meta; prove++) {
      if (this.esegue(a, b, b.meta, provide)) return;
      // Non c'era, o non c'è più: per un po' non ci ripensa, e guarda il resto.
      b.no = b.meta.id;
      b.finoA = w.time + 14;
      this.pesa(a, b, provide);
    }
    c.idee = [];
    this.m.cerca(a, provide);
  }

  private tenta(a: Bestia, b: Becco, preda: Animal, provide: boolean): void {
    const c = cervello(a);
    const pasti = a.meals;
    this.m.caccia(a, provide);
    if (a.target === preda.id) return;
    // Com'è finita: lo ricorda, e la prossima volta si aspetta qualcosa di più giusto.
    const presa = a.meals > pasti;
    impara(a, preda.kind, presa, 10);
    if (!presa) {
      c.no = preda.id;
      c.finoA = this.w.time + 8;
    }
    const qui = a.kind === 'cicogna' ? this.posto(b, b.qui) : undefined;
    if (qui) qui.resa += 0.3 * ((presa ? Math.min(2, this.m.pasto(preda.kind) / 0.14) : 0) - qui.resa);
    b.meta = null;
  }

  private esegue(a: Bestia, b: Becco, o: Mira, provide: boolean): boolean {
    const { w } = this;
    if (o.fonte !== 'preda' && a.target && !RAZZIA.has(a.state)) a.target = 0;
    if (o.fonte !== 'frutti' && a.perch < 0) a.perch = 0;
    switch (o.fonte) {
      case 'carcassa':
      case 'attesa': {
        const c = w.corpses.find((q) => chiave(q) === o.id);
        return !!c && c.meat > 0 && this.m.carcassa(a, provide, c);
      }
      case 'contesa': {
        const c = w.corpses.find((q) => chiave(q) === o.id);
        return !!c && c.meat > 0 && this.ruba(a, b, c, provide);
      }
      case 'lupi': {
        const capo = w.animal(o.id);
        return !!capo && !capo.dead && !hidden(capo) && this.m.segue(a, capo);
      }
      case 'frutti':
        a.perch = o.id;
        return w.frutti.snack(w, a, 0);
      case 'tana': {
        const d = w.fauna.den(o.id);
        if (!d || !w.fauna.razzie.aperta(a, d)) return false;
        w.fauna.razzie.parte(a, d);
        return w.fauna.razzie.prova(a, provide);
      }
      case 'preda': {
        const p = w.animal(o.id);
        if (!p || p.dead || hidden(p)) return false;
        a.target = p.id;
        a.timer = 9;
        this.tenta(a, b, p, provide);
        return true;
      }
      case 'ricordo': {
        a.state = 'torna in un posto che ricorda';
        if (w.fauna.move(a, o.x, o.y, a.kind === 'cicogna' ? 0 : 9, a.kind === 'cicogna' ? VERT.cicogna.run * 0.9 : VERT[a.kind].walk) > 10) return true;
        const r = a.memory.find((q) => q.of === 'cibo' && q.x === o.x && q.y === o.y);
        if (r) r.force *= 0.5;
        return false;
      }
      case 'tronco':
      case 'qui':
        return a.kind === 'picchio' ? this.batte(a, b, o, provide) : this.cammina(a, b, provide);
      case 'prato': {
        a.state = ALZATA;
        if (w.fauna.move(a, o.x, o.y, 0, VERT.cicogna.run * 0.9) > 2.5) return true;
        this.voli++;
        this.arriva(b, o.id, o.x, o.y, b.solito);
        a.tx = a.x;
        a.ty = a.y;
        b.meta = null;
        return this.cammina(a, b, provide);
      }
      default:
        if (a.kind === 'corvo' && (w.tick + a.id) % 20 === 0 && w.fauna.razzie.fiutaUova(a)) return true;
        this.m.cerca(a, provide);
        return true;
    }
  }

  /** Fra le zampe dei lupi: un passo dentro, un colpo di becco, un salto fuori. Ogni volta può andare male. */
  private ruba(a: Bestia, b: Becco, c: Corpse, provide: boolean): boolean {
    const { w } = this;
    const altri = this.padroni(a, c);
    if (!altri.length) return this.m.carcassa(a, provide, c);
    // Entra dal lato più lontano dai musi.
    let [sx, sy] = [0, 0];
    for (const o of altri) {
      const d = dist(o.x - c.x, o.y - c.y) || 1;
      sx -= (o.x - c.x) / d;
      sy -= (o.y - c.y) / d;
    }
    const h = Math.abs(sx) + Math.abs(sy) < 0.1 ? a.id * 2.4 : Math.atan2(sy, sx) + 0.35 * ((a.id % 3) - 1);
    a.state = RUBA;
    if (w.fauna.move(a, c.x + Math.cos(h) * 1.9, c.y + Math.sin(h) * 1.9, 0, VERT.corvo.walk) > 1.2) return true;
    a.moving = false;
    a.dir = h + Math.PI;
    w.scene(`ruba-${a.id}`, 6, `Il corvo ${a.name} ruba un boccone sotto il naso di ${una(altri[0].kind)}`, a);
    if (w.time < b.colpo) return true;
    b.colpo = w.time + 1.2;
    const grossi = altri.filter((o) => o.kind === 'lupo' || o.kind === 'orso').length;
    const ok = w.rng.chance(clamp(0.84 - 0.07 * grossi - 0.15 * (1 - a.genes.speed), 0.3, 0.95));
    impara(a, 'lupo', ok, 10);
    if (!ok) {
      this.respinti++;
      a.fear = Math.min(1, a.fear + 0.25);
      b.largo = w.time + 2.5;
      // Quasi sempre è solo uno spavento.
      if (w.rng.chance(0.06)) a.ferite = Math.min(1, a.ferite + 0.15);
      w.mente.remember(w, a, { of: 'pericolo', what: 'preso', x: c.x, y: c.y, kind: altri[0].kind, force: 0.25 });
      return true;
    }
    this.rubati++;
    const morso = Math.min(MORSO, c.meat / 0.45);
    c.meat -= morso * 0.45;
    if (provide) {
      a.cargo = Math.min(1, a.cargo + 0.3);
      a.bocca = 'carne';
    } else a.energy = Math.min(1, a.energy + morso);
    w.noteOnce('corvo-ladro', YEAR, `Il corvo ${a.name} entra fra chi mangia, strappa un boccone e salta via. Conosce la distanza giusta.`, 'nota');
    return true;
  }

  /** Il picchio sul tronco: batte, ascolta, e a poco a poco sa quanto c'è dentro. */
  private batte(a: Bestia, b: Becco, o: Mira, provide: boolean): boolean {
    const { w } = this;
    const t = w.tree(o.id);
    if (!t || !w.sturdy(t)) return false;
    a.perch = t.id;
    const suo = b.qui === t.id ? this.posto(b, t.id) : undefined;
    const sale = suo ? Math.min(7, 0.28 * (w.time - b.da)) : 0;
    const lato = (a.id + t.id) % 2 ? 1 : -1;
    const [x, y, z] = [t.x + lato * 1.5 * t.s, t.y + 1.2, (6 + (a.id % 5) + sale) * t.s];
    if (w.fauna.move(a, x, y, z, VERT.picchio.walk) > 0.8) {
      a.state = 'vola tra gli alberi';
      return true;
    }
    a.moving = false;
    a.dir = Math.atan2(t.y - a.y, t.x - a.x);
    a.state = BATTE;
    if (!suo) {
      this.tronchi++;
      this.arriva(b, t.id, t.x, t.y, promette(t));
      b.t = Math.max(b.t, w.time - 0.2);
      return true;
    }
    suo.t = w.time;
    // Ogni colpo dice qualcosa: dopo pochi secondi ciò che crede somiglia a ciò che c'è.
    const vero = larve(w, t);
    suo.resa += (1 - Math.exp(-DT / 2.2)) * (vero - suo.resa);
    const g = VERT.picchio.scraps * (a.energy < 0.5 ? 1 : 0.4) * vero * (1 - suo.preso);
    suo.preso += (DT / SVUOTA) * (1 - suo.preso);
    a.energy = Math.min(1, a.energy + g * DT);
    if (provide && w.rng.chance(g * DT * 4)) a.cargo = 0.5;
    return true;
  }

  private cammina(a: Bestia, b: Becco, provide: boolean): boolean {
    const { w } = this;
    // Sta scendendo a cercare qui: non va da nessun'altra parte, e non deve dirlo.
    if (a.z > 0.5) {
      a.state = 'passeggia in cerca di rane e pesci';
      w.go(a, a.x + Math.cos(a.dir) * 4, a.y + Math.sin(a.dir) * 4, 0, VERT.cicogna.walk);
      return true;
    }
    const { index } = w.basin(a.x, a.y);
    const suo = b.qui === index + 1 ? this.posto(b, b.qui) : undefined;
    const p = suo ?? this.arriva(b, index + 1, a.x, a.y, b.solito);
    p.t = w.time;
    // Camminando guarda: dove non salta fuori niente la fiducia cala in pochi secondi, dove le rane scappano da tutte le parti cresce.
    if ((w.tick + a.id) % 10 === 0) {
      let n = 0;
      w.around(a.x, a.y, VERT.cicogna.sight * a.genes.sense, (o) => {
        if (o !== a && !o.dead && !hidden(o) && this.m.gola(a, o) > 0 && cervello(a).no !== o.id) n++;
      });
      const vede = Math.min(2, 0.1 + 0.45 * n);
      p.resa += (1 - Math.exp((-DT * 10) / (vede < p.resa ? 5 : 9))) * (vede - p.resa);
    }
    this.m.cerca(a, provide);
    // Ciò che becca fra un colpo grosso e l'altro dipende da quanto il posto è vivo.
    a.energy = clamp(a.energy + VERT.cicogna.scraps * (a.energy < 0.5 ? 1 : 0.4) * (vivace(p.resa) - 1) * DT);
    return true;
  }

  // ---------------------------------------------------------------- il picchio e chi lo caccia

  /** Vero se adesso pensa a salvarsi. Il tronco è il suo scudo: basta tenerlo in mezzo. */
  allerta(a: Bestia): boolean {
    if (a.kind !== 'picchio') return false;
    const { w } = this;
    const b = becco(a);
    if ((w.tick + a.id) % 4 === 0) this.guarda(a, b);
    const r = b.riparo;
    if (!r) return false;
    const p = b.pericolo;
    if (w.time > r.fino || !p) {
      b.riparo = null;
      b.meta = null;
      if (cervello(a).traccia === p) cervello(a).traccia = null;
      return false;
    }
    if (r.nome === NONFUGGE) return false;
    const t = w.tree(a.perch);
    if (r.nome === SCAPPA || !t) {
      a.state = SCAPPA;
      w.go(a, r.x, r.y, Math.min(a.z, 7), VERT.picchio.run);
      return true;
    }
    a.state = r.nome;
    a.moving = false;
    if (r.nome === GIRA) {
      // Dall'altra parte rispetto a lui, e continua a girare se lui gira.
      const h = Math.atan2(t.y - p.y, t.x - p.x);
      w.go(a, t.x + Math.cos(h) * 1.5 * t.s, t.y + Math.sin(h) * 1.3 * t.s, a.z, VERT.picchio.walk * 0.6);
      a.dir = h + Math.PI;
    }
    return true;
  }

  private guarda(a: Bestia, b: Becco): void {
    const { w } = this;
    let foe: Animal | undefined;
    let near = 95 * a.genes.sense;
    for (const k of ['aquila', 'allocco'] as const) for (const o of w.fauna.others(k)) {
      const d = dist(o.x - a.x, o.y - a.y);
      if (d < near && !o.dead && !hidden(o) && o.moving && w.vista.vede(a, o)) [near, foe] = [d, o];
    }
    if (!foe) {
      if (b.pericolo) immagina(b.pericolo, DT * 4);
      if (b.pericolo && b.pericolo.sicuro < 0.35) b.pericolo = null;
      return;
    }
    const c = cervello(a);
    const prima = c.traccia;
    c.traccia = b.pericolo?.id === foe.id ? b.pericolo : null;
    const p = (b.pericolo = percepisce(w, a, foe, 'vista', DT * 4));
    c.traccia = prima;
    if (b.riparo && w.time < b.riparo.fino - 1.2) return;
    const idee = this.ripari(a, p);
    const nuovaScelta = idee[0];
    if (nuovaScelta.nome === NONFUGGE) {
      // L'ha visto e non gli importa: continua a mangiare, e sul pannello resta ciò che mangia.
      b.riparo = null;
      return;
    }
    if (nuovaScelta.nome === GIRA && b.riparo?.nome !== GIRA) {
      this.nascosti++;
      w.noteOnce('picchio-gira', YEAR, `Il picchio ${a.name} ha visto ${una(foe.kind)} e gira dietro al tronco: il legno resta sempre in mezzo.`, 'nota');
    }
    b.riparo = { ...nuovaScelta, fino: w.time + 3 };
    Object.assign(c, { traccia: p, idee, scelta: nuovaScelta, t: w.time });
  }
  /** Cosa può fare con quel pericolo lì, dal più conveniente. */
  ripari(a: Bestia, p: Traccia): Idea[] {
    const { w } = this;
    const t = w.tree(a.perch);
    const sul = !!t && w.sturdy(t) && dist(t.x - a.x, t.y - a.y) < 4;
    const d = dist(p.x - a.x, p.y - a.y);
    const v = Math.hypot(p.vx, p.vy) || 1;
    const viene = clamp((p.vx * (a.x - p.x) + p.vy * (a.y - p.y)) / (v * (d || 1)));
    // Quanto teme che tocchi a lui: conta quanto è vicino e se punta da questa parte.
    const teme = clamp(1.15 - d / 95) * (0.1 + 0.9 * viene) * p.sicuro;
    const h = verso(a, p.x, p.y) + Math.PI;
    const out: Idea[] = [];
    const di = (nome: string, riesce: number, costo: number, passo: number, x: number, y: number): void => void out.push({ nome, verso: h, passo, x, y, vale: -pelle(a) * (1 - riesce) * teme - costo, riesce, costo, rischio: 1 - riesce, dice: `se la cava ${su100(1 - (1 - riesce) * teme)}`, via: [[a.x, a.y, a.z], [(a.x + x) / 2, (a.y + y) / 2, a.z], [x, y, nome === SCAPPA ? Math.min(a.z, 7) : a.z]] });
    if (sul) {
      // Un fusto sottile non copre nemmeno un picchio.
      di(GIRA, 0.95 - 0.45 * clamp(1 - t.s), 0.05, 0.3, t.x + Math.cos(h) * 1.5 * t.s, t.y + Math.sin(h) * 1.3 * t.s);
      di(FERMO, 0.55 + 0.25 * clamp(d / 95), 0.035, 0, a.x, a.y);
    }
    di(SCAPPA, 0.35 + 0.45 * clamp(d / 70), 0.09, 1, a.x + Math.cos(h) * 40, a.y + Math.sin(h) * 40);
    di(NONFUGGE, 0.1, 0, 0, a.x, a.y);
    return out.sort((q, r) => r.vale - q.vale);
  }

  /** Quando non ha fame. Vero se ha altro a cui pensare. */
  ozia(a: Bestia): boolean {
    if (this.allerta(a)) return true;
    const c = a.cervello;
    if (c?.idee.length) Object.assign(c, { idee: [], scelta: null, traccia: null });
    if (c?.becco) c.becco.meta = null;
    return false;
  }

  /** Ciò che gli arriva, per il pannello. Solo lettura. */
  sentori(a: Animal): Stimolo[] {
    const b = a.cervello?.becco;
    if (!b) return [];
    const { w } = this;
    const out: Stimolo[] = [];
    const zona: Record<Come, Zona> = { vista: 'vista', udito: 'udito', memoria: 'memoria', istinto: 'fame' };
    if (w.time - b.t < 6) for (const o of b.indizi) out.push({ gruppo: o.come === 'memoria' || /suono|erba|acqua|tronco|quercia|betulla|abete|ginepro/.test(o.nome) ? 'luogo' : 'altri', nome: o.nome, forza: o.forza, zona: zona[o.come] });
    if (b.bocche) out.push({ gruppo: 'simili', nome: b.bocche > 1 ? `${b.bocche} piccoli da sfamare` : 'un piccolo da sfamare', forza: 0.5 + 0.12 * b.bocche, zona: 'fame' });
    if (b.pericolo && b.pericolo !== a.cervello!.traccia) out.push({ gruppo: 'altri', nome: `tiene d’occhio ${una(b.pericolo.kind)}`, forza: Math.max(0.3, b.pericolo.sicuro * clamp(1.15 - dist(b.pericolo.x - a.x, b.pericolo.y - a.y) / 95)), zona: 'paura' });
    return out;
  }
}
/** Una carcassa non ha un numero: la riconosce da dov'è. */
const chiave = (c: Corpse): number => -(Math.round(c.x) * 10000 + Math.round(c.y));

/** Cosa sa di sé e del posto, per il pannello. */
export function saDiSe(a: Animal): string {
  const c = a.cervello;
  const b = c?.becco;
  if (!c || !b) return '';
  const p = b.posti.find((o) => o.id === b.qui);
  if (a.kind === 'corvo') {
    const l = c.prove.lupo;
    const n = l ? Math.round(l.si + l.no) : 0;
    return n ? `Fra chi mangia una carcassa gli è andata bene ${Math.round(l!.si)} volte su ${n}.` : 'Non ha ancora provato a rubare ai lupi.';
  }
  if (!p) return 'Non conosce ancora questo posto.';
  const q = p.resa * (1 - p.preso);
  const rende = q > 1.15 * b.solito ? 'rende più del solito' : q < 0.7 * b.solito ? 'rende meno del solito' : 'rende come al solito';
  const quanti = b.posti.length;
  return a.kind === 'picchio' ? `Questo tronco ${rende}. ${quanti > 1 ? `Ne ricorda ${quanti}.` : 'È il primo che prova.'}` : `Questa riva ${rende}. ${quanti > 1 ? `Ne ricorda ${quanti}.` : 'Non ne conosce altre.'}`;
}
