/** Cosa fanno, mangiano e decidono gli uccelli piccoli: node --experimental-strip-types --no-warnings scripts/uccelletti.ts <mondo> [anni] [scala] */
import { World, DT, YEAR } from '../src/sim/world.ts';
import type { Animal } from '../src/sim/world.ts';
const [, , code = 'alfa', anni = '1', scala] = process.argv;
const CHI = ['cinciallegra', 'pettirosso', 'rondine', 'cuculo', 'gruccione'];
type Conto = Record<string, number>;
const w = scala ? new World(code, Number(scala)) : new World(code);
const prese: Conto = {};
const eat = w.eat.bind(w);
w.eat = ((k: string, b: Animal, a: never) => {
  if (CHI.includes(k)) prese[`${k}>${b.kind}`] = (prese[`${k}>${b.kind}`] ?? 0) + 1;
  return (eat as (...x: unknown[]) => unknown)(k, b, a);
}) as typeof w.eat;
const su = (o: Conto, k: string, n = 1): void => void (o[k] = (o[k] ?? 0) + n);
const cento = (o: Conto, k: string): string => {
  const di = Object.entries(o).filter(([n]) => n.startsWith(`${k}|`));
  const tot = di.reduce((s, [, n]) => s + n, 0) || 1;
  return di.sort((p, q) => q[1] - p[1]).slice(0, 14).map(([n, v]) => `${n.split('|')[1]} ${((100 * v) / tot).toFixed(1)}`).join(', ');
};
const [stati, scelte]: [Conto, Conto] = [{}, {}];
const passi = Math.round((Number(anni) * YEAR) / DT);
let [pop, piccoli, en, c]: [Conto, Conto, Conto, number] = [{}, {}, {}, 0];
let cpu = 0;
for (let i = 1; i <= passi; i++) {
  const t = process.cpuUsage();
  w.step();
  const d = process.cpuUsage(t);
  cpu += (d.user + d.system) / 1000;
  if (i % 10 === 0) {
    c++;
    for (const a of w.animals) {
      if (!CHI.includes(a.kind) || a.dead) continue;
      if (a.age < a.maxAge * 0.06) su(piccoli, a.kind);
      su(pop, a.kind);
      su(en, a.kind, a.energy);
      if (w.light > 0.3) su(stati, `${a.kind}|${a.state}`);
      const s = a.cervello?.scelta?.nome;
      if (s && w.light > 0.3) su(scelte, `${a.kind}|${s}`);
    }
  }
  if (i % Math.round(YEAR / DT / 4) === 0) {
    console.log(`${code} a${(w.time / YEAR).toFixed(2)}`, CHI.map((k) => `${k} ${((pop[k] ?? 0) / c).toFixed(1)} (e ${((en[k] ?? 0) / (pop[k] || 1)).toFixed(2)})`).join('  '), JSON.stringify(w.fauna.cuckoo), `${(cpu / i).toFixed(2)} ms di processore/passo`);
    [pop, piccoli, en, c] = [{}, {}, {}, 0];
  }
}
for (const k of CHI) console.log(`\n${k}\n  stati: ${cento(stati, k)}\n  scelte: ${cento(scelte, k)}\n  prese: ${Object.entries(prese).filter(([n]) => n.startsWith(k)).map(([n, v]) => `${n.split('>')[1]} ${v}`).join(', ')}`);
