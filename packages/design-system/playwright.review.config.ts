import { availableParallelism } from 'node:os';
import { defineConfig, devices } from '@playwright/test';

/**
 * Two builds of Storybook drawn side by side, for `pnpm review:visual`, which builds them and sets the environment.
 *
 * A project for each side, so one run draws both on the same machine at the same time: whatever the fonts and the
 * browser are, they are the same on both, and what differs is the change. That is also why it is not tied to Linux.
 *
 * Nothing is asserted and no image is kept (ADR 0009).
 */
const PORTS = { before: 8104, after: 8105 };

const root = process.env.REVIEW_DIR;
if (!root) throw new Error('Run `pnpm review:visual`, which builds both sides first.');

export default defineConfig({
  testDir: './tests',
  testMatch: /stills\.spec\.ts$/,
  fullyParallel: true,
  // It waits more than it works, so more than Playwright's half of the cores. `playwright.walkthrough.config.ts` measured it.
  workers: Math.ceil(availableParallelism() * 1.5),
  reporter: [['dot']],
  outputDir: `${root}/results`,
  timeout: 60_000,
  projects: Object.entries(PORTS).map(([name, port]) => ({
    name,
    use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}`, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  })),
  webServer: Object.entries(PORTS).map(([name, port]) => ({
    // Without `cleanUrls: false` it rewrites /iframe.html and drops the query, and with it the story's id.
    command: `npx serve "${root}/storybook-${name}" -p ${port} --config "${import.meta.dirname}/serve.json"`,
    url: `http://localhost:${port}`,
    timeout: 120_000,
  })),
});
