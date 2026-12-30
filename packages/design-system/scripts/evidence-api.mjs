#!/usr/bin/env node
/**
 * The type surface as evidence: the `api` part.
 *
 * Nothing gates the surface. It used to be a committed golden (`api/index.d.ts`)
 * with a check that failed when the build moved away from it; size, images and
 * the type surface are all data for Diffra now, so this keeps, per commit, what
 * a consumer's compiler will read, and shows the change on a pull request —
 * without rebuilding any of it:
 *
 *   <out>/surface/dist/…d.ts   every declaration file the build emitted, verbatim
 *   <out>/surface/report.d.ts  the API report: `dist/index.d.ts` normalised by
 *                              `scripts/api-report.mjs` (comments stripped, one
 *                              export per line)
 *   <out>/diff.json, diff.md   on a pull request, the report against the merge
 *                              base's: exports added, removed and changed, and
 *                              internal declarations changed. The base's report
 *                              is its own `api` part: `surface/report.d.ts`
 *                              inside `<sha>-api.tar.gz` on the week's
 *                              `evidence-*` release (`sameAs` followed); a
 *                              base from before that is read from its
 *                              committed `api/index.d.ts`
 *
 * The part's content hash covers `surface/` only. The diff depends on which
 * base it was taken against, so it is left out of the identity: a surface that
 * equals its base's is the same part, whatever the diff beside it says.
 *
 *   node scripts/evidence-api.mjs --out evidence/api [--base <sha>]
 *
 * `--base` defaults to the merge base the evidence plan uses. Exits 0 always.
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { normalise } from './api-report.mjs';
import { baseFor, fetchFileAt, loadDurableFile, runMeta } from './evidence.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Where a base from before the report was evidence kept it, committed. */
const LEGACY_REPORT = 'packages/design-system/api/index.d.ts';

const nameOf = (ts, statement) => {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.map((d) => (ts.isIdentifier(d.name) ? d.name.text : d.name.getText()));
  }
  return statement.name && ts.isIdentifier(statement.name) ? [statement.name.text] : [];
};

const hasExport = (ts, statement) =>
  Boolean(ts.canHaveModifiers?.(statement) && ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));

/**
 * The surface of a declaration file: for every public name, the text of the
 * declarations behind it (all of them — an interface merged with a function,
 * or overloads, are one export). Names are public through an `export { … }`
 * list, possibly renamed, or an `export` modifier. Everything else declared is
 * internal, kept separately because a changed helper type changes the exports
 * that use it without changing their own text.
 */
export function surfaceOf(ts, source) {
  const sf = ts.createSourceFile('index.d.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const local = new Map();
  const exported = new Map();
  const add = (map, name, text) => map.set(name, map.has(name) ? `${map.get(name)}\n${text}` : text);
  for (const statement of sf.statements) {
    const text = statement.getText(sf).trim();
    if (ts.isExportDeclaration(statement)) {
      const from = statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier) ? statement.moduleSpecifier.text : null;
      if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          const target = (element.propertyName ?? element.name).text;
          exported.set(element.name.text, { target, from, typeOnly: statement.isTypeOnly || element.isTypeOnly });
        }
      } else if (from) {
        exported.set(`* from ${from}`, { target: null, from, typeOnly: statement.isTypeOnly });
      }
      continue;
    }
    if (ts.isImportDeclaration(statement)) continue;
    for (const name of nameOf(ts, statement)) {
      add(local, name, text);
      if (hasExport(ts, statement)) exported.set(name, { target: name, from: null, typeOnly: false });
    }
  }
  const exports = new Map();
  for (const [name, { target, from, typeOnly }] of exported) {
    const body = from ? `re-export ${target ?? '*'} from '${from}'` : local.get(target) ?? `(unresolved: ${target})`;
    exports.set(name, `${typeOnly ? 'type ' : ''}${body}`);
  }
  const used = new Set([...exported.values()].map((e) => e.target));
  const internal = new Map([...local].filter(([name]) => !used.has(name)));
  return { exports, internal };
}

const compare = (before, after) => ({
  added: [...after.keys()].filter((name) => !before.has(name)).sort(),
  removed: [...before.keys()].filter((name) => !after.has(name)).sort(),
  changed: [...after.keys()].filter((name) => before.has(name) && before.get(name) !== after.get(name)).sort(),
});

