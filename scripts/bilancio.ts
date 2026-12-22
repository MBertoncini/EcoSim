/** Bilancio delle popolazioni senza grafica: npm run bilancio -- [anni] [codice...] */
import { World, YEAR, DT } from '../src/sim/world.ts';

const years = Number(process.argv[2] ?? 3);
const codes = process.argv.slice(3);
if (!codes.length) codes.push('alfa');

for (const code of codes) {
  const w = new World(code);
  const start = performance.now();
  console.log(`\n== ${code}`);
  let worst = 0;
  const steps = Math.round((years * YEAR) / DT);
  for (let i = 1; i <= steps; i++) {
    const t = performance.now();
    w.step();
    worst = Math.max(worst, performance.now() - t);
    if (i % Math.round(YEAR / DT / 8) === 0) {
      const c = w.counts();
      console.log(
        `a${(w.time / YEAR).toFixed(2)} fio ${c.fiori} fior ${w.plants.filter((p) => p.bloom > 0.5).length} afi ${c.afidi} api ${c.ape}/${w.nests.filter((n) => n.type === 'alveare').map((n) => n.food.toFixed(0))} fuc ${c.fuco} | uov ${c.uova_farfalla} bru ${c.bruco} cri ${c.crisalide} far ${c.farfalla} | uov ${c.uova_coccinella} lar ${c.larva} pup ${c.pupa} coc ${c.coccinella} | for ${c.formica} | uov ${c.uova_ragno} rag ${c.ragno} | uov ${c.uova_rana} gir ${c.girino} ran ${c.rana} | cin ${c.cinciallegra}+${c.piccoli_cinciallegra} top ${c.topo}+${c.piccoli_topo} lep ${c.lepre}+${c.piccoli_lepre} ric ${c.riccio}+${c.piccoli_riccio} vol ${c.volpe}+${c.piccoli_volpe} all ${c.allocco}+${c.piccoli_allocco} cap ${c.capriolo}+${c.piccoli_capriolo} lup ${c.lupo}+${c.piccoli_lupo} ors ${c.orso}+${c.piccoli_orso} cor ${c.corvo}+${c.piccoli_corvo} pic ${c.picchio}+${c.piccoli_picchio} ron ${c.rondine}+${c.piccoli_rondine} cic ${c.cicogna}+${c.piccoli_cicogna} luc ${c.lucertola} bis ${c.biscia} | sca ${c.scardola} tro ${c.trota} lucci ${c.luccio} nin ${c.ninfa} lib ${c.libellula} lar ${c.larvetta} eff ${c.effimera} ger ${c.gerride} | cav ${c.cavalletta} pip ${c.pipistrello}+${c.piccoli_pipistrello} cam ${c.camoscio}+${c.piccoli_camoscio} mar ${c.marmotta}+${c.piccoli_marmotta} aqu ${c.aquila}+${c.piccoli_aquila} gru ${c.gruccione}+${c.piccoli_gruccione} vip ${c.vipera} sco ${c.scoiattolo}+${c.piccoli_scoiattolo} | alberi ${w.trees.filter((t) => t.state === 'vivo').length} stagni ${w.level.toFixed(2)} | T${w.temp.toFixed(0)}`,
      );
    }
  }
  const gen = Math.max(0, ...w.animals.filter((a) => a.kind === 'farfalla' || a.kind === 'bruco' || a.kind === 'crisalide').map((a) => a.gen));
  const sp = [0, 0, 0, 0, 0, 0];
  for (const p of w.plants) sp[p.sp]++;
  console.log([...w.eaten].map(([k, n]) => `${k} ${n.toFixed(0)}`).join(', '));
  console.log(`arrivi ${w.rescues}+${w.fauna.arrivals}+${w.fauna.outsiders} deboli ${w.stirpe.frail} accoppiamenti ${w.matings} nascite ${w.births} gen.farfalle ${gen} specie ${sp} | ${((performance.now() - start) / steps).toFixed(3)} ms/passo, max ${worst.toFixed(1)}`);
}
