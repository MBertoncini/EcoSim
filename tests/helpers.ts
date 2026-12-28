import { Worker } from 'node:worker_threads';
import { VERT } from '../src/sim/species.ts';
import { World, YEAR, DT, type Counts } from '../src/sim/world.ts';
import type { Jobs } from './lavoro.ts';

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
  let ladybugs = 0;
  const lastYear = new Set<string>();
  const total = 4 * YEAR;
  run(w, total, (c) => {
    for (const k of Object.keys(c) as (keyof Counts)[]) {
      max[k] = Math.max(max[k] ?? 0, c[k]);
      if (c[k] > 0 && w.time > total - YEAR) lastYear.add(k);
    }
    if (w.time > total - YEAR) ladybugs = Math.max(ladybugs, c.coccinella);
    minFlowers = Math.min(minFlowers, c.fiori);
  });
  // Un calo lento non si vede dall'assenza: le coccinelle si spegnevano un po' ogni anno.
  console.log(`${code}: coccinelle ${ladybugs}, arrivi ${w.rescues}+${w.fauna.arrivals}`);
  if (ladybugs < 40) problems.push(`coccinelle ridotte a ${ladybugs}`);
  if (minFlowers < 4000) problems.push(`fiori scesi a ${minFlowers}`);
  // I vertebrati hanno spazio per metà in più rispetto alla prima mappa, anche se la terra è quasi sette volte tanta: vedi `cap` in fauna.ts.
  const limits: Partial<Counts> = { fiori: 20000, farfalla: 1800, coccinella: 1400, ragno: 600, rana: 280, larva: 1700, afidi: 46000, cinciallegra: 190, topo: 600, lepre: 190, riccio: 90, volpe: 40, allocco: 34, capriolo: 110, lupo: 26, orso: 20, corvo: 50, picchio: 80, rondine: 220, cicogna: 28, lucertola: 250, biscia: 95, scardola: 520, trota: 170, luccio: 40, ninfa: 260, libellula: 160, larvetta: 900, effimera: 420, gerride: 280, cavalletta: 1000, pipistrello: 195, camoscio: 70, marmotta: 160, aquila: 18, gruccione: 120, vipera: 65, scoiattolo: 140, cinghiale: 45, pettirosso: 150, cuculo: 30 };
  // I tetti sono misurati sul clima inventato: dove gli inverni sono tiepidi gli insetti arrivano più in alto.
  const room = w.clima ? 1.3 : 1;
  for (const [k, top] of Object.entries(limits) as [keyof Counts, number][]) if (max[k]! > top * room) problems.push(`${k} salito a ${max[k]}, limite ${Math.round(top * room)}`);
  for (const k of ['ape', 'farfalla', 'coccinella', 'formica', 'ragno', 'rana', 'afidi', 'scardola', 'trota', 'luccio', 'libellula', 'effimera', 'gerride', 'cavalletta', ...Object.keys(VERT)]) {
    if (!lastYear.has(k)) problems.push(`${k} assente nell'ultimo anno`);
  }
  if (new Set(w.plants.map((p) => p.sp)).size < 8) problems.push('una specie di fiore è scomparsa');
  const woods = w.trees.filter((t) => t.state === 'vivo').length;
  if (woods < 400) problems.push(`restano ${woods} alberi`);
  if (w.rescues > 8) problems.push(`troppi arrivi da fuori: ${w.rescues}`);
  if (w.fauna.arrivals > 12) problems.push(`troppi vertebrati da fuori: ${w.fauna.arrivals}`);
  return problems;
}

/** La stessa misura su più mondi, ognuno nel suo thread. */
export function misura<K extends keyof Jobs>(job: K, codes: string[]): Promise<ReturnType<Jobs[K]>[]> {
  return Promise.all(
    codes.map(
      (code) =>
        new Promise<ReturnType<Jobs[K]>>((ok, ko) => {
          const t = new Worker(new URL('./lavoro.ts', import.meta.url), { workerData: { job, code }, execArgv: ['--experimental-strip-types', '--no-warnings'] });
          t.once('message', ok);
          t.once('error', ko);
          t.once('exit', (n) => ko(new Error(`thread «${code}» finito senza risposta (${n})`)));
        }),
    ),
  );
}
