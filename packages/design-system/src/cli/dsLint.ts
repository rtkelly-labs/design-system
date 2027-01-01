#!/usr/bin/env node
/**
 * `ds-lint`: the published rules, run by a consumer over its own sources.
 *
 * A consumer does not copy this system's rules, it runs them. A copy is a rule
 * that silently stops matching the original, which is how rig's token gate came
 * to check no type at all. So the rules ship in the package, a consumer's CI
 * calls this command, and bumping the package brings any new rule.
 *
 * Budget zero, always. This repository ratchets its own debt; a consumer's code
 * is not that debt.
 *
 * An exception has two possible homes. By default it is written at the site,
 * `ds-allow-type: <reason>` or `ds-allow-form: <reason>`, printed, and failed without a reason. A consumer
 * that wants every exception to pass a reviewer instead passes
 * `--no-inline-exceptions` and `--exceptions-file`: the marker then fails, and
 * the only way past a finding is an entry in one file that code review owns.
 * An entry that no longer excuses anything fails too, so the file cannot
 * quietly accumulate.
 *
 *   ds-lint web                                   every rule over web/
 *   ds-lint --only type web/app.css               one family
 *   ds-lint --rules                               every rule, and what it enforces
 *   ds-lint --exceptions web                      also print every exception
 *   ds-lint --no-inline-exceptions \
 *           --exceptions-file ds-exceptions.json web
 *
 * `--roles-only` also refuses what a consumer may otherwise use: a face
 * (`font-mono`), a weight (`font-bold`) or a size (`text-body`) of the scale
 * without a role. This package's own components are held to it.
 *
 * The exceptions file is a JSON array of `{ "file", "match", "reason" }`, where
 * `file` is the path ds-lint prints and `match` is the text it prints for the
 * finding. Line numbers are left out on purpose: they move with every edit. So an
 * entry excuses every finding in that file with the same text, or, with a
 * `"count"`, exactly that many: one more fails, and so does one fewer.
 *
 * Exits 0 when clean, 1 on a finding, and 2 when it could not do what was asked.
 */

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { FORM_RULES, formExceptions, scanFormRules } from '../lib/formRules.ts';
import { DESIGN_DOC, citeIntent, type Intent } from '../lib/intents.ts';
import { TOKEN_RULES, scanTokenRules, type Finding } from '../lib/tokenRules.ts';
import { ROLE_ONLY_RULES, TYPE_RULES, scanTypeRules, typeExceptions } from '../lib/typeRules.ts';
import { withoutNonColours } from './colourContext.ts';

/** The command was asked for something it cannot do. Exits 2, so CI can tell it from a finding. */
const usageError = (message: string) => Object.assign(new Error(message), { name: 'UsageError' });

export type RuleFamily = 'type' | 'tokens' | 'form';
const FAMILIES: readonly RuleFamily[] = ['type', 'tokens', 'form'];

export interface LintFinding {
  file: string;
  line: number;
  family: RuleFamily;
  ruleId: string;
  match: string;
  fix: string;
  /** What the rule enforces. */
  intent: Intent;
}

export interface LintException {
  file: string;
  line: number;
  family: RuleFamily;
  reason: string;
}

/** One entry of an exceptions file. */
export interface FileException {
  file: string;
  match: string;
  reason: string;
  /** How many findings it excuses. Without it, every one with this text. */
  count?: number;
}

const PUBLISHED = [...TYPE_RULES, ...ROLE_ONLY_RULES, ...TOKEN_RULES, ...FORM_RULES];
const RULE = new Map<string, { fix: string; intent: Intent }>(PUBLISHED.map((rule) => [rule.id, rule]));

/** What a finding says beside what it found. */
function pick(ruleId: string): { fix: string; intent: Intent } {
  const { fix, intent } = RULE.get(ruleId)!;
  return { fix, intent };
}

/** Files a rule can be broken in: markup and styles, not data. Not `.md`, where `#525` is an issue and not a colour. */
export const LINTED = /\.(?:[cm]?[jt]sx?|css|html|mdx)$/;

/** Never a consumer's own source. */
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', '.git', '.next', 'temp']);

