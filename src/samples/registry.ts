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
export interface SampleDef {
  slug: string;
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
    title: 'Kanban board',
    lede: 'A project board with draggable cards, column menus, filters and a card editor.',
    source: 'local',
  },
  {
    slug: 'inbox',
    title: 'Inbox',
    lede: 'An issue inbox: saved views, a filterable list with selection and a reading pane.',
    source: 'local',
  },
  {
    slug: 'settings',
    title: 'Settings',
    lede: 'Repository settings, API keys and a danger zone composed from form primitives.',
    source: 'local',
  },
  {
    slug: 'calendar',
    title: 'Calendar',
    lede: 'A month and week calendar with events and an editor.',
    source: 'local',
  },
  {
    slug: 'editor',
    title: 'Editor workbench',
    lede: 'A code editor workbench: file tabs, explorer, problems and terminal panels.',
    source: 'local',
    fullHeight: true,
  },
  {
    slug: 'landing-page',
    title: 'SaaS landing page',
    lede: 'A product marketing page: hero, feature grid, a deploy log, three price plans and a closing call to action.',
    source: 'package',
  },
  {
    slug: 'observability',
    title: 'Observability console',
    lede: 'An ops console for a checkout service mid-incident: charts, a latency heatmap, alerts, logs, traces and a service map.',
    source: 'package',
  },
  {
    slug: 'review-report',
    title: 'Review report',
    lede: 'A comparison report: verdict, provenance, measured drift with direction, records by identity and changed files as line diffs.',
    source: 'package',
  },
  {
    slug: 'pull-request',
    title: 'Pull request review',
    lede: 'A pull request under review: checks, reviewers, a conversation led by a comparison verdict, and diffs with pinned comments.',
    source: 'package',
  },
];
