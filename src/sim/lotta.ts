import { SIZE, VERT, type Beast } from './species.ts';
import { DT, YEAR, dist, hidden, mature, type Animal, type World } from './world.ts';

/**
 * La lotta tra un branco e una preda grande. Nessuno muore al primo contatto: si morde, si tiene, ci si divincola.
 * Le ferite rallentano, la preda può scrollarsi tutti di dosso e scappare, e chi ha zanne o artigli li usa.
 * Tutto lo stato sta negli animali: qui ci sono solo le regole.
 */
type Bestia = Animal & { kind: Beast };

export const AZZANNA = 'azzanna la preda';
export const ACCERCHIA = 'accerchia la preda';
export const SBALZATO = 'sbalzato via dalla preda';
export const FERITO = 'arretra ferito';
export const DIVINCOLA = 'si divincola dai morsi';
export const ZANNATE = 'si difende a zannate';
export const ZAMPATE = 'si difende a zampate';
export const CEDE = 'cede sulle ginocchia';
export const ACCORRE = 'accorre in difesa del piccolo';
const ADDOSSO = new Set([DIVINCOLA, ZANNATE, ZAMPATE, CEDE]);
/** Se è alle prese con chi lo morde: non fa altro. */
export const assalito = (a: Animal): boolean => ADDOSSO.has(a.state);

interface Tempra {
  /** Quanto regge ai morsi: 1 è un capriolo adulto. */
  tempra: number;
  /** Quanto è bravo a liberarsi. */
  sguscia: number;
  /** Quanto fa male quando si volta, e quanto spesso ci riesce. */
  arma: number;
}
/** Le prede che un lupo non uccide in un colpo solo. */
const GROSSE: Partial<Record<Beast, Tempra>> = {
  capriolo: { tempra: 1, sguscia: 0.085, arma: 0 },
  camoscio: { tempra: 1.05, sguscia: 0.11, arma: 0.03 },
  cinghiale: { tempra: 1.6, sguscia: 0.1, arma: 0.2 },
  orso: { tempra: 6.5, sguscia: 0.2, arma: 0.36 },
  volpe: { tempra: 0.45, sguscia: 0.2, arma: 0.04 },
};
export const grossa = (a: Animal): boolean => a.kind in GROSSE;

/** Ogni quanti passi si affonda un morso, e ogni quanti la preda prova a liberarsi. */
const MORSO = 11;
const STRATTONE = 13;
/** Sopra questa soglia di ferite le zampe non reggono più. */
export const CROLLO = 0.8;
/** Quanto spazio, in radianti, tra un lupo e l'altro; e quanto si sta lontani dal muso della preda. */
const POSTO = 1.05;
const MUSO = 0.8;

/** Quanto è cresciuto, rispetto a un adulto. */
const cresciuto = (a: Bestia): number => 0.55 + 0.45 * Math.min(1, a.age / VERT[a.kind].adult);
const giro = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Dal centro della preda al centro di chi la morde, da quel lato: il muso arriva giusto sul pelo. */
export function braccio(a: Bestia, prey: Bestia, lato: number): number {
  const s = SIZE[prey.kind] * prey.genes.size * cresciuto(prey);
  const fianco = 1 / Math.hypot(Math.cos(lato) / (0.3 * s), Math.sin(lato) / (0.09 * s));
  return fianco + 0.35 * SIZE[a.kind] * a.genes.size * cresciuto(a);
}

export class Lotta {
  /** Quante lotte sono cominciate, quante prede sono scappate ferite, quante volte qualcuno ha pagato caro. */
  lotte = 0;
  scampati = 0;
  contrattacchi = 0;

  /** Chi le sta addosso, in ordine: ognuno ha il suo lato. */
  addosso(w: World, prey: Animal): Animal[] {
    return w.fauna.cacciatori.filter((h) => h.target === prey.id && !h.dead && !h.gone && (h.state === AZZANNA || h.state === ACCERCHIA) && dist(h.x - prey.x, h.y - prey.y) < 16).sort((p, q) => p.id - q.id);
  }

