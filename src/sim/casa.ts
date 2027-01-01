import { VERT, materia, type Beast, type Materia } from './species.ts';
import { DT, H, W, YEAR, dist, hidden, mature, type Animal, type Tree, type World } from './world.ts';

type Bestia = Animal & { kind: Beast };

/** Nido, tana o covo. Si costruisce, si consuma, e resta in piedi anche dopo che chi ci abitava se n'è andato. */
export interface Den {
  id: number;
  kind: Beast;
  x: number;
  y: number;
  z: number;
  tree: number;
  /** Quanto è costruita, 0..1. */
  fatto: number;
  /** Quanto è in buono stato, 0..1: vento, pioggia e piccoli la consumano. */
  cura: number;
  /** Quanto si fa notare, 0..1: odore, viavai, pigolii. */
  odore: number;
  /** Quanto un predatore ha scavato per arrivare dentro, 0..1. */
  varco: number;
  /** Quando qualcuno l'ha assalita l'ultima volta, e chi. */
  assalto: number;
  nemico: number;
  /** Da quando è vuota; 0 se ci abita qualcuno. */
  vuota: number;
  /** Quando la femmina ha chiesto l'ultima volta di finirla: il compagno l'aiuta. */
  attesa: number;
  /** Il trasloco: la casa nuova, il piccolo che si sta portando via e chi lo porta. */
  nuova: number;
  portato: number;
  porta: number;
}
export const nuovaCasa = (id: number, kind: Beast, x: number, y: number, z: number, tree: number, fatto = 1): Den => ({ id, kind, x, y, z, tree, fatto, cura: 1, odore: 0.2, varco: 0, assalto: -999, nemico: 0, vuota: 0, attesa: -999, nuova: 0, portato: 0, porta: 0 });

interface Opera {
  /** Secondi di scavo o di becco, prima di arredare. */
  scava: number;
  /** Un carico per viaggio, nell'ordine in cui serve. */
  carichi: readonly Materia[];
  /** Cosa si legge mentre lavora. */
  fa: string;
  /** Anni perché si rovini da sola. */
  regge: number;
}
/** Cosa costa la casa di ognuno. Chi non c'è si accontenta di ciò che trova: un sasso, una cengia, una grotta. */
export const OPERE: Partial<Record<Beast, Opera>> = {
  cinciallegra: { scava: 0, carichi: ['muschio', 'muschio', 'fieno', 'piume'], fa: 'imbottisce il nido', regge: 1 },
  pettirosso: { scava: 0, carichi: ['foglie', 'foglie', 'muschio', 'fieno'], fa: 'intreccia il nido', regge: 0.7 },
  picchio: { scava: 24, carichi: [], fa: 'scava il nido nel tronco', regge: 6 },
  allocco: { scava: 5, carichi: [], fa: 'ripulisce il cavo', regge: 5 },
  corvo: { scava: 0, carichi: ['rami', 'stecchi', 'stecchi', 'stecchi', 'muschio', 'fieno'], fa: 'intreccia il nido', regge: 1.6 },
  cicogna: { scava: 0, carichi: ['rami', 'rami', 'rami', 'stecchi', 'fieno'], fa: 'intreccia il nido', regge: 4 },
  aquila: { scava: 0, carichi: ['rami', 'rami', 'rami', 'stecchi', 'fieno'], fa: 'intreccia il nido', regge: 4 },
  rondine: { scava: 14, carichi: ['fieno', 'piume'], fa: 'scava il cunicolo', regge: 1.5 },
  gruccione: { scava: 22, carichi: [], fa: 'scava il cunicolo', regge: 1.5 },
  scoiattolo: { scava: 0, carichi: ['stecchi', 'stecchi', 'foglie', 'foglie', 'muschio'], fa: 'intreccia il nido', regge: 1.2 },
  topo: { scava: 7, carichi: ['fieno'], fa: 'scava la tana', regge: 2 },
  marmotta: { scava: 24, carichi: ['fieno', 'fieno'], fa: 'scava la tana', regge: 6 },
  volpe: { scava: 26, carichi: [], fa: 'scava la tana', regge: 4 },
  lupo: { scava: 34, carichi: [], fa: 'scava la tana', regge: 5 },
  orso: { scava: 30, carichi: ['foglie', 'rami'], fa: 'scava la tana', regge: 5 },
  riccio: { scava: 0, carichi: ['foglie', 'foglie', 'foglie'], fa: 'ammucchia le foglie', regge: 1 },
  cinghiale: { scava: 0, carichi: ['rami', 'foglie', 'foglie'], fa: 'prepara la lestra', regge: 0.8 },
  lepre: { scava: 4, carichi: [], fa: 'scava il covo', regge: 0.5 },
  capriolo: { scava: 3, carichi: [], fa: 'raspa un giaciglio', regge: 0.5 },
};
/** Quanti secondi di scavo vale un carico. */
const CARICO = 7;
const quanto = (o: Opera): number => o.scava + o.carichi.length * CARICO;

