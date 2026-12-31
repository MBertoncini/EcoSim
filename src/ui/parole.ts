import { BIOMES, PEAK } from '../sim/terra.ts';
import { RIVERS } from '../sim/acqua.ts';
import { SOTTOTERRA, opera, stato, type Den } from '../sim/casa.ts';
import { VERT, type Beast } from '../sim/species.ts';
import type { Animal, World } from '../sim/world.ts';
import type { Hunter } from '../sim/world.ts';

export const KILLERS: Partial<Record<Hunter, string>> = {
  ragno: 'da un ragno',
  rana: 'dalla lingua di una rana',
  vespa: 'da un calabrone',
  formica: 'dalle formiche',
  larva: 'da una larva di coccinella',
  cinciallegra: 'da una cinciallegra',
  riccio: 'da un riccio',
  volpe: 'da una volpe',
  allocco: 'da un allocco',
  lupo: 'dal branco dei lupi',
  orso: 'da un orso',
  corvo: 'da un corvo',
  picchio: 'da un picchio',
  rondine: 'da una rondine',
  cicogna: 'da una cicogna',
  lucertola: 'da una lucertola',
  biscia: 'da una biscia',
  scardola: 'da una scardola',
  trota: 'da una trota',
  luccio: 'da un luccio',
  ninfa: 'da una ninfa di libellula',
  libellula: 'da una libellula',
  gerride: 'da un gerride',
  pipistrello: 'da un pipistrello',
  aquila: 'da un’aquila',
  gruccione: 'da un gruccione',
  vipera: 'dal morso di una vipera',
  cinghiale: 'da un cinghiale',
  pettirosso: 'da un pettirosso',
  cuculo: 'da un cuculo',
  capriolo: 'da un capriolo che brucava',
  lepre: 'da una lepre che brucava',
  marmotta: 'da una marmotta che brucava',
  camoscio: 'da un camoscio che brucava',
};

const POND = { lago: 'Lago', stagno: 'Stagno', quota: 'Laghetto alpino', pozza: 'Pozza della terra arida', temporaneo: 'Lago temporaneo' };
const state = (flow: number): string => (flow > 1.5 ? 'in piena' : flow > 1 ? 'acque alte' : flow > 0.45 ? 'scorre tranquillo' : flow > 0.16 ? 'in magra' : 'quasi asciutto');

/** Più pesci brucano, meno alghe restano: il colore dell'acqua racconta chi ci vive. */
const tinge = (g: number): string => (g < 0.12 ? 'acqua trasparente, i pesci hanno finito le alghe' : g < 0.5 ? 'acqua limpida' : g < 0.75 ? 'acqua verdina' : 'acqua verde di alghe');

/** Acqua, grotte e doline raccontano da dove viene e dove va l'acqua. */
export function water(w: World, x: number, y: number): string {
  const k = w.cell(x, y);
  const s = w.site(x, y, 8);
  if (s?.kind === 'inghiottitoio') return 'Inghiottitoio: il torrente sparisce nel calcare. Riemerge alla risorgiva, più a valle';
  if (s?.kind === 'risorgiva') return `Risorgiva: l’acqua torna alla luce dopo un viaggio sottoterra. La falda è al ${Math.round(w.aquifer * 100)}%`;
  if (s?.kind === 'sorgente') return 'Sorgente del torrente, alimentata dalla neve dei monti';
  if (s?.kind === 'grotta') {
    const dens = w.fauna.dens.filter((d) => !d.vuota && Math.hypot(d.x - s.x, d.y - s.y) < 3);
    const bats = dens.filter((d) => d.kind === 'pipistrello').length;
    const guests = dens.filter((d) => d.kind !== 'pipistrello').map((d) => VERT[d.kind].article);
    if (bats) guests.push(bats === 1 ? 'un pipistrello' : `${bats} pipistrelli`);
    return guests.length ? `Grotta: ci ${dens.length > 1 ? 'abitano' : 'abita'} ${guests.join(' e ')}` : 'Grotta: per ora è vuota';
  }
  const { d, level, pond, index } = w.basin(x, y);
  if (d < level) return `${POND[pond.kind]}, ${tinge(w.algae[index])}`;
  if (w.acqua.stream[k] < 0.4) return `${RIVERS[w.acqua.run[k]]}, ${state(w.flows[w.acqua.run[k]])}`;
  if (pond.kind === 'temporaneo' && d < 1) return 'Fondo del lago temporaneo: quando la falda sale torna sott’acqua';
  if (w.acqua.doline[k] > 0.1) return 'Dolina: una conca nel calcare, più fresca e umida dell’altopiano';
  return '';
}

