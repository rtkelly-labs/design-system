/**
 * Which Atomic Design tier each component belongs to: the one place it is written.
 *
 * The sidebar files components by what they are for (`Components/Data`, `Docs/Figures`). This is the
 * second axis: how much of an interface a component is. Three things read it and nothing else states
 * a tier:
 *
 *   1. every story meta carries `tier:<name>`, written by `pnpm tiers:update` and never by hand;
 *   2. `pnpm check:tiers` (source only, no build) fails when a story's tag disagrees, when an atom
 *      imports another system component without a stated reason, or when an entry here goes stale;
 *   3. `src/tiers.test.ts` fails when an exported component has no tier, and `Guides/Atomic tiers`
 *      renders the lists below.
 *
 * Classify by role, not by size. The tests are Brad Frost's, adapted, and are in `TIER_TESTS`.
 *
 * A composition part (`TabsList`, `AppSidebar`, `MenuItem`) has no entry: it is a piece of its
 * parent and takes the parent's tier. A provider renders no element and has no tier, unless a story
 * documents it (`ToastProvider`). `why` is given for every call that is not obvious from the test,
 * and `doubtful` marks the ones the owner has been asked to rule on.
 *
 * Erasable syntax only: `scripts/check-tiers.mjs` imports this file through Node's type stripping.
 */

export const TIERS = ['token', 'atom', 'molecule', 'organism', 'template', 'page'] as const;

export type Tier = (typeof TIERS)[number];

/** The test a component has to pass to sit in a tier. */
export const TIER_TESTS: Record<Tier, string> = {
  token: 'A named decision with no markup: a colour role, a type step, a Level.',
  atom: 'Renders one element or control and composes no other system component.',
  molecule: 'Composes atoms for one job, with no layout region of its own.',
  organism: 'A distinct section of an interface that could stand alone on a page.',
  template: 'Page-level layout: regions and placeholder content, no real data.',
  page: 'A template with representative data in it.',
};

export interface TierEntry {
  tier: Tier;
  /** The reason, for a call the test does not make obvious. */
  why?: string;
  /** True when the call could reasonably go the other way; listed for the owner in the guide. */
  doubtful?: boolean;
}

