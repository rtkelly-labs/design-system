/**
 * The compendium's plates: which components, and which states of each.
 *
 * A plate is GENERATED from the component's own Storybook module wherever one exists: the
 * registry names story exports and `StoryNode` renders them (args, `render`, meta args and
 * decorators), so the compendium shows exactly what the component page shows, and a renamed or
 * deleted story fails loudly here instead of silently dropping out of the document.
 * Hand-written JSX (`custom`) is for components with no story at all; it must exercise the
 * component's parts, which compendium.test.ts proves.
 *
 * Imports are relative into the design system's `src/` on purpose, not the package name: stories
 * import `../components/*`, so using the same module graph keeps one copy of every component in
 * the bundle (and one identity in the coverage test).
 */

import type { ReactNode } from 'react';
import type { ThemeLevel } from '../../design-system/src/index';

import * as BadgeStories from '../../design-system/src/stories/Badge.stories';
import * as ButtonGroupStories from '../../design-system/src/stories/ButtonGroup.stories';
import * as CardStories from '../../design-system/src/stories/Card.stories';
import * as StatCardStories from '../../design-system/src/stories/StatCard.stories';
import * as DataTableStories from '../../design-system/src/stories/DataTable.stories';
import * as SparklineStories from '../../design-system/src/stories/Sparkline.stories';
import * as FlowDiagramStories from '../../design-system/src/stories/FlowDiagram.stories';
import * as TimelineStories from '../../design-system/src/stories/Timeline.stories';
import * as TabsStories from '../../design-system/src/stories/Tabs.stories';
import * as GeneratedBackgroundStories from '../../design-system/src/stories/GeneratedBackground.stories';
import * as AppShellStories from '../../design-system/src/stories/AppShell.stories';
import * as AvatarStories from '../../design-system/src/stories/Avatar.stories';
import * as NoteBlockStories from '../../design-system/src/stories/NoteBlock.stories';
import * as TLDRStories from '../../design-system/src/stories/TLDR.stories';
import * as TagStories from '../../design-system/src/stories/Tag.stories';
import * as ProseStories from '../../design-system/src/stories/Prose.stories';
import * as CodeBlockStories from '../../design-system/src/stories/CodeBlock.stories';
import * as CodeTabsStories from '../../design-system/src/stories/CodeTabs.stories';
import * as TerminalStories from '../../design-system/src/stories/Terminal.stories';
import * as TerminalOutputStories from '../../design-system/src/stories/TerminalOutput.stories';
import * as StepsStories from '../../design-system/src/stories/Steps.stories';
import * as SwatchStories from '../../design-system/src/stories/Swatch.stories';
import * as AnchorHeadingStories from '../../design-system/src/stories/AnchorHeading.stories';
import * as DividerStories from '../../design-system/src/stories/Divider.stories';
import * as PageHeaderStories from '../../design-system/src/stories/PageHeader.stories';
import * as PageTitleStories from '../../design-system/src/stories/PageTitle.stories';
import * as PageStateStories from '../../design-system/src/stories/PageState.stories';
import * as SectionContainerStories from '../../design-system/src/stories/SectionContainer.stories';
import * as InlineStories from '../../design-system/src/stories/Inline.stories';
import * as StackStories from '../../design-system/src/stories/Stack.stories';
import * as ToolbarStories from '../../design-system/src/stories/Toolbar.stories';
import * as NerdIconStories from '../../design-system/src/stories/NerdIcon.stories';
import * as SocialIconStories from '../../design-system/src/stories/SocialIcon.stories';
import * as BreadcrumbsStories from '../../design-system/src/stories/Breadcrumbs.stories';
import * as PaginationStories from '../../design-system/src/stories/Pagination.stories';
import * as TablePaginationStories from '../../design-system/src/stories/TablePagination.stories';
import * as SiteNavStories from '../../design-system/src/stories/SiteNav.stories';
import * as SiteFooterStories from '../../design-system/src/stories/SiteFooter.stories';
import * as SiteHeaderStories from '../../design-system/src/stories/SiteHeader.stories';
import * as MobileNavStories from '../../design-system/src/stories/MobileNav.stories';
import * as DocsHeaderStories from '../../design-system/src/stories/DocsHeader.stories';
import * as DocsSidebarStories from '../../design-system/src/stories/DocsSidebar.stories';
import * as TableOfContentsStories from '../../design-system/src/stories/TableOfContents.stories';
import * as DocPagerStories from '../../design-system/src/stories/DocPager.stories';
import * as ColorFieldStories from '../../design-system/src/stories/ColorField.stories';
import * as FileDropStories from '../../design-system/src/stories/FileDrop.stories';
import * as ContextMenuStories from '../../design-system/src/stories/ContextMenu.stories';
import * as A11yMenuStories from '../../design-system/src/stories/A11yMenu.stories';
import * as DisplayPanelStories from '../../design-system/src/stories/DisplayPanel.stories';
import * as DisplaySettingsStories from '../../design-system/src/stories/DisplaySettings.stories';
import * as A11ySettingsStories from '../../design-system/src/stories/A11ySettings.stories';
import * as SegmentedControlStories from '../../design-system/src/stories/SegmentedControl.stories';
import * as FieldActionStories from '../../design-system/src/stories/FieldAction.stories';
import * as FieldsetStories from '../../design-system/src/stories/Fieldset.stories';
import * as ErrorSummaryStories from '../../design-system/src/stories/ErrorSummary.stories';
import * as WizardStories from '../../design-system/src/stories/Wizard.stories';
import * as ProgressStories from '../../design-system/src/stories/Progress.stories';
import * as SpinnerStories from '../../design-system/src/stories/Spinner.stories';
import * as WorkingLineStories from '../../design-system/src/stories/WorkingLine.stories';
import * as SkeletonStories from '../../design-system/src/stories/Skeleton.stories';
import * as EmptyStateStories from '../../design-system/src/stories/EmptyState.stories';
import * as NotFoundPageStories from '../../design-system/src/stories/NotFoundPage.stories';
import * as ServerErrorPageStories from '../../design-system/src/stories/ServerErrorPage.stories';
import * as StatusPageStories from '../../design-system/src/stories/StatusPage.stories';
import * as ChartTooltipStories from '../../design-system/src/stories/ChartTooltip.stories';
import * as BarChartStories from '../../design-system/src/stories/BarChart.stories';
import * as TraceWaterfallStories from '../../design-system/src/stories/TraceWaterfall.stories';
import * as TraceViewerStories from '../../design-system/src/stories/TraceViewer.stories';
import * as ToolCallStories from '../../design-system/src/stories/ToolCall.stories';
import * as PipelineStories from '../../design-system/src/stories/Pipeline.stories';
import * as RunTreeStories from '../../design-system/src/stories/RunTree.stories';
import * as TimeRangePickerStories from '../../design-system/src/stories/TimeRangePicker.stories';
import * as SeverityBadgeStories from '../../design-system/src/stories/SeverityBadge.stories';
import * as TimeSeriesChartStories from '../../design-system/src/stories/TimeSeriesChart.stories';
import * as LatencyHistogramStories from '../../design-system/src/stories/LatencyHistogram.stories';
import * as LatencyHeatmapStories from '../../design-system/src/stories/LatencyHeatmap.stories';
import * as LogViewerStories from '../../design-system/src/stories/LogViewer.stories';
import * as FilterBarStories from '../../design-system/src/stories/FilterBar.stories';
import * as ServiceMapStories from '../../design-system/src/stories/ServiceMap.stories';
import * as DependencyCircleStories from '../../design-system/src/stories/DependencyCircle.stories';
import * as AlertListStories from '../../design-system/src/stories/AlertList.stories';
import * as ItemListStories from '../../design-system/src/stories/ItemList.stories';
import * as IncidentTimelineStories from '../../design-system/src/stories/IncidentTimeline.stories';
import * as FreshnessIndicatorStories from '../../design-system/src/stories/FreshnessIndicator.stories';
import * as ResourceStateStories from '../../design-system/src/stories/ResourceState.stories';
import * as IdChipStories from '../../design-system/src/stories/IdChip.stories';
import * as BulletChartStories from '../../design-system/src/stories/BulletChart.stories';
import * as ActivityGridStories from '../../design-system/src/stories/ActivityGrid.stories';
import * as GaugeStories from '../../design-system/src/stories/Gauge.stories';
import * as TelemetryGaugeStories from '../../design-system/src/stories/TelemetryGauge.stories';
import * as TickerTapeStories from '../../design-system/src/stories/TickerTape.stories';
import * as UptimeStripStories from '../../design-system/src/stories/UptimeStrip.stories';
import * as BeforeAfterStories from '../../design-system/src/stories/BeforeAfter.stories';
import * as ChangeSummaryStories from '../../design-system/src/stories/ChangeSummary.stories';
import * as SwatchCompareStories from '../../design-system/src/stories/SwatchCompare.stories';
import * as MetricStripStories from '../../design-system/src/stories/MetricStrip.stories';
import * as TypeSpecimenStories from '../../design-system/src/stories/TypeSpecimen.stories';
import * as TokenTableStories from '../../design-system/src/stories/TokenTable.stories';
import * as DecisionStories from '../../design-system/src/stories/Decision.stories';
import * as TermGridStories from '../../design-system/src/stories/TermGrid.stories';
import * as DrawingSheetStories from '../../design-system/src/stories/DrawingSheet.stories';
import * as FigureFrameStories from '../../design-system/src/stories/FigureFrame.stories';
import * as CommitGraphStories from '../../design-system/src/stories/CommitGraph.stories';
import * as GanttChartStories from '../../design-system/src/stories/GanttChart.stories';
import * as IndexedSectionStories from '../../design-system/src/stories/IndexedSection.stories';
import * as TreeDiagramStories from '../../design-system/src/stories/TreeDiagram.stories';
import * as CTASectionStories from '../../design-system/src/stories/CTASection.stories';
import * as FeatureGridStories from '../../design-system/src/stories/FeatureGrid.stories';
import * as HeroStories from '../../design-system/src/stories/Hero.stories';
import * as PricingGridStories from '../../design-system/src/stories/PricingGrid.stories';
import * as BlogPostStories from '../../design-system/src/stories/BlogPost.stories';
import * as ColophonCardStories from '../../design-system/src/stories/ColophonCard.stories';
import * as MetadataGridStories from '../../design-system/src/stories/MetadataGrid.stories';
import * as TrackCardStories from '../../design-system/src/stories/TrackCard.stories';
import * as SlideStories from '../../design-system/src/stories/Slide.stories';
import * as SlideDeckStories from '../../design-system/src/stories/SlideDeck.stories';
import * as ReportDocumentStories from '../../design-system/src/stories/ReportDocument.stories';
import * as StatusMarkStories from '../../design-system/src/stories/StatusMark.stories';
import * as VerdictBandStories from '../../design-system/src/stories/VerdictBand.stories';
import * as ComparisonPointStories from '../../design-system/src/stories/ComparisonPoint.stories';
import * as ProvenanceStripStories from '../../design-system/src/stories/ProvenanceStrip.stories';
import * as DeltaValueStories from '../../design-system/src/stories/DeltaValue.stories';
import * as ChangeCountStories from '../../design-system/src/stories/ChangeCount.stories';
import * as ChangeBarStories from '../../design-system/src/stories/ChangeBar.stories';
import * as ChangeIndexStories from '../../design-system/src/stories/ChangeIndex.stories';
import * as DiffViewStories from '../../design-system/src/stories/DiffView.stories';
import * as KeyedDiffStories from '../../design-system/src/stories/KeyedDiff.stories';
import * as InlineActionStories from '../../design-system/src/stories/InlineAction.stories';
import * as LinkStories from '../../design-system/src/stories/Link.stories';
import * as SliderStories from '../../design-system/src/stories/Slider.stories';
import * as AccordionStories from '../../design-system/src/stories/Accordion.stories';
import * as ComboboxStories from '../../design-system/src/stories/Combobox.stories';
import * as DatePickerStories from '../../design-system/src/stories/DatePicker.stories';
import * as DateRangePickerStories from '../../design-system/src/stories/DateRangePicker.stories';
import * as CodeViewStories from '../../design-system/src/stories/CodeView.stories';
import * as ReferenceListStories from '../../design-system/src/stories/ReferenceList.stories';
import * as DependencyLinkStories from '../../design-system/src/stories/DependencyLink.stories';
import * as SymbolCardStories from '../../design-system/src/stories/SymbolCard.stories';
import * as SymbolPopoverStories from '../../design-system/src/stories/SymbolPopover.stories';
import * as DependencyNeighboursStories from '../../design-system/src/stories/DependencyNeighbours.stories';
import * as FileStripsStories from '../../design-system/src/stories/FileStrips.stories';
import * as DependencyLayersStories from '../../design-system/src/stories/DependencyLayers.stories';
import * as BoxPlotStories from '../../design-system/src/stories/BoxPlot.stories';
import * as HeatGridStories from '../../design-system/src/stories/HeatGrid.stories';
import * as RankChartStories from '../../design-system/src/stories/RankChart.stories';
import * as DumbbellChartStories from '../../design-system/src/stories/DumbbellChart.stories';
import * as WaterfallChartStories from '../../design-system/src/stories/WaterfallChart.stories';
import * as FunnelChartStories from '../../design-system/src/stories/FunnelChart.stories';
import * as SankeyChartStories from '../../design-system/src/stories/SankeyChart.stories';
import * as TreemapStories from '../../design-system/src/stories/Treemap.stories';
import * as SlopeChartStories from '../../design-system/src/stories/SlopeChart.stories';
import * as CalendarGridStories from '../../design-system/src/stories/CalendarGrid.stories';
import * as ScatterChartStories from '../../design-system/src/stories/ScatterChart.stories';
import * as SplitPaneStories from '../../design-system/src/stories/SplitPane.stories';
import * as TreeViewStories from '../../design-system/src/stories/TreeView.stories';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system/src/components/Table';
import { AppShell, ShellPage, ShellPageTitle, ShellPanel } from '../../design-system/src/components/AppShell';
import { GeneratedBackground } from '../../design-system/src/components/GeneratedBackground';
import { BACKGROUNDS } from '../../design-system/src/lib/backgrounds/registry';
import { CodeBlock, CodeBlockAttachment } from '../../design-system/src/components/docs/CodeBlock';
import { Prose } from '../../design-system/src/components/docs/Prose';
import { buttonStates, checkboxStates, inputStates, radioGroupStates, selectStates, switchStates } from './compendium.states';
import { ReportDocument, ReportSection } from '../../design-system/src/components/ReportDocument';
import { DrawingSheet } from '../../design-system/src/components/docs/figures/DrawingSheet';
import { ReviewReportPage } from '../../design-system/src/components/review/ReviewReportPage';
import { PullRequestPage } from '../../design-system/src/components/review/PullRequestPage';
import { DEFAULT_PULL_REQUEST, DEFAULT_REVIEW_REPORT } from '../../design-system/src/components/review/samples';
import { IndexedSection } from '../../design-system/src/components/docs/figures/IndexedSection';
import { Glyph } from '../../design-system/src/components/Glyph';
import { SiteLink } from '../../design-system/src/components/LinkProvider';
import { DocsLink } from '../../design-system/src/components/docs/DocsLinkProvider';

