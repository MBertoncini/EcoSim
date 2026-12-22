import { onLand } from './geni.ts';
import { ANIMALS, type Kind } from './species.ts';
import type { Genes } from './world.ts';

/** I tre climi in cui una popolazione può prendere la sua strada. */
export type Zone = 'piano' | 'monti' | 'arido';

/** La parte di una specie che si è adattata a un clima: prima varietà, poi, se non si mescola più, specie nuova. */
export interface Form {
  id: number;
  kind: Kind;
  zone: Zone;
  /** Centro del gruppo. */
  cold: number;
  dry: number;
  n: number;
  born: number;
  /** Quando è diventata una specie a sé, -1 finché non lo è. */
  split: number;
  /** Quando è finita, -1 se c'è ancora. */
  ended: number;
  end: '' | 'estinta' | 'rimescolata';
  /** Accoppiamenti dell'ultimo anno circa: dentro la forma, e con le altre. */
  pure: number;
  mixed: number;
  /** Quanti si sarebbero mescolati se si scegliesse a caso. */
  chance: number;
}

type Point = { genes: Genes };
/** Controlli di fila, uno ogni 20 secondi, prima di credere a un cambiamento. */
const SURE = 8;
/** Quanto devono distare i centri di due popolazioni, e quante volte la loro varietà interna. */
const APART = 0.22;
const NAMES: Record<Zone, [string, string, string]> = {
  piano: ['del piano', 'campestris', 'resta fedele al prato'],
  monti: ['dei monti', 'monticola', 'regge il gelo delle altezze'],
  arido: ['dell’arido', 'arenicola', 'resiste alla sete e al caldo'],
};
export const title = (f: Form): string => NAMES[f.zone][0];
export const rank = (f: Form): string => (f.split >= 0 ? 'specie' : 'varietà');

/** Nome scientifico inventato: il genere resta, l'epiteto è nuovo. */
export function latin(f: Form): string {
  const base = ANIMALS[f.kind].latin.split(',')[0];
  return f.split >= 0 ? `${base.split(' ')[0]} ${NAMES[f.zone][1]}` : `${base} var. ${NAMES[f.zone][1]}`;
}

interface Center {
  n: number;
  cold: number;
  dry: number;
  /** Quanto variano tra loro. */
  sd: number;
}
function center(l: Point[]): Center {
  let [cold, dry, v] = [0, 0, 0];
  for (const { genes: g } of l) (cold += g.cold / l.length), (dry += g.dry / l.length);
  for (const { genes: g } of l) v += ((g.cold - cold) ** 2 + (g.dry - dry) ** 2) / (2 * l.length);
  return { n: l.length, cold, dry, sd: Math.sqrt(v) };
}
const far = (a: { cold: number; dry: number }, b: { cold: number; dry: number }): number => Math.sqrt((a.cold - b.cold) ** 2 + (a.dry - b.dry) ** 2);
const contrast = (a: Center, b: Center): number => far(a, b) / Math.max(0.02, Math.sqrt((a.sd ** 2 + b.sd ** 2) / 2));

/** Le forme di ogni specie: nascono, si separano, si rimescolano o si spengono. Osserva soltanto. */
export class Forme {
  all: Form[] = [];
  private streak = new Map<string, number>();
  private next = 1;

  /** Quelle ancora presenti. Vuoto finché la specie è una sola. */
  of(kind: Kind): Form[] {
    return this.all.filter((f) => f.kind === kind && f.ended < 0);
  }

  /** A quale forma somiglia di più un animale con questi geni, ovunque si trovi. */
  find(kind: Kind, g: Genes): Form | undefined {
    let best: Form | undefined;
    let bd = Infinity;
    for (const f of this.all) {
      if (f.kind !== kind || f.ended >= 0) continue;
      const d = (f.cold - g.cold) ** 2 + (f.dry - g.dry) ** 2;
      if (d < bd) (bd = d), (best = f);
    }
    return best;
  }

  /** Di quale forma fa parte. Una varietà è legata al suo clima: altrove, geni simili sono solo un caso. Una specie resta tale ovunque vada. */
  member(kind: Kind, g: Genes, zone: Zone): Form | undefined {
    const f = this.find(kind, g);
    return f && f.split < 0 && f.zone !== 'piano' && f.zone !== zone ? this.of(kind).find((o) => o.zone === 'piano') : f;
  }

  mated(kind: Kind, a: Genes, b: Genes): void {
    const [f, g] = [this.find(kind, a), this.find(kind, b)];
    if (!f || !g) return;
    if (f === g) f.pure++;
    else f.mixed++, g.mixed++;
  }

  private held(key: string, yes: boolean): boolean {
    const n = yes ? (this.streak.get(key) ?? 0) + 1 : 0;
    if (n) this.streak.set(key, n);
    else this.streak.delete(key);
    return n >= SURE;
  }

