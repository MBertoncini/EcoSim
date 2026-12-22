import { pack, unpack, type Saved } from '../sim/memoria.ts';

export interface Meta {
  code: string;
  /** Quando è stato salvato, in millisecondi. */
  saved: number;
  time: number;
  plants: number;
  animals: number;
  /** Miniatura della mappa. */
  map: string;
  view: { x: number; y: number; zoom: number };
}

const done = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

/** I prati salvati nel browser. L'indice è a parte, così l'elenco non carica i mondi interi. */
export class Archivio {
  private db: IDBDatabase;
  private constructor(db: IDBDatabase) {
    this.db = db;
  }

  static async open(): Promise<Archivio> {
    const r = indexedDB.open('ecosim', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('prati');
      r.result.createObjectStore('indice', { keyPath: 'code' });
    };
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('L’archivio non risponde')), 4000));
    const db = await Promise.race([done(r), late]);
    db.onversionchange = () => db.close();
    return new Archivio(db);
  }

  /** La copia avviene subito: al ritorno della funzione il mondo può già andare avanti. */
  put(meta: Meta, s: Saved): Promise<void> {
    return this.write((t) => {
      t.objectStore('prati').put(s, meta.code);
      t.objectStore('indice').put(meta);
    });
  }
  remove(code: string): Promise<void> {
    return this.write((t) => {
      t.objectStore('prati').delete(code);
      t.objectStore('indice').delete(code);
    });
  }
  async get(code: string): Promise<{ meta: Meta; saved: Saved } | null> {
    const t = this.db.transaction(['prati', 'indice']);
    const [saved, meta] = await Promise.all([done(t.objectStore('prati').get(code)), done(t.objectStore('indice').get(code))]);
    return saved && meta ? { meta, saved } : null;
  }
  /** Dal più recente. */
  async list(): Promise<Meta[]> {
    const all: Meta[] = await done(this.db.transaction('indice').objectStore('indice').getAll());
    return all.sort((a, b) => b.saved - a.saved);
  }

  private write(fn: (t: IDBTransaction) => void): Promise<void> {
    return new Promise((ok, no) => {
      const t = this.db.transaction(['prati', 'indice'], 'readwrite');
      t.oncomplete = () => ok();
      t.onabort = t.onerror = () => no(t.error);
      fn(t);
      // Se la pagina si sta chiudendo non c'è tempo da perdere.
      t.commit?.();
    });
  }
}

/** Un prato si salva da una scheda sola, altrimenti due copie si sovrascriverebbero a vicenda. */
export class Turno {
  private free: (() => void) | null = null;
  private count = 0;

  async take(code: string): Promise<boolean> {
    this.leave();
    const mine = ++this.count;
    if (!navigator.locks) return true;
    // Dopo un ricaricamento la vecchia pagina può metterci un attimo a lasciare il posto.
    const wait = new AbortController();
    const timer = setTimeout(() => wait.abort(), 1500);
    return new Promise((ok) => {
      navigator.locks
        .request(`ecosim:${code}`, { signal: wait.signal }, () => {
          clearTimeout(timer);
          ok(true);
          // Nel frattempo si è passati a un altro prato: il posto non serve più.
          if (mine !== this.count) return;
          return new Promise<void>((free) => (this.free = free));
        })
        .catch(() => ok(false));
    });
  }
  leave(): void {
    this.free?.();
    this.free = null;
  }
}

const LIMIT = 60_000_000;

export async function toFile(s: Saved): Promise<Blob> {
  const stream = new Blob([pack(s)]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
}

export async function fromFile(file: Blob): Promise<Saved> {
  if (file.size > LIMIT) throw new Error('Il file è troppo grande per essere un prato');
  try {
    return unpack(await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text());
  } catch {
    throw new Error('Questo file non è un prato di EcoSim, oppure è rovinato');
  }
}
