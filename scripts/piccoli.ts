/** Come vanno topi, ricci, scoiattoli, marmotte e pipistrelli, e chi li mangia: node --experimental-strip-types --no-warnings scripts/piccoli.ts <mondo> [anni] */
import { World, DT, YEAR } from '../src/sim/world.ts';
import type { Animal } from '../src/sim/world.ts';

const [, , code = 'alfa', anni = '2'] = process.argv;
const CHI = ['topo', 'riccio', 'scoiattolo', 'marmotta', 'pipistrello'];
const ALTRI = ['volpe', 'allocco', 'vipera', 'biscia', 'aquila', 'lupo', 'lepre'];
const w = new World(code);
const prese: Record<string, number> = {};
const morti: Record<string, number> = {};
const eat = w.eat.bind(w);
w.eat = ((k: never, b: Animal, a: never) => {
  if (CHI.includes(b.kind) || (k as string) === 'pipistrello') prese[`${k}>${b.kind}`] = (prese[`${k}>${b.kind}`] ?? 0) + 1;
  return (eat as (...x: unknown[]) => unknown)(k, b, a);
}) as typeof w.eat;
const kill = w.kill.bind(w);
w.kill = ((a: Animal, why: never) => {
  if (CHI.includes(a.kind) && !a.dead) morti[`${a.kind} ${why}`] = (morti[`${a.kind} ${why}`] ?? 0) + 1;
  return (kill as (...x: unknown[]) => unknown)(a, why);
}) as typeof w.kill;
const scelte: Record<string, number> = {};
const prima = new Map<number, string>();
let ms = 0;
for (let y = 0; y < Number(anni); y++) {
  const pop: Record<string, number> = {};
  const en: Record<string, number> = {};
  let c = 0;
  for (let i = 0; i < YEAR / DT; i++) {
    const t = performance.now();
    w.step();
    ms += performance.now() - t;
    if (i % 10) continue;
    for (const a of w.animals) {
      if (!CHI.includes(a.kind)) continue;
      const s = a.cervello?.scelta?.nome ?? '';
      if (s && s !== prima.get(a.id)) scelte[`${a.kind}: ${s}`] = (scelte[`${a.kind}: ${s}`] ?? 0) + 1;
      prima.set(a.id, s);
    }
    if (i % 50) continue;
    c++;
    for (const a of w.animals) {
      if (!CHI.includes(a.kind) && !ALTRI.includes(a.kind)) continue;
      pop[a.kind] = (pop[a.kind] ?? 0) + 1;
      en[a.kind] = (en[a.kind] ?? 0) + a.energy;
    }
  }
  console.log(`${code} a${y + 1} ` + [...CHI, ...ALTRI].map((k) => `${k} ${((pop[k] ?? 0) / c).toFixed(1)} (${((en[k] ?? 0) / (pop[k] || 1)).toFixed(2)})`).join(' '));
}
const righe = (o: Record<string, number>): string => Object.entries(o).sort((p, q) => q[1] - p[1]).map(([k, n]) => `${k} ${n}`).join(', ');
console.log('  prese', righe(prese), '\n  morti', righe(morti), '\n  scelte', righe(scelte), `\n  arrivi ${w.fauna.arrivals}+${w.fauna.outsiders} | ${(ms / ((Number(anni) * YEAR) / DT)).toFixed(3)} ms/passo`);
