import { VERT, type Kind } from './species.ts';
import type { Genes } from './world.ts';

/** Cosa fanno i geni al corpo: quanto costano, quanto freddo e quanta sete lasciano sopportare. */

/** Chi vive in acqua, o ci nasce: gelo e siccità lì non contano. */
const WET = new Set<Kind>(['girino', 'scardola', 'trota', 'luccio', 'ninfa', 'libellula', 'larvetta', 'effimera', 'gerride']);
export const onLand = (k: Kind): boolean => !WET.has(k);
/** Chi vive in alto ha una pelliccia fatta per il gelo, e patisce presto il caldo. */
const ALPINE = new Set<Kind>(['camoscio', 'marmotta', 'aquila']);
/** Chi è di casa sui sassi e nella terra arida. */
const DESERT = new Set<Kind>(['lucertola', 'vipera', 'gruccione', 'cavalletta']);

const pos = (v: number): number => (v > 0 ? v : 0);

/** Gradi che separano due animali con un'unità di differenza nel gene del freddo. */
const DEGREES = 30;
/** Gradi guadagnati, o persi, rispetto a un individuo tipico. I grandi si raffreddano più piano. */
export const warmth = (g: Genes): number => DEGREES * (g.cold - 1) + 4 * (g.size - 1);
/** La stessa cosa in un posto più fresco o più caldo della pianura: una pelliccia più spessa del necessario non dà vantaggi. */
export const relief = (w: number, heat: number): number => Math.min(w, pos(-heat));
/** I geni di chi vive da sempre in un posto: solo in parte adattati. */
export const native = (heat: number, dry: number): { cold: number; dry: number } => ({ cold: 1 - (0.5 * heat) / DEGREES, dry: 1 + 0.4 * pos(dry - 0.3) });

/** Quanto un posto è asciutto, 0..1, dall'umidità del suolo di adesso. */
export const dryness = (wet: number): number => pos(1 - wet / 0.45);

/** Quanta aridità manca a un animale per stare bene: 0 è nessun disagio. */
export const parched = (kind: Kind, g: Genes, dry: number): number => pos(dry - 0.4 - (DESERT.has(kind) ? 0.3 : 0) - 1.1 * (g.dry - 1));

/** Nessun gene è gratis: corpi grandi, veloci, attenti o ben protetti consumano di più. */
export function upkeep(kind: Kind, g: Genes): number {
  const body = 1 + 0.35 * (g.size - 1) + 0.35 * (g.speed - 1) + 0.2 * (g.sense - 1);
  // Le difese dalle malattie si pagano anche quando nessuno è malato, e un cervello più grande anche quando non serve.
  return (onLand(kind) ? body + 0.25 * (g.cold - 1) + 0.25 * (g.dry - 1) : body) + 0.22 * (g.immune - 1) + (kind in VERT ? 0.12 * (g.mind - 1) : 0);
}

/** Cosa è una specie, in un numero solo: si chiede a ogni passo per ogni animale. */
export const BEAST = 1;
export const LAND = 2;
const HIGH = 4;
const DRY = 8;
export const nature = (kind: Kind): number => (kind in VERT ? BEAST : 0) | (onLand(kind) ? LAND : 0) | (ALPINE.has(kind) ? HIGH : 0) | (DESERT.has(kind) ? DRY : 0);

/** Quanto consuma un animale dove si trova, rispetto a uno tipico in un posto mite. `base` è `upkeep`, `w` è `warmth`. */
export function spend(is: number, base: number, w: number, geneDry: number, temp: number, dry: number): number {
  if (!(is & LAND)) return base;
  const alpine = (is & HIGH) !== 0;
  const beast = (is & BEAST) !== 0;
  // Gli insetti al freddo si fermano e non consumano: per loro il gelo è un rischio, non una spesa.
  const chill = beast ? 0.05 * pos((alpine ? -20 : -6) - w - temp) : 0;
  const heat = 0.05 * pos(temp - (alpine ? 24 : 29) + w);
  return base * (1 + Math.min(0.8, chill + heat + (beast ? 0.4 : 0.8) * pos(dry - 0.4 - (is & DRY ? 0.3 : 0) - 1.1 * (geneDry - 1))));
}

export const toll = (kind: Kind, g: Genes, temp: number, dry: number, beast: boolean): number =>
  spend((nature(kind) & ~BEAST) | (beast ? BEAST : 0), upkeep(kind, g), warmth(g), g.dry, temp, dry);

/** Quanto un posto è lontano da quello ideale per questi geni: si cerca il clima a cui si è adatti. `heat` è lo scarto dalla pianura, `dry` l'aridità abituale. */
export const misplaced = (g: Genes, heat: number, dry: number): number =>
  0.04 * pos(Math.abs(heat + DEGREES * (g.cold - 1)) - 2) + 0.5 * pos(Math.abs(dry - 0.1 - 1.4 * (g.dry - 1)) - 0.25);

/** Quante volte più probabile è morire di gelo, rispetto a un individuo tipico in pianura. `heat`: scarto di temperatura del posto. */
export const frost = (g: Genes, heat: number): number => Math.min(5, Math.exp(pos(-heat - warmth(g)) / 6));

/** Quanto due individui sono diversi nell'adattamento all'ambiente. */
export const gap = (a: Genes, b: Genes): number => Math.sqrt((a.cold - b.cold) ** 2 + (a.dry - b.dry) ** 2);

/** Quanto più lontano sembra, a chi cerca compagnia, un animale diverso da lui. */
export const aloof = (kind: Kind, a: Genes, b: Genes): number => (onLand(kind) ? 1 + 8 * pos(gap(a, b) - 0.12) : 1);

/** Si preferisce chi somiglia. Le specie rare non possono permettersi di scegliere troppo. */
export const attraction = (kind: Kind, a: Genes, b: Genes, few: boolean): number => (onLand(kind) ? Math.exp(-((pos(gap(a, b) - 0.17) / (few ? 0.3 : 0.16)) ** 2)) : 1);

/** Figli di genitori troppo diversi: i due adattamenti si guastano a vicenda e qualcuno non nasce. */
export const clashing = (kind: Kind, a: Genes, b: Genes): number => (onLand(kind) ? Math.min(0.9, 1.6 * pos(gap(a, b) - 0.3)) : 0);

