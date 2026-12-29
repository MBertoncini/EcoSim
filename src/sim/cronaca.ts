import { KILLERS } from '../ui/parole.ts';
import { isBeast } from './fauna.ts';
import { ANIMALS, VERT, type Beast, type Kind } from './species.ts';
import type { Kin } from './stirpe.ts';
import { SEASON, YEAR, mature, type Animal, type Counts, type Tone, type World } from './world.ts';

/** Un passaggio di una storia, col posto in cui è successo. */
export interface Capitolo {
  t: number;
  text: string;
  tone: Tone;
  x: number;
  y: number;
  /** Chi andare a vedere. */
  who: number;
}
export type Trama = 'famiglia' | 'ultimi' | 'ritorno' | 'rivali';
export interface Storia {
  id: number;
  trama: Trama;
  kind: Beast;
  titolo: string;
  /** Di chi si parla adesso, e tutti quelli della storia. */
  eroe: number;
  chi: number[];
  da: number;
  /** -1 finché continua. */
  fine: number;
  capitoli: Capitolo[];
  /** L'ultima pagina di biografia già raccontata, e quanto manca alla prossima mossa. */
  letto: number;
  fame: boolean;
  /** Gli agguati a cui è scampato, e i compagni di branco che aveva attorno. */
  scampi: number;
  branco: number[];
}
/** Una conseguenza: qualcosa è cambiato perché prima è cambiato qualcos'altro. */
export interface Nesso {
  t: number;
  text: string;
  causa: string;
  effetto: string;
  /** Prima e dopo, della causa e dell'effetto. */
  da: [number, number];
  a: [number, number];
}
export interface Annata {
  anno: number;
  titolo: string;
  righe: { text: string; tone: Tone }[];
  nati: number;
  morti: number;
}

/** Quanto una specie regge una storia: chi ha una famiglia, un territorio e una vita abbastanza lunga da affezionarsi. */
const EROI: Partial<Record<Beast, number>> = { lupo: 5, volpe: 5, orso: 4.5, capriolo: 4, cinghiale: 3.6, camoscio: 3.6, aquila: 4, marmotta: 3.2, cicogna: 3.2, lepre: 2.4, allocco: 3, riccio: 2.4, scoiattolo: 2.2 };
const MAX = 40;
const CAPITOLI = 26;

const DOVE = { prato: 'nel prato', bosco: 'nel bosco', arido: 'nella terra arida', pascolo: 'sui pascoli alti', roccia: 'tra le rocce', carso: 'sull’altopiano carsico' } as const;
const PRONTI = ['Primavera', 'Estate', 'Autunno', 'Inverno'];
/** «una lupa», «un maschio di volpe». */
export function chiE(kind: Beast, female: boolean): string {
  const { article } = VERT[kind];
  const f = /^una |^un’/.test(article);
  if (kind === 'lupo' && female) return 'una lupa';
  if (kind === 'orso' && female) return 'un’orsa';
  if (f === female) return article;
  return `${female ? 'una femmina' : 'un maschio'} di ${article.replace(/^una |^uno |^un’|^un /, '')}`;
}

const maiuscola = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
const oa = (f: boolean): string => (f ? 'a' : 'o');
const elenco = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
/** «le volpi», «i lupi», «gli orsi». */
export const tutti = (k: Beast): string => {
  const p = ANIMALS[k].plural.toLowerCase();
  const f = VERT[k].article.startsWith('una') || VERT[k].article.startsWith('un’');
  return `${f ? 'le' : /^([aeiou]|s[^aeiou]|z)/.test(p) ? 'gli' : 'i'} ${p}`;
};
const dei = (k: Beast): string => tutti(k).replace(/^le /, 'delle ').replace(/^gli /, 'degli ').replace(/^i /, 'dei ');

/** Come se n'è andato, con il suo perché. */
export function sorte(k: { name: string; female: boolean; fate: string; killer: Kin['killer'] }): string {
  const o = oa(k.female);
  switch (k.fate) {
    case 'predato': return `${k.name} è stat${o} pres${o} ${KILLERS[k.killer!] ?? 'da un cacciatore'}`;
    case 'vecchiaia': return `${k.name} è mort${o} di vecchiaia`;
    case 'fame': return `${k.name} è mort${o} di fame`;
    case 'sete': return `${k.name} è mort${o} di sete`;
    case 'gelo':
    case 'freddo': return `Il freddo ha portato via ${k.name}`;
    case 'malattia': return `${k.name} è mort${o} di malattia`;
    case 'ferite': return `${k.name} è mort${o} per le ferite`;
    case 'partito': return `${k.name} è partit${o} in cerca di un territorio suo`;
    case 'debole': return `${k.name} era troppo debole, e non ce l’ha fatta`;
    default: return `${k.name} non c’è più`;
  }
}
const CAUSE: [RegExp, string][] = [[/^fame$/, 'di fame'], [/^sete$/, 'di sete'], [/^(gelo|freddo)$/, 'di freddo'], [/^malattia$/, 'di malattia'], [/^vecchiaia$/, 'di vecchiaia'], [/^ferite$/, 'di ferite'], [/^predato$/, 'presi da un cacciatore']];
const causa = (fate: string): string => CAUSE.find(([r]) => r.test(fate))?.[1] ?? 'altro';

