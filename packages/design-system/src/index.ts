// @umbound/design-system main entrypoint

export * from './tokens';

// The theme ladder — the single source for level names, level colours, and the
// contrast arithmetic that gates them.
export * from './theme/levels';
export { CONTROL_SIZES, CONTROL_SIZE_ATTRIBUTE, READER_DENSITIES } from './theme/media';
export type { ControlSize, ReaderDensity } from './theme/media';
export { TYPE_ROLES, TYPE_ROLE_FIELDS, TYPE_SETS, TYPE_SET_ATTRIBUTE } from './theme/type';
export type { TypeFace, TypeRole, TypeRoleDefinition, TypeSet, TypeSize, TypeStrength } from './theme/type';
export * from './theme/contrast';
export { ANSI_SLOTS, SLOTS, ansiScheme } from './theme/ansi';
export type { AnsiSlot, AnsiScheme, AnsiChrome } from './theme/ansi';

// Semantic theming — prefer these over the raw palette in `tokens`.
export * from './lib/theme';
export * from './theme/recommended';
// Only `cn` is public. `recipe` is how the components are written, not something
// a consumer calls. Components import it directly.
export { cn } from './lib/recipe';
export type { ClassInput } from './lib/recipe';
export * from './lib/slug';
export * from './lib/units';
// Shapes: the render mode that draws a page without its content, and the capture that reads
// the structure left behind (docs/adr/0008-application-shapes.md).
export * from './lib/shape';

// Hooks
export * from './hooks/useCopyToClipboard';
export { useFileDrop } from './hooks/useFileDrop';
export type { UseFileDropOptions } from './hooks/useFileDrop';
export type { FileRules, RefusedFile } from './lib/files';
export * from './hooks/useActiveHeading';
export * from './hooks/useTraceClock';
export * from './hooks/useTraceReplay';
export * from './hooks/usePolledResource';

// Primitives & Callouts
export * from './components/Button';
export * from './components/InlineAction';
export * from './components/Link';
export * from './components/ButtonGroup';
export * from './components/buttonHues';
export * from './components/Card';
export * from './components/Badge';
// The report frame — the page a generated report is built in. Separate from
// the docs components because a report is written by a tool and read once,
// where a docs page is written by a person and read often: the frame owns the
// measure, the header strip and the print behaviour, and everything inside it
// is ordinary composition.
export * from './components/ReportDocument';
// Reviewing a change — the verdict, provenance, measured deltas and line diffs a review report
// is built from. Separate from the report frame because an application can show a review too.
export * from './components/review';

