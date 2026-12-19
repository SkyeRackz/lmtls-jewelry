import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:3001' } },
  // The local server serves public assets directly; avoid duplicating large CAD assets.
  build: { copyPublicDir: false, rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
});
