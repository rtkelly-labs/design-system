#!/usr/bin/env node
/**
 * Every component asks for type by role (ADR 0017).
 *
 * The rules are the ones `ds-lint --only type --roles-only` runs for a consumer. An exception is an entry in
 * `type-exceptions.json`, with its reason and its exact count, so one more fails and so does one that is gone.
 *
 *   node scripts/check-type.mjs           verify
 *   node scripts/check-type.mjs --list    also print every exception
 */

import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { citeIntent } from '../src/lib/intents.ts';
import { applyExceptionsFile, lintSource } from '../src/cli/dsLint.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXCEPTIONS = 'type-exceptions.json';

/** The rules name what they refuse. */
const RULES = ['src/lib/typeRules.ts', 'src/lib/formRules.ts'];

const files = globSync('src/{components,lib}/**/*.{ts,tsx}', { cwd: ROOT })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => !RULES.includes(file) && !/\.test\.tsx?$/.test(file))
  .sort();

const results = files.map((file) => lintSource(file, readFileSync(path.join(ROOT, file), 'utf8'), ['type'], { rolesOnly: true }));
const inline = results.flatMap((result) => result.exceptions);
const found = results.flatMap((result) => result.findings);
const { remaining, excused, problems } = applyExceptionsFile(found, JSON.parse(readFileSync(path.join(ROOT, EXCEPTIONS), 'utf8')));

if (process.argv.includes('--list')) {
  for (const f of excused) console.log(`${f.file}:${f.line}  ${f.match}`);
}
for (const f of remaining) console.error(`${f.file}:${f.line}  ${f.match}\n    ${f.fix}\n    Why: ${citeIntent(f.intent)}`);
for (const e of inline) console.error(`${e.file}:${e.line}  ds-allow-type: is not used here. List the site in ${EXCEPTIONS}.`);
for (const problem of problems) console.error(`${EXCEPTIONS}: ${problem}`);

if (remaining.length || inline.length || problems.length) {
  console.error(`\ncheck:type: ${remaining.length} without a role, ${inline.length + problems.length} problem(s) with exceptions, with ${excused.length} listed exceptions. See ADR 0017.`);
  process.exit(1);
}
console.log(`check:type: ${files.length} files ask for type by role, with ${excused.length} listed exceptions.`);
