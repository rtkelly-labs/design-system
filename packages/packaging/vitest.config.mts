import { defineConfig } from 'vitest/config';

/** Node throughout: these tests read manifests, pack tarballs and build a fixture. None wants a DOM. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.mjs'],
  },
});
