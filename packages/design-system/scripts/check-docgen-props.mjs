/**
 * Does every documented component publish its props?
 *
 * The Storybook is the published documentation surface, and for eight components
 * it published a docs page with an empty props table. Nothing errored; an empty
 * table renders as an empty table. That is the same failure mode `ci.yml`
 * records for the visual suite — every baseline was once a screenshot of the
 * "No Preview" panel while the suite passed throughout.
 *
 * `Button` was the one that mattered. Its props are a union
 * (`ButtonElementProps | ButtonLinkProps`) and the default `react-docgen`
 * resolves neither a union nor the `DetailedHTMLProps` intersections inside one
 * — so it emitted the component *with no props rather than failing*, and the
 * most-copied component in the package documented nothing.
 *
 * `.storybook/main.ts` now uses `react-docgen-typescript`. This is the gate that
 * keeps it working, since the extractor degrades silently in exactly the same
 * way if it is ever swapped back.
 *
 * ## Scope: components with a docs page
 *
 * Read from `storybook-static/index.json`, the same file `check:visual-coverage`
 * reads, so the two agree about what a component is. A specimen that renders
 * inside one page and takes no props is not a documentation failure, so
 * `EXCLUDED` carries those with a reason — the same contract
 * `check:visual-coverage` uses.
 *
 *   node scripts/check-docgen-props.mjs           verify
 *   node scripts/check-docgen-props.mjs --list    print the census
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'storybook-static/assets');
const INDEX = path.join(ROOT, 'storybook-static/index.json');

/**
 * Things with a docgen record that are not a documented component API. Each
 * needs a reason; an entry that stops being true shows up as an unused
 * exclusion.
 */
const EXCLUDED = {
  isExternalHref: 'A helper function, not a component.',
  useOptionalTheme: 'A hook. Its contract is its JSDoc and the API baseline.',
  NERD_GLYPHS: 'A glyph lookup table, not a component.',
  DesignSandbox: 'Takes no props — it reads the theme context and renders a fixed surface.',
  LoremIpsumPost: 'A fixture used by story files; takes no props by design.',
  TLDR: 'Renders its children under a fixed heading; children is its whole API.',
};

/** Specimen components inside the manifesto and tour pages, which take no props. */
const PAGE_SPECIMENS = [
  'AnsiTarget', 'ContrastGate', 'EmphasisSpecimen', 'FormSpecimen', 'GraphicTarget', 'HueLadder', 'LevelDiptych',
  'MediumTable', 'MotionSpecimen', 'RoleLookup', 'StateSpecimen', 'StepSpecimen', 'SurfaceRamp', 'TourPage', 'TypeSpecimen',
];
for (const name of PAGE_SPECIMENS) {
  EXCLUDED[name] ??= 'A specimen on the manifesto or tour page: takes no props.';
}

/**
 * A prop each named component declares itself. A count cannot tell whose props
 * were documented: `BarChart` once published visx `ParentSize`'s seven (#312)
 * and passed. These canaries catch a record that belongs to something else.
 */
const OWN_PROP = {
  BarChart: 'onBarClick',
};

const propNames = new Map();

