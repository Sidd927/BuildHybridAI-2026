import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Isolate unit tests from root .env.local so npm test is deterministic and offline
  envDir: path.resolve(import.meta.dirname, 'src/test'),
  ssr: {
    noExternal: true,
    resolve: {
      conditions: ['browser', 'module', 'import', 'default'],
    },
  },
  resolve: {
    alias: {
      'firebase/ai': path.resolve(
        import.meta.dirname,
        'node_modules/@firebase/ai/dist/esm/index.esm.js'
      ),
      '@firebase/ai': path.resolve(
        import.meta.dirname,
        'node_modules/@firebase/ai/dist/esm/index.esm.js'
      ),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setupEnv.ts'],
    server: {
      deps: {
        inline: true,
      },
    },
  },
});
