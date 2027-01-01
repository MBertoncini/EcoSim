import type { Den } from './casa.ts';
import { ANIMALS, EGGS, VERT, type Beast } from './species.ts';
import { DT, YEAR, dist, hidden, mature, type Animal, type World } from './world.ts';

type Bestia = Animal & { kind: Beast };

/**
 * Chi va a prendere le uova e i piccoli di chi: quanto gli piacciono, e quanti secondi gli ci vogliono per arrivarci
 * scavando o allargando il buco. Zero se basta allungare il muso.
 */
const PREDONI: Partial<Record<Beast, Partial<Record<Beast, [gusto: number, scava: number]>>>> = {
  volpe: { lepre: [1, 0], capriolo: [0.8, 0], topo: [0.6, 7], marmotta: [0.4, 26], riccio: [0.35, 4], pettirosso: [0.7, 0], cinghiale: [0.3, 0] },
  lupo: { capriolo: [1, 0], cinghiale: [0.7, 0], lepre: [0.4, 0], volpe: [0.35, 30], marmotta: [0.4, 24], orso: [0.12, 0] },
  orso: { capriolo: [0.6, 0], cinghiale: [0.4, 0], marmotta: [0.4, 16], topo: [0.3, 5], lupo: [0.12, 24] },
  aquila: { lepre: [0.5, 0], capriolo: [0.4, 0], camoscio: [0.6, 0], corvo: [0.3, 0], cicogna: [0.2, 0] },
  corvo: { pettirosso: [0.8, 0], lepre: [0.4, 0], cicogna: [0.35, 0], scoiattolo: [0.25, 5] },
  allocco: { corvo: [0.2, 0], scoiattolo: [0.3, 4], pettirosso: [0.3, 0] },
  scoiattolo: { cinciallegra: [0.45, 5], pettirosso: [0.5, 0], picchio: [0.2, 5] },
  picchio: { cinciallegra: [0.4, 8] },
  biscia: { topo: [0.7, 0], rondine: [0.6, 0], gruccione: [0.4, 0], pettirosso: [0.4, 0] },
  vipera: { topo: [0.8, 0], pettirosso: [0.2, 0] },
  riccio: { pettirosso: [0.5, 0], lepre: [0.2, 0] },
  topo: { pettirosso: [0.35, 0] },
  cinghiale: { lepre: [0.4, 0], capriolo: [0.25, 0], topo: [0.25, 5], pettirosso: [0.3, 0] },
};
/** Chi sa salire fino a un nido senza volare. */
const SALE = new Set<Beast>(['scoiattolo', 'biscia']);
/** Quanto si arrampicano al secondo. */
const SCALA = 2.5;
/** Chi mangia anche le uova che un rettile ha sepolto e lasciato. */
const DISSOTTERRA = new Set<Beast>(['riccio', 'cinghiale', 'corvo', 'volpe']);
const NASCOSTO: Partial<Record<Beast, number>> = { capriolo: 0.35, lepre: 0.45, topo: 0.6, picchio: 0.6 };

const FRUGA = 'fruga nella casa di altri';
const SCAVA = 'scava per raggiungere i piccoli';
const VERSO = 'ha sentito dei piccoli, si avvicina';
const BATTE = 'batte la zona in cerca di nidi';
const RESPINTO = 'respinto dai genitori';
export const DIFENDE = 'difende i piccoli';
const UOVA = 'dissotterra delle uova';
export const RAZZIA = new Set([FRUGA, SCAVA, VERSO, BATTE, UOVA]);

/** Quanto pesa in una mischia. */
const peso = (a: Bestia): number => (VERT[a.kind].mass + 0.08) * a.genes.size * (a.ill ? 0.7 : 1) * (1 - 0.5 * a.ferite);
const maiuscola = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());

/** I nidi e le tane degli altri: trovarli, arrivarci dentro, e chi li difende. */
export class Razzie {
  /** Quante case sono state violate, quanti assalti respinti, quanti uova e piccoli presi. */
  violate = 0;
  respinti = 0;
  prese = 0;
  private w: World;
  constructor(w: World) {
    this.w = w;
  }

