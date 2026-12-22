import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

test.each(['alfa', 'beta', 'gamma'])('il mondo «%s» resta in equilibrio per 4 anni', (code) => {
  expect(checkBalance(code)).toEqual([]);
}, 60000);