export const GROUPS = ['Foundations', 'Primitives', 'Content', 'Layout', 'Navigation', 'Forms', 'Feedback', 'Data display', 'Code', 'Figures', 'Marketing', 'Blog', 'Presentation', 'Icons'] as const;
export type Group = (typeof GROUPS)[number];

export interface PlateState {
  /** The story export name, or a stable id for a hand-written state. Goes on `data-state`. */
  id: string;
  from: 'story' | 'custom';
  /** A thunk, so nothing is built at import time and the coverage test can watch the render. */
  render: () => ReactNode;
  /** What was authored: a story's merged args. The coverage test walks it for parts, because a story module may hoist JSX built before any render. */
  authored?: unknown;
}

export interface PlateSpec {
  /** Public export name. Goes on `data-component`. */
  component: string;
  group: Group;
  /** Declared height ceiling in mm (see compendium.layout.ts). The print test fails a plate that outgrows it, or one declared much taller than it measures. */
  height: number;
  /** `side`: the two rungs next to each other. `stack`: one under the other, for wide components. */
  layout: 'side' | 'stack';
  /**
   * Too tall for both rungs on one sheet: show each rung as its own block, packed independently
   * (the sketch block, then the slate block). `height` is then per block.
   */
  split?: boolean;
  /** Show only these rungs (default both). For page-scale templates, where a second rung would double a full sheet. */
  rungs?: readonly ThemeLevel[];
  /** The component clips its own content on purpose (a marquee window, a track, a bleeding watermark). Exempts it from the print test's clipped-content check; say why. */
  clips?: string;
  states: PlateState[];
}

