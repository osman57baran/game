import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { surum } = JSON.parse(readFileSync(new URL('./surum.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: './',
  define: { __APP_BUILD__: JSON.stringify(surum) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 120000,
  },
} as any);
