/**
 * Builds scenes nobody wrote, one random edit at a time, and measures every one of them
 * (`tests/composition/`). Then it shrinks what it found to the smallest scene that still has it, and
 * tries each composition rule on scenes that break it.
 *
 * An instrument, not a gate. Unlike `test:explore`, a run repeats exactly: a seed is a walk, and the
 * same seeds on the same browser find the same things.
 *
 *   pnpm test:compose                         60 walks of 24 edits
 *   pnpm test:compose --seeds 400             more of them
 *   pnpm test:compose --from 1000             other seeds: what nobody has looked at yet
 *   pnpm test:compose --seed 17               one walk, step by step
 *   pnpm test:compose --rules                 try each rule 200 times, on seeds from 60,000
 *   pnpm test:compose --rules --pin           and keep what they came to in `verdicts.json`
 *   pnpm test:compose --room                  the least width each part can be given
 *   pnpm test:compose --pin                   keep what a run finds in `known.json`
 *   pnpm test:compose --check                 fail on a defect that is not there, or is and was fixed
 *
 * Findings go to `temp/composition/` at the repo root, as JSON and as a page to read.
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { build, preview } from 'vite';
import { RULES, settle } from '../tests/composition/rules.ts';
import { PARTS, PART_NAMES } from '../tests/composition/vocabulary.ts';
import { walk } from '../tests/composition/walk.ts';
import { compositionReport } from './compose-report.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(ROOT, '../../temp/composition');
// Its own, so that two runs do not build over each other.
const HARNESS = mkdtempSync(path.join(tmpdir(), 'composition-'));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: {
    seeds: { type: 'string', default: '60' },
    steps: { type: 'string', default: '24' },
    from: { type: 'string' },
    seed: { type: 'string' },
    rules: { type: 'boolean', default: false },
    tries: { type: 'string', default: '200' },
    room: { type: 'boolean', default: false },
    pin: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    pages: { type: 'string', default: '8' },
  },
});
const steps = Number(values.steps);
const tries = Number(values.tries);
const from = Number(values.from ?? (values.rules ? 60_000 : 1));
const seeds = values.seed ? [Number(values.seed)] : Array.from({ length: Number(values.seeds) }, (_, at) => from + at);

/** A seed keeps one window for its whole walk, so a media query is as fixed as the rest of it. */
const WINDOWS = [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1280, height: 900 }];
const windowOf = (seed) => WINDOWS[seed % WINDOWS.length];

/** How many different scenes with one finding are shrunk. Past a few they come down to the same ones. */
const SHRUNK_EACH = 6;

mkdirSync(OUT, { recursive: true });
await build({
  root: path.join(ROOT, 'tests/composition/harness'), configFile: false, logLevel: 'error', plugins: [tailwindcss()],
  build: { outDir: HARNESS, emptyOutDir: true, target: 'esnext', minify: false, chunkSizeWarningLimit: 10_000 },
});
const server = await preview({ root: ROOT, configFile: false, logLevel: 'silent', build: { outDir: HARNESS }, preview: { port: 8105 } });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

async function open(size, deviceScaleFactor = 1) {
  const context = await browser.newContext({ viewport: size, reducedMotion: 'reduce', deviceScaleFactor });
  const page = await context.newPage();
  page.on('pageerror', (error) => { console.error(`page error: ${error.message}`); });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.compose !== undefined);
  return page;
}

/** Runs `work` over `items`, a few pages at a time, each item in the window its seed has. Results keep the items' order. */
async function each(items, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(Number(values.pages), items.length) }, async () => {
    const pages = new Map();
    for (let at = next++; at < items.length; at = next++) {
      const size = windowOf(items[at].seed);
      if (!pages.has(size.width)) pages.set(size.width, await open(size));
      results[at] = await work(pages.get(size.width), items[at]);
    }
    for (const page of pages.values()) await page.context().close();
  }));
  return results;
}

const started = performance.now();
const seconds = () => `${Math.round((performance.now() - started) / 1000)}s`;

