import { parentPort, workerData } from 'node:worker_threads';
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
