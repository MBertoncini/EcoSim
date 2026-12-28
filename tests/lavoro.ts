import { parentPort, workerData } from 'node:worker_threads';
import { VERT, type Beast } from '../src/sim/species.ts';
import { DT, World, YEAR } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** Le misure su un mondo intero, una per thread: vedi `misura` in helpers.ts. */
const jobs = {
  calabrone(code: string) {
    const a = new World(code);
    const b = new World(code);
    let bees = 0;
    let hunted = 0;
    run(a, 60);
    run(b, 60);
    b.release('vespa', b.nests[0].x, b.nests[0].y);
    run(a, 200, () => (bees += a.nests[0].workers));
    run(b, 200, () => (hunted += b.nests[0].workers));
    run(b, YEAR / 2);
    return { bees, hunted, left: b.count('vespa') };
  },
  colori(code: string) {
    const w = new World(code);
    run(w, 2 * YEAR);
    const { eaten, alive, n } = w.stirpe.mismatch;
    return { eaten: eaten / n, alive: alive / n };
  },
  lungo(code: string): string[] {
    const w = new World(code);
    const guai: string[] = [];
    const anni: Record<string, number[]> = {};
    for (let anno = 0; anno < 12; anno++) {
      // La media dell'anno: a fine inverno molti sono pochi, e i migratori sono altrove.
      const somma: Record<string, number> = {};
      let n = 0;
      run(w, YEAR, (c) => {
        n++;
        for (const k of Object.keys(VERT)) somma[k] = (somma[k] ?? 0) + c[k as Beast];
        for (const a of w.fauna.away) somma[a.kind]++;
      });
      for (const k in somma) (anni[k] ??= []).push(somma[k] / n);
    }
    const media = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
    for (const [k, l] of Object.entries(anni)) {
      const [prima, dopo] = [media(l.slice(1, 4)), media(l.slice(-3))];
      if (Math.min(...l) < 1) guai.push(`${code}: ${k} assente (${l.map((v) => v.toFixed(0)).join(' ')})`);
      else if (dopo < prima * 0.3) guai.push(`${code}: ${k} in declino (${l.map((v) => v.toFixed(0)).join(' ')})`);
    }
    // Chi arriva da fuori è un aiuto, non un respiratore.
    if (w.fauna.arrivals > 12 || w.fauna.outsiders > 12 * 9) guai.push(`${code}: troppi arrivi, ${w.fauna.arrivals} + ${w.fauna.outsiders}`);
    return guai;
  },
  transumanza(code: string) {
    const w = new World(code);
    const r = { up: 0, summer: 0, down: 0, winter: 0 };
    for (let i = 1; i <= (YEAR * 2) / DT; i++) {
      w.step();
      if (i % 100) continue;
      const p = w.yearPhase;
      const high = w.animals.filter((a) => a.kind === 'capriolo' && w.terra.height[w.cell(a.x, a.y)] > 0.18).length;
      const all = w.count('capriolo');
      if (p > 0.38 && p < 0.55) (r.up += high), (r.summer += all);
      if (p > 0.8) (r.down += high), (r.winter += all);
    }
    return r;
  },
};
export type Jobs = typeof jobs;

const { job, code } = workerData as { job: keyof Jobs; code: string };
parentPort!.postMessage(jobs[job](code));