if (values.rules) {
  await tryRules();
  await finish();
}
if (values.room) {
  await measureRoom();
  await finish();
}

/**
 * The defects already known, each as its smallest scene. A scene is kept and not a seed, because a
 * seed means another walk as soon as a part joins the vocabulary, and a scene goes on meaning itself.
 *
 * `open` is there today. `held` was, and is fixed, and must not come back.
 */
const KNOWN = path.join(ROOT, 'tests/composition/known.json');
const known = existsSync(KNOWN) ? JSON.parse(readFileSync(KNOWN, 'utf8')) : [];
const problems = [];
if (values.pin || values.check) {
  const there = await each(known.map((one) => ({ ...one, seed: WINDOWS.findIndex((size) => size.width === one.width) })), (page, one) => (
    page.evaluate(([scene, key, change]) => window.compose.has(scene, key, change), [one.scene, one.key, one.change])));
  for (const [at, one] of known.entries()) {
    if (one.state === 'open' && !there[at]) {
      if (values.pin) one.state = 'held';
      else problems.push(`fixed, so hold it with --pin: ${one.key}\n    ${one.line}`);
    }
    if (one.state === 'held' && there[at]) problems.push(`it is back: ${one.key}\n    ${one.width}px  ${one.line}`);
  }
}

const walks = await each(seeds.map((seed) => ({ seed })), async (page, { seed }) => (
  { seed, width: windowOf(seed).width, steps: await page.evaluate(([one, count]) => window.compose.walk(one, count), [seed, steps]) }
));
const scenes = walks.reduce((sum, one) => sum + one.steps.length, 0);
console.log(`${scenes} scenes from ${seeds.length} walks in ${seconds()}`);

if (values.seed) {
  for (const [at, step] of walks[0].steps.entries()) {
    const old = new Set(walks[0].steps[at - 1]?.found.map((one) => `${one.key} ${one.id}`));
    console.log(`${String(at + 1).padStart(3)}  ${step.edit}`);
    for (const one of step.found) if (!old.has(`${one.key} ${one.id}`)) console.log(`       + ${one.check}: ${one.detail}`);
  }
  await finish();
}

/** How often each comes up, the most often first. */
function count(keys) {
  const times = {};
  for (const key of keys) times[key] = (times[key] ?? 0) + 1;
  return Object.fromEntries(Object.entries(times).sort(([, a], [, b]) => b - a));
}

/** Findings by key: how many scenes have each, and the first scene of each walk that does. */
const byKey = new Map();
for (const { seed, width, steps: taken } of walks) {
  for (const [at, step] of taken.entries()) {
    for (const found of new Map(step.found.map((one) => [one.key, one])).values()) {
      const entry = byKey.get(found.key) ?? { key: found.key, check: found.check, scenes: 0, first: [] };
      entry.scenes += 1;
      if (!entry.first.some((one) => one.seed === seed)) entry.first.push({ seed, width, step: at + 1, edit: step.edit, scene: step.scene, found });
      byKey.set(found.key, entry);
    }
  }
}

const findings = [...byKey.values()].sort((a, b) => b.first.length - a.first.length);
if (values.check) findings.splice(0, Infinity, ...findings.filter((entry) => !known.some((one) => one.key === entry.key)));
const work = findings.flatMap((entry) => entry.first.slice(0, SHRUNK_EACH).map((one) => ({ ...one, entry })));
const shrunk = await each(work, (page, one) => page.evaluate(([scene, found]) => window.compose.shrink(scene, found), [one.scene, one.found]));
for (const [at, { entry, seed, width, found }] of work.entries()) {
  const causes = (entry.causes ??= []);
  const same = causes.find((one) => one.line === shrunk[at].line);
  if (same) same.seeds.push(seed);
  else causes.push({ ...shrunk[at], width, seeds: [seed], change: found.change });
}
for (const entry of findings) {
  entry.walks = entry.first.length;
  delete entry.first;
  entry.causes.sort((a, b) => b.seeds.length - a.seeds.length);
  console.log(`\n${entry.key}  (${entry.walks} walks, ${entry.scenes} scenes)`);
  for (const cause of entry.causes.slice(0, 3)) console.log(`   ${cause.width}  ${cause.line}\n        ${cause.detail}`);
}

