import { VERT } from '../src/sim/species.ts';
import { SCALE, World, YEAR, DT, type Counts } from '../src/sim/world.ts';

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
  // Le soglie degli insetti sono quelle del primo prato, in proporzione alla superficie.
  if (minFlowers < 700) problems.push(`fiori scesi a ${minFlowers}`);
  const limits: Partial<Counts> = { fiori: 1000 * SCALE, farfalla: 90 * SCALE, coccinella: 110 * SCALE, ragno: 60 * SCALE, rana: 30 * SCALE, larva: 90 * SCALE, afidi: 5000 * SCALE, cinciallegra: 80, topo: 170, lepre: 95, riccio: 45, volpe: 18, allocco: 16, capriolo: 60, lupo: 14, orso: 12, corvo: 24, picchio: 34, rondine: 100, cicogna: 14, lucertola: 110, biscia: 45 };
  for (const [k, top] of Object.entries(limits) as [keyof Counts, number][]) if (max[k]! > top) problems.push(`${k} salito a ${max[k]}, limite ${Math.round(top)}`);
  for (const k of ['ape', 'farfalla', 'coccinella', 'formica', 'ragno', 'rana', 'afidi', ...Object.keys(VERT)]) {
    if (!lastYear.has(k)) problems.push(`${k} assente nell'ultimo anno`);
  }
  if (new Set(w.plants.map((p) => p.sp)).size < 6) problems.push('una specie di fiore è scomparsa');
  const woods = w.trees.filter((t) => t.state === 'vivo').length;
  if (woods < 90) problems.push(`restano ${woods} alberi`);
  if (w.rescues > 8) problems.push(`troppi arrivi da fuori: ${w.rescues}`);
  if (w.fauna.arrivals > 12) problems.push(`troppi vertebrati da fuori: ${w.fauna.arrivals}`);
  return problems;
}
