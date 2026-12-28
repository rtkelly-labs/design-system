/** The three places, each with one accent that it keeps all the way down the page. */
export const PLACES = [
  { id: 'docs', title: 'Docs', lede: 'Install it, theme it and read the rules', ink: 'text-accent-primary', fill: 'bg-accent-primary', rule: 'border-accent-primary' },
  { id: 'components', title: 'Components', lede: 'Each with its props and examples', ink: 'text-accent-secondary', fill: 'bg-accent-secondary', rule: 'border-accent-secondary' },
  { id: 'examples', title: 'Examples', lede: 'Whole pages to start from', ink: 'text-accent-tertiary', fill: 'bg-accent-tertiary', rule: 'border-accent-tertiary' },
] as const;

export const GUIDES = [
  { group: 'Start', pages: [['Install', 'The package, the stylesheet and the provider'], ['Next.js', 'Set the theme before the first paint'], ['Your first page', 'A header, a table and one button']] },
  { group: 'Theme', pages: [['Midnight and Sketch', 'What each one is, and how to nest them'], ['Colour by job', 'The roles, and which to ask for'], ['Type', 'Three faces, and when to use each']] },
  { group: 'Build', pages: [['Rows of controls', 'One height, one gap and one centre line'], ['Emphasis', 'What may be loud, and how often'], ['Keyboard and focus', 'What each control does for you']] },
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
