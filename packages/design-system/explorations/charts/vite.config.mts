import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({ root: import.meta.dirname, base: './', plugins: [tailwindcss()], build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 } });
