/**
 * Mutation testing, as a measuring instrument rather than a gate.
 *
 * Coverage says a line ran. A killed mutant says a test noticed the line
 * change. This config exists to put a number on the second for a curated set
 * of pure logic modules and representative stateful components, so that a new
 * kind of test (model-based, or written against the survivors) can be scored
 * against the suite that was already there. It runs in
 * `.github/workflows/experiments.yml`, never in `ci.yml`, and nothing fails on
 * the score: `thresholds.break` is unset on purpose.
 *
 * ## Why `StringLiteral` is excluded here (and enabled in `stryker.logic.config.mjs`)
 *
 * Most string literals in a `.tsx` component are Tailwind class lists. Mutating
 * one to `""` survives every unit test, and should: `docs/testing.md` says
 * asserting class strings is a worse version of a screenshot, and the visual
 * suite is where appearance is gated. Left in, the survivor list is dominated
 * by mutants no unit test is supposed to kill, and the score measures the
 * styling surface rather than the logic.
 *
 * Pure `.ts` modules (parsers, formatters, colour maths, CLI validators) do
 * not carry Tailwind layout classes — their strings *are* logic (operators,
 * error messages, colour formats, ANSI roles, CLI flags). Use
 * `pnpm test:mutation:logic` (`stryker.logic.config.mjs`) to mutate them with
 * `StringLiteral` enabled.
 *
 * ## In place
 *
 * The CI checkout is disposable, and mutating it in place sidesteps copying a
 * pnpm workspace's symlinked `node_modules` into Stryker's sandbox. Never run
 * this on a working tree with uncommitted changes; an interrupted run can
 * leave a mutant in a source file.
 *
 *   pnpm test:mutation                     all modules below (StringLiteral off)
 *   pnpm test:mutation:logic               pure .ts modules (StringLiteral on)
 *   pnpm test:mutation --mutate <glob>     another module, same settings
 */

/** Pure `.ts` logic modules — mutated with `StringLiteral` on in `stryker.logic.config.mjs`. */
export const LOGIC_MODULES = [
  // The filter-expression parser and formatter: pure, and the oracle the
  // FilterBar model leans on.
  'src/lib/filters.ts',
  // ANSI escape parser and output/transcript line classifier.
  'src/lib/terminalText.ts',
  // Span layout, critical path, OTLP parsing, GenAI usage and replay model.
  'src/lib/trace.ts',
  // UTC time-range normalisation, bucketing, tick alignment and formatters.
  'src/lib/timeRange.ts',
  // Colour parsing, compositing, WCAG / APCA contrast and ladder audits.
  'src/theme/contrast.ts',
  // Reader colour-set and high-contrast overrides over a theme ladder.
  'src/theme/preferences.ts',
  // Published consumer CLI: argument parsing, scanning and exceptions files.
  'src/cli/dsLint.ts',
];

const COMPONENT_MODULES = [
  // A hand-written state machine: owned or controlled list, text, edit
  // index, error.
  'src/components/FilterBar.tsx',
  // A thin wrapper; Base UI owns the keyboard model. Included as the
  // control case — mutants here are mostly prop forwarding.
  'src/components/Menu.tsx',
];

// Options: https://stryker-mutator.io/docs/stryker-js/configuration/
export default {
  testRunner: 'vitest',
  vitest: {
    configFile: 'vitest.stryker.config.mts',
    // Only the test files that import a mutated module, through Vitest's own
    // module graph — the other ~100 files cannot kill these mutants.
    related: true,
  },
  plugins: ['@stryker-mutator/vitest-runner'],
  coverageAnalysis: 'perTest',
  inPlace: true,
  mutate: [...LOGIC_MODULES, ...COMPONENT_MODULES],
  mutator: {
    excludedMutations: ['StringLiteral'],
  },
  ignoreStatic: true,
  concurrency: 4,
  timeoutMS: 20000,
  reporters: ['clear-text', 'progress-append-only', 'json', 'html'],
  clearTextReporter: { allowColor: false, reportScoreTable: true, reportMutants: true },
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
  // Scratch lives under the repository-root temp/ (AGENTS.md rule 11).
  tempDirName: '../../temp/stryker',
  cleanTempDir: true,
};