// The colour-instead-of-role rules, and the scanner over them. Published
// because a tool generating markup against this system should be able to hold
// itself to the same rule the system holds itself to — the report generator
// lints at budget zero with exactly these.
export { TOKEN_RULES, scanRules, scanTokenRules } from './lib/tokenRules';
export type { Finding, TokenRule } from './lib/tokenRules';
// The type and form rules, for the same reason. `ds-lint` runs all three over a consumer's files.
export { TYPE_RULES, TYPE_EXCEPTION_MARKER, scanTypeRules, typeExceptions } from './lib/typeRules';
export type { TypeRule } from './lib/typeRules';
export { FORM_RULES, FORM_EXCEPTION_MARKER, scanFormRules, formExceptions } from './lib/formRules';
export type { FormRule } from './lib/formRules';
// What a rule enforces, for a tool that prints its findings.
export { INTENTS, citeIntent } from './lib/intents';
export type { Intent } from './lib/intents';
export * from './components/Avatar';
export * from './components/PageTitle';
export * from './components/PageState';
export * from './components/PageHeader';
export * from './components/Tag';
export * from './components/Pagination';
export * from './components/TablePagination';
// The tablist. There is exactly one in this tree: `CodeTabs` renders through
// it rather than hand-rolling a second keyboard model — see #240, and #163 for
// why it is first-party rather than a wrapper over Base UI.
export * from './components/Tabs';
export * from './components/SectionContainer';
// The composition layer (ADR 0012): the container owns the step, the gap and the line.
export * from './components/Inline';
export * from './components/Stack';
export * from './components/Toolbar';
export * from './components/FieldAction';
export * from './components/Divider';
export * from './components/ThemeProvider';
// Server-safe: a root layout calls `getThemeInitScript`, and that layout is a
// server component under the Next App Router. See the module's header.
export * from './components/themeInitScript';
export * from './components/a11yInitScript';
export * from './components/A11yProvider';
// Language (ADR 0024): the locale the components format for, and the words they say by themselves. `en` is the whole
// English catalogue, which a translation has the shape of.
export { LocaleProvider, useLocale } from './components/LocaleProvider';
export type { LocaleProviderProps } from './components/LocaleProvider';
export { en } from './messages/en';
export type { Labels, MessageName, Messages, MessagesOverride, MessageValues } from './messages/messages';
export { nounForm } from './messages/noun';
export type { Noun, NounForms, ShortCount } from './messages/noun';
export { A11yMenu, A11ySettings, DisplayPanel } from './components/A11ySettings';
export type { A11yMenuProps, A11ySettingsProps, DisplayPanelProps } from './components/A11ySettings';
export { DisplaySettings } from './components/DisplaySettings';
export type { DisplaySettingsProps } from './components/DisplaySettings';
export * from './components/NoteBlock';
export * from './components/TLDR';
// Named rather than `export *`: `Input.tsx` also exports the field recipe
// `Select` draws its trigger with, and a recipe's slots and variants are not API.
export { Input, TextArea } from './components/Input';
export type { InputProps, TextAreaProps, LineFieldProps } from './components/Input';
// The props every field control shares. `InputProps`, `CheckboxProps` and the rest
// extend them, so a wrapper that takes "any field" needs to name them.
export type { BooleanFieldProps, FieldProps } from './components/fieldFrame';
// One of a fixed set (#164): the same field as `Input`, with a listbox this
// system paints instead of the operating system's, and `native` for the
// platform picker when that is the better phone experience.
export * from './components/SegmentedControl';
export * from './components/Select';
// `Select` with a text field in it, for a list too long to read.
export * from './components/Combobox';
// A day, typed or picked. Days are `YYYY-MM-DD` text, never a `Date`.
export * from './components/DatePicker';
export * from './components/DateRangePicker';
export * from './components/Slider';
// The booleans, added together: one capability in two presentations,
// composing the same Field as the text controls above.
export * from './components/Checkbox';
export * from './components/ColorField';
export * from './components/Switch';
// The groups (#239): `Fieldset` and `Legend` are the set's label, description
// and error on the same Field contract, and `RadioGroup` / `Radio` are the
// choose-one control built on that frame rather than beside it.
export * from './components/Fieldset';
export * from './components/FileDrop';
export * from './components/StagedFiles';
export * from './components/RadioGroup';
// The form-level half of validation (issue 50): the field errors above,
// gathered at the top of the form as links that move focus to each field.
export * from './components/ErrorSummary';
export * from './components/Wizard';
export * from './components/Swatch';
export * from './components/StatCard';
export * from './components/Table';
export * from './components/DataTable';
export * from './components/ItemList';
export * from './components/Modal';
export * from './components/AlertDialog';
export * from './components/Drawer';
// Everything the reader can do, found by typing: a `Modal` round one list (#158).
export * from './components/CommandPalette';

// The application layout (#247): sidebar, topbar and main as five composable
// pieces, with the sidebar off-canvas in a `Drawer` below desktop width.
// The shell with no permanent chrome: one floating icon, and a bar only on a
// page that has something to keep on screen (DESIGN.md §10).
export * from './components/AppShell';

// System feedback — the three states an application has besides "loaded".
// One vocabulary on purpose: the same motion tokens, the same reduced-motion
// rule, the same muted surface, so a loading card and an empty table read as
// the same system rather than as two consumers' guesses.
export * from './components/Spinner';
export * from './components/Skeleton';
export * from './components/Progress';
export * from './components/EmptyState';
// The page-level states (#251) — 404, 500, maintenance, offline, unauthorized
// — as `EmptyState` in a page frame, not a component family of their own.
export * from './components/StatusPage';

// The floating set (#166): anchored to a trigger, positioned by the same
// engine, dismissed by the same stack as the dialogs above. `Tooltip` labels,
// `Popover` shows content, `Menu` offers actions, and
// `ContextMenu` offers them where the pointer is.
export * from './components/Tooltip';
export * from './components/Popover';
export * from './components/Menu';
export * from './components/ContextMenu';

// Content opened a section at a time, and things inside things.
export * from './components/Accordion';
export * from './components/TreeView';

