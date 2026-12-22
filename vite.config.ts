import { defineConfig } from 'vitest/config';

// I mondi interi pesano sulla memoria: oltre i core fisici i test rallentano invece di accelerare.
// Percorsi relativi: la build funziona anche in una sottocartella (es. GitHub Pages).
export default defineConfig({ base: './', server: { port: 5183 }, test: { maxWorkers: '50%', testTimeout: 400000, hookTimeout: 400000 } });
