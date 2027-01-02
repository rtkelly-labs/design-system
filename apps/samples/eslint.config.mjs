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
 * The same general-purpose rulesets the design-system site holds itself to
 * (`react-hooks`, `jsx-a11y`, effects that need not be effects, typescript-eslint's recommended set), at zero
 * warnings. Colour rules are `check:tokens`, the package's own scanner.
 */
export default tseslint.config(
  { ignores: ['.next/**', 'out/**', 'compendium/**', 'storybook-static/**', 'temp/**', 'next-env.d.ts'] },
  {
    files: ['src/**/*.{ts,tsx}', '.storybook/*.{ts,tsx}', 'harness/**/*.{ts,js}', 'scripts/**/*.mjs', 'mdx/**/*.mjs'],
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
      // The bridge has no imports, so that an app elsewhere can take a copy of it.
      'design-system/one-constant': ['error', { root: path.join(import.meta.dirname, 'src'), ignores: ['samples/bridge.ts'] }],
      'design-system/composition': 'error',
      'design-system/once-a-page': 'error',
    },
  },
);
