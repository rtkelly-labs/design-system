'use client';

import { ChevronDownIcon, ChevronRightIcon, DiamondIcon, HandIcon, type Icon, MessageTextIcon, WorkflowIcon, WrenchIcon } from '../icons';
import { Fragment, useId, useMemo, type HTMLAttributes, type KeyboardEvent, type RefAttributes } from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { nearestShown, useRovingFocus } from '../hooks/useRovingFocus';
import { cn, recipe } from '../lib/recipe';
import {
  buildTrace,
  formatTraceCost,
  formatTraceDuration,
  formatTraceTokens,
  matchTraceSpan,
  visibleTraceSpans,
  type BuildTraceOptions,
  type TraceAgentKind,
  type TraceModel,
  type TraceSpan,
  type TraceSpanInput,
} from '../lib/trace';
import { traceWaterfall as traceWaterfallMessages } from '../messages/en/traces';
import type { Labels, MessagesOf } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** The bar's drawing width in SVG user units; the SVG stretches it to the cell. */
const SCALE = 1000;

const traceWaterfall = recipe({
  slots: {
    root: '@container flex min-w-0 flex-col type-data text-content-primary',
    axis: 'grid grid-cols-[minmax(3rem,16rem)_minmax(6rem,1fr)_4.5rem] gap-2 @[28rem]:grid-cols-[minmax(5rem,16rem)_minmax(8rem,1fr)_4.5rem] @[28rem]:gap-3 border-b border-edge-subtle pb-1 type-note tabular-nums text-content-muted',
    tree: 'flex flex-col py-1',
    row: 'grid cursor-pointer grid-cols-[minmax(3rem,16rem)_minmax(6rem,1fr)_4.5rem] gap-2 @[28rem]:grid-cols-[minmax(5rem,16rem)_minmax(8rem,1fr)_4.5rem] @[28rem]:gap-3 items-center border-l-4 border-transparent pr-1 pl-0.5 py-0.5 large-targets:min-h-11 hover:bg-surface-raised',
    label: 'flex min-w-0 items-center gap-1',
    guide: 'h-[1.5em] w-3 shrink-0 border-l border-edge-subtle',
    toggle: 'w-[1.25em] shrink-0 select-none text-center text-content-muted',
    name: 'truncate type-code',
    bar: 'h-3 w-full overflow-visible',
    duration: 'relative text-right text-content-secondary',
    empty: 'text-content-muted',
    kind: 'shrink-0 text-content-muted',
    mark: 'hidden @[28rem]:inline shrink-0 border border-current px-1 type-status leading-4 text-intent-warning',
    unmarked: '@[28rem]:hidden',
  },
  variants: {
    // An agent run's right-hand cell carries `duration · cost`, so it is wider.
    agentic: {
      true: {
        axis: 'grid-cols-[minmax(1.5rem,16rem)_minmax(5.5rem,1fr)_7rem] @[28rem]:grid-cols-[minmax(5rem,16rem)_minmax(8rem,1fr)_8.5rem]',
        row: 'grid-cols-[minmax(1.5rem,16rem)_minmax(5.5rem,1fr)_7rem] @[28rem]:grid-cols-[minmax(5rem,16rem)_minmax(8rem,1fr)_8.5rem]',
      },
    },
    selected: { true: { row: 'border-accent-primary bg-surface-raised' } },
    // A row fades in from the left as it mounts — `@starting-style`, so no
    // keyframes and no timer. Off by default: a static trace should not move.
    animate: { true: { row: 'transition-[opacity,translate] duration-300 ease-out starting:-translate-x-2 starting:opacity-0 motion-reduce:transition-none' } },
    critical: { true: { name: 'type-strong' } },
    error: { true: { duration: 'text-intent-danger' } },
  },
});

/**
 * Bars are painted by outcome, never by service: on slate a secondary
 * accent sits too close to the danger role, and an error has to read as one at
 * a glance. The service is in the row's title and in the details.
 */
function barFill(span: TraceSpan): string {
  if (span.status === 'error') return 'fill-intent-danger';
  if (span.inFlight) return 'fill-intent-info';
  return 'fill-accent-primary';
}

/**
 * In an agent run the bar is also a state mark (`DESIGN.md` §9): solid when
 * done, hatched while in flight, an outline in `intent.warning` while a
 * decision waits on a person. The shape says it before the colour does.
 */
function waitingOnPerson(span: TraceSpan): boolean {
  return span.agentKind === 'decision' && span.inFlight;
}

type Words = MessagesOf<'traceWaterfall'>;

