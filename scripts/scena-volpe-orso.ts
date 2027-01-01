/** Una volpe e un topo, o un orso e i lupi, da soli su un prato: per guardare cosa scelgono. `... scripts/scena-volpe-orso.ts topo|carcassa|cuccioli|lupo [quanti] [seme]` */
import { DT, World, dist, type Animal } from '../src/sim/world.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
type Fauna = { arrive: (k: Beast, f: boolean) => Animal };
export function prato(chi: [Beast, number, number, Partial<Animal>?][], seme = 0): { w: World; a: Animal[]; x: number; y: number } {
  const w = new World('vista', 1);
  for (let i = 0; i < seme * 7; i++) w.rng.next();
  let [x, y, meno] = [500, 400, Infinity];
  for (let v = 90; v < 700; v += 14) for (let u = 90; u < 1050; u += 14) {
    let c = 0;
    for (let s = -60; s <= 90; s += 10) for (let t = -30; t <= 30; t += 15) c += (w.isWater(u + s, v + t) ? 9 : 0) + w.paura.cover(w, u + s, v + t) + w.steep(u + s, v + t);
    if (c < meno) [x, y, meno] = [u, v, c];
  }
  const a = chi.map(([k, dx, dy, su]) => Object.assign((w.fauna as unknown as Fauna).arrive(k, true), { x: x + dx, y: y + dy, z: 0, age: VERT[k].adult + 60, energy: 0.45, thirst: 0, breath: 1, fear: 0, ferite: 0, ill: null, errand: null, home: 0, sire: null, state: 'esplora', timer: 0, target: 0, memory: [], cooldown: 999, cervello: null }, su));
  for (const b of a) [b.px, b.py] = [b.x, b.y];
  w.animals = [...a];
  w.corpses = [];
  w.fauna.dens = [];
  w.fauna.census();
  Object.assign(w, { light: 1, nebbia: 0, rain: 0 });
  return { w, a, x, y };
}
const { argv } = (globalThis as unknown as { process: { argv: string[] } }).process;
if (argv[1]?.includes('scena-volpe-orso')) {
  const [, , cosa = 'topo', n = '3', seme = '1', muto] = argv;
  const vicini = cosa === 'cuccioli' ? 14 : 34;
  const lupi = Array.from({ length: Number(n) }, (_, i) => ['lupo', vicini + 3 * i, 8 * i - 8, { home: 77, energy: 0.3 }] as [Beast, number, number, Partial<Animal>]);
  const s = cosa === 'topo' ? prato([['volpe', 0, 0], ['topo', Number(n), 5]], Number(seme)) : cosa === 'lupo' ? prato([['volpe', 0, 0], ['lupo', Number(n), 0, { energy: 0.4 }]], Number(seme)) : prato([['orso', 0, 0], ...(cosa === 'cuccioli' ? ([['orso', 6, 5, { age: 160 }]] as [Beast, number, number, Partial<Animal>][]) : []), ...lupi], Number(seme));
  const { w, a, x, y } = s;
  if (cosa === 'cuccioli') a[1].motherId = a[0].id;
  if (cosa === 'carcassa') w.corpses.push({ x: x + 36, y, kind: 'capriolo', t: 0, taken: false, meat: 5, full: 5, dir: 0, di: 77 });
  let prima = '';
  for (let i = 0; i < 60 / DT; i++) {
    w.light = 1;
    w.time = (cosa === 'topo' || cosa === 'lupo' ? 162 : 140) + i * DT;
    w.step();
    const [p, q] = a;
    const c = p.cervello;
    const riga = `${p.state} → ${c?.scelta?.nome ?? '-'}${q.dead ? ' †' : ''}`;
    if (riga !== prima && !muto) console.log((i * DT).toFixed(1).padStart(5), 'd', dist(q.x - p.x, q.y - p.y).toFixed(0).padStart(3), 'z', p.z.toFixed(1), riga, '|', q.state, '||', (c?.idee ?? []).map((o) => `${o.nome} ${o.vale.toFixed(3)}/${o.riesce.toFixed(2)}`).join('; '));
    prima = riga;
    if ((cosa === 'topo' && (q.dead || q.state.startsWith('trattiene'))) || p.dead) break;
  }
  console.log(cosa, n, 'balzi', w.fauna.golosi.balzi, 'centri', w.fauna.golosi.centri, 'vinte', w.fauna.golosi.vinte, 'perse', w.fauna.golosi.perse, a.map((o) => `${o.kind}:${o.dead ? 'morto' : o.energy.toFixed(2)}`).join(' '));
}
