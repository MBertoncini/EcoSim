// Il mondo per primo: gli altri file si richiamano a vicenda, e partendo da un altro punto qualche costante non esisterebbe ancora.
import { World } from './world.ts';
import { Archivio, toFile, type Meta } from '../ui/archivio.ts';
import { restore, snapshot, type Saved } from './memoria.ts';
import { Cronista, type Notizie } from './specchio.ts';

/** Ciò che chi disegna può chiedere a chi fa vivere il prato. `turno` cambia a ogni prato aperto. */
export type Richiesta =
  | { cosa: 'apri'; turno: number; code: string; saved: Saved | null }
  | { cosa: 'passi'; n: number; vecchio?: ArrayBuffer }
  | { cosa: 'segui'; id: number }
  | { cosa: 'pioggia' | 'siccita' }
  | { cosa: 'semina'; di: number; x: number; y: number }
  | { cosa: 'spruzza'; x: number; y: number }
  | { cosa: 'libera'; chi: 'coccinella' | 'farfalla' | 'vespa'; x: number; y: number }
  | { cosa: 'salva'; di: number; meta: Meta }
  | { cosa: 'esporta'; di: number };
export type Risposta =
  | ({ cosa: 'notizie'; turno: number; ms: number; racconto: number } & Notizie)
  | { cosa: 'esito'; di: number; esito?: unknown; errore?: string };

const ctx = self as unknown as { onmessage: (e: MessageEvent<Richiesta>) => void; postMessage: (m: Risposta, t?: Transferable[]) => void };
let w: World;
let cronista: Cronista;
let turno = 0;
let store: Promise<Archivio> | undefined;

/** Il lavoro lungo risponde quando ha finito; intanto il prato va avanti. */
const reply = (di: number, work: () => Promise<unknown>): void => {
  work().then(
    (esito) => ctx.postMessage({ cosa: 'esito', di, esito }),
    (err: unknown) => {
      console.error(err);
      ctx.postMessage({ cosa: 'esito', di, errore: err instanceof Error ? err.message : String(err) });
    },
  );
};

/** Il prato vive qui, su un core tutto suo: chi disegna riceve le notizie e non lo aspetta mai. */
ctx.onmessage = ({ data: r }) => {
  switch (r.cosa) {
    case 'apri':
      turno = r.turno;
      w = r.saved ? restore(r.saved) : new World(r.code);
      cronista = new Cronista(w);
      break;
    case 'passi': {
      const t0 = performance.now();
      for (let i = 0; i < r.n; i++) w.step();
      const t1 = performance.now();
      const n = cronista.racconta(r.vecchio);
      ctx.postMessage({ cosa: 'notizie', turno, ms: t1 - t0, racconto: performance.now() - t1, ...n }, [n.dati]);
      break;
    }
    case 'segui':
      cronista.segui = r.id;
      break;
    case 'pioggia':
      w.makeRain();
      break;
    case 'siccita':
      w.makeDrought();
      break;
    case 'semina': {
      const esito = w.sow(r.x, r.y);
      ctx.postMessage({ cosa: 'esito', di: r.di, esito });
      break;
    }
    case 'spruzza':
      w.spray(r.x, r.y);
      break;
    case 'libera':
      w.release(r.chi, r.x, r.y);
      break;
    case 'salva': {
      // La copia si fa appena l'archivio è pronto, tutta in una volta: il prato non può cambiare a metà.
      const mine = w;
      reply(r.di, async () => {
        const db = await (store ??= Archivio.open());
        await db.put({ ...r.meta, code: mine.code, saved: Date.now(), time: mine.time, plants: mine.plants.length, animals: mine.animals.length }, snapshot(mine));
      });
      break;
    }
    case 'esporta':
      reply(r.di, () => toFile(snapshot(w)));
      break;
  }
};