/** Quanto davanti al centro della tana sta chi la scava: man mano che va avanti ci sparisce dentro. */
const FRONTE: Partial<Record<Beast, number>> = { topo: 2.3, marmotta: 4.6, volpe: 7, lupo: 8.6, orso: 11, rondine: 1.7, gruccione: 1.7 };
/** Le case scavate nella terra. */
export const SOTTOTERRA = new Set<Beast>(['topo', 'marmotta', 'volpe', 'lupo', 'orso', 'rondine', 'gruccione']);
/** Chi può adattare la casa lasciata da un altro. */
const EREDITA: Partial<Record<Beast, readonly Beast[]>> = {
  cinciallegra: ['cinciallegra', 'picchio'], allocco: ['allocco', 'corvo'], corvo: ['corvo'], cicogna: ['cicogna'], aquila: ['aquila'], picchio: ['picchio'],
  rondine: ['rondine'], gruccione: ['gruccione'], scoiattolo: ['scoiattolo', 'corvo'], topo: ['topo'], marmotta: ['marmotta'], volpe: ['volpe', 'marmotta'], lupo: ['lupo', 'volpe'], orso: ['orso'], riccio: ['riccio'],
};
const DOVE: Record<Materia, string> = { stecchi: 'stecchi', rami: 'rami', foglie: 'foglie secche', muschio: 'muschio', fieno: 'erba secca', piume: 'piume e peli' };
/** Chi porta via i piccoli quando la tana non è più un segreto. */
const TRASLOCA = new Set<Beast>(['volpe', 'lupo', 'topo', 'scoiattolo', 'riccio']);

const CERCA = 'cerca ';
const RACCOGLIE = 'raccoglie materiale per la casa';
const PORTA = 'porta materiale a casa';
export const TRASLOCO = 'porta via un piccolo in bocca';
const TORNA = 'torna a prendere i piccoli';
const COMPAGNO = 6;

/** Lato delle zone in cui si conta la legna caduta. */
const LATO = 40;
const colonne = (): number => Math.ceil(W / LATO);
export const zoneLegna = (): number => colonne() * Math.ceil(H / LATO);

/** Una casa è pronta per i piccoli se è finita e non cade a pezzi. */
export const pronta = (d: Den): boolean => !OPERE[d.kind] || (d.fatto >= 1 && d.cura > 0.45);

/** Costruire, riparare, ereditare, traslocare. */
export class Casa {
  private w: World;
  constructor(w: World) {
    this.w = w;
  }

  /** Quanto c'è già di una casa appena scelta: chi vive qui da prima che si cominciasse a guardare la sua ce l'ha. */
  inizio(kind: Beast): number {
    if (!OPERE[kind]) return 1;
    // Il prato si sveglia al secondo giorno: chi c'era già ha la sua, chi è giovane la sta ancora scavando.
    if (this.w.time > 150) return 0;
    return !VERT[kind].bird ? (this.w.rng.chance(0.75) ? 1 : 0.4) : kind === 'aquila' || kind === 'cicogna' || kind === 'corvo' ? 0.7 : kind === 'allocco' ? 1 : 0;
  }

