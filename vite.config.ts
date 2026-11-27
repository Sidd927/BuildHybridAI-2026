import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'esnext',
    // Lets the service worker precache lazily loaded chunks (PDF.js + worker) for offline use
    manifest: 'asset-manifest.json',
    rollupOptions: {
      output: {
        // Long-term-cacheable vendor chunks
        manualChunks(id) {
          if (/node_modules[\\/]@?firebase[\\/]/.test(id)) return 'firebase-vendor';
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react-vendor';
          return undefined;
        },
      },
    },
  },
});
