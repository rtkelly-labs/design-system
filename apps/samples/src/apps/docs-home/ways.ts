/**
 * The three places, each with one accent that it keeps all the way down the page. Large areas are
 * stepped on paper: `block` and `square` are the same colour, for the link and the squares round it.
 */
export const PLACES = [
  {
    id: 'docs',
    title: 'Docs',
    ink: 'text-accent-primary',
    fill: 'bg-accent-primary',
    rule: 'border-accent-primary',
    block: 'bg-accent-primary text-content-inverse',
    square: 'fill-accent-primary',
  },
  {
    id: 'components',
    title: 'Components',
    ink: 'text-accent-secondary',
    fill: 'bg-accent-secondary',
    rule: 'border-accent-secondary',
    block: 'bg-accent-secondary sketch:bg-accent-secondary/55 midnight:text-content-inverse sketch:text-content-primary',
    square: 'fill-accent-secondary sketch:fill-accent-secondary/55',
  },
  {
    id: 'examples',
    title: 'Examples',
    ink: 'text-accent-tertiary',
    fill: 'bg-accent-tertiary',
    rule: 'border-accent-tertiary',
    block: 'bg-accent-tertiary sketch:bg-accent-tertiary/25 midnight:text-content-inverse sketch:text-content-primary',
    square: 'fill-accent-tertiary sketch:fill-accent-tertiary/25',
  },
] as const;

export const GUIDES = [
  { group: 'Start', pages: ['Install', 'Next.js', 'Your first page'] },
  { group: 'Theme', pages: ['Midnight and Sketch', 'Colour by job', 'Type'] },
  { group: 'Build', pages: ['Rows of controls', 'Emphasis', 'Keyboard and focus'] },
] as const;

type Exported = keyof typeof import('@rtkelly-labs/design-system');

/** Filed by what a reader is trying to do. The names are checked against the package. */
export const COMPONENTS = {
  'Take input': ['Button', 'Input', 'TextArea', 'Select', 'Checkbox', 'RadioGroup', 'Switch', 'SegmentedControl', 'Fieldset', 'ErrorSummary'],
  'Show data': ['DataTable', 'Table', 'StatCard', 'MetadataGrid', 'Pagination', 'FilterBar', 'BarChart', 'TimeSeriesChart', 'Sparkline', 'LogViewer'],
  'Say what is happening': ['Badge', 'StatusMark', 'Progress', 'Spinner', 'Skeleton', 'EmptyState', 'NoteBlock', 'FreshnessIndicator'],
  'Ask or interrupt': ['Modal', 'AlertDialog', 'Drawer', 'Popover', 'Menu', 'Tooltip'],
  'Find the way': ['IndexShell', 'AppShell', 'SiteHeader', 'SiteNav', 'MobileNav', 'Tabs', 'Breadcrumbs', 'TableOfContents'],
  'Compare changes': ['DiffView', 'KeyedDiff', 'VerdictBand', 'ChangeIndex', 'DeltaValue', 'CodeBlock'],
} as const satisfies Record<string, readonly Exported[]>;
