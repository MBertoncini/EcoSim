import { PENSA_ACQUA, stimoliAcqua } from './cervelli/insetti-acqua.ts';
import { PICCOLI, sensazioniPiccole } from './cervelli/piccoli.ts';
import { sensazioniEco } from './cervelli/pipistrello.ts';
import { RAPACI, stimoliRapaci } from './cervelli/rapaci.ts';
import { UCCELLETTI, stimoliUccelletti } from './cervelli/uccelletti.ts';
import { PENSA_FREDDO, stimoliFreddi } from './cervelli/sangue-freddo.ts';
import { UNGULATI, sensazioni } from './cervelli/ungulati.ts';
import { FOES } from './fauna.ts';
import { ANIMALS, VERT, type Beast, type Kind } from './species.ts';
import { dist, hidden, type Animal, type World } from './world.ts';

/**
 * Cosa arriva al cervello di un animale in questo momento: da dentro, dai suoi simili, dalle altre specie e dal luogo.
 * Solo lettura: serve a chi guarda, e non cambia niente di ciò che succede.
 */
export type Zona = 'olfatto' | 'vista' | 'udito' | 'memoria' | 'paura' | 'fame' | 'moto' | 'scelta';
export type Gruppo = 'dentro' | 'simili' | 'altri' | 'luogo';
export interface Stimolo {
  gruppo: Gruppo;
  nome: string;
  /** Quanto preme, 0..1. */
  forza: number;
  zona: Zona;
}

const clamp = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const un = (k: Kind): string => (k in VERT ? VERT[k as Beast].article : ANIMALS[k].name.toLowerCase());
/** Quanto conta chi è a quella distanza. */
const vicino = (d: number, r: number): number => clamp(1.15 - d / r);

