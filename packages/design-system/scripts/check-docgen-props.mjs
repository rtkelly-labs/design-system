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
 * Storybook 11 reads the props from the types itself and writes them to
 * `storybook-static/services/core/docgen/`, one file per docs page. This is the
 * gate that keeps that working, since an extractor degrades silently.
 *
 * ## Scope: components with a docs page
 *
 * Storybook writes a docgen file for every docs page, so the files are the scope:
 * each page's component and its subcomponents. A component that takes no props is
 * not a documentation failure, so `EXCLUDED` carries those with a reason — the
 * same contract `check:visual-coverage` uses.
 *
 *   node scripts/check-docgen-props.mjs           verify
 *   node scripts/check-docgen-props.mjs --list    print the census
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCGEN = path.join(ROOT, 'storybook-static/services/core/docgen');

/** Documented components that take no props. Each needs a reason. */
const EXCLUDED = {
  DesignSandbox: 'Takes no props — it reads the theme context and renders a fixed surface.',
  LoremIpsumPost: 'A fixture used by story files; takes no props by design.',
};

/**
 * A prop each named component declares itself. A count cannot tell whose props
 * were documented: `BarChart` once published visx `ParentSize`'s seven (#312)
 * and passed. These canaries catch a record that belongs to something else.
 */
const OWN_PROP = {
  BarChart: 'onBarClick',
};

const propNames = new Map();
/**
 * `Component.prop` for each documented prop a dependency declares, not this repo.
 * A few arrive honestly, through a union or a re-exported component. Hundreds
 * mean the extractor has stopped leaving out inherited HTML attributes.
 */
const inherited = [];
const INHERITED_CEILING = 40;

/** Props per component, and per subcomponent, over every docs page's docgen file. */
function docgenProps() {
  const counts = new Map();
  for (const file of readdirSync(DOCGEN)) {
    const { components } = JSON.parse(readFileSync(path.join(DOCGEN, file), 'utf8'));
    for (const page of Object.values(components)) {
      for (const { reactComponentMeta: meta } of [page, ...Object.values(page.subcomponents ?? {})]) {
        // A page that names no component (the manifesto, the token tables) has none.
        if (!meta) continue;
        const props = Object.entries(meta.props ?? {});
        counts.set(meta.displayName, props.length);
        propNames.set(meta.displayName, new Set(props.map(([name]) => name)));
        for (const [name, prop] of props) {
          if (prop.parent?.fileName.includes('node_modules')) inherited.push(`${meta.displayName}.${name}`);
        }
      }
    }
  }
  return counts;
}

if (!existsSync(DOCGEN)) {
  console.error('No storybook-static/services/core/docgen. Run `pnpm build-storybook` first.');
  process.exit(1);
}

const counts = docgenProps();
const bare = [];
const ok = [];

for (const [name, n] of [...counts].sort()) {
  if (EXCLUDED[name]) continue;
  if (n > 0) ok.push(`${name} (${n})`);
  else bare.push(name);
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
 */
const MANIFEST = path.join(ROOT, 'storybook-static/manifests/components.json');
let manifestProblems = [];

/** The props behind a manifest entry's `docgen` reference: `../services/….json#/components/<id>`. */
function propsAt(ref) {
  if (!ref) return 0;
  const [file, pointer] = ref.split('#/');
  const target = JSON.parse(readFileSync(path.resolve(path.dirname(MANIFEST), file), 'utf8'));
  const page = pointer.split('/').reduce((at, key) => at?.[key], target);
  return Object.keys(page?.reactComponentMeta?.props ?? {}).length;
}

try {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const components = manifest.components ?? {};
  const withProps = Object.values(components).filter(
    (c) => propsAt(c.docgen?.$ref) > 0,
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

if (inherited.length > INHERITED_CEILING) {
  console.error(`\nDocgen props check failed — ${inherited.length} documented props declared by a dependency, ceiling ${INHERITED_CEILING}:\n`);
  for (const name of inherited.slice(0, 20)) console.error(`  - ${name}`);
  console.error('\nA table of every inherited HTML attribute documents nothing. Something changed what the extractor keeps.');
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
