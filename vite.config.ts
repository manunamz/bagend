import { defineConfig } from 'vite';

// three.js is most of the bundle; it is one chunk and loads once. The addons import 'three'
// themselves, so it is deduped or two copies load.
export default defineConfig({
  resolve: { dedupe: ['three'] },
  build: { chunkSizeWarningLimit: 1100 },
});
