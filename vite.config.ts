import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages subpath deployment: override with --base or BASE_PATH env.
const base = process.env.BASE_PATH || '/tiger-head-2027/';

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  worker: {
    format: 'es',
  },
});
