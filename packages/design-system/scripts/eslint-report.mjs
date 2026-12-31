/**
 * One ESLint pass over `src/`, as its JSON report. `check-lint-budget.mjs` judges it and `score.mjs` counts it.
 *
 * With `ESLINT_CACHE_DIR` set the pass keeps a cache there: see `eslint-cache.mjs` for when it can be trusted.
 */

import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

import { fingerprint, prepareCache, ruleInputs } from './eslint-cache.mjs';
import { PACKAGE_ROOT as ROOT, REPO_ROOT } from './repo-root.mjs';

/** `note` is told what became of the cache. */
export async function eslintReport({ note = console.log } = {}) {
  const args = ['eslint', 'src', '--format', 'json'];
  const cacheDir = process.env.ESLINT_CACHE_DIR ? path.resolve(ROOT, process.env.ESLINT_CACHE_DIR) : null;
  if (cacheDir) {
    const inputs = ruleInputs(ROOT, path.join(REPO_ROOT, 'pnpm-lock.yaml'));
    const kept = prepareCache(cacheDir, fingerprint(inputs, REPO_ROOT));
    note(`ESLint cache ${kept ? 'reused' : 'cleared — rule inputs changed or none recorded'} (${inputs.length} inputs fingerprinted).`);
    args.push('--cache', '--cache-strategy', 'content', '--cache-location', `${cacheDir}/`);
  }
  try {
    const { stdout } = await promisify(execFile)('npx', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return JSON.parse(stdout);
  } catch (error) {
    // `eslint` exits 1 when it reports an error. That is a result to read, not a crash.
    if (error.code === 1 && error.stdout) return JSON.parse(error.stdout);
    throw error;
  }
}
