import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «michele» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('michele')).toEqual([]);
}, 400000);