function docgenProps() {
  const counts = new Map();
  for (const file of readdirSync(ASSETS)) {
    if (!file.endsWith('.js')) continue;
    const source = readFileSync(path.join(ASSETS, file), 'utf8');
    for (const match of source.matchAll(/displayName:[`"']([A-Za-z0-9_]+)[`"']/g)) {
      const after = source.slice(match.index, match.index + 20000);
      const at = after.indexOf('props:');
      const names =
        at < 0
          ? new Set()
          : new Set(
              [...after.slice(at, at + 20000).matchAll(/(\w+):\{defaultValue/g)].map((m) => m[1]),
            );
      counts.set(match[1], Math.max(counts.get(match[1]) ?? 0, names.size));
      const all = propNames.get(match[1]) ?? new Set();
      for (const n of names) all.add(n);
      propNames.set(match[1], all);
    }
  }
  return counts;
}

let index;
try {
  index = JSON.parse(readFileSync(INDEX, 'utf8'));
} catch {
  console.error('No storybook-static/index.json. Run `pnpm build-storybook` first.');
  process.exit(1);
}

/** Component names that own a docs page, from the story index. */
const documented = new Set(
  Object.values(index.entries ?? {})
    .filter((e) => e.type === 'docs')
    .map((e) => e.title.split('/').pop()),
);

const counts = docgenProps();
const bare = [];
const ok = [];

for (const [name, n] of [...counts].sort()) {
  if (EXCLUDED[name]) continue;
  if (n > 0) ok.push(`${name} (${n})`);
  else if (documented.has(name)) bare.push(name);
}

if (process.argv.includes('--list')) {
  console.log(`Documented components with props (${ok.length}):`);
  for (const entry of ok) console.log(`  ${entry}`);
  console.log(`\nExcluded (${Object.keys(EXCLUDED).length}):`);
  for (const [name, why] of Object.entries(EXCLUDED)) console.log(`  ${name} — ${why}`);
  console.log('');
}

/*
 * The components manifest, which is the machine-readable half of the same
 * question.
 *
 * `features.componentsManifest` was unset and a real build emitted no
 * `manifests/` directory at all — so an agent querying this catalogue got
 * nothing, silently. Asserting the file exists and carries props is what stops
 * that recurring: a manifest built from an extractor that emits nothing would
 * describe the catalogue as propless and look authoritative doing it.
 *
 * It resolves more than the docs pages do — `Button`'s union gives five props
 * here and two on its page — so this is also the surface worth trusting.
 */
const MANIFEST = path.join(ROOT, 'storybook-static/manifests/components.json');
let manifestProblems = [];
try {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const components = manifest.components ?? {};
  const withProps = Object.values(components).filter(
    (c) => Object.keys(c.reactDocgenTypescript?.props ?? {}).length > 0,
  );
  if (!Object.keys(components).length) {
    manifestProblems.push('The manifest lists no components.');
  } else if (withProps.length < Object.keys(components).length / 2) {
    manifestProblems.push(
      `Only ${withProps.length} of ${Object.keys(components).length} manifest entries carry props — the extractor is probably not resolving types.`,
    );
  }
  console.log(
    `Components manifest — ${withProps.length} of ${Object.keys(components).length} entries carry props.`,
  );
} catch {
  manifestProblems.push(
    'No storybook-static/manifests/components.json. `features.componentsManifest` must stay set in .storybook/main.ts.',
  );
}

console.log(
  `Docgen props OK — ${ok.length} components publish props, ${Object.keys(EXCLUDED).length} excluded with a reason.`,
);

if (manifestProblems.length) {
  console.error(`\nComponents manifest check failed:\n`);
  for (const p of manifestProblems) console.error(`  - ${p}`);
  process.exit(1);
}

const foreign = Object.entries(OWN_PROP).filter(([name, prop]) => !propNames.get(name)?.has(prop));
if (foreign.length) {
  console.error('\nDocgen props check failed — a props table that is not the component\'s own:\n');
  for (const [name, prop] of foreign) {
    console.error(`  - ${name} documents [${[...(propNames.get(name) ?? [])].join(', ')}], without its own \`${prop}\``);
  }
  console.error('\nUsually a second component exported from the same file. Move it to its own module.');
  process.exit(1);
}

if (bare.length) {
  console.error(`\nDocgen props check failed — ${bare.length} component(s) publish an empty table:\n`);
  for (const name of bare) console.error(`  - ${name}`);
  console.error(
    '\nAn empty props table renders as an empty table and errors nowhere.\n' +
      'Usually a type the extractor cannot resolve — a union, or an intersection from node_modules.\n' +
      'Fix the type, or exclude it with a reason in scripts/check-docgen-props.mjs.',
  );
  process.exit(1);
}
