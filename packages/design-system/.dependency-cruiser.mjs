/**
 * Which way imports may point (ADR 0025). `pnpm check:layers` runs it and holds the exceptions.
 *
 * The layers, from the bottom. A file imports from its own layer and the ones before it:
 *
 *   theme, messages, lib, icons   values, words, arithmetic and drawings. No component
 *   hooks                         behaviour with no look of its own
 *   components/*.tsx              the components everything else is made of
 *   components/<domain>/          components for one kind of page: docs, review, code, blog, slides, marketing
 *   components/saas, experiments  whole pages, which may use any domain
 *   stories, slots, conformance   show and check the rest. Never shipped
 *
 * This file reads imports only. What a file may hold is `src/architecture.test.ts`.
 */

/** Tests and previews describe a component from outside it, so they may import anything. */
const DESCRIBES = '\\.(test|preview)\\.tsx?$|^src/test-setup';
const DOMAIN = '(blog|code|docs|marketing|review|slides)';
const PAGE = '(experiments|saas)';

/** Files in `layer` import nothing under `src/` but what is in `allowed`. */
const only = (name, layer, allowed, comment) => ({
  name,
  comment,
  severity: 'error',
  from: { path: `^src/${layer}/`, pathNot: DESCRIBES },
  to: { path: '^src/', pathNot: [layer, ...allowed].map((each) => `^src/${each}/`) },
});

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    {
      name: 'no-cycles',
      comment: 'Two files that import each other are one file in two halves: neither can be read, tested or moved alone. Move what both need into a third.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'theme-is-the-base',
      comment: 'Everything is drawn from the theme, so it can rest on nothing. `lib/theme.ts` names its roles, and only the types of those names may be used.',
      severity: 'error',
      from: { path: '^src/theme/', pathNot: DESCRIBES },
      to: { path: '^src/', pathNot: ['^src/theme/', '^src/lib/theme\\.ts$'] },
    },
    {
      name: 'theme-takes-only-types-from-lib',
      comment: 'A value from `lib/theme.ts` would make the two need each other at run time. Use `import type`.',
      severity: 'error',
      from: { path: '^src/theme/', pathNot: DESCRIBES },
      to: { path: '^src/lib/theme\\.ts$', dependencyTypesNot: ['type-only'] },
    },
    only('messages-hold-words', 'messages', ['theme'], 'The catalogue is words. A consumer replaces it without loading a component.'),
    only('lib-knows-no-component', 'lib', ['theme', 'messages'], 'Arithmetic that knows a component cannot be used by another one. Move the type or the function it needs down into `lib`.'),
    only('icons-are-drawings', 'icons', ['lib'], 'An icon is used everywhere, so what it imports arrives everywhere.'),
    only('hooks-know-no-component', 'hooks', ['lib', 'theme', 'messages'], 'A hook is shared by components. One that imports a component can only be used where that component makes sense.'),
    {
      name: 'components-know-no-domain',
      comment: 'A general component that imports one for docs or review brings that domain to everybody who uses it. Move the shared part up beside the general components.',
      severity: 'error',
      from: { path: '^src/components/[^/]+$', pathNot: DESCRIBES },
      to: { path: `^src/components/(${DOMAIN}|${PAGE})/` },
    },
    {
      name: 'domains-are-separate',
      comment: 'Two domains that share a component have found a general one. Move it up beside the general components.',
      severity: 'error',
      from: { path: `^src/components/${DOMAIN}/`, pathNot: DESCRIBES },
      to: { path: `^src/components/(${DOMAIN}|${PAGE})/`, pathNot: '^src/components/$1/' },
    },
    {
      name: 'shipped-never-imports-its-checks',
      comment: 'Stories, slots and conformance are not in the package, and the entry point is for consumers. Importing `index.ts` from inside loads everything.',
      severity: 'error',
      from: { path: '^src/(components|hooks|lib|icons|theme|messages|cli)/', pathNot: DESCRIBES },
      to: { path: '^src/(stories|slots|conformance)/|^src/index\\.ts$' },
    },
    {
      name: 'values-and-words-need-no-react',
      comment: 'The theme and the words are data, which a build script or another framework can read. Importing React ends that.',
      severity: 'error',
      from: { path: '^src/(theme|messages)/', pathNot: DESCRIBES },
      to: { path: 'node_modules/(@types/)?react(-dom)?/' },
    },
    {
      name: 'interaction-stays-in-components',
      comment: 'Base UI is an implementation detail of a component (ADR 0021). Below the components nothing should need to know it is there.',
      severity: 'error',
      from: { path: '^src/(hooks|lib|theme|messages|icons)/', pathNot: DESCRIBES },
      to: { path: 'node_modules/@base-ui/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Also the imports TypeScript removes: one that is only a type still says which file knows about which.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'types', 'default'] },
  },
};
