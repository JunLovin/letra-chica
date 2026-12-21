import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  base: './',
  publicDir: '../data',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    copyPublicDir: false,
  },
});