  /** La casa vuota più comoda tra quelle che si possono adattare. */
  eredita(a: Animal, kind: Beast, libera: (x: number, y: number) => boolean): Den | undefined {
    const { w } = this;
    const buone = EREDITA[kind];
    if (!buone) return undefined;
    let best = Math.min(260, 30 + VERT[kind].range * 0.25);
    let casa: Den | undefined;
    for (const d of w.fauna.dens) {
      if (!d.vuota || !buone.includes(d.kind) || d.fatto < 0.5 || d.cura < 0.25 || w.time - d.assalto < YEAR / 4) continue;
      const via = dist(d.x - a.x, d.y - a.y) + (d.kind === kind ? 0 : 25);
      if (via >= best || !libera(d.x, d.y)) continue;
      best = via;
      casa = d;
    }
    if (!casa) return undefined;
    const di = casa.kind;
    if (di !== kind) {
      w.noteOnce(`eredita-${kind}`, YEAR, `${a.name}, ${VERT[kind].article}, ha trovato vuota la casa di ${VERT[di].article} e la sta adattando: costa meno che farne una nuova.`, 'nota', a);
      casa.kind = kind;
      // Il buco c'è, l'arredo va rifatto; chi è più grosso deve anche allargarlo.
      casa.fatto = di === 'marmotta' || di === 'volpe' ? 0.45 : 0.5;
    } else w.tell(a, 'ha preso una casa rimasta vuota');
    casa.vuota = 0;
    casa.varco = 0;
    return casa;
  }

  // -------------------------------------------------------------- lavoro

  /** Se c'è da fare. `presto` è chi aspetta i piccoli: non basta che stia in piedi, deve essere finita. */
  serve(d: Den | undefined, presto: boolean): boolean {
    return !!d && !!OPERE[d.kind] && !d.nuova && (d.fatto < 1 || d.cura < (presto ? 0.6 : 0.5));
  }
  /** Il compagno aiuta finché lei aspetta. */
  attesa(d: Den | undefined): boolean {
    return !!d && this.w.time - d.attesa < COMPAGNO;
  }

  /** Un passo di lavoro. Falso se non c'è niente da fare. */
  lavora(a: Bestia, presto: boolean): boolean {
    const { w } = this;
    const d = w.fauna.den(a.home);
    const o = d && OPERE[d.kind];
    if (!d || !o || d.nuova) return false;
    // Chi sta già riparando non si ferma appena basta.
    if (!this.serve(d, presto) && !materia(a.bocca) && !(a.state === o.fa && d.cura < 0.92)) return false;
    const totale = quanto(o);
    if (materia(a.bocca)) return this.consegna(a, d, o, totale);
    // Prima il buco, poi l'arredo. Una casa che si rovina vuole un po' dell'uno o dell'altro.
    const scavata = o.scava / totale;
    if (d.fatto < scavata - 1e-6 || !o.carichi.length) return this.scava(a, d, o, totale);
    const quale = o.carichi[d.fatto >= 1 ? o.carichi.length - 1 : Math.min(o.carichi.length - 1, Math.floor(((d.fatto - scavata) * totale) / CARICO + 1e-6))];
    return this.raccoglie(a, d, quale);
  }

