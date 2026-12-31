import type { Animal, World } from './world.ts';

/**
 * Cosa vuole un animale, e quanto ci tiene.
 *
 * Gli istinti stanno in una gerarchia, come la descrissero Lorenz e Tinbergen: prima la pelle, poi la prole, poi il corpo, poi l'amore,
 * e solo alla fine il gioco e la curiosità. Chi ha scelto non ricomincia da capo a ogni passo: porta avanti il suo proposito
 * finché non lo compie o finché un bisogno vero non lo ferma. Più è vicino alla meta, meno si lascia distrarre.
 *
 * Quanto un proposito resiste dipende da tre cose: la specie (l'evoluzione di tutti), il gene della tenacia (quella della sua
 * famiglia) e la pratica (la sua vita: ciò che gli è riuscito lo rifà più convinto, ciò che ha lasciato a metà un po' meno).
 */
export type Voglia = '' | 'parto' | 'cova' | 'figli' | 'casa' | 'inverno' | 'viaggio' | 'sonno' | 'sete' | 'fame' | 'amore' | 'legami' | 'ozio';

/** I propositi in cui si migliora con la vita. Da -1, sempre lasciati a metà, a 1, sempre compiuti. */
export interface Pratica {
  cova: number;
  figli: number;
  sete: number;
  sonno: number;
}
export const inesperto = (): Pratica => ({ cova: 0, figli: 0, sete: 0, sonno: 0 });

/** Sotto questa energia non c'è istinto che tenga: prima si mangia. */
export const STREMO = 0.12;
/** Da qui in poi la meta è vicina, e tira più forte. */
const VICINO = 45;
/** Appena arrivati ci si resta almeno un po', in secondi: nessuno fa la strada per ripartire subito. */
const SOSTA = 12;

/** Quanto è ostinato in ciò che fa: 1 è tipico. */
export const tenacia = (a: Animal, v: Voglia): number => a.genes.firm * (1 + 0.25 * (a.pratica[v as keyof Pratica] ?? 0));

const impara = (a: Animal, v: Voglia, esito: number): void => {
  if (v in a.pratica) a.pratica[v as keyof Pratica] += 0.22 * (esito - a.pratica[v as keyof Pratica]);
};

/** Prende un proposito. Se ne lascia un altro a metà, se ne ricorda. */
export function vuole(w: World, a: Animal, v: Voglia): void {
  if (a.mira === v) return;
  if (!a.compiuto) impara(a, a.mira, -1);
  a.mira = v;
  a.miraDa = w.time;
  a.compiuto = false;
}

/** È arrivato dove voleva, o ha fatto ciò che voleva. */
export function compie(w: World, a: Animal): void {
  if (a.compiuto) return;
  impara(a, a.mira, 1);
  a.compiuto = true;
  a.miraDa = w.time;
}

/** Vero se è appena arrivato: per un po' resta. */
export const sosta = (w: World, a: Animal, v: Voglia): boolean => a.mira === v && a.compiuto && w.time - a.miraDa < SOSTA;

/**
 * Sotto quale energia la fame vince su questo proposito. `parte` vale per chi deve ancora decidere, `resta` per chi ha già scelto;
 * `manca` è la strada che gli resta.
 */
export function limite(w: World, a: Animal, v: Voglia, parte: number, resta: number, manca = Infinity): number {
  if (a.mira !== v) return parte;
  const tiene = parte + (resta - parte) * Math.min(1.3, tenacia(a, v));
  const quasi = sosta(w, a, v) ? 1 : a.compiuto ? 0 : 1 - Math.min(1, manca / VICINO);
  return Math.max(STREMO, tiene * (1 - 0.6 * quasi));
}

/** Chi è preso da questo non si ferma a salutare né a ricordare. */
const PRESO = new Set<Voglia>(['parto', 'cova', 'figli', 'casa', 'inverno', 'sete']);
export const preso = (a: Animal): boolean => PRESO.has(a.mira) || (a.mira === 'sonno' && !a.compiuto);

const FUGA = /^(fugge|corre al riparo|si nasconde|resta immobile|si tiene alla larga|trattiene il fiato|al sicuro|si finge morta|si divincola|si difende)/;
const PAROLE: Record<Exclude<Voglia, ''>, string> = {
  parto: 'mettere al mondo i piccoli', cova: 'covare le uova', figli: 'sfamare i piccoli', casa: 'finire la sua casa', inverno: 'essere nella tana prima del gelo', viaggio: 'cambiare terra con la stagione',
  sonno: 'riposare al sicuro', sete: 'bere', fame: 'mangiare', amore: 'trovare compagnia', legami: 'stare con i suoi', ozio: 'niente: è tranquillo',
};

/** Cosa vuole adesso, a parole. */
export function intento(a: Animal): string {
  if (FUGA.test(a.state)) return 'salvarsi la pelle';
  if (a.partner) return 'accoppiarsi';
  if (!a.mira) return '';
  const cosa = a.mira === 'ozio' && a.female ? 'niente: è tranquilla' : a.mira === 'parto' && a.clutch ? 'deporre le uova' : PAROLE[a.mira];
  // Se ha fame e non se ne cura, si dice perché.
  return preso(a) && a.mira !== 'sete' && a.energy < 0.4 ? `${cosa}, anche se ha fame` : cosa;
}

/** Che carattere mostra in ciò che fa, e cosa gli ha insegnato la vita. Vuoto se non c'è niente da dire. */
export function indole(a: Animal): string {
  const { firm } = a.genes;
  const nato = firm > 1.2 ? 'ostinat' + (a.female ? 'a' : 'o') : firm > 1.08 ? 'tenace' : firm < 0.8 ? 'molto incostante' : firm < 0.92 ? 'incostante' : '';
  const p = Math.max(a.pratica.cova, a.pratica.figli);
  const q = Math.min(a.pratica.cova, a.pratica.figli);
  const vita = p > 0.5 ? 'genitore espert' + (a.female ? 'a' : 'o') : q < -0.4 ? 'genitore alle prime armi' : '';
  return [nato, vita].filter(Boolean).join(', ');
}
