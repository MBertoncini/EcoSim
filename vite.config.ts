import { defineConfig } from 'vitest/config';

// Percorsi relativi: la build funziona anche in una sottocartella (es. GitHub Pages).
export default defineConfig({ base: './', server: { port: 5183 }, test: { testTimeout: 120000, hookTimeout: 120000 } });
