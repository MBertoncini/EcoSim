/** Quanto cacciano e quanto prendono aquile e allocchi: node --experimental-strip-types --no-warnings scripts/rapaci.ts <mondo> [anni] */
import { World, DT, YEAR } from '../src/sim/world.ts';
import type { Animal } from '../src/sim/world.ts';
const [, , code = 'alfa', anni = '2'] = process.argv;
const w = new World(code);
const CHI = ['aquila', 'allocco'] as const;
const eat = w.eat.bind(w);
const prese: Record<string, number> = {};
w.eat = ((k: never, b: Animal, a: never) => {
  if ((CHI as readonly string[]).includes(k)) { const n = `${k}>${b.kind}`; prese[n] = (prese[n] ?? 0) + 1; }
  return (eat as (...x: unknown[]) => unknown)(k, b, a);
}) as typeof w.eat;
const conta = { aquila: { tentate: 0, mancate: 0 }, allocco: { tentate: 0, mancate: 0 } };
const ultimo = new Map<number, string>();
const vivi = new Map<number, { k: string; e: number; eta: number }>();
const morti: Record<string, number> = {};
const nomi: Record<string, number> = {};
const righe: string[] = [];
const PIOMBA = /scende in picchiata|piomba in silenzio/;
let ms = 0;
for (let y = 0; y < Number(anni); y++) {
  const pop: Record<string, number> = {};
  const en: Record<string, number> = {};
  let c = 0;
  for (let i = 0; i < YEAR / DT; i++) {
    const t0 = performance.now();
    w.step();
    ms += performance.now() - t0;
    for (const a of w.animals) {
      const k = a.kind as (typeof CHI)[number];
      if (k !== 'aquila' && k !== 'allocco') continue;
      const p = ultimo.get(a.id) ?? '';
      if (p !== a.state) {
        if (PIOMBA.test(a.state) && !PIOMBA.test(p)) conta[k].tentate++;
        if (a.state === 'manca la preda') conta[k].mancate++;
        ultimo.set(a.id, a.state);
      }
      const s = a.cervello?.scelta?.nome;
      if (s && a.target) nomi[`${k}: ${s}`] = (nomi[`${k}: ${s}`] ?? 0) + 1;
    }
    if (i % 20) continue;
    c++;
    const ora = new Set<number>();
    for (const a of w.animals) {
      if (['aquila', 'allocco', 'topo', 'marmotta', 'lepre', 'lupo', 'camoscio', 'scoiattolo'].includes(a.kind)) pop[a.kind] = (pop[a.kind] ?? 0) + 1;
      if (a.kind !== 'aquila' && a.kind !== 'allocco') continue;
      en[a.kind] = (en[a.kind] ?? 0) + a.energy;
      ora.add(a.id);
      vivi.set(a.id, { k: a.kind, e: a.energy, eta: a.age / a.maxAge });
    }
    for (const [id, v] of vivi) if (!ora.has(id)) { vivi.delete(id); const m = `${v.k} ${v.e < 0.08 && v.eta < 0.95 ? 'fame' : 'altro'}`; morti[m] = (morti[m] ?? 0) + 1; }
  }
  righe.push(`a${y + 1} ` + Object.entries(pop).map(([k, v]) => `${k} ${(v / c).toFixed(1)}`).join(' ') + ` | energia aquila ${(en.aquila / pop.aquila).toFixed(2)} allocco ${(en.allocco / pop.allocco).toFixed(2)}`);
}
console.log(code, righe.join('\n  '), '\n  prese', JSON.stringify(prese), '\n  tuffi', JSON.stringify(conta), '\n  morti', JSON.stringify(morti), `arrivi ${w.fauna.arrivals}`, '\n  scelte (s)', JSON.stringify(Object.fromEntries(Object.entries(nomi).map(([k, v]) => [k, Math.round(v * DT)]))), `\n  ${(ms / (Number(anni) * YEAR / DT)).toFixed(3)} ms/passo`);
