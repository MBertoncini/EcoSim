/**
 * Gli insetti d'acqua in numeri: quanti sono, cosa mangiano, di cosa muoiono, quanto costa pensarci.
 * node --experimental-strip-types --no-warnings scripts/acque.ts <mondo> [anni] [edizione]
 */
import { World, DT, YEAR, SCALE, type Animal } from '../src/sim/world.ts';

const [, , code = 'alfa', anni = '2', ed = String(SCALE)] = process.argv;
const w = new World(code, Number(ed));
const CHI = ['ninfa', 'libellula', 'gerride', 'effimera', 'larvetta', 'girino', 'trota', 'scardola'];
const totale = Math.round((Number(anni) * YEAR) / DT);
const passi = Math.round(YEAR / DT);
const tempo: Record<string, [number, number]> = {};
const vivi = new Map<number, Animal>();
const fini: Record<string, number> = {};
const stati: Record<string, number> = {};
const amori = new Set<string>();
let ms = 0;
let campioni = 0;
// Il cronometro sta attorno al passo di ogni animale, ma solo un passo ogni sette: da solo costa più di un gerride.
const m = w as unknown as { updateAnimal(a: Animal): void };
const vero = m.updateAnimal;
for (let y = 0; y * passi < totale; y++) {
  const pop: Record<string, number> = {};
  const stagioni: string[] = [];
  let n = 0;
  for (let i = 0; i < Math.min(passi, totale - y * passi); i++) {
    const misura = i % 7 === 0;
    if (misura)
      m.updateAnimal = function (a: Animal): void {
        const k = a.kind;
        const t = performance.now();
        vero.call(w, a);
        const c = (tempo[k] ??= [0, 0]);
        c[0] += performance.now() - t;
        c[1]++;
      };
    else m.updateAnimal = vero;
    const t = performance.now();
    w.step();
    if (!misura) {
      ms += performance.now() - t;
      campioni++;
    }
    if (i % 10) continue;
    n++;
    for (const a of w.animals) {
      if (!CHI.includes(a.kind)) continue;
      pop[a.kind] = (pop[a.kind] ?? 0) + 1;
      if (a.kind === 'ninfa' || a.kind === 'libellula' || a.kind === 'gerride') {
        vivi.set(a.id, a);
        const s = `${a.kind}: ${a.state}`;
        stati[s] = (stati[s] ?? 0) + 1;
        if (a.state === 'si accoppia') amori.add(`${a.kind} ${Math.min(a.id, a.partner)} ${Math.floor(w.time / 10)}`);
      }
    }
    for (const [id, a] of vivi)
      if (a.dead) {
        const s = `${a.kind} ${a.state === 'predato' ? 'da ' + a.killer : a.state}`;
        fini[s] = (fini[s] ?? 0) + 1;
        vivi.delete(id);
      }
    if (i % (passi / 8) < 10) {
      const c = w.counts();
      stagioni.push(`${c.ninfa}/${c.libellula}/${c.gerride}`);
    }
  }
  console.log(`anno ${y + 1} | media ${CHI.map((k) => `${k} ${((pop[k] ?? 0) / n).toFixed(1)}`).join(' ')} | ninfa/libellula/gerride ogni 45 giorni: ${stagioni.join(' ')}`);
}
const ordina = (o: Record<string, number>, q = 20): string => Object.entries(o).sort((p, r) => r[1] - p[1]).slice(0, q).map(([k, v]) => `${k} ${v}`).join(', ');
console.log('morti:', ordina(fini));
console.log('mangiati:', [...w.eaten].filter(([k]) => /ninfa|libellula|gerride/.test(k)).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('stati:', ordina(stati, 40));
console.log('amori:', ordina([...amori].reduce<Record<string, number>>((o, s) => ({ ...o, [s.split(' ')[0]]: (o[s.split(' ')[0]] ?? 0) + 1 }), {})), '| ripopolamenti', w.rescues);
console.log('µs per animale:', ['ninfa', 'libellula', 'gerride', 'effimera', 'ape', 'rana'].map((k) => `${k} ${tempo[k] ? ((tempo[k][0] / tempo[k][1]) * 1000).toFixed(2) : '-'}`).join(' '), `| passo intero ${(ms / campioni).toFixed(2)} ms, ${w.animals.length} animali`);
