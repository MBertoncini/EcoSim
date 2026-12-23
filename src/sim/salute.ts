import { ANIMALS, type Kind } from './species.ts';
import { ZONE } from './paura.ts';
import { DT, YEAR, dist, hidden, type Animal, type World } from './world.ts';

/** Le malattie del prato. Ogni ceppo ha la sua forza, che cambia da un contagio all'altro. */
export type Malady = 'rogna' | 'tularemia' | 'chitridio' | 'vaiolo' | 'distoma' | 'cotesia';

export interface Ill {
  of: Malady;
  /** Secondi dal contagio. */
  t: number;
  /** Quanto è malato, 0..1. */
  load: number;
  /** Virulenza del ceppo: 1 è quella tipica. */
  force: number;
}

export interface MaladyInfo {
  name: string;
  what: string;
  hosts: Kind[];
  /** Distanza del contagio e probabilità al secondo: conta anche ciò che un malato lascia su erba, acqua e posatoi. */
  reach: number;
  catchy: number;
  /** Secondi per arrivare al culmine, energia persa al secondo, probabilità di morte e di guarigione al secondo al culmine. */
  rise: number;
  drain: number;
  deadly: number;
  heals: number;
  /** Chi guarisce non si riammala. */
  scars: boolean;
  /** Quanti ospiti servono perché possa arrivare. */
  crowd: number;
  sign: string;
}
export const MALADIES: Record<Malady, MaladyInfo> = {
  rogna: { name: 'Rogna', what: 'Un acaro che scava nella pelle: il pelo cade, e d’inverno il freddo entra. Passa da un corpo all’altro, soprattutto nelle tane.', hosts: ['volpe', 'lupo', 'cinghiale', 'camoscio'], reach: 32, catchy: 0.03, rise: 90, drain: 0.0011, deadly: 0.0007, heals: 0.006, scars: false, crowd: 9, sign: 'ha la rogna' },
  tularemia: { name: 'Tularemia', what: 'La febbre delle lepri: rapida, spesso mortale. La portano le zecche, il contatto e le carcasse.', hosts: ['lepre', 'topo', 'scoiattolo', 'marmotta'], reach: 24, catchy: 0.1, rise: 14, drain: 0.003, deadly: 0.009, heals: 0.022, scars: true, crowd: 60, sign: 'ha la febbre' },
  chitridio: { name: 'Chitridio', what: 'Un fungo d’acqua che soffoca la pelle delle rane. Ama il fresco: d’estate il caldo lo frena.', hosts: ['rana'], reach: 20, catchy: 0.05, rise: 45, drain: 0.0012, deadly: 0.005, heals: 0.013, scars: true, crowd: 50, sign: 'ha la pelle malata' },
  vaiolo: { name: 'Vaiolo aviario', what: 'Croste su becco e zampe. Si prende sui posatoi e tra i cespugli dove mangiano in tanti.', hosts: ['cinciallegra', 'pettirosso', 'picchio', 'corvo'], reach: 32, catchy: 0.13, rise: 40, drain: 0.0014, deadly: 0.0028, heals: 0.014, scars: true, crowd: 40, sign: 'ha le croste del vaiolo' },
  distoma: { name: 'Distoma lanceolato', what: 'Un verme che per finire in un erbivoro prende il comando di una formica: la sera la fa salire in cima a uno stelo, ad aspettare chi bruca.', hosts: ['formica', 'lepre', 'capriolo', 'marmotta', 'camoscio'], reach: 0, catchy: 0, rise: 60, drain: 0.0005, deadly: 0, heals: 0.0035, scars: false, crowd: 0, sign: 'ospita il distoma' },
  cotesia: { name: 'Cotesia', what: 'Una vespina che depone nei bruchi. Le sue larve li mangiano da dentro, organi vitali per ultimi, poi filano i bozzoli sulla pelle.', hosts: ['bruco'], reach: 0, catchy: 0, rise: 45, drain: 0, deadly: 0, heals: 0, scars: false, crowd: 0, sign: 'porta dentro le larve di una vespina' },
};
export const PLAGUES = ['rogna', 'tularemia', 'chitridio', 'vaiolo'] as const;
const BIT: Record<Malady, number> = { rogna: 1, tularemia: 2, chitridio: 4, vaiolo: 8, distoma: 16, cotesia: 32 };