export const RUNGS: readonly ThemeLevel[] = ['sketch', 'slate'];

/** What the paginator packs: a whole plate, or one rung of a split plate. */
export interface Block {
  key: string;
  component: string;
  continuation: boolean;
  group: Group;
  height: number;
  plate: PlateSpec;
  rungs: readonly ThemeLevel[];
}

export const blockKey = (plate: PlateSpec, rung: ThemeLevel) => (plate.split && rungsOf(plate).length > 1 ? `${plate.component}#${rung}` : plate.component);

/** The rungs a plate is shown on. */
export const rungsOf = (plate: PlateSpec): readonly ThemeLevel[] => plate.rungs ?? RUNGS;

export function blocksOf(plates: readonly PlateSpec[]): Block[] {
  return plates.flatMap((plate): Block[] =>
    plate.split && rungsOf(plate).length > 1
      ? RUNGS.map((rung, i) => ({ key: blockKey(plate, rung), component: plate.component, continuation: i > 0, group: plate.group, height: plate.height, plate, rungs: [rung] }))
      : [{ key: plate.component, component: plate.component, continuation: false, group: plate.group, height: plate.height, plate, rungs: rungsOf(plate) }],
  );
}

// ---------------------------------------------------------------------------------------------
// Story -> node
// ---------------------------------------------------------------------------------------------

type Ctx = Record<string, unknown>;
type Decorator = (Story: () => ReactNode, ctx: Ctx) => ReactNode;
interface StoryLike {
  args?: Record<string, unknown>;
  render?: (args: Record<string, unknown>, ctx: Ctx) => ReactNode;
  decorators?: Decorator[];
}
interface MetaLike extends StoryLike {
  title?: string;
  component?: (props: never) => ReactNode;
}
export type StoryModule = { default: unknown } & Record<string, unknown>;

/**
 * Render one story export the way Storybook does, minus the runtime: meta args under story args,
 * the story's `render` (else the meta's, else the component), then decorators outward. `play`,
 * controls and `parameters` are interaction concerns and are ignored. It is a component, not a
 * call, so a `render` that uses a hook still works.
 */
function StoryNode({ mod, name }: { mod: StoryModule; name: string }): ReactNode {
  const meta = mod.default as MetaLike;
  const story = mod[name] as StoryLike;
  const args = { ...meta.args, ...story.args };
  const ctx: Ctx = { args, globals: {}, parameters: {}, viewMode: 'story', id: name, name, title: meta.title };
  const render = story.render ?? meta.render;
  const Component = meta.component as unknown as (props: Record<string, unknown>) => ReactNode;
  let Inner: () => ReactNode = () => (render ? render(args, ctx) : <Component {...args} />);
  for (const decorate of [...(story.decorators ?? []), ...(meta.decorators ?? [])]) {
    const previous = Inner;
    Inner = () => decorate(previous, ctx);
  }
  return <Inner />;
}

