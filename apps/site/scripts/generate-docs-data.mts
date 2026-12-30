/**
 * Everything the site knows about the package that the package already says.
 *
 * Three outputs, all read from the design system rather than restated here:
 *
 *   1. **The catalogue** — every component with a story, filed by the title its
 *      story declares (`Components/Data/BarChart`) and ordered by the closed
 *      vocabulary in `.storybook/sidebar.ts`. The site's navigation is this
 *      list filtered to the pages that exist, so a component recategorised in
 *      Storybook moves in the site's sidebar with no edit here. What the
 *      catalogue says and draws for each comes from the `.preview.ts` file
 *      beside it (`pnpm check:previews` in the package keeps those current).
 *   2. **The props** — `react-docgen-typescript`, with the exact options
 *      `.storybook/main.ts` hands it (including the `propFilter` that keeps
 *      inherited `HTMLAttributes` out). The same extractor, so the props table
 *      on a site page and the one on the Storybook docs page cannot disagree;
 *      `check:docgen-props` already gates that this extractor finds them.
 *
 *   3. **The manifesto** — `DESIGN.md` §1, through the parser Storybook's
 *      landing page and the manifesto PDF use.
 *
 * Why not read Storybook's `manifests/components.json`? It only exists after a
 * full `build-storybook`, which would put a Storybook build — the longest step
 * in CI — in front of every site build. Running the extractor directly costs a
 * TypeScript program over `src/components` and nothing else.
 *
 * Written to `src/generated/docs-data.json`, which is gitignored: it is a
 * cache of the package, never a source.
 */

import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import docgen from 'react-docgen-typescript';

import { slugify } from '@rtkelly-labs/design-system';
import { CATALOGUED, CATEGORIES, GROUPS } from '../../../packages/design-system/.storybook/sidebar.ts';
import { MARKS, type Preview } from '../../../packages/design-system/src/lib/preview.ts';
import { parseManifesto } from '../../../packages/design-system/src/stories/manifesto/parse.ts';
import { POSTS } from '../src/content/posts.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, '..');
const PKG = path.resolve(SITE, '../../packages/design-system');
const OUT = path.join(SITE, 'src/generated/docs-data.json');

function walk(dir: string, match: RegExp, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, match, found);
    else if (match.test(entry)) found.push(full);
  }
  return found;
}

/** Storybook's own id sanitiser: lowercase, non-alphanumerics to one dash. */
const storyId = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/* ------------------------------------------------------------------ */
/* 1. The catalogue                                                    */
/* ------------------------------------------------------------------ */

interface CatalogueEntry {
  name: string;
  group: string;
  category: string | null;
  title: string;
  storyId: string;
  /** Null for an entry with no preview, which is only ever one the catalogue does not list. */
  summary: string | null;
}

const stories = walk(path.join(PKG, 'src'), /\.stories\.tsx$/);
const titled: Omit<CatalogueEntry, 'summary'>[] = [];
for (const file of stories) {
  const source = readFileSync(file, 'utf8');
  // The meta object's title is the first `title:` naming a declared group.
  const title = [...source.matchAll(/^\s*title:\s*'([^']+)'/gm)]
    .map((m) => m[1])
    .find((t) => (GROUPS as readonly string[]).includes(t.split('/')[0]));
  if (!title) continue;
  const parts = title.split('/');
  const group = parts[0];
  const categories = CATEGORIES[group as keyof typeof CATEGORIES];
  const category = categories && parts.length === 3 ? parts[1] : null;
  titled.push({ name: parts[parts.length - 1], group, category, title, storyId: storyId(title) });
}

const groupRank = (g: string) => (GROUPS as readonly string[]).indexOf(g);
const categoryRank = (e: { group: string; category: string | null }) =>
  e.category ? (CATEGORIES[e.group as keyof typeof CATEGORIES] ?? []).indexOf(e.category) : -1;

titled.sort(
  (a, b) =>
    groupRank(a.group) - groupRank(b.group) ||
    categoryRank(a) - categoryRank(b) ||
    a.name.localeCompare(b.name),
);

/* ------------------------------------------------------------------ */
/* 2. The props                                                        */
/* ------------------------------------------------------------------ */

