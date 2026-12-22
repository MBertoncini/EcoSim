export type Kind =
  | 'ape'
  | 'bruco'
  | 'crisalide'
  | 'farfalla'
  | 'coccinella'
  | 'formica'
  | 'ragno'
  | 'vespa';

export interface AnimalInfo {
  name: string;
  plural: string;
  latin: string;
  /** Durata della vita attiva, in secondi di simulazione. */
  life: number;
  speed: number;
  sense: number;
  flies: boolean;
}

export const ANIMALS: Record<Kind, AnimalInfo> = {
  ape: { name: 'Ape', plural: 'Api', latin: 'Apis mellifera', life: 130, speed: 7, sense: 16, flies: true },
  bruco: { name: 'Bruco', plural: 'Bruchi', latin: 'Papilio, specie immaginaria (larva)', life: 170, speed: 0.7, sense: 10, flies: false },
  crisalide: { name: 'Crisalide', plural: 'Crisalidi', latin: 'Papilio, specie immaginaria (pupa)', life: 999, speed: 0, sense: 0, flies: false },
  farfalla: { name: 'Farfalla', plural: 'Farfalle', latin: 'Papilio, specie immaginaria', life: 150, speed: 4.6, sense: 18, flies: true },
  coccinella: { name: 'Coccinella', plural: 'Coccinelle', latin: 'Coccinella septempunctata', life: 260, speed: 3, sense: 20, flies: true },
  formica: { name: 'Formica', plural: 'Formiche', latin: 'Lasius niger', life: 230, speed: 2.6, sense: 13, flies: false },
  ragno: { name: 'Ragno', plural: 'Ragni', latin: 'Araneus diadematus', life: 620, speed: 1.6, sense: 6, flies: false },
  vespa: { name: 'Calabrone asiatico', plural: 'Calabroni asiatici', latin: 'Vespa velutina', life: 200, speed: 7.6, sense: 30, flies: true },
};

export interface FlowerInfo {
  name: string;
  latin: string;
  /** Tonalità dei petali in [0, 1]. */
  hue: number;
  sat: number;
  light: number;
  /** Altezza tipica dello stelo. */
  height: number;
  head: number;
  /** Umidità preferita. */
  moist: number;
  /** Centro e semiampiezza della fioritura, in frazione d'anno (0 = inizio primavera). */
  bloom: [number, number];
}

export const FLOWERS: readonly FlowerInfo[] = [
  { name: 'Papavero', latin: 'Papaver rhoeas', hue: 0.01, sat: 0.82, light: 0.52, height: 5.0, head: 2.5, moist: 0.36, bloom: [0.2, 0.17] },
  { name: 'Margherita', latin: 'Leucanthemum vulgare', hue: 0.13, sat: 0.25, light: 0.95, height: 4.4, head: 2.1, moist: 0.5, bloom: [0.28, 0.24] },
  { name: 'Fiordaliso', latin: 'Centaurea cyanus', hue: 0.62, sat: 0.72, light: 0.56, height: 5.2, head: 2.0, moist: 0.42, bloom: [0.36, 0.2] },
  { name: 'Trifoglio', latin: 'Trifolium pratense', hue: 0.9, sat: 0.55, light: 0.66, height: 2.9, head: 1.6, moist: 0.62, bloom: [0.24, 0.24] },
  { name: 'Iris di palude', latin: 'Iris pseudacorus', hue: 0.14, sat: 0.9, light: 0.56, height: 6.4, head: 2.6, moist: 0.86, bloom: [0.16, 0.16] },
  { name: 'Astro settembrino', latin: 'Symphyotrichum novi-belgii', hue: 0.75, sat: 0.5, light: 0.62, height: 4.6, head: 1.9, moist: 0.55, bloom: [0.55, 0.19] },
];

export const SEASONS = ['Primavera', 'Estate', 'Autunno', 'Inverno'] as const;

const SYLL_A = ['Mi', 'Lu', 'Ne', 'Bri', 'Fio', 'Ze', 'Tar', 'Ori', 'Ve', 'Sil', 'Am', 'Cele', 'Do', 'Gio', 'Isi', 'Per'];
const SYLL_B = ['ri', 'na', 'lo', 'mi', 've', 'sa', 'ra', 'lia', 'do', 'bi', 'ne', 'ta'];
const END_F = ['a', 'ella', 'ina', 'etta', 'ea'];
const END_M = ['o', 'ino', 'ello', 'etto', 'io'];

export function makeName(id: number, female: boolean): string {
  const h = Math.imul(id + 7, 2654435761) >>> 0;
  const ends = female ? END_F : END_M;
  const mid = SYLL_B[(h >>> 5) % SYLL_B.length].replace(/[aeiou]+$/, '');
  return SYLL_A[h % SYLL_A.length] + mid + ends[(h >>> 12) % ends.length];
}
