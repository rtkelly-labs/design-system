import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

/**
 * The same general-purpose rulesets the design-system site holds itself to
 * (`react-hooks`, `jsx-a11y`, typescript-eslint's recommended set), at zero
 * warnings. Colour rules are `check:tokens`, the package's own scanner.
 */
export default tseslint.config(
  { ignores: ['.next/**', 'out/**', 'compendium/**', 'temp/**', 'next-env.d.ts'] },
  {
    files: ['src/**/*.{ts,tsx}', 'harness/**/*.{ts,js}', 'scripts/**/*.mjs', 'mdx/**/*.mjs'],
    extends: [tseslint.configs.recommended],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
    },
  },
);