  private scava(a: Bestia, d: Den, o: Opera, totale: number): boolean {
    const { w } = this;
    if (a.state !== o.fa) {
      if (!w.fauna.goHome(a, o.fa)) {
        a.state = VERT[a.kind].bird ? 'va al suo cantiere' : 'va dove sta scavando';
        return true;
      }
      a.timer = 0;
    }
    a.moving = false;
    const via = FRONTE[d.kind];
    if (via) {
      const s = w.fauna.soglia(d);
      const r = via * (1 - 0.45 * d.fatto);
      [a.x, a.y] = [d.x + s.vx * r, d.y + s.vy * r];
      a.dir = Math.atan2(-s.vy, -s.vx);
    }
    if (d.fatto < 1) d.fatto = Math.min(1, d.fatto + DT / totale);
    else d.cura = Math.min(1, d.cura + DT / 14);
    // Scavare è il lavoro più duro che ci sia.
    a.energy -= DT / (VERT[a.kind].drain * 1.6);
    d.odore = Math.min(1, d.odore + DT * 0.004);
    if (d.fatto >= 1 && d.cura > 0.9) this.finita(a, d);
    else if (d.fatto * totale >= o.scava && d.fatto < 1) a.state = 'esplora';
    return true;
  }

  private consegna(a: Bestia, d: Den, o: Opera, totale: number): boolean {
    const { w } = this;
    if (a.state !== o.fa) {
      const presa = a.bocca;
      if (!w.fauna.goHome(a, o.fa)) {
        a.state = PORTA;
        a.bocca = presa;
        return true;
      }
      a.timer = 2.4;
      if (w.time - d.attesa < 40 || d.fatto > 0.6) w.scene(`cantiere-${d.id}`, 3, `${a.name}, ${VERT[a.kind].article}, porta ${DOVE[a.bocca as Materia]} al suo ${VERT[a.kind].bird ? 'nido' : 'rifugio'}`, a);
    }
    a.moving = false;
    a.timer -= DT;
    if (a.timer > 0) return true;
    a.bocca = '';
    a.state = 'esplora';
    if (d.fatto < 1) d.fatto = Math.min(1, d.fatto + CARICO / totale + 1e-6);
    else d.cura = Math.min(1, d.cura + 0.3);
    d.odore = Math.min(1, d.odore + 0.03);
    if (d.fatto >= 1 && d.cura > 0.6) this.finita(a, d);
    return true;
  }

  private finita(a: Bestia, d: Den): void {
    const { w } = this;
    a.state = 'esplora';
    if (d.cura > 0.999 || !OPERE[d.kind]!.carichi.length) w.tell(a, VERT[a.kind].bird ? 'ha finito il nido' : 'ha finito la sua casa');
    if (a.kind === 'picchio') w.fauna.holes.add(d.tree);
    const detto: Partial<Record<Beast, string>> = {
      picchio: 'ha scavato il suo nido nel legno. Quando lo lascerà, altri ci verranno ad abitare.',
      corvo: 'ha finito il nido: decine di viaggi, un ramo per volta.',
      cinciallegra: 'ha imbottito il cavo di muschio e piume: le uova staranno al caldo.',
      gruccione: 'ha finito il cunicolo, scavato con il becco nella sabbia dura.',
      rondine: 'ha finito il cunicolo nella riva e l’ha foderato di piume.',
      volpe: 'ha finito di scavare la tana.',
      lupo: 'ha finito di scavare la tana del branco.',
      scoiattolo: 'ha finito il suo nido di rametti, chiuso come una palla.',
      cicogna: 'ha finito il nido: ogni anno ci aggiungerà rami, e diventerà più pesante.',
    };
    if (detto[a.kind]) w.noteOnce(`casa-${a.kind}`, YEAR, `${a.name}, ${VERT[a.kind].article}, ${detto[a.kind]}`, 'nota', a);
  }

  // ---------------------------------------------------------- materiali

  private zona(x: number, y: number): number {
    const c = colonne();
    return Math.min(this.w.fauna.legna.length - 1, Math.max(0, Math.floor(y / LATO)) * c + Math.min(c - 1, Math.max(0, Math.floor(x / LATO))));
  }

