/**
 * Captures every design-choice card as a PNG, per Level and per format, from a
 * served build:
 *
 *   pnpm build && pnpm start &        # http://localhost:8132
 *   pnpm cards                        # temp/cards/<card>.<level>.<format>.png
 *   pnpm cards http://localhost:8131  # ... or from `pnpm dev`
 *
 * Each card is a fixed frame in CSS pixels (`src/cards/formats.ts`), captured at
 * twice that: 1600x900, 1080x1350 and 1080x1080. Playwright is not a dependency
 * of this repo; the script uses whichever one the machine has.
 */

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLES } from '../src/samples/registry.ts';
import { CARD_FORMAT_IDS } from '../src/cards/formats.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.argv[2] ?? 'http://localhost:8132').replace(/\/$/, '');
const out = path.join(ROOT, 'temp/cards');
const LEVELS = ['midnight', 'sketch'];

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('pnpm cards needs Playwright on this machine (npm i -g playwright && npx playwright install chromium).');
  process.exit(1);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 2 });
let count = 0;
for (const sample of SAMPLES.filter((s) => s.group === 'cards')) {
  for (const level of LEVELS) {
    for (const format of CARD_FORMAT_IDS) {
      await page.goto(`${base}/${sample.slug}/?embed=1&level=${level}&format=${format}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const file = path.join(out, `${sample.slug.replace(/^card-/, '')}.${level}.${format}.png`);
      await page.locator('[data-card]').screenshot({ path: file });
      count += 1;
    }
  }
}
await browser.close();
console.log(`cards: ${count} PNGs in ${path.relative(ROOT, out)}/`);
