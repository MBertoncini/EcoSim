import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «gamma» resta in equilibrio per 4 anni', () => {
  expect(checkBalance('gamma')).toEqual([]);
}, 400000);