/** Dove si trova un punto: ambiente, quota e temperatura di adesso. */
export function place(w: World, x: number, y: number): string {
  const k = w.cell(x, y);
  return `${water(w, x, y) || BIOMES[w.biome(x, y)]}, ${Math.round((w.terra.height[k] * PEAK) / 10) * 10} m, ${Math.round(w.tempAt(x, y))} °C`;
}

const RIFUGI: Partial<Record<Beast, string>> = {
  lepre: 'covo', capriolo: 'giaciglio', cinghiale: 'lestra', riccio: 'mucchio di foglie', picchio: 'nido nel tronco', allocco: 'cavo', cinciallegra: 'nido nel cavo', rondine: 'cunicolo', gruccione: 'cunicolo',
  lucertola: 'sasso', vipera: 'sassi', biscia: 'buco tra le radici', camoscio: 'cengia', pipistrello: 'grotta',
};
/** Come si chiama la casa di una specie. */
export const rifugio = (kind: Beast): string => RIFUGI[kind] ?? (VERT[kind].bird || kind === 'scoiattolo' ? 'nido' : 'tana');

/** Una casa, per chi ci clicca sopra. */
export function descrivi(d: Den): string {
  const nome = rifugio(d.kind).replace(/^./, (c) => c.toUpperCase());
  const di = VERT[d.kind].article;
  const come = opera(d.kind) ? `: ${stato(d)}` : '';
  return d.vuota ? `${nome} di ${di}, vuot${/a$/.test(rifugio(d.kind)) ? 'a' : 'o'}${come}. Qualcuno potrebbe adattarl${/a$/.test(rifugio(d.kind)) ? 'a' : 'o'}` : `${nome} di ${di}${come}`;
}

const CONTA = ['', 'un piccolo', 'due piccoli', 'tre piccoli', 'quattro piccoli', 'cinque piccoli', 'sei piccoli'];
/** Che cosa c'è attorno a chi sta in casa sua; niente se non è in casa. */
export function daCasa(w: World, a: Animal): string {
  const d = a.home ? w.fauna.den(a.home) : undefined;
  if (!d || Math.hypot(d.x - a.x, d.y - a.y) > 8) return '';
  const piccolo = a.age < VERT[a.kind as Beast].wean;
  const dove = SOTTOTERRA.has(d.kind) ? 'Sotto terra è buio, e la luce entra solo dalla bocca.' : d.kind === 'picchio' || d.kind === 'cinciallegra' || d.kind === 'allocco' ? 'Dentro il tronco è buio: il mondo è tutto in quel foro.' : 'È accucciat' + (a.female ? 'a' : 'o') + ' in casa sua.';
  const nemico = w.time - d.assalto < 3 ? w.animal(d.nemico) : undefined;
  if (nemico && nemico.kind in VERT) return `${dove} C’è qualcuno all’ingresso: ${VERT[nemico.kind as Beast].article}.`;
  if (d.portato === a.id) return 'La madre l’ha preso per la collottola e lo porta in una casa nuova.';
  const altri = w.animals.filter((b) => b.home === d.id && b.id !== a.id && !b.dead);
  const uova = altri.find((b) => b.kind === 'uovo');
  const n = altri.filter((b) => b.kind !== 'uovo' && b.age < (VERT[b.kind as Beast]?.wean ?? 0)).length;
  const con = uova ? ` Con ${a.female ? 'lei' : 'lui'} ci sono ${uova.clutch === 1 ? 'un uovo' : `${uova.clutch} uova`}.` : n ? ` Accanto ha ${CONTA[n] ?? `${n} piccoli`}.` : '';
  const madre = piccolo ? w.animal(a.motherId) : undefined;
  const lei = madre && !madre.dead ? (Math.hypot(madre.x - d.x, madre.y - d.y) < 8 ? ' La madre è qui.' : ' La madre è fuori.') : '';
  return dove + con + lei;
}