/** A kind's glyph, and which message is its word. */
const AGENT_KIND = {
  agent: { icon: WorkflowIcon, word: 'kindAgent' },
  llm: { icon: MessageTextIcon, word: 'kindLlm' },
  tool: { icon: WrenchIcon, word: 'kindTool' },
  decision: { icon: HandIcon, word: 'kindDecision' },
} as const satisfies Record<TraceAgentKind, { icon: Icon; word: keyof Words }>;

/** The glyph for what a span is. Decorative: the row's name says it in words. */
function AgentKindIcon({ kind, className }: { kind: TraceAgentKind; className: string }) {
  const Icon = AGENT_KIND[kind].icon;
  return <Icon data-part="agent-kind" className={className} />;
}

/** What a screen reader hears after a row's own text: the bar's geometry, and the span, said in words. */
function unseen(span: TraceSpan, messages: Words): string {
  if (waitingOnPerson(span)) return messages.waiting({ duration: formatTraceDuration(span.duration) });
  const tokens = span.total.inputTokens + span.total.outputTokens;
  return messages.described({
    kind: span.agentKind ? messages[AGENT_KIND[span.agentKind].word] : undefined,
    model: span.model,
    service: span.service,
    start: formatTraceDuration(span.offset),
    running: span.inFlight,
    tokenCount: tokens ? { count: tokens, written: formatTraceTokens(tokens) } : undefined,
    error: span.status === 'error',
    critical: span.critical,
  });
}

export interface TraceWaterfallProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** The spans, or a model already built with `buildTrace`. */
  spans: readonly TraceSpanInput[] | TraceModel;
  /**
   * Where in-flight spans end, in the spans' own epoch. Advance it — see
   * `useTraceClock` — and in-flight bars grow. Ignored when `spans` is a model.
   */
  now?: number;
  /** The selected span id. Controlled when defined; `null` selects nothing. */
  selectedId?: string | null;
  /** The span selected on mount when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called with the id a click, Enter or Space selects. */
  onSelectedChange?: (id: string | null) => void;
  /** Ids of collapsed spans. Controlled when defined. */
  collapsed?: readonly string[];
  /** Ids collapsed on mount when uncontrolled. */
  defaultCollapsed?: readonly string[];
  /** Called with the new collapsed set when a row is expanded or collapsed. */
  onCollapsedChange?: (ids: string[]) => void;
  /** Show only spans matching this text (name, service or `key=value`), with their ancestors. */
  filter?: string;
  /** Roughly how many axis intervals to draw. Default 4. */
  ticks?: number;
  /**
   * Fix the axis to this many milliseconds instead of fitting the spans — so a
   * replay's bars grow across a still axis rather than the axis shrinking
   * under them. Never shorter than the spans themselves.
   */
  range?: number;
  /** Draw a playhead at this offset, in milliseconds from the trace start. */
  playhead?: number;
  /** Fade rows in as they appear. For replays and streams. Default false. */
  animate?: boolean;
  /** Accessible name for the span tree. Default: the `label` message, `Trace waterfall`. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'traceWaterfall'>;
  /** Each span's cost, for an agent run. See `buildTrace`. Ignored when `spans` is a model. */
  price?: BuildTraceOptions['price'];
  /** A numeric attribute holding each span's cost. Ignored when `spans` is a model. */
  costAttribute?: string;
  /** The currency costs are shown in. Default `USD`. */
  currency?: string;
}

/**
 * A distributed-trace waterfall: one row per span, nested by parent, each bar
 * placed on a shared time axis.
 *
 * The rows are a keyboard tree — arrows move, Left and Right collapse and
 * expand, Enter or Space selects — hand-rolled rather than borrowed, per the
 * one-interaction-library rule. Bars are SVG, so placing them takes no inline
 * style. In-flight spans (no end) are drawn to `now`; feed it a clock and the
 * waterfall is live. `◆` marks the critical path.
 *
 * An agent run (any span with an agent kind, see `buildTrace`) also shows what
 * each span is, its `duration · cost`, the slowest and costliest finished
 * calls, and its state in the bar's shape: hatched in flight, an outline while
 * a decision waits on a person. Any other trace draws exactly as before.
 */
