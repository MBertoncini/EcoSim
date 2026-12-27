/**
 * Quanto conta la memoria: npm run memoria -- [anni] [quanti prati]
 * Confronta il gene della memoria con quello neutro, che non fa nulla. Ogni prato gira nel suo thread.
 */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { VERT, type Beast } from '../src/sim/species.ts';
import { DT, World, YEAR } from '../src/sim/world.ts';

const KINDS = Object.keys(VERT) as Beast[];
type Riga = { n: number; mind: number; idle: number; wm: number; wi: number; change: [number, number] };
type Esito = { code: string; ms: number; rows: Record<string, Riga>; facts: Record<string, number>; fates: Record<string, Record<string, number>> };

if (!isMainThread) {
  const { code, years } = workerData as { code: string; years: number };
  const start = performance.now();
  const w = new World(code);
  const steps = Math.round((years * YEAR) / DT);
  for (let i = 0; i < steps; i++) w.step();
  const rows: Esito['rows'] = {};
  const fates: Esito['fates'] = {};
  for (const k of KINDS) {
    const [m, i] = [w.stirpe.payoff(k, 'mind'), w.stirpe.payoff(k, 'idle')];
    const list = w.stirpe.series.get(k) ?? [];
    const change = (t: 'mind' | 'idle'): number => (list.length ? list.at(-1)![t][0] - list[0][t][0] : 0);
    rows[k] = { n: m.n, mind: m.slope, idle: i.slope, wm: m.error ** -2, wi: i.error ** -2, change: [change('mind'), change('idle')] };
    fates[k] = {};
  }
  for (const k of w.stirpe.kin.values()) if (k.died >= 0 && k.kind in fates && k.died - k.born > VERT[k.kind as Beast].wean) fates[k.kind][k.fate] = (fates[k.kind][k.fate] ?? 0) + 1;
  const living = w.animals.filter((a) => a.kind in VERT);
  const { mente, fauna } = w;
  parentPort!.postMessage({
    code, ms: (performance.now() - start) / steps, rows, fates,
    facts: { scorteTrovate: mente.found, scortePerse: mente.lost, insegnati: mente.taught, duelli: fauna.duels, confini: fauna.clashes, veglie: fauna.vigils, saluti: fauna.greetings, arrivi: w.rescues + fauna.arrivals, alberi: w.trees.filter((t) => t.state === 'vivo').length, ricordi: living.reduce((s, a) => s + a.memory.length, 0) / living.length },
  } satisfies Esito);
} else {
  const years = Number(process.argv[2] ?? 3);
  const count = Number(process.argv[3] ?? 4);
  const codes = Array.from({ length: count }, (_, i) => `memoria-${i + 1}`);
  const out: Esito[] = [];
  const run = async (): Promise<void> => {
    for (let code = codes.shift(); code; code = codes.shift()) {
      const mine = code;
      const o = await new Promise<Esito>((ok, ko) => {
        const t = new Worker(new URL(import.meta.url), { workerData: { code: mine, years }, execArgv: ['--experimental-strip-types', '--no-warnings'] });
        t.once('message', ok);
        t.once('error', ko);
      });
      out.push(o);
      // Subito: se si interrompe la misura, ciò che è finito resta.
      console.log(o.code, `${o.ms.toFixed(2)} ms/passo`, Object.entries(o.facts).map(([k, v]) => `${k} ${v < 100 && v % 1 ? v.toFixed(1) : Math.round(v)}`).join(', '));
    }
  };
  await Promise.all(Array.from({ length: Math.min(count, Math.max(1, Math.floor(availableParallelism() / 2))) }, run));
  console.log('\nFigli in più per ogni 10% di gene (± errore), e cambiamento medio del gene:');
  for (const k of KINDS) {
    const list = out.map((o) => o.rows[k]).filter((r) => r.n >= 20);
    if (!list.length) continue;
    const pool = (v: 'mind' | 'idle', e: 'wm' | 'wi'): string => {
      const all = list.reduce((s, r) => s + r[e], 0);
      const mean = list.reduce((s, r) => s + r[v] * r[e], 0) / all;
      return `${mean >= 0 ? '+' : ''}${mean.toFixed(3)} ± ${Math.sqrt(1 / all).toFixed(3)}`;
    };
    const mean = (i: 0 | 1): string => `${((list.reduce((s, r) => s + r.change[i], 0) / list.length) * 100).toFixed(1)}%`;
    const fate: Record<string, number> = {};
    for (const o of out) for (const [f, n] of Object.entries(o.fates[k])) fate[f] = (fate[f] ?? 0) + n;
    console.log(`${k.padEnd(13)} n ${String(list.reduce((s, r) => s + r.n, 0)).padStart(5)}  memoria ${pool('mind', 'wm')} (${mean(0)})  neutro ${pool('idle', 'wi')} (${mean(1)})  ${Object.entries(fate).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, n]) => `${f} ${n}`).join(', ')}`);
  }
}
