/**
 * Looks through the sandbox for combinations that do not fit: something wider
 * than its box, or controls of two heights on one line.
 *
 *   pnpm build && pnpm sandbox:sweep              100 of each pattern, at each width
 *   pnpm sandbox:sweep --count 500 --rules off    without the package's rules
 *   pnpm sandbox:sweep --pattern form
 *
 * An instrument, not a gate: it prints what it finds, each with a drawing to
 * open, and leaves you to say whether it is the package, the pattern or neither.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchChromium } from '../harness/compendium/capture.ts';
import { serveStatic } from '../harness/static.ts';
import { ADDRESS, WIDTHS } from '../src/apps/sandbox/address.ts';
import { PATTERNS } from '../src/apps/sandbox/draw.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: { count: { type: 'string', default: '100' }, pattern: { type: 'string' }, rules: { type: 'string', default: 'on' } },
});
const count = Number(values.count);
const patterns = PATTERNS.map((one) => one.value).filter((one) => !values.pattern || one === values.pattern);
if (!(count > 0) || patterns.length === 0) {
  console.error(`Give a count above zero, and a pattern that is one of: ${PATTERNS.map((one) => one.value).join(', ')}.`);
  process.exit(1);
}

const PORT = 8138;
const server = await serveStatic(path.join(ROOT, 'out'), PORT);
const browser = await launchChromium();
/** What was found, without its numbers and names, with how often and the first drawing that has it. */
const kinds = new Map();
let drawn = 0;

async function sweep({ value: width, px }) {
  const page = await browser.newPage({ viewport: { width: px, height: 900 } });
  await page.goto(`http://127.0.0.1:${PORT}/sandbox/?embed=1&only=1`);
  // Set by the page once it has drawn one and measured it.
  await page.locator('html[data-found]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const pattern of patterns) {
    for (let seed = 1; seed <= count; seed += 1) {
      const query = `pattern=${pattern}&seed=${seed}${values.rules === 'off' ? '&rules=off' : ''}`;
      const found = await page.evaluate(async ([search, event]) => {
        document.documentElement.dataset.found = '[]';
        history.replaceState(null, '', `?embed=1&only=1&${search}`);
        window.dispatchEvent(new Event(event));
        // One frame to draw it, one for what watches its size, and one to be told.
        for (let i = 0; i < 3; i += 1) await new Promise(requestAnimationFrame);
        return JSON.parse(document.documentElement.dataset.found);
      }, [query, ADDRESS]);
      drawn += 1;
      for (const one of found) {
        const kind = `${one.replace(/ “[^”]*”/g, '').replace(/\d+px/g, 'Npx')}`;
        const was = kinds.get(kind);
        kinds.set(kind, { times: (was?.times ?? 0) + 1, first: was?.first ?? one, seen: (was?.seen ?? new Set()).add(`${pattern} ${width}`), open: was?.open ?? `/sandbox/?pattern=${pattern}&open=${seed}${width === 'wide' ? '' : `&width=${width}`}${values.rules === 'off' ? '&rules=off' : ''}` });
      }
    }
  }
  await page.close();
}

try {
  await Promise.all(WIDTHS.map(sweep));
} finally {
  await browser.close();
  server.close();
}
for (const [kind, { times, first, open, seen }] of [...kinds].sort((a, b) => b[1].times - a[1].times)) console.log(`${String(times).padStart(5)}  ${kind}\n       ${first}\n       ${[...seen].sort().join(', ')}\n       ${open}`);
console.log(`${drawn} drawings, ${kinds.size} kinds of thing to look at.`);
