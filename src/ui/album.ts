import { SIZE, type Renderer } from '../render/renderer.ts';
import { isBeast } from '../sim/fauna.ts';
import { ANIMALS, type Kind } from '../sim/species.ts';
import { hidden, type Animal, type World } from '../sim/world.ts';

/** Cosa si può sorprendere un animale a fare. */
export const GESTI: [string, RegExp][] = [
  ['a caccia', /^(insegue (?!la regina)|piomba|affonda|scatta (su|e|dal)|scivola verso una preda|caccia|plana su|in agguato|pesca|scende in|accerchia|azzanna)/],
  ['a tavola', /^(mangia|bruca|sgranocchia|succhia|bottina|raccoglie|si nutre|strappa)/],
  ['mentre beve', /^(beve|sorseggia)/],
  ['mentre dorme', /^(dorme|riposa)/],
  ['in voce', /^(canta|gracida|ulula|gracchia|tambura|fischia)/],
  ['mentre gioca', /^gioca/],
  ['in amore', /^(si accoppia|corteggia|valuta un pretendente|volo nuziale)/],
  ['coi piccoli', /^(allatta|imbecca|cova|porta cibo)/],
  ['in duello', /^(si scontra|si batte|fa a pugni|carica|si difende|accorre)/],
  ['in cura di sé', /^(si (gratta|stira|lecca|lava|rotola|liscia))/],
  ['in fuga', /^(fugge|corre al riparo|guizza via)/],
  ['al lavoro', /^(scava|seppellisce|costruisce|tesse|avvolge)/],
];
export interface Voce {
  /** La prima volta: quando, e in quale prato. */
  quando: number;
  prato: string;
  gesti: string[];
}
export interface Istantanea {
  img: string;
  quando: number;
  prato: string;
  t: number;
  testo: string;
  who: number;
  /** L'ha voluta chi guarda: non lascia il posto a quelle scattate da sole. */
  mia?: boolean;
}
const SPECIE = (Object.keys(ANIMALS) as Kind[]).filter((k) => k !== 'uovo');
const VISTI = 'ecosim.album';
const FOTO = 'ecosim.istantanee';
const QUANTE = 24;

const leggi = <T>(k: string, vuoto: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? vuoto;
  } catch {
    return vuoto;
  }
};

/** Ciò che chi guarda ha visto coi suoi occhi, in tutti i suoi prati: le specie, i loro gesti, i momenti da tenere. */
export class Album {
  readonly specie = SPECIE;
  visti: Partial<Record<Kind, Voce>> = leggi(VISTI, {});
  foto: Istantanea[] = leggi(FOTO, []);
  versione = 0;
  private fissi = new Map<number, number>();
  private ritratte = new Set<string>();
  private ultima = -1e9;

  get quanti(): number {
    return SPECIE.filter((k) => this.visti[k]).length;
  }

  /** Quanto è grande sullo schermo, in pixel; zero se non si vede. */
  private grande(r: Renderer, a: Animal): number {
    if (hidden(a)) return 0;
    const [x, y] = r.toScreen(a.x, a.y, a.z);
    if (x < r.width * 0.12 || x > r.width * 0.88 || y < r.height * 0.1 || y > r.height * 0.9) return 0;
    return r.scala(a.x, a.y) * (isBeast(a) ? SIZE[a.kind] : 2.6);
  }

  /** Ogni mezzo secondo: chi resta ben visibile per un po' è stato visto davvero. Rende le novità. */
  osserva(w: World, r: Renderer): { kind: Kind; gesto: string }[] {
    const nuovi: { kind: Kind; gesto: string }[] = [];
    if (r.cam.zoom < 6) {
      this.fissi.clear();
      return nuovi;
    }
    const largo = (r.width * 1.4) / r.cam.zoom + 30;
    const ora = new Map<number, number>();
    for (const a of w.animals) {
      if (a.kind === 'uovo' || Math.abs(a.x - r.cam.x) > largo || Math.abs(a.y - r.cam.y) > largo || this.grande(r, a) < 42) continue;
      const n = (this.fissi.get(a.id) ?? 0) + 1;
      ora.set(a.id, n);
      if (n < 3) continue;
      let v = this.visti[a.kind];
      if (!v) {
        this.visti[a.kind] = v = { quando: Date.now(), prato: w.code, gesti: [] };
        nuovi.push({ kind: a.kind, gesto: '' });
      }
      const g = GESTI.find(([nome, re]) => re.test(a.state) && !v.gesti.includes(nome));
      if (!g) continue;
      v.gesti.push(g[0]);
      nuovi.push({ kind: a.kind, gesto: g[0] });
    }
    this.fissi = ora;
    if (nuovi.length) this.salva();
    return nuovi;
  }

  /** Il momento in corso che vale una fotografia, se è ben inquadrato e non se n'è appena scattata un'altra. */
  momento(w: World, r: Renderer, ora: number): { testo: string; who: number } | null {
    if (ora - this.ultima < 45 || r.cam.zoom < 7) return null;
    for (const s of w.scenes) {
      if (s.weight < 7 || w.time - s.t > 3 || this.ritratte.has(s.key)) continue;
      const a = w.animal(s.id);
      if (!a || this.grande(r, a) < 90) continue;
      this.ritratte.add(s.key);
      this.ultima = ora;
      return { testo: s.text, who: s.id };
    }
    return null;
  }

  /** Va chiamato subito dopo il disegno, finché il quadro è ancora sulla tela. */
  scatta(w: World, tela: HTMLCanvasElement, testo: string, who: number, mia: boolean): void {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 288;
    const g = c.getContext('2d')!;
    const k = Math.min(tela.width / 512, tela.height / 288) * 0.8;
    g.imageSmoothingQuality = 'high';
    g.drawImage(tela, (tela.width - 512 * k) / 2, (tela.height - 288 * k) / 2, 512 * k, 288 * k, 0, 0, 512, 288);
    this.foto.unshift({ img: c.toDataURL('image/jpeg', 0.74), quando: Date.now(), prato: w.code, t: w.time, testo, who, mia });
    while (this.foto.length > QUANTE) {
      const i = this.foto.map((f) => !f.mia).lastIndexOf(true);
      this.foto.splice(i > 0 ? i : this.foto.length - 1, 1);
    }
    this.salva();
  }
  togli(f: Istantanea): void {
    this.foto = this.foto.filter((o) => o !== f);
    this.salva();
  }

  private salva(): void {
    this.versione++;
    try {
      localStorage.setItem(VISTI, JSON.stringify(this.visti));
      localStorage.setItem(FOTO, JSON.stringify(this.foto));
    } catch {
      // Lo spazio è finito: resta tutto fino alla chiusura.
    }
  }
}
