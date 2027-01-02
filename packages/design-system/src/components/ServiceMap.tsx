'use client';

import { flushSync } from 'react-dom';
import { useCallback, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type RefAttributes } from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { useRovingFocus } from '../hooks/useRovingFocus';
import { cn, recipe } from '../lib/recipe';
import {
  formatServiceCount,
  formatServiceErrorRate,
  layoutServiceGraph,
  serviceEdgeMidpoint,
  serviceEdgePath,
  serviceGraph,
  type ServiceEdge,
  type ServiceGraph,
  type ServiceGraphLayoutNode,
  type ServiceNode,
  type ServiceNodeKind,
} from '../lib/serviceGraph';
import { formatTraceDuration, type TraceSpanInput } from '../lib/trace';
import { serviceMap as serviceMapMessages } from '../messages/en/observability';
import type { Labels, MessagesOf } from '../messages/messages';
import type { ShortCount } from '../messages/noun';
import { useMessages } from './LocaleProvider';
import { DIMMED } from '../constants/drawing';

/** Geometry in SVG user units. The SVG scales uniformly, so these are proportions. */
const NODE_WIDTH = 200;
const NODE_HEIGHT = 70;
const COLUMN_GAP = 160;
const ROW_GAP = 28;
const PAD = 16;
/** Edge label: 13-unit Barlow, so a character is about 6.6 units wide. */
const LABEL_CHAR = 6.6;
const LABEL_HEIGHT = 17;

const serviceMap = recipe({
  slots: {
    root: '@container min-w-0 max-w-full [contain-intrinsic-inline-size:48rem] type-data text-content-primary',
    layout: 'flex min-w-0 flex-col gap-3 @3xl:flex-row @3xl:items-start',
    // The whole map is drawn to fit, so its text is the size of the map's and not of the page's.
    canvas: 'block h-auto w-full min-w-0 flex-1 overflow-visible [--ds-text-boost:0rem] [&_text]:[unicode-bidi:plaintext]',
    node: 'cursor-pointer',
    name: 'fill-content-primary type-label',
    kind: 'fill-content-muted type-note',
    stats: 'fill-content-secondary type-note tabular-nums',
    latency: 'fill-content-muted type-note tabular-nums',
    label: 'fill-content-secondary type-note tabular-nums',
    details: 'flex w-full shrink-0 flex-col gap-3 border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base p-3 @3xl:w-72',
    heading: 'flex items-baseline justify-between gap-2 type-strong',
    stat: 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 type-note',
    term: 'text-content-muted',
    value: 'text-right tabular-nums',
    group: 'flex flex-col gap-1 type-note tabular-nums',
    groupTitle: 'type-group text-content-muted',
    link: 'flex w-full cursor-pointer items-baseline justify-between gap-2 border border-edge-subtle bg-surface-base px-2 py-1 text-left hover:border-edge-strong hover:bg-surface-raised',
    clear: 'cursor-pointer self-start border border-edge-default px-2 py-1 type-note hover:bg-surface-raised',
    empty: 'text-content-muted',
  },
  variants: {
    danger: { true: { value: 'text-intent-danger' } },
  },
});

type ServiceMapMessages = MessagesOf<'serviceMap'>;

/** A count for a message: as it is, which chooses the plural, and as it is drawn. */
const short = (count: number): ShortCount => ({ count, written: formatServiceCount(count) });

function rate(errors: number, total: number): number {
  return total > 0 ? errors / total : 0;
}

/** Thicker for more traffic, by order of magnitude: 1–9, 10–99, 100–999, 1k+. */
function edgeWeight(calls: number): number {
  return 1.5 + Math.min(3, Math.max(0, Math.floor(Math.log10(Math.max(1, calls)))));
}

