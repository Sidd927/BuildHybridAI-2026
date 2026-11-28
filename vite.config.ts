import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { forbidDevSecretsInBundle } from './src/build/forbidDevSecrets';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), forbidDevSecretsInBundle(env.VITE_APPCHECK_DEBUG_TOKEN)],
    build: {
      target: 'esnext',
      // Lets the service worker precache lazily loaded chunks (PDF.js + worker) for offline use
      manifest: 'asset-manifest.json',
      rollupOptions: {
        output: {
          // Long-term-cacheable vendor chunks
          manualChunks(id: string) {
            if (/node_modules[\\/]@?firebase[\\/]/.test(id)) return 'firebase-vendor';
            if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react-vendor';
            return undefined;
          },
        },
      },
    },
  };
});
