#!/usr/bin/env node
/**
 * Byte evidence: how big everything this package ships is, per commit.
 *
 * **Data, never a gate.** #510 removed `check:bundle-size`, `check:import-cost`
 * and `check:dep-cost` because a byte ceiling turns growth into a hand-kept
 * number. The measurements were worth keeping; the thresholds were not. This
 * writes the same measurements as JSON for a comparison tool (Diffra) to diff
 * between commits, and exits 0 whatever they say. Do not add a budget here.
 *
 * What it measures, from the built `dist/`:
 *
 *   - **css** — every stylesheet the `exports` map ships (`theme.css`,
 *     `styles.css`, `prose.css`): raw, gzip and brotli.
 *   - **dist** — every file under `dist/`: path, raw, gzip; with totals by kind.
 *   - **cases** — each consumer import set from `scripts/import-cases.mjs` (the
 *     ones `check:import-graph` checks the shape of), bundled with esbuild as a
 *     consumer would: output raw/gzip/brotli, and the minified bytes each
 *     package left in it (esbuild's `bytesInOutput`; compression is not
 *     attributable per package, so that column is pre-gzip).
 *   - **dependencies** — what each runtime dependency costs a consumer who
 *     imports everything, the method of the retired `analyse-dep-cost.mjs`:
 *     every specifier `dist/` imports, with the exact bindings (read with the
 *     TypeScript parser), bundled
 *     standalone and as everything-minus-this ("marginal", what removing it
 *     would give back), plus the same subtraction per scope (`@visx/*`).
 *
 *   node scripts/evidence-bytes.mjs                     print a summary
 *   node scripts/evidence-bytes.mjs --out evidence/bytes.json
 *
 * The JSON is an evidence part (`scripts/evidence.mjs`): schema, the run's
 * sha/ref/event/run id/time, and a content hash over the measurements alone.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

import { writePart } from './evidence.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The consumer supplies these, so they are not charged to this package. */
export const CONSUMER_SUPPLIED = new Set(['react', 'react-dom']);

/** Raw, gzip (level 9, what a CDN serves) and, when asked, brotli (quality 11). */
export function sizes(buffer, { brotli = false } = {}) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const result = { raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length };
  if (brotli) {
    result.brotli = brotliCompressSync(bytes, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length },
    }).length;
  }
  return result;
}

/** What kind of file a dist path is, for the totals. */
export function kindOf(file) {
  if (/\.d\.[cm]?ts$/.test(file)) return 'dts';
  if (/\.map$/.test(file)) return 'map';
  if (/\.[cm]?js$/.test(file)) return 'js';
  if (/\.css$/.test(file)) return 'css';
  return 'other';
}

/** Sum file rows into totals overall and per kind. Gzip is summed per file, as served. */
export function totals(files) {
  const empty = () => ({ files: 0, raw: 0, gzip: 0 });
  const all = empty();
  const byKind = {};
  for (const file of files) {
    const kind = kindOf(file.path);
    byKind[kind] ??= empty();
    for (const bucket of [all, byKind[kind]]) {
      bucket.files += 1;
      bucket.raw += file.raw;
      bucket.gzip += file.gzip;
    }
  }
  return { all, byKind: Object.fromEntries(Object.entries(byKind).sort(([a], [b]) => a.localeCompare(b))) };
}

/** `@visx/axis` → `@visx/axis`; `d3-scale/foo` → `d3-scale`. */
export const packageOfSpecifier = (specifier) =>
  specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];

/** `@visx/axis` and `@visx/grid` are one decision, so they are also one scope. */
export const scopeOf = (name) => (name.startsWith('@') ? `${name.split('/')[0]}/*` : name);

