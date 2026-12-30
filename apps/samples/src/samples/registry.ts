/**
 * The samples: whole product pages composed from `@rtkelly-labs/design-system`,
 * each served full-page at `/<slug>/`.
 *
 * Metadata only, so server code (the index, `generateStaticParams`, the
 * harness's manifest validation through `samples.json`) can read it without
 * importing client components. The renderers live in `./index.tsx`, keyed by
 * the same slug.
 *
 * `source` says where the composition lives. `local` samples are code in this
 * repo, under `src/apps/<slug>/`: a variant of one is a branch here. `package`
 * samples are components the package exports: a variant of one is a package
 * version (or a design-system branch built and linked).
 */
/**
 * What a sample is for, which is also how the index groups it.
 *
 * - `pages`: a whole product page (Atomic Design's top tier).
 * - `tiers`: the ladder under the pages, from tokens to templates.
 * - `cards`: one design choice in one frame, at a size made to be shared.
 * - `proposals`: short-lived. A proposal exists only while an A/B comparison of it
 *   is open, beside that experiment; once decided it is deleted, and the commit
 *   message records the question, the choices and the answer.
 */
export type SampleGroup = 'pages' | 'tiers' | 'cards' | 'proposals';

export const SAMPLE_GROUPS: readonly { id: SampleGroup; title: string; lede: string }[] = [
  {
    id: 'pages',
    title: 'Pages',
    lede: 'Whole product pages. Local pages are code in this repo; package pages are compositions the package exports.',
  },
  {
    id: 'tiers',
    title: 'Tiers',
    lede: 'The ladder under a page: tokens, atoms, molecules, organisms and templates, each built from the one below.',
  },
  {
    id: 'cards',
    title: 'Design-choice cards',
    lede: 'One choice per frame, drawn by the system itself at 16:9, 4:5 and 1:1. Export them with pnpm cards.',
  },
  {
    id: 'proposals',
    title: 'Proposals',
    lede: 'Candidates under an open A/B comparison. Each is here only while its experiment runs, and is deleted once decided.',
  },
];

export interface SampleDef {
  slug: string;
  group: SampleGroup;
  title: string;
  /** One sentence for the index card and the page's meta description. */
  lede: string;
  source: 'local' | 'package';
  /** Fills exactly the window under the bar, scrolling inside itself (an app shell, not a page). */
  fullHeight?: boolean;
  /**
   * Drop the site's bar. `wide`: on a wide window only, where the page leaves the
   * corner a margin of its own. `always`: the page has a bar, which leaves the corner its place at any width.
   */
  bare?: 'wide' | 'always';
}

