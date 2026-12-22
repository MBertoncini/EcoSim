import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

test.each(['salvia', '42', 'nebbia'])('il mondo «%s» resta in equilibrio per 4 anni', (code) => {
  expect(checkBalance(code)).toEqual([]);
}, 60000);
