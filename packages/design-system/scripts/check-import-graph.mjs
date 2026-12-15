#!/usr/bin/env node
/**
 * What a consumer's bundle reaches when it imports part of the package.
 *
 * This checks the shape of the import graph, not its weight. Each check names
 * a structural regression that has shipped before.
 *
 * 1. **Packages a case must not contain.** Each case is a synthetic consumer
 *    entry point, `import { … } from '@rtkelly-labs/design-system'`, bundled by
 *    esbuild through the package's own name, so its `exports` map and its
 *    `sideEffects` field decide what is reachable, exactly as they do in a
 *    consumer's `node_modules`. `react` and `react-dom` are external, and every
 *    imported binding is referenced so the thing being checked is not itself
 *    shaken out. 0.12.0 built `dist/` as one flat module with 131 unannotated
 *    module-level calls, and `import { Button }` reached Base UI, visx and d3
 *    (#301). The failure names the package that leaked in.
 *
 * 2. **No `export *` in the ESM output.** esbuild shakes a star re-export and
 *    so cannot see the problem, but a Next App Router server component can:
 *    importing the blog's twelve names from a star barrel shipped every client
 *    module in the package to the browser under Turbopack.
 *    `scripts/expand-star-exports.mjs` writes the names at build time; this
 *    fails if one survives.
 *
 * 3. **No side-effect-only import in the output**: `import "./Card.js"` or
 *    `import "react"` with no bindings. `sideEffects` says only CSS has side
 *    effects, so a bare import of a module is never needed. It is what the
 *    build leaves when a module imports a value and uses it only as a type, or
 *    not at all, and between two of this package's modules it is a runtime
 *    edge a server component's graph follows into a `'use client'` module.
 *
 *   node scripts/check-import-graph.mjs                     verify
 *   node scripts/check-import-graph.mjs --list              print what each case reaches
 *   node scripts/check-import-graph.mjs --package <dir>     check another build of the
 *                                                           package, e.g. an unpacked tarball
 *
 * With `EVIDENCE_DIR` set (CI does), the `--list` census is also written to
 * `$EVIDENCE_DIR/import-graph.json` as an evidence part, pass or fail — see
 * docs/evidence-pipeline.md. The cases live in `scripts/import-cases.mjs`,
 * shared with `scripts/evidence-bytes.mjs`.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { writePartSafely } from './evidence.mjs';
import { CASES, bundleCase } from './import-cases.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const packageArg = process.argv.indexOf('--package');
const PACKAGE_DIR = packageArg === -1 ? ROOT : path.resolve(process.argv[packageArg + 1] ?? '');
const listing = process.argv.includes('--list');

/** The packages that contribute code to a bundle of these imports. */
async function reach(testCase) {
  const { packages } = await bundleCase(PACKAGE_DIR, testCase);
  return new Set(packages.keys());
}

if (!existsSync(path.join(PACKAGE_DIR, 'package.json'))) {
  console.error(`No package.json in ${PACKAGE_DIR}.`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(path.join(PACKAGE_DIR, 'package.json'), 'utf8'));
if (manifest.name !== '@rtkelly-labs/design-system') {
  console.error(`${PACKAGE_DIR} is ${manifest.name}, not @rtkelly-labs/design-system.`);
  process.exit(1);
}
if (PACKAGE_DIR === ROOT && !existsSync(path.join(ROOT, 'dist', 'index.js'))) {
  console.error('dist/index.js is missing — run `pnpm build` first.');
  process.exit(1);
}

const problems = [];
const census = [];
for (const testCase of CASES) {
  let reached;
  try {
    reached = await reach(testCase);
  } catch (error) {
    problems.push(`${testCase.name}: could not be bundled — ${error.message.split('\n')[0]}`);
    census.push({ name: testCase.name, imports: testCase.imports, error: error.message.split('\n')[0] });
    continue;
  }
  const leaked = testCase.forbid.filter((name) => reached.has(name));
  census.push({ name: testCase.name, imports: testCase.imports, reaches: [...reached].sort(), leaked });
  if (listing || leaked.length) {
    console.log(`${leaked.length ? 'FAIL' : 'ok  '} ${testCase.name.padEnd(7)} { ${testCase.imports.join(', ')} }`);
    if (listing) console.log(`       reaches ${[...reached].sort().join(', ')}`);
  }
  if (leaked.length) {
    problems.push(
      `${testCase.name}: { ${testCase.imports.join(', ')} } pulls in ${leaked.join(', ')}, which it does not use. ` +
        'Something module-level is keeping it: an unannotated call, a side-effectful ' +
        'statement, or an import that should be local to the component that needs it.',
    );
  }
}

const walk = (dir) =>
  readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
const starred = walk(path.join(PACKAGE_DIR, 'dist'))
  .filter((file) => /\.m?js$/.test(file) && /^export \* from /m.test(readFileSync(file, 'utf8')))
  .map((file) => path.relative(PACKAGE_DIR, file));
if (starred.length) {
  problems.push(
    `${starred.join(', ')} still re-export with \`export *\`. A server component importing that ` +
      'barrel ships every client module behind it to the browser; the build should have named ' +
      'them (scripts/expand-star-exports.mjs).',
  );
}
if (listing) {
  console.log(`\nESM barrels: ${starred.length ? `${starred.length} still use export *` : 'every re-export named'}`);
}

const BARE = /^import ["']([^"']+)["'];?$/gm;
const bare = walk(path.join(PACKAGE_DIR, 'dist'))
  .filter((file) => /\.m?js$/.test(file))
  .flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(BARE)]
      .filter(([, specifier]) => !specifier.endsWith('.css'))
      .map(([, specifier]) => `${path.relative(PACKAGE_DIR, file)} → "${specifier}"`),
  );
if (bare.length) {
  problems.push(
    `${bare.length} side-effect-only import(s) in the output: ${bare.join(', ')}. Nothing but CSS has side ` +
      'effects here, so each is an import used only as a type (write `import type`) or not used at all ' +
      '(delete it). Between two of this package\'s modules it is a runtime edge.',
  );
}
if (listing) {
  console.log(`Side-effect-only imports: ${bare.length || 'none'}`);
}

// Evidence, not part of the verdict: a write that fails warns and the check
// below still decides on the graph alone.
if (process.env.EVIDENCE_DIR) {
  writePartSafely(path.join(process.env.EVIDENCE_DIR, 'import-graph.json'), 'import-graph', {
    cases: census,
    starExports: starred,
    sideEffectOnlyImports: bare,
    problems,
  });
}

if (problems.length) {
  console.error(`\nImport graph check failed — ${problems.length} problem(s):\n`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(
  `Import graph OK — ${CASES.length} consumer import sets reach only what they use, every ESM re-export named, no side-effect-only import.`,
);
