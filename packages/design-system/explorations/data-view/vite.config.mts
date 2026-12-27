import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname, base: './',
  // Tailwind looks for classes under the root, and the charts are beside it.
  plugins: [{ name: 'scan-charts', enforce: 'pre', transform: (code, id) => (id.endsWith('src/styles.css') ? `${code}\n@source "../explorations/charts";` : undefined) }, tailwindcss()],
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 },
});
