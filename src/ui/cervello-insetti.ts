import { PENSA_ACQUA } from '../sim/cervelli/insetti-acqua.ts';
import { dist, type Animal } from '../sim/world.ts';
import { aSangueFreddo, credeFreddo, saFreddo, sceglieFreddo } from './cervello-freddo.ts';

/** Le parole del pannello «Cervello» per chi pesa solo ciò che può fare adesso: una fila di gangli, o un cervello a sangue freddo. */
export const gangli = (a: Animal): boolean => PENSA_ACQUA.has(a.kind) || aSangueFreddo(a);
/** Sta scegliendo adesso? Chi dorme, sverna o depone segue il corpo, e le idee di prima non contano più. */
export const sceglie = (a: Animal): boolean => (aSangueFreddo(a) ? sceglieFreddo(a) : gangli(a) && !!a.cervello?.idee.length && !a.partner && !/sverna|per l’inverno|dorme|aspetta il sole|pelle|boccheggia|torna sull|acqua calma|depo|valuta|esplora/.test(a.state));

/** Dove crede che sia ciò che ha sentito. Niente, se non sta badando a niente. */
export function crede(a: Animal): string {
  if (aSangueFreddo(a)) return credeFreddo(a);
  const t = a.cervello?.traccia;
  if (!t || !sceglie(a)) return '';
  const d = Math.max(1, Math.round(dist(t.x - a.x, t.y - a.y)));
  const passi = d === 1 ? 'a un passo' : `a ${d} passi`;
  if (a.kind === 'gerride') return `Con le zampe sente ${t.name} ${passi}${t.sicuro < 0.5 ? ', ma l’acqua è agitata e può sbagliarsi' : ''}.`;
  return `${a.kind === 'ninfa' && t.come === 'udito' ? 'Sente muoversi' : 'Vede'} ${t.name} ${passi}.`;
}
/** Cosa sa di sé e del posto: tutto quello che un cervello così tiene a mente. */
export function sa(a: Animal): string {
  if (aSangueFreddo(a)) return saFreddo(a);
  const c = a.cervello;
  if (!c || !sceglie(a)) return 'Adesso non sceglie: segue il corpo.';
  const resa = c.resa ?? 0.5;
  const posto = resa > 0.55 ? 'Questo posto rende.' : resa > 0.25 ? 'Questo posto rende poco.' : 'Qui non trova quasi niente.';
  if (a.kind === 'libellula') return `${(c.caldo ?? 1) < 0.55 ? 'Ha i muscoli freddi: vola piano.' : 'Ha i muscoli caldi.'} ${posto}`;
  if (a.kind === 'ninfa') return `${a.cooldown > 0 ? 'La maschera non è ancora pronta a scattare.' : 'La maschera è carica.'} ${posto}`;
  return posto;
}
