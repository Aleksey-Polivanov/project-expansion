import { defineConfig } from 'vite';

export default defineConfig({
  root: 'examples/playground',
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  build: { outDir: '../../example-dist', emptyOutDir: true },
});