/** Pagine di biografia che non fanno avanzare una storia. */
const NOIA = /^(ha imparato|ha ritrovato una scorta|ha seminato|è nat|ha preso|è diventato padre|ha partorito|ha scordato|ha perso [A-Z]|è guarit)/;

type Misure = Record<string, number>;
interface Regola {
  causa: string;
  effetto: string;
  /** Vanno nello stesso verso, o in verso opposto. */
  segno: 1 | -1;
  /** Il minimo perché l'effetto si noti. */
  soglia: number;
  dice: (cresce: boolean, da: [string, string], a: [string, string]) => string;
}
const REGOLE: Regola[] = [
  { causa: 'lupo', effetto: 'capriolo', segno: -1, soglia: 6, dice: (su, c, e) => su ? `I lupi sono più di un anno fa, ${c[1]} contro ${c[0]}, e i caprioli meno: da ${e[0]} a ${e[1]}. Chi resta non si ferma mai a lungo a brucare.` : `I lupi sono scesi da ${c[0]} a ${c[1]}, e i caprioli sono saliti da ${e[0]} a ${e[1]}: nessuno li fa più scappare dai pascoli migliori.` },
  { causa: 'lupo', effetto: 'cinghiale', segno: -1, soglia: 5, dice: (su, c, e) => su ? `I lupi sono saliti da ${c[0]} a ${c[1]}, e i cinghiali sono scesi da ${e[0]} a ${e[1]}: un cinghialetto è più facile da prendere di un capriolo.` : `Meno lupi, ${c[1]} contro ${c[0]}, e più cinghiali: da ${e[0]} a ${e[1]}. La terra rivoltata si vede da lontano.` },
  { causa: 'capriolo', effetto: 'alberelli', segno: -1, soglia: 14, dice: (su, c, e) => su ? `I caprioli sono passati da ${c[0]} a ${c[1]} e brucano i germogli: gli alberi giovani sono scesi da ${e[0]} a ${e[1]}. Il bosco di domani sarà più rado.` : `Con meno caprioli, da ${c[0]} a ${c[1]}, i germogli hanno il tempo di crescere: gli alberi giovani sono saliti da ${e[0]} a ${e[1]}. Il bosco avanza nel prato.` },
  { causa: 'capriolo', effetto: 'erba', segno: -1, soglia: 6, dice: (su, c, e) => su ? `Più caprioli, da ${c[0]} a ${c[1]}, ed erba più bassa: copriva il ${e[0]}% dei pascoli, ora il ${e[1]}%.` : `I caprioli sono calati da ${c[0]} a ${c[1]} e l’erba è tornata alta: dal ${e[0]}% al ${e[1]}% dei pascoli.` },
  { causa: 'topo', effetto: 'allocco', segno: 1, soglia: 4, dice: (su, c, e) => su ? `Un anno di topi, da ${c[0]} a ${c[1]}, e gli allocchi hanno allevato più piccoli: da ${e[0]} a ${e[1]}.` : `I topi sono calati da ${c[0]} a ${c[1]}, e con loro gli allocchi: da ${e[0]} a ${e[1]}. Di notte si sentono meno richiami.` },
  { causa: 'topo', effetto: 'volpe', segno: 1, soglia: 5, dice: (su, c, e) => su ? `Tanti topi, da ${c[0]} a ${c[1]}, tante volpi: da ${e[0]} a ${e[1]}.` : `Senza topi, da ${c[0]} a ${c[1]}, le volpi faticano: da ${e[0]} a ${e[1]}.` },
  { causa: 'topo', effetto: 'vipera', segno: 1, soglia: 6, dice: (su, c, e) => su ? `I topi sono saliti da ${c[0]} a ${c[1]}, e le vipere, che li aspettano tra i sassi, da ${e[0]} a ${e[1]}.` : `I topi sono scesi da ${c[0]} a ${c[1]}, e le vipere da ${e[0]} a ${e[1]}.` },
  { causa: 'volpe', effetto: 'lepre', segno: -1, soglia: 10, dice: (su, c, e) => su ? `Più volpi, da ${c[0]} a ${c[1]}, e meno lepri: da ${e[0]} a ${e[1]}.` : `Le volpi sono scese da ${c[0]} a ${c[1]}, e le lepri ne approfittano: da ${e[0]} a ${e[1]}.` },
  { causa: 'aquila', effetto: 'marmotta', segno: -1, soglia: 6, dice: (su, c, e) => su ? `Le aquile sono salite da ${c[0]} a ${c[1]}, e sui pascoli alti le marmotte sono scese da ${e[0]} a ${e[1]}.` : `Con meno aquile, da ${c[0]} a ${c[1]}, le marmotte sono salite da ${e[0]} a ${e[1]}.` },
  { causa: 'ape', effetto: 'fiori', segno: 1, soglia: 1200, dice: (su, c, e) => su ? `Più api, da ${c[0]} a ${c[1]}, più fiori impollinati, più semi: le piante sono passate da ${e[0]} a ${e[1]}.` : `Le api sono scese da ${c[0]} a ${c[1]}, e i fiori che nessuno visita non fanno semi: le piante sono passate da ${e[0]} a ${e[1]}.` },
  { causa: 'afidi', effetto: 'coccinella', segno: 1, soglia: 60, dice: (su, c, e) => su ? `Gli afidi sono passati da ${c[0]} a ${c[1]}, e le coccinelle che se ne nutrono da ${e[0]} a ${e[1]}.` : `Meno afidi, da ${c[0]} a ${c[1]}, e meno coccinelle: da ${e[0]} a ${e[1]}.` },
];

