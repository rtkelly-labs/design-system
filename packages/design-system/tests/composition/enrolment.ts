/**
 * Every component the package exports is in the vocabulary, or is here with the reason it is not.
 * `src/composition.test.ts` reads the exports, so a new component fails until somebody decides.
 */

import type { PartName } from './vocabulary';

/** The component each part draws. `cell`, `grid`, `text`, `heading` and `prose` are a consumer's own markup. */
export const DRAWN: Readonly<Record<string, PartName>> = {
  Stack: 'stack', Inline: 'inline', Toolbar: 'toolbar', Card: 'card', Fieldset: 'fieldset', FieldAction: 'field-action',
  Button: 'button', Input: 'input', Select: 'select', Checkbox: 'checkbox', Switch: 'switch', SegmentedControl: 'segmented-control',
  RadioGroup: 'radio-group', TimeRangePicker: 'time-range', FilterBar: 'filter-bar', Pagination: 'pagination', Tabs: 'tabs',
  Badge: 'badge', Tag: 'tag', IdChip: 'id-chip', StatusMark: 'status-mark', DeltaValue: 'delta-value', FreshnessIndicator: 'freshness',
  Avatar: 'avatar', Spinner: 'spinner', StatCard: 'stat-card', MetadataGrid: 'metadata', DataTable: 'table', ItemList: 'item-list', NoteBlock: 'note',
  EmptyState: 'empty', Progress: 'progress', Sparkline: 'sparkline', HeatGrid: 'heat-grid', BoxPlot: 'box-plot', RankChart: 'rank-chart', DumbbellChart: 'dumbbell-chart', WaterfallChart: 'waterfall-chart', FunnelChart: 'funnel-chart', SankeyChart: 'sankey-chart', Treemap: 'treemap', SlopeChart: 'slope-chart', CalendarGrid: 'calendar-grid', ResourceState: 'resource', PageState: 'page-state',
};

const why = (reason: string, names: string) => Object.fromEntries(names.split(' ').map((name) => [name, reason]));

/** Not something a page puts beside something else. */
export const LEFT_OUT: Readonly<Record<string, string>> = {
  ...why('A whole page, or the frame of one. It composes; it is not composed.', 'ReportDocument ReviewReportPage PullRequestPage AppShell Wizard DisplaySettings StatusPage NotFoundPage ServerErrorPage BlogPost LoremIpsumPost ExperimentsView DesignSandbox SaasLandingPage ObservabilityConsole DocsLayout Slide SlideDeck DrawingSheet'),
  ...why('It floats over the page, so it takes no room in it.', 'Modal AlertDialog Drawer Tooltip Popover SymbolPopover Menu ContextMenu CommandPalette ChartTooltip A11yMenu DisplayPanel'),
  ...why('A page has one, at an edge of it.', 'SiteHeader SiteNav MobileNav SiteFooter DocsHeader DocsSidebar DocPager Breadcrumbs TableOfContents TickerTape'),
  ...why('A full-width band of a landing page.', 'Hero FeatureGrid PricingGrid CTASection'),
  ...why('A glyph or a link inside words, with no layout of its own.', 'Link SiteLink DocsLink NerdIcon SocialIcon Glyph'),
  ...why('It is drawn behind a page.', 'GeneratedBackground'),
};

/** It could be composed and is not yet. This list only gets shorter. */
export const NOT_YET: readonly string[] = [
  'A11ySettings', 'InlineAction', 'ButtonGroup', 'VerdictBand', 'ProvenanceStrip', 'ChangeCount', 'ChangeBar', 'ChangeIndex', 'DiffView', 'KeyedDiff',
  'PageTitle', 'PageHeader', 'SectionContainer', 'Divider', 'TLDR', 'ErrorSummary', 'Swatch', 'Table', 'Skeleton', 'Gauge', 'TelemetryGauge',
  'BarChart', 'BulletChart', 'TraceWaterfall', 'TraceViewer', 'ToolCall', 'WorkingLine', 'RunTree', 'ScatterChart', 'SplitPane', 'TablePagination', 'SeverityBadge', 'TimeSeriesChart',
  'LatencyHistogram', 'LatencyHeatmap', 'LogViewer', 'Terminal', 'ServiceMap', 'AlertList', 'IncidentTimeline', 'Pipeline', 'TrackCard',
  'ColophonCard', 'AnchorHeading', 'CodeBlock', 'CodeTabs', 'Prose', 'FigureFrame', 'FlowDiagram', 'Timeline', 'ChangeSummary', 'BeforeAfter',
  'UptimeStrip', 'TreeDiagram', 'FileChangeTree', 'IndexedSection', 'ActivityGrid', 'GanttChart', 'TerminalOutput', 'Steps', 'SwatchCompare',
  'MetricStrip', 'TokenTable', 'TypeSpecimen', 'Decision', 'TermGrid', 'Combobox', 'DatePicker', 'DateRangePicker', 'Slider', 'ColorField', 'FileDrop',
  'Accordion', 'TreeView', 'ComparisonPoint', 'CommitGraph', 'DependencyCircle', 'CodeView', 'ReferenceList', 'DependencyLink',
  'SymbolCard', 'DependencyNeighbours', 'DependencyLayers', 'FileStrips',
];
