#!/usr/bin/env node
/**
 * Why every dependency exists, and where it belongs — the single copy.
 *
 * Read by `check-deps.mjs`, which fails on a dependency declared without a
 * reason here or in the wrong section.
 *
 * `kind` is the section the package must be declared in:
 *   runtime — `dependencies`; shipped and imported by the compiled bundle
 *   dev     — `devDependencies`; build, test or docs tooling only
 *   peer    — `peerDependencies`; the consumer supplies it. Set `alsoDev` when
 *             this package needs its own copy to build and test against.
 *
 * Nothing runs on import. This file is data.
 */

export const MANIFEST = {
  '@fontsource/barlow': {
    kind: 'runtime',
    why: 'Self-hosted Barlow, for text and headings. `styles.css` imports it, so it resolves from the consumer\u2019s install \u2014 see the banner in that file for why these are not fetched from Google. No variable build exists, so each weight is imported individually.',
  },
  '@fontsource/jetbrains-mono': {
    kind: 'runtime',
    why: 'Self-hosted JetBrains Mono, the mono face. Four static weights, the same four as Barlow, so a weight means one thing in both faces.',
  },
  'tailwind-merge': {
    kind: 'runtime',
    why: 'Knows which Tailwind utilities conflict, so that a caller\u2019s class wins. Confined to src/lib/recipe.ts and deliberately absent from the published .d.ts, so it can be replaced without a breaking change.',
  },
  'tailwind-variants': {
    kind: 'runtime',
    why: 'Builds the style recipes in src/lib/recipe.ts: slots, variants and defaults. Confined to that file and absent from the published .d.ts, like tailwind-merge. Import it from /lite only, with our merger passed in: /config, the entry that takes a merge config, ships the conflict table twice. It costs more than a builder of our own would, and is code we do not maintain.',
  },
  '@tanstack/react-hotkeys': {
    kind: 'runtime',
    why: 'Keyboard bindings for SlideDeck (#205). Same exemption as react-table and react-virtual: a binding engine with no DOM of its own, no focus model and no ARIA — it listens, matches and fires; the components keep every keystroke\u2019s consequence. The binding tables it feeds are also the single source the docs cheatsheet renders from.',
  },
  '@tanstack/react-table': {
    kind: 'runtime',
    why: 'Headless data table state engine for DataTable (sorting and pagination; a caller with a table of its own can bring more). Not a counter-example to the one-primitive-library rule: it has no DOM, no focus model and no ARIA, which is why DataTable writes its own semantics — and why neither primitive library replaces it.',
  },
  '@tanstack/react-virtual': {
    kind: 'runtime',
    why: 'Row windowing for DataTable\u2019s `virtualize` prop. Same exemption as react-table and for the same reason: it is a measurement and range-computation engine with no DOM of its own, no focus model and no ARIA. DataTable decides which `<tr>`s mount and how they are spaced; the virtualizer never renders or styles anything, so it does not become a second primitive library under rule 4. Adopted under issue #204.',
  },
  '@base-ui/react': {
    kind: 'runtime',
    why: 'The primitive layer — the one permitted focus-management implementation, and why it is this one: docs/adr/0021-one-interaction-library.md. Runtime rather than peer because a consumer should get working components without opting in. Brings 9 packages, all MIT (verified at 1.8.0, not just the 1.7.0 the evaluation measured).',
  },
  '@visx/grid': {
    kind: 'runtime',
    why: 'Rendering-only SVG grid geometry (GridRows, GridColumns) for composed brutalist charts; no interaction primitives. See ADR 0005.',
  },
  '@visx/group': {
    kind: 'runtime',
    why: 'Rendering-only SVG transform grouping (<Group>) used across chart primitives; no interaction primitives. See ADR 0005.',
  },
  '@visx/responsive': {
    kind: 'runtime',
    why: 'Fluid responsive sizing (<ParentSize>) for composed chart layout adaptation; no focus or interaction model. See ADR 0005.',
  },
  '@visx/scale': {
    kind: 'runtime',
    why: 'D3-backed coordinate projection (scaleBand, scaleLinear, scaleLog, scaleTime) mapping domains to SVG pixels; rendering math only. The log and time scales arrived with the observability charts (#407): latency spans orders of magnitude, and a time axis needs calendar-aware ticks. See ADR 0005.',
  },
  '@visx/shape': {
    kind: 'runtime',
    why: 'Rendering-only SVG element geometry (Bar, LinePath, AreaClosed) for brutalist chart shapes; no focus, popup, or application interaction. See ADR 0005.',
  },
  '@visx/tooltip': {
    kind: 'runtime',
    why: 'Coordinate-aware tooltip positioning (useTooltip, TooltipWithBounds) without focus or popup management; ChartTooltip supplies the Card presentation. See ADR 0005.',
  },
  '@microcharts/react': {
    kind: 'runtime',
    why: 'Rendering-only SVG micro-chart geometry for fixed-size, word-sized KPI indicators such as BulletChart. It owns chart labels but no focus, popup, keyboard, or application interaction; see ADR 0005.',
  },

  react: {
    kind: 'peer',
    alsoDev: true,
    why: 'These are React components. Peer so the consumer owns the single copy; also dev so Storybook and the build have one.',
  },
  'react-dom': {
    kind: 'peer',
    alsoDev: true,
    why: 'Not imported by this package anywhere — declared because a consumer rendering these components needs it, and the Storybook react renderer does. Conventional rather than required by our own code, which is the honest reason to keep it.',
  },
  '@tailwindcss/typography': {
    kind: 'peer',
    alsoDev: true,
    why: 'prose.css does `@plugin "@tailwindcss/typography"`, and a Tailwind plugin resolves from the consumer build — it cannot be bundled. Optional, because theme.css-only consumers never load prose.css. Invisible to knip, which does not parse at-rules.',
  },
  tailwindcss: {
    kind: 'peer',
    alsoDev: true,
    why: 'styles.css does `@import "tailwindcss"`, and theme.css is a v4 `@theme` contract, so a consumer must be building with Tailwind v4. Declared so that requirement is stated rather than assumed. Also dev, for Storybook.',
  },

  '@playwright/test': { kind: 'dev', why: 'Visual regression suite and the screenshot walkthrough. Moves alone, with the render image that every rendering job pins, because a new browser redraws everything.' },
  '@storybook/addon-docs': { kind: 'dev', why: 'MDX docs pages in Storybook.' },
  '@storybook/react-vite': { kind: 'dev', why: 'Storybook framework adapter for the Vite builder.' },
  '@tanstack/intent': {
    kind: 'dev',
    why: 'Validator and publisher for the skills/ tree (#206 spike). No runtime surface: it generates, validates and staleness-checks SKILL.md files at build time, and its edit-package-json wiring (files + keywords) is committed, not re-run. Its own dependencies (@clack, cac, yaml…) never ship.',
  },
  '@tailwindcss/vite': { kind: 'dev', why: 'Compiles Tailwind inside the Storybook build.' },
  '@types/react': { kind: 'dev', why: 'Types for the react peer.' },
  '@types/react-dom': { kind: 'dev', why: 'Types for the react-dom peer.' },
  eslint: {
    kind: 'dev',
    why: 'Reports a colour written as a literal at the line that wrote it. Replaced the check-tokens.mjs ratchet, whose text-regex counted matches inside comments and regexes and so could never reach zero.',
  },
  'typescript-eslint': { kind: 'dev', why: 'TSX parser for the lint rule above; the violations live in JSX attributes.' },
  'eslint-plugin-tailwindcss': {
    kind: 'dev',
    why: 'no-custom-classname, the only check that catches a class naming nothing — the failure Tailwind is silent about. Its whitelist is derived from the stylesheets by scripts/authored-classes.mjs, so it asks "does this class exist" rather than "is it a Tailwind class".',
  },
  'eslint-plugin-react-hooks': {
    kind: 'dev',
    why: 'The Rules of Hooks, reported as warnings and held by `check:lint-budget` rather than as errors \u2014 4 violations exist today and PR #58 proved that landing this set as errors alongside its own fixes does not merge. Registered as a plugin object because the recommended set is still eslintrc-shaped and flat config rejects its `plugins` array.',
  },
  'eslint-plugin-react-you-might-not-need-an-effect': {
    kind: 'dev',
    why: 'Effects that only copy state, answer an event or tell a parent, which `react-hooks` does not report. Warnings held by `check:lint-budget` here, and errors in the apps, which are at zero.',
  },
  'eslint-plugin-jsx-a11y': {
    kind: 'dev',
    why: 'Static accessibility rules \u2014 interactive handlers on non-interactive elements, ambiguous anchor text. Complements #52\u2019s runtime axe gate rather than replacing it: this reads source, that renders the component.',
  },
  'eslint-plugin-storybook': {
    kind: 'dev',
    why: 'Storybook\u2019s own rules for story files, added by its upgrade: a default export, no import from the renderer package, awaited interactions. Versioned with `storybook`.',
  },
  '@axe-core/playwright': {
    kind: 'dev',
    why: 'Runs axe against a rendered story in `tests/a11y.spec.ts` \u2014 the runtime half of the accessibility surface, where `eslint-plugin-jsx-a11y` is the static half. Nine gates could measure colour to two decimal places and none could observe an accessibility regression until this landed.',
  },
  '@types/node': {
    kind: 'dev',
    why: 'Types for `node:fs`/`node:path` in the unit suite, which reads the generated theme.css from disk to assert its shape.',
  },
  knip: {
    kind: 'dev',
    why: 'Detects unused and unlisted dependencies, files and exports. The usage half of this check; the reason half is this script.',
  },
  'dependency-cruiser': {
    kind: 'dev',
    why: 'Reads which file imports which, types included, for `pnpm check:layers`, which holds the layers of ADR 0025. MIT.',
  },
  archunit: {
    kind: 'dev',
    why: 'Architecture rules as unit tests: what kind of file each folder holds, in `src/architecture.test.ts`. It asks for TypeScript 5, and `pnpm-workspace.yaml` gives it the 6 the scripts read, so it moves when they do. MIT.',
  },
  fallow: {
    kind: 'dev',
    why: 'How hard each function is to follow, and where to start reading a change: `pnpm complexity` and `pnpm review:brief`. Instruments, not gates. In place of `eslint-plugin-sonarjs`, whose licence is not an open-source one. Prebuilt binaries, MIT.',
  },
  jscpd: { kind: 'dev', why: 'Finds code that was copied, for `pnpm check:duplication`. MIT.' },
  publint: { kind: 'dev', why: 'Reads the packed package as bundlers and Node do, for `pnpm check:publint`: an `exports` entry with a wrong type, format or file. MIT.' },
  'reg-cli': { kind: 'dev', why: 'Compares two folders of pictures and writes the page that `pnpm review:visual` opens. MIT.' },
  storybook: { kind: 'dev', why: 'The docs and review surface, and what both visual suites screenshot.' },
  tsup: { kind: 'dev', why: 'Writes the JavaScript in `dist/`, one file per source module. The declarations are `scripts/build-types.mjs`.' },
  rolldown: { kind: 'dev', why: 'Runs `rolldown-plugin-dts`. The version Vite already brings.' },
  'rolldown-plugin-dts': {
    kind: 'dev',
    why: 'Bundles the declarations TypeScript 7 emits into `dist/index.d.ts`. `tsup` has a step for this, but it needs the API that ended with 6.',
  },
  typescript: { kind: 'dev', why: 'The compiler API that typescript-eslint and the scripts read. Held on 6: `import ts from \'typescript\'` gives only the version on 7, whose API is new and under other names. It moves when typescript-eslint and react-docgen-typescript (`apps/site`) do; our own scripts can then import the old API from `@typescript/typescript6`.' },
  '@typescript/native': {
    kind: 'dev',
    why: 'TypeScript 7 (`npm:typescript@7`), for `pnpm typecheck` and the declarations in `dist/`. Goes away when `typescript` itself moves to 7.',
  },
  vite: { kind: 'dev', why: 'Underlies the Storybook builder.' },
  vitest: {
    kind: 'dev',
    why: 'Unit suite over lib, hooks and the generated theme. Complements the Playwright suites, which assert rendering rather than logic.',
  },
  '@vitest/coverage-v8': { kind: 'dev', why: 'Coverage reporting for `pnpm test:coverage`.' },
  '@stryker-mutator/core': {
    kind: 'dev',
    why: 'Mutation testing for `pnpm test:mutation`: which changes to a module no test notices. An instrument read for its survivor list, not a score to gate on; it runs in `experiments.yml` on request, never as a PR check.',
  },
  '@stryker-mutator/vitest-runner': {
    kind: 'dev',
    why: 'Lets Stryker run each mutant through the existing Vitest suite, with per-test coverage, rather than a second test runner.',
  },
  'github-slugger': {
    kind: 'dev',
    why: 'What `slugify` and `Slugger` promise to match, so their tests compare with it. Only `slug.test.ts` imports it: the package keeps its own copy of the rules.',
  },
  'fast-check': {
    kind: 'dev',
    why: 'Property and model-based tests: generated command sequences driven through Testing Library against a small model, and the parse/format round trip of the filter grammar.',
  },
  '@antithesishq/bombadil': {
    kind: 'dev',
    why: 'Random exploration of built stories in a real browser for `pnpm test:explore`, checking after every action that focus is neither taken nor lost. Prebuilt binaries, MIT. An instrument like Stryker: it runs in `experiments.yml` on request, never as a PR check.',
  },
  '@testing-library/react': {
    kind: 'dev',
    why: 'Renders hooks and components in the unit suite, asserting behaviour through the DOM rather than internals.',
  },
  esbuild: {
    kind: 'dev',
    why: 'Bundles consumer import sets through the package name, for `check:import-graph`. Pinned to the version `tsup` already resolves, so the measurement runs through the same bundler that produces `dist/` rather than a second one that would disagree with it.',
  },
  jsdom: { kind: 'dev', why: 'DOM environment for the unit suite; the hooks under test read `document` and `navigator`.' },
};
