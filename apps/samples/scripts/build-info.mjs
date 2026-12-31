/**
 * Writes `public/build-info.json`: this repo's commit, whether the tree was
 * dirty, and the package they were built on (its version and its
 * commit). The judging harness reads it
 * from every variant, so a verdict records what was judged even when the
 * variant is a dev server the harness did not build.
 *
 * Build-time only, so the run id is free to be random: nothing renders it (the menu's status bar shows only the versions).
 *
 *   node scripts/build-info.mjs
 */

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const json = (file) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));

const head = git('rev-parse', 'HEAD');
const dirty = (dir) => git('status', '--porcelain', '--untracked-files=no', '--', dir) !== '';
// Set by the harness (`harness/variants.ts`) when it has put another commit's package here.
const swapped = process.env.SAMPLES_PACKAGE_SHA;

const info = {
  // New on every dev start and every build: the harness compares it across a
  // trial to notice a live server that restarted on something else.
  id: randomUUID(),
  // Where the served tree lives, so the harness can read its state at verdict
  // time rather than trust this file, which is written once at start.
  root: ROOT,
  sha: head,
  dirty: dirty('.'),
  designSystem: {
    version: json('node_modules/@rtkelly-labs/design-system/package.json').version,
    source: swapped ? `git:${swapped.slice(0, 12)}` : 'local',
    sha: swapped ?? head,
    dirty: !swapped && dirty('../../packages/design-system'),
  },
};

mkdirSync(path.join(ROOT, 'public'), { recursive: true });
writeFileSync(path.join(ROOT, 'public/build-info.json'), JSON.stringify(info, null, 2) + '\n');
console.log(
  `build-info: ${info.sha.slice(0, 12)}${info.dirty ? ' (dirty)' : ''}, design-system ${info.designSystem.version} from ${info.designSystem.source}`,
);
