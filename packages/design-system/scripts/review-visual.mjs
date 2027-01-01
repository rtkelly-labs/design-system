#!/usr/bin/env node
/**
 * What did my change do to how things look? A page of every story it can reach, before and after.
 *
 *   pnpm review:visual                     since this branch left `origin/main`, with what is not committed yet
 *   pnpm review:visual --base HEAD         only what is not committed yet
 *   pnpm review:visual --level sketch      in another theme
 *   pnpm review:visual --all               every story, for a change to the theme or a stylesheet
 *
 * The evidence comment on a pull request draws the enrolled stories, one for most components. This draws every story
 * that imports what changed, on your machine, before there is a pull request. It is for looking, and gates nothing: no
 * picture is kept, and it exits 0 whatever it finds (ADR 0009).
 *
 * "Before" is a worktree of the base under the root `temp/`, kept so that the next run is quicker.
 */

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { compare } from 'reg-cli';

import { PACKAGE_ROOT, REPO_ROOT } from './repo-root.mjs';

const { values: options } = parseArgs({
  options: { base: { type: 'string', default: 'origin/main' }, level: { type: 'string', default: 'slate' }, all: { type: 'boolean', default: false } },
});

const OUT = path.join(REPO_ROOT, 'temp', 'review-visual');
const WORKTREE = path.join(OUT, 'worktree');
const git = (...args) => execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' }).trim();

/** Run to the end, quietly. What it printed is shown only when it fails. */
function run(command, args, { cwd = PACKAGE_ROOT, env = {}, show = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', show ? 'inherit' : 'pipe', show ? 'inherit' : 'pipe'] });
    let text = '';
    child.stdout?.on('data', (chunk) => { text += chunk; });
    child.stderr?.on('data', (chunk) => { text += chunk; });
    child.on('error', reject);
    child.on('close', (status) => (status === 0 ? resolve(text) : reject(new Error(`\`${[command, ...args].join(' ')}\` failed:\n${text.slice(-3000)}`))));
  });
}

/** Storybook's own answer: the stories whose modules reach a file that changed. */
async function storiesSince(sha) {
  const text = await run('pnpm', ['exec', 'storybook', 'tools', 'stories', 'changed', '--since', sha]);
  return [...text.matchAll(/^- `([^`]+--[^`]+)`/gm)].map((match) => match[1]);
}

const storiesIn = (side) => Object.values(JSON.parse(readFileSync(path.join(OUT, `storybook-${side}`, 'index.json'), 'utf8')).entries)
  .filter((entry) => entry.type === 'story')
  .map((entry) => entry.id);

/** The base's Storybook. Built once for each commit. */
async function buildBefore(sha) {
  const target = path.join(OUT, 'storybook-before');
  const stamp = path.join(target, 'built-from');
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === sha) return;
  git('worktree', 'prune');
  if (existsSync(WORKTREE)) git('-C', WORKTREE, 'checkout', '--quiet', '--force', '--detach', sha);
  else git('worktree', 'add', '--quiet', '--detach', WORKTREE, sha);
  await run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], { cwd: WORKTREE });
  await run('pnpm', ['exec', 'storybook', 'build', '-o', target], { cwd: path.join(WORKTREE, path.relative(REPO_ROOT, PACKAGE_ROOT)) });
  writeFileSync(stamp, sha);
}

const sha = git('merge-base', options.base, 'HEAD');
mkdirSync(OUT, { recursive: true });
for (const old of ['before', 'after', 'diff', 'results', 'report.html', 'report.json']) rmSync(path.join(OUT, old), { recursive: true, force: true });

let stories = options.all ? null : await storiesSince(sha);
if (stories?.length === 0) {
  console.log(`No story reaches what changed since ${sha.slice(0, 7)}. For a stylesheet or the theme, use --all.`);
  process.exit(0);
}

console.log(`Before is ${sha.slice(0, 7)}. Building both sides…`);
await Promise.all([buildBefore(sha), run('pnpm', ['exec', 'storybook', 'build', '-o', path.join(OUT, 'storybook-after')])]);
stories ??= [...new Set([...storiesIn('before'), ...storiesIn('after')])];
writeFileSync(path.join(OUT, 'stories.json'), JSON.stringify(stories));

console.log(`Drawing ${stories.length} stories, twice…`);
// A story that does not draw is worth knowing and is no reason to hide the others.
const undrawn = await run('pnpm', ['exec', 'playwright', 'test', '--config', 'playwright.review.config.ts'], { env: { REVIEW_DIR: OUT, REVIEW_LEVEL: options.level } }).then(() => null, (error) => error.message);
for (const side of ['before', 'after']) mkdirSync(path.join(OUT, side), { recursive: true });

const { failedItems, newItems, deletedItems, passedItems } = await new Promise((resolve, reject) => {
  compare({
    actualDir: path.join(OUT, 'after'),
    expectedDir: path.join(OUT, 'before'),
    diffDir: path.join(OUT, 'diff'),
    json: path.join(OUT, 'report.json'),
    report: path.join(OUT, 'report.html'),
    // How far apart two pixels may be and still be the same: what the visual suite allows.
    matchingThreshold: 0.2,
  }).on('complete', resolve).on('error', reject);
});
if (undrawn) console.error(`\nSome stories did not draw:\n${undrawn}\n`);
console.log(`${failedItems.length} changed, ${newItems.length} new, ${deletedItems.length} gone, ${passedItems.length} the same.`);
for (const item of failedItems.slice(0, 20)) console.log(`  ${item.replace(/\.png$/, '')}`);
if (failedItems.length > 20) console.log(`  and ${failedItems.length - 20} more`);
console.log(`\nOpen ${path.join(OUT, 'report.html')}`);