function fromStories(mod: StoryModule, names: readonly string[]): PlateState[] {
  return names.map((name) => {
    if (typeof mod[name] !== 'object' || name === 'default') {
      throw new Error(`Compendium: story "${name}" no longer exists in its module (has: ${Object.keys(mod).join(', ')}).`);
    }
    const meta = mod.default as MetaLike;
    return { id: name, from: 'story', render: () => <StoryNode mod={mod} name={name} />, authored: { ...meta.args, ...(mod[name] as StoryLike).args } };
  });
}

// ---------------------------------------------------------------------------------------------
// Plates
// ---------------------------------------------------------------------------------------------

/** A hand-written state, for a component no story shows (or only shows inside something else). */
function custom(id: string, render: () => ReactNode): PlateState {
  return { id, from: 'custom', render };
}

function AppShellPlate({ open = false }: { open?: boolean }) {
  return (
    <AppShell
      label="Works menu"
      groups={AppShellStories.Default.args?.groups ?? []}
      activeId="orders"
      open={open}
      settings={[{ label: 'Theme', value: 'sketch', choices: [{ value: 'slate', label: 'Slate' }, { value: 'sketch', label: 'Sketch' }], onValueChange: () => {} }]}
      facts={[{ label: 'Signed in', value: 'Ada' }]}
      // A closed shell prints its page alone; the plate is of the shell, so it keeps what the screen shows.
      className={open ? 'h-80' : 'h-36 print:h-36 print:overflow-hidden print:[&>[data-slot=app-shell-corner]]:flex! print:[&_[data-slot=shell-page-header]]:pl-18'}
    >
      <ShellPage title="Orders" count={28} titlePlacement="content" layout="panes">
        <ShellPageTitle />
        <ShellPanel label="This order" items={[{ id: 'proof', label: 'Proof', href: '#proof' }]} />
      </ShellPage>
    </AppShell>
  );
}

/** Every generated background at full strength, small enough to compare on one sheet. */
function BackgroundCatalogue() {
  return (
    <ul className="grid grid-cols-8 gap-2 bg-surface-base text-content-primary">
      {BACKGROUNDS.map((background) => (
        <li key={background.name}>
          <div className="relative aspect-video overflow-hidden bg-surface-base">
            <GeneratedBackground background={background} use="art" />
          </div>
          <p className="mt-1 text-[8px] leading-tight">{background.label}</p>
        </li>
      ))}
    </ul>
  );
}