/** Every standalone exported component, in exactly one tier. */
export const COMPONENT_TIERS: Record<string, TierEntry> = {
  // Atoms
  Input: { tier: 'atom', why: 'One control. Its label and message come from the internal FieldFrame, which is not a system component.' },
  SiteLink: { tier: 'atom' },
  Button: { tier: 'atom' },
  InlineAction: { tier: 'atom' },
  Badge: { tier: 'atom' },
  Tag: { tier: 'atom' },
  Avatar: { tier: 'atom' },
  Divider: { tier: 'atom' },
  AsciiDivider: { tier: 'atom', why: 'Deprecated alias of Divider.' },
  BracketText: { tier: 'atom' },
  PageTitle: { tier: 'atom', why: 'One heading. BracketText only draws its brackets.', doubtful: true },
  SectionContainer: { tier: 'atom', why: 'One `<section>` with the page measure; it places nothing.' },
  Inline: { tier: 'atom', why: 'One element that lays its children out in a row. It draws nothing, so it could sit outside the tiers.', doubtful: true },
  Stack: { tier: 'atom', why: 'As Inline, in a column.', doubtful: true },
  GeneratedBackground: { tier: 'atom', why: 'One drawing behind its container.' },
  NoteBlock: { tier: 'atom', why: 'One labelled box around its children.', doubtful: true },
  TLDR: { tier: 'atom', why: 'One labelled box around its children.', doubtful: true },
  Select: { tier: 'atom', why: 'One control; the popup and items are its own parts.' },
  Checkbox: { tier: 'atom' },
  Switch: { tier: 'atom' },
  Swatch: { tier: 'atom', why: 'Draws a token; it is markup, so it is not one. Filed under Foundations.', doubtful: true },
  Spinner: { tier: 'atom' },
  Skeleton: { tier: 'atom' },
  Progress: { tier: 'atom', why: 'One progressbar; label and value are its own parts.' },
  Tooltip: { tier: 'atom', why: 'One floating label on one trigger.' },
  NerdIcon: { tier: 'atom' },
  SocialIcon: { tier: 'atom' },
  Glyph: { tier: 'atom' },
  AsciiGauge: { tier: 'atom' },
  Sparkline: { tier: 'atom', why: 'One inline mark, no axes.' },
  BulletChart: { tier: 'atom', why: 'One inline mark, no axes.' },
  SeverityBadge: { tier: 'atom', why: 'A Badge with a closed vocabulary.' },
  FreshnessIndicator: { tier: 'atom' },
  StatusMark: { tier: 'atom' },
  DeltaValue: { tier: 'atom' },
  ChangeCount: { tier: 'atom' },
  ChangeBar: { tier: 'atom' },
  AnchorHeading: { tier: 'atom' },
  DocsLink: { tier: 'atom' },
  Prose: { tier: 'atom', why: 'One typography scope around compiled Markdown.' },

  // Molecules
  ButtonGroup: { tier: 'molecule' },
  Card: { tier: 'molecule', why: 'The `card` shape is a filename bar, a cover and a footer link; `panel` alone would be an atom.', doubtful: true },
  Pagination: { tier: 'molecule' },
  Tabs: { tier: 'molecule' },
  Fieldset: { tier: 'molecule' },
  RadioGroup: { tier: 'molecule' },
  SegmentedControl: { tier: 'molecule', why: 'A radio group in one frame, so it sits with RadioGroup.' },
  Toolbar: { tier: 'molecule', why: 'Two clusters of controls on one line. It draws nothing, as Inline.', doubtful: true },
  ErrorSummary: { tier: 'molecule', why: 'A heading and a list of links, for one job, inside a form.' },
  StatCard: { tier: 'molecule' },
  Table: { tier: 'molecule', why: 'The styled table parts; DataTable is the organism built on them.' },
  Popover: { tier: 'molecule' },
  Menu: { tier: 'molecule' },
  EmptyState: { tier: 'molecule' },
  ToastProvider: { tier: 'molecule', why: 'A provider, tiered because the Toast story documents it: a message and a close Button.' },
  TelemetryGauge: { tier: 'molecule' },
  TickerTape: { tier: 'molecule', why: 'One strip with a trailing slot; it could be read as a page section.', doubtful: true },
  BarChart: { tier: 'molecule', why: 'A chart with axes and a grid is several marks doing one job.', doubtful: true },
  ChartTooltip: { tier: 'molecule' },
  TimeSeriesChart: { tier: 'molecule', doubtful: true, why: 'As BarChart, plus a ChartTooltip.' },
  LatencyHistogram: { tier: 'molecule', doubtful: true, why: 'As BarChart.' },
  LatencyHeatmap: { tier: 'molecule', doubtful: true, why: 'As BarChart.' },
  ToolCall: { tier: 'molecule', why: 'One row that opens; a list of them is the section.' },
  WorkingLine: { tier: 'molecule' },
  TimeRangePicker: { tier: 'molecule' },
  ResourceState: { tier: 'molecule' },
  IdChip: { tier: 'molecule' },
  MetadataGrid: { tier: 'molecule' },
  TrackCard: { tier: 'molecule' },
  ColophonCard: { tier: 'molecule' },
  PageHeader: { tier: 'molecule', why: 'Icon, title and strapline for one job; the page supplies the region.' },
  Breadcrumbs: { tier: 'molecule' },
  DocPager: { tier: 'molecule' },
  TableOfContents: { tier: 'molecule', why: 'A list of links for one job; DocsLayout owns the rail it sits in.', doubtful: true },
  CodeBlock: { tier: 'molecule' },
  CodeTabs: { tier: 'molecule' },
  Terminal: { tier: 'molecule' },
  Steps: { tier: 'molecule' },
  FigureFrame: { tier: 'molecule' },
  FlowDiagram: { tier: 'molecule' },
  Timeline: { tier: 'molecule' },
  ChangeSummary: { tier: 'molecule' },
  BeforeAfter: { tier: 'molecule' },
  UptimeStrip: { tier: 'molecule' },
  TreeDiagram: { tier: 'molecule' },
  FileChangeTree: { tier: 'molecule' },
  IndexedSection: { tier: 'molecule' },
  ActivityGrid: { tier: 'molecule' },
  GanttChart: { tier: 'molecule' },
  SwatchCompare: { tier: 'molecule' },
  MetricStrip: { tier: 'molecule' },
  TokenTable: { tier: 'molecule' },
  TypeSpecimen: { tier: 'molecule', why: 'A table of type samples, as TokenTable is of tokens.' },
  Decision: { tier: 'molecule' },
  TermGrid: { tier: 'molecule' },

  // Organisms
  Modal: { tier: 'organism', why: 'Header, body and footer regions of its own, over the page.', doubtful: true },
  AlertDialog: { tier: 'organism', why: 'As Modal.', doubtful: true },
  Drawer: { tier: 'organism', why: 'As Modal.', doubtful: true },
  DataTable: { tier: 'organism' },
  SiteHeader: { tier: 'organism' },
  SiteNav: { tier: 'organism' },
  MobileNav: { tier: 'organism' },
  SiteFooter: { tier: 'organism' },
  Hero: { tier: 'organism' },
  FeatureGrid: { tier: 'organism' },
  PricingGrid: { tier: 'organism' },
  CTASection: { tier: 'organism' },
  TraceWaterfall: { tier: 'organism' },
  TraceViewer: { tier: 'organism' },
  RunTree: { tier: 'organism' },
  LogViewer: { tier: 'organism' },
  FilterBar: { tier: 'organism' },
  ServiceMap: { tier: 'organism' },
  AlertList: { tier: 'organism' },
  IncidentTimeline: { tier: 'organism' },
  VerdictBand: { tier: 'organism', why: 'The banner a report opens with; it composes nothing, so it could be a molecule.', doubtful: true },
  ProvenanceStrip: { tier: 'organism', why: 'A titled `<section>` of a report; it composes nothing, so it could be a molecule.', doubtful: true },
  ChangeIndex: { tier: 'organism' },
  DiffView: { tier: 'organism' },
  KeyedDiff: { tier: 'organism' },
  DocsHeader: { tier: 'organism' },
  DocsSidebar: { tier: 'organism' },
  DrawingSheet: { tier: 'organism', why: 'A gridded sheet that holds IndexedSections; it could be a template.', doubtful: true },
  ExperimentsView: { tier: 'organism', why: 'A catalogue section. It falls back to real data, which would make it a page.', doubtful: true },

  // Templates
  AppShell: { tier: 'template' },
  IndexShell: { tier: 'template' },
  DocsLayout: { tier: 'template' },
  ReportDocument: { tier: 'template' },
  StatusPage: { tier: 'template', why: 'The page frame; NotFoundPage and ServerErrorPage are it with the copy filled in.' },
  BlogPost: { tier: 'template', why: 'The article frame; the post body is its children.' },
  Slide: { tier: 'template', why: 'The frame of one slide.', doubtful: true },
  SlideDeck: { tier: 'template', why: 'The viewport shell and controls around the slides; it could be an organism.', doubtful: true },

  // Pages
  NotFoundPage: { tier: 'page' },
  ServerErrorPage: { tier: 'page' },
  LoremIpsumPost: { tier: 'page', why: 'BlogPost with a fixture post in it.' },
  ReviewReportPage: { tier: 'page' },
  PullRequestPage: { tier: 'page' },
  SaasLandingPage: { tier: 'page' },
  ObservabilityConsole: { tier: 'page' },
  DesignSandbox: { tier: 'page', why: 'Takes no props and composes most of the system with its own content.' },
};

