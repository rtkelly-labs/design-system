/** The three places, each with one accent that it keeps all the way down the page. */
export const PLACES = [
  { id: 'docs', title: 'Docs', lede: 'Install and theme it', ink: 'text-accent-primary', fill: 'bg-accent-primary', rule: 'border-accent-primary' },
  { id: 'components', title: 'Components', lede: 'Every one, by use', ink: 'text-accent-secondary', fill: 'bg-accent-secondary', rule: 'border-accent-secondary' },
  { id: 'examples', title: 'Examples', lede: 'Whole pages', ink: 'text-accent-tertiary', fill: 'bg-accent-tertiary', rule: 'border-accent-tertiary' },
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
