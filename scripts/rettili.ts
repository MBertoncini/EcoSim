/** Rana, lucertola, biscia e vipera contro il loro mondo: medie delle popolazioni, morti e costo di un passo.
 *  node --experimental-strip-types --no-warnings scripts/rettili.ts [codice] [anni] */
import { DT, World, YEAR } from '../src/sim/world.ts';
const [, , code = 'alfa', anni = '1'] = (globalThis as unknown as { process: { argv: string[] } }).process.argv;
const w = new World(code);
const CHI = ['rana', 'girino', 'lucertola', 'biscia', 'vipera', 'topo', 'cavalletta', 'formica', 'ragno', 'libellula', 'gerride', 'effimera', 'cicogna', 'corvo', 'riccio', 'volpe'] as const;
const NOI = new Set<string>(['rana', 'lucertola', 'biscia', 'vipera']);
const morti = new Map<string, number>();
const kill = w.kill.bind(w);
w.kill = (a, c) => {
  if (!a.dead && NOI.has(a.kind)) morti.set(`${a.kind}: ${c}`, (morti.get(`${a.kind}: ${c}`) ?? 0) + 1);
  return kill(a, c);
};
const stati = new Map<string, Map<string, number>>();
const passi = Math.round((Number(anni) * YEAR) / DT);
const inizio = performance.now();
let somma: number[] = CHI.map(() => 0);
let n = 0;
for (let i = 1; i <= passi; i++) {
  w.step();
  if (i % 50 === 0) {
    const c = w.counts() as unknown as Record<string, number>;
    CHI.forEach((k, j) => (somma[j] += c[k]));
    n++;
    for (const a of w.animals) if (NOI.has(a.kind) && !a.dead) {
      const m = stati.get(a.kind) ?? stati.set(a.kind, new Map()).get(a.kind)!;
      m.set(a.state, (m.get(a.state) ?? 0) + 1);
    }
  }
  if (i % Math.round(YEAR / DT / 4) === 0) {
    console.log(`${code} a${(w.time / YEAR).toFixed(2)} ${CHI.map((k, j) => `${k} ${(somma[j] / n).toFixed(0)}`).join(' ')} | ${((performance.now() - inizio) / i).toFixed(2)} ms/passo`);
    somma = CHI.map(() => 0);
    n = 0;
  }
}
console.log(`${code} morti ${[...morti].sort().map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`${code} arrivi ${w.rescues}+${w.fauna.arrivals}`);
for (const [k, m] of stati) {
  const tot = [...m.values()].reduce((p, q) => p + q, 0);
  console.log(`${code} ${k}: ${[...m].sort((p, q) => q[1] - p[1]).slice(0, 14).map(([s, v]) => `${s} ${((v / tot) * 100).toFixed(1)}%`).join(', ')}`);
}
