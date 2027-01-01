/**
 * A package's published module graph: every source module its entry points reach.
 *
 * `dist/` is one output file per source module (ADR 0022), so this list *is* the
 * package's file list. It is asked of esbuild rather than globbed, so a module
 * only a story or a test imports is never emitted, and a file under `src/`
 * that imports a devDependency cannot reach the package by merely existing.
 *
 * The build (what to emit, where the types start) and a package's own checks
 * (which of those modules need `'use client'`) read the same graph, so they
 * cannot disagree about what ships.
 */

import path from 'node:path';

import { buildSync } from 'esbuild';

export const SOURCE = /\.(?:ts|tsx)$/;

/**
 * @typedef {object} Modules
 * @property {string} root the package's folder, absolute
 * @property {string[]} [entries] what a consumer imports, relative to `root`. Each gets a declaration file.
 * @property {string[]} [commands] the sources of `package.json`'s `bin`. The entries do not reach them.
 * @property {string[]} [workers] modules reached only by `new Worker(new URL(...))`, which esbuild does not follow.
 *   They have to be in `dist/` for a consumer's bundler to find them there.
 */

/** The absolute paths a package's module declaration names. */
export function resolveModules({ root, entries = ['src/index.ts'], commands = [], workers = [] }) {
  const absolute = (file) => path.resolve(root, file);
  return { root, src: path.join(root, 'src'), entries: entries.map(absolute), commands: commands.map(absolute), workers: workers.map(absolute) };
}

/**
 * Absolute paths of the shipped source modules, sorted.
 * @param {Modules} modules
 */
export function reachableModules(modules) {
  const { root, src, entries, commands, workers } = resolveModules(modules);
  const { metafile } = buildSync({
    entryPoints: [...entries, ...workers, ...commands],
    absWorkingDir: root,
    bundle: true,
    write: false,
    outdir: 'dist',
    metafile: true,
    packages: 'external',
    logLevel: 'silent',
    // Stylesheets are not modules; a CSS contract ships beside `dist/`.
    loader: { '.css': 'empty' },
  });
  return Object.keys(metafile.inputs)
    .map((input) => path.resolve(root, input))
    .filter((file) => file.startsWith(src + path.sep) && SOURCE.test(file) && !file.endsWith('.d.ts'))
    .sort();
}