/**
 * Chi racconta il prato: sceglie dei protagonisti e li segue, nota chi sta per sparire e chi torna,
 * lega le cause alle conseguenze e alla fine di ogni anno tira le somme. Osserva soltanto: non usa il caso e non tocca nessuno.
 */
export class Cronaca {
  storie: Storia[] = [];
  nessi: Nesso[] = [];
  annate: Annata[] = [];
  /** Cambia quando c'è qualcosa di nuovo da leggere. */
  versione = 0;
  private prossima = 1;
  private anno = 0;
  /** Quanti erano all'inizio dell'anno, e il massimo che si è visto. */
  private inizio: Misure = {};
  private massimo: Misure = {};
  /** Medie di ogni stagione, la più recente in fondo. */
  private stagioni: Misure[] = [];
  private somma: Misure = {};
  private quante = 0;
  private stagione = -1;
  private battuta = -1;
  private dette: Record<string, number> = {};
  private duelli: Record<string, { n: number; t: number }> = {};

  /** Una volta al secondo. */
  tick(w: World): void {
    // Il primo protagonista serve subito, a chi apre un prato nuovo: non aspetta il censimento.
    if (!this.storie.length && w.tick > 20) this.scegli(w);
    const c = w.history[w.history.length - 1];
    if (!c) return;
    if (this.anno !== w.year) {
      if (this.anno) this.chiudi(w, c);
      this.anno = w.year;
      this.inizio = this.presenti(w, c);
    }
    if (w.tick % 100 === 5 && this.battuta !== Math.floor(w.time / SEASON)) {
      if (this.battuta >= 0) this.stagionale(w);
      this.battuta = Math.floor(w.time / SEASON);
    }
    this.vite(w);
    this.sfide(w);
    if (w.tick % 100 !== 5) return;
    this.rari(w, c);
    this.misura(w, c);
    const vive = this.storie.filter((s) => s.fine < 0 && s.trama === 'famiglia').length;
    if (vive < 2 && (vive === 0 || w.tick % 1000 === 5 || w.tick < 400)) this.scegli(w);
  }

  /** Quanti sono, contando anche chi è in viaggio e tornerà. */
  private presenti(w: World, c: Counts): Misure {
    const m: Misure = { ...c };
    for (const a of w.fauna.away) m[a.kind] = (m[a.kind] ?? 0) + 1;
    return m;
  }
  private apri(w: World, trama: Trama, kind: Beast, titolo: string, chi: number[]): Storia {
    const s: Storia = { id: this.prossima++, trama, kind, titolo, eroe: chi[0] ?? 0, chi, da: w.time, fine: -1, capitoli: [], letto: w.time, fame: false, scampi: 0, branco: [] };
    this.storie.push(s);
    if (this.storie.length > MAX) this.storie.splice(this.storie.findIndex((o) => o.fine >= 0), 1);
    this.versione++;
    return s;
  }
  private scrivi(w: World, s: Storia, text: string, tone: Tone, at?: { x: number; y: number; id?: number }): void {
    const p = at ?? w.animal(s.eroe) ?? s.capitoli[s.capitoli.length - 1] ?? { x: 0, y: 0 };
    s.capitoli.push({ t: w.time, text, tone, x: p.x, y: p.y, who: (p as { id?: number }).id ?? s.eroe });
    // L'inizio resta, il mezzo si dimentica per primo.
    if (s.capitoli.length > CAPITOLI) s.capitoli.splice(3, 1);
    this.versione++;
  }
  /** La storia viva più importante, per chi vuole un protagonista. */
  get principale(): Storia | undefined {
    return this.storie.find((s) => s.fine < 0 && s.trama === 'famiglia') ?? this.storie.find((s) => s.fine < 0 && s.eroe > 0);
  }

  // ---------------------------------------------------------------- famiglie