  private add(kind: Kind, zone: Zone, c: Center, time: number): Form {
    const f: Form = { id: this.next++, kind, zone, cold: c.cold, dry: c.dry, n: c.n, born: time, split: -1, ended: -1, end: '', pure: 0, mixed: 0, chance: 0 };
    this.all.push(f);
    return f;
  }

  /** Aggiorna le forme di una specie, divisa per clima; `say` riceve le notizie per il diario. */
  check(kind: Kind, homes: Record<Zone, Point[]>, time: number, say: (text: string) => void): void {
    if (!onLand(kind)) return;
    const who = ANIMALS[kind].plural;
    const now = {} as Record<Zone, Center>;
    for (const z of Object.keys(NAMES) as Zone[]) now[z] = center(homes[z]);
    const forms = this.of(kind);
    for (const f of forms) {
      const c = now[f.zone];
      f.n = c.n;
      if (c.n > 2) {
        f.cold += (c.cold - f.cold) * 0.3;
        f.dry += (c.dry - f.dry) * 0.3;
      }
    }
    // D'inverno di una specie possono restare solo le uova, o essere tutti in Africa: non è un'estinzione.
    if (now.piano.n < 12) return;
    // Le varietà nascono ai margini, e si misurano con chi vive in pianura.
    for (const zone of ['monti', 'arido'] as const) {
      const f = forms.find((o) => o.zone === zone);
      const key = `${kind}/${zone}`;
      const d = far(now[zone], now.piano);
      if (!f) {
        if (!this.held(key, now[zone].n >= 8 && d > APART && contrast(now[zone], now.piano) > 1.8)) continue;
        this.held(key, false);
        const fresh = this.add(kind, zone, now[zone], time);
        if (!this.of(kind).some((o) => o.zone === 'piano')) this.add(kind, 'piano', now.piano, time);
        say(`${who}: chi vive ${zone === 'monti' ? 'sui monti' : 'nella terra arida'} è ormai diverso dagli altri. È nata la varietà «${title(fresh)}», che ${NAMES[zone][2]}.`);
      } else if (this.held(`x${f.id}`, now[zone].n < 3)) this.close(f, 'estinta', time, say);
      else if (this.held(`m${f.id}`, now[zone].n >= 3 && (d < 0.16 || contrast(now[zone], now.piano) < 1.3))) this.close(f, 'rimescolata', time, say);
    }
    // Rimasta sola, la forma del piano torna a essere semplicemente la specie.
    const left = this.of(kind);
    if (left.length === 1 && left[0].zone === 'piano') {
      left[0].ended = time;
      this.all = this.all.filter((f) => f !== left[0]);
      return;
    }
    this.isolate(left, Object.values(homes).flat(), time, say);
  }

  /** Specie a sé: quasi nessuno si accoppia fuori, e quasi nessuno ha geni a metà strada. */
  private isolate(forms: Form[], group: Point[], time: number, say: (text: string) => void): void {
    const plain = forms.find((f) => f.zone === 'piano');
    const total = forms.reduce((s, f) => s + f.pure + f.mixed / 2, 0);
    for (const f of forms) {
      const share = total ? (f.pure + f.mixed / 2) / total : 0;
      f.chance = 2 * total * share * (1 - share);
      if (plain && f !== plain && f.split < 0) {
        const apart = f.chance > 3 && f.mixed < 0.25 * f.chance && between(group, f, plain) < 0.25 * (f.n / Math.max(1, group.length));
        if (this.held(`s${f.id}`, apart)) {
          f.split = time;
          say(`È nata una specie nuova: ${latin(f)}. ${ANIMALS[f.kind].plural} «${title(f)}» e «${title(plain)}» abitano lo stesso mondo, ma non si accoppiano quasi più tra loro.`);
        }
      }
      // Si dimentica piano: conta l'ultimo anno.
      f.pure *= 0.95;
      f.mixed *= 0.95;
    }
  }

  private close(f: Form, end: 'estinta' | 'rimescolata', time: number, say: (text: string) => void): void {
    f.ended = time;
    f.end = end;
    const name = `${ANIMALS[f.kind].plural}: la ${rank(f)} «${title(f)}»`;
    say(end === 'estinta' ? `${name} si è estinta.` : `${name} si è rimescolata con le altre: la differenza è svanita.`);
  }
}

/** Quanta parte di un gruppo ha geni a metà strada tra due forme. */
function between(group: Point[], a: Form, b: Form): number {
  const [dx, dy] = [b.cold - a.cold, b.dry - a.dry];
  const len = dx * dx + dy * dy || 1;
  let n = 0;
  for (const { genes: g } of group) {
    const t = ((g.cold - a.cold) * dx + (g.dry - a.dry) * dy) / len;
    if (t > 0.35 && t < 0.65) n++;
  }
  return n / Math.max(1, group.length);
}