  /** Il cacciatore è arrivato: prende posto sul fianco, affonda i denti e tiene. */
  assalta(w: World, a: Bestia, prey: Bestia): void {
    const soci = this.addosso(w, prey);
    if (!soci.includes(a)) {
      if (!soci.length && !assalito(prey)) {
        this.lotte++;
        w.paura.scare(prey.x, prey.y, 0.3);
      }
      soci.push(a);
      soci.sort((p, q) => p.id - q.id);
    }
    // Ognuno attacca dal lato in cui si trova: si scosta da chi ha accanto, e gira al largo da corna e zanne.
    const qui = Math.atan2(a.y - prey.y, a.x - prey.x);
    let spinta = 0;
    for (const b of soci) {
      if (b === a) continue;
      const g = giro(qui - Math.atan2(b.y - prey.y, b.x - prey.x));
      if (Math.abs(g) < POSTO) spinta += (g || (a.id > b.id ? 0.01 : -0.01)) > 0 ? POSTO - Math.abs(g) : Math.abs(g) - POSTO;
    }
    const lato0 = giro(qui - prey.dir);
    if (Math.abs(lato0) < MUSO) spinta += (lato0 < 0 ? -1 : 1) * (MUSO - Math.abs(lato0));
    const h = qui + Math.max(-0.5, Math.min(0.5, spinta * 0.6));
    const r = braccio(a, prey, h - prey.dir);
    const [gx, gy] = [prey.x + Math.cos(h) * r, prey.y + Math.sin(h) * r];
    const via = dist(gx - a.x, gy - a.y);
    // Mentre si sta attaccati non si molla per stanchezza.
    a.timer = Math.max(a.timer, 5);
    if (via > (a.state === AZZANNA ? 4 : 2)) {
      a.state = ACCERCHIA;
      w.go(a, gx, gy, 0, VERT[a.kind].run * (assalito(prey) ? 0.55 : 0.95));
      if (dist(gx - a.x, gy - a.y) > 2) return;
    }
    a.state = AZZANNA;
    a.moving = false;
    a.vel = 0;
    // Trascinato dalla preda, le resta attaccato.
    a.x += (gx - a.x) * 0.3;
    a.y += (gy - a.y) * 0.3;
    a.z = 0;
    const verso = Math.atan2(prey.y - a.y, prey.x - a.x);
    a.dir += giro(verso - a.dir) * 0.4;
    a.energy -= DT / 260;
    if (!assalito(prey)) {
      // Il primo morso ferma la corsa.
      this.stringe(w, prey);
    }
    if ((w.tick + a.id * 3) % MORSO) return;
    const t = GROSSE[prey.kind]!;
    const debole = (mature(prey) ? 1 : 0.4) * (prey.ill ? 1 - 0.35 * prey.ill.load : 1) * (0.7 + 0.3 * prey.energy) * prey.genes.size;
    if (!w.rng.chance(0.8)) return;
    prey.ferite = Math.min(1, prey.ferite + (0.085 * a.genes.size * (0.6 + 0.4 * a.energy) * w.rng.range(0.7, 1.3)) / (t.tempra * debole));
    prey.fear = 1;
  }

  /** La preda è ferma sotto i morsi. */
  private stringe(w: World, prey: Bestia): void {
    prey.state = prey.kind === 'orso' ? ZAMPATE : prey.kind === 'cinghiale' && mature(prey) ? ZANNATE : DIVINCOLA;
    prey.target = prey.crush = prey.rival = prey.perch = 0;
    prey.errand = null;
    prey.timer = 2.6;
    w.scene(`lotta-${prey.id}`, 12, `${VERT[prey.kind].article.replace(/^./, (c) => c.toUpperCase())} lotta con il branco: ${prey.name} non si arrende`, prey);
  }

