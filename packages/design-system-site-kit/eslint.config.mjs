import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import noEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import { composition } from '../design-system/scripts/eslint-composition-rule.mjs';
import { stableSubscribe } from '../design-system/scripts/eslint-subscribe-rule.mjs';

/**
 * The rulesets the site and the samples hold themselves to, at zero warnings: this package is built on the design
 * system as they are. Colour and type by role are `ds-lint`, the design system's own command, in the `lint` script.
 */
export default tseslint.config(
  { ignores: ['dist/**'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
      'react-you-might-not-need-an-effect': noEffect,
      'design-system': { rules: { 'stable-subscribe': stableSubscribe, composition } },
    },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      ...noEffect.configs.recommended.rules,
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'separate-type-imports' }],
      'design-system/stable-subscribe': 'error',
      'design-system/composition': 'error',
    },
  },
);