// Site chrome (issue 246): the banner, the navigation in its two widths, and
// the footer — layouts and landmarks that hold no items of their own. The
// link adapter is the package's one, shared with the docs chrome: a router's
// `Link` and its current-route test are injected once and reach both.
export {
  LinkProvider,
  SiteLink,
  isExternalHref,
  useIsCurrentHref,
  useLinkComponent,
} from './components/LinkProvider';
export type {
  LinkComponentProps,
  LinkProviderProps,
  SiteLinkProps,
} from './components/LinkProvider';
export { DirectionProvider } from './components/DirectionProvider';
export type { Direction, DirectionProviderProps } from './components/DirectionProvider';
export * from './components/SiteHeader';
export * from './components/SiteNav';
export * from './components/MobileNav';
export * from './components/SiteFooter';

// Marketing sections (issue 248): the parts a landing page is composed from.
// Layouts that hold no copy — `SaasLandingPage` below is one composition of
// them, and the `SaaS/LandingPage` stories build two more.
export * from './components/marketing/Hero';
export * from './components/marketing/FeatureGrid';
export * from './components/marketing/PricingGrid';
export * from './components/marketing/CTASection';

// Transient notifications. Not an overlay: a toast shares neither the
// positioning nor the dismissal model of Tooltip/Popover/Menu — it is a queue,
// a live region and a lifetime (#243).
export * from './components/Toast';

// Every interface icon, and the way to draw one Material does not have (DESIGN.md §6).
export * from './icons';
export * from './components/NerdIcon';
export * from './components/SocialIcon';
export * from './components/Glyph';

// Terminal & Monospace Telemetry Primitives
export * from './components/Gauge';
export * from './components/TelemetryGauge';
export * from './components/TickerTape';

// Chart Primitives & Trend Visualizers
export * from './components/BarChart';
export * from './components/ResponsiveChartContainer';
export * from './components/Sparkline';
export * from './components/ChartTooltip';
export * from './components/BulletChart';
// Traces: one React-free model (`lib/trace`) — layout, critical path, OTLP
// parsing — drawn by the waterfall and the viewer around it.
export * from './lib/trace';
export * from './components/TraceWaterfall';
export * from './components/TraceViewer';
// Agent tool calls (DESIGN.md §9): one row per call, folded into groups.
export * from './components/ToolCall';
export * from './components/WorkingLine';
// Agents in a run, and who delegated to whom: a second view over the trace model.
export * from './lib/runTree';
export * from './components/RunTree';
// Observability (#407): one time window and hover cursor that every view on a
// page shares, and the views that follow it. Each works standalone too.
export * from './lib/timeRange';
export * from './lib/formatAge';
export * from './components/TimeRange';
export * from './lib/severity';
export * from './components/SeverityBadge';
export * from './components/TimeSeriesChart';
export { usualRange } from './lib/usual';
export { correlations } from './lib/correlation';
export type { Measured } from './lib/correlation';
export * from './lib/latency';
export * from './lib/between';
export * from './components/LatencyHistogram';
export * from './components/LatencyHeatmap';
export * from './lib/logs';
export * from './components/LogViewer';
export * from './components/Terminal';
export * from './lib/filters';
export * from './components/FilterBar';
export * from './lib/commitGraph';
export * from './lib/serviceGraph';
export * from './components/ServiceMap';
export * from './lib/dependencyGraph';
export * from './components/DependencyCircle';
export * from './lib/code';
export * from './components/code/CodeView';
export * from './components/code/ReferenceList';
export * from './components/code/DependencyLink';
export * from './components/code/SymbolCard';
export * from './components/code/SymbolPopover';
export * from './components/code/DependencyNeighbours';
export * from './components/code/FileStrips';
export * from './components/code/DependencyLayers';
export * from './components/ScatterChart';
export * from './components/HeatGrid';
export * from './components/BoxPlot';
export * from './components/RankChart';
export * from './components/DumbbellChart';
export * from './components/WaterfallChart';
export * from './components/FunnelChart';
export * from './components/SankeyChart';
export * from './components/Treemap';
export * from './components/SlopeChart';
export * from './components/CalendarGrid';
export * from './components/SplitPane';
export * from './components/AlertList';
export * from './components/IncidentTimeline';
export * from './lib/pipeline';
export * from './components/Pipeline';
export * from './components/FreshnessIndicator';
export * from './components/ResourceState';
export * from './lib/ids';
export * from './components/IdChip';

// Slides & Presentation Deck Engine
export * from './components/slides/Slide';
export * from './components/slides/SlideDeck';