export const SAMPLES: readonly SampleDef[] = [
  {
    slug: 'kanban',
    group: 'pages',
    title: 'Kanban board',
    lede: 'A project board with draggable cards, column menus, filters and a card editor.',
    source: 'local',
  },
  {
    slug: 'inbox',
    group: 'pages',
    title: 'Inbox',
    lede: 'An issue inbox: saved views, a filterable list with selection and a reading pane.',
    source: 'local',
    fullHeight: true,
  },
  {
    slug: 'settings',
    group: 'pages',
    title: 'Settings',
    lede: 'Repository settings, API keys and a danger zone composed from form primitives.',
    source: 'local',
  },
  {
    slug: 'configuration',
    group: 'pages',
    title: 'Configuration',
    lede: 'A deployment\'s configuration without a wall of text boxes: lines to read, usual answers, paired fields and variables.',
    source: 'local',
  },
  {
    slug: 'calendar',
    group: 'pages',
    title: 'Calendar',
    lede: 'A month and week calendar with events and an editor.',
    source: 'local',
  },
  {
    slug: 'editor',
    group: 'pages',
    title: 'IDE',
    lede: 'A code editor: files, tabs, a panel of problems and a terminal around code that can be typed in, tested and committed.',
    source: 'local',
    fullHeight: true,
    bare: 'always',
  },
  {
    slug: 'landing-page',
    group: 'pages',
    title: 'SaaS landing page',
    lede: 'A product marketing page: hero, feature grid, a deploy log, three price plans and a closing call to action.',
    source: 'package',
  },
  {
    slug: 'two-surfaces',
    group: 'pages',
    title: 'Landing page on two surfaces',
    lede: 'The design system’s own front page: one pile of cubes in chalk on slate and ink on paper, with a line between them to drag.',
    source: 'local',
  },
  {
    slug: 'docs-home',
    group: 'pages',
    title: 'Docs home',
    lede: 'Documentation that opens on three places, each a block in a grid of squares that grow towards it. The one you point at spreads, and its colour carries on down the page.',
    source: 'local',
  },
  {
    slug: 'three-sides',
    group: 'pages',
    title: 'Front page with three sides',
    lede: 'A documentation front page on one large cube. Each face is a way in, and carries a component from the package.',
    source: 'local',
  },
  {
    slug: 'spiral',
    group: 'pages',
    title: 'Front page with a spiral',
    lede: 'The three accents wound into one large spiral, too big for the page.',
    source: 'local',
  },
  {
    slug: 'ridgeline',
    group: 'pages',
    title: 'Front page with a ridgeline',
    lede: 'One screen of solid hills in the three accents. The title is cut out of the sky and stands behind them.',
    source: 'local',
  },
  {
    slug: 'peaks',
    group: 'pages',
    title: 'Front page with peaks',
    lede: 'A personal site’s first screen: a name, and a sun going down behind mountains. The picture is drawn from one number, so it can change every day.',
    source: 'local',
  },
  {
    slug: 'observability',
    group: 'pages',
    title: 'Observability console',
    lede: 'An ops console for a checkout service mid-incident: charts, a latency heatmap, alerts, logs, traces and a service map.',
    source: 'package',
  },
  {
    slug: 'review-report',
    group: 'pages',
    title: 'Review report',
    lede: 'A comparison report: verdict, provenance, measured drift with direction, records by identity and changed files as line diffs.',
    source: 'package',
  },
  {
    slug: 'pull-request',
    group: 'pages',
    title: 'Pull request review',
    lede: 'A pull request under review: checks, reviewers, a conversation led by a comparison verdict, and diffs with pinned comments.',
    source: 'package',
  },
  {
    slug: 'blog',
    group: 'pages',
    title: 'Blog front page',
    lede: 'A personal site: one name on a drawn horizon, then the writing, with no header between them.',
    source: 'local',
    bare: 'wide',
  },
  {
    slug: 'blog-post',
    group: 'pages',
    title: 'Blog post',
    lede: 'An article written in MDX: the title once, a narrow column, contents in the margin, with code, a terminal and figures.',
    source: 'local',
    bare: 'wide',
  },
  {
    slug: 'blog-note',
    group: 'pages',
    title: 'Blog post, short',
    lede: 'The same page for a two minute article: no contents, because it is its own.',
    source: 'local',
    bare: 'wide',
  },
  {
    slug: 'code',
    group: 'pages',
    title: 'Code in many languages',
    lede: 'Fourteen short files, from TypeScript to SQL, each written to put the code colours next to each other.',
    source: 'local',
  },
  {
    slug: 'backgrounds',
    group: 'pages',
    title: 'Generated backgrounds',
    lede: 'Every generated background behind real text: pick one, play it, and compare the strength for reading on with the picture itself.',
    source: 'local',
  },
  {
    slug: 'atomic-ladder',
    group: 'tiers',
    title: 'Atomic ladder',
    lede: 'One API-key row followed up the tiers: the tokens it reads, its atoms, the molecule, the organism, the template and the page.',
    source: 'local',
  },
  {
    slug: 'card-palette',
    group: 'cards',
    title: 'Card: colour by role',
    lede: 'Surfaces, text, borders, accents and status of the current Level, with measured contrast.',
    source: 'local',
  },
  {
    slug: 'card-type',
    group: 'cards',
    title: 'Card: three voices',
    lede: 'Display, body and mono, and the six steps of the type scale.',
    source: 'local',
  },
  {
    slug: 'card-components',
    group: 'cards',
    title: 'Card: hard edges',
    lede: 'Buttons, badges, a field and a stat in one frame: the geometry every component shares.',
    source: 'local',
  },
  {
    slug: 'card-levels',
    group: 'cards',
    title: 'Card: two Levels',
    lede: 'The same composition on slate and on sketch, side by side.',
    source: 'local',
  },
  {
    slug: 'card-status',
    group: 'cards',
    title: 'Card: accent and status',
    lede: 'Every accent beside every status colour, with the collisions between them counted.',
    source: 'local',
  },
];
