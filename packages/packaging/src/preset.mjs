/**
 * The one build every published package has (ADR 0022).
 *
 * A package's `tsup.config.ts` is `export default definePackage({ ... })`, and
 * names only what is its own: its entry points, its commands, and the files it
 * copies beside the JavaScript. Everything a consumer could tell two packages
 * apart by is decided here, once:
 *
 *   - ES modules only. `"type": "module"` makes `.js` an ES module, so that is
 *     the extension written. A CommonJS half was every module a second time,
 *     and a consumer that loaded both got two React contexts per provider.
 *     Node >= 22.12 can `require()` this output.
 *   - One output file per source module, so a bundler drops every file the
 *     consumer's imports do not reach without proving a statement pure.
 *   - A directive at the top of a source module (`'use client'`) or a `#!` line
 *     stays at the top of its own output file, because each module is bundled alone.
 *   - A source map beside each file.
 *   - `export *` written out as the names it stands for (`expand-star-exports.mjs`).
 *   - One declaration file for each entry point, from TypeScript 7 (`build-types.mjs`).
 *   - For a package of components that is not the design system itself, the
 *     stylesheet a consumer imports to have them styled (`UTILITIES`).
 */

import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { buildTypes } from './build-types.mjs';
import { expandStarExports } from './expand-star-exports.mjs';
import { reachableModules, resolveModules, SOURCE } from './module-graph.mjs';

/**
 * Keep every import between source modules an import between output files.
 *
 * Each module is its own entry point and is bundled alone: a specifier that
 * resolves to another module under `src/` is rewritten to that module's output
 * file, with its `.js` extension written out, so Node's own ESM resolver can
 * load `dist/` without a bundler, and marked external. Packages are already
 * external. What is left inside each output file is exactly its own source module.
 *
 * @param {string} src the package's `src/`, absolute
 * @returns {import('esbuild').Plugin}
 */
export function preserveModules(src) {
  return {
    name: 'preserve-modules',
    setup(build) {
      build.onResolve({ filter: /^(?:\.{1,2}\/|@\/)/ }, async (args) => {
        if (args.kind === 'entry-point' || args.pluginData?.preserveModules) return undefined;
        const resolved = await build.resolve(args.path, {
          importer: args.importer,
          kind: args.kind,
          resolveDir: args.resolveDir,
          pluginData: { preserveModules: true },
        });
        if (resolved.errors.length > 0) return { errors: resolved.errors };
        if (!resolved.path.startsWith(src + path.sep) || !SOURCE.test(resolved.path)) return undefined;
        let specifier = path
          .relative(path.dirname(args.importer), resolved.path)
          .replace(SOURCE, '.js')
          .split(path.sep)
          .join('/');
        if (!specifier.startsWith('.')) specifier = `./${specifier}`;
        return { path: specifier, external: true };
      });
    },
  };
}

/** Where `utilities: true` writes the stylesheet, and what `exports` must call it. */
export const UTILITIES_EXPORT = { key: './styles.css', target: './dist/styles.css' };

/**
 * The whole of a component package's stylesheet.
 *
 * Its components are styled by Tailwind utilities, and Tailwind does not read
 * `node_modules`. This one line, beside the compiled modules, has a consumer's
 * build read their classes. It holds nothing else: the tokens, the fonts and
 * Tailwind itself are the design system's stylesheet, imported before it.
 */
export const UTILITIES = '@source "./";\n';

/**
 * @param {import('./preset.d.mts').PackageBuild} [options]
 * @returns {import('tsup').Options}
 */
export function definePackage({ root = process.cwd(), entries, commands, workers, utilities = false, assets } = {}) {
  const modules = resolveModules({ root, entries, commands, workers });
  const dist = path.join(root, 'dist');
  return {
    entry: reachableModules({ root, entries, commands, workers }),
    format: ['esm'],
    outExtension: () => ({ js: '.js' }),
    // The declarations are `build-types.mjs`.
    dts: false,
    bundle: true,
    splitting: false,
    sourcemap: true,
    clean: true,
    injectStyle: false,
    esbuildPlugins: [preserveModules(modules.src)],
    // `dist/` mirrors `src/`, wherever the shipped modules happen to sit in it.
    esbuildOptions(options) {
      options.outbase = modules.src;
    },
    async onSuccess() {
      if (utilities) writeFileSync(path.join(root, UTILITIES_EXPORT.target), UTILITIES);
      await assets?.(dist);
      // Named, not `export *`, so a server component's import of a barrel
      // reaches only the client modules it uses. See the script's header.
      await expandStarExports(dist);
      // `pnpm dev` started on a type error prints it and waits for the fix. Anything else fails.
      await buildTypes({ root, entries: modules.entries, dir: dist }).catch((error) => {
        if (!process.argv.includes('--watch')) throw error;
        console.error(error.message);
      });
    },
  };
}