/** `1.2k calls · 2% err`. */
function edgeLabel(edge: ServiceEdge, messages: ServiceMapMessages): string {
  return messages.edge({ calls: short(edge.calls), rate: formatServiceErrorRate(edge.errors, edge.calls) });
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, Math.max(1, max - 1))}…`;
}

/** What a screen reader hears for one node: what its box shows, in its order, then what it does not. */
function describeNode(node: ServiceNode, inbound: number, outbound: number, overThreshold: boolean, messages: ServiceMapMessages): string {
  const kind: ServiceNodeKind = node.kind ?? 'service';
  return messages.node({
    name: node.id,
    kindShort: messages.kindShort({ kind }),
    kind: messages.kind({ kind }),
    requests: short(node.requests),
    errors: short(node.errors),
    errorRate: formatServiceErrorRate(node.errors, node.requests),
    average: formatTraceDuration(node.avgDuration),
    p95: node.p95Duration === undefined ? undefined : formatTraceDuration(node.p95Duration),
    overThreshold,
    calledBy: short(inbound),
    calls: short(outbound),
  });
}

interface Box { x: number; y: number; width: number; height: number }
function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export interface ServiceMapProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** The graph to draw. Takes precedence over `spans`. */
  graph?: ServiceGraph;
  /**
   * Spans folded into a graph with `serviceGraph`: one flat list (ids unique
   * across it), or a list of traces whose ids may repeat. Ignored when `graph`
   * is given.
   */
  spans?: readonly TraceSpanInput[] | readonly (readonly TraceSpanInput[])[];
  /** The selected service id. Controlled when defined; `null` selects nothing. */
  selectedId?: string | null;
  /** The service selected on mount when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called with the id a click, Enter or Space selects, or `null` when Escape clears it. */
  onSelectedChange?: (id: string | null) => void;
  /**
   * Error rate (0–1) above which a service is flagged: outlined in the danger
   * role and badged. Default `0.05`.
   */
  errorThreshold?: number;
  /** Accessible name for the map. Default: the `title` message, `Service map`. */
  title?: string;
  /**
   * Height of the drawing, as an SVG length (`320`, `"20rem"`). The graph is
   * fitted inside it without stretching. Default: as tall as its width implies.
   */
  height?: number | string;
  /**
   * When edge labels (`1.2k calls · 2% err`) show. `auto` (default) shows every
   * label that fits without overlapping a node or another label, and the rest
   * on hover or when an end is focused or selected; `interactive` shows them
   * only then; `always` shows all of them.
   */
  edgeLabels?: 'auto' | 'always' | 'interactive';
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'serviceMap'>;
}

/**
 * A service dependency map: one box per service, one arrow per caller →
 * callee pair, laid out in layers from the services nothing calls.
 *
 * Feed it a `graph`, or `spans` from any number of traces and it folds them
 * with `serviceGraph`. Boxes carry request count and error rate; a service
 * over `errorThreshold` is outlined and badged in the danger role, and an
 * edge that carried errors is drawn in it. Selecting a service dims all but
 * its neighbourhood and opens a details panel whose inbound and outbound
 * calls are buttons to the neighbour.
 *
 * The boxes are a roving tab stop in layer order — Left and Right cross
 * layers, Up and Down move within one, Enter or Space selects, Escape clears —
 * hand-rolled per the one-interaction-library rule. Everything is placed with
 * SVG attributes, so no inline style.
 */
export function ServiceMap(
  {
    ref,
    graph: graphProp,
    spans,
    selectedId: selectedProp,
    defaultSelectedId = null,
    onSelectedChange,
    errorThreshold = 0.05,
    title,
    height,
    edgeLabels = 'auto',
    labels,
    className,
    ...props
  }: ServiceMapProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('serviceMap', serviceMapMessages, labels);
  const graph = useMemo(() => graphProp ?? serviceGraph(spans ?? []), [graphProp, spans]);
  const layout = useMemo(
    () => layoutServiceGraph(graph, { nodeWidth: NODE_WIDTH, nodeHeight: NODE_HEIGHT, columnGap: COLUMN_GAP, rowGap: ROW_GAP }),
    [graph],
  );
  const nodeById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph]);
  const placedById = useMemo(() => new Map(layout.nodes.map((node) => [node.id, node])), [layout]);
  const edgeByKey = useMemo(() => new Map(graph.edges.map((edge) => [`${edge.from}\u0000${edge.to}`, edge])), [graph]);
  const inboundOf = useCallback((id: string) => graph.edges.filter((edge) => edge.to === id && edge.from !== id), [graph]);
  const outboundOf = useCallback((id: string) => graph.edges.filter((edge) => edge.from === id && edge.to !== id), [graph]);
  const over = useCallback((node: ServiceNode) => rate(node.errors, node.requests) > errorThreshold, [errorThreshold]);

  const [selectedRaw, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId, onSelectedChange);
  const selectedId = selectedRaw !== null && placedById.has(selectedRaw) ? selectedRaw : null;
  const neighbourhood = useMemo(() => {
    if (!selectedId) return null;
    const ids = new Set([selectedId]);
    for (const edge of graph.edges) {
      if (edge.from === selectedId) ids.add(edge.to);
      if (edge.to === selectedId) ids.add(edge.from);
    }
    return ids;
  }, [graph, selectedId]);

  // Roving tabindex over the boxes, in layer order.
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const { tabStop, moveTo, itemProps } = useRovingFocus<SVGGElement>((activeId) => activeId !== null && placedById.has(activeId) ? activeId : (selectedId ?? layout.nodes[0]?.id ?? null));

  const layerNodes = useMemo(() => {
    const layers: ServiceGraphLayoutNode[][] = Array.from({ length: layout.layers }, () => []);
    for (const node of layout.nodes) layers[node.layer]!.push(node);
    return layers;
  }, [layout]);
  const nearestIn = (layer: number, y: number) => {
    const candidates = layerNodes[layer];
    if (!candidates?.length) return undefined;
    return candidates.reduce((best, node) => (Math.abs(node.y - y) < Math.abs(best.y - y) ? node : best)).id;
  };

  const onKeyDown = (event: KeyboardEvent<SVGGElement>, node: ServiceGraphLayoutNode) => {
    switch (event.key) {
      case 'ArrowRight': moveTo(nearestIn(node.layer + 1, node.y)); break;
      case 'ArrowLeft': moveTo(nearestIn(node.layer - 1, node.y)); break;
      case 'ArrowDown': moveTo(layerNodes[node.layer]?.[node.index + 1]?.id); break;
      case 'ArrowUp': moveTo(layerNodes[node.layer]?.[node.index - 1]?.id); break;
      case 'Home': moveTo(layout.nodes[0]?.id); break;
      case 'End': moveTo(layout.nodes[layout.nodes.length - 1]?.id); break;
      case 'Enter':
      case ' ':
        setSelectedId(node.id);
        break;
      case 'Escape':
        if (selectedId === null) return;
        setSelectedId(null);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  // Labels that fit: greedily, in edge order, clear of every box and of each other.
  const fitting = useMemo(() => {
    const fits = new Set<string>();
    const taken: Box[] = layout.nodes.map((node) => ({ x: node.x, y: node.y, width: NODE_WIDTH, height: NODE_HEIGHT }));
    for (const placed of layout.edges) {
      const edge = edgeByKey.get(`${placed.from}\u0000${placed.to}`);
      if (!edge) continue;
      const mid = serviceEdgeMidpoint(placed);
      const width = edgeLabel(edge, messages).length * LABEL_CHAR + 8;
      const box = { x: mid.x - width / 2, y: mid.y - LABEL_HEIGHT / 2, width, height: LABEL_HEIGHT };
      if (taken.some((other) => overlaps(box, other))) continue;
      taken.push(box);
      fits.add(`${placed.from}\u0000${placed.to}`);
    }
    return fits;
  }, [layout, edgeByKey, messages]);

  const detailsRef = useRef<HTMLElement>(null);
  /** From the details to a neighbour's. The button that was pressed is about to go, and focus would go with it. */
  const walk = (id: string) => {
    flushSync(() => setSelectedId(id));
    detailsRef.current?.focus();
  };

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const summaryId = `${uid}-summary`;
  const styles = serviceMap();

  if (!layout.nodes.length) {
    return (
      <div ref={ref} data-slot="service-map" {...props} dir="ltr" className={styles.root({ className })}>
        <p dir="auto" className={styles.empty()}>{messages.empty}</p>
      </div>
    );
  }

  const hasBack = layout.edges.some((edge) => edge.back);
  const viewWidth = layout.width + PAD * 2;
  const viewHeight = layout.height + PAD * 2 + (hasBack ? ROW_GAP : 0);
  const flagged = graph.nodes.filter(over);
  const thresholdText = `${Number((errorThreshold * 100).toFixed(2))}%`;
  const summary = [
    messages.summaryCounts({ services: short(graph.nodes.length), connections: short(layout.edges.length) }),
    flagged.length
      ? messages.summaryFlagged({ flagged: short(flagged.length), threshold: thresholdText, names: flagged.map((node) => node.id) })
      : messages.summaryNoneFlagged({ threshold: thresholdText }),
  ].join(' ');

  const selected = selectedId ? nodeById.get(selectedId) : undefined;
  const nameChars = Math.floor((NODE_WIDTH - 20 - 40) / 7.8);

  const edgeLink = (edge: ServiceEdge, neighbour: string, arrow: string) => (
    <li key={`${edge.from}-${edge.to}`}>
      <button type="button" data-slot="service-map-details-link" className={styles.link()} onClick={() => walk(neighbour)}>
        <span className="truncate">{arrow} <bdi>{neighbour}</bdi></span>
        <span dir="auto" className={cn('shrink-0 tabular-nums', edge.errors > 0 ? 'text-intent-danger' : 'text-content-secondary')}>{edgeLabel(edge, messages)}</span>
      </button>
    </li>
  );

  return (
    <div ref={ref} data-slot="service-map" {...props} dir="ltr" className={styles.root({ className })}>
      <p id={summaryId} className="sr-only">{summary}</p>
      <div className={styles.layout()}>
        <svg
          data-slot="service-map-canvas"
          role="group"
          aria-label={title ?? messages.title}
          aria-describedby={summaryId}
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          width="100%"
          height={height}
          preserveAspectRatio="xMidYMid meet"
          className={styles.canvas()}
        >
          <defs>
            <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={9} markerHeight={9} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-edge-default" />
            </marker>
            <marker id={`${uid}-arrow-danger`} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={9} markerHeight={9} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-intent-danger" />
            </marker>
            <marker id={`${uid}-arrow-active`} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={9} markerHeight={9} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-accent-primary" />
            </marker>
          </defs>
          <g transform={`translate(${PAD} ${PAD})`}>
            <g data-part="edges">
              {layout.edges.map((placed) => {
                const key = `${placed.from}\u0000${placed.to}`;
                const edge = edgeByKey.get(key);
                if (!edge) return null;
                const failing = edge.errors > 0;
                const touchesSelected = selectedId !== null && (placed.from === selectedId || placed.to === selectedId);
                const active = touchesSelected && !failing;
                const d = serviceEdgePath(placed);
                return (
                  <g
                    key={key}
                    data-slot="service-map-edge"
                    data-from={placed.from}
                    data-to={placed.to}
                    data-error={failing || undefined}
                    opacity={selectedId !== null && !touchesSelected ? DIMMED : undefined}
                    onMouseEnter={() => setHoveredEdge(key)}
                    onMouseLeave={() => setHoveredEdge((current) => (current === key ? null : current))}
                  >
                    <path d={d} fill="none" className="stroke-transparent" strokeWidth={12} />
                    <path
                      d={d}
                      fill="none"
                      strokeWidth={edgeWeight(edge.calls)}
                      markerEnd={`url(#${uid}-arrow${failing ? '-danger' : active ? '-active' : ''})`}
                      className={failing ? 'stroke-intent-danger' : active ? 'stroke-accent-primary' : 'stroke-edge-default'}
                    />
                  </g>
                );
              })}
            </g>
            <g data-part="nodes">
              {layout.nodes.map((placed) => {
                const node = nodeById.get(placed.id)!;
                const kind = node.kind ?? 'service';
                const flaggedNode = over(node);
                const isSelected = placed.id === selectedId;
                const dimmed = neighbourhood !== null && !neighbourhood.has(placed.id);
                const inbound = inboundOf(placed.id).length;
                const outbound = outboundOf(placed.id).length;
                const roving = itemProps(placed.id);
                return (
                  <g
                    key={placed.id}
                    {...roving}
                    tabIndex={placed.id === tabStop ? 0 : -1}
                    data-slot="service-map-node"
                    data-service={placed.id}
                    data-kind={kind}
                    data-over-threshold={flaggedNode || undefined}
                    data-selected={isSelected || undefined}
                    role="button"
                    aria-pressed={isSelected}
                    aria-label={describeNode(node, inbound, outbound, flaggedNode, messages)}
                    transform={`translate(${placed.x} ${placed.y})`}
                    opacity={dimmed ? DIMMED : undefined}
                    className={styles.node()}
                    onFocus={(event) => { roving.onFocus(event); setFocusedId(placed.id); }}
                    onBlur={(event) => { roving.onBlur(event); setFocusedId((current) => (current === placed.id ? null : current)); }}
                    onClick={() => setSelectedId(placed.id)}
                    onKeyDown={(event) => onKeyDown(event, placed)}
                  >
                    {/* The tooltip. SVG never draws a title; hidden says so to what reads the box's text. */}
                    <title className="hidden">{placed.id}</title>
                    {focusedId === placed.id ? (
                      <rect data-part="focus-ring" x={-5} y={-5} width={NODE_WIDTH + 10} height={NODE_HEIGHT + 10} rx={6} fill="none" strokeWidth={2} className="stroke-accent-primary" />
                    ) : null}
                    <rect
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={4}
                      strokeWidth={isSelected ? 3 : 2}
                      className={cn('fill-surface-raised', isSelected ? 'stroke-accent-primary' : flaggedNode ? 'stroke-intent-danger' : 'stroke-edge-strong')}
                    />
                    <text x={10} y={22} className={styles.name()}>{truncate(placed.id, nameChars)}</text>{' '}
                    <text x={NODE_WIDTH - 10} y={21} textAnchor="end" className={styles.kind()}>{messages.kindShort({ kind })}</text>{' '}
                    <text x={10} y={42} className={styles.stats()}>
                      {messages.requestCountShort(short(node.requests))} · <tspan className={flaggedNode ? 'fill-intent-danger' : undefined}>{messages.errorsShort({ rate: formatServiceErrorRate(node.errors, node.requests) })}</tspan>
                    </text>{' '}
                    <text x={10} y={60} className={styles.latency()}>
                      {messages.latency({ average: formatTraceDuration(node.avgDuration), p95: node.p95Duration === undefined ? undefined : formatTraceDuration(node.p95Duration) })}
                    </text>
                    {flaggedNode ? (
                      <g data-part="danger-badge" transform={`translate(${NODE_WIDTH} 0)`}>
                        <circle r={9} className="fill-intent-danger" />
                        <text y={4} textAnchor="middle" className="fill-content-inverse type-label">!</text>
                      </g>
                    ) : null}
                  </g>
                );
              })}
            </g>
            <g data-part="edge-labels" aria-hidden="true">
              {layout.edges.map((placed) => {
                const key = `${placed.from}\u0000${placed.to}`;
                const edge = edgeByKey.get(key);
                if (!edge) return null;
                const touches = (id: string | null) => id !== null && (placed.from === id || placed.to === id);
                const shown = edgeLabels === 'always'
                  || (edgeLabels === 'auto' && fitting.has(key))
                  || hoveredEdge === key
                  || touches(focusedId)
                  || touches(selectedId);
                if (!shown) return null;
                const text = edgeLabel(edge, messages);
                const mid = serviceEdgeMidpoint(placed);
                const width = text.length * LABEL_CHAR + 8;
                return (
                  <g key={key} data-slot="service-map-edge-label" transform={`translate(${mid.x} ${mid.y})`} opacity={selectedId !== null && !touches(selectedId) ? DIMMED : undefined}>
                    <rect x={-width / 2} y={-LABEL_HEIGHT / 2} width={width} height={LABEL_HEIGHT} rx={2} className="fill-surface-base" />
                    <text y={4.5} textAnchor="middle" className={cn(styles.label(), edge.errors > 0 && 'fill-intent-danger')}>{text}</text>
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
        {selected ? (
          <section ref={detailsRef} tabIndex={-1} data-slot="service-map-details" aria-label={messages.details({ name: selected.id })} className={styles.details()}>
            <div className={styles.heading()}>
              <span className="truncate"><bdi>{selected.id}</bdi></span>
              <span className="shrink-0 type-note text-content-muted"><bdi>{messages.kind({ kind: selected.kind ?? 'service' })}</bdi></span>
            </div>
            <dl className={styles.stat()}>
              <dt className={styles.term()}><bdi>{messages.requests}</bdi></dt>
              <dd className={styles.value()}>{formatServiceCount(selected.requests)}</dd>
              <dt className={styles.term()}><bdi>{messages.errors}</bdi></dt>
              <dd className={styles.value({ danger: selected.errors > 0 })}>{formatServiceCount(selected.errors)}</dd>
              <dt className={styles.term()}><bdi>{messages.errorRate}</bdi></dt>
              <dd className={styles.value({ danger: over(selected) })}>{formatServiceErrorRate(selected.errors, selected.requests)}</dd>
              <dt className={styles.term()}><bdi>{messages.averageLatency}</bdi></dt>
              <dd className={styles.value()}>{formatTraceDuration(selected.avgDuration)}</dd>
              <dt className={styles.term()}><bdi>{messages.p95Latency}</bdi></dt>
              <dd className={styles.value()}>{selected.p95Duration !== undefined ? formatTraceDuration(selected.p95Duration) : '—'}</dd>
            </dl>
            <div className={styles.group()}>
              <span className={styles.groupTitle()}><bdi>{messages.inbound}</bdi></span>
              {inboundOf(selected.id).length ? <ul className="flex flex-col gap-1">{inboundOf(selected.id).map((edge) => edgeLink(edge, edge.from, '←'))}</ul> : <span dir="auto" className="text-content-muted">{messages.noInbound}</span>}
            </div>
            <div className={styles.group()}>
              <span className={styles.groupTitle()}><bdi>{messages.outbound}</bdi></span>
              {outboundOf(selected.id).length ? <ul className="flex flex-col gap-1">{outboundOf(selected.id).map((edge) => edgeLink(edge, edge.to, '→'))}</ul> : <span dir="auto" className="text-content-muted">{messages.noOutbound}</span>}
            </div>
            <button type="button" className={styles.clear()} onClick={() => { moveTo(selected.id, (node) => node.focus()); setSelectedId(null); }}><bdi>{messages.clear}</bdi></button>
          </section>
        ) : null}
      </div>
    </div>
  );
}
