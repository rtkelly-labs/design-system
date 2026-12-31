/**
 * The published module graph: every source module `src/index.ts` reaches.
 *
 * `dist/` is one output file per source module (#301), so this list *is* the
 * package's file list. It is asked of esbuild rather than globbed, so a module
 * only a story or a test imports is never emitted — and a file under `src/`
 * that imports a devDependency cannot reach the package by merely existing.
 *
 * Shared by `tsup.config.ts` (what to emit), `build-types.mjs` (where the
 * types start) and `client-boundary.mjs` (which of those modules need
 * `'use client'`), so they cannot disagree about what ships.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildSync } from 'esbuild';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SRC = path.join(ROOT, 'src');
export const ENTRY = path.join(SRC, 'index.ts');
/**
 * Reached by `new Worker(new URL(...))`, which esbuild does not follow. The
 * file has to be in `dist/` for a consumer's bundler to find it there.
 */
export const WORKERS = [path.join(SRC, 'lib/backgrounds/stage.worker.ts')];
/** Commands in `package.json`'s `bin`. The index does not reach them. */
export const COMMANDS = [path.join(SRC, 'cli/dsLint.ts')];
export const SOURCE = /\.(?:ts|tsx)$/;

/** Absolute paths of the shipped source modules, sorted. */
export function reachableModules() {
  const { metafile } = buildSync({
    entryPoints: [ENTRY, ...WORKERS, ...COMMANDS],
    absWorkingDir: ROOT,
    bundle: true,
    write: false,
    outdir: 'dist',
    metafile: true,
    packages: 'external',
    logLevel: 'silent',
    // Stylesheets are not modules; the CSS contract ships beside `dist/`.
    loader: { '.css': 'empty' },
  });
  return Object.keys(metafile.inputs)
    .map((input) => path.resolve(ROOT, input))
    .filter((file) => file.startsWith(SRC + path.sep) && SOURCE.test(file) && !file.endsWith('.d.ts'))
    .sort();
}
