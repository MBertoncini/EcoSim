import { expect, test } from 'vitest';
import { misura } from './helpers.ts';

/**
 * Dodici anni di vita: nessuna specie si spegne piano. Dura parecchi minuti, quindi si lancia a parte con `npm run prova:lunga`.
 * Quattro anni non bastano a vedere un declino lento: volpi e lupi si dimezzavano solo dopo il sesto.
 */
test.skipIf(!(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.LUNGO)('in dodici anni nessun vertebrato si spegne', { timeout: 45 * 60_000 }, async () => {
  const r = await misura('lungo', ['alfa', 'giudizio-c', 'felce-vento-35']);
  expect(r.flat()).toEqual([]);
});