  /** Il prossimo protagonista: un adulto giovane, di una specie che non si è appena raccontata, meglio se ha già qualcuno. */
  private scegli(w: World): void {
    const recenti = this.storie.slice(-3).map((s) => s.kind);
    const presi = new Set(this.storie.filter((s) => s.fine < 0).flatMap((s) => s.chi));
    let best: Animal | undefined;
    let bv = 0;
    for (const a of w.animals) {
      if (!isBeast(a) || !EROI[a.kind] || presi.has(a.id) || !mature(a)) continue;
      const eta = a.age / a.maxAge;
      if (eta > 0.6 || a.energy < 0.35) continue;
      const v = EROI[a.kind]! - (recenti.includes(a.kind) ? 3 : 0) + (a.female ? 0.6 : 0) + Math.min(1.5, a.children * 0.4) + (a.home ? 0.4 : 0) + (a.kind === 'lupo' ? (w.fauna.leads(a) ? 1 : -2) : 0) + (0.6 - eta) + a.genes.bold * 0.3;
      if (v > bv) {
        bv = v;
        best = a;
      }
    }
    if (!best) return;
    const a = best as Animal & { kind: Beast };
    const s = this.apri(w, 'famiglia', a.kind, `${a.name}, ${chiE(a.kind, a.female)}`, [a.id]);
    this.scrivi(w, s, this.presenta(w, a), 'nota', a);
  }
  /** Chi è, dove vive e che cosa ha davanti. */
  presenta(w: World, a: Animal & { kind: Beast }): string {
    const v = VERT[a.kind];
    const eta = a.age / a.maxAge;
    const o = oa(a.female);
    const quando = eta < 0.25 ? `È ancora giovane` : eta < 0.5 ? `È nel pieno delle forze` : `Ha già visto parecchi inverni`;
    const simili = w.animals.filter((b) => b.kind === a.kind && b.id !== a.id && mature(b));
    const vicino = simili.filter((b) => a.home > 0 && b.home === a.home);
    const legami = a.kind === 'lupo' && vicino.length ? `Vive in un branco di ${vicino.length + 1}: con ${a.female ? 'lei' : 'lui'} ${vicino.length > 1 ? 'ci sono' : 'c’è'} ${vicino.length > 3 ? `${vicino.slice(0, 3).map((b) => b.name).join(', ')} e altri` : elenco(vicino.map((b) => b.name))}.` : simili.length ? `In tutto il prato ${simili.length === 1 ? 'c’è solo un altro' : `ci sono altri ${simili.length}`} ${simili.length === 1 ? 'adulto come' : 'adulti come'} ${a.female ? 'lei' : 'lui'}.` : `È l’unic${o} della sua specie rimast${o} qui.`;
    const indole = a.genes.bold > 1.12 ? 'Osa più degli altri, e potrebbe pagarla.' : a.genes.bold < 0.88 ? 'È prudente: scappa prima degli altri.' : a.genes.mind > 1.1 ? 'Ricorda i posti e chi incontra meglio di molti altri.' : a.children ? `Ha già avuto ${a.children === 1 ? 'un figlio' : `${a.children} figli`}.` : v.wean ? 'Non ha ancora avuto figli.' : '';
    return `${a.name} è ${chiE(a.kind, a.female)} che vive ${DOVE[w.biome(a.x, a.y)]}. ${quando}. ${legami} ${indole}`.trim();
  }