export interface Record_ {
  cases: number;
  deaths: number;
  healed: number;
  /** Virulenza media dei malati di adesso, e del primo ceppo. */
  force: number;
  first: number;
  sick: number;
  /** Malati a ogni censimento, ogni 20 secondi. */
  curve: number[];
  last: number;
}
const blank = (): Record_ => ({ cases: 0, deaths: 0, healed: 0, force: 1, first: 0, sick: 0, curve: [], last: -9999 });

/** Chi porta le zecche in giro, e quante ne regge. */
const TICKED = new Set<Kind>(['capriolo', 'cinghiale', 'lepre', 'riccio', 'volpe', 'topo', 'camoscio', 'lupo', 'orso']);
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export class Salute {
  log: Record<Malady, Record_> = { rogna: blank(), tularemia: blank(), chitridio: blank(), vaiolo: blank(), distoma: blank(), cotesia: blank() };
  /** Zecche in attesa sull'erba, zona per zona, 0..1. */
  ticks = new Float32Array(0);
  /** Vespine parassite nel prato: seguono i bruchi, sempre con un po' di ritardo. */
  wasps = 14;
  /** Uova di distoma negli escrementi degli erbivori. */
  fluke = 0;

  start(cells: number): void {
    this.ticks = new Float32Array(cells).fill(0.12);
  }

  of(kind: Kind): Malady[] {
    return (Object.keys(MALADIES) as Malady[]).filter((m) => MALADIES[m].hosts.includes(kind));
  }

  /** Prova a contagiare: le difese ereditate e le vecchie cicatrici contano. */
  infect(w: World, a: Animal, of: Malady, force = 1): boolean {
    if (a.ill || a.dead || (a.scars & BIT[of]) !== 0 || !MALADIES[of].hosts.includes(a.kind)) return false;
    if (!w.rng.chance(clamp(1.75 - a.genes.immune, 0.12, 1))) return false;
    a.ill = { of, t: 0, load: 0.04, force: clamp(force * Math.exp(w.rng.gauss() * 0.12), 0.3, 3) };
    const r = this.log[of];
    r.cases++;
    if (!r.first) r.first = a.ill.force;
    r.last = w.time;
    if (of !== 'cotesia' && of !== 'distoma') w.tell(a, `si è ammalat${a.female ? 'a' : 'o'}: ${MALADIES[of].name.toLowerCase()}`);
    return true;
  }

  /** Il decorso, a ogni passo e solo per chi è malato. Vero se è morto. */
  suffer(w: World, a: Animal): boolean {
    const s = a.ill!;
    const m = MALADIES[s.of];
    s.t += DT;
    const strong = a.genes.immune * (0.6 + 0.6 * a.energy);
    // I forti fermano la malattia prima che arrivi al culmine.
    const cold = s.of === 'chitridio' ? clamp(1.7 - w.hereTemp / 16, 0.15, 1.4) : 1;
    s.load = clamp(s.load + (DT / m.rise) * cold * (s.force / (0.4 + 0.6 * strong)) * (s.t > m.rise * 1.6 ? -0.5 * strong : 1), 0.02, 1);
    if (s.of === 'cotesia') return false;
    a.energy -= m.drain * DT * s.load * s.force * (s.of === 'rogna' && w.hereTemp < 4 ? 3 : 1);
    if (!w.rng.chance(DT)) return false;
    // Una volta al secondo, in media: si muore, si guarisce, si contagia.
    if (m.deadly && w.rng.chance(m.deadly * s.load * s.force ** 1.6 / strong)) {
      this.log[s.of].deaths++;
      w.kill(a, 'malattia');
      a.killer = null;
      return true;
    }
    if (s.t > m.rise * 0.7 && w.rng.chance((m.heals * strong * strong) / Math.sqrt(s.force))) {
      this.heal(w, a);
      return false;
    }
    if (m.catchy) {
      // Un ceppo più forte lascia più tracce, ma uccide prima chi lo porta in giro.
      const p = m.catchy * s.load * Math.sqrt(s.force);
      const den = hidden(a) && a.home;
      w.around(a.x, a.y, den ? m.reach * 1.4 : m.reach, (b) => {
        if (b !== a && !b.ill && w.rng.chance(p * (den ? 1.6 : 1))) this.infect(w, b, s.of, s.force);
      });
    }
    return false;
  }

  heal(w: World, a: Animal): void {
    const s = a.ill!;
    a.ill = null;
    if (MALADIES[s.of].scars) a.scars |= BIT[s.of];
    this.log[s.of].healed++;
    if (s.of !== 'distoma') w.tell(a, `è guarit${a.female ? 'a' : 'o'}${MALADIES[s.of].scars ? ' e ora è immune' : ''}`);
  }

  /** Quanto resta delle forze a un malato, 0..1. */
  vigor(a: Animal): number {
    return a.ill ? 1 - 0.32 * a.ill.load * Math.min(1.4, a.ill.force) : 1;
  }

  /** Una zecca aspetta con le zampe tese: chi passa la porta via. Una volta al secondo per ciascuno. */
  brush(w: World, a: Animal): void {
    if (!TICKED.has(a.kind) || hidden(a)) return;
    const k = w.paura.zone(a.x, a.y);
    if (a.moving && w.rng.chance(this.ticks[k] * 0.12)) a.ticks = Math.min(1, a.ticks + 0.12);
    if (a.ticks <= 0) return;
    // Un riccio o un topo ne nutrono poche, un capriolo a decine.
    const big = a.kind === 'capriolo' || a.kind === 'cinghiale' || a.kind === 'camoscio' || a.kind === 'orso' ? 1 : 0.45;
    a.energy -= 0.0011 * a.ticks * (a.kind === 'topo' ? 0.6 : 1);
    a.ticks = Math.max(0, a.ticks - 0.004);
    this.ticks[k] = Math.min(1, this.ticks[k] + 0.012 * a.ticks * big);
    if (a.ill?.of !== 'tularemia' && a.ticks > 0.3 && w.rng.chance(0.00035 * this.log.tularemia.sick)) this.infect(w, a, 'tularemia', this.log.tularemia.force);
  }

  /** Una volta al secondo: focolai, zecche, vespine, vermi. */
  tick(w: World): void {
    const j = (w.tick / 10) % 5;
    const act = w.act;
    for (let k = j; k < this.ticks.length; k += 5) {
      const x = ((k % w.paura.cols) + 0.5) * ZONE;
      const y = (Math.floor(k / w.paura.cols) + 0.5) * ZONE;
      const c = w.cell(x, y);
      // Vogliono erba, umido e tepore; il secco e i monti le uccidono.
      const good = clamp(w.wet[c] * 1.5, 0, 1) * (1 - w.terra.arid[c]) * (w.terra.heat[c] > -6 ? 1 : 0.3);
      this.ticks[k] = clamp(this.ticks[k] * (1 - 0.011 * (1.5 - good)) + 0.0009 * good * act, 0.01, 1);
    }
    this.parasitoids(w);
    if (w.tick % 200 !== 0) return;
    const tally = new Map<Malady, [number, number]>();
    const hosts = new Map<Kind, Animal[]>();
    for (const a of w.animals) {
      const l = hosts.get(a.kind);
      if (l) l.push(a);
      else hosts.set(a.kind, [a]);
      if (!a.ill) continue;
      const t = tally.get(a.ill.of) ?? [0, 0];
      t[0]++;
      t[1] += a.ill.force;
      tally.set(a.ill.of, t);
    }
    for (const of of Object.keys(MALADIES) as Malady[]) {
      const r = this.log[of];
      const [n, f] = tally.get(of) ?? [0, 0];
      const m = MALADIES[of];
      const were = r.sick;
      r.sick = n;
      if (n) r.force = f / n;
      r.curve.push(n);
      if (r.curve.length > 160) r.curve.shift();
      if (!m.catchy) continue;
      const list = m.hosts.flatMap((k) => hosts.get(k) ?? []);
      if (n > 5 && n > list.length * 0.14) w.noteOnce(`epidemia-${of}`, YEAR, `${m.name}: ormai ${n} malati. ${m.what}`, 'pericolo', list.find((a) => a.ill));
      if (!n && were && r.cases > 4) w.noteOnce(`fine-${of}`, YEAR, `${m.name}: nessuno è più malato. Chi è rimasto ha difese migliori, e le passerà ai figli.`, 'nota');
      // Un viaggiatore malato, un fango portato da lontano: ogni tanto si ricomincia.
      if (n || w.time < YEAR * 0.35 || list.length < m.crowd || w.time - r.last < YEAR * 1.1 || !w.rng.chance(0.035)) continue;
      const a = w.rng.pick(list);
      if (hidden(a) || !this.infect(w, a, of, w.rng.range(0.7, 1.4))) continue;
      w.noteOnce(`focolaio-${of}`, YEAR, `${a.name}, ${ANIMALS[a.kind].name.toLowerCase()}, ${m.sign}. Per ora sono pochi casi.`, 'pericolo', a);
      list.sort((p, q) => dist(p.x - a.x, p.y - a.y) - dist(q.x - a.x, q.y - a.y)).slice(1, 4).forEach((b) => this.infect(w, b, of, a.ill!.force));
    }
    this.worms(w, hosts);
  }

  private parasitoids(w: World): void {
    if (w.act < 0.4) {
      this.wasps = Math.max(5, this.wasps * 0.9985);
      return;
    }
    this.wasps = clamp(this.wasps * 0.992 + 0.05, 5, 260);
    for (const a of w.animals) {
      if (a.kind !== 'bruco') continue;
      if (a.ill) {
        // Quando il bruco sarebbe pronto a trasformarsi, escono loro.
        if (a.load > 0.8 && w.rng.chance(0.12)) {
          this.wasps += 5;
          this.log.cotesia.deaths++;
          w.corpses.push({ x: a.x, y: a.y, kind: 'bruco', t: 0, taken: false, meat: 0, full: 0, dir: a.dir });
          w.kill(a, 'parassitoidi');
          w.noteOnce('cotesia', YEAR, `Dal bruco ${a.name} sono uscite le larve di una vespina: lo mangiavano da dentro. Sulla pelle ora ci sono i loro bozzoli gialli.`, 'morte', a);
        }
      } else if (a.load > 0.15 && a.load < 0.7 && w.rng.chance(0.00016 * this.wasps)) {
        // Le formiche che curano gli afidi tengono lontane anche le vespine.
        if ((w.plant(a.target)?.guards ?? 0) < 1) this.infect(w, a, 'cotesia');
      }
    }
  }

  /** Dagli erbivori alle chiocciole, alle formiche, e ritorno. Le chiocciole qui non si vedono. */
  private worms(w: World, hosts: Map<Kind, Animal[]>): void {
    let load = 0;
    for (const k of ['lepre', 'capriolo', 'marmotta', 'camoscio'] as const) for (const a of hosts.get(k) ?? []) if (a.ill?.of === 'distoma') load += a.ill.load;
    this.fluke = clamp(this.fluke * 0.93 + load * 0.06 + 0.05, 0, 6);
    const ants = hosts.get('formica') ?? [];
    if (w.act < 0.5 || !ants.length) return;
    const n = Math.min(6, Math.floor(this.fluke + w.rng.next()));
    for (let i = 0; i < n; i++) this.infect(w, w.rng.pick(ants), 'distoma');
  }

  /** La sera e la mattina presto la formica infetta sale su uno stelo e stringe le mandibole. Vero se è in cima. */
  zombie(w: World, a: Animal): boolean {
    if (a.ill!.load < 0.35 || w.light > 0.55) return false;
    let p = a.perch ? w.plant(a.perch) : undefined;
    if (!p) {
      p = w.bestPlant(a, 14, (o, d) => (o.size > 0.4 ? 1 / (1 + d) : 0)) ?? undefined;
      a.perch = p?.id ?? 0;
    }
    if (!p) return false;
    const top = w.plantTop(p) * 0.94;
    if (w.go(a, p.x + 0.12, p.y + 0.12, dist(p.x - a.x, p.y - a.y) < 0.7 ? top : 0, 2) < 0.4) {
      a.state = 'stringe uno stelo, comandata da un verme';
      a.moving = false;
      w.noteOnce('zombie', YEAR, `La formica ${a.name} è salita in cima a uno stelo e non si muove più. Nella testa ha un verme: aspetta di essere mangiata da chi bruca.`, 'pericolo', a);
    } else a.state = 'sale su uno stelo, e non sa perché';
    return true;
  }

  /** Chi bruca una pianta inghiotte anche le formiche aggrappate in cima. */
  swallow(w: World, a: Animal, x: number, y: number): void {
    w.around(x, y, 1.2, (b) => {
      if (b.kind !== 'formica' || !b.ill || !b.state.startsWith('stringe')) return;
      w.eat(a.kind, b, a);
      if (this.infect(w, a, 'distoma', b.ill.force)) w.noteOnce('distoma', YEAR, `${a.name} ha brucato lo stelo con la formica aggrappata: il verme è arrivato dove voleva.`, 'nota', a);
    });
  }
}
