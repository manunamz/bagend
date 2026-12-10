import { defineConfig } from 'vite';

// three.js is most of the bundle; it is one chunk and loads once
export default defineConfig({
  build: { chunkSizeWarningLimit: 900 },
});
