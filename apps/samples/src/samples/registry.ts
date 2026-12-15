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
 * - `proposals`: candidates that are not in the package yet, side by side. Once a
 *   question is decided its page keeps only what was chosen, and says so.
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
    lede: 'Candidates that are not in the package: compared here before any of them is written into it.',
  },
];

export interface SampleDef {
  slug: string;
  group: SampleGroup;
  title: string;
  /** One sentence for the index card and the page's meta description. */
  lede: string;
  source: 'local' | 'package';
  /** Fills exactly the viewport under the sample bar, scrolling inside itself (an app shell, not a page). */
  fullHeight?: boolean;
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
  },
  {
    slug: 'visual-review',
    group: 'pages',
    title: 'Visual review',
    lede: 'A gallery of visual evidence: every page against a root, ranked by how much of the screen changed, opened side by side.',
    source: 'local',
  },
  {
    slug: 'settings',
    group: 'pages',
    title: 'Settings',
    lede: 'Repository settings, API keys and a danger zone composed from form primitives.',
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
    title: 'Editor workbench',
    lede: 'A code editor workbench: file tabs, explorer, problems and terminal panels.',
    source: 'local',
    fullHeight: true,
  },
  {
    slug: 'landing-page',
    group: 'pages',
    title: 'SaaS landing page',
    lede: 'A product marketing page: hero, feature grid, a deploy log, three price plans and a closing call to action.',
    source: 'package',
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
    lede: 'The same composition on midnight and on sketch, side by side.',
    source: 'local',
  },
  {
    slug: 'card-status',
    group: 'cards',
    title: 'Card: accent and status',
    lede: 'Every accent beside every status colour, with the collisions between them counted.',
    source: 'local',
  },
  {
    slug: 'proposal-sketch-warning',
    group: 'proposals',
    title: 'Sketch warning',
    lede: 'The shipped yellow warning beside a highlighter ground, still open, each measured against paper, danger and muted text.',
    source: 'local',
  },
  {
    slug: 'proposal-accents',
    group: 'proposals',
    title: 'Accents',
    lede: 'Decided: the secondary and tertiary accents each Level chose, why, and how far each sits from the status colours.',
    source: 'local',
  },
  {
    slug: 'proposal-presentations',
    group: 'proposals',
    title: 'Presentations',
    lede: 'Each Level drawn loud for a brand surface and quiet for a tool.',
    source: 'local',
  },
];