/** Exports added, removed and changed between two API reports; internal changes alongside. */
export function diffSurface(ts, baseSource, headSource) {
  const base = surfaceOf(ts, baseSource);
  const head = surfaceOf(ts, headSource);
  const exports = compare(base.exports, head.exports);
  const internal = compare(base.internal, head.internal);
  return {
    unchanged: baseSource === headSource,
    exports: {
      ...exports,
      count: { before: base.exports.size, after: head.exports.size },
      detail: Object.fromEntries(exports.changed.map((name) => [name, { before: base.exports.get(name), after: head.exports.get(name) }])),
    },
    internal: { ...internal, count: { before: base.internal.size, after: head.internal.size } },
  };
}

/** The same diff for a person: a short markdown summary, details folded. */
export function renderMarkdown(diff, { base, head } = {}) {
  const lines = [`# API surface${base && head ? `: ${head.slice(0, 7)} against merge base ${base.slice(0, 7)}` : ''}`, ''];
  if (diff.unchanged) return `${lines.join('\n')}No change to the API report.\n`;
  const { exports, internal } = diff;
  lines.push(
    `Exports: ${exports.count.before} → ${exports.count.after} — ` +
      `${exports.added.length} added, ${exports.removed.length} removed, ${exports.changed.length} changed. ` +
      `Internal declarations: ${internal.added.length} added, ${internal.removed.length} removed, ${internal.changed.length} changed.`,
    '',
  );
  const list = (title, names) => {
    if (!names.length) return;
    lines.push(`## ${title}`, '', ...names.map((name) => `- \`${name}\``), '');
  };
  list('Added exports', exports.added);
  list('Removed exports', exports.removed);
  list('Changed exports', exports.changed);
  list('Changed internal declarations (they can change the exports that use them)', internal.changed);
  for (const name of exports.changed) {
    const { before, after } = exports.detail[name];
    lines.push(`<details><summary><code>${name}</code></summary>`, '', '```ts', '// before', before, '// after', after, '```', '', '</details>', '');
  }
  return `${lines.join('\n')}\n`;
}

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .flatMap((entry) => {
          const full = path.join(dir, entry);
          return statSync(full).isDirectory() ? walk(full) : [full];
        })
        .sort()
    : [];

async function main() {
  const { values } = parseArgs({ options: { out: { type: 'string', default: 'evidence/api' }, base: { type: 'string' } } });
  const out = path.resolve(values.out);
  const surface = path.join(out, 'surface');
  const declarations = walk(path.join(ROOT, 'dist')).filter((file) => /\.d\.[cm]?ts$/.test(file));
  if (!declarations.length) {
    console.log('::warning::evidence-api: no declaration files in dist/ — run `pnpm build` first.');
    return;
  }
  for (const file of declarations) {
    const to = path.join(surface, path.relative(ROOT, file));
    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(file, to);
  }
  const generated = path.join(ROOT, 'dist/index.d.ts');
  const report = existsSync(generated) ? normalise(readFileSync(generated, 'utf8')) : null;
  if (report !== null) writeFileSync(path.join(surface, 'report.d.ts'), report);
  console.log(`api: ${declarations.length} declaration file(s) and the API report → ${path.relative(process.cwd(), surface)}`);

  const base = values.base ?? (await baseFor());
  if (!base || report === null) return;
  const baseReport = (await loadDurableFile('api', base, 'ci', 'surface/report.d.ts')) ?? (await fetchFileAt(LEGACY_REPORT, base));
  if (baseReport === null) {
    console.log(`api: no API report at ${base.slice(0, 12)} — no diff.`);
    return;
  }
  const { default: ts } = await import('typescript');
  const diff = diffSurface(ts, baseReport, report);
  const head = runMeta().sha;
  writeFileSync(path.join(out, 'diff.json'), `${JSON.stringify({ base, head, ...diff }, null, 2)}\n`);
  writeFileSync(path.join(out, 'diff.md'), renderMarkdown(diff, { base, head }));
  console.log(
    diff.unchanged
      ? 'api: report unchanged against the merge base.'
      : `api: against ${base.slice(0, 12)} — ${diff.exports.added.length} added, ${diff.exports.removed.length} removed, ${diff.exports.changed.length} changed export(s).`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main();
  } catch (error) {
    console.log(`::warning::evidence-api: ${error.message}`);
  }
}
