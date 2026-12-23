import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «alfa» regge il clima vero: carso-2002', () => {
  expect(checkBalance('alfa@carso-2002')).toEqual([]);
}, 400000);
