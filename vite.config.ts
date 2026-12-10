import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Offline-first: no CDN fonts, no external requests. Everything is bundled.
export default defineConfig({
  base: './',
  plugins: [react()],
  // 开发服务器同时监听 127.0.0.1 与 localhost（Windows 上 localhost 常解析到 ::1）。
  server: { host: true, port: 5199, strictPort: true },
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
