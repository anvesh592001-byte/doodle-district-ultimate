import { defineConfig } from 'vite';

// Relative base so the built bundle works on any static host (Vercel, nginx, file://-style roots).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1500,
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    // dev server is also reachable through the sandbox preview host (*-<id>.e2b.app)
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
});