  /** Che cosa fa chi viene morso. Vero finché è alle prese con qualcuno. */
  subisce(w: World, a: Bestia): boolean {
    if (!assalito(a)) return false;
    const soci = this.addosso(w, a).filter((h) => h.state === AZZANNA || dist(h.x - a.x, h.y - a.y) < 9);
    if (a.state === CEDE) return this.crolla(w, a, soci);
    if (!soci.length) {
      a.state = 'esplora';
      a.timer = 0;
      return false;
    }
    const t = GROSSE[a.kind]!;
    a.breath = Math.max(0, a.breath - DT / 24);
    a.energy -= DT / 220;
    if (a.ferite >= CROLLO) {
      a.state = CEDE;
      a.timer = 2.4;
      a.moving = false;
      return true;
    }
    const uno = soci[(Math.floor(w.tick / 17) + a.id) % soci.length];
    const verso = Math.atan2(uno.y - a.y, uno.x - a.x);
    if (a.state === DIVINCOLA) {
      // Tira avanti trascinandoseli dietro.
      w.go(a, a.x + Math.cos(a.dir) * 6, a.y + Math.sin(a.dir) * 6, 0, VERT[a.kind].walk * 0.55 * (1 - 0.6 * a.ferite));
    } else {
      // Gira su sé stesso per avere sempre il muso contro qualcuno.
      a.moving = false;
      a.vel = 0;
      a.dir += Math.max(-0.16, Math.min(0.16, giro(verso - a.dir)));
      w.go(a, a.x + Math.cos(a.dir) * 3, a.y + Math.sin(a.dir) * 3, 0, 1);
    }
    if ((w.tick + a.id) % STRATTONE) return true;
    const forza = (0.35 + 0.65 * a.energy) * (0.45 + 0.55 * a.breath) * (1 - 0.75 * a.ferite) * (mature(a) ? 1 : 0.5) * a.genes.size;
    if (t.arma && mature(a) && w.rng.chance((t.arma * (0.6 + 0.6 * a.genes.bold) * forza * 2.2) / (1 + 0.22 * (soci.length - 1)))) this.colpisce(w, a, uno);
    if (w.rng.chance((t.sguscia * forza * 1.6) / soci.length ** 1.25)) this.libera(w, a, soci);
    return true;
  }

  /** Una zannata o una zampata: chi la prende vola via, e qualcuno lascia perdere. */
  colpisce(w: World, a: Bestia, foe: Animal): void {
    this.contrattacchi++;
    foe.ferite = Math.min(1, foe.ferite + (a.kind === 'orso' ? w.rng.range(0.1, 0.3) : w.rng.range(0.05, 0.2)) * a.genes.size);
    foe.energy = Math.max(0.05, foe.energy - 0.03);
    const h = Math.atan2(foe.y - a.y, foe.x - a.x);
    a.dir = h;
    foe.fear = Math.min(1, foe.fear + 0.3);
    foe.state = FERITO;
    foe.timer = 2.2;
    foe.vel = 0;
    foe.tx = foe.x + Math.cos(h) * 9;
    foe.ty = foe.y + Math.sin(h) * 9;
    if (foe.ferite > 0.5) {
      // Una ferita seria vale più di un pasto.
      foe.target = 0;
      foe.timer = 7;
      w.tell(foe, `si è ritirat${foe.female ? 'a' : 'o'} ferit${foe.female ? 'a' : 'o'} da ${a.name}, ${VERT[a.kind].article}`);
    }
    w.scene(`carica-${a.id}`, 13, `${VERT[a.kind].article.replace(/^./, (c) => c.toUpperCase())} si volta e colpisce: ${a.name} ferisce ${foe.name}`, a);
    w.noteOnce(`difesa-${a.kind}`, YEAR / 2, a.kind === 'orso' ? `L’orso ${a.name} si è liberato di ${foe.name} con una zampata. Il branco ha fatto un passo indietro.` : `${a.name}, ${VERT[a.kind].article}, si è voltat${a.female ? 'a' : 'o'} tra i lupi e ha ferito ${foe.name}.`, 'pericolo');
    if (foe.ferite >= 1) {
      foe.killer = null;
      w.kill(foe, 'ferite');
    }
  }

