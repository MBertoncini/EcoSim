import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «salvia» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('salvia')).toEqual([]);
}, 400000);