  private vite(w: World): void {
    const { kin } = w.stirpe;
    for (const s of this.storie) {
      if (s.fine >= 0 || s.trama !== 'famiglia') continue;
      const a = w.animal(s.eroe) ?? w.fauna.away.find((o) => o.id === s.eroe);
      const k = kin.get(s.eroe);
      if (!a) {
        this.eredita(w, s, k);
        continue;
      }
      // Ciò che gli succede sta già nella sua biografia: si tengono i passaggi che contano.
      let ultima = s.letto;
      for (const p of a.story) {
        if (p.t <= s.letto) continue;
        ultima = Math.max(ultima, p.t);
        if (/^ha preso/.test(p.text) && s.fame) {
          s.fame = false;
          this.scrivi(w, s, `Dopo giorni di fame ${a.name} ${p.text}.`, 'nascita', a);
        } else if (/agguato$/.test(p.text)) {
          // Scampare a un agguato è un fatto; scampare a tutti è un carattere: si tiene il conto in una riga sola.
          s.scampi++;
          const l = s.capitoli[s.capitoli.length - 1];
          if (s.scampi > 1 && /agguat/.test(l?.text ?? '')) Object.assign(l, { t: w.time, text: `${a.name} è scampat${oa(a.female)} a un altro agguato: finora sono ${s.scampi}.`, x: a.x, y: a.y });
          else this.scrivi(w, s, s.scampi > 1 ? `${a.name} è scampat${oa(a.female)} a un altro agguato: finora sono ${s.scampi}.` : `${a.name} ${p.text}.`, 'pericolo', a);
          this.versione++;
        } else if (/^ha preso (un capriolo|un cinghiale|un camoscio)/.test(p.text)) {
          const l = [...s.capitoli].reverse().find((o) => /una preda grande/.test(o.text));
          if (!l || w.time - l.t > YEAR * 0.6) this.scrivi(w, s, `${a.name} ${p.text}: una preda grande, che sfamerà tutti per giorni.`, 'nota', a);
        } else if (!NOIA.test(p.text)) this.scrivi(w, s, `${a.name} ${p.text.replace(/^ha scelto (\S+)$/, (_, n: string) => `ha trovato ${a.female ? 'un compagno' : 'una compagna'}: ${n}`)}.`, /perso|ammalat|ritirat/.test(p.text) ? 'pericolo' : 'nota', a);
      }
      s.letto = ultima;
      if (!s.fame && a.energy < 0.2) {
        s.fame = true;
        this.scrivi(w, s, w.season === 3 ? `È inverno e ${a.name} non trova da mangiare. Le forze stanno finendo.` : `${a.name} non mangia da giorni, e comincia a essere debole.`, 'pericolo', a);
      } else if (s.fame && a.energy > 0.6) {
        s.fame = false;
        this.scrivi(w, s, `${a.name} si è ripres${oa(a.female)}: è di nuovo in forze.`, 'nascita', a);
      }
      if (a.kind === 'lupo') this.compagni(w, s, a);
      // I figli entrano nella storia quando nascono, e la loro sorte la riguarda.
      const nuovi = (k?.kids ?? []).filter((id) => !s.chi.includes(id)).map((id) => kin.get(id)!).filter(Boolean);
      if (nuovi.length) {
        const freschi = nuovi.filter((n) => w.time - n.born < 40);
        s.chi.push(...nuovi.map((n) => n.id));
        if (freschi.length) this.scrivi(w, s, `Sono nati i piccoli di ${a.name}: ${elenco(freschi.slice(0, 4).map((n) => n.name))}${freschi.length > 4 ? ` e altri ${freschi.length - 4}` : ''}.`.replace(/^Sono nati i piccoli di (.*): ([^,]* )?([^, ]+)\.$/, (tutto, chi) => (freschi.length === 1 ? `È nat${oa(freschi[0].female)} ${freschi[0].name}, figli${freschi[0].female ? 'a' : 'o'} di ${chi}.` : tutto)), 'nascita', a);
      }
      const persi: Kin[] = [];
      for (const id of s.chi) {
        const f = id === s.eroe ? undefined : kin.get(id);
        if (f && f.died >= 0 && w.time - f.died < 1.05) persi.push(f);
      }
      if (persi.length === 1) this.scrivi(w, s, `${sorte(persi[0])}. Era figli${persi[0].female ? 'a' : 'o'} di ${a.name}.`, persi[0].fate === 'partito' ? 'stagione' : 'morte', a);
      else if (persi.length) this.scrivi(w, s, `${a.name} ha perso ${persi.length} piccoli in un colpo solo: ${persi[0].fate === 'predato' ? 'li ha presi un cacciatore' : `sono morti ${causa(persi[0].fate)}`}.`, 'morte', a);
    }
  }
  /** Chi manca dal branco pesa su chi resta. */
  private compagni(w: World, s: Storia, a: Animal): void {
    const ora = w.animals.filter((b) => b.kind === 'lupo' && b.home === a.home && b.id !== a.id && mature(b)).map((b) => b.id);
    for (const id of s.branco) {
      const k = ora.includes(id) ? undefined : w.stirpe.kin.get(id);
      if (!k || k.died < 0 || w.time - k.died > 1.05 || s.chi.includes(id)) continue;
      this.scrivi(w, s, `${sorte(k)}. Nel branco di ${a.name} ${ora.length ? `restano in ${ora.length + 1}` : `non c’è più nessun altro: ora caccia da sol${oa(a.female)}`}.`, k.fate === 'partito' ? 'stagione' : 'morte', a);
    }
    s.branco = ora;
  }
  /** A ogni cambio di stagione, se da un po' non succede nulla, si dice a che punto è la sua vita. */
  private stagionale(w: World): void {
    for (const s of this.storie) {
      const a = s.trama === 'famiglia' && s.fine < 0 ? w.animal(s.eroe) : undefined;
      if (!a || !isBeast(a) || w.time - s.capitoli[s.capitoli.length - 1].t < YEAR * 0.17) continue;
      const vivi = s.chi.filter((id) => id !== a.id && w.animal(id)).length;
      const o = oa(a.female);
      const forza = a.energy > 0.65 ? 'è in forze' : a.energy > 0.4 ? 'se la cava' : `è magr${o}`;
      const fam = vivi ? `e nel prato ${vivi === 1 ? 'c’è' : 'ci sono'} ancora ${vivi === 1 ? `${s.chi.map((id) => w.animal(id)).find((b) => b && b.id !== a.id)!.name}, della sua famiglia` : `${vivi} dei suoi`}` : a.kind === 'lupo' && s.branco.length ? `e il suo branco conta ${s.branco.length + 1} lupi` : a.children ? 'e i suoi figli sono lontani' : 'e non ha ancora avuto figli';
      const eta = a.age / a.maxAge;
      this.scrivi(w, s, `${PRONTI[w.season]}. ${a.name} ${forza}, ${fam}.${eta > 0.8 ? ` Ormai è vecchi${a.female ? 'a' : 'o'}, e si muove meno.` : ''}`, 'stagione', a);
    }
  }
  /** Il protagonista non c'è più: se ha lasciato qualcuno, la storia passa a lui. */
  private eredita(w: World, s: Storia, k: Kin | undefined): void {
    if (k) this.scrivi(w, s, `${sorte(k)}${k.fate === 'vecchiaia' ? ', dopo una vita intera nel prato' : ''}.`, k.fate === 'partito' ? 'stagione' : 'morte');
    const figli = s.chi.map((id) => w.animal(id)).filter((a): a is Animal => !!a && a.id !== s.eroe);
    figli.sort((a, b) => Number(b.female) - Number(a.female) || b.age - a.age);
    const erede = figli[0];
    if (erede && s.chi.length < 60) {
      s.eroe = erede.id;
      s.letto = w.time;
      s.fame = false;
      this.scrivi(w, s, `La storia continua con ${erede.name}, ${erede.female ? 'sua figlia' : 'suo figlio'}${figli.length > 1 ? `, e con altri ${figli.length - 1} della famiglia` : ', l’ultima voce della famiglia'}.`, 'nascita', erede);
      return;
    }
    s.fine = w.time;
    this.scrivi(w, s, k ? `Della famiglia di ${k.name} non resta nessuno nel prato.` : 'Qui la storia finisce.', 'morte');
  }