/** Every finding and exception in one file's source. */
export function lintSource(
  file: string,
  source: string,
  families: readonly RuleFamily[] = FAMILIES,
  options: { rolesOnly?: boolean } = {},
): { findings: LintFinding[]; exceptions: LintException[] } {
  const findings: LintFinding[] = [];
  const add = (family: RuleFamily, found: readonly Finding[]) => {
    for (const { line, ruleId, match } of found) findings.push({ file, line, family, ruleId, match, ...pick(ruleId) });
  };
  if (families.includes('type')) add('type', scanTypeRules(source, options));
  if (families.includes('tokens')) add('tokens', scanTokenRules(withoutNonColours(file, source)));
  if (families.includes('form')) add('form', scanFormRules(source));
  const exceptions: LintException[] = [
    ...(families.includes('type') ? typeExceptions(source).map((e) => ({ file, family: 'type' as const, ...e })) : []),
    ...(families.includes('form') ? formExceptions(source).map((e) => ({ file, family: 'form' as const, ...e })) : []),
  ];
  return { findings, exceptions };
}

/**
 * Split findings into those an exceptions file excuses and those it does not,
 * and name every entry that is malformed or excuses nothing.
 */
export function applyExceptionsFile(
  findings: readonly LintFinding[],
  entries: readonly FileException[],
): { remaining: LintFinding[]; excused: LintFinding[]; problems: string[] } {
  const problems: string[] = [];
  const used = new Map<number, number>();
  const remaining: LintFinding[] = [];
  const excused: LintFinding[] = [];
  for (const finding of findings) {
    const at = entries.findIndex((e) => e.file === finding.file && typeof e.match === 'string' && e.match.trim() === finding.match.trim());
    if (at < 0) remaining.push(finding);
    else {
      used.set(at, (used.get(at) ?? 0) + 1);
      excused.push(finding);
    }
  }
  entries.forEach((entry, index) => {
    const where = `exception ${index + 1} (${entry.file ?? '?'}: ${entry.match ?? '?'})`;
    if (typeof entry.file !== 'string' || typeof entry.match !== 'string') {
      problems.push(`${where} needs a "file" and a "match".`);
    } else if (typeof entry.reason !== 'string' || !entry.reason.trim()) {
      problems.push(`${where} needs a reason.`);
    } else if (!used.has(index)) {
      problems.push(`${where} excuses nothing any more: delete it.`);
    } else if (entry.count !== undefined && entry.count !== used.get(index)) {
      problems.push(`${where} says "count": ${entry.count}, and there are ${used.get(index)}.`);
    }
  });
  return { remaining, excused, problems };
}