  /** Per chi ha fame: vero se sta dando l'assalto a una casa. */
  prova(a: Bestia, provide: boolean): boolean {
    const gusti = PREDONI[a.kind];
    if (!gusti && !DISSOTTERRA.has(a.kind)) return false;
    const { w } = this;
    const { fauna } = w;
    if (a.state === UOVA) return this.uova(a);
    let d = a.target && RAZZIA.has(a.state) ? fauna.den(a.target) : undefined;
    if (d && !this.piena(d)) {
      a.target = 0;
      a.state = 'esplora';
      a.timer = 2;
      return false;
    }
    if (!d) {
      if ((w.tick + a.id) % 20 || w.time < (fauna.tregue.get(a.id) ?? 0) || (a.target && w.animal(a.target))) return false;
      if (DISSOTTERRA.has(a.kind) && this.fiutaUova(a)) return true;
      if (!gusti) return false;
      d = this.fiuta(a, gusti);
      if (!d) return false;
      a.target = d.id;
      a.state = VERSO;
      a.timer = 12 + (1.5 * dist(d.x - a.x, d.y - a.y)) / (VERT[a.kind].walk * 1.4);
    }
    return this.assalta(a, d, gusti![d.kind]?.[1] ?? 0, provide);
  }

  /** Per chi sceglie da sé: la casa che fiuta adesso, se ne fiuta una; quanto gli piace; se vale ancora; e andarci. */
  annusa(a: Bestia): Den | undefined {
    const gusti = PREDONI[a.kind];
    return gusti && this.w.time >= (this.w.fauna.tregue.get(a.id) ?? 0) ? this.fiuta(a, gusti) : undefined;
  }
  gusto(a: Beast, d: Beast): [number, number] {
    return PREDONI[a]?.[d] ?? [0, 0];
  }
  aperta(a: Bestia, d: Den): boolean {
    return this.piena(d) && d.id !== a.home && this.w.time >= (this.w.fauna.tregue.get(a.id) ?? 0);
  }
  parte(a: Bestia, d: Den): void {
    a.target = d.id;
    a.state = VERSO;
    a.timer = 12 + (1.5 * dist(d.x - a.x, d.y - a.y)) / (VERT[a.kind].walk * 1.4);
  }

  private piena(d: Den): boolean {
    return !d.vuota && this.w.fauna.young(d.id).some((k) => !k.dead && k.home === d.id && d.portato !== k.id);
  }

  /** La casa più promettente tra quelle che si fanno notare. */
  private fiuta(a: Bestia, gusti: NonNullable<(typeof PREDONI)[Beast]>): Den | undefined {
    const { w } = this;
    const { fauna } = w;
    const vola = ANIMALS[a.kind].flies;
    const r = (vola ? 340 : a.kind === 'lupo' || a.kind === 'orso' || a.kind === 'volpe' ? 280 : a.kind === 'cinghiale' ? 160 : 90) * a.genes.sense;
    let casa: Den | undefined;
    let top = 0;
    for (const d of fauna.dens) {
      const g = gusti[d.kind];
      if (!g || d.vuota || d.id === a.home) continue;
      const via = dist(d.x - a.x, d.y - a.y);
      if (via > r || (d.z > 4 && !vola && !SALE.has(a.kind)) || !this.piena(d)) continue;
      // Un piccolo fermo quasi non odora; un nido trafficato si trova presto. Chi è rimasto raro ha solo i nidi meglio nascosti.
      const p = g[0] * (0.1 + 0.9 * d.odore) * (NASCOSTO[d.kind] ?? 1) * (1 - 0.6 * (via / r)) * (d.fatto < 0.8 ? 1.4 : 1) * (1 - 0.85 * fauna.need(d.kind)) * 1.1;
      if (p > top && w.rng.chance(p)) {
        top = p;
        casa = d;
      }
    }
    return casa;
  }

