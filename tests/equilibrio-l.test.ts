import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «nebbia» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('nebbia')).toEqual([]);
}, 400000);
