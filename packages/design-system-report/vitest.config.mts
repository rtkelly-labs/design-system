import { defineConfig } from 'vitest/config';

/**
 * Two suites. The generator's tests drive esbuild, `react-dom/server` or a spawned compiler, and none of them wants
 * a DOM. A component's test is a `.test.tsx`, and runs as the design system's own do: in jsdom, with its set-up file.
 */
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'generator', environment: 'node', include: ['src/**/*.test.ts', 'reports/*.test.ts'] } },
      {
        test: {
          name: 'components',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['../design-system/src/test-setup.ts'],
        },
      },
    ],
  },
});