const parser = docgen.withCustomConfig(path.join(PKG, 'tsconfig.json'), {
  // Mirrors `.storybook/main.ts` → `typescript.reactDocgenTypescriptOptions`.
  shouldExtractLiteralValuesFromEnum: true,
  shouldRemoveUndefinedFromOptional: true,
  propFilter: (prop) => !prop.parent?.fileName.includes('node_modules'),
  savePropValueAsString: true,
});

const componentFiles = walk(path.join(PKG, 'src/components'), /^[A-Z][A-Za-z]*\.tsx$/).filter(
  (f) => !f.endsWith('.test.tsx'),
);

/**
 * Components the extractor documents wrongly, read instead through a shim that
 * types a stand-in component with the real props interface.
 *
 * `BarChart` is the one: `BarChart.tsx` re-exports visx's `ParentSize` as
 * `ResponsiveChartContainer`, and react-docgen-typescript — with exactly the
 * options Storybook uses — attributes `ParentSize`'s seven props
 * (`initialSize`, `ignoreDimensions`, …) to `BarChart` and none of its own.
 * `check:docgen-props` counts props rather than checking whose they are, so
 * it passes (issue 312). Delete the entry when the extractor sees
 * `BarChartProps` on the real file.
 */
const SHIMS: Record<string, { props: string; from: string }> = {
  BarChart: { props: 'BarChartProps', from: 'src/components/BarChart.tsx' },
};
const SHIM_DIR = path.join(SITE, 'node_modules/.cache/docgen-shims');
mkdirSync(SHIM_DIR, { recursive: true });
const shimFiles = Object.entries(SHIMS).map(([name, { props, from }]) => {
  const file = path.join(SHIM_DIR, `${name}.tsx`);
  const target = path.join(PKG, from).replace(/\.tsx$/, '');
  writeFileSync(
    file,
    `import type { ${props} } from '${target}';\n` +
      `/** shim */\nexport function ${name}(props: ${props}) { return null; }\n`,
  );
  return file;
});

interface PropRow {
  name: string;
  type: string;
  required: boolean;
  defaultValue: string | null;
  description: string;
}
interface ComponentDoc {
  name: string;
  description: string;
  file: string;
  props: PropRow[];
}

/** A union alias (`ButtonVariant`) is printed as its members, which is what a reader needs. */
function typeText(type: { name: string; raw?: string; value?: unknown }): string {
  if (type.name === 'enum' && Array.isArray(type.value) && type.value.length <= 12) {
    return (type.value as { value: string }[]).map((v) => v.value).join(' | ');
  }
  const raw = type.raw ?? type.name;
  return raw.length < 160 && !raw.includes('\n') ? raw : type.name;
}

const started = Date.now();
const docs: Record<string, ComponentDoc> = {};
const parsed = parser.parse([...componentFiles, ...shimFiles]);
const isShim = (file: string) => file.startsWith(SHIM_DIR);
for (const doc of parsed) {
  if (doc.displayName in SHIMS && !isShim(doc.filePath)) continue;
  const rows: PropRow[] = Object.values(doc.props)
    .map((p) => ({
      name: p.name,
      type: typeText(p.type),
      required: p.required,
      defaultValue: p.defaultValue?.value != null ? String(p.defaultValue.value) : null,
      description: p.description.trim(),
    }))
    // Required first, then alphabetical: the order a reader scans for.
    .sort((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name));
  const existing = docs[doc.displayName];
  if (existing && existing.props.length >= rows.length) continue;
  const shim = SHIMS[doc.displayName];
  docs[doc.displayName] = {
    name: doc.displayName,
    description: (shim ? '' : doc.description).trim(),
    file: shim ? shim.from : path.relative(PKG, doc.filePath),
    props: rows,
  };
}

const previews: Preview['entries'] = Object.assign(
  {},
  ...(await Promise.all(
    walk(path.join(PKG, 'src'), /\.preview\.ts$/).map(async (file) => ((await import(pathToFileURL(file).href)) as { preview: Preview }).preview.entries),
  )),
);

const catalogue: CatalogueEntry[] = titled.map((entry) => ({
  ...entry,
  summary: previews[entry.name]?.summary ?? null,
}));

/* ------------------------------------------------------------------ */
/* 3. The posts                                                        */
/* ------------------------------------------------------------------ */

interface PostSection {
  id: string;
  title: string;
  depth: 2 | 3;
}

