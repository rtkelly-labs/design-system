/**
 * Every sample has its story, and every story draws: `pnpm check:stories`, after `pnpm build-storybook`.
 *
 * It opens each one on both levels in the built Storybook and fails on one that throws, or that asks for a file that is
 * not there. It then draws each at every density, on a phone and on a desk, and fails on one that grows sideways, or on
 * an app of the desktop whose controls do not follow, or whose title is the window's again. It draws a translated sample
 * (`TRANSLATED`) in every language too, and fails on one that throws, says what it says in English, or fits worse. It has a workflow of its own (`samples-storybook.yml`), outside the required check.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChromium } from '../harness/compendium/capture.ts';
import { serveStatic } from '../harness/static.ts';
import { LANGUAGES, TRANSLATED, directionOf } from '../src/languages/languages.ts';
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

/** How high the same controls are at each density, and how far the page goes past its side. */
const measure = async () => {
  await document.fonts.ready;
  const root = document.documentElement;
  const controls = [...document.querySelectorAll('button, input, [role=tab], [role=combobox]')]
    .filter((one) => one.checkVisibility({ visibilityProperty: true }) && one.offsetWidth > 2);
  return ['compact', 'standard', 'roomy'].map((density) => {
    root.setAttribute('data-a11y-density', density);
    return { high: controls.reduce((sum, one) => sum + one.offsetHeight, 0), past: root.scrollWidth - innerWidth };
  });
};
const sizes = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];
const widths = SAMPLES.flatMap((sample) => sizes.map((viewport) => ({ sample, viewport })));

/** The apps, by the dock's buttons. */
const desktop = await browser.newPage({ viewport: sizes[1] });
await desktop.goto(`http://127.0.0.1:${PORT}/iframe.html?id=${storyId(SAMPLES.find(({ slug }) => slug === 'desktop'))}&viewMode=story`);
await desktop.locator('[id^=dock-]').first().waitFor({ state: 'attached', timeout: 15_000 });
const apps = await desktop.locator('[id^=dock-]').evaluateAll((all) => all.map(({ id }) => id.replace('dock-', '')));
await desktop.close();

async function densities() {
  for (let next = widths.shift(); next; next = widths.shift()) {
    const { sample, viewport } = next;
    // Without motion, so that a height is not measured on its way.
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    await page.goto(`http://127.0.0.1:${PORT}/iframe.html?id=${storyId(sample)}&viewMode=story`);
    await page.locator('body.sb-show-main #storybook-root > *').first().waitFor({ timeout: 15_000 });
    const [compact, standard, roomy] = await page.evaluate(measure);
    const say = (what) => problems.push(`${sample.slug} at ${viewport.width}px: ${what}`);
    if (apps.includes(sample.slug) && standard.high > 0 && !(compact.high < standard.high && standard.high < roomy.high)) say(`its controls do not follow the density (${compact.high}, ${standard.high} and ${roomy.high}px in all)`);
    if (Math.max(compact.past, roomy.past) > Math.max(standard.past, 0)) say('a density makes the page wider than the window');
    const said = apps.includes(sample.slug) && await page.evaluate((titles) => {
      document.documentElement.setAttribute('data-embed', 'window');
      // Only for a screen reader (`sr-only`), by itself or in something that is.
      const unseen = (one) => one !== null && ((one.offsetHeight <= 1 && getComputedStyle(one).position === 'absolute') || unseen(one.parentElement));
      return [...document.querySelectorAll('h1, h2')].some((one) => !unseen(one) && titles.includes(one.textContent.trim().toLowerCase()));
    }, [sample.title, sample.heading ?? sample.title].map((title) => title.toLowerCase()));
    if (said) say("its title repeats the window's (`SAID_ABOVE`)");
    await page.close();
  }
}

const readings = TRANSLATED.flatMap((slug) => sizes.map((viewport) => ({ sample: SAMPLES.find((one) => one.slug === slug), viewport })));

/** Every tab of a sample, in English and then in each language: what it says, and how far the page goes past its side. */
async function languages() {
  for (let next = readings.shift(); next; next = readings.shift()) {
    const { sample, viewport } = next;
    const seen = {};
    for (const language of ['en', ...Object.keys(LANGUAGES)]) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
      const say = (what) => problems.push(`${sample.slug} in ${LANGUAGES[language] ?? 'English'} at ${viewport.width}px: ${what}`);
      page.on('pageerror', (error) => say(error.message));
      await page.goto(`http://127.0.0.1:${PORT}/iframe.html?id=${storyId(sample)}&viewMode=story&globals=language:${language};direction:${directionOf(language)}`);
      const drew = await page.locator('body.sb-show-main #storybook-root > *').first().waitFor({ timeout: 15_000 }).then(() => true, () => say('it did not draw'));
      if (!drew) continue;
      const tabs = page.getByRole('tab');
      seen[language] = [];
      for (let at = 0; at < Math.max(1, await tabs.count()); at += 1) {
        // By the keyboard's way in: on a phone an arrow may stand over the tab.
        if (await tabs.count()) await tabs.nth(at).evaluate((tab) => tab.click());
        seen[language].push(await page.evaluate(async () => {
          await new Promise(requestAnimationFrame);
          await document.fonts.ready;
          await new Promise(requestAnimationFrame);
          const root = document.documentElement;
          return { text: document.querySelector('#storybook-root').innerText, past: root.scrollWidth - innerWidth };
        }));
        const [own, english] = [seen[language][at], seen.en?.[at]];
        if (/undefined|NaN|\[object/.test(own.text)) say(`tab ${at + 1} says ${own.text.match(/.*(undefined|NaN|\[object).*/)[0]}`);
        if (language === 'en' || !english) continue;
        if (own.text === english.text) say(`tab ${at + 1} is still English`);
        if (own.past > Math.max(english.past, 0)) say(`tab ${at + 1} is ${own.past}px wider than the window`);
      }
      await page.close();
    }
  }
}

await Promise.all(Array.from({ length: 4 }, worker));
await Promise.all(Array.from({ length: 4 }, densities));
await Promise.all(Array.from({ length: 2 }, languages));
await browser.close();
await new Promise((resolve) => server.close(resolve));

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${wanted.size} samples have a story, and all ${count} drew, on both levels. The desktop's apps follow the density. ${TRANSLATED.join(', ')} drew in ${Object.values(LANGUAGES).join(', ')}.`);