export function stimoli(w: World, a: Animal): Stimolo[] {
  if (PENSA_ACQUA.has(a.kind)) return stimoliAcqua(w, a);
  const out: Stimolo[] = [];
  const di = (gruppo: Gruppo, nome: string, forza: number, zona: Zona): void => void (forza > 0.12 && out.push({ gruppo, nome, forza: clamp(forza), zona }));
  const bestia = a.kind in VERT;
  const kind = a.kind as Beast;

  di('dentro', 'fame', 1 - a.energy, 'fame');
  if (bestia) {
    di('dentro', 'sete', a.thirst, 'fame');
    di('dentro', 'fiato corto', 1 - a.breath, 'moto');
    di('dentro', 'spavento', a.fear, 'paura');
    di('dentro', 'dolore', Math.max(a.ferite, a.ill ? 0.5 : 0), 'paura');
    di('dentro', 'zecche', a.ticks * 0.7, 'moto');
    if (/dorme|riposa/.test(a.state)) di('dentro', 'sonno', 0.9, 'memoria');
  }

  // Chi sa già di avere davanti qualcuno ne ha un'idea sua, che può essere sbagliata: conta quella, non la verità.
  const t = a.cervello?.traccia;
  if (t) {
    const d = dist(t.x - a.x, t.y - a.y);
    const zona: Zona = t.come === 'olfatto' ? 'olfatto' : t.come === 'udito' ? 'udito' : 'vista';
    const come = t.sicuro < 0.8 ? 'ricorda' : { vista: 'vede', olfatto: 'fiuta', udito: 'sente', branco: 'il branco vede' }[t.come];
    di('altri', `${come} ${un(t.kind)}`, Math.max(0.3, t.sicuro * vicino(d, 170)), t.sicuro < 0.8 ? 'memoria' : zona);
  }
  // Volpe e orso dicono anche cosa hanno fiutato e sentito mentre sceglievano.
  for (const s of w.fauna.golosi.sentori(a)) di(s.gruppo, s.nome, s.forza, s.zona);
  for (const s of w.fauna.becchi.sentori(a)) di(s.gruppo, s.nome, s.forza, s.zona);
  const visti = new Map<Kind, { n: number; d: number; b: Animal }>();
  const raggio = bestia ? 130 : 34;
  // La rana vede solo ciò che si muove: lo dice il suo cervello.
  const occhi = a.kind === 'rana' ? false : !bestia || !/dorme|riposa/.test(a.state);
  let simili = 0;
  let caro: Animal | undefined;
  let dCaro = raggio;
  let fuga = false;
  for (const b of w.animals) {
    if (b === a || b.dead || b.gone || b.kind === 'uovo') continue;
    const dx = b.x - a.x;
    if (dx > raggio || dx < -raggio) continue;
    const d = dist(dx, b.y - a.y);
    if (d > raggio || hidden(b)) continue;
    if (b.kind === a.kind) {
      simili++;
      if (b.state === 'fugge') fuga = true;
      if (d < dCaro) [caro, dCaro] = [b, d];
      continue;
    }
    // A una bestia grande gli insetti non dicono niente.
    if (t?.id === b.id || (bestia && VERT[kind].mass > 0.3 && !(b.kind in VERT))) continue;
    const p = visti.get(b.kind);
    if (p) {
      p.n++;
      if (d < p.d) [p.d, p.b] = [d, b];
    } else visti.set(b.kind, { n: 1, d, b });
  }
  if (caro) {
    const suo = caro.id === a.motherId ? 'la madre' : caro.motherId === a.id ? 'un suo piccolo' : caro.id === a.partner || caro.id === a.crush ? 'chi corteggia' : caro.id === a.rival ? 'un rivale' : bestia ? `${caro.name}, qui vicino` : 'un suo simile';
    di('simili', suo, vicino(dCaro, raggio), 'vista');
    if (simili > 2) di('simili', `altri ${simili - 1} intorno`, clamp(simili / 8), 'udito');
    if (fuga) di('simili', 'qualcuno scappa', 0.95, 'paura');
  }
  const foe = bestia ? FOES[kind] : undefined;
  const nemico = (k: Kind): boolean => (foe ? foe.of.includes(k as Beast) || foe.sly.includes(k as Beast) : false);
  if (occhi)
    for (const [k, p] of [...visti].sort((p, q) => Number(nemico(q[0])) - Number(nemico(p[0])) || p[1].d - q[1].d).slice(0, 3)) {
      const teme = nemico(k);
      // Un vertebrato lo vede davvero solo se niente glielo nasconde.
      if (bestia && k in VERT && !w.vista.vede(a, p.b)) continue;
      const caccia = p.b.target === a.id && a.target !== p.b.id;
      di('altri', p.n > 1 ? `${ANIMALS[k].plural.toLowerCase()} (${p.n})` : un(k), vicino(p.d, raggio) * (teme || caccia ? 1 : 0.55), teme || caccia ? 'paura' : 'vista');
    }

  if (RAPACI.has(a.kind)) for (const s of stimoliRapaci(w, a)) di(s.gruppo, s.nome, s.forza, s.zona);
  if (UCCELLETTI.has(a.kind)) for (const s of stimoliUccelletti(w, a)) di(s.gruppo, s.nome, s.forza, s.zona);
  if (PENSA_FREDDO.has(a.kind)) stimoliFreddi(w, a, di);
  const buio = 1 - w.light;
  di('luogo', 'buio', buio * 0.8, 'vista');
  di('luogo', 'pioggia', clamp(w.rain / 4), 'udito');
  di('luogo', 'nebbia', w.nebbia, 'vista');
  if (bestia) {
    const folto = w.paura.cover(w, a.x, a.y);
    di('luogo', folto > 0.42 ? 'nascosto nel folto' : 'allo scoperto', folto > 0.42 ? folto : foe ? 0.6 * (1 - folto) : 0, folto > 0.42 ? 'vista' : 'paura');
    di('luogo', 'neve', w.snowAt(a.x, a.y), 'moto');
    if (a.recall) di('luogo', 'un ricordo che torna', 0.8, 'memoria');
    if (a.errand) di('luogo', 'un posto che conosce', 0.6, 'memoria');
    if (UNGULATI.has(a.kind)) sensazioni(w, a, di);
    if (PICCOLI.has(a.kind)) sensazioniPiccole(w, a, di);
    if (a.kind === 'pipistrello') sensazioniEco(w, a, di);
  }
  return out;
}

/** Quanto è accesa ogni parte del cervello, 0..1. */
export function accese(a: Animal, s: readonly Stimolo[]): Record<Zona, number> {
  const z: Record<Zona, number> = { olfatto: 0, vista: 0, udito: 0, memoria: 0, paura: 0, fame: 0, moto: 0, scelta: 0 };
  for (const x of s) z[x.zona] = Math.max(z[x.zona], x.forza);
  if (a.moving) z.moto = Math.max(z.moto, clamp(0.25 + (a.kind in VERT ? (0.75 * a.vel) / VERT[a.kind as Beast].run : 0.3)));
  // Più le strade si somigliano, più è difficile scegliere.
  const [p, q] = a.cervello?.idee ?? [];
  z.scelta = p ? clamp(1 - Math.max(0, p.vale - (q?.vale ?? p.vale - 0.3)) * 3) : 0.2;
  return z;
}
