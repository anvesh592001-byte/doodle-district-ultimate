import { defineConfig, type Plugin } from 'vite';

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
export default defineConfig({
  base: './',
  plugins: [stripCrossorigin()],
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
