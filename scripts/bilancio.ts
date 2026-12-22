/** Bilancio delle popolazioni senza grafica: npm run bilancio -- [anni] [codice...] */
import { World, YEAR, DT } from '../src/sim/world.ts';

const years = Number(process.argv[2] ?? 3);
const codes = process.argv.slice(3);
if (!codes.length) codes.push('alfa');

for (const code of codes) {
  const w = new World(code);
  const start = performance.now();
  console.log(`\n== ${code}`);
  let worst = 0;
  const steps = Math.round((years * YEAR) / DT);
  for (let i = 1; i <= steps; i++) {
    const t = performance.now();
    w.step();
    worst = Math.max(worst, performance.now() - t);
    if (i % Math.round(YEAR / DT / 8) === 0) {
      const c = w.counts();
      console.log(
        `a${(w.time / YEAR).toFixed(2)} fio ${c.fiori} fior ${w.plants.filter((p) => p.bloom > 0.5).length} afi ${c.afidi} api ${c.ape}/${w.nests.filter((n) => n.type === 'alveare').map((n) => n.food.toFixed(0))} bru ${c.bruco} cri ${c.crisalide} far ${c.farfalla} coc ${c.coccinella} for ${c.formica} rag ${c.ragno} T${w.temp.toFixed(0)}`,
      );
    }
  }
  const gen = Math.max(0, ...w.animals.filter((a) => a.kind === 'farfalla' || a.kind === 'bruco' || a.kind === 'crisalide').map((a) => a.gen));
  const sp = [0, 0, 0, 0, 0, 0];
  for (const p of w.plants) sp[p.sp]++;
  console.log(`arrivi ${w.rescues} nascite ${w.births} gen.farfalle ${gen} specie ${sp} | ${((performance.now() - start) / steps).toFixed(3)} ms/passo, max ${worst.toFixed(1)}`);
}
