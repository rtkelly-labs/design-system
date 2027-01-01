import { defineConfig } from 'vitest/config';

/**
 * Unit tests beside the code, in jsdom, as the design system's are. The setup is the design system's own file and not a
 * copy: it unmounts after each test and puts back what a test replaced, and a second version of it would drift.
 */
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['../design-system/src/test-setup.ts'],
  },
});
