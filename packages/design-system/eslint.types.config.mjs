import tseslint from 'typescript-eslint';

/**
 * The one rule that needs types, apart from `eslint.config.mjs` because that one reads a file by itself.
 *
 * A message is given one object (ADR 0024), and TypeScript lets any object into a template string, so
 * `(count) => `${count} files`` compiles and says `[object Object] files`. This is what sees it.
 */
export default tseslint.config({
  name: 'design-system/no-object-in-text',
  files: ['src/**/*.{ts,tsx}'],
  // A directive for a rule of the other config means nothing here.
  linterOptions: { noInlineConfig: true },
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
  },
  plugins: { '@typescript-eslint': tseslint.plugin },
  rules: {
    '@typescript-eslint/restrict-template-expressions': [
      'error',
      { allowAny: true, allowArray: true, allowBoolean: true, allowNever: true, allowNullish: true, allowNumber: true, allowRegExp: true },
    ],
  },
});
