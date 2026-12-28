import { quadretto } from './ritratti.ts';

/** Il thread che dipinge i ritratti: ognuno costa un decimo di secondo, e la pagina non deve accorgersene. */
const ctx = self as unknown as { onmessage: (e: MessageEvent<{ k: string; px: Uint8Array; lato: number }>) => void; postMessage: (m: unknown, t: Transferable[]) => void };
ctx.onmessage = ({ data: { k, px, lato } }) => {
  const q = quadretto(px, lato);
  ctx.postMessage({ k, ...q }, [q.dati.buffer]);
};
