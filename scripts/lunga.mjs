/** Dodici anni di vita su tre mondi: npm run prova:lunga. Occupa tre core per parecchi minuti. */
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'tests/lungo.test.ts'], { stdio: 'inherit', env: { ...process.env, LUNGO: '1' } });
process.exit(r.status ?? 1);
