import { PENSA_FREDDO } from '../sim/cervelli/sangue-freddo.ts';
import { dist, type Animal } from '../sim/world.ts';

/** Le parole del pannello «Cervello» per rana, lucertola, biscia e vipera. */
export const aSangueFreddo = (a: Animal): boolean => PENSA_FREDDO.has(a.kind);
/** Chi dorme, sverna, depone, ingoia o sta nascosto segue il corpo: le idee di prima non contano più. */
export const sceglieFreddo = (a: Animal): boolean => !!a.cervello?.idee.length && !a.partner && !/sverna|letargo|al suo sasso|inverno|dorme|riposa|depo|uova|cova|cerca un posto|rientra|torna|sott’acqua|sotto un sasso|crepa|ingoia|mangia|digeris|beve|coppia|covata/.test(a.state);

/** Dove crede che sia ciò che ha notato, e con quale senso. */
export function credeFreddo(a: Animal): string {
  const c = a.cervello;
  if (!c || !sceglieFreddo(a)) return '';
  const passi = (x: number, y: number): string => {
    const d = Math.max(1, Math.round(dist(x - a.x, y - a.y)));
    return d === 1 ? 'a un passo' : `a ${d} passi`;
  };
  if (c.morsa) return c.morsa.morta ? `La lingua le dice che ${c.morsa.name} non si muove più, ${passi(c.morsa.x, c.morsa.y)}.` : `Ha morso ${c.morsa.name} e ne segue l’odore, ${passi(c.morsa.x, c.morsa.y)}.`;
  const t = c.traccia;
  if (!t) return '';
  if (t.id < 0) return 'Ha visto muoversi qualcosa di piccolo. Potrebbe essere una mosca, o una foglia.';
  if (t.come === 'olfatto') return `La lingua sente ${t.name}: crede che sia ${passi(t.x, t.y)}${t.sicuro < 0.6 ? ', ma non ne è sicura' : ''}.`;
  return `Vede ${t.name} ${passi(t.x, t.y)}.`;
}
/** Cosa sa di sé e del posto: il caldo prima di tutto. */
export function saFreddo(a: Animal): string {
  const c = a.cervello;
  if (!c || !sceglieFreddo(a)) return 'Adesso non sceglie: segue il corpo.';
  const caldo = c.caldo ?? 0.7;
  const frasi = [caldo > 1.02 ? 'Scotta: deve togliersi dal sole.' : caldo < 0.25 ? 'È intorpidita dal freddo.' : caldo < 0.5 ? 'Ha i muscoli freddi: è lenta.' : 'Ha i muscoli caldi.'];
  if (a.kind === 'vipera') frasi.push((c.veleno ?? 1) < 0.4 ? 'Ha quasi finito il veleno.' : `Ha veleno per ${(c.veleno ?? 1) > 0.75 ? 'più di un morso' : 'un morso'}.`);
  if (a.kind === 'lucertola' && a.tail < 0.9) frasi.push('La coda sta ricrescendo: non può lasciarla un’altra volta.');
  const resa = c.resa ?? 0.5;
  frasi.push(resa > 0.55 ? 'Questo posto rende.' : resa > 0.25 ? 'Questo posto rende poco.' : 'Qui non trova quasi niente.');
  return frasi.join(' ');
}
