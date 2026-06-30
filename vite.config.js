import { defineConfig } from 'vite';

export default defineConfig({
  base: '/collinear/',
  server: {
    port: 3000,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
