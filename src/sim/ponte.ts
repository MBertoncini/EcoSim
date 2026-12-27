import type { Meta } from '../ui/archivio.ts';
import { snapshot } from './memoria.ts';
import type { Richiesta, Risposta } from './operaio.ts';
import { Specchio } from './specchio.ts';
import { DAY, DT, type World } from './world.ts';

type Notizia = Extract<Risposta, { cosa: 'notizie' }>;

/** Il filo tra chi disegna e il prato, che vive su un altro core. */
export class Ponte {
  /** Quanti secondi di vita copre il tratto che si sta disegnando. */
  span = DT;
  /** Misure dell'ultimo tratto, in millisecondi. */
  readonly tempi = { passi: 0, simulazione: 0, racconto: 0, specchio: 0, attese: 0 };
  private worker: Worker;
  private mirror: Specchio | null = null;
  private turno = 0;
  private queue: Notizia[] = [];
  /** Passi chiesti e non ancora mostrati, e richieste in viaggio. */
  private ahead = 0;
  private debt = 0;
  /** Tempo perso ad aspettare l'altro core, da recuperare, e la velocità a cui si è perso. */
  private late = 0;
  private pace = 0;
  private spare: ArrayBuffer[] = [];
  private asked = 0;
  private waiting = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>();
  private broken = false;
  private fail: (why: string) => void;

  constructor(fail: (why: string) => void) {
    this.fail = fail;
    this.worker = new Worker(new URL('./operaio.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<Risposta>) => {
      const r = e.data;
      if (r.cosa === 'esito') {
        const who = this.waiting.get(r.di);
        this.waiting.delete(r.di);
        if (r.errore === undefined) who?.ok(r.esito);
        else who?.no(new Error(r.errore));
      } else if (r.turno === this.turno) this.queue.push(r);
      else this.spare.push(r.dati);
    };
    this.worker.onerror = (e) => {
      this.broken = true;
      for (const { no } of this.waiting.values()) no(new Error(e.message));
      this.waiting.clear();
      fail(e.message);
    };
  }

  private tell(r: Richiesta, give: Transferable[] = []): void {
    this.worker.postMessage(r, give);
  }
  private ask<T>(make: (di: number) => Richiesta): Promise<T> {
    if (this.broken) return Promise.reject(new Error('La simulazione si è fermata'));
    return new Promise<T>((ok, no) => {
      const di = ++this.asked;
      this.waiting.set(di, { ok: ok as (v: unknown) => void, no });
      this.tell(make(di));
    });
  }
  private steps(n: number): void {
    const vecchio = this.spare.pop();
    this.spare.length = Math.min(this.spare.length, 8);
    this.ahead += n;
    this.tell({ cosa: 'passi', n, vecchio }, vecchio ? [vecchio] : []);
  }

  /** `w` diventa la copia da disegnare. Un prato appena nato l'altro core lo rifà da solo, uguale; uno già vissuto va mandato. */
  apri(w: World, nuovo: boolean): void {
    this.turno++;
    for (const q of this.queue) this.spare.push(q.dati);
    this.queue = [];
    this.ahead = 0;
    this.debt = 0;
    this.late = 0;
    this.span = DT;
    this.tell({ cosa: 'apri', turno: this.turno, code: w.code, saved: nuovo ? null : snapshot(w) });
    this.mirror = new Specchio(w);
  }

  private show(q: Notizia): void {
    const t = performance.now();
    try {
      this.mirror!.aggiorna(q);
    } catch (e) {
      // Il prato vero è salvo: si ferma solo la copia, e riaprendolo se ne fa un'altra.
      this.mirror = null;
      this.fail(e instanceof Error ? e.message : String(e));
    }
    this.tempi.specchio = performance.now() - t;
    this.tempi.passi = q.n;
    this.tempi.simulazione = q.ms;
    this.tempi.racconto = q.racconto;
    this.ahead -= q.n;
    if (q.n) this.span = q.n * DT;
    this.spare.push(q.dati);
  }

  /** Fa scorrere il tempo e dice a che punto si è, 0..1, tra la penultima e l'ultima notizia. */
  avanza(dt: number, speed: number): number {
    if (!this.mirror || this.broken) return 1;
    // In pausa si mostra comunque l'effetto di un comando.
    if (!speed) {
      const last = this.queue.map((q) => q.n).lastIndexOf(0);
      for (const q of this.queue.splice(0, last + 1)) {
        if (this.mirror) this.show(q);
        this.debt = this.span;
      }
      return Math.min(1, this.debt / this.span);
    }
    if (speed !== this.pace) {
      this.pace = speed;
      this.late = 0;
    }
    // Di giorno, con tutti svegli, un passo costa il doppio che di notte: ciò che si perde allora si recupera dopo, poco per volta.
    const back = this.queue.length > 1 ? Math.min(this.late, dt * speed * 0.35) : 0;
    this.late -= back;
    this.debt += dt * speed + back;
    while (this.mirror && (this.debt >= this.span || (this.queue.length && !this.queue[0].n))) {
      const q = this.queue.shift();
      if (!q) {
        // L'altro core è indietro: il tempo del prato aspetta, il disegno no.
        this.late = Math.min(DAY, this.late + this.debt - this.span);
        this.debt = this.span;
        this.tempi.attese++;
        break;
      }
      const past = this.span;
      this.show(q);
      if (q.n) this.debt -= past;
    }
    // Di corsa si raccontano più passi per volta; la scorta copre i passi più lenti.
    const n = speed > 8 ? 4 : 1;
    const stock = Math.max(2, Math.ceil(speed * 1.2));
    while (this.ahead < stock) this.steps(n);
    return Math.min(1, this.debt / this.span);
  }

  segui(id: number): void {
    this.tell({ cosa: 'segui', id });
  }
  private order(r: Richiesta): void {
    this.tell(r);
    this.steps(0);
  }
  pioggia(): void {
    this.order({ cosa: 'pioggia' });
  }
  siccita(): void {
    this.order({ cosa: 'siccita' });
  }
  spruzza(x: number, y: number): void {
    this.order({ cosa: 'spruzza', x, y });
  }
  libera(chi: 'coccinella' | 'farfalla' | 'vespa', x: number, y: number): void {
    this.order({ cosa: 'libera', chi, x, y });
  }
  semina(x: number, y: number): Promise<boolean> {
    const done = this.ask<boolean>((di) => ({ cosa: 'semina', di, x, y }));
    this.steps(0);
    return done;
  }
  /** Salva dall'altro core: il disegno non si ferma. */
  salva(meta: Meta): Promise<void> {
    return this.ask((di) => ({ cosa: 'salva', di, meta }));
  }
  esporta(): Promise<Blob> {
    return this.ask((di) => ({ cosa: 'esporta', di }));
  }
  /** Porta avanti il prato di `secs` secondi e aspetta che la copia lo raggiunga. */
  async salta(secs: number): Promise<void> {
    this.steps(Math.round(secs / DT));
    const mine = this.turno;
    while (this.ahead > 0 && mine === this.turno && !this.broken) {
      await new Promise((r) => setTimeout(r, 5));
      for (const q of this.queue.splice(0)) if (this.mirror) this.show(q);
      if (!this.mirror) return;
    }
    this.debt = this.span;
    this.late = 0;
  }
}
