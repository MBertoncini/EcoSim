import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
test('il mondo «alfa» regge il clima vero: dolomiti-2000', () => {
  expect(checkBalance('alfa@dolomiti-2000')).toEqual([]);
}, 400000);
