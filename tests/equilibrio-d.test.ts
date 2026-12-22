import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Due mondi per file: i file girano in parallelo.
test.each(['prato', 'michele'])('il mondo «%s» resta in equilibrio per 4 anni', (code) => {
  expect(checkBalance(code)).toEqual([]);
}, 120000);