  // ----------------------------------------------------- specie rare e rivali

  private rari(w: World, c: Counts): void {
    for (const kind of Object.keys(EROI) as Beast[]) {
      const n = c[kind] + w.fauna.away.filter((a) => a.kind === kind).length;
      const max = (this.massimo[kind] = Math.max(this.massimo[kind] ?? 0, n));
      const viva = this.storie.find((s) => s.kind === kind && s.fine < 0 && s.trama !== 'famiglia' && s.trama !== 'rivali');
      if (!viva) {
        if (n <= 2 && n > 0 && max >= 6) {
          const chi = w.animals.filter((a) => a.kind === kind).map((a) => a.id);
          const s = this.apri(w, 'ultimi', kind, `${maiuscola(tutti(kind)).replace(/^(Le|I|Gli) /, (m) => (m === 'Le ' ? 'Le ultime ' : 'Gli ultimi '))}`, chi);
          this.scrivi(w, s, `Erano ${max}, ora ${n === 1 ? 'ne resta uno solo' : 'ne restano due'}. ${this.perche(w, kind)}`, 'pericolo');
          w.note(`${maiuscola(tutti(kind))} stanno sparendo dal prato: erano ${max}, ora ${n === 1 ? 'ne resta uno solo' : 'ne restano due'}.`, 'pericolo', w.animal(s.eroe));
        }
        continue;
      }
      if (n === 0 && viva.trama === 'ultimi') {
        this.scrivi(w, viva, `Anche l’ultimo se n’è andato. Il prato è rimasto senza ${ANIMALS[kind].plural.toLowerCase()}: chi era la loro preda ora ha un nemico in meno.`, 'morte');
        viva.trama = 'ritorno';
        viva.eroe = 0;
      } else if (n > 0 && viva.trama === 'ritorno' && !viva.eroe) {
        const a = w.animals.find((o) => o.kind === kind);
        if (!a) continue;
        viva.eroe = a.id;
        viva.chi.push(a.id);
        viva.titolo = `Il ritorno ${dei(kind)}`;
        this.scrivi(w, viva, `Dai boschi vicini è arrivat${oa(a.female)} ${a.name}. ${maiuscola(tutti(kind))} mancavano da tempo: tutto dipende da chi incontrerà.`, 'nascita', a);
      } else if (n >= Math.max(5, max * 0.35)) {
        this.scrivi(w, viva, `Sono di nuovo ${n}. ${maiuscola(tutti(kind))} ce l’hanno fatta.`, 'nascita');
        viva.fine = w.time;
        w.note(`${maiuscola(tutti(kind))} sono di nuovo ${n}: il pericolo è passato.`, 'nascita', w.animal(viva.eroe));
      } else if (viva.eroe && !w.animal(viva.eroe)) viva.eroe = w.animals.find((o) => o.kind === kind)?.id ?? viva.eroe;
    }
  }
  /** Di che cosa sono morti negli ultimi due anni quelli di una specie. */
  private perche(w: World, kind: Kind): string {
    const n: Record<string, number> = {};
    let tot = 0;
    let nati = 0;
    for (const k of w.stirpe.kin.values()) {
      if (k.kind !== kind) continue;
      if (w.time - k.born < 2 * YEAR) nati++;
      if (k.died < 0 || w.time - k.died > 2 * YEAR || k.fate === 'partito') continue;
      const c = causa(k.fate);
      n[c] = (n[c] ?? 0) + 1;
      tot++;
    }
    const [prima, seconda] = Object.entries(n).sort((a, b) => b[1] - a[1]);
    if (!prima || tot < 2) return 'Negli ultimi due anni quasi nessuno è nato.';
    return `Negli ultimi due anni ne sono morti ${tot}, soprattutto ${prima[0]}${seconda && seconda[1] > tot * 0.25 ? ` e ${seconda[0]}` : ''}, e ne sono nati solo ${nati}.`;
  }

