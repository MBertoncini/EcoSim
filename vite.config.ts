import { defineConfig } from 'vitest/config';

// I mondi interi pesano sulla memoria: oltre i core fisici i test rallentano invece di accelerare.
// Percorsi relativi: la build funziona anche in una sottocartella (es. GitHub Pages).
// Con `--mode app` nasce la versione per il programma.
export default defineConfig(({ mode }) => ({ base: './', build: mode === 'app' ? { outDir: 'dist-app', target: 'esnext', chunkSizeWarningLimit: 2000, rolldownOptions: { input: ['index.html'] } } : {}, server: { port: 5183 }, test: { exclude: ['**/node_modules/**', '.claude/**'], maxWorkers: '50%', testTimeout: 900000, hookTimeout: 400000 } }));
