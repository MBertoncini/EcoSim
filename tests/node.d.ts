/** Il poco di Node che serve ai test, senza installarne tutti i tipi. */
declare module 'node:worker_threads' {
  export const workerData: unknown;
  export const parentPort: { postMessage(value: unknown): void } | null;
  export class Worker {
    constructor(file: URL, options?: { workerData?: unknown; execArgv?: string[] });
    once(event: 'message', listener: (value: any) => void): this;
    once(event: 'error', listener: (error: Error) => void): this;
    once(event: 'exit', listener: (code: number) => void): this;
  }
}
