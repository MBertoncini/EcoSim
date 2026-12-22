import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

test.each(['prato', 'michele', 'timo'])('il mondo «%s» resta in equilibrio per 4 anni', (code) => {
  expect(checkBalance(code)).toEqual([]);
}, 60000);