function readExceptionsFile(file: string): FileException[] {
  if (!existsSync(file)) throw usageError(`--exceptions-file: ${file} does not exist.`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (cause) {
    throw usageError(`--exceptions-file: ${file} could not be read: ${(cause as Error).message}`);
  }
  if (!Array.isArray(parsed) || parsed.some((entry) => typeof entry !== 'object' || entry === null)) {
    throw usageError(`--exceptions-file: ${file} must hold a JSON array of objects.`);
  }
  return parsed as FileException[];
}

/** The files to read under a target that exists. A link that leads nowhere is skipped. */
function collect(target: string): string[] {
  const stat = statSync(target, { throwIfNoEntry: false });
  if (!stat?.isDirectory()) return stat && LINTED.test(target) ? [target] : [];
  return readdirSync(target).flatMap((name) => (SKIPPED_DIRS.has(name) ? [] : collect(path.join(target, name))));
}

function parseFamilies(value: string | undefined): RuleFamily[] {
  const asked = (value ?? '').split(',').filter(Boolean);
  const unknown = asked.filter((name) => !FAMILIES.includes(name as RuleFamily));
  if (unknown.length || asked.length === 0) {
    throw usageError(`--only takes ${FAMILIES.join(' or ')}, comma-separated; got "${value ?? ''}".`);
  }
  return asked as RuleFamily[];
}

function parseExceptionsPath(value: string | undefined): string {
  if (!value || value.startsWith('-')) throw usageError('--exceptions-file needs a path.');
  return value;
}

const USAGE = [
  'Usage: ds-lint [--rules] [--only type|tokens|form] [--roles-only] [--exceptions] [--no-inline-exceptions] [--exceptions-file <json>] <file-or-dir>...',
  "Runs the design system's published type, colour and form rules at budget zero.",
];

/** The command. Returns the exit code rather than exiting, so it can be tested. */
export function main(argv: readonly string[], log = console.log, error = console.error): number {
  try {
    return lint(argv, log, error);
  } catch (cause) {
    if (!(cause instanceof Error && cause.name === 'UsageError')) throw cause;
    error(`ds-lint: ${cause.message}`);
    return 2;
  }
}

function lint(argv: readonly string[], log: typeof console.log, error: typeof console.error): number {
  const targets: string[] = [];
  let families: readonly RuleFamily[] = FAMILIES;
  let rolesOnly = false;
  let showExceptions = false;
  let inlineAllowed = true;
  let exceptionsFile: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--only') families = parseFamilies(argv[++i]);
    else if (arg.startsWith('--only=')) families = parseFamilies(arg.slice('--only='.length));
    else if (arg === '--roles-only') rolesOnly = true;
    else if (arg === '--exceptions') showExceptions = true;
    else if (arg === '--no-inline-exceptions') inlineAllowed = false;
    else if (arg === '--exceptions-file') exceptionsFile = parseExceptionsPath(argv[++i]);
    else if (arg.startsWith('--exceptions-file=')) exceptionsFile = parseExceptionsPath(arg.slice('--exceptions-file='.length));
    else if (arg === '--rules') {
      for (const rule of PUBLISHED) log(`${rule.label}  [${rule.id}]\n    ${rule.fix}\n    Why: ${citeIntent(rule.intent)}`);
      return 0;
    } else if (arg === '--help' || arg === '-h') {
      for (const line of USAGE) log(line);
      return 0;
    } else if (arg.startsWith('-')) throw usageError(`${arg} is not an option. See ds-lint --help.`);
    else targets.push(arg);
  }
  if (targets.length === 0) throw usageError('name at least one file or directory.');
  for (const target of targets) if (!existsSync(target)) throw usageError(`${target} does not exist.`);

  let findings: LintFinding[] = [];
  const inline: LintException[] = [];
  for (const target of targets) {
    for (const file of collect(target)) {
      const rel = path.relative(process.cwd(), file).split(path.sep).join('/');
      // Every family is read whatever --only says, so an entry for another one is not called stale.
      const result = lintSource(rel, readFileSync(file, 'utf8'), undefined, { rolesOnly });
      findings.push(...result.findings);
      inline.push(...result.exceptions.filter((e) => families.includes(e.family)));
    }
  }

  let fileProblems: string[] = [];
  let excused: LintFinding[] = [];
  if (exceptionsFile !== undefined) {
    const applied = applyExceptionsFile(findings, readExceptionsFile(exceptionsFile));
    findings = applied.remaining;
    excused = applied.excused;
    fileProblems = applied.problems.map((p) => `${exceptionsFile}: ${p}`);
  }
  findings = findings.filter((f) => families.includes(f.family));
  excused = excused.filter((f) => families.includes(f.family));

  // With inline exceptions off, the marker itself is the failure: removing it
  // brings back the finding it hid, which then needs a step or a file entry.
  const refused = inlineAllowed ? inline.filter((e) => !e.reason) : inline;

  for (const f of findings) error(`${f.file}:${f.line}  ${f.match}  [${f.family}/${f.ruleId}]\n    ${f.fix}\n    Why: ${citeIntent(f.intent)}`);
  for (const e of refused) {
    error(
      inlineAllowed
        ? `${e.file}:${e.line}  ds-allow-${e.family}: needs a reason after the colon.`
        : `${e.file}:${e.line}  ds-allow-${e.family}: is not accepted here. ${e.family === 'type' ? 'Use a role' : 'Follow the rule'}${
            exceptionsFile ? `, or record the site in ${exceptionsFile} for review` : ''
          }.`,
    );
  }
  for (const p of fileProblems) error(p);

  if (showExceptions && (inline.length || excused.length)) {
    log('Exceptions:');
    for (const e of inline) log(`  ${e.file}:${e.line}  ${e.reason || '(no reason given)'}`);
    for (const f of excused) log(`  ${f.file}:${f.line}  ${f.match}  (${exceptionsFile})`);
  }

  if (findings.length || refused.length || fileProblems.length) {
    error(
      `\n${findings.length} finding(s), ${refused.length} refused inline exception(s), ${fileProblems.length} exceptions-file problem(s). Budget is zero.`,
    );
    error(`The reasons are in ${DESIGN_DOC}`);
    return 1;
  }
  log(`ds-lint: clean (${families.join(', ')}), ${inline.length + excused.length} exception(s).`);
  return 0;
}

// A package manager runs a bin through a symlink or a shim, so compare real paths.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (cause) {
    console.error(cause);
    process.exitCode = 2;
  }
}
