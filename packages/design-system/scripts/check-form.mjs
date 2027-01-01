#!/usr/bin/env node
/**
 * Hold this repository to the form rules it publishes (`src/lib/formRules.ts`), at zero.
 *
 * It reads what `ds-lint` reads and says what `ds-lint` says, over the package, its Storybook, the reports and
 * both apps. Tests are left out: they hold the text a rule looks for.
 *
 *   node scripts/check-form.mjs           fail on a finding, or an exception with no reason
 *   node scripts/check-form.mjs --list    print every exception and its reason
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { citeIntent } from '../src/lib/intents.ts';
import { LINTED, lintSource } from '../src/cli/dsLint.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SOURCES = [
  'packages/design-system/src',
  'packages/design-system/.storybook',
  'packages/design-system-report/src',
  'packages/design-system-report/reports',
  'apps/site/src',
  'apps/samples/src',
];
/** The rules themselves, which have to spell out what they forbid. */
const SKIPPED = /\.test\.|\/src\/cli\/|\/lib\/(?:form|type|token)Rules\.ts$|\/generated\//;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', ...SOURCES], { cwd: ROOT, encoding: 'utf8' })
  .split('\0')
  .filter((file) => LINTED.test(file) && !SKIPPED.test(file) && existsSync(path.join(ROOT, file)));
const found = files.map((file) => lintSource(file, readFileSync(path.join(ROOT, file), 'utf8'), ['form']));
const findings = found.flatMap((one) => one.findings);
const exceptions = found.flatMap((one) => one.exceptions);
const unexplained = exceptions.filter((one) => !one.reason);

if (process.argv.includes('--list')) for (const one of exceptions) console.log(`${one.file}:${one.line}  ${one.reason}`);
for (const f of findings) console.error(`${f.file}:${f.line}  ${f.match}  [${f.ruleId}]\n    ${f.fix}\n    Why: ${citeIntent(f.intent)}`);
for (const one of unexplained) console.error(`${one.file}:${one.line}  ds-allow-form: needs a reason after the colon.`);
if (findings.length || unexplained.length) process.exit(1);
console.log(`Form OK: ${files.length} files, ${exceptions.length} exceptions, each with its reason.`);
