import { CARCASSE, boccone, fascio, spolpa } from './carcasse.ts';
import { modella, type Modello } from './pelle3d.ts';
import { MATERIE, type Kind } from '../sim/species.ts';

/** Il thread che costruisce le pelli: la pagina intanto resta fluida. */
const ctx = self as unknown as { onmessage: (e: MessageEvent<Kind[]>) => void; postMessage: (m: unknown, t: Transferable[]) => void };
ctx.onmessage = (e) => {
  // Prima tutti i corpi radi, che costano poco: così nessuno resta piatto mentre si rifinisce il primo.
  const manda = (m: Modello): void => ctx.postMessage(m, [m.pelle.vertici.buffer, m.pelle.indici.buffer]);
  for (const fine of [false, true]) for (const kind of e.data) manda(modella(kind, fine));
  for (const fine of [false, true]) manda({ kind: 'carne' as Kind, fine, pelle: boccone(fine) });
  for (const fine of [false, true]) for (const m of MATERIE) manda({ kind: m as Kind, fine, pelle: fascio(m, fine) });
  // Le carcasse per ultime: all'inizio non ce ne sono.
  for (const fine of [false, true]) for (const kind of CARCASSE) manda(spolpa(kind, fine));
};
