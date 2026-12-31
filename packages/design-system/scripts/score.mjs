#!/usr/bin/env node
/**
 * DS-Score: what every other check measures about this package, as one number and where it came from.
 *
 *   pnpm score                          a table
 *   pnpm --silent score --json          the report as JSON, the same bytes for the same tree
 *   pnpm score --out score.json         also write that JSON to a file
 *   pnpm score --compare base.json      what moved since a report written with --out
 *   pnpm score --compare-base           the same, against the merge base's stored evidence (in CI)
 *   pnpm score --run                    build and run the covered tests first
 *
 * **Evidence, never a gate** (ADR 0009, #510). It exits 0 whatever the score is, and 1 only when something could not be
 * measured, because a score with a hole in it is worse than none. The checks it reads are the gates.
 *
 * It needs `dist/` and `coverage/coverage-summary.json`, which `--run` makes. The rest it measures itself, by running
 * the checks and reading what they print. A check that no longer prints what is looked for stops the run by name.
 *
 * `full` needs a mutation report for every module `stryker.config.mjs` lists, in `reports/mutation/`. The report does
 * not say which commit it was measured at; `--mutation-sha` does.
 *
 * How points are worked out is in `score-math.mjs`, and what is counted in the source is in `score-source.mjs`.
 */

import { spawn } from 'node:child_process';
import { existsSync, globSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { check as checkSlots } from './check-slots.mjs';
import { census } from './client-boundary.mjs';
import { eslintReport } from './eslint-report.mjs';
import { sizes } from './evidence-bytes.mjs';
import { baseFor, loadDurableJson, writePartSafely } from './evidence.mjs';
import { CASES, bundleCase } from './import-cases.mjs';
import { PACKAGE_ROOT as ROOT, REPO_ROOT } from './repo-root.mjs';
import { LARGE_CHUNK_KB, SOFT_TARGET_KB, compare, mutationFrom, renderComparison, renderReport, score, serialise } from './score-math.mjs';
import { entriesOf, importCycles, isProduction, linesOf, measureFile } from './score-source.mjs';

/** Few enough that a laptop stays usable and a CI runner's cores are all busy. */
const PARALLEL = 4;
const COVERAGE = path.join(ROOT, 'coverage', 'coverage-summary.json');
const DIST = path.join(ROOT, 'dist', 'index.js');
const SITE = path.join(REPO_ROOT, 'apps', 'site');
const SAMPLES = path.join(REPO_ROOT, 'apps', 'samples');

const note = (message) => console.error(message);
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const bin = (name, from = ROOT) => path.join(from, 'node_modules', '.bin', name);

/** Run a command to its end. A check that says no is a result; one that crashed is not, and throws. */
function run(command, args, { cwd = ROOT, accept = [0, 1] } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    const err = [];
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => err.push(chunk));
    child.on('error', reject);
    child.on('close', (status, signal) => {
      const [stdout, stderr] = [out, err].map((chunks) => Buffer.concat(chunks).toString('utf8'));
      const name = [path.basename(command), ...args].join(' ');
      // The last line Node prints when nothing caught an exception.
      const crashed = signal || !accept.includes(status) || /^Node\.js v\d+/m.test(stderr);
      if (crashed) reject(new Error(`\`${name}\` did not finish (${signal ?? `exit ${status}`}):\n${(stderr || stdout).trim().slice(-2000)}`));
      else resolve({ name, ok: status === 0, stdout, text: `${stdout}\n${stderr}` });
    });
  });
}

const script = (name, ...args) => run(process.execPath, [path.join('scripts', `${name}.mjs`), ...args]);
const passes = async (...args) => (await script(...args)).ok;

/** The numbers `pattern` captures from what a check printed. Finding nothing is an error, not a zero. */
function numbers(result, pattern) {
  const match = pattern.exec(result.text);
  if (!match) throw new Error(`\`${result.name}\` no longer prints ${pattern}. Update what score.mjs reads from it.`);
  return match.slice(1).map(Number);
}