/**
 * Stories with no `component`, by title: a tier cannot be read from a component, so it is stated.
 * A title listed here also wins over its component's tier, for a story that composes more than the
 * component it documents.
 */
export const STORY_TIERS: Record<string, TierEntry> = {
  'Foundations/Semantic Tokens': { tier: 'token' },
  'Foundations/Theme Ladder': { tier: 'token' },
  'SaaS/Account Flows': { tier: 'page' },
  'SaaS/AdminDashboard': { tier: 'page' },
  'SaaS/RecordList': { tier: 'page', why: 'A record list on AppShell with content in it. It lives with the stories and is not exported.' },
  'Docs/Layout/Portal': { tier: 'page', why: 'The whole docs chrome with content in it.' },
  'Showcase/ChartLab': { tier: 'page', why: 'A lab page of charts, not a component.', doubtful: true },
  'Foundations/Control Rows': { tier: 'page', why: 'A test page of finished rows for the alignment check, not a component.', doubtful: true },
};

/** Story titles that carry no tier, and why. */
export const UNTIERED_STORIES: Record<string, string> = {
  Manifesto: 'The landing page. It documents the system; it is not part of it.',
};

/**
 * The system components an atom may import, each with the reason it is still one element.
 * A ratchet: an entry the source no longer needs fails `check:tiers`.
 */
export const ATOM_COMPOSITION: Record<string, Record<string, string>> = {
  Button: { Spinner: 'The pending state draws a Spinner inside the one button.' },
  InlineAction: { SiteLink: 'SiteLink is the anchor it renders when given an href.' },
  AsciiDivider: { Divider: 'A deprecated alias: it renders Divider and nothing else.' },
  Glyph: { NerdIcon: 'With `name` it renders NerdIcon in place of its own span.' },
  SeverityBadge: { Badge: 'A Badge with the severity vocabulary applied.' },
  PageTitle: { BracketText: 'The brackets around the one heading.' },
};

/** The components in a tier, in manifest order. */
export function componentsIn(tier: Tier): string[] {
  return Object.keys(COMPONENT_TIERS).filter((name) => COMPONENT_TIERS[name].tier === tier);
}

/** The component-less story titles in a tier. */
export function storiesIn(tier: Tier): string[] {
  return Object.keys(STORY_TIERS).filter((title) => STORY_TIERS[title].tier === tier);
}

/** Every doubtful call, for the owner to rule on. */
export function doubtfulCalls(): { name: string; tier: Tier; why: string }[] {
  return [...Object.entries(COMPONENT_TIERS), ...Object.entries(STORY_TIERS)]
    .filter(([, entry]) => entry.doubtful)
    .map(([name, entry]) => ({ name, tier: entry.tier, why: entry.why ?? '' }));
}
