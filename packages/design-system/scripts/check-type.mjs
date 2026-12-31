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

import { applyExceptionsFile, lintSource } from '../src/cli/dsLint.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXCEPTIONS = 'type-exceptions.json';

/** The rules name what they refuse. */
const RULES = 'src/lib/typeRules.ts';

/** Files an open pull request is moving to the roles. Delete a line when its pull request is merged. */
const PENDING = {
  'src/components/docs/Prose.tsx': 818,
  'src/components/blog/BlogPost.tsx': 819,
  'src/components/blog/LoremIpsumPost.tsx': 819,
};

const files = globSync('src/{components,lib}/**/*.{ts,tsx}', { cwd: ROOT })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => file !== RULES && !/\.test\.tsx?$/.test(file))
  .sort();

const results = files.map((file) => lintSource(file, readFileSync(path.join(ROOT, file), 'utf8'), ['type'], { rolesOnly: true }));
const inline = results.flatMap((result) => result.exceptions);
const found = results.flatMap((result) => result.findings);
const waiting = found.filter((finding) => finding.file in PENDING);
const { remaining, excused, problems } = applyExceptionsFile(
  found.filter((finding) => !(finding.file in PENDING)),
  JSON.parse(readFileSync(path.join(ROOT, EXCEPTIONS), 'utf8')),
);

if (process.argv.includes('--list')) {
  for (const f of excused) console.log(`${f.file}:${f.line}  ${f.match}`);
}
for (const [file, number] of Object.entries(PENDING)) {
  const count = waiting.filter((finding) => finding.file === file).length;
  console.log(count ? `waiting for #${number}: ${file}, ${count} left` : `${file} is clean: delete its line from PENDING.`);
}

for (const f of remaining) console.error(`${f.file}:${f.line}  ${f.match}\n    ${f.fix}`);
for (const e of inline) console.error(`${e.file}:${e.line}  ds-allow-type: is not used here. List the site in ${EXCEPTIONS}.`);
for (const problem of problems) console.error(`${EXCEPTIONS}: ${problem}`);

if (remaining.length || inline.length || problems.length) {
  console.error(`\ncheck:type: ${remaining.length} without a role, ${inline.length + problems.length} problem(s) with exceptions, with ${excused.length} listed exceptions. See ADR 0017.`);
  process.exit(1);
}
console.log(`check:type: ${files.length} files ask for type by role, with ${excused.length} listed exceptions.`);
