/**
 * Writes `public/build-info.json`: this repo's commit, whether the tree was
 * dirty, and the design-system installed (its version, and the source
 * `scripts/design-system.mjs` packed it from). The judging harness reads it
 * from every variant, so a verdict records what was judged even when the
 * variant is a dev server the harness did not build.
 *
 * Build-time only, so the run id is free to be random: nothing renders it (the menu's status bar shows only the versions).
 *
 *   node scripts/build-info.mjs
 */

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const json = (file) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));

const installed = existsSync(path.join(ROOT, 'temp/design-system.json'))
  ? json('temp/design-system.json')
  : { source: null, sha: null, dirty: false };

const info = {
  // New on every dev start and every build: the harness compares it across a
  // trial to notice a live server that restarted on something else.
  id: randomUUID(),
  // Where the served tree lives, so the harness can read its state at verdict
  // time rather than trust this file, which is written once at start.
  root: ROOT,
  sha: git('rev-parse', 'HEAD'),
  // The lockfile is left out: its design-system entry changes with every source switch (`pnpm ds`), which is not an edit to the samples.
  dirty: git('status', '--porcelain', '--untracked-files=no', '--', '.', ':!pnpm-lock.yaml') !== '',
  designSystem: {
    version: json('node_modules/@rtkelly-labs/design-system/package.json').version,
    source: installed.source,
    sha: installed.sha,
    dirty: installed.dirty,
  },
};

mkdirSync(path.join(ROOT, 'public'), { recursive: true });
writeFileSync(path.join(ROOT, 'public/build-info.json'), JSON.stringify(info, null, 2) + '\n');
console.log(
  `build-info: ${info.sha.slice(0, 12)}${info.dirty ? ' (dirty)' : ''}, design-system ${info.designSystem.version} from ${info.designSystem.source ?? 'an unrecorded source'}`,
);