export function TraceWaterfall(
  {
    ref,
    spans,
    now,
    selectedId: selectedProp,
    defaultSelectedId = null,
    onSelectedChange,
    collapsed: collapsedProp,
    defaultCollapsed = [],
    onCollapsedChange,
    filter,
    ticks = 4,
    range,
    playhead,
    animate = false,
    label,
    labels,
    price,
    costAttribute,
    currency,
    className,
    ...props
  }: TraceWaterfallProps & RefAttributes<HTMLDivElement>,
) {
  const model = useMemo(() => buildTrace(spans, { now, price, costAttribute }), [spans, now, price, costAttribute]);
  const hatchId = `${useId()}hatch`;
  const messages = useMessages('traceWaterfall', traceWaterfallMessages, labels);
  const locale = useLocale();
  const agentic = model.agentic;
  const [selectedId, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId, onSelectedChange);
  const [collapsedList, setCollapsedList] = useControllableState<readonly string[], string[]>(collapsedProp, defaultCollapsed, onCollapsedChange);
  const collapsed = useMemo(() => new Set(collapsedList), [collapsedList]);
  const rows = useMemo(
    () => visibleTraceSpans(model, collapsed, filter?.trim() ? (span) => matchTraceSpan(span, filter) : undefined),
    [model, collapsed, filter],
  );
  // Evenly divided: the labels sit in equal-width cells, and placing them
  // anywhere else would take inline style.
  const intervals = Math.max(1, Math.min(12, Math.round(ticks)));
  const extent = Number.isFinite(range) && (range as number) > model.duration ? (range as number) : model.duration;
  const axis = useMemo(() => Array.from({ length: intervals }, (_, index) => (extent * index) / intervals), [extent, intervals]);
  const playheadX = playhead !== undefined && Number.isFinite(playhead) && extent > 0 ? Math.max(0, Math.min(SCALE, (playhead / extent) * SCALE)) : null;

  // One row is in the tab order, and arrow keys move it. A row hidden by a fold,
  // controlled or not, hands the tab stop to its nearest visible ancestor.
  const { tabStop, moveTo, itemProps } = useRovingFocus<HTMLDivElement>((activeId) =>
    nearestShown(activeId, (id) => rows.some((row) => row.id === id), (id) => model.byId.get(id)?.parentId)
    ?? (rows.find((row) => row.id === selectedId) ?? rows[0])?.id
    ?? null);

  const toggle = (span: TraceSpan, open?: boolean) => {
    if (!span.children.length) return;
    const isOpen = !collapsed.has(span.id);
    if (open === isOpen) return;
    setCollapsedList(isOpen ? [...collapsedList, span.id] : collapsedList.filter((id) => id !== span.id));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, span: TraceSpan) => {
    const index = rows.findIndex((row) => row.id === span.id);
    const open = span.children.length > 0 && !collapsed.has(span.id);
    switch (event.key) {
      case 'ArrowDown': moveTo(rows[index + 1]?.id); break;
      case 'ArrowUp': moveTo(rows[index - 1]?.id); break;
      case 'Home': moveTo(rows[0]?.id); break;
      case 'End': moveTo(rows[rows.length - 1]?.id); break;
      case 'ArrowRight':
        if (span.children.length && !open) toggle(span, true);
        else if (open) moveTo(rows[index + 1]?.id);
        else return;
        break;
      case 'ArrowLeft':
        if (open) toggle(span, false);
        else if (span.parentId) moveTo(span.parentId);
        else return;
        break;
      case 'Enter':
      case ' ':
        setSelectedId(span.id);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const styles = traceWaterfall({ agentic });
  const summary = messages.summary({ spans: model.spans.length, services: model.services.length, duration: formatTraceDuration(model.duration), errors: model.errorCount, inFlight: model.inFlightCount });

  if (!model.spans.length) {
    return (
      <div ref={ref} data-slot="trace-waterfall" {...props} dir="ltr" className={styles.root({ className })}>
        <p dir="auto" className={styles.empty()}>{messages.empty}</p>
      </div>
    );
  }

  return (
    <div ref={ref} data-slot="trace-waterfall" data-live={model.inFlightCount > 0 || undefined} {...props} dir="ltr" className={styles.root({ className })}>
      <p className="sr-only">{summary}</p>
      <div aria-hidden="true" data-part="axis" className={styles.axis()}>
        <span>{messages.span}</span>
        <span className="flex min-w-0">
          {axis.map((tick, index) => (
            // Keyed by position: a zero-length trace has every tick at 0.
            <span key={index} className="min-w-0 flex-1 truncate border-l border-edge-subtle pl-1">
              {formatTraceDuration(tick)}
            </span>
          ))}
        </span>
        <span className="text-right">{formatTraceDuration(extent)}</span>
      </div>
      {rows.length ? null : <p dir="auto" className={styles.empty()}>{messages.noMatch}</p>}
      <div role="tree" aria-label={label ?? messages.label} className={styles.tree()}>
        {rows.map((span) => {
          const selected = span.id === selectedId;
          const hasChildren = span.children.length > 0;
          const open = hasChildren && !collapsed.has(span.id);
          const marks = [...(span.slowest ? [messages.slowest] : []), ...(span.costliest ? [messages.costliest] : [])];
          const x = extent > 0 ? (span.offset / extent) * SCALE : 0;
          const width = extent > 0 ? Math.max(2, (span.duration / extent) * SCALE) : SCALE;
          return (
            <div
              key={span.id}
              {...itemProps(span.id)}
              tabIndex={span.id === tabStop ? 0 : -1}
              role="treeitem"
              aria-level={span.depth + 1}
              aria-expanded={hasChildren ? open : undefined}
              aria-selected={selected}
              data-span-id={span.id}
              data-status={span.status}
              data-critical={span.critical || undefined}
              data-in-flight={span.inFlight || undefined}
              className={styles.row({ selected, animate })}
              onClick={(event) => {
                if ((event.target as HTMLElement).closest('[data-part="toggle"]')) toggle(span);
                else setSelectedId(span.id);
              }}
              onKeyDown={(event) => onKeyDown(event, span)}
            >
              <span className={styles.label()}>
                {Array.from({ length: span.depth }, (_, index) => <span key={index} aria-hidden="true" className={styles.guide()} />)}
                <span aria-hidden="true" data-part="toggle" className={styles.toggle()}>{hasChildren ? (open ? <ChevronDownIcon /> : <ChevronRightIcon />) : null}</span>
                {span.critical ? <DiamondIcon className="fill-current text-accent-primary" /> : null}
                {agentic && span.agentKind ? <AgentKindIcon kind={span.agentKind} className={styles.kind()} /> : null}
                <span dir="auto" className={styles.name({ critical: span.critical })} title={`${span.name} · ${span.model ?? span.service}`}>{span.name}</span>
                {marks.map((mark) => <Fragment key={mark}>{' '}<span data-part="mark" className={styles.mark()}><bdi>{mark}</bdi></span></Fragment>)}
              </span>{' '}
              <svg aria-hidden="true" viewBox={`0 0 ${SCALE} 12`} preserveAspectRatio="none" className={styles.bar()}>
                {axis.slice(1).map((tick, index) => {
                  const at = extent > 0 ? (tick / extent) * SCALE : 0;
                  return <line key={index} x1={at} x2={at} y1={0} y2={12} vectorEffect="non-scaling-stroke" className="stroke-edge-subtle" strokeDasharray="2 2" />;
                })}
                {agentic && span.inFlight ? (
                  <defs>
                    <pattern id={`${hatchId}-${span.id}`} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                      <rect width={2.5} height={8} className="fill-intent-info" />
                    </pattern>
                  </defs>
                ) : null}
                {agentic && waitingOnPerson(span) ? (
                  <rect data-part="waiting" x={Math.min(x, SCALE - width)} y={1} width={width} height={10} vectorEffect="non-scaling-stroke" strokeWidth={2} className="fill-none stroke-intent-warning" />
                ) : agentic && span.inFlight ? (
                  <rect data-part="in-flight" x={Math.min(x, SCALE - width)} y={1} width={width} height={10} fill={`url(#${hatchId}-${span.id})`} vectorEffect="non-scaling-stroke" strokeWidth={1} className="stroke-intent-info" />
                ) : (
                  <rect x={Math.min(x, SCALE - width)} y={1} width={width} height={10} className={cn(barFill(span), span.inFlight && 'opacity-70')} />
                )}
                {playheadX === null ? null : <line data-part="playhead" x1={playheadX} x2={playheadX} y1={-2} y2={14} vectorEffect="non-scaling-stroke" className="stroke-content-primary" strokeWidth={1.5} />}
              </svg>
              <span className={styles.duration({ error: span.status === 'error' })}>
                {agentic && waitingOnPerson(span) ? (
                  <span className="text-intent-warning"><bdi>{messages.needsYou}</bdi></span>
                ) : (
                  <>
                    {formatTraceDuration(span.duration)}{span.inFlight ? '…' : ''}
                    {agentic && span.total.cost !== undefined ? <>{' '}<span className="text-content-muted">· {formatTraceCost(span.total.cost, currency, locale)}</span></> : null}
                  </>
                )}
                {/* The row takes its name from its text, because the width decides whether the marks are in it. */}
                <span className="sr-only">
                  , {unseen(span, messages)}
                  {!agentic && span.total.cost !== undefined ? `, ${messages.costs({ cost: formatTraceCost(span.total.cost, currency, locale) })}` : null}
                  {marks.length ? <span className={styles.unmarked()}>, {marks.join(', ')}</span> : null}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
