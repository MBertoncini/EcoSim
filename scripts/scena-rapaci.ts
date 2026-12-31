/**
 * Rapaci messi alla prova, tutto in un prato piccolo: finisce in meno di un minuto.
 * node --experimental-strip-types --no-warnings scripts/scena-rapaci.ts tutte
 * node --experimental-strip-types --no-warnings scripts/scena-rapaci.ts una '{"kind":"aquila","preda":"marmotta","d":120,"z":30,"tana":14}'
 */
import { World, DT, H, W, dist } from '../src/sim/world.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
interface Prova { kind: 'aquila' | 'allocco'; preda: Beast; d: number; z?: number; tana?: number; fame?: number; seme?: number; secondi?: number; verbo?: boolean; pioggia?: number; folto?: boolean; provviste?: boolean }
const w: any = new World('vista', 1);
const nascita = w.rng;
export function scena(o: Prova): { presa: boolean; t: number; esito: string; nomi: string[]; tuffi: number } {
  w.rng = nascita;
  for (let i = 0; i < (o.seme ?? 0) * 7 + 3; i++) w.rng.next();
  const notte = o.kind === 'allocco';
  w.time = 60 * (notte ? 0.76 : 0.34) + 120;
  Object.assign(w, { nebbia: 0, corpses: [], plants: [] });
  w.paura.grass.fill(0.5);
  // Un pascolo aperto e non troppo ripido, o il bordo di un bosco per chi parte da un ramo.
  let [x, y, top] = [0, 0, -Infinity];
  for (let i = 0; i < 700; i++) {
    const [u, v] = [w.rng.range(170, W - 170), w.rng.range(120, H - 120)];
    if (w.isWater(u, v) || !w.firm(u, v)) continue;
    const s = (o.folto || notte ? 1 - Math.abs(w.shade[w.cell(u, v)] - (o.folto ? 0.8 : 0.3)) : 1 - w.shade[w.cell(u, v)] - w.frutti.brush[w.cell(u, v)]) - 0.6 * w.steep(u, v) + w.rng.range(0, 0.25);
    if (s > top) [x, y, top] = [u, v, s];
  }
  const a = w.fauna.arrive(o.kind, true);
  const p = w.fauna.arrive(o.preda, false);
  const h = w.rng.range(0, 6.28);
  Object.assign(p, { x, y, z: 0, energy: 0.5, thirst: 0, breath: 1, age: VERT[o.preda].adult + 60, errand: null, ill: null, state: 'esplora', vel: 0 });
  const den = w.fauna.den(p.home);
  if (den && o.tana) Object.assign(den, { x: x + Math.cos(h + 2) * o.tana, y: y + Math.sin(h + 2) * o.tana });
  Object.assign(a, { x: x + Math.cos(h) * o.d, y: y + Math.sin(h) * o.d, z: o.z ?? 20, dir: h + Math.PI, vel: 12, energy: 1 - (o.fame ?? 0.55), thirst: 0, breath: 1, age: 900, errand: null, ill: null, perch: 0, state: 'esplora', target: 0, timer: 0, sire: null });
  if (notte) {
    let t: any;
    w.trees.forEach((q: any) => { if (w.sturdy(q) && (!t || Math.abs(dist(q.x - x, q.y - y) - o.d) < Math.abs(dist(t.x - x, t.y - y) - o.d))) t = q; });
    Object.assign(a, { x: t.x + 2, y: t.y + 1.2, z: 20 * t.s, perch: t.id, moving: false, vel: 0 });
  }
  w.animals = [a, p];
  w.fauna.census();
  const nomi = new Set<string>();
  let [tuffi, prima, detto, t] = [0, '', '', 0];
  for (; t < (o.secondi ?? 26) / DT; t++) {
    w.light = notte ? 0 : 1;
    w.rain = o.pioggia ?? 0;
    w.step();
    const c = a.cervello;
    if (c?.scelta) nomi.add(c.scelta.nome);
    if (/picchiata|piomba/.test(a.state) && !/picchiata|piomba/.test(prima)) tuffi++;
    prima = a.state;
    if (o.verbo) {
      const s = `${a.state} | ${c?.scelta?.nome ?? '-'}`;
      const tr = c?.traccia;
      if (s !== detto || t % 10 === 0) console.log((t * DT).toFixed(1).padStart(5), `en ${a.energy.toFixed(3)} z ${a.z.toFixed(0)} v ${a.vel.toFixed(0)} d ${dist(p.x - a.x, p.y - a.y).toFixed(0)}`, tr ? `crede ${dist(tr.x - p.x, tr.y - p.y).toFixed(1)} lontano${tr.raggio ? ` ±${tr.raggio.toFixed(1)}` : ''}` : '', `[${p.state}]`, s, '||', (c?.idee ?? []).map((i: any) => `${i.nome} ${i.vale.toFixed(3)}/${i.riesce.toFixed(2)}`).join('; '));
      detto = s;
    }
    if (p.dead) break;
  }
  return { presa: p.dead && p.killer === o.kind, t: +(t * DT).toFixed(1), esito: a.state, nomi: [...nomi], tuffi };
}
if (process.argv[2] === 'una') console.log(scena({ verbo: true, ...JSON.parse(process.argv[3]) }));
if (process.argv[2] === 'tutte') {
  const N = Number(process.argv[3] ?? 10);
  const M = { kind: 'aquila', preda: 'marmotta' } as const;
  const T = { kind: 'allocco', preda: 'topo' } as const;
  const casi: Prova[] = [{ ...M, d: 120, z: 30, tana: 25 }, { ...M, d: 120, z: 30, tana: 5 }, { ...M, d: 60, z: 6, tana: 20 }, { ...M, d: 120, z: 30, tana: 25, fame: 0.1 }, { ...M, preda: 'lepre', d: 120, z: 30 }, { ...M, preda: 'lepre', d: 90, z: 30, folto: true }, { ...M, preda: 'scoiattolo', d: 80, z: 30 },
    { ...T, d: 14 }, { ...T, d: 35 }, { ...T, d: 35, fame: 0.2 }, { ...T, d: 35, pioggia: 2 }];
  for (const c of casi.filter((o) => !process.argv[4] || o.kind === process.argv[4])) {
    const r = [...Array(N)].map((_, i) => scena({ ...c, seme: i }));
    const nomi: Record<string, number> = {};
    for (const q of r) for (const n of q.nomi) nomi[n] = (nomi[n] ?? 0) + 1;
    console.log(JSON.stringify(c), `prese ${r.filter((q) => q.presa).length}/${N} tuffi ${r.reduce((s, q) => s + q.tuffi, 0)} tempi ${r.map((q) => q.t).join(' ')} |`, Object.entries(nomi).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  }
}