if (values.check) {
  for (const { key, causes: [cause] } of findings) problems.push(`new: ${key}\n    ${cause.width}px  ${cause.line}\n    ${cause.detail}`);
  console.log(problems.length ? `\n${problems.join('\n')}\n\n${problems.length} to look at.` : `\nNothing new. ${known.filter((one) => one.state === 'open').length} open, ${known.filter((one) => one.state === 'held').length} held.`);
}
if (values.pin) {
  for (const { key, causes: [{ width, line, scene, change }] } of findings) {
    if (!known.some((one) => one.key === key)) known.push({ key, state: 'open', width, line, scene, ...(change ? { change } : {}) });
  }
  known.sort((a, b) => a.key.localeCompare(b.key));
  writeFileSync(KNOWN, `[\n${known.map((one) => `  ${JSON.stringify(one)}`).join(',\n')}\n]\n`);
  console.log(`\n${known.length} pinned in ${path.relative(process.cwd(), KNOWN)}`);
}

const shots = await open(WINDOWS[0], 2);
for (const entry of findings) {
  const [cause] = entry.causes;
  await shots.setViewportSize(WINDOWS.find((one) => one.width === cause.width));
  const take = async (change) => {
    await shots.evaluate(([scene, to]) => window.compose.show(scene, to), [cause.scene, change]);
    return (await shots.locator('#scene').screenshot()).toString('base64');
  };
  entry.pictures = cause.change ? [await take(), await take(cause.change)] : [await take()];
}
const run = { scenes, walks: seeds.length, steps, from, findings };
writeFileSync(path.join(OUT, 'findings.json'), JSON.stringify({ ...run, findings: findings.map(({ pictures: _, ...entry }) => entry) }, null, 2));
writeFileSync(path.join(OUT, 'index.html'), compositionReport(run, triedBefore()));
console.log(`\n${findings.length} findings in ${seconds()}. ${path.relative(process.cwd(), path.join(OUT, 'index.html'))}`);
await finish(problems.length ? 1 : 0);

