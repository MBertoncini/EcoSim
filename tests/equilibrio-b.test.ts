import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «beta» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('beta')).toEqual([]);
}, 400000);