/** Every stylesheet the `exports` map ships, as `[subpath, file]`. */
export function shippedCss(manifest) {
  return Object.entries(manifest.exports ?? {})
    .filter(([, target]) => typeof target === 'string' && target.endsWith('.css'))
    .map(([subpath, target]) => [subpath, target.replace(/^\.\//, '')]);
}

/**
 * The bindings one emitted module takes from each bare specifier, read with
 * the TypeScript parser as the retired `analyse-dep-cost.mjs` did. Relative
 * imports are the package's own modules and are skipped; a type-only import
 * costs nothing at runtime and is skipped too.
 */
export function bindingsFromSource(ts, source, fileName = 'module.js') {
  const found = new Map();
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const specifier = statement.moduleSpecifier.text;
    if (specifier.startsWith('.') || specifier.startsWith('node:')) continue;
    const clause = statement.importClause;
    if (clause?.isTypeOnly) continue;
    if (!found.has(specifier)) found.set(specifier, new Set());
    const bindings = found.get(specifier);
    if (!clause) continue;
    if (clause.name) bindings.add('default');
    const named = clause.namedBindings;
    if (named && ts.isNamespaceImport(named)) bindings.add('namespace');
    if (named && ts.isNamedImports(named)) {
      for (const element of named.elements) {
        if (element.isTypeOnly) continue;
        bindings.add(`named:${(element.propertyName ?? element.name).text}`);
      }
    }
  }
  return found;
}

/** A synthetic consumer entry point referencing exactly these bindings. */
export function entryFor(specifiers, bySpecifier) {
  return specifiers
    .map((specifier, index) => {
      const bindings = [...(bySpecifier.get(specifier) ?? [])];
      const named = bindings.filter((b) => b.startsWith('named:')).map((b) => b.slice('named:'.length));
      const parts = [];
      if (bindings.some((b) => b === 'namespace' || b === 'default') || named.length === 0) {
        parts.push(`import * as ns${index} from ${JSON.stringify(specifier)};`);
        parts.push(`globalThis.__keep(ns${index});`);
      }
      if (named.length > 0) {
        // Referencing every binding is what stops esbuild shaking out the very
        // thing being measured; an unused import weighs nothing.
        parts.push(`import { ${named.map((name) => `${name} as k${index}_${name}`).join(', ')} } from ${JSON.stringify(specifier)};`);
        parts.push(`globalThis.__keep(${named.map((name) => `k${index}_${name}`).join(', ')});`);
      }
      return parts.join('\n');
    })
    .join('\n');
}

/** `total - without`, field by field: what removing a thing gives back. */
export const subtract = (total, without) => ({
  raw: total.raw - without.raw,
  gzip: total.gzip - without.gzip,
});

const walk = (dir) =>
  readdirSync(dir)
    .flatMap((entry) => {
      const full = path.join(dir, entry);
      return statSync(full).isDirectory() ? walk(full) : [full];
    })
    .sort();

function installedVersion(name) {
  try {
    return JSON.parse(readFileSync(path.join(ROOT, 'node_modules', name, 'package.json'), 'utf8')).version;
  } catch {
    return null;
  }
}

async function measureCases(esbuild) {
  const { CASES, bundleCase } = await import('./import-cases.mjs');
  const rows = [];
  for (const testCase of CASES) {
    try {
      const { output, packages } = await bundleCase(ROOT, testCase);
      rows.push({
        name: testCase.name,
        imports: testCase.imports,
        ...sizes(output, { brotli: true }),
        packages: Object.fromEntries([...packages].sort(([a], [b]) => a.localeCompare(b))),
      });
    } catch (error) {
      rows.push({ name: testCase.name, imports: testCase.imports, error: error.message.split('\n')[0] });
    }
  }
  return rows;
}

async function measureDependencies(esbuild, distFiles) {
  const { CONSUMER_BUILD } = await import('./import-cases.mjs');
  const { default: ts } = await import('typescript');
  const bySpecifier = new Map();
  // A command (`dist/cli/`) runs in Node: no page loads it, and its `node:fs` cannot be bundled for one.
  const shipped = distFiles.filter((f) => /\.m?js$/.test(f) && !f.startsWith(path.join(ROOT, 'dist', 'cli') + path.sep));
  for (const file of shipped) {
    for (const [specifier, bindings] of bindingsFromSource(ts, readFileSync(file, 'utf8'), file)) {
      if (!bySpecifier.has(specifier)) bySpecifier.set(specifier, new Set());
      for (const binding of bindings) bySpecifier.get(specifier).add(binding);
    }
  }
  const charged = [...bySpecifier.keys()]
    .filter((s) => !CONSUMER_SUPPLIED.has(packageOfSpecifier(s)) && !s.endsWith('.css'))
    .sort();

  const weigh = async (specifiers) => {
    if (specifiers.length === 0) return { raw: 0, gzip: 0 };
    const result = await esbuild.build({
      ...CONSUMER_BUILD,
      metafile: false,
      stdin: { contents: entryFor(specifiers, bySpecifier), resolveDir: ROOT, loader: 'js' },
    });
    return sizes(Buffer.from(result.outputFiles[0].contents));
  };

  const total = await weigh(charged);
  const packages = [...new Set(charged.map(packageOfSpecifier))].sort();
  const rows = [];
  for (const name of packages) {
    const mine = charged.filter((s) => packageOfSpecifier(s) === name);
    rows.push({
      name,
      version: installedVersion(name),
      specifiers: mine,
      standalone: await weigh(mine),
      marginal: subtract(total, await weigh(charged.filter((s) => packageOfSpecifier(s) !== name))),
    });
  }
  const scopes = [];
  for (const scope of [...new Set(packages.map(scopeOf))].filter((s) => s.endsWith('/*')).sort()) {
    scopes.push({ scope, marginal: subtract(total, await weigh(charged.filter((s) => scopeOf(packageOfSpecifier(s)) !== scope))) });
  }
  return { total, packages: rows, scopes };
}

export async function measure() {
  const dist = path.join(ROOT, 'dist');
  if (!existsSync(path.join(dist, 'index.js'))) throw new Error('dist/index.js is missing — run `pnpm build` first.');
  const manifest = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const { default: esbuild } = await import('esbuild');

  const distFiles = walk(dist);
  const files = distFiles.map((full) => ({ path: path.relative(ROOT, full).split(path.sep).join('/'), ...sizes(readFileSync(full)) }));

  const css = shippedCss(manifest)
    .filter(([, file]) => existsSync(path.join(ROOT, file)))
    .map(([subpath, file]) => ({ export: subpath, path: file, ...sizes(readFileSync(path.join(ROOT, file)), { brotli: true }) }));

  return {
    package: { name: manifest.name, version: manifest.version },
    tools: { esbuild: esbuild.version, node: process.versions.node, zlib: process.versions.zlib },
    css,
    dist: { files, totals: totals(files) },
    cases: await measureCases(esbuild),
    dependencies: await measureDependencies(esbuild, distFiles),
  };
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

async function main() {
  const { values } = parseArgs({ options: { out: { type: 'string' } } });
  let data;
  try {
    data = await measure();
  } catch (error) {
    // Not a gate: a missing build is reported, and nothing fails on it.
    console.log(`::warning::evidence-bytes: ${error.message}`);
    return;
  }
  for (const sheet of data.css) console.log(`${sheet.path.padEnd(20)} ${kb(sheet.raw).padStart(9)} raw ${kb(sheet.gzip).padStart(9)} gzip ${kb(sheet.brotli).padStart(9)} br`);
  const { all } = data.dist.totals;
  console.log(`dist/ (${all.files} files)    ${kb(all.raw).padStart(9)} raw ${kb(all.gzip).padStart(9)} gzip`);
  for (const row of data.cases) console.log(`case ${row.name.padEnd(15)} ${row.error ? row.error : `${kb(row.gzip).padStart(9)} gzip`}`);
  console.log(`dependencies, together  ${kb(data.dependencies.total.gzip).padStart(9)} gzip`);
  if (values.out) {
    writePart(values.out, 'bytes', data);
    console.log(`→ ${values.out}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