  /** Il posto più comodo dove trovare quel materiale; più se n'è preso, più lontano si va. */
  private cerca(a: Bestia, d: Den, m: Materia): [number, number, number] | null {
    const { w } = this;
    const legna = w.fauna.legna;
    if (m === 'fieno' || m === 'piume') {
      for (let i = 0; i < 14; i++) {
        const r = 10 + i * 3;
        const h = w.rng.range(0, Math.PI * 2);
        const [x, y] = [d.x + Math.cos(h) * r, d.y + Math.sin(h) * r];
        if (!w.inside(x, y, 9) || !w.firm(x, y) || w.steep(x, y) > 1.2) continue;
        if (m === 'fieno' && i < 11 && w.paura.grass[w.paura.zone(x, y)] < 0.25) continue;
        return [x, y, 0];
      }
      return null;
    }
    const legno = m === 'rami' || m === 'stecchi';
    let best = Infinity;
    let da: Tree | undefined;
    for (const r of [55, 130, 260]) {
      w.treesNear(d.x, d.y, r, (t, via) => {
        if (t.id === d.tree && legno) return;
        // Le foglie morte sono di querce e betulle; sotto un tronco caduto c'è legna per tutti.
        if (m === 'foglie' && t.sp > 1) return;
        const resta = legna[this.zona(t.x, t.y)];
        if (legno && resta < 0.08) return;
        const s = via * (legno ? 2 - resta : 1) * (legno && t.state !== 'vivo' ? 0.6 : 1) + ((t.id * 7 + a.meals + Math.floor(d.fatto * 9) * 5) % 11) * 2;
        if (s >= best) return;
        best = s;
        da = t;
      });
      if (da) break;
    }
    if (!da) return null;
    const h = w.rng.range(0, Math.PI * 2);
    const r = 2.5 + w.rng.next() * 3;
    const [x, y] = [da.x + Math.cos(h) * r, da.y + Math.sin(h) * r];
    return w.inside(x, y, 9) && w.firm(x, y) ? [x, y, 0] : [da.x + 1.5, da.y + 1.5, 0];
  }

  private raccoglie(a: Bestia, d: Den, m: Materia): boolean {
    const { w } = this;
    const label = CERCA + DOVE[m];
    if (a.state === RACCOGLIE) {
      a.moving = false;
      a.timer -= DT;
      if (a.timer > 0) return true;
      a.bocca = m;
      a.state = PORTA;
      // Ciò che si prende manca davvero.
      if (m === 'rami' || m === 'stecchi') {
        const z = this.zona(a.x, a.y);
        w.fauna.legna[z] = Math.max(0, w.fauna.legna[z] - (m === 'rami' ? 0.09 : 0.05));
      } else if (m === 'fieno') w.paura.crop(a.x, a.y, 0.12);
      a.energy -= 0.004;
      return true;
    }
    if (a.state !== label) {
      // Un nido vuoto è una catasta già pronta.
      const vuoto = m === 'rami' || m === 'stecchi' ? w.fauna.dens.find((o) => o.vuota && (o.kind === 'corvo' || o.kind === 'cicogna') && o.cura > 0.2 && dist(o.x - d.x, o.y - d.y) < 90) : undefined;
      if (vuoto && VERT[a.kind].bird) {
        vuoto.cura -= 0.2;
        [a.tx, a.ty] = [vuoto.x, vuoto.y];
        w.noteOnce('ruba-stecchi', YEAR, `${a.name}, ${VERT[a.kind].article}, smonta un nido abbandonato e si porta via gli stecchi.`, 'nota', a);
      } else {
        const dove = this.cerca(a, d, m);
        if (!dove) {
          // Dove non c'è niente di meglio ci si arrangia con quel che capita.
          if (m !== 'fieno') return this.raccoglie(a, d, 'fieno');
          d.fatto = Math.min(1, d.fatto + DT / 30);
          return true;
        }
        [a.tx, a.ty] = dove;
      }
      a.state = label;
      a.timer = 45;
    }
    a.timer -= DT;
    // Chi non ci arriva ne cerca un altro.
    if (a.timer < 0) {
      a.state = 'esplora';
      return true;
    }
    if (w.fauna.move(a, a.tx, a.ty, 0, VERT[a.kind].walk * (VERT[a.kind].bird ? 1.35 : 1.15)) > 1.2) return true;
    a.state = RACCOGLIE;
    a.timer = m === 'rami' ? 2 : 1.3;
    return true;
  }