  /** Uno strattone riesce: la preda è di nuovo libera, ma sanguina. */
  private libera(w: World, a: Bestia, soci: Animal[]): void {
    for (const h of soci) {
      h.state = SBALZATO;
      h.timer = 1.3 + w.rng.next() * 1.2;
      h.vel = 0;
      const v = Math.atan2(h.y - a.y, h.x - a.x);
      h.tx = h.x + Math.cos(v) * 4;
      h.ty = h.y + Math.sin(v) * 4;
    }
    a.state = 'fugge';
    a.fear = 1;
    a.breath = Math.min(1, a.breath + 0.45);
    a.timer = 0;
    const via = soci.reduce((p, h) => [p[0] + a.x - h.x, p[1] + a.y - h.y], [0, 0]);
    [a.tx, a.ty] = w.paura.refuge(w, a, a.x - via[0], a.y - via[1]);
    this.scampati++;
    w.tell(a, 'si è liberat' + (a.female ? 'a' : 'o') + ' dai morsi dei lupi');
  }

  /** Le zampe cedono: ancora qualche istante, poi è finita. */
  private crolla(w: World, a: Bestia, soci: Animal[]): boolean {
    a.moving = false;
    a.vel = 0;
    a.timer -= DT;
    if (a.timer > 0) return true;
    const chi = soci[0] ?? w.fauna.cacciatori.find((h) => h.kind === 'lupo' && !h.dead && dist(h.x - a.x, h.y - a.y) < 40);
    if (chi) w.fauna.abbattuta(chi as Bestia, a);
    else w.kill(a, 'ferite');
    return true;
  }

  /** Chi è stato scrollato via si rialza e torna sotto; chi è ferito indietreggia e si lecca. Vero se è occupato. */
  stordito(w: World, a: Bestia): boolean {
    if (a.state !== SBALZATO && a.state !== FERITO) return false;
    a.timer -= DT;
    if (a.timer > 0) {
      w.go(a, a.tx, a.ty, 0, a.state === FERITO ? VERT[a.kind].walk : VERT[a.kind].walk * 0.8);
      return true;
    }
    a.state = 'esplora';
    // Se la preda è ancora in vista si riparte.
    a.timer = a.target ? 26 : a.kind === 'lupo' ? 8 : 0;
    return false;
  }

  /** Una madre non guarda soltanto: corre addosso a chi le tiene il piccolo. Vero se sta intervenendo. */
  accorre(w: World, a: Bestia): boolean {
    if (!a.female || (a.kind !== 'cinghiale' && a.kind !== 'orso' && a.kind !== 'camoscio') || hidden(a) || !mature(a)) return false;
    const gia = a.state === ACCORRE;
    if (!gia && ((w.tick + a.id) % 4 || a.energy < 0.2 || a.ferite > 0.5)) return false;
    let foe: Animal | undefined;
    for (const h of w.fauna.cacciatori) {
      if (h.dead || !h.target || dist(h.x - a.x, h.y - a.y) > 45) continue;
      const k = w.animal(h.target);
      if (!k || k.motherId !== a.id || mature(k) || dist(h.x - k.x, h.y - k.y) > 14) continue;
      foe = h;
      break;
    }
    if (!foe) {
      if (gia) a.state = 'esplora';
      return false;
    }
    a.state = ACCORRE;
    a.errand = null;
    if (w.go(a, foe.x, foe.y, 0, VERT[a.kind].run) < 0.3 * SIZE[a.kind] + 2) {
      foe.target = 0;
      this.colpisce(w, a, foe);
      foe.timer = Math.max(foe.timer, 5);
      w.noteOnce(`madre-${a.kind}`, YEAR / 2, `${a.name} si è gettata contro ${foe.name} per difendere il suo piccolo.`, 'pericolo', a);
    }
    return true;
  }

  /** Una volta al secondo: le ferite si chiudono piano, e quelle profonde indeboliscono. */
  guarisce(w: World, a: Animal): void {
    // Finché lo tengono, il conto lo fa la lotta.
    if (assalito(a)) return;
    if (a.ferite > 0.35) a.energy -= 0.0016 * a.ferite;
    a.ferite = Math.max(0, a.ferite - (0.0022 + 0.004 * a.energy) * (a.moving ? 0.6 : 1.3));
    // Una ferita profonda può uccidere anche ore dopo.
    if (a.ferite > 0.6 && w.rng.chance(0.004 * a.ferite)) w.kill(a, 'ferite');
  }
}
/** Quanto si va piano con quelle ferite. */
export const zoppia = (a: Animal): number => 1 - 0.42 * a.ferite;
