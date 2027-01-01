/**
 * The samples: whole product pages composed from `@umbound/design-system`,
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
import { BOARD } from '../apps/kanban/data.ts';

/**
 * What a sample is for, which is also how the menu and the front page group it.
 *
 * The first four hold product pages, by what someone goes there to do. A new
 * page joins the one it belongs to. When a group passes about six, look for
 * pages that are one thing and make them a group to step into, as `blog` is.
 *
 * - `proposals`: short-lived. A proposal exists only while an A/B comparison of it
 *   is open, beside that experiment; once decided it is deleted, and the commit
 *   message records the question, the choices and the answer.
 */
export type SampleGroup = 'work' | 'operate' | 'publish' | 'fronts' | 'blog' | 'system' | 'cards' | 'proposals';

export const SAMPLE_GROUPS: readonly { id: SampleGroup; title: string; lede: string }[] = [
  {
    id: 'work',
    title: 'Work',
    lede: 'Tools someone has open all day: things to pick up, change and put down.',
  },
  {
    id: 'operate',
    title: 'Operate',
    lede: 'Watching something that is running, and changing how it runs.',
  },
  {
    id: 'publish',
    title: 'Publish',
    lede: 'Pages made once and read by other people.',
  },
  {
    id: 'fronts',
    title: 'Front pages',
    lede: 'First screens led by one large picture. Add ?title= to the address to try one with other words.',
  },
  {
    id: 'blog',
    title: 'Blog',
    lede: 'One personal site: its front page, and the page its posts are read on.',
  },
  {
    id: 'system',
    title: 'System',
    lede: 'The design system on its own: how its parts stack up, its code colours and its backgrounds.',
  },
  {
    id: 'cards',
    title: 'Design choices',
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
  /** Which part of its group it is in, for a group too long to read as one list. */
  part?: string;
  title: string;
  /** What the bar or the window over it says, where that is what is open in it and not its own name. The page then does not say it again. */
  heading?: string;
  /** Its name in the menu, where a section it is in has said the rest. */
  short?: string;
  /** Other words a search of the menu should find it by. */
  keywords?: string;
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
    group: 'work',
    title: 'Kanban board',
    heading: BOARD,
    lede: 'A project board with draggable cards, column menus, filters and a card editor.',
    source: 'local',
  },
  {
    slug: 'inbox',
    group: 'work',
    title: 'Inbox',
    lede: 'An issue inbox: saved views, a filterable list with selection and a reading pane.',
    source: 'local',
    fullHeight: true,
  },
  {
    slug: 'settings',
    group: 'operate',
    title: 'Settings',
    lede: 'Repository settings, API keys and a danger zone composed from form primitives.',
    source: 'local',
  },
  {
    slug: 'configuration',
    group: 'operate',
    title: 'Configuration',
    lede: 'A deployment\'s configuration without a wall of text boxes: lines to read, usual answers, paired fields and variables.',
    source: 'local',
  },
  {
    slug: 'calendar',
    group: 'work',
    title: 'Calendar',
    lede: 'A month and week calendar with events and an editor.',
    source: 'local',
  },
  {
    slug: 'editor',
    group: 'work',
    title: 'IDE',
    lede: 'A code editor: files, tabs, a panel of problems and a terminal around code that can be typed in, tested and committed.',
    source: 'local',
    fullHeight: true,
    bare: 'always',
  },
  {
    slug: 'desktop',
    group: 'work',
    title: 'Desktop',
    lede: 'The other pages as windows on one desktop: tile them, keep them in workspaces, and do it all from the keyboard.',
    source: 'local',
    fullHeight: true,
    bare: 'always',
  },
  {
    slug: 'display',
    group: 'system',
    title: 'Display',
    keywords: 'accessibility settings theme density text contrast motion',
    lede: 'Every setting a reader has: the theme, the text and the density, what makes a page easier to read, and the pages with a density of their own.',
    source: 'local',
  },
  {
    slug: 'colours',
    group: 'system',
    title: 'Colour finder',
    lede: 'Pick a colour off the screen to find the token nearest to it for each job, and the grounds it can be read on.',
    source: 'local',
  },
  {
    slug: 'landing-page',
    group: 'publish',
    title: 'Landing page',
    lede: 'A SaaS product\'s marketing page: hero, feature grid, a deploy log, three price plans and a closing call to action.',
    source: 'local',
  },
  {
    slug: 'landing-verdict',
    group: 'publish',
    title: 'Verdict landing page',
    lede: 'A landing page that opens on a result, not a promise: one number at poster size, which changes colour as it crosses into the part of the screen that was added.',
    source: 'local',
  },
  {
    slug: 'docs-home',
    group: 'fronts',
    part: 'Shapes',
    title: 'Docs home',
    lede: 'Documentation that opens on three places, each a block in a grid of squares that grow towards it. The one you point at spreads, and its colour carries on down the page.',
    source: 'local',
  },
  {
    slug: 'three-sides',
    group: 'fronts',
    part: 'Shapes',
    title: 'Front page with three sides',
    short: 'Cube',
    lede: 'A documentation front page on one large cube. Each face is a way in, and carries a component from the package.',
    source: 'local',
  },
  {
    slug: 'spiral',
    group: 'fronts',
    part: 'Shapes',
    title: 'Front page with a spiral',
    short: 'Spiral',
    lede: 'The three accents wound into one large spiral, too big for the page.',
    source: 'local',
  },
  {
    slug: 'ridgeline',
    group: 'fronts',
    part: 'Hills',
    title: 'Front page with a ridgeline',
    short: 'Ridgeline',
    lede: 'One screen of solid hills in the three accents. The title is cut out of the sky and stands behind them.',
    source: 'local',
  },
  {
    slug: 'peaks',
    group: 'fronts',
    part: 'Hills',
    title: 'Front page with peaks',
    short: 'Peaks',
    lede: 'A sun going down behind mountains, drawn from one number, so it can be another picture every day. Add ?seed= to the address to try one, and ?sun=, ?tallest= or ?light= to have a say in it.',
    source: 'local',
  },
  {
    slug: 'eclipse',
    group: 'fronts',
    part: 'Light',
    title: 'Front page with an eclipse',
    short: 'Eclipse',
    lede: 'The words on a dark disc, and the light behind it off to one side. It fades by thinning out, ring by ring, and never gets paler.',
    source: 'local',
  },
  {
    slug: 'horizon',
    group: 'fronts',
    part: 'Light',
    title: 'Front page with a horizon',
    short: 'Horizon',
    lede: 'The horizon of the blog sample, with a ring large enough for the title to stand in, and its reflection on the floor.',
    source: 'local',
  },
  {
    slug: 'still-water',
    group: 'fronts',
    part: 'Light',
    title: 'Front page on still water',
    short: 'Still water',
    lede: 'The title and its reflection, in bars of the three accents that ride a slow swell. The words are the whole picture, so every title makes another one.',
    source: 'local',
  },
  {
    slug: 'moonrise',
    group: 'fronts',
    part: 'Light',
    title: 'Front page with a moonrise',
    short: 'Moonrise',
    lede: 'A ring of light coming up behind the title, whose reflection the water breaks to pieces.',
    source: 'local',
  },
  {
    slug: 'lines',
    group: 'fronts',
    part: 'Light',
    title: 'Front page in lines',
    short: 'Lines',
    lede: 'A sunset in level lines and nothing else. Thick ones are light, thin ones are sky, and the water breaks the sun into scraps.',
    source: 'local',
  },
  {
    slug: 'observability',
    group: 'operate',
    title: 'Observability',
    lede: 'An ops console for a checkout service mid-incident: charts, a latency heatmap, alerts, logs, traces and a service map.',
    source: 'local',
  },
  {
    slug: 'review-report',
    group: 'publish',
    title: 'Review report',
    lede: 'A comparison report: verdict, provenance, measured drift with direction, records by identity and changed files as line diffs.',
    source: 'package',
  },
  {
    slug: 'pull-request',
    group: 'work',
    title: 'Pull request',
    lede: 'A pull request under review: checks, reviewers, a conversation led by a comparison verdict, and diffs with pinned comments.',
    source: 'package',
  },
  {
    slug: 'blog',
    group: 'blog',
    title: 'Blog front page',
    short: 'Front page',
    lede: 'A personal site: one name on a drawn horizon, then the writing, with no header between them.',
    source: 'local',
    bare: 'wide',
  },
  {
    slug: 'blog-post',
    group: 'blog',
    title: 'Blog post',
    short: 'Post',
    lede: 'An article written in MDX: the title once, a narrow column, contents in the margin, with code, a terminal and figures.',
    source: 'local',
    bare: 'wide',
  },
  {
    slug: 'blog-note',
    group: 'blog',
    title: 'Blog post, short',
    short: 'Short post',
    lede: 'The same page for a two minute article: no contents, because it is its own.',
    source: 'local',
    bare: 'wide',
  },
  {
    slug: 'code',
    group: 'system',
    title: 'Code colours',
    keywords: 'code in many languages syntax highlighting',
    lede: 'Fourteen short files, from TypeScript to SQL, each written to put the code colours next to each other.',
    source: 'local',
  },
  {
    slug: 'backgrounds',
    group: 'system',
    title: 'Backgrounds',
    lede: 'Every generated background behind real text: pick one, play it, and compare the strength for reading on with the picture itself.',
    source: 'local',
  },
  {
    slug: 'sandbox',
    group: 'system',
    title: 'Sandbox',
    lede: 'Combinations of the components drawn from a number: toolbars, forms, tables and whole pages, with what to hold and the code of each.',
    source: 'local',
  },
  {
    slug: 'experiments',
    group: 'system',
    title: 'Experiments',
    lede: 'An index of experiments: a card for each, with its status and how many parts it holds.',
    source: 'local',
  },
  {
    slug: 'design-sandbox',
    group: 'system',
    title: 'Design sandbox',
    lede: 'One page of many components at once, with a switch for the level: a table, a pricing page, a shop, slides and a post.',
    source: 'local',
  },
  {
    slug: 'atomic-ladder',
    group: 'system',
    title: 'Atomic ladder',
    lede: 'One API-key row followed up the tiers: the tokens it reads, its atoms, the molecule, the organism, the template and the page.',
    source: 'local',
  },
  {
    slug: 'card-palette',
    group: 'cards',
    title: 'Card: colour by role',
    short: 'Colour by role',
    lede: 'Surfaces, text, borders, accents and status of the current Level, with measured contrast.',
    source: 'local',
  },
  {
    slug: 'card-type',
    group: 'cards',
    title: 'Card: three voices',
    short: 'Three voices',
    lede: 'Display, body and mono, and the six steps of the type scale.',
    source: 'local',
  },
  {
    slug: 'card-components',
    group: 'cards',
    title: 'Card: hard edges',
    short: 'Hard edges',
    lede: 'Buttons, badges, a field and a stat in one frame: the geometry every component shares.',
    source: 'local',
  },
  {
    slug: 'card-levels',
    group: 'cards',
    title: 'Card: two Levels',
    short: 'Two Levels',
    lede: 'The same composition on slate and on sketch, side by side.',
    source: 'local',
  },
  {
    slug: 'card-status',
    group: 'cards',
    title: 'Card: accent and status',
    short: 'Accent and status',
    lede: 'Every accent beside every status colour, with the collisions between them counted.',
    source: 'local',
  },
];
