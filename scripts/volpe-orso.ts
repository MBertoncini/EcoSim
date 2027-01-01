/** Come stanno volpe, orso e chi vive con loro: `node --experimental-strip-types --no-warnings scripts/volpe-orso.ts <mondo> [anni] [edizione]`. */
import { DT, World, YEAR } from '../src/sim/world.ts';
const [, , code = 'alfa', anni = '2', ed = '1'] = process.argv;
const w = new World(code, Number(ed) as never);
const CHI = ['volpe', 'orso', 'lupo', 'lepre', 'topo', 'capriolo', 'cinghiale', 'marmotta', 'riccio', 'aquila'];
const morti: Record<string, Record<string, number>> = { volpe: {}, orso: {}, lupo: {} };
let seguiti = w.animals.filter((a) => a.kind in morti);
const inizio = performance.now();
for (let y = 0; y < Number(anni); y++) {
  const pop: Record<string, number> = {};
  const en: Record<string, number> = { volpe: 0, orso: 0, lupo: 0 };
  const fa: Record<string, Record<string, number>> = { volpe: {}, orso: {} };
  let c = 0;
  for (let i = 0; i < YEAR / DT; i++) {
    w.step();
    if (i % 10 === 0) {
      for (const a of seguiti) if (a.dead && a.state !== 'partito') morti[a.kind][a.state] = (morti[a.kind][a.state] ?? 0) + 1;
      seguiti = w.animals.filter((a) => a.kind in morti);
    }
    if (i % 20) continue;
    c++;
    for (const a of w.animals) {
      if (!CHI.includes(a.kind)) continue;
      pop[a.kind] = (pop[a.kind] ?? 0) + 1;
      if (a.kind in en) en[a.kind] += a.energy;
      const f = fa[a.kind];
      if (f) f[a.state] = (f[a.state] ?? 0) + 1;
    }
  }
  console.log(`${code} a${y + 1}`, CHI.map((k) => `${k} ${((pop[k] ?? 0) / c).toFixed(1)}`).join(' '), '| energia', Object.entries(en).map(([k, v]) => `${k} ${(v / (pop[k] || 1)).toFixed(2)}`).join(' '));
  if (y === Number(anni) - 1) for (const k in fa) console.log(' ', k, Object.entries(fa[k]).sort((p, q) => q[1] - p[1]).slice(0, 16).map(([s, n]) => `${s} ${((100 * n) / pop[k]).toFixed(1)}%`).join(', '));
}
console.log(code, 'morti', JSON.stringify(morti), 'arrivi', w.fauna.arrivals, 'ms/passo', ((performance.now() - inizio) / ((Number(anni) * YEAR) / DT)).toFixed(2));
