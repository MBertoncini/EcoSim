import { expect, test } from 'vitest';
import { chiE, sorte } from '../src/sim/cronaca.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { World, YEAR } from '../src/sim/world.ts';
import { run } from './helpers.ts';

test('un prato nuovo ha subito un protagonista vivo, presentato in una frase', () => {
  const w = new World('alfa');
  run(w, 10);
  const s = w.cronaca.principale!;
  expect(w.animal(s.eroe)?.dead).toBeFalsy();
  expect(s.capitoli[0].text).toContain(w.animal(s.eroe)!.name);
});

test('i nomi si accordano col sesso', () => {
  expect(chiE('lupo', true)).toBe('una lupa');
  expect(chiE('volpe', false)).toBe('un maschio di volpe');
  expect(chiE('capriolo', true)).toBe('una femmina di capriolo');
  expect(chiE('volpe', true)).toBe('una volpe');
  expect(sorte({ name: 'Luva', female: true, fate: 'fame', killer: null })).toBe('Luva è morta di fame');
});

test('il racconto sopravvive al salvataggio, chiude l’anno e non conta come spariti i migratori', { timeout: 900_000 }, () => {
  const a = new World('felce-vento-35');
  run(a, YEAR * 0.85);
  const b = restore(structuredClone(snapshot(a)));
  run(a, YEAR * 0.17);
  run(b, YEAR * 0.17);
  expect(b.cronaca.storie).toEqual(a.cronaca.storie);
  expect(b.cronaca.nessi).toEqual(a.cronaca.nessi);
  expect(b.cronaca.annate).toEqual(a.cronaca.annate);
  expect(a.cronaca.annate).toHaveLength(1);
  const testo = JSON.stringify(a.cronaca.annate);
  expect(testo).not.toMatch(/senza cicogne|senza rondini|undefined|NaN/);
  expect(JSON.stringify(a.cronaca.storie)).not.toMatch(/undefined|NaN/);
  for (const s of a.cronaca.storie) for (let i = 1; i < s.capitoli.length; i++) expect(s.capitoli[i].t).toBeGreaterThanOrEqual(s.capitoli[i - 1].t);
});