  private assalta(a: Bestia, d: Den, scava: number, provide: boolean): boolean {
    const { w } = this;
    const { fauna } = w;
    const v = VERT[a.kind];
    a.timer -= DT;
    const s = fauna.soglia(d);
    // Davanti a una tana grande ci si ferma alla bocca.
    const larga = d.kind === 'volpe' || d.kind === 'lupo' || d.kind === 'orso' || d.kind === 'marmotta';
    const [x, y] = larga ? [d.x + s.vx * Math.min(4, s.r * 0.5), d.y + s.vy * Math.min(4, s.r * 0.5)] : [d.x, d.y];
    const vola = ANIMALS[a.kind].flies;
    const z = vola ? d.z : 0;
    const via = dist(x - a.x, y - a.y);
    if (a.state !== FRUGA && a.state !== SCAVA || via > 3) {
      if (a.timer <= 0) return this.lascia(a, 25);
      a.state = via > 45 ? BATTE : VERSO;
      if (fauna.move(a, x, y, z, v.walk * 1.4) > (larga ? 2 : 1.4)) return true;
      a.timer = (scava ? scava * 3 + 12 : 14) + (vola ? 0 : d.z / SCALA);
      a.state = FRUGA;
    }
    if (!vola && a.z < d.z - 0.05 && SALE.has(a.kind)) {
      // Su per il tronco si sale un pezzo alla volta, e intanto chi è a casa ha tempo di accorgersene.
      a.z = Math.min(d.z, a.z + SCALA * DT);
      a.moving = a.kind === 'scoiattolo';
      if ((w.tick + a.id) % 10 === 0) this.scaccia(a, d);
      d.assalto = w.time;
      d.nemico = a.id;
      return true;
    }
    if (a.timer <= 0) return this.lascia(a, 40);
    a.moving = false;
    a.dir = larga ? Math.atan2(d.y - a.y, d.x - a.x) : a.dir;
    d.assalto = w.time;
    d.nemico = a.id;
    w.scene(`razzia-${d.id}`, 7, `${maiuscola(v.article)} ha trovato la casa di ${VERT[d.kind].article} con i piccoli dentro`, a);
    if ((w.tick + a.id) % 10 === 0 && this.scaccia(a, d)) return true;
    if (scava && d.varco < 1) {
      // Una casa finita a metà cede prima.
      a.state = d.z > 1 ? FRUGA : SCAVA;
      d.varco = Math.min(1, d.varco + DT / (scava * (0.4 + 0.6 * d.fatto)));
      a.energy -= DT / (v.drain * 2);
      return true;
    }
    a.state = FRUGA;
    if (w.rng.chance(DT / 1.5)) this.prende(a, d, provide);
    return true;
  }

  /** I genitori che sono lì si battono: chi assale può doversene andare. */
  private scaccia(a: Bestia, d: Den): boolean {
    const { w } = this;
    let forza = 0;
    let chi: Animal | undefined;
    for (const b of w.fauna.others(d.kind)) {
      if (b.home !== d.id || b.dead || b.gone || !mature(b)) continue;
      const via = dist(b.x - d.x, b.y - d.y);
      if (via > 9 && !(hidden(b) && via < 12)) continue;
      // Difendere i propri piccoli raddoppia le forze; gli uccelli in picchiata confondono anche chi è più grosso.
      forza += peso(b as Bestia) * (VERT[d.kind].bird ? 2.6 : 1.7) * b.genes.bold + (VERT[d.kind].bird ? 0.05 : 0);
      chi = b;
    }
    if (!chi) return false;
    const mio = peso(a);
    if (!w.rng.chance(Math.min(0.3, (0.24 * forza) / (forza + mio)))) return false;
    this.respinti++;
    if (forza > mio * 1.5 && VERT[d.kind].mass >= 0.6) a.ferite = Math.min(1, a.ferite + 0.12);
    a.fear = Math.min(1, a.fear + 0.4);
    this.lascia(a, 70);
    a.state = RESPINTO;
    a.timer = 6;
    w.tell(chi, `ha difeso i piccoli da ${VERT[a.kind].article}`);
    w.noteOnce(`respinto-${a.kind}-${d.kind}`, YEAR, `${chi.name}, ${VERT[d.kind].article}, ha difeso i suoi piccoli e ha messo in fuga ${VERT[a.kind].article}.`, 'nota', chi);
    return true;
  }

  private lascia(a: Bestia, riposo: number): false {
    const { tregue } = this.w.fauna;
    a.target = 0;
    a.timer = 2;
    a.state = 'esplora';
    tregue.set(a.id, this.w.time + riposo);
    return false;
  }