/** Every task's result under its own name, a few at a time. The first failure is thrown once those running end. */
async function together(tasks) {
  const queue = Object.entries(tasks);
  const results = {};
  const errors = [];
  const worker = async () => {
    for (let next = queue.shift(); next && !errors.length; next = queue.shift()) {
      const [name, task] = next;
      try {
        results[name] = await task();
      } catch (error) {
        errors.push(new Error(`${name}: ${error.message}`));
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (errors.length) throw errors[0];
  return results;
}

async function typeErrors() {
  const tsc = path.join('node_modules', '@typescript', 'native', 'bin', 'tsc');
  const results = [
    await run(process.execPath, [tsc, '--noEmit'], { accept: [0, 1, 2] }),
    await run(process.execPath, [tsc, '-p', 'tests/composition'], { accept: [0, 1, 2] }),
  ];
  return results.reduce((sum, result) => {
    const errors = [...result.text.matchAll(/error TS\d+/g)].length;
    if (!result.ok && errors === 0) throw new Error(`\`${result.name}\` failed without naming a type error:\n${result.text.trim()}`);
    return sum + errors;
  }, 0);
}

function lintCounts(files) {
  const counts = { errors: 0, prodHooks: 0, storyHooks: 0, a11y: 0, unneededEffects: 0 };
  for (const file of files) {
    const production = isProduction(path.relative(ROOT, file.filePath).split(path.sep).join('/'));
    for (const { severity, ruleId } of file.messages) {
      if (severity === 2) counts.errors += 1;
      else if (ruleId?.startsWith('react-hooks/')) counts[production ? 'prodHooks' : 'storyHooks'] += 1;
      else if (ruleId?.startsWith('jsx-a11y/')) counts.a11y += 1;
      else if (ruleId?.startsWith('react-you-might-not-need-an-effect/')) counts.unneededEffects += 1;
    }
  }
  return counts;
}

/** Errors and warnings in an app's `src/`, by the app's own ESLint and config. */
async function lintApp(app) {
  const result = await run(bin('eslint', app), ['src', '--format', 'json'], { cwd: app });
  return JSON.parse(result.stdout).reduce((sum, file) => sum + file.errorCount + file.warningCount, 0);
}

/** Colours not addressed by role: the package by its own check, and each app as its own `check:tokens` reads it. */
async function tokenViolations() {
  const { scanTokenRules } = await import('../src/lib/tokenRules.ts');
  const scan = (app, skip) =>
    globSync('src/**/*.{ts,tsx,css,mdx}', { cwd: app })
      .filter((file) => !skip.test(file.split(path.sep).join('/')))
      .reduce((sum, file) => sum + scanTokenRules(readFileSync(path.join(app, file), 'utf8')).length, 0);
  const [own] = numbers(await script('check-tokens', '--list'), /^(\d+) site\(s\), budget \d+/m);
  return own + scan(SITE, /(?:^|\/)generated\//) + scan(SAMPLES, /^src\/proposals\/candidates\.ts$/);
}

/** The weakest text pair on any level, unrounded: `check:contrast` prints it to a whole number. */
async function weakestApca() {
  const { auditContrast, isReadableTextPair } = await import('../src/theme/contrast.ts');
  const { LEVELS } = await import('../src/theme/levels.ts');
  const { CSS_MEDIUM, MEDIA_DEFINITIONS } = await import('../src/theme/media.ts');
  const pairs = auditContrast(LEVELS, MEDIA_DEFINITIONS[CSS_MEDIUM].contrastFloor).filter(isReadableTextPair);
  return Math.min(...pairs.map((pair) => Math.abs(pair.apca)));
}

/** `storybook index` lists the stories in a second, without building them. */
async function visualCoverage() {
  const temp = path.join(REPO_ROOT, 'temp');
  mkdirSync(temp, { recursive: true });
  const dir = mkdtempSync(path.join(temp, 'ds-score-'));
  try {
    const index = path.join(dir, 'index.json');
    await run(bin('storybook'), ['index', '-o', index], { accept: [0] });
    return await passes('check-visual-coverage', '--index', index);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function deadSymbols() {
  const { issues } = JSON.parse((await run(bin('knip'), ['--no-progress', '--include', 'exports,types', '--reporter', 'json'])).stdout);
  return issues
    .filter(({ file }) => file.startsWith('src/') && !file.startsWith('src/stories/') && file !== 'src/index.ts')
    .reduce((sum, { exports = [], types = [] }) => sum + exports.length + types.length, 0);
}

async function bundles() {
  let withinTarget = 0;
  for (const testCase of CASES) {
    const target = SOFT_TARGET_KB[testCase.name];
    if (!target) throw new Error(`the import case "${testCase.name}" has no SOFT_TARGET_KB in score-math.mjs`);
    const { output } = await bundleCase(ROOT, testCase);
    if (sizes(output).gzip <= target * 1024) withinTarget += 1;
  }
  const modules = globSync('dist/**/*.js', { cwd: ROOT });
  return { cases: CASES.length, withinTarget, largeChunks: modules.filter((file) => statSync(path.join(ROOT, file)).size > LARGE_CHUNK_KB * 1024).length };
}

function readSource() {
  const production = new Map(
    globSync('src/**/*.{ts,tsx}', { cwd: ROOT })
      .map((file) => file.split(path.sep).join('/'))
      .filter(isProduction)
      .sort()
      .map((file) => [file, read(file)]),
  );
  const each = [...production].map(([file, text]) => measureFile(file, text));
  const sum = (key) => each.reduce((total, file) => total + file[key], 0);
  const componentLines = [...production].filter(([file]) => /^src\/components\/.*\.tsx$/.test(file)).map(([, text]) => linesOf(text));
  const tests = globSync('src/**/*.test.{ts,tsx}', { cwd: ROOT }).map(read);
  const cycles = importCycles(production);
  return {
    source: { files: production.size, loc: sum('loc') },
    escapes: Object.fromEntries(['asAny', 'explicitAny', 'asUnknown', 'nonNull', 'tsIgnore', 'tsExpectError', 'tsNocheck'].map((key) => [key, sum(key)])),
    react: {
      effects: sum('effects'),
      filesOverFiveEffects: each.filter((file) => file.effects > 5).length,
      layoutEffects: sum('layoutEffects'),
      forwardRef: sum('forwardRef'),
      refAsProp: sum('refAsProp'),
      dangerousHtml: sum('dangerousHtml'),
    },
    disables: { hookDisablesWithReason: sum('hooksWithReason'), disablesWithoutReason: sum('withoutReason') },
    props: { types: sum('propsTypes'), overFifteen: sum('overFifteen'), overFourBooleans: sum('overFourBooleans') },
    components: { overFiveHundred: componentLines.filter((lines) => lines > 500).length, longest: Math.max(...componentLines) },
    complexity: { functions: sum('functions'), overTwentyFive: sum('overTwentyFive') },
    tests: {
      propertyFiles: tests.filter((text) => /from ['"]fast-check['"]/.test(text)).length,
      accessibilityFiles: tests.filter((text) => /userEvent|keyDown|getByRole|aria-/.test(text)).length,
    },
    cycles: { valueCycles: cycles.value.length, typeCycles: cycles.type.length },
  };
}

function readCoverage() {
  const { total } = JSON.parse(readFileSync(COVERAGE, 'utf8'));
  return Object.fromEntries(['branches', 'statements', 'functions', 'lines'].map((key) => [key, total[key].pct]));
}

async function measure() {
  const contractFile = 'src/conformance/conformance.test.tsx';
  const knownGaps = entriesOf(contractFile, read(contractFile), 'KNOWN_GAPS');
  const own = readSource();
  const slots = checkSlots();
  const r = await together({
    // Slowest first, so nothing long starts last.
    lint: () => eslintReport({ note }),
    typecheck: typeErrors,
    site: () => lintApp(SITE),
    samples: () => lintApp(SAMPLES),
    governance: () => passes('check-governance'),
    storyDocs: () => script('check-story-docs', '--list'),
    contract: () => script('check-component-contract', '--list'),
    dead: deadSymbols,
    knipDependencies: () => run(bin('knip'), ['--no-progress', '--include', 'dependencies,unlisted,unresolved,duplicates']),
    dependencies: () => passes('check-deps'),
    visualCoverage,
    importGraph: () => passes('check-import-graph'),
    client: async () => census().filter((row) => row.directive !== row.client).length,
    bundle: bundles,
    contrast: () => passes('check-contrast'),
    apca: weakestApca,
    violations: tokenViolations,
    typeRoles: () => script('check-type', '--list'),
    css: () => script('check-css'),
    componentDocs: () => script('check-component-docs'),
    tokensInStep: () => passes('build-tokens', '--check'),
    designTokensInStep: () => passes('build-design-tokens', '--check'),
    ansiInStep: () => passes('build-ansi', '--check'),
    fonts: () => passes('check-fonts'),
    previews: () => passes('check-previews'),
    references: () => passes('check-docs'),
    snippets: () => passes('check-doc-snippets'),
    skills: async () => (await run(bin('intent'), ['validate', 'skills'])).ok,
    referenceMaterial: () => passes('check-reference-material'),
  });

  const [componentFiles] = numbers(r.contract, /Component contract — \d+ components in (\d+) files/);
  const [untestedFiles] = numbers(r.contract, /^\s+untested\s+(\d+) \/ \d+/m);
  const [listed] = numbers(r.typeRoles, /with (\d+) listed exceptions?/);
  // A site with no role that is not listed yet is the same debt as one that is.
  const unlisted = Number(/^check:type: (\d+) without a role/m.exec(r.typeRoles.text)?.[1] ?? 0);
  const [passing, total] = numbers(r.componentDocs, /Component docs — (\d+) of (\d+) documented/);
  const [storied] = numbers(r.storyDocs, /^\s+(\d+) components, \d+ stories/m);
  const [belowStandard] = numbers(r.storyDocs, /^\s+(\d+) components? below standard/m);
  const clause = (name) => {
    const [meeting, of] = numbers(r.contract, new RegExp(`^${name} — .*\\n\\s+(\\d+) of (\\d+) components`, 'm'));
    return { passing: meeting, total: of };
  };
  const site = (name) => numbers(r.contract, new RegExp(`^${name} — .*\\n\\s+(\\d+) uses`, 'm'))[0];
  const declarations = (sheet) => numbers(r.css, new RegExp(`src/${sheet}\\.css\\s+(\\d+) / \\d+ declarations`))[0];

  return {
    source: own.source,
    coverage: readCoverage(),
    types: { errors: r.typecheck, ...own.escapes },
    tests: { componentFiles, untestedFiles, ...own.tests },
    lint: { ...lintCounts(r.lint), ...own.disables },
    react: own.react,
    apps: { site: r.site, samples: r.samples },
    contract: {
      exported: slots.all.length,
      slotProblems: slots.problems.length,
      knownGaps,
      ref: clause('ref'),
      displayName: clause('displayName'),
      recipe: clause('recipe'),
      spread: clause('spread'),
      inlineStyle: site('inlineStyle'),
      classCalc: site('classCalc'),
      slotReach: site('slotReach'),
    },
    props: own.props,
    contrast: { passes: r.contrast, weakestApca: r.apca },
    tokens: { violations: r.violations },
    typeRoles: { listed: listed + unlisted, pending: [...r.typeRoles.text.matchAll(/^waiting for #\d+: .*, (\d+) left$/gm)].reduce((sum, [, left]) => sum + Number(left), 0) },
    sync: { tokens: r.tokensInStep, designTokens: r.designTokensInStep, ansi: r.ansiInStep, fonts: r.fonts },
    css: { styles: declarations('styles'), prose: declarations('prose') },
    graph: { importGraph: r.importGraph, clientMismatches: r.client, ...own.cycles },
    components: own.components,
    complexity: own.complexity,
    dead: { symbols: r.dead, dependenciesClean: r.dependencies && r.knipDependencies.ok },
    bundle: r.bundle,
    docs: {
      documented: { passing, total },
      stories: { passing: storied - belowStandard, total: storied },
      previews: r.previews,
      references: r.references,
      snippets: r.snippets,
      governance: r.governance,
      visualCoverage: r.visualCoverage,
      skills: r.skills,
      referenceMaterial: r.referenceMaterial,
    },
  };
}

/** Stryker's reports, the one that also mutates strings first. */
async function readMutation(commit) {
  const dir = path.join(ROOT, 'reports', 'mutation');
  const found = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.json')).sort() : [];
  const { default: stryker } = await import('../stryker.config.mjs');
  return mutationFrom(found.map((name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'))), stryker.mutate, commit);
}

/** Build and run the covered tests. `tsup` alone, because `pnpm build` rewrites the token files the score checks. */
async function prepare() {
  note('Building…');
  await run(bin('tsup'), [], { accept: [0] });
  note('Running the tests with coverage…');
  const started = Date.now();
  const result = await run(bin('vitest'), ['run', '--coverage']);
  // Coverage under its floor also exits 1, and that coverage is worth scoring. Failing tests write none.
  if (!result.ok && !(existsSync(COVERAGE) && statSync(COVERAGE).mtimeMs >= started)) throw new Error(`the tests failed:\n${result.text.slice(-2000)}`);
}

function checkInputs() {
  const missing = [
    [DIST, 'pnpm build'],
    [COVERAGE, 'pnpm test:coverage'],
  ].filter(([file]) => !existsSync(file));
  if (missing.length) {
    throw new Error(`${missing.map(([file, command]) => `${path.relative(ROOT, file)} is missing: run \`${command}\``).join('; ')}, or \`pnpm score --run\` for everything.`);
  }
  const newest = Math.max(...globSync('src/**/*.{ts,tsx,css}', { cwd: ROOT }).map((file) => statSync(path.join(ROOT, file)).mtimeMs));
  for (const file of [DIST, COVERAGE]) {
    if (statSync(file).mtimeMs < newest) note(`Warning: ${path.relative(ROOT, file)} is older than the source. \`pnpm score --run\` makes it again.`);
  }
}

/** A report from `--out`, or the same one inside an evidence part. */
function asReport(json, from) {
  const report = json?.data ?? json;
  if (!report?.live || !Array.isArray(report.pillars)) throw new Error(`${from} is not a DS-Score report`);
  return report;
}

async function main() {
  // `pnpm score -- --json` hands the `--` on.
  const args = process.argv.slice(2);
  while (args[0] === '--') args.shift();
  const { values } = parseArgs({
    args,
    options: {
      json: { type: 'boolean' },
      out: { type: 'string' },
      compare: { type: 'string' },
      'compare-base': { type: 'boolean' },
      'mutation-sha': { type: 'string' },
      run: { type: 'boolean' },
    },
  });
  // pnpm changes directory to the package; a path is relative to where the command was typed.
  const at = (file) => path.resolve(process.env.INIT_CWD ?? process.cwd(), file);
  // Read first, so a mistyped path does not cost a whole run.
  let base = values.compare ? asReport(JSON.parse(readFileSync(at(values.compare), 'utf8')), values.compare) : null;

  if (values.run) await prepare();
  checkInputs();
  const report = score(await measure(), await readMutation(values['mutation-sha']));

  if (values['compare-base']) {
    const sha = await baseFor();
    const stored = sha && (await loadDurableJson('score', sha, 'ci'));
    if (stored) base = asReport(stored, `the score at ${sha}`);
    else note(sha ? `No score is stored for the base, ${sha.slice(0, 12)}, so there is nothing to compare with.` : 'Not a pull request, so there is no base to compare with.');
  }

  if (values.out) {
    mkdirSync(path.dirname(at(values.out)), { recursive: true });
    writeFileSync(at(values.out), serialise(report));
  }
  if (process.env.EVIDENCE_DIR) writePartSafely(path.join(process.env.EVIDENCE_DIR, 'score.json'), 'score', report, process.env, note);

  const delta = base && compare(base, report);
  if (values.json) process.stdout.write(serialise(delta ? { ...report, comparison: delta } : report));
  else console.log([renderReport(report), delta && renderComparison(delta)].filter(Boolean).join('\n'));
}

try {
  await main();
} catch (error) {
  console.error(`No score: ${error.message}`);
  process.exitCode = 1;
}
