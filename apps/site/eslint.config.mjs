import path from 'node:path';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import noEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import { composition } from '../../packages/design-system/scripts/eslint-composition-rule.mjs';
import { oneConstant } from '../../packages/design-system/scripts/eslint-constant-rule.mjs';
import { onceAPage } from '../../packages/design-system/scripts/eslint-once-rule.mjs';
import { stableSubscribe } from '../../packages/design-system/scripts/eslint-subscribe-rule.mjs';

/**
 * The site's lint: the same general-purpose rulesets the package ratchets
 * (`react-hooks`, `jsx-a11y`, effects that need not be effects, typescript-eslint's recommended set), at zero —
 * a new site starts clean rather than inheriting a budget. The colour rules are
 * `check:tokens`, which runs the package's own published scanner.
 */
export default tseslint.config(
  { ignores: ['.next/**', 'out/**', 'src/generated/**', 'next-env.d.ts'] },
  {
    files: ['src/**/*.{ts,tsx}', 'scripts/**/*.{mts,mjs}'],
    extends: [tseslint.configs.recommended],
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
      'react-you-might-not-need-an-effect': noEffect,
      'design-system': { rules: { 'stable-subscribe': stableSubscribe, 'one-constant': oneConstant, composition, 'once-a-page': onceAPage } },
    },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      ...noEffect.configs.recommended.rules,
      'design-system/stable-subscribe': 'error',
      // An example is printed on its page as it stands, so it has what it needs in it.
      'design-system/one-constant': ['error', { root: path.join(import.meta.dirname, 'src'), ignores: ['examples/'] }],
      'design-system/composition': 'error',
      'design-system/once-a-page': 'error',
    },
  },
);