  private sfide(w: World): void {
    for (const q of w.scenes) {
      if (w.time - q.t > 1.05 || !/^duello-|^confine-/.test(q.key)) continue;
      const a = w.animal(q.id);
      const b = a?.rival ? w.animal(a.rival) : undefined;
      if (!a || !b || !isBeast(a)) continue;
      const [p, r] = a.id < b.id ? [a, b] : [b, a];
      const key = `${p.id}-${r.id}`;
      const d = (this.duelli[key] ??= { n: 0, t: -99 });
      const nuovo = w.time - d.t > 25;
      d.t = w.time;
      if (!nuovo) continue;
      d.n++;
      if (d.n < 2) continue;
      let s = this.storie.find((o) => o.trama === 'rivali' && o.chi[0] === p.id && o.chi[1] === r.id);
      if (!s) {
        if (this.storie.filter((o) => o.trama === 'rivali' && o.fine < 0).length > 1) continue;
        s = this.apri(w, 'rivali', a.kind, `${p.name} contro ${r.name}`, [p.id, r.id]);
        this.scrivi(w, s, `${p.name} e ${r.name}, ${ANIMALS[a.kind].plural.toLowerCase()}, si sono già battuti una volta, e non è bastato.`, 'nota', a);
      } else if (s.fine < 0) this.scrivi(w, s, `Si affrontano ancora: è la ${['terza', 'quarta', 'quinta', 'sesta'][d.n - 3] ?? 'ennesima'} volta.`, 'pericolo', a);
    }
    if (w.tick % 100 !== 5) return;
    for (const s of this.storie) {
      if (s.trama !== 'rivali' || s.fine >= 0) continue;
      const via = s.chi.map((id) => w.stirpe.kin.get(id)).find((k) => !k || k.died >= 0);
      if (via) {
        this.scrivi(w, s, `${sorte(via)}. La rivalità finisce qui.`, 'morte');
        s.fine = w.time;
      } else if (w.time - s.capitoli[s.capitoli.length - 1].t > 1.2 * YEAR) {
        this.scrivi(w, s, 'È passato più di un anno senza uno scontro: si evitano.', 'nota');
        s.fine = w.time;
      }
    }
    for (const k in this.duelli) if (w.time - this.duelli[k].t > 2 * YEAR) delete this.duelli[k];
  }

  // ------------------------------------------------------ cause e conseguenze

  private misura(w: World, c: Counts): void {
    const s = Math.floor(w.time / SEASON);
    if (s !== this.stagione) {
      if (this.quante > 5) {
        this.stagioni.push(Object.fromEntries(Object.entries(this.somma).map(([k, v]) => [k, v / this.quante])));
        if (this.stagioni.length > 12) this.stagioni.shift();
        this.confronta(w);
      }
      this.stagione = s;
      this.somma = {};
      this.quante = 0;
    }
    this.quante++;
    const via: Misure = {};
    for (const a of w.fauna.away) via[a.kind] = (via[a.kind] ?? 0) + 1;
    const più = (k: string, v: number): void => void (this.somma[k] = (this.somma[k] ?? 0) + v);
    for (const k of new Set(REGOLE.flatMap((r) => [r.causa, r.effetto]))) {
      if (k === 'alberelli') più(k, w.trees.filter((t) => t.state === 'vivo' && t.s < 0.3).length);
      else if (k === 'erba') {
        const { grass } = w.paura;
        let t = 0;
        for (let i = 0; i < grass.length; i++) t += grass[i];
        più(k, (100 * t) / grass.length);
      } else più(k, c[k as keyof Counts] + (via[k] ?? 0));
    }
  }
  /** La stagione appena finita contro la stessa di un anno prima: se si sono mossi insieme causa ed effetto, si dice. */
  private confronta(w: World): void {
    const n = this.stagioni.length;
    if (n < 5) return;
    const [prima, dopo] = [this.stagioni[n - 5], this.stagioni[n - 1]];
    let meglio: { r: Regola; f: number } | undefined;
    for (const r of REGOLE) {
      const [c0, c1, e0, e1] = [prima[r.causa], dopo[r.causa], prima[r.effetto], dopo[r.effetto]];
      const [dc, de] = [Math.log((c1 + 1) / (c0 + 1)), Math.log((e1 + 1) / (e0 + 1))];
      if (Math.abs(dc) < 0.3 || Math.abs(de) < 0.16 || Math.abs(e1 - e0) < r.soglia || Math.abs(c1 - c0) < 2 || dc * de * r.segno < 0) continue;
      const key = `${r.causa}-${r.effetto}`;
      if (w.time - (this.dette[key] ?? -1e9) < 1.6 * YEAR) continue;
      const f = Math.abs(dc) + Math.abs(de);
      if (!meglio || f > meglio.f) meglio = { r, f };
    }
    if (!meglio) return;
    const { r } = meglio;
    this.dette[`${r.causa}-${r.effetto}`] = w.time;
    const num = (v: number): string => String(Math.round(v));
    const da: [number, number] = [prima[r.causa], dopo[r.causa]].map(Math.round) as [number, number];
    const a: [number, number] = [prima[r.effetto], dopo[r.effetto]].map(Math.round) as [number, number];
    const text = r.dice(da[1] > da[0], [num(da[0]), num(da[1])], [num(a[0]), num(a[1])]);
    this.nessi.push({ t: w.time, text, causa: r.causa, effetto: r.effetto, da, a });
    if (this.nessi.length > 40) this.nessi.shift();
    this.versione++;
    w.note(text, 'stagione', null);
  }

  // ----------------------------------------------------------------- annate

