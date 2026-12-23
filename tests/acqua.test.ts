import { describe, expect, test } from 'vitest';
import { SPRING, TORRENT } from '../src/sim/acqua.ts';
import { DT, World, YEAR } from '../src/sim/world.ts';
import { run } from './helpers.ts';

const POLJE = 6;
/** Tiene il prato all'asciutto per tutti i secondi indicati. */
const parch = (w: World, seconds: number): void => {
  for (let i = 0; i < seconds / DT; i++) {
    w.drought = 50;
    w.rain = 0;
    w.step();
  }
};

describe('acqua e carsismo', () => {
  test('ogni prato ha lago, torrenti e grotte al loro posto', () => {
    for (const code of ['uno', 'due', 'tre', 'quattro']) {
      const w = new World(code);
      const { stream, sites, fords } = w.acqua;
      expect(new Set(sites.map((s) => s.kind))).toEqual(new Set(['sorgente', 'inghiottitoio', 'risorgiva', 'grotta']));
      expect(sites.every((s) => w.inside(s.x, s.y))).toBe(true);
      expect(new Set(fords.map((f) => f.run)).size).toBe(3);
      for (const f of fords) expect(stream[w.cell(f.x, f.y)], `alveo interrotto in «${code}»`).toBeLessThan(0);
      // Nessuno mette casa o radici nell'acqua.
      for (const t of w.trees) expect(w.isWater(t.x, t.y)).toBe(false);
      for (const n of w.nests) expect(w.isWater(n.x, n.y)).toBe(false);
      for (const d of w.fauna.dens) expect(w.isWater(d.x, d.y)).toBe(false);
    }
  });

  test('nella siccità il torrente cala, la risorgiva resiste e il lago temporaneo si svuota', () => {
    const w = new World('falda');
    expect(w.levels[POLJE]).toBeGreaterThan(0.5);
    parch(w, 130);
    expect(w.flows[TORRENT]).toBeLessThan(0.2);
    expect(w.flows[SPRING]).toBeGreaterThan(w.flows[TORRENT] * 2);
    expect(w.levels[POLJE]).toBeLessThan(0.1);
    const p = w.ponds[POLJE];
    expect(w.isWater(p.x, p.y)).toBe(false);

    // Poi, prima che arrivi il gelo, piove a lungo: la falda si riempie e il lago ritorna, sommergendo i fiori nati sul fondo.
    w.drought = 0;
    for (let i = 0; i < 100 / DT; i++) {
      w.rain = 5;
      w.step();
    }
    expect(w.flows[TORRENT]).toBeGreaterThan(1);
    expect(w.levels[POLJE]).toBeGreaterThan(0.8);
    expect(w.isWater(p.x, p.y)).toBe(true);
    const drowned = w.plants.filter((o) => o.sp !== 4 && w.basin(o.x, o.y).index === POLJE && w.basin(o.x, o.y).d < 0.7);
    // Un fiore sommerso annega in una trentina di secondi: gli ultimi raggiunti dall'acqua possono essere ancora lì, ma stanno morendo.
    expect(drowned.length).toBeLessThan(4);
    expect(drowned.every((o) => o.health < 0.9)).toBe(true);
  });

  test('in piena il capriolo guada, la lepre aspetta', () => {
    const cross = (kind: 'capriolo' | 'lepre', flow: number): boolean => {
      const w = new World('guado');
      w.flows[TORRENT] = flow;
      w.brims[TORRENT] = (flow - 1) * 2;
      // Un tratto lontano dagli stagni, da attraversare ad angolo retto.
      const f = w.acqua.fords.find((o) => o.run === TORRENT && w.basin(o.x, o.y).d > 1.8 && w.inside(o.x, o.y, 60))!;
      const k = w.cell(f.x, f.y);
      const [nx, ny] = [-w.acqua.fy[k], w.acqua.fx[k]];
      const a = w.addAnimal(kind, f.x + nx * 9, f.y + ny * 9, w.freshGenes());
      for (let i = 0; i < 300; i++) w.go(a, f.x - nx * 9, f.y - ny * 9, 0, 5);
      return (a.x - f.x) * nx + (a.y - f.y) * ny < -5;
    };
    expect(cross('capriolo', 1.7)).toBe(true);
    expect(cross('lepre', 1.7)).toBe(false);
    expect(cross('lepre', 0.8)).toBe(true);
  });

  test('i grandi mammiferi trovano da bere', () => {
    const w = new World('sete');
    let drinks = 0;
    let dry = 0;
    let all = 0;
    for (let i = 0; i < (YEAR * 0.7) / DT; i++) {
      w.step();
      if (i % 20) continue;
      for (const a of w.animals) {
        if (a.kind !== 'capriolo' && a.kind !== 'lupo' && a.kind !== 'volpe') continue;
        all++;
        if (a.state === 'beve') drinks++;
        if (a.thirst > 1.2) dry++;
      }
    }
    expect(drinks).toBeGreaterThan(20);
    expect(dry / all).toBeLessThan(0.12);
  });

  test('la falda resta nei limiti e il lago temporaneo va e viene negli anni', () => {
    const w = new World('polje');
    let full = 0;
    let empty = 0;
    run(w, YEAR * 3, () => {
      expect(w.aquifer).toBeGreaterThanOrEqual(0);
      expect(w.aquifer).toBeLessThanOrEqual(1);
      for (const l of w.levels) expect(l).toBeLessThan(1.1);
      if (w.levels[POLJE] > 0.7) full++;
      if (w.levels[POLJE] < 0.3) empty++;
    });
    expect(full).toBeGreaterThan(8);
    expect(empty).toBeGreaterThan(8);
  });
});
