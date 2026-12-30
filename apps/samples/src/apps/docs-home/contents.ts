export const GUIDES = [
  { group: 'Start', pages: ['Install', 'Next.js', 'Your first page'] },
  { group: 'Theme', pages: ['Slate and Sketch', 'Colour by job', 'Type'] },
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