  // ------------------------------------------------------------- tempo

  /** Una volta al secondo: il tempo passa anche sulle case, e la legna ricade. */
  tempo(): void {
    const { w } = this;
    const { fauna } = w;
    const vento = w.rain > 0 ? 3 : 1;
    for (let i = w.tick % 200; i < fauna.legna.length; i += 20) fauna.legna[i] = Math.min(1, fauna.legna[i] + (20 * vento) / (YEAR * 0.7));
    for (const d of fauna.dens) {
      const o = OPERE[d.kind];
      const quieto = d.kind === 'lepre' || d.kind === 'capriolo' ? 0.04 : SOTTOTERRA.has(d.kind) ? 0.15 : 0.2;
      d.odore += (quieto - d.odore) * (w.rain > 0 ? 0.03 : 0.012);
      if (d.varco > 0 && w.time - d.assalto > 6) d.varco = Math.max(0, d.varco - 0.02);
      if (!o) continue;
      const fuori = !SOTTOTERRA.has(d.kind) && d.kind !== 'cinciallegra' && d.kind !== 'picchio' && d.kind !== 'allocco';
      d.cura = Math.max(0, d.cura - ((fuori ? vento : 1) * (d.vuota ? 1.5 : 1)) / (YEAR * o.regge));
      const bimbi = fauna.young(d.id).filter((k) => !k.dead);
      if (bimbi.length && d.z > 1 && fuori && d.cura < 0.06 && w.rain > 0 && w.rng.chance(0.02)) {
        // Il vento si porta via un nido che nessuno ha più riparato.
        for (const k of bimbi) w.kill(k, 'caduto');
        w.noteOnce('nido-giu', YEAR / 2, `Il temporale ha buttato giù il nido di ${VERT[d.kind].article}: era vecchio, e nessuno l’aveva riparato.`, 'morte', { x: d.x, y: d.y });
        d.fatto = 0.1;
      }
      // Chi si ritrova l'acqua in casa la lascia.
      if (bimbi.length && d.z < 1 && TRASLOCA.has(d.kind) && !d.nuova && w.isWater(d.x, d.y)) d.assalto = w.time - 5;
    }
  }

  /** Se una casa senza abitanti sta ancora in piedi. */
  resiste(d: Den): boolean {
    return !!OPERE[d.kind] && !this.w.site(d.x, d.y, 3) && d.kind !== 'lepre' && d.kind !== 'capriolo' && d.kind !== 'cinghiale' && d.fatto > 0.3 && d.cura > 0.08 && this.w.time - d.vuota < YEAR * 1.5;
  }

  /** Quanto protegge dal freddo, 0..1. */
  riparo(d: Den): number {
    return OPERE[d.kind] ? d.fatto * Math.min(1, 0.4 + d.cura) : 1;
  }

  // ----------------------------------------------------------- trasloco