/** What `--rules` last left here, to show beside the findings. */
function triedBefore() {
  const file = path.join(OUT, 'rules.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
}

/**
 * What a rule's trials come to. The lines are drawn so that a rule is enforced only when breaking it
 * is usually a defect and keeping it usually ends that defect.
 *
 *   holds      half of what breaks it is a defect, and keeping it ends four in five
 *   default    breaking it is often harmless, but keeping it works and costs nothing: a good default
 *   weak       keeping it does not reliably help. Fix the component, or find the real rule
 *   idle       almost nothing that breaks it is a defect. If it held once, the cause is gone: retire it
 *   untried    too few scenes break it to say
 */
function verdict({ sites, had, gone, walks, worse }) {
  if (sites < 20 || (had > 0 && had < 5)) return had / sites < 0.05 && sites >= 20 ? 'idle' : 'untried';
  if (had / sites < 0.05) return 'idle';
  if (gone / had < 0.8) return 'weak';
  return had / sites >= 0.5 ? 'holds' : worse / walks <= 0.1 ? 'default' : 'weak';
}

/** Try each rule where it is broken, then keep them all. */
async function tryRules() {
  // One scene in a walk is much like the next, so each walk gives one. A walk costs nothing until it is
  // rendered, so each rule gets seeds until it has been tried enough.
  const last = (tries, as, test, begin) => {
    const out = [];
    for (let seed = from; out.length < tries && seed < from + 6000; seed++) {
      // Latest first, because a walk's scenes fill up as it goes.
      for (const { scene } of walk(seed, steps, begin).reverse()) {
        const next = as(scene);
        if (!test(next)) continue;
        out.push({ seed, scene: next });
        break;
      }
    }
    return out;
  };
  const share = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '-').padStart(4);
  const rules = [];
  for (const [id, rule] of Object.entries(RULES)) {
    const trials = await each(last(tries, (scene) => settle(scene, id), (scene) => rule.breaks(scene).length > 0, rule.begin), (page, one) => page.evaluate(([scene, name]) => window.compose.trial(scene, name), [one.scene, id]));
    const sites = trials.flatMap((one) => one.sites);
    const had = sites.filter((one) => one.had > 0);
    const gone = had.filter((one) => one.left === 0);
    const fresh = trials.flatMap((one) => one.fresh);
    const worse = trials.filter((one) => one.fresh.length > 0);
    rules.push({ id, says: rule.says, from: rule.from, walks: trials.length, sites: sites.length, had: had.length, gone: gone.length, worse: worse.length, fresh: count(fresh), still: count(sites.flatMap((one) => one.still)) });
    rules.at(-1).verdict = verdict(rules.at(-1));
    console.log(`${id.padEnd(30)} ${rules.at(-1).verdict.padEnd(9)} ${String(sites.length).padStart(4)} places in ${String(trials.length).padStart(3)} walks   defect ${share(had.length, sites.length)}   repaired ${share(gone.length, had.length)}   something new ${share(worse.length, trials.length)}`);
    if (worse.length / trials.length > 0.1) for (const [key, times] of Object.entries(rules.at(-1).fresh).slice(0, 4)) console.log(`     new ${String(times).padStart(3)}  ${key}`);
    if (rules.at(-1).verdict === 'weak') for (const [what, times] of Object.entries(rules.at(-1).still).slice(0, 4)) console.log(`   still ${String(times).padStart(3)}  ${what.slice(0, 150)}`);
  }
  const all = await each(last(tries, (scene) => scene, () => true), (page, one) => page.evaluate((scene) => window.compose.kept(scene), one.scene));
  const kept = {
    walks: all.length,
    clean: [all.filter((one) => one.before.length === 0).length, all.filter((one) => one.after.length === 0).length],
    defects: [all.reduce((sum, one) => sum + one.before.length, 0), all.reduce((sum, one) => sum + one.after.length, 0)],
    left: count(all.flatMap((one) => one.after)),
    was: count(all.flatMap((one) => one.before)),
  };
  console.log(`\nEvery rule kept, on the last scene of each walk: ${kept.defects[0]} defects to ${kept.defects[1]}, scenes with none ${share(kept.clean[0], kept.walks)} to ${share(kept.clean[1], kept.walks)}`);
  console.log(Object.entries(kept.left).slice(0, 25).map(([key, times]) => `   ${String(times).padStart(4)}  ${key}  (was ${kept.was[key] ?? 0})`).join('\n'));
  writeFileSync(path.join(OUT, 'rules.json'), JSON.stringify({ from, steps, rules, kept }, null, 2));
  if (values.pin) {
    // What `src/composition.test.ts` holds a rule's guard to.
    const lines = rules.map(({ id, verdict: is, walks, sites, had, gone, worse }) => `  ${JSON.stringify(id)}: ${JSON.stringify({ verdict: is, walks, sites, had, gone, worse })}`);
    writeFileSync(path.join(ROOT, 'tests/composition/verdicts.json'), `{\n${lines.join(',\n')}\n}\n`);
    console.log('\nVerdicts pinned.');
  }
}

/** The least width each part can be given, with usual words, in a desktop window. */
async function measureRoom() {
  const page = await open(WINDOWS[2]);
  const room = {};
  for (const part of PART_NAMES.filter((name) => PARTS[name].kind !== 'container')) {
    room[part] = await page.evaluate((name) => window.compose.room(name), part);
    console.log(`${part.padEnd(20)} ${room[part] === null ? 'never' : `${room[part]}px`}`);
  }
  writeFileSync(path.join(OUT, 'room.json'), JSON.stringify(room, null, 2));
}

async function finish(code = 0) {
  await browser.close();
  await server.close();
  rmSync(HARNESS, { recursive: true, force: true });
  process.exit(code);
}