// Blog & Editorial Post Foundations
export * from './components/blog/BlogPost';
export * from './components/blog/LoremIpsumPost';
export * from './components/MetadataGrid';
export * from './components/TrackCard';
export * from './components/ColophonCard';

// Experiments Page & Design System Sandbox
export * from './components/experiments/ExperimentsView';
export * from './components/experiments/DesignSandbox';

// Generated backgrounds. A page imports the one it shows; `BACKGROUNDS` is all
// of them, for a gallery.
export * from './components/GeneratedBackground';
export { BACKGROUNDS } from './lib/backgrounds/registry';
export type { FluidOptions } from './lib/backgrounds/fluid';
export { BACKGROUND_FAMILIES, defineBackground, sceneOptions } from './lib/backgrounds/types';
export type {
  Background,
  BackgroundFamily,
  BackgroundWeights,
  Pen,
  PolarityWeight,
  SceneOptions,
  Trace,
} from './lib/backgrounds/types';
export { brockmannArcsBackground } from './lib/backgrounds/generators/brockmann-arcs';
export { brokenRingBackground } from './lib/backgrounds/generators/broken-ring';
export { cellMaskBackground } from './lib/backgrounds/generators/cell-mask';
export { contourBackground } from './lib/backgrounds/generators/contour';
export { cubeHelixBackground } from './lib/backgrounds/generators/cube-helix';
export { diagonalHatchBackground } from './lib/backgrounds/generators/diagonal-hatch';
export { dotGridBackground } from './lib/backgrounds/generators/dot-grid';
export { flowFieldBackground } from './lib/backgrounds/generators/flow-field';
export { flowLinesBackground } from './lib/backgrounds/generators/flow-lines';
export { hexGridBackground } from './lib/backgrounds/generators/hex-grid';
export { interferenceBackground } from './lib/backgrounds/generators/interference';
export { isoBlocksBackground } from './lib/backgrounds/generators/iso-blocks';
export { isoCubesBackground } from './lib/backgrounds/generators/iso-cubes';
export { isoGridBackground } from './lib/backgrounds/generators/iso-grid';
export { isoTerrainBackground } from './lib/backgrounds/generators/iso-terrain';
export { kaleidoscopeBackground } from './lib/backgrounds/generators/kaleidoscope';
export { lineCirclesBackground } from './lib/backgrounds/generators/line-circles';
export { nodeNetworkBackground } from './lib/backgrounds/generators/node-network';
export { orbitRingsBackground } from './lib/backgrounds/generators/orbit-rings';
export { phyllotaxisBackground } from './lib/backgrounds/generators/phyllotaxis';
export { polarMeshBackground } from './lib/backgrounds/generators/polar-mesh';
export { radialDashesBackground } from './lib/backgrounds/generators/radial-dashes';
export { radialSpokesBackground } from './lib/backgrounds/generators/radial-spokes';
export { resonanceBackground } from './lib/backgrounds/generators/resonance';
export { ribbonGridBackground } from './lib/backgrounds/generators/ribbon-grid';
export { ridgelineBackground } from './lib/backgrounds/generators/ridgeline';
export { rippleBackground } from './lib/backgrounds/generators/ripple';
export { roseCurveBackground } from './lib/backgrounds/generators/rose-curve';
export { scatterBlocksBackground } from './lib/backgrounds/generators/scatter-blocks';
export { signalDecayBackground } from './lib/backgrounds/generators/signal-decay';
export { spiralMeshBackground } from './lib/backgrounds/generators/spiral-mesh';
export { spiralWarpBackground } from './lib/backgrounds/generators/spiral-warp';
export { sweptPolygonsBackground } from './lib/backgrounds/generators/swept-polygons';
export { terrainMeshBackground } from './lib/backgrounds/generators/terrain-mesh';
export { triangleGridBackground } from './lib/backgrounds/generators/triangle-grid';
export { truchetArcsBackground } from './lib/backgrounds/generators/truchet-arcs';
export { truchetMirrorBackground } from './lib/backgrounds/generators/truchet-mirror';
export { truchetSingleBackground } from './lib/backgrounds/generators/truchet-single';
export { voidFieldBackground } from './lib/backgrounds/generators/void-field';
export { weaveBackground } from './lib/backgrounds/generators/weave';

// SaaS Landing Pages
export * from './components/saas/SaasLandingPage';
export * from './components/saas/ObservabilityConsole';

// Documentation Portal Chrome & MDX Rendering
export * from './components/docs';