  /** Dopo un assalto la madre non aspetta il prossimo: porta i piccoli altrove, uno per volta. Vero se lo sta facendo. */
  trasloca(a: Bestia): boolean {
    const { w } = this;
    const { fauna } = w;
    if (!TRASLOCA.has(a.kind) || !a.female || !mature(a) || !a.home) return false;
    const d = fauna.den(a.home);
    if (!d) return false;
    const da = w.time - d.assalto;
    if (!d.nuova && (da < 4 || da > 60)) return false;
    if (a.energy < 0.15 || (d.porta && d.porta !== a.id && w.animal(d.porta))) return false;
    const miei = fauna.young(d.id).filter((k) => !k.dead && k.kind !== 'uovo' && k.home === d.id);
    if (!d.nuova) {
      if (!miei.some((k) => k.motherId === a.id) || a.sire) return false;
      const altrove = fauna.settle(a, a.kind, true);
      a.home = d.id;
      if (altrove === d) return false;
      // Una buca di riserva, scavata in fretta: poi la si finisce.
      altrove.fatto = Math.max(altrove.fatto, 0.55);
      d.nuova = altrove.id;
      d.porta = a.id;
      w.tell(a, 'ha deciso di portare i piccoli in un’altra casa');
      w.noteOnce(`trasloco-${a.kind}`, YEAR, `La casa di ${a.name}, ${VERT[a.kind].article}, non è più un segreto: porta via i piccoli uno alla volta, tenendoli per la collottola.`, 'nota', a);
    }
    const casa = fauna.den(d.nuova);
    if (!casa) {
      d.nuova = d.porta = d.portato = 0;
      return false;
    }
    d.porta = a.id;
    const passo = VERT[a.kind].walk * 1.5;
    if (d.portato) {
      const k = w.animal(d.portato);
      if (!k || k.dead) {
        d.portato = 0;
        a.bocca = '';
        return true;
      }
      a.state = TRASLOCO;
      a.bocca = `piccolo_${a.kind}`;
      w.scene(`trasloco-${d.id}`, 6, `${a.name} porta i suoi piccoli in una casa nuova`, a);
      if (fauna.move(a, casa.x, casa.y, casa.z, passo) > 1.4) return true;
      // Chi è già fuori a correre ci va con le sue zampe: sa soltanto che la casa è un'altra.
      if (hidden(k)) [k.x, k.y, k.z] = [casa.x, casa.y, casa.z];
      k.home = casa.id;
      fauna.sposta(k, d.id, casa.id);
      d.portato = 0;
      a.bocca = '';
      a.state = TORNA;
      return true;
    }
    if (!miei.length) {
      for (const b of w.animals) if (b.home === d.id && !b.dead) b.home = casa.id;
      d.nuova = d.porta = 0;
      w.tell(a, 'ha messo i piccoli al sicuro in un’altra casa');
      a.state = 'esplora';
      return false;
    }
    a.state = TORNA;
    if (fauna.move(a, d.x, d.y, d.z, passo) > 1.4) return true;
    d.portato = miei[0].id;
    a.bocca = `piccolo_${a.kind}`;
    a.state = TRASLOCO;
    return true;
  }

  /** Il piccolo che viaggia in bocca alla madre va dove va lei. Vero se è in viaggio. */
  inViaggio(k: Bestia): boolean {
    const d = this.w.fauna.den(k.home);
    if (!d || d.portato !== k.id) return false;
    const mamma = this.w.animal(d.porta);
    if (!mamma || mamma.dead) {
      d.portato = d.porta = 0;
      this.w.kill(k, 'smarrito');
      return true;
    }
    [k.x, k.y, k.z] = [mamma.x, mamma.y, mamma.z];
    return true;
  }
}

/** Se chi è di questa specie la casa se la costruisce. */
export const opera = (kind: Beast): boolean => !!OPERE[kind];
/** Com'è messa una casa, a parole. */
export function stato(d: Den): string {
  const o = OPERE[d.kind];
  if (!o) return 'un riparo trovato';
  if (d.fatto < 1) return `${o.scava / quanto(o) > d.fatto ? 'da scavare' : 'in costruzione'}, ${Math.round(d.fatto * 100)}%`;
  return d.cura > 0.8 ? 'solida' : d.cura > 0.45 ? 'in buono stato' : d.cura > 0.2 ? 'da riparare' : 'cade a pezzi';
}
/** Quanti viaggi mancano, per chi guarda. */
export const viaggi = (d: Den): number => {
  const o = OPERE[d.kind];
  return o && d.fatto < 1 ? Math.min(o.carichi.length, Math.ceil(((1 - d.fatto) * quanto(o)) / CARICO - 1e-3)) : 0;
};
const PASSI = new Set<string>([RACCOGLIE, PORTA, 'va al suo cantiere', 'va dove sta scavando', ...Object.values(DOVE).map((v) => CERCA + v), ...Object.values(OPERE).map((o) => o.fa)]);
/** Se sta lavorando alla sua casa. */
export const inCantiere = (a: Animal): boolean => PASSI.has(a.state);
