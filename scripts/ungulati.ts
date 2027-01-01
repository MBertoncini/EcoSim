/** Come stanno caprioli, camosci, cinghiali e chi li caccia: node --experimental-strip-types scripts/ungulati.ts <mondo> [anni] */
import { VERT, type Beast } from '../src/sim/species.ts';
import { DT, World, YEAR } from '../src/sim/world.ts';
const [, , code = 'alfa', anni = '2'] = process.argv;
const w = new World(code, 1);
const chi: Beast[] = ['capriolo', 'camoscio', 'cinghiale', 'lupo', 'lepre', 'volpe'];
const morti: Record<string, Record<string, number>> = {};
const kill = w.kill.bind(w);
w.kill = (a, how) => {
  if (!a.dead && chi.includes(a.kind as Beast)) {
    const vecchio = how === 'fame' && a.age > a.maxAge * 0.9;
    const k = a.age < VERT[a.kind as Beast].wean ? 'piccoli' : vecchio ? 'vecchiaia' : how;
    (morti[a.kind] ??= {})[k] = (morti[a.kind][k] ?? 0) + 1;
  }
  kill(a, how);
};
const n = Math.round(YEAR / DT);
const inizio = performance.now();
for (let y = 0; y < Number(anni); y++) {
  const pop: Record<string, [number, number, number]> = {};
  let c = 0;
  for (let i = 0; i < n; i++) {
    w.step();
    if (i % 50) continue;
    c++;
    for (const k of chi) (pop[k] ??= [0, 0, Infinity]);
    const qui: Record<string, number> = {};
    for (const a of w.animals) if (pop[a.kind] && !a.dead) {
      pop[a.kind][0]++;
      pop[a.kind][1] += a.energy;
      qui[a.kind] = (qui[a.kind] ?? 0) + 1;
    }
    for (const k of chi) pop[k][2] = Math.min(pop[k][2], qui[k] ?? 0);
  }
  console.log(code, `a${y + 1}`, chi.map((k) => `${k} ${(pop[k][0] / c).toFixed(1)} (min ${pop[k][2]}, energia ${(pop[k][1] / Math.max(1, pop[k][0])).toFixed(2)})`).join(' | '));
}
console.log(code, 'morti', JSON.stringify(morti), 'mangiati', [...w.eaten].filter(([k]) => /capriolo|camoscio|cinghiale|lupo/.test(k)).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '), `| lotte ${w.fauna.lotta.lotte} scampati ${w.fauna.lotta.scampati} colpi ${w.fauna.lotta.contrattacchi} fughe ${w.paura.escapes} prese ${w.paura.catches} arrivi ${w.fauna.arrivals}+${w.fauna.outsiders} | ${((performance.now() - inizio) / (n * Number(anni))).toFixed(3)} ms/passo`);
