import { World, YEAR, DT, type Counts } from '../src/sim/world.ts';

export function run(w: World, seconds: number, every?: (c: Counts) => void): void {
  const n = Math.round(seconds / DT);
  for (let i = 1; i <= n; i++) {
    w.step();
    if (every && i % 100 === 0) every(w.counts());
  }
}

/** Quattro anni di vita: niente esplosioni, niente deserto, tutte le specie si rivedono. */
export function checkBalance(code: string): string[] {
  const w = new World(code);
  const problems: string[] = [];
  const max: Partial<Counts> = {};
  let minFlowers = Infinity;
  const lastYear = new Set<string>();
  const total = 4 * YEAR;
  run(w, total, (c) => {
    for (const k of Object.keys(c) as (keyof Counts)[]) {
      max[k] = Math.max(max[k] ?? 0, c[k]);
      if (c[k] > 0 && w.time > total - YEAR) lastYear.add(k);
    }
    minFlowers = Math.min(minFlowers, c.fiori);
  });
  if (minFlowers < 120) problems.push(`fiori scesi a ${minFlowers}`);
  if (max.fiori! > 1000) problems.push(`fiori saliti a ${max.fiori}`);
  if (max.farfalla! > 90) problems.push(`farfalle salite a ${max.farfalla}`);
  if (max.coccinella! > 110) problems.push(`coccinelle salite a ${max.coccinella}`);
  if (max.ragno! > 60) problems.push(`ragni saliti a ${max.ragno}`);
  if (max.afidi! > 5000) problems.push(`afidi saliti a ${max.afidi}`);
  for (const k of ['ape', 'farfalla', 'coccinella', 'formica', 'ragno', 'afidi']) {
    if (!lastYear.has(k)) problems.push(`${k} assente nell'ultimo anno`);
  }
  if (new Set(w.plants.map((p) => p.sp)).size < 6) problems.push('una specie di fiore è scomparsa');
  if (w.rescues > 8) problems.push(`troppi arrivi da fuori: ${w.rescues}`);
  return problems;
}