export const PLATES: readonly PlateSpec[] = [
  // A row for each role, so the two themes do not fit on one sheet. Measured in print: 182.75mm a block.
  { component: 'TypeSpecimen', group: 'Foundations', height: 195, layout: 'side', split: true, states: fromStories(TypeSpecimenStories, ['Sets', 'InUse']) },
  { component: 'Button', group: 'Primitives', height: 126, layout: 'side', states: buttonStates() },
  { component: 'ButtonGroup', group: 'Primitives', height: 25, layout: 'side', states: fromStories(ButtonGroupStories, ['Default']) },
  // The composition layer (ADR 0012). Heights measured in print: 28.55, 49.28 and 29.34mm.
  { component: 'Inline', group: 'Layout', height: 30, layout: 'side', states: fromStories(InlineStories, ['Default']) },
  { component: 'Stack', group: 'Layout', height: 52, layout: 'side', states: fromStories(StackStories, ['Default']) },
  { component: 'Toolbar', group: 'Layout', height: 31, layout: 'side', states: fromStories(ToolbarStories, ['Default']) },
  { component: 'FieldAction', group: 'Layout', height: 47, layout: 'side', states: fromStories(FieldActionStories, ['Default']) },
  { component: 'InlineAction', group: 'Primitives', height: 22, layout: 'side', states: fromStories(InlineActionStories, ['Tones']) },
  { component: 'Link', group: 'Primitives', height: 40, layout: 'side', states: fromStories(LinkStories, ['InSentence']) },
  { component: 'Badge', group: 'Primitives', height: 40, layout: 'side', states: fromStories(BadgeStories, ['Emphasis', 'Intent']) },
  { component: 'Card', group: 'Primitives', height: 61, layout: 'side', states: fromStories(CardStories, ['FullCard']) },

  { component: 'StatCard', group: 'Data display', height: 82, layout: 'side', states: fromStories(StatCardStories, ['SystemHealth', 'ComputeLatency']) },
  {
    // No story exists for Table (DataTable's stories cover it), so this one is written by hand, and
    // it is the proof that a part is exercised: the coverage test fails if any Table* is dropped.
    component: 'Table',
    group: 'Data display',
    height: 96,
    layout: 'stack',
    states: [
      {
        id: 'compound',
        from: 'custom',
        render: () => (
          <Table>
            <TableCaption>Edge clusters, last 5 minutes</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Cluster</TableHead>
                <TableHead>Requests</TableHead>
                <TableHead>p95</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>us-east-edge-1</TableCell>
                <TableCell>48,210</TableCell>
                <TableCell>12ms</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>eu-west-edge-2</TableCell>
                <TableCell>31,004</TableCell>
                <TableCell>145ms</TableCell>
              </TableRow>
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell>79,214</TableCell>
                <TableCell>-</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        ),
      },
    ],
  },
  { component: 'DataTable', group: 'Data display', height: 100, layout: 'stack', states: fromStories(DataTableStories, ['Default']) },
  { component: 'Sparkline', group: 'Data display', height: 60, layout: 'side', states: fromStories(SparklineStories, ['PrimaryTrend', 'DangerLatencySpike', 'AgainstABaseline']) },

  { component: 'Input', group: 'Forms', height: 120, layout: 'side', states: inputStates() },
  { component: 'Checkbox', group: 'Forms', height: 67, layout: 'side', states: checkboxStates() },

  { component: 'FlowDiagram', group: 'Figures', height: 53, layout: 'side', states: fromStories(FlowDiagramStories, ['OptimisticUi']) },
  { component: 'Timeline', group: 'Figures', height: 61, layout: 'side', states: fromStories(TimelineStories, ['Shipped']) },

  { component: 'Avatar', group: 'Content', height: 26, layout: 'side', states: fromStories(AvatarStories, ['Default']) },
  { component: 'NoteBlock', group: 'Content', height: 123, layout: 'side', states: fromStories(NoteBlockStories, ['AllTypes']) },
  { component: 'TLDR', group: 'Content', height: 42, layout: 'side', states: fromStories(TLDRStories, ['Default']) },
  { component: 'Tag', group: 'Content', height: 23, layout: 'side', states: fromStories(TagStories, ['Row']) },
  { component: 'Prose', group: 'Content', height: 81, layout: 'side', states: fromStories(ProseStories, ['Default']) },
  { component: 'CodeBlock', group: 'Content', height: 106, layout: 'side', states: [...fromStories(CodeBlockStories, ['Default', 'NotCopyable']), custom('attached', () => (<div><div className="type-label border-2 border-edge-strong px-3 py-2">A strip that draws the top edge</div><CodeBlockAttachment value={true}><CodeBlock title="app.ts" language="ts">{'export const answer = 42;'}</CodeBlock></CodeBlockAttachment></div>))] },
  { component: 'CodeTabs', group: 'Content', height: 40, layout: 'side', states: fromStories(CodeTabsStories, ['Merged']) },
  { component: 'TerminalOutput', group: 'Content', height: 64, layout: 'side', states: fromStories(TerminalOutputStories, ['Default']) },
  { component: 'Steps', group: 'Content', height: 127, layout: 'side', states: fromStories(StepsStories, ['Default', 'Strong']) },
  { component: 'Swatch', group: 'Content', height: 57, layout: 'side', states: fromStories(SwatchStories, ['Group']) },
  {
    component: 'AnchorHeading',
    group: 'Content',
    height: 152,
    layout: 'side',
    // Headings carry no type of their own: the level scale comes from `Prose`, which is where they live in a docs page,
    // so the story is shown inside it (bare, h1-h4 are four identical lines). The copy-link anchor is hidden until hover
    // (`prose.css`), and a static page has no hover, so the second state shows it as a touch device does
    // (`@media (hover: none)` reveals it at full opacity); a rule, not a new look. A plain rule here, not a utility: `prose.css` is unlayered and beats any utility, and the report compiles only the utilities its own sources name.
    states: fromStories(AnchorHeadingStories, ['Levels']).flatMap((s): PlateState[] => [
      { ...s, id: 'levels', render: () => <Prose>{s.render()}</Prose> },
      { ...s, id: 'anchor-revealed', render: () => <div className="compendium-anchor-revealed"><style>{'.compendium-anchor-revealed .docs-anchor-link { opacity: 1; }'}</style><Prose>{s.render()}</Prose></div> },
    ]),
  },
  { component: 'Divider', group: 'Layout', height: 63, layout: 'stack', states: fromStories(DividerStories, ['BetweenSections']) },
  { component: 'PageHeader', group: 'Layout', height: 100, layout: 'stack', states: fromStories(PageHeaderStories, ['WithChildren']) },
  { component: 'PageTitle', group: 'Layout', height: 50, layout: 'side', states: fromStories(PageTitleStories, ['WithSubtitle']) },
  { component: 'PageState', group: 'Layout', height: 34, layout: 'side', states: fromStories(PageStateStories, ['Default']) },
  { component: 'SectionContainer', group: 'Layout', height: 38, layout: 'side', states: fromStories(SectionContainerStories, ['Default']) },
  { component: 'NerdIcon', group: 'Icons', height: 88, layout: 'side', states: fromStories(NerdIconStories, ['DeveloperGlyphs']) },
  { component: 'SocialIcon', group: 'Icons', height: 33, layout: 'side', states: fromStories(SocialIconStories, ['ExternalLinks']) },
  { component: 'Breadcrumbs', group: 'Navigation', height: 22, layout: 'side', states: fromStories(BreadcrumbsStories, ['WithUnlinkedGroup']) },
  { component: 'Pagination', group: 'Navigation', height: 45, layout: 'stack', states: fromStories(PaginationStories, ['ManyPages']) },
  { component: 'TablePagination', group: 'Navigation', height: 45, layout: 'stack', states: fromStories(TablePaginationStories, ['PageSizes']) },
  { component: 'SiteNav', group: 'Navigation', height: 32, layout: 'side', states: fromStories(SiteNavStories, ['Default']) },
  { component: 'SiteFooter', group: 'Navigation', height: 111, layout: 'stack', states: fromStories(SiteFooterStories, ['Columns']) },
  { component: 'SiteHeader', group: 'Navigation', height: 127, layout: 'stack', states: fromStories(SiteHeaderStories, ['Portfolio']) },
  // Its button: the open drawer portals to the page body on the client, so a static page cannot hold it.
  { component: 'MobileNav', group: 'Navigation', height: 32, layout: 'side', states: fromStories(MobileNavStories, ['Closed']) },
  // The row alone: the menu portals to the page body on the client, so a static page cannot hold it.
  { component: 'ContextMenu', group: 'Navigation', height: 84, layout: 'side', states: fromStories(ContextMenuStories, ['OnARow']) },
  { component: 'DocsHeader', group: 'Navigation', height: 50, layout: 'stack', states: fromStories(DocsHeaderStories, ['WithSearch']) },
  { component: 'DocsSidebar', group: 'Navigation', height: 67, layout: 'side', states: fromStories(DocsSidebarStories, ['Default']) },
  { component: 'TableOfContents', group: 'Navigation', height: 51, layout: 'side', states: fromStories(TableOfContentsStories, ['Default']) },
  { component: 'DocPager', group: 'Navigation', height: 64, layout: 'stack', states: fromStories(DocPagerStories, ['Both']) },
  { component: 'ColorField', group: 'Forms', height: 82, layout: 'side', states: fromStories(ColorFieldStories, ['Default', 'WithAnError', 'Disabled']) },
  { component: 'FileDrop', group: 'Forms', height: 90, layout: 'side', states: fromStories(FileDropStories, ['WithStagedFiles']) },
  { component: 'A11yMenu', group: 'Forms', height: 30, layout: 'side', states: fromStories(A11yMenuStories, ['InAHeader']) },
  { component: 'DisplayPanel', group: 'Forms', height: 30, layout: 'side', states: fromStories(DisplayPanelStories, ['InAHeader']) },
  { component: 'A11ySettings', group: 'Forms', height: 110, layout: 'side', states: fromStories(A11ySettingsStories, ['Changed']) },
  { component: 'DisplaySettings', rungs: ['sketch'], group: 'Forms', height: 193, layout: 'stack', states: fromStories(DisplaySettingsStories, ['Changed']) },
  { component: 'SegmentedControl', group: 'Forms', height: 43, layout: 'side', states: fromStories(SegmentedControlStories, ['Default', 'HiddenLabel']) },
  { component: 'Switch', group: 'Forms', height: 47, layout: 'side', states: switchStates() },
  { component: 'RadioGroup', group: 'Forms', height: 69, layout: 'side', states: radioGroupStates() },
  { component: 'Select', group: 'Forms', height: 71, layout: 'side', states: selectStates() },
  { component: 'Slider', group: 'Forms', height: 56, layout: 'side', states: fromStories(SliderStories, ['Default', 'Range']) },
  { component: 'Combobox', group: 'Forms', height: 62, layout: 'side', states: fromStories(ComboboxStories, ['Chosen', 'Several']) },
  { component: 'DatePicker', group: 'Forms', height: 60, layout: 'side', states: fromStories(DatePickerStories, ['Default', 'WithATime']) },
  { component: 'DateRangePicker', group: 'Forms', height: 33, layout: 'side', states: fromStories(DateRangePickerStories, ['Default']) },
  { component: 'Fieldset', group: 'Forms', height: 44, layout: 'side', states: fromStories(FieldsetStories, ['CheckboxSet']) },
  { component: 'Wizard', group: 'Forms', height: 120, layout: 'stack', states: fromStories(WizardStories, ['PartOfTheWay']) },
  { component: 'ErrorSummary', group: 'Forms', height: 98, layout: 'side', states: fromStories(ErrorSummaryStories, ['Default']) },
  { component: 'Progress', clips: 'the fill is clipped by its track', group: 'Feedback', height: 25, layout: 'side', states: fromStories(ProgressStories, ['Determinate']) },
  { component: 'Spinner', group: 'Feedback', height: 24, layout: 'side', states: fromStories(SpinnerStories, ['Sizes']) },
  { component: 'WorkingLine', group: 'Feedback', height: 38, layout: 'side', states: fromStories(WorkingLineStories, ['States']) },
  { component: 'Skeleton', group: 'Feedback', height: 65, layout: 'side', states: fromStories(SkeletonStories, ['Shapes']) },
  { component: 'EmptyState', group: 'Feedback', height: 63, layout: 'side', states: fromStories(EmptyStateStories, ['EmptySearchResult']) },
  { component: 'NotFoundPage', rungs: ['sketch'], group: 'Feedback', height: 88, layout: 'stack', states: fromStories(NotFoundPageStories, ['Standalone']) },
  { component: 'ServerErrorPage', rungs: ['sketch'], group: 'Feedback', height: 88, layout: 'stack', states: fromStories(ServerErrorPageStories, ['Standalone']) },
  { component: 'StatusPage', rungs: ['sketch'], group: 'Feedback', height: 88, layout: 'stack', states: fromStories(StatusPageStories, ['Maintenance']) },
  { component: 'ChartTooltip', group: 'Data display', height: 35, layout: 'side', states: fromStories(ChartTooltipStories, ['Primary']) },
  { component: 'BarChart', group: 'Data display', height: 126, layout: 'side', states: fromStories(BarChartStories, ['Vertical', 'ByWidth']) },
  // The observability set (#407). Each plate is the component's static baseline story.
  { component: 'TimeRangePicker', group: 'Data display', height: 25, layout: 'side', states: fromStories(TimeRangePickerStories, ['LastHour']) },
  { component: 'TimeSeriesChart', group: 'Data display', height: 66, layout: 'side', states: fromStories(TimeSeriesChartStories, ['Latency']) },
  { component: 'LatencyHistogram', group: 'Data display', height: 61, layout: 'side', states: fromStories(LatencyHistogramStories, ['Checkout']) },
  { component: 'LatencyHeatmap', group: 'Data display', height: 67, layout: 'side', states: fromStories(LatencyHeatmapStories, ['Bimodal']) },
  { component: 'TraceWaterfall', group: 'Data display', height: 118, layout: 'stack', states: fromStories(TraceWaterfallStories, ['Checkout']) },
  { component: 'TraceViewer', rungs: ['sketch'], group: 'Data display', height: 150, layout: 'stack', states: fromStories(TraceViewerStories, ['Checkout']) },
  { component: 'ToolCall', group: 'Data display', height: 112, layout: 'stack', states: fromStories(ToolCallStories, ['Group']) },
  { component: 'Pipeline', rungs: ['sketch'], group: 'Data display', height: 179, layout: 'stack', states: fromStories(PipelineStories, ['Default', 'DetailHorizontal']) },
  { component: 'TreeView', group: 'Data display', height: 62, layout: 'side', states: fromStories(TreeViewStories, ['Default']) },
  { component: 'Accordion', group: 'Data display', height: 51, layout: 'side', states: fromStories(AccordionStories, ['Default']) },
  { component: 'RunTree', group: 'Data display', height: 124, layout: 'stack', states: fromStories(RunTreeStories, ['Waiting']) },
  { component: 'Terminal', clips: 'a fixed-height pane: earlier runs scroll inside it by design', group: 'Data display', height: 68, layout: 'side', states: fromStories(TerminalStories, ['Session']) },
  { component: 'LogViewer', clips: 'a fixed-height log window: the tail scrolls inside it by design', rungs: ['sketch'], group: 'Data display', height: 81, layout: 'stack', states: fromStories(LogViewerStories, ['Tail']) },
  { component: 'FilterBar', group: 'Data display', height: 43, layout: 'stack', states: fromStories(FilterBarStories, ['Default']) },
  { component: 'ServiceMap', rungs: ['sketch'], group: 'Data display', height: 59, layout: 'stack', states: fromStories(ServiceMapStories, ['Checkout']) },
  { component: 'DependencyCircle', rungs: ['sketch'], group: 'Code', height: 152, layout: 'stack', states: fromStories(DependencyCircleStories, ['Selected']) },
  { component: 'AlertList', rungs: ['sketch'], group: 'Data display', height: 145, layout: 'stack', states: fromStories(AlertListStories, ['Mixed']) },
  { component: 'ItemList', rungs: ['sketch'], group: 'Data display', height: 82, layout: 'stack', states: fromStories(ItemListStories, ['Grouped']) },
  { component: 'IncidentTimeline', rungs: ['sketch'], group: 'Data display', height: 163, layout: 'stack', states: fromStories(IncidentTimelineStories, ['Resolved']) },
  { component: 'IdChip', group: 'Data display', height: 75, layout: 'stack', states: fromStories(IdChipStories, ['InTable']) },
  { component: 'SeverityBadge', group: 'Feedback', height: 88, layout: 'side', states: fromStories(SeverityBadgeStories, ['LogLevels', 'AlertStates', 'SeverityWithState']) },
  { component: 'FreshnessIndicator', group: 'Feedback', height: 38, layout: 'side', states: fromStories(FreshnessIndicatorStories, ['Fresh', 'Stale']) },
  { component: 'ResourceState', group: 'Feedback', height: 130, layout: 'side', states: fromStories(ResourceStateStories, ['Loading', 'Failed', 'Stale']) },
  { component: 'BulletChart', group: 'Data display', height: 24, layout: 'side', states: fromStories(BulletChartStories, ['PrimaryBenchmark']) },
  { component: 'ActivityGrid', group: 'Data display', height: 70, layout: 'side', states: fromStories(ActivityGridStories, ['Commits']) },
  { component: 'Gauge', group: 'Data display', height: 23, layout: 'side', states: fromStories(GaugeStories, ['Default']) },
  { component: 'TelemetryGauge', group: 'Data display', height: 24, layout: 'side', states: fromStories(TelemetryGaugeStories, ['Default']) },
  { component: 'TickerTape', group: 'Data display', height: 44, layout: 'stack', states: fromStories(TickerTapeStories, ['Default']) },
  { component: 'UptimeStrip', group: 'Figures', height: 57, layout: 'side', states: fromStories(UptimeStripStories, ['Default']) },
  { component: 'BeforeAfter', group: 'Figures', height: 55, layout: 'side', states: fromStories(BeforeAfterStories, ['Default']) },
  { component: 'ChangeSummary', group: 'Figures', height: 64, layout: 'side', states: fromStories(ChangeSummaryStories, ['Default']) },
  { component: 'SwatchCompare', group: 'Figures', height: 73, layout: 'side', states: fromStories(SwatchCompareStories, ['Default']) },
  { component: 'MetricStrip', group: 'Figures', height: 58, layout: 'side', states: fromStories(MetricStripStories, ['Default']) },
  { component: 'TokenTable', group: 'Figures', height: 109, layout: 'stack', states: fromStories(TokenTableStories, ['Default']) },
  { component: 'Decision', group: 'Figures', height: 74, layout: 'side', states: fromStories(DecisionStories, ['Default']) },
  { component: 'TermGrid', group: 'Figures', height: 103, layout: 'side', states: fromStories(TermGridStories, ['Default']) },
  { component: 'DrawingSheet', group: 'Figures', height: 138, layout: 'side', states: [custom('sheet', () => (<DrawingSheet columns={3} rows={2}><IndexedSection index="A" title="What changed"><p>One file.</p></IndexedSection><IndexedSection index="B" title="How it was checked"><p>All tests pass.</p></IndexedSection></DrawingSheet>)), custom('strong', () => (<DrawingSheet columns={3} rows={2} weight="strong"><IndexedSection index="A" title="What changed"><p>One file.</p></IndexedSection><IndexedSection index="B" title="How it was checked"><p>All tests pass.</p></IndexedSection></DrawingSheet>))] },
  { component: 'FigureFrame', group: 'Figures', height: 91, layout: 'side', states: fromStories(FigureFrameStories, ['EditorialFigure', 'Strong']) },
  { component: 'CommitGraph', group: 'Figures', height: 74, layout: 'side', states: fromStories(CommitGraphStories, ['BranchesAndMerges']) },
  { component: 'GanttChart', group: 'Figures', height: 108, layout: 'stack', states: fromStories(GanttChartStories, ['ReleasePlan']) },
  { component: 'IndexedSection', group: 'Figures', height: 76, layout: 'side', states: [...fromStories(IndexedSectionStories, ['Numbered']), custom('strong', () => (<IndexedSection index="02" title="Verification" weight="strong"><p className="m-0 text-content-secondary">All tests pass.</p></IndexedSection>))] },
  { component: 'TreeDiagram', group: 'Figures', height: 53, layout: 'side', states: fromStories(TreeDiagramStories, ['Default']) },
  { component: 'CTASection', rungs: ['sketch'], group: 'Marketing', height: 58, layout: 'stack', states: fromStories(CTASectionStories, ['Default']) },
  { component: 'FeatureGrid', rungs: ['sketch'], group: 'Marketing', height: 84, layout: 'stack', states: fromStories(FeatureGridStories, ['Default']) },
  { component: 'Hero', rungs: ['sketch'], group: 'Marketing', height: 101, layout: 'stack', states: fromStories(HeroStories, ['WithMedia']) },
  { component: 'PricingGrid', rungs: ['sketch'], group: 'Marketing', height: 113, layout: 'stack', states: fromStories(PricingGridStories, ['TwoTiers']) },
  { component: 'BlogPost', rungs: ['sketch'], group: 'Blog', height: 111, layout: 'stack', states: fromStories(BlogPostStories, ['Default']) },
  { component: 'ColophonCard', clips: 'a decorative watermark glyph bleeds off the card', group: 'Blog', height: 71, layout: 'side', states: fromStories(ColophonCardStories, ['Default']) },
  { component: 'MetadataGrid', group: 'Blog', height: 46, layout: 'side', states: fromStories(MetadataGridStories, ['Default']) },
  { component: 'TrackCard', group: 'Blog', height: 120, layout: 'side', states: fromStories(TrackCardStories, ['Default']) },
  { component: 'Slide', group: 'Presentation', height: 84, layout: 'side', states: fromStories(SlideStories, ['Default']) },
  { component: 'SlideDeck', clips: 'chrome badges straddle the slide frame', rungs: ['sketch'], group: 'Presentation', height: 128, layout: 'stack', states: fromStories(SlideDeckStories, ['DefaultDeck']) },
  { component: 'ReportDocument', rungs: ['sketch'], group: 'Content', height: 105, layout: 'side', states: [...fromStories(ReportDocumentStories, ['Minimal', 'Disclosure']), custom('section', () => (<ReportDocument title="Link Audit"><ReportSection title="Findings"><p>None.</p></ReportSection></ReportDocument>))] },
  // The review family — a report comparing a candidate with its baseline.
  // The two whole pages, trimmed to one sheet: a page's parts each have their own plate above, so these show how they compose.
  { component: 'ReviewReportPage', rungs: ['sketch'], group: 'Data display', height: 222, layout: 'stack', states: [custom('trimmed', () => <ReviewReportPage report={{ ...DEFAULT_REVIEW_REPORT, figures: undefined, measurements: undefined, records: undefined, provenance: DEFAULT_REVIEW_REPORT.provenance.slice(0, 3), files: DEFAULT_REVIEW_REPORT.files.slice(0, 1) }} />)] },
  { component: 'PullRequestPage', rungs: ['sketch'], group: 'Data display', height: 223, layout: 'stack', states: [custom('trimmed', () => <PullRequestPage pullRequest={{ ...DEFAULT_PULL_REQUEST, conversation: undefined, verdict: undefined, description: DEFAULT_PULL_REQUEST.description.slice(0, 1), checks: DEFAULT_PULL_REQUEST.checks.slice(0, 1), labels: undefined, reviewers: DEFAULT_PULL_REQUEST.reviewers.slice(0, 2), files: DEFAULT_PULL_REQUEST.files.slice(1, 2).map((file) => ({ ...file, hunks: file.hunks.map((hunk) => ({ ...hunk, lines: hunk.lines.slice(3, 9) })) })) }} />)] },
  { component: 'StatusMark', group: 'Data display', height: 74, layout: 'side', states: fromStories(StatusMarkStories, ['AllVocabularies']) },
  { component: 'VerdictBand', group: 'Data display', height: 109, layout: 'stack', states: fromStories(VerdictBandStories, ['Default', 'Fail']) },
  { component: 'ComparisonPoint', group: 'Data display', height: 137, layout: 'side', states: fromStories(ComparisonPointStories, ['MergeBase', 'EarlierRecord', 'NotCompared']) },
  { component: 'ProvenanceStrip', group: 'Data display', height: 88, layout: 'stack', states: fromStories(ProvenanceStripStories, ['Default']) },
  { component: 'DeltaValue', group: 'Data display', height: 60, layout: 'side', states: fromStories(DeltaValueStories, ['States']) },
  { component: 'ChangeCount', group: 'Data display', height: 47, layout: 'side', states: fromStories(ChangeCountStories, ['Default', 'WithBar']) },
  { component: 'ChangeBar', group: 'Data display', height: 26, layout: 'side', states: fromStories(ChangeBarStories, ['SharedScale']) },
  { component: 'ChangeIndex', group: 'Data display', height: 153, layout: 'stack', states: fromStories(ChangeIndexStories, ['Default']) },
  { component: 'CodeView', group: 'Code', height: 104, layout: 'stack', states: fromStories(CodeViewStories, ['Finding']) },
  { component: 'ReferenceList', rungs: ['sketch'], group: 'Code', height: 92, layout: 'stack', states: fromStories(ReferenceListStories, ['Uses']) },
  { component: 'DependencyLink', rungs: ['sketch'], group: 'Code', height: 66, layout: 'stack', states: fromStories(DependencyLinkStories, ['OneWay']) },
  { component: 'SymbolCard', rungs: ['sketch'], group: 'Code', height: 50, layout: 'stack', states: fromStories(SymbolCardStories, ['Class']) },
  { component: 'SymbolPopover', rungs: ['sketch'], group: 'Code', height: 74, layout: 'stack', states: fromStories(SymbolPopoverStories, ['InText']) },
  { component: 'DependencyNeighbours', rungs: ['sketch'], group: 'Code', height: 110, layout: 'stack', states: fromStories(DependencyNeighboursStories, ['File']) },
  { component: 'FileStrips', rungs: ['sketch'], group: 'Code', height: 62, layout: 'stack', states: fromStories(FileStripsStories, ['Uses']) },
  { component: 'DependencyLayers', rungs: ['sketch'], group: 'Code', height: 66, layout: 'stack', states: fromStories(DependencyLayersStories, ['Broken']) },
  { component: 'BoxPlot', group: 'Data display', height: 57, layout: 'side', states: fromStories(BoxPlotStories, ['Default']) },
  { component: 'RankChart', group: 'Data display', height: 60, layout: 'side', states: fromStories(RankChartStories, ['Default']) },
  { component: 'DumbbellChart', group: 'Data display', height: 60, layout: 'side', states: fromStories(DumbbellChartStories, ['Default']) },
  { component: 'WaterfallChart', group: 'Data display', height: 62, layout: 'side', states: fromStories(WaterfallChartStories, ['Default']) },
  { component: 'FunnelChart', group: 'Data display', height: 58, layout: 'side', states: fromStories(FunnelChartStories, ['Default']) },
  { component: 'SankeyChart', group: 'Data display', height: 58, layout: 'side', states: fromStories(SankeyChartStories, ['Default']) },
  { component: 'Treemap', group: 'Data display', height: 84, layout: 'side', states: fromStories(TreemapStories, ['Default']) },
  { component: 'SlopeChart', group: 'Data display', height: 70, layout: 'side', states: fromStories(SlopeChartStories, ['Default']) },
  { component: 'CalendarGrid', group: 'Data display', height: 62, layout: 'side', states: fromStories(CalendarGridStories, ['Default']) },
  { component: 'HeatGrid', group: 'Data display', height: 52, layout: 'side', states: fromStories(HeatGridStories, ['Default']) },
  { component: 'ScatterChart', rungs: ['sketch'], group: 'Data display', height: 90, layout: 'stack', states: fromStories(ScatterChartStories, ['Hotspots']) },
  { component: 'SplitPane', rungs: ['sketch'], group: 'Layout', height: 64, layout: 'stack', states: fromStories(SplitPaneStories, ['Horizontal']) },
  { component: 'DiffView', group: 'Data display', height: 173, layout: 'stack', states: fromStories(DiffViewStories, ['Default']) },
  { component: 'KeyedDiff', group: 'Data display', height: 122, layout: 'stack', states: fromStories(KeyedDiffStories, ['Default']) },

  { component: 'Glyph', group: 'Icons', height: 38, layout: 'side', states: [custom('named', () => <Glyph name="git-branch" accent="primary" label="branch" />), custom('typographic', () => <Glyph accent="secondary">{'->'}</Glyph>)] },
  // SiteLink is a bare anchor: `aria-current="page"` is its whole current state and nothing styles it here (SiteNavItem does, through an
  // `aria-[current=page]:` variant, so the current look is on the SiteNav plate). A second cell would be a pixel copy of this one.
  { component: 'SiteLink', group: 'Navigation', height: 23, layout: 'side', states: [custom('link', () => <SiteLink href="/docs">Docs</SiteLink>)] },
  // DocsLink is a bare anchor too: external only adds target="_blank" and rel, with no icon or class, so it looks the same as internal.
  { component: 'DocsLink', group: 'Navigation', height: 23, layout: 'side', states: [custom('internal', () => <DocsLink href="/guide">Guide</DocsLink>)] },

  // A box of its own: the shell is as tall as the window, and on paper there is none.
  { component: 'AppShell', clips: 'the page scrolls inside the shell by design', rungs: ['sketch'], group: 'Layout', height: 110, layout: 'stack', states: [custom('open', () => <AppShellPlate open />), custom('page', () => <AppShellPlate />)] },

  { component: 'GeneratedBackground', clips: 'a background is cropped to the box it fills', rungs: ['sketch'], group: 'Layout', height: 183, layout: 'stack', states: [...fromStories(GeneratedBackgroundStories, ['Default']), custom('all', () => <BackgroundCatalogue />)] },
  { component: 'Tabs', group: 'Navigation', height: 125, layout: 'stack', states: fromStories(TabsStories, ['Default', 'Underline']) },
];

/** Plates in the document's order: by group, then as listed. Stable, so the index is deterministic. */
export function orderedPlates(): PlateSpec[] {
  return GROUPS.flatMap((g) => PLATES.filter((p) => p.group === g));
}
