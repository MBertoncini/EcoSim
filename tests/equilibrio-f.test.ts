import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «zeta» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('zeta')).toEqual([]);
}, 400000);
