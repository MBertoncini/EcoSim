import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «prato» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('prato')).toEqual([]);
}, 400000);