  private prende(a: Bestia, d: Den, provide: boolean): void {
    const { w } = this;
    const { fauna } = w;
    const dentro = fauna.young(d.id).filter((k) => !k.dead && k.home === d.id && d.portato !== k.id);
    const k = dentro[Math.floor(w.rng.next() * dentro.length)];
    if (!k) return;
    this.prese++;
    d.cura = Math.max(0, d.cura - 0.06);
    if (dentro.length === fauna.young(d.id).length && d.varco < 2) {
      this.violate++;
      d.varco = 2;
    }
    const uovo = k.kind === 'uovo';
    const madre = w.animal(k.motherId);
    if (uovo) {
      const pasto = 0.05 + 0.09 * VERT[(k.of as Beast) ?? d.kind].mass;
      if (k.clutch > 1) {
        k.clutch--;
        a.meals++;
      } else w.eat(a.kind, k, a);
      a.energy = Math.min(1, a.energy + pasto);
    } else {
      const adulto = Math.min(0.75, 0.2 + VERT[k.kind as Beast].mass * 0.25);
      const pasto = adulto * (0.3 + 0.5 * (k.age / Math.max(1, VERT[k.kind as Beast].wean)));
      w.eat(a.kind, k, a);
      w.tell(a, `ha preso un piccolo di ${ANIMALS[k.kind].name.toLowerCase()} dalla sua casa`);
      fauna.afferra(a, k, pasto, provide);
      if (a.bocca) a.bocca = `piccolo_${k.kind as Beast}`;
    }
    if (madre) w.mente.remember(w, madre, { of: 'pericolo', what: 'preso', x: a.x, y: a.y, kind: a.kind, force: 0.6 });
    w.noteOnce(`razzia-${a.kind}-${d.kind}`, YEAR, `${a.name}, ${VERT[a.kind].article}, ha trovato la casa di ${VERT[d.kind].article} e ha preso ${uovo ? 'le uova' : 'un piccolo'}.`, 'morte', a);
    if (!fauna.young(d.id).some((b) => !b.dead && b.home === d.id)) {
      // Perso tutto: se la stagione lo permette ci si riprova presto.
      if (madre) {
        madre.cooldown = Math.min(madre.cooldown, 12);
        w.tell(madre, uovo ? 'ha perso tutte le uova' : 'ha perso tutti i piccoli');
      }
      this.lascia(a, 60);
      if (a.pasto > 0) a.state = 'mangia la preda';
    } else if (provide && a.cargo > 0) this.lascia(a, 8);
    else if (a.energy > 0.88) this.lascia(a, 60);
  }

  // ------------------------------------------------------------ difesa

  /** Chi ha i piccoli sotto assedio torna e si butta contro chi li minaccia, se ha qualche speranza. */
  difende(a: Bestia): boolean {
    const { w } = this;
    const d = a.home ? w.fauna.den(a.home) : undefined;
    if (!d || w.time - d.assalto > 1.5 || !mature(a) || a.energy < 0.12) return false;
    const b = w.animal(d.nemico);
    if (!b || b.dead || b.id === a.id || dist(b.x - a.x, b.y - a.y) > 90) return false;
    const { bird } = VERT[a.kind];
    if (!bird && peso(a) * a.genes.bold < peso(b as Bestia) * 0.55) return false;
    a.state = DIFENDE;
    const h = a.id * 2.4 + w.time * (bird ? 1.6 : 0.4);
    const r = bird ? 2.6 + 1.6 * Math.sin(w.time * 2.3 + a.id) : 2.2;
    w.fauna.move(a, b.x + Math.cos(h) * r, b.y + Math.sin(h) * r, bird ? b.z + 1.5 + Math.sin(w.time * 2.3 + a.id) : 0, VERT[a.kind].run * 0.9);
    if (dist(b.x - a.x, b.y - a.y) < 5) a.dir = Math.atan2(b.y - a.y, b.x - a.x);
    return true;
  }

  // ------------------------------------------------- le uova dei rettili

  fiutaUova(a: Bestia): boolean {
    const { w } = this;
    let e: Animal | undefined;
    w.around(a.x, a.y, 9, (b) => {
      if (b.kind === 'uovo' && !b.dead && (b.of === 'lucertola' || b.of === 'biscia')) e = b;
    });
    if (!e || !w.rng.chance(0.12 * (1 - 0.85 * w.fauna.need(e.of as Beast)))) return false;
    a.target = e.id;
    a.state = UOVA;
    a.timer = 14;
    return true;
  }
  private uova(a: Bestia): boolean {
    const { w } = this;
    const e = a.target ? w.animal(a.target) : undefined;
    a.timer -= DT;
    if (!e || e.dead || e.kind !== 'uovo' || a.timer <= 0 || a.energy > 0.92) return this.lascia(a, 40);
    if (w.go(a, e.x, e.y, 0, VERT[a.kind].walk * 1.2) > 1.3) return true;
    a.moving = false;
    if (!w.rng.chance(DT / 1.4)) return true;
    this.prese++;
    a.energy = Math.min(1, a.energy + 0.05);
    w.noteOnce(`uova-${a.kind}-${e.of}`, YEAR, `${a.name}, ${VERT[a.kind].article}, ha dissotterrato ${EGGS[e.of!].name.toLowerCase()}: nessuno le sorvegliava.`, 'morte', a);
    if (e.clutch > 1) e.clutch--;
    else w.eat(a.kind, e, a);
    return true;
  }
}
