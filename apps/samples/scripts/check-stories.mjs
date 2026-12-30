/**
 * Every sample has its story, and every story draws: `pnpm check:stories`, after `pnpm build-storybook`.
 *
 * It opens each one on both levels in the built Storybook and fails on one that throws, or that asks for a file that is
 * not there. It has a workflow of its own (`samples-storybook.yml`), outside the required check.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChromium } from '../harness/compendium/capture.ts';
import { serveStatic } from '../harness/static.ts';
import { SAMPLES } from '../src/samples/registry.ts';
import { storyId } from '../src/stories/names.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../storybook-static');
const PORT = 8139;

const { entries } = JSON.parse(readFileSync(path.join(ROOT, 'index.json'), 'utf8'));
const wanted = new Map(SAMPLES.map((sample) => [storyId(sample), sample]));
const problems = [
  ...[...wanted].filter(([id]) => !entries[id]).map(([id, { slug }]) => `${slug} has no story: add one with the id ${id} to src/stories/`),
  ...[...wanted].filter(([id, { short, title }]) => entries[id] && entries[id].name !== (short ?? title)).map(([id, { short, title }]) => `${id} is named "${entries[id].name}", and the menu says "${short ?? title}"`),
  ...Object.keys(entries).filter((id) => !wanted.has(id)).map((id) => `${id} is the story of no sample in src/samples/registry.ts`),
];

const server = await serveStatic(ROOT, PORT);
const browser = await launchChromium();
const queue = Object.keys(entries).flatMap((id) => ['slate', 'sketch'].map((level) => ({ id, level })));
const count = queue.length;

async function worker() {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { id, level } = next;
    const page = await browser.newPage();
    const say = (what) => problems.push(`${id} on ${level}: ${what}`);
    page.on('pageerror', (error) => say(error.message));
    page.on('response', (response) => response.status() >= 400 && say(`${response.status()} for ${response.url()}`));
    await page.goto(`http://127.0.0.1:${PORT}/iframe.html?id=${id}&viewMode=story&globals=level:${level}`);
    // Storybook's own mark on the body, for a story that is up. One that threw gets another.
    await page.locator('body.sb-show-main #storybook-root > *').first().waitFor({ timeout: 15_000 }).catch(() => say('it did not draw'));
    // The desktop's windows are stories too.
    for (const frame of page.frames().slice(1)) await frame.locator('body.sb-show-main').waitFor({ timeout: 15_000 }).catch(() => say(`a window did not draw: ${frame.url()}`));
    const drawn = await page.locator('html').getAttribute('data-theme');
    if (drawn !== level) say(`it is drawn on ${drawn}`);
    await page.close();
  }
}

await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
await new Promise((resolve) => server.close(resolve));

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${wanted.size} samples have a story, and all ${count} drew, on both levels.`);
