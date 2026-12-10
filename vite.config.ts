import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Offline-first: no CDN fonts, no external requests. Everything is bundled.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5199, strictPort: true },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 8192,
    sourcemap: false,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    css: false,
  },
});
