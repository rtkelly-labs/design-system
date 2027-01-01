import base, { LOGIC_MODULES } from './stryker.config.mjs';

/**
 * Pure `.ts` logic modules with `StringLiteral` mutations enabled.
 *
 * Unlike `.tsx` components, string literals here carry behaviour — operators,
 * error messages, colour formats, ANSI role mappings and CLI flags — rather
 * than Tailwind layout classes, so mutating them measures real test gaps.
 *
 *   pnpm test:mutation:logic                     all pure logic modules
 *   pnpm test:mutation:logic --mutate <glob>     one module, StringLiteral on
 */
export default {
  ...base,
  mutate: LOGIC_MODULES,
  mutator: {
    ...base.mutator,
    excludedMutations: [],
  },
  jsonReporter: { fileName: 'reports/mutation/logic.json' },
  htmlReporter: { fileName: 'reports/mutation/logic.html' },
};
