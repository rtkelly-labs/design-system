/**
 * Write `dist/index.d.ts`, the package's one declaration file.
 *
 * TypeScript 7 checks the source and emits a declaration for each module, and
 * rolldown-plugin-dts bundles them into one. A type error, or a type that
 * cannot be written down, fails the build. tsup has a declaration step of its
 * own, but it needs the compiler API that ended with TypeScript 6.
 *
 * `tsup.config.ts` calls this, so `pnpm build` and `pnpm dev` both run it.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { rolldown } from 'rolldown';
import { dts } from 'rolldown-plugin-dts';

import { ENTRY, ROOT } from './module-graph.mjs';

/** Packages stay imports, as they do in the JavaScript. */
function externalPackages() {
  const { dependencies, peerDependencies } = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const names = Object.keys({ ...dependencies, ...peerDependencies });
  return (id) => names.some((name) => id === name || id.startsWith(`${name}/`));
}

/** @param {string} dir where `index.d.ts` goes */
export async function buildTypes(dir) {
  const bundle = await rolldown({
    input: ENTRY,
    cwd: ROOT,
    external: externalPackages(),
    checks: { pluginTimings: false },
    plugins: [
      dts({
        cwd: ROOT,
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
