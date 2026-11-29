import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev`  → dev harness (index.html + mock hass)
// `npm run build` → one self-contained ES module, dist/ha-dash.js, for /config/www/
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    lib: { entry: 'src/card.tsx', formats: ['es'], fileName: () => 'ha-dash.js' },
    assetsInlineLimit: 200_000, // inline the Inter font so the bundle has no external requests
    cssCodeSplit: false,
    sourcemap: false,
  },
});
