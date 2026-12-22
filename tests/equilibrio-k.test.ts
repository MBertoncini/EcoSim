import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «42» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('42')).toEqual([]);
}, 400000);
