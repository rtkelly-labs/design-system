#!/usr/bin/env node
/**
 * Every word a reader meets comes from the catalogue (ADR 0024).
 *
 * A literal in a component cannot be translated by whoever uses it. `visible-text.mjs` says what is looked for, and
 * what cannot be seen. The words themselves are in `src/messages/en`, which is the one place they are written.
 *
 * A file that still writes its own is in `visible-text-budget.json` with how many. A count only falls: more fails, a
 * new file with any fails, and fewer fails until the line is lowered, so the list never says more than is there.
 * Delete a line at zero.
 *
 *   node scripts/check-visible-text.mjs             verify
 *   node scripts/check-visible-text.mjs --list      also print every literal left
 *   node scripts/check-visible-text.mjs --lower     write the counts that fell
 */

import { globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { visibleText } from './visible-text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUDGET = 'visible-text-budget.json';

/** Files whose words are not the package's own voice. Each says why. */
const EXCUSED = [
  [/^src\/messages\//, 'The catalogue: where the words are written.'],
  [/^src\/components\/(saas|experiments)\//, 'Whole sample pages. Their words are sample content, as a story\'s are.'],
  [/^src\/components\/blog\/LoremIpsumPost\.tsx$/, 'A sample post.'],
  [/^src\/components\/review\/samples\.ts$/, 'Sample data for the review pages.'],
  [/^src\/components\/a11yInitScript\.ts$/, 'The display settings as they are kept in storage. `text` there is the name of a setting.'],
  [/^src\/lib\/backgrounds\//, 'The names of the generated backgrounds, shown where they are chosen from. Names are not translated.'],
  [/^src\/lib\/(?:(?:type|token|form|override)Rules|intents)\.ts$/, 'What `ds-lint` prints for a developer.'],
];

const files = globSync('src/{components,lib,hooks,messages}/**/*.{ts,tsx}', { cwd: ROOT })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => !/\.(test|stories|preview)\.tsx?$/.test(file) && !EXCUSED.some(([pattern]) => pattern.test(file)))
  .sort();

const found = files.flatMap((file) => visibleText(file, readFileSync(path.join(ROOT, file), 'utf8')));
const counts = {};
for (const { file } of found) counts[file] = (counts[file] ?? 0) + 1;

const budget = JSON.parse(readFileSync(path.join(ROOT, BUDGET), 'utf8'));
const listing = process.argv.includes('--list');

if (process.argv.includes('--lower')) {
  const lowered = {};
  for (const [file, allowed] of Object.entries(budget)) if (counts[file]) lowered[file] = Math.min(allowed, counts[file]);
  writeFileSync(path.join(ROOT, BUDGET), `${JSON.stringify(lowered, null, 2)}\n`);
  for (const key of Object.keys(budget)) delete budget[key];
  Object.assign(budget, lowered);
}

const problems = [];
for (const file of new Set([...Object.keys(counts), ...Object.keys(budget)])) {
  const has = counts[file] ?? 0;
  const allowed = budget[file] ?? 0;
  if (has > allowed) {
    problems.push(`${file}: ${has} literal(s) a reader would meet, and ${allowed} allowed. Write each as a message in src/messages/en and read it with useMessages.`);
    for (const f of found.filter((f) => f.file === file)) problems.push(`    ${f.file}:${f.line}  ${f.where}  ${JSON.stringify(f.text)}`);
  } else if (has < allowed) problems.push(`${file}: ${has} left and ${BUDGET} says ${allowed}. Run \`pnpm check:visible-text --lower\`.`);
}

if (listing) for (const f of found) console.log(`${f.file}:${f.line}  ${f.where}  ${JSON.stringify(f.text)}`);

for (const problem of problems) console.error(problem);
if (problems.length) {
  console.error('\ncheck:visible-text: words outside the catalogue. See ADR 0024.');
  // Not `process.exit`: it drops what a pipe has not taken yet, and this list is long.
  process.exitCode = 1;
}

const left = Object.values(counts).reduce((sum, n) => sum + n, 0);
if (!problems.length) console.log(left ? `Visible text OK: ${left} literal(s) left in ${Object.keys(counts).length} file(s), none new.` : `Visible text OK: every word in ${files.length} files comes from the catalogue.`);
