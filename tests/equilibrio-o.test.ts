import { expect, test } from 'vitest';
import { checkBalance } from './helpers.ts';

// Un mondo per file: i file girano in parallelo.
// In Maremma gli insetti sono di più, e simularli richiede più tempo.
test('il mondo «alfa» regge il clima vero: maremma-2001', () => {
  expect(checkBalance('alfa@maremma-2001')).toEqual([]);
}, 1200000);