  private chiudi(w: World, c: Counts): void {
    const [da, a] = [(this.anno - 1) * YEAR, this.anno * YEAR];
    const nati: Record<string, number> = {};
    const fati: Record<string, number> = {};
    let [quanti, morti, partiti] = [0, 0, 0];
    let vecchio: Kin | undefined;
    const madri = new Map<number, number>();
    const presi: Record<string, number> = {};
    for (const k of w.stirpe.kin.values()) {
      if (!(k.kind in VERT)) continue;
      if (k.born > da && k.born <= a && k.motherId) {
        quanti++;
        nati[k.kind] = (nati[k.kind] ?? 0) + 1;
        madri.set(k.motherId, (madri.get(k.motherId) ?? 0) + 1);
      }
      if (k.died > da && k.died <= a) {
        if (k.fate === 'partito') partiti++;
        else {
          morti++;
          const p = causa(k.fate);
          fati[p] = (fati[p] ?? 0) + 1;
          if (k.fate === 'predato' && k.killer) presi[k.killer] = (presi[k.killer] ?? 0) + 1;
          if (EROI[k.kind as Beast] && (!vecchio || k.died - k.born > vecchio.died - vecchio.born)) vecchio = k;
        }
      }
    }
    const ora = this.presenti(w, c);
    const righe: Annata['righe'] = [];
    const cambi = (Object.keys(EROI) as Beast[]).map((k) => ({ k, da: this.inizio[k] ?? 0, a: ora[k] ?? 0 })).filter((o) => Math.max(o.da, o.a) > 2);
    const su = [...cambi].sort((p, q) => q.a / (q.da + 1) - p.a / (p.da + 1))[0];
    const giu = [...cambi].sort((p, q) => (p.a + 1) / (p.da + 1) - (q.a + 1) / (q.da + 1))[0];
    const topNati = Object.entries(nati).sort((p, q) => q[1] - p[1])[0];
    righe.push({ text: `Sono nati ${quanti} piccoli${topNati ? `, più di tutti ${tutti(topNati[0] as Beast)} con ${topNati[1]}` : ''}.`, tone: 'nascita' });
    const [f1, f2] = Object.entries(fati).filter(([k]) => k !== 'altro').sort((p, q) => q[1] - p[1]);
    if (morti) righe.push({ text: `Sono morti in ${morti}${f1 ? `: ${f1[1]} ${f1[0]}${f2 ? `, ${f2[1]} ${f2[0]}` : ''}` : ''}.${partiti ? ` Altri ${partiti} sono partiti in cerca di un territorio.` : ''}`, tone: 'morte' });
    if (su && su.a > su.da * 1.25) righe.push({ text: `${maiuscola(tutti(su.k))} sono passat${/^le /.test(tutti(su.k)) ? 'e' : 'i'} da ${su.da} a ${su.a}.`, tone: 'nascita' });
    if (giu && giu.a < giu.da * 0.75) righe.push({ text: `${maiuscola(tutti(giu.k))} sono sces${/^le /.test(tutti(giu.k)) ? 'e' : 'i'} da ${giu.da} a ${giu.a}.`, tone: 'pericolo' });
    const cacciatore = Object.entries(presi).sort((p, q) => q[1] - p[1])[0];
    if (cacciatore && cacciatore[0] in VERT) righe.push({ text: `Chi ha cacciato di più: ${tutti(cacciatore[0] as Beast)}, con ${cacciatore[1]} prede.`, tone: 'nota' });
    const madre = [...madri].filter(([id]) => EROI[(w.stirpe.kin.get(id)?.kind ?? 'topo') as Beast]).sort((p, q) => q[1] - p[1])[0];
    if (madre && madre[1] > 1) {
      const m = w.stirpe.kin.get(madre[0])!;
      righe.push({ text: `La madre dell’anno è ${m.name}, ${VERT[m.kind as Beast].article}: ${madre[1]} piccoli.`, tone: 'nascita' });
    }
    if (vecchio && vecchio.died - vecchio.born > YEAR) righe.push({ text: `Se n’è andat${oa(vecchio.female)} ${vecchio.name}, ${VERT[vecchio.kind as Beast].article}, dopo ${((vecchio.died - vecchio.born) / YEAR).toFixed(1).replace('.', ',')} anni nel prato.`, tone: 'morte' });
    for (const n of this.nessi) if (n.t > da && n.t <= a + SEASON) righe.push({ text: n.text, tone: 'stagione' });
    for (const s of this.storie) if (s.fine > da && s.fine <= a) righe.push({ text: `Si è chiusa una storia: «${s.titolo}».`, tone: 'nota' });

    const scorsa = this.annate[this.annate.length - 1];
    const persi = cambi.find((o) => o.a === 0);
    const tornati = this.storie.find((s) => s.trama === 'ritorno' && s.eroe && s.capitoli[s.capitoli.length - 1].t > da);
    const titolo = persi
      ? `L’anno senza ${ANIMALS[persi.k].plural.toLowerCase()}`
      : tornati ? `L’anno del ritorno ${dei(tornati.kind)}`
        : f1?.[0] === 'di fame' && f1[1] > morti * 0.4 ? 'L’anno della fame'
          : f1?.[0] === 'di malattia' ? 'L’anno delle malattie'
            : scorsa && quanti > scorsa.nati * 1.3 ? 'L’anno dei piccoli'
              : su && su.a > su.da * 1.6 && su.a - su.da > 4 ? `L’anno ${dei(su.k)}`
                : giu && giu.a < giu.da * 0.55 && giu.da - giu.a > 4 ? `L’anno difficile ${dei(giu.k)}`
                  : scorsa && quanti < scorsa.nati * 0.7 ? 'L’anno del silenzio'
                    : 'Un anno come gli altri';
    this.annate.push({ anno: this.anno, titolo, righe, nati: quanti, morti });
    if (this.annate.length > 60) this.annate.shift();
    this.versione++;
  }
}