/**
 * Drops fenced code blocks, pairing markers as CommonMark (and so MDX) does. An opening fence is
 * 0-3 spaces, then 3+ of one marker (backtick or tilde) and an info string, which for a backtick
 * fence may not itself contain a backtick. It closes on 0-3 spaces, at least as many of the same
 * marker, then only whitespace. An unclosed fence runs to the end of the file.
 */
function stripFences(source: string): string {
  const kept: string[] = [];
  let open: { marker: string; length: number } | null = null;
  for (const line of source.split('\n')) {
    if (open) {
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
      if (close && close[1][0] === open.marker && close[1].length >= open.length) open = null;
      continue;
    }
    const start = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (start && !(start[1][0] === '`' && start[2].includes('`'))) {
      open = { marker: start[1][0], length: start[1].length };
      continue;
    }
    kept.push(line);
  }
  return kept.join('\n');
}

/**
 * A post's `##` and `###` headings, in file order. Frontmatter and fenced code
 * are dropped first, so a `## ` inside an example is not a heading. Ids come from
 * the package's `slugify`, the function `AnchorHeading` uses when it renders
 * the heading, so the contents rail and the anchor cannot disagree.
 */
function postSections(file: string): PostSection[] {
  const source = stripFences(
    readFileSync(path.join(SITE, 'src/app', file), 'utf8')
      // CRLF and lone CR become LF first, so a fence line ending in \r still closes.
      .replace(/\r\n?/g, '\n')
      .replace(/^---\n[\s\S]*?\n---\n/, ''),
  );
  const sections: PostSection[] = [];
  const seen = new Set<string>();
  for (const line of source.split('\n')) {
    const match = /^ {0,3}(##|###)[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(line);
    if (!match) continue;
    // Heading text as rendered: links and emphasis contribute their words, not their markup.
    const title = match[2]
      .trim()
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[`*]/g, '');
    // Markup the title regex above does not strip would make the slug here differ from the one
    // `AnchorHeading` computes from the rendered text, so the rail and the anchor would drift.
    if (/[{<&_\\[\]]/.test(title)) {
      throw new Error(`${file}: heading "${title}" contains markup (one of { < & _ [ ] or a backslash); headings are plain text`);
    }
    const id = slugify(title);
    if (seen.has(id)) throw new Error(`${file}: two headings slug to ${id}`);
    seen.add(id);
    sections.push({ id, title, depth: match[1] === '##' ? 2 : 3 });
  }
  return sections;
}

const posts = Object.fromEntries(POSTS.map((post) => [post.href, postSections(post.file)]));

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  `${JSON.stringify(
    {
      groups: GROUPS,
      catalogued: CATALOGUED,
      categories: CATEGORIES,
      catalogue,
      manifesto: parseManifesto(readFileSync(path.join(PKG, '../../DESIGN.md'), 'utf8')),
      posts,
      components: Object.fromEntries(Object.entries(docs).sort(([a], [b]) => a.localeCompare(b))),
    },
    null,
    2,
  )}\n`,
);

// Apart from the rest, because the index fetches them in the browser.
const drawings = Object.fromEntries(Object.entries(previews).map(([name, { drawing }]) => [name, drawing]));
writeFileSync(path.join(SITE, 'src/generated/drawings.json'), `${JSON.stringify({ marks: MARKS, drawings })}\n`);

console.log(
  `docs-data: ${catalogue.length} catalogue entries, ${Object.keys(docs).length} components with props ` +
    `(${componentFiles.length} files, ${((Date.now() - started) / 1000).toFixed(1)}s) → ${path.relative(SITE, OUT)}`,
);

// Render the canonical admin demos against the published package entry.
// Rewriting imports prevents a second copy of its React contexts in the site.
const adminSource = readFileSync(path.join(PKG, 'src/stories/admin/fixtures.tsx'), 'utf8');
const admin = adminSource.replace(/from (['"])\.\.\/\.\.\/(?:icons|(?:components|theme)\/[^'"]+)\1/g, "from '@rtkelly-labs/design-system'");
if (/from ['"]\./.test(admin)) throw new Error('Admin fixture introduced an unsupported relative import');
writeFileSync(path.join(SITE, 'src/generated/admin.tsx'), "'use client';\n\n" + admin);
