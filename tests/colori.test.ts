import { expect, test } from 'vitest';
import type { Beast } from '../src/sim/species.ts';
import { hueDist, World, type Animal } from '../src/sim/world.ts';
import { run } from './helpers.ts';

// In un anno una cincia prende una farfalla o due: contare le catture vere vorrebbe dire tirare a sorte.
// Qui la stessa scelta si ripete centinaia di volte, su prati in fiore e farfalle di ogni colore.
test('le cince prendono soprattutto le farfalle che stonano con i fiori', () => {
  const w = new World('gamma');
  run(w, 100);
  const cincia = w.animals.find((a) => a.kind === 'cinciallegra' && !a.dead) as Animal & { kind: Beast };
  const farfalle = w.animals.filter((a) => a.kind === 'farfalla' && !a.dead);
  // Solo loro: niente bruchi a distrarre, nessuno da cui scappare.
  w.animals = [cincia, ...farfalle];
  // Le farfalle si spostano a mano: l’indice dello spazio non le seguirebbe.
  w.around = (x, y, r, fn): void => {
    for (const a of w.animals) {
      const d = Math.hypot(a.x - x, a.y - y);
      if (!a.dead && d <= r) fn(a, d);
    }
  };
  const fiori = w.plants.filter((p) => p.bloom >= 0.4);
  const caccia = w.fauna as unknown as { hunt(a: Animal, provide: boolean): void };
  let prove = 0;
  let scelte = 0;
  let stona = 0;
  let media = 0;
  for (let i = 0; i < 500; i++) {
    const centro = w.rng.pick(fiori);
    const intorno = fiori.filter((p) => Math.hypot(p.x - centro.x, p.y - centro.y) < 30);
    // Otto farfalle posate sui fiori dello stesso prato, di colori a caso.
    const qui = farfalle.slice(0, 8);
    for (const b of farfalle) {
      const vicina = qui.includes(b);
      const posa = vicina ? w.rng.pick(intorno) : { x: 6, y: 6 };
      Object.assign(b, { x: posa.x, y: posa.y, px: posa.x, py: posa.y, z: 2, moving: false });
      b.genes.hue = w.rng.next();
    }
    Object.assign(cincia, { x: centro.x, y: centro.y, z: 4, target: 0, timer: 0, state: 'esplora' });

    const quanto = (b: Animal): number => {
      const h = w.localHue(b.x, b.y);
      return h < 0 ? -1 : hueDist(h, b.genes.hue);
    };
    const tutte = qui.map(quanto);
    if (tutte.some((v) => v < 0)) continue;
    prove++;
    // Ogni prova è una cincia affamata con la testa libera: le prede a cui ha rinunciato prima non contano.
    w.time += 10;
    cincia.cervello = null;
    cincia.energy = 0.5;
    for (let t = 0; t < 8 && !cincia.target; t++) {
      w.tick++;
      cincia.timer = 0;
      caccia.hunt(cincia, false);
    }
    const presa = w.animal(cincia.target);
    if (!presa) continue;
    scelte++;
    stona += quanto(presa);
    media += tutte.reduce((p, q) => p + q, 0) / tutte.length;
  }
  console.log(`prove ${prove}, scelte ${scelte}, stonano ${(stona / scelte).toFixed(2)} contro ${(media / scelte).toFixed(2)}`);
  expect(scelte).toBeGreaterThan(100);
  // A caso sarebbe pari; qui deve pesare davvero.
  expect(stona / scelte).toBeGreaterThan((media / scelte) * 1.15);
}, 300000);
