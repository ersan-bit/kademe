import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    chunkSizeWarningLimit: 1200,
    // index.html: KADEME programı; yarisma.html: çevrimiçi yarışma (KADEME Kapışması)
    rollupOptions: { input: { main: 'index.html', yarisma: 'yarisma.html' } },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
