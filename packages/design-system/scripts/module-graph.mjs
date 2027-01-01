/**
 * What this package ships: its entry point, its workers and its commands.
 *
 * The shared build (`@umbound/design-system-packaging`) asks esbuild which
 * source modules these reach, and `dist/` is one output file for each. Declared
 * here, once, for `tsup.config.ts` (what to emit) and `client-boundary.mjs`
 * (which of those modules need `'use client'`), so they cannot disagree about
 * what ships.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { reachableModules as reach } from '@umbound/design-system-packaging/module-graph';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SRC = path.join(ROOT, 'src');

/** @type {import('@umbound/design-system-packaging/module-graph').Modules} */
export const MODULES = {
  root: ROOT,
  entries: ['src/index.ts'],
  /**
   * Reached by `new Worker(new URL(...))`, which esbuild does not follow. The
   * file has to be in `dist/` for a consumer's bundler to find it there.
   */
  workers: ['src/lib/backgrounds/stage.worker.ts'],
  /** Commands in `package.json`'s `bin`. The index does not reach them. */
  commands: ['src/cli/dsLint.ts'],
};

/** Absolute paths of the shipped source modules, sorted. */
export const reachableModules = () => reach(MODULES);
