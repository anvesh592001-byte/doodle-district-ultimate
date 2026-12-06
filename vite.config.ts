import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Android WebView fetches module scripts in CORS mode and the virtual appassets
// origin doesn't answer preflights — `crossorigin` would blank the page there.
// On normal hosts same-origin fetches ignore the attribute, so stripping is safe.
function stripCrossorigin(): Plugin {
  return {
    name: 'strip-crossorigin',
    transformIndexHtml: (html) => html.replace(/ crossorigin/g, ''),
  };
}

// Relative base so the built bundle works on any static host (Vercel, nginx, file://-style roots).
// viteSingleFile inlines JS+CSS into index.html so the Android WebView only ever has to
// load ONE asset (index.html) — no subresource can 404 over the flutter asset scheme.
export default defineConfig({
  base: './',
  plugins: [stripCrossorigin(), viteSingleFile()],
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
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
