/**
 * Write a package's declaration files: one for each entry point, `dist/index.d.ts` for `src/index.ts`.
 *
 * TypeScript 7 checks the source and emits a declaration for each module, and
 * rolldown-plugin-dts bundles them into one. A type error, or a type that
 * cannot be written down, fails the build. tsup has a declaration step of its
 * own, but it needs the compiler API that ended with TypeScript 6.
 *
 * The package's `tsconfig.build.json` says what is read: its entry points and
 * what they reach, so a story or a test with a type error does not fail the build.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { rolldown } from 'rolldown';
import { dts } from 'rolldown-plugin-dts';

/** Packages stay imports, as they do in the JavaScript. */
function externalPackages(root) {
  const { dependencies, peerDependencies } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  const names = Object.keys({ ...dependencies, ...peerDependencies });
  return (id) => id.startsWith('node:') || names.some((name) => id === name || id.startsWith(`${name}/`));
}

/**
 * @param {object} options
 * @param {string} options.root the package's folder
 * @param {string[]} options.entries absolute paths of the entry points
 * @param {string} options.dir where the declarations go
 */
export async function buildTypes({ root, entries, dir }) {
  const bundle = await rolldown({
    input: entries.length === 1 ? entries[0] : entries,
    cwd: root,
    external: externalPackages(root),
    checks: { pluginTimings: false },
    plugins: [
      dts({
        cwd: root,
        dtsOnly: true,
        tsconfig: 'tsconfig.build.json',
        generator: 'tsgo',
        tsgo: { moduleUrl: import.meta.resolve('@typescript/native') },
        typecheck: true,
        sourcemap: false,
      }),
    ],
  });
  await bundle.write({ dir, format: 'esm' });
  await bundle.close();
}
