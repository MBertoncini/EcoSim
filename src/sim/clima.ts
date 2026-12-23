import { DATI, FROM } from './clima-dati.ts';

export type Place = keyof typeof DATI;
export const PLACES: Record<Place, { name: string; where: string; of: string }> = {
  dolomiti: { name: 'Dolomiti', where: 'il Feltrino, ai piedi delle Dolomiti: inverni freddi e molta pioggia', of: 'nelle Dolomiti' },
  carso: { name: 'Carso', where: 'l’altopiano sopra Trieste: mite, piovoso in autunno', of: 'sul Carso' },
  maremma: { name: 'Maremma', where: 'la costa toscana: inverni tiepidi, estati lunghe e secche', of: 'in Maremma' },
};
export const MONTHS = ['marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre', 'gennaio', 'febbraio'] as const;
export const FIRST = FROM;
export const LAST = FROM + DATI.carso.t.length / 12 - 1;
/** Finiti i dati, si ripetono questi ultimi anni. */
const TAIL = 10;
/** Gli anni con cui si confrontano gli altri. */
const BASE = [1961, 1990] as const;

/** Secondi di pioggia per ogni millimetro: 90 mm in un mese sono la pioggia media del prato inventato. */
const WET = 0.085;
/** Secca vera: in due mesi piove meno di questa parte di ciò che l'aria farebbe evaporare. */
const DRY = 0.35;

const SEASON_NAMES = ['primavera', 'estate', 'autunno', 'inverno'];

/** «salvia-miele@carso-2003» è il prato «salvia-miele» con il clima del Carso dal marzo 2003. */
export function parseCode(code: string): { land: string; place: Place | null; start: number } {
  const m = /^(.+)@([a-z]+)-(\d{4})$/.exec(code);
  const start = Number(m?.[3]);
  if (!m || !Object.hasOwn(PLACES, m[2]) || start < FIRST || start > LAST) return { land: code, place: null, start: 0 };
  return { land: m[1], place: m[2] as Place, start };
}

/** Il clima misurato in un luogo. Un giorno del prato vale un mese, e l'anno comincia a marzo. */
export class Clima {
  readonly place: Place;
  readonly start: number;
  private readonly data: { t: number[]; p: number[]; e: number[] };

  constructor(place: Place, start: number) {
    this.place = place;
    this.start = start;
    this.data = DATI[place];
  }

  /** Riga dei dati per un mese contato dall'inizio del prato. */
  private row(month: number): number {
    const i = Math.max(0, (this.start - FROM) * 12 + month);
    const n = this.data.t.length;
    return i < n ? i : n - TAIL * 12 + ((i - n) % (TAIL * 12));
  }
  /** Mese e anno del calendario, e se i dati veri sono finiti. */
  date(month: number): { month: string; year: number; again: boolean } {
    const i = this.row(month);
    return { month: MONTHS[i % 12], year: FROM + Math.floor((i + 2) / 12), again: (this.start - FROM) * 12 + month >= this.data.t.length };
  }
  /** Temperatura media di un momento, in mesi dall'inizio: passa dalla metà di un mese a quella del successivo. */
  temp(at: number): number {
    const a = Math.floor(at - 0.5);
    const k = at - 0.5 - a;
    const { t } = this.data;
    return (t[this.row(a)] * (1 - k) + t[this.row(a + 1)] * k) / 10;
  }
  /** Quanta parte del mese passa sotto la pioggia. `day` è la durata di un mese in secondi. */
  wet(month: number, day: number): number {
    return Math.min(0.75, (this.data.p[this.row(month)] * WET) / day);
  }
  dry(month: number): boolean {
    const { p, e } = this.data;
    const a = this.row(month);
    const b = this.row(month - 1);
    return e[a] > 70 && p[a] + p[b] < DRY * (e[a] + e[b]);
  }

  /** Una stagione vera messa a confronto con le altre, se è stata fuori dal comune. `season` conta le stagioni dall'inizio. */
  report(season: number): string {
    const i = this.row(season * 3);
    const { t, p } = this.data;
    const sum = (v: number[], k: number): number => v[k] + v[k + 1] + v[k + 2];
    const q = i % 12;
    const years = t.length / 12;
    const heat = Array.from({ length: years }, (_, y) => sum(t, y * 12 + q) / 30);
    const rain = Array.from({ length: years }, (_, y) => sum(p, y * 12 + q));
    const mean = (v: number[]): number => v.slice(BASE[0] - FROM, BASE[1] - FROM + 1).reduce((a, b) => a + b, 0) / (BASE[1] - BASE[0] + 1);
    const y = Math.floor(i / 12);
    const warm = heat[y] - mean(heat);
    const share = rain[y] / mean(rain);
    const top = (v: number[], sign: number): number => v.filter((o) => (o - v[y]) * sign > 0).length;
    const facts: string[] = [];
    const degrees = Math.abs(warm).toFixed(1).replace('.', ',');
    const span = `dal ${FROM} al ${LAST}`;
    if (!top(heat, 1)) facts.push(`la più calda ${span}, ${degrees} gradi sopra la media`);
    else if (!top(heat, -1)) facts.push(`la più fredda ${span}, ${degrees} gradi sotto la media`);
    else if (Math.abs(warm) >= 1.5) facts.push(`${degrees} gradi ${warm > 0 ? 'sopra' : 'sotto'} la media`);
    if (!top(rain, 1)) facts.push(`la più piovosa ${span}`);
    else if (!top(rain, -1)) facts.push(`la più asciutta ${span}`);
    else if (share <= 0.5) facts.push('meno di metà della pioggia solita');
    else if (share >= 1.6) facts.push(`${Math.round(share * 100 - 100)}% di pioggia in più del solito`);
    if (!facts.length) return '';
    const year = FROM + y;
    const name = SEASON_NAMES[q / 3];
    return `Dai dati veri, ${name} ${q === 9 ? `${year}-${year + 1}` : year} ${PLACES[this.place].of}: ${facts.join(', ')}.`;
  }
}
