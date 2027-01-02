'use client';

import { scaleLinear } from '@visx/scale';
import { useId, useMemo, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type RefAttributes , forwardRef, useCallback} from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { useMeasuredWidth } from '../hooks/useMeasuredWidth';
import { useTextWidth } from '../hooks/useTextWidth';
import { axisNumbers, fitTicks, HALO, placeNames, widest } from '../lib/chartText';
import { intensityThresholds } from '../lib/latency';
import { cn, recipe } from '../lib/recipe';
import { ShadeKey } from '../lib/ShadeKey';
import { SHADE_FILLS, shadeOf } from '../lib/shades';
import { HEAP, heaps, type Square } from '../lib/squares';
import { acrossTrend, trendOf } from '../lib/trend';
import { scatterChart as scatterChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import type { Noun } from '../messages/noun';
import { formatNumber } from '../lib/format';
import { Isolated } from '../lib/readout';
import { useLocale, useMessages } from './LocaleProvider';

/** Width used before (or without) a measurement: jsdom, a server render. */
const FALLBACK_WIDTH = 640;
/** The least there is around the plot. Long numbers on an axis take more at its sides. */
const MARGIN = { top: 26, right: 20, bottom: 42, left: 52 };
const POINT = 8;
/** How near the pointer has to be to a point, in pixels. */
const REACH = 20;
/** The side of a square that stands for several points. */
const SIDE = 12;
/** A point beside such squares, where it must not look like more than one of them. */
const LONE = 5;

const scatterChart = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1 type-note tabular-nums text-content-primary',
    frame: 'w-full min-w-0',
    chart: 'block max-w-full cursor-crosshair overflow-visible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    footer: 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1',
    readout: 'm-0 min-h-[1.5em] text-content-secondary',
    trend: 'm-0 flex items-center gap-2 text-content-secondary',
    empty: 'm-0 border border-dashed border-edge-default px-3 py-6 text-center text-content-muted',
  },
});

/** One thing, measured two ways. */
export interface ScatterPoint {
  id: string;
  /** Default: the id. */
  label?: string;
  x: number;
  y: number;
}

export interface ScatterChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What to draw, in any order. One with a value that is not a finite number is left out. */
  points: readonly ScatterPoint[];
  /** What the horizontal axis measures. A word or two, because it is also read out with each value. */
  xLabel: string;
  /** What the vertical axis measures. */
  yLabel: string;
  /** The ids of points whose names are always written. Name only the few that matter. */
  named?: readonly string[];
  /**
   * Draws points that lie in a heap as one square, the stronger the more there are, and leaves those on their own as
   * they are. Use it from a few hundred points, when they cover each other. Default false.
   */
  grouped?: boolean;
  /**
   * Draws the line that most points are near, and says which way it goes. A few points far from the rest hardly move it.
   * Where there is no clear direction it says so and draws no line. Default false.
   */
  trend?: boolean;
  /** The id of the selected point, or `null` for none. Pass it to control the selection. */
  selectedId?: string | null;
  /** The id selected at first, for uncontrolled use. */
  defaultSelectedId?: string | null;
  /** Called with the id that a click, Enter or Space selects, or `null` when Escape clears it. */
  onSelectedChange?: (id: string | null) => void;
  /** What a point is: one and several, or a form for each plural category of your language. Default: `['point', 'points']`. */
  noun?: Noun;
  /** Format a horizontal value. Default: in full where a point is read out, and as `5M` on the axis. */
  formatX?: (value: number) => string;
  /** Format a vertical value. Default: in full where a point is read out, and as `5M` on the axis. */
  formatY?: (value: number) => string;
  /** Height of the chart in pixels. Default 280. */
  height?: number;
  /** The chart's accessible name. Default: the `title` message, the two axes, such as `Commits by Lines`. */
  title?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'scatterChart'>;
}

/** A value under one keeps three digits that say something, or a small one would read as 0. */
const SMALL = { maximumSignificantDigits: 3 };
const format = (value: number, locale?: string) => formatNumber(value, locale, Math.abs(value) < 1 ? SMALL : undefined);

/** A point's square, larger for one that stands out. */
const square = (cx: number, cy: number, large: boolean, small = false) => {
  const size = large ? POINT + 3 : small ? LONE : POINT;
  return { x: cx - size / 2, y: cy - size / 2, width: size, height: size };
};

/** What is drawn: a point, or a square that stands for several. */
interface Mark {
  id: string;
  /** The middle of it. */
  cx: number;
  cy: number;
  /** As it is read out. */
  said: string;
  point?: ScatterPoint;
  heap?: Square;
}
/** As exactly as a side of a square says anything: 96 to 101, and not 96.38 to 101.2. */
const roundTo = (value: number, side: number) => {
  const step = 10 ** Math.floor(Math.log10(side / 4));
  // The smallest numbers there are have no step between them.
  return step > 0 ? Number((Math.round(value / step) * step).toPrecision(12)) : value;
};

/** From zero to the values, or past zero to the ones on its other side. */
const extent = (values: readonly number[]): [number, number] => {
  let low = 0;
  let high = 0;
  for (const value of values) { if (value < low) low = value; if (value > high) high = value; }
  return [low, high === low ? low + 1 : high];
};

/**
 * Things measured two ways, one on each axis, to find the ones that are high on both.
 *
 * For code, size against how often a file changes shows where work gets hard: the files at the top
 * right are both long and always being edited. Both axes start at zero, so distance means what it
 * looks like.
 *
 * The points are one tab stop. Left and Right go through them from left to right, Home and End go
 * to the ends, Enter or Space selects and Escape clears. The point under the pointer or the
 * keyboard is read out below the chart, because names on every point would cover each other.
 *
 * With `trend`, a line shows whether the two go together. That does not say that one is the reason for the other.
 *
 * With `grouped`, a heap of points is one square. It is read out with how many it has, and cannot be selected.
 *
 * For one measure use `BarChart`, and for one over time `TimeSeriesChart`.
 *
 * @example
 * ```tsx
 * <ScatterChart
 *   xLabel="Lines"
 *   yLabel="Commits"
 *   noun={['file', 'files']}
 *   points={[{ id: 'cart.ts', x: 420, y: 11 }, { id: 'order.ts', x: 90, y: 2 }]}
 *   named={['cart.ts']}
 * />
 * ```
 */
export function ScatterChart(
  {
    ref,
    points: given,
    xLabel,
    yLabel,
    named = [],
    grouped = false,
    trend = false,
    selectedId: selectedProp,
    defaultSelectedId = null,
    onSelectedChange,
    noun,
    formatX: givenFormatX,
    formatY: givenFormatY,
    height: outerHeight = 280,
    title: titleProp,
    labels,
    className,
    ...props
  }: ScatterChartProps & RefAttributes<HTMLDivElement>,
) {
  const id = useId();
  const messages = useMessages('scatterChart', scatterChartMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const written = useCallback((value: number) => format(value, locale), [locale]);
  const formatX = givenFormatX ?? written;
  const formatY = givenFormatY ?? written;
  const title = titleProp ?? messages.title({ yLabel, xLabel });
  const styles = scatterChart();
  const zoom = useChartZoom();
  const [measureRef, measured] = useMeasuredWidth(FALLBACK_WIDTH);
  const width = Math.floor(measured / zoom);
  const height = outerHeight / zoom;
  const [selectedId, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId, onSelectedChange);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  // The keyboard goes on from the selected point, whoever selected it.
  const [followed, setFollowed] = useState(selectedId);
  if (selectedId !== followed) {
    setFollowed(selectedId);
    if (selectedId !== null) setActiveId(selectedId);
  }

  // The order the keyboard goes in.
  const points = useMemo(
    () => given.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y)).sort((a, b) => a.x - b.x || a.y - b.y),
    [given],
  );
  const domains = useMemo(() => ({ x: extent(points.map((point) => point.x)), y: extent(points.map((point) => point.y)) }), [points]);
  const innerHeight = Math.max(10, height - MARGIN.top - MARGIN.bottom);
  const { x, y, xTicks, yTicks, left, innerWidth } = useMemo(() => {
    const fit = (domain: [number, number], along: 'x' | 'y', length: number, write: ((value: number) => string) | undefined) => {
      const fitted = fitTicks(measure, () => scaleLinear<number>({ domain, range: along === 'x' ? [0, length] : [length, 0] }), (ticks) => write ?? axisNumbers(ticks, locale), along, length);
      const ticks = fitted.ticks.map((value) => ({ value, label: fitted.write(value) }));
      return { scale: fitted.scale, ticks, widest: widest(measure, ticks.map((tick) => tick.label)) };
    };
    const up = fit(domains.y, 'y', innerHeight, givenFormatY);
    const leftSide = Math.max(MARGIN.left, up.widest + 12);
    const inner = (right: number) => Math.max(10, width - leftSide - right);
    // The last number is centred on the plot's edge, and needs half of itself past it. Giving it that can change the numbers.
    let right = MARGIN.right;
    let across = fit(domains.x, 'x', inner(right), givenFormatX);
    while (across.widest / 2 > right) {
      right = across.widest / 2;
      across = fit(domains.x, 'x', inner(right), givenFormatX);
    }
    return { x: across.scale, y: up.scale, xTicks: across.ticks, yTicks: up.ticks, left: leftSide, innerWidth: inner(right) };
  }, [domains, width, innerHeight, givenFormatX, givenFormatY, measure, locale]);

  const direction = useMemo(() => (trend ? trendOf(points) : undefined), [trend, points]);
  const ends = direction && acrossTrend(direction, [points[0]!.x, points[points.length - 1]!.x], y.domain() as [number, number]);
  const line = ends && { x1: x(ends[0].x), y1: y(ends[0].y), x2: x(ends[1].x), y2: y(ends[1].y) };
  const direct = trend ? messages.trend({ xLabel, yLabel, way: direction ? (direction.slope > 0 ? 'up' : 'down') : 'none' }) : undefined;

  const describe = (point: ScatterPoint) => messages.point({ name: point.label ?? point.id, xLabel, x: formatX(point.x), yLabel, y: formatY(point.y) });
  const selected = points.find((point) => point.id === selectedId);
  const namedKey = JSON.stringify(named);
  const nounKey = JSON.stringify(noun);
  // In the order the keyboard goes in.
  const marks = useMemo((): Mark[] => {
    const markOf = (point: ScatterPoint): Mark => ({ id: point.id, cx: x(point.x), cy: y(point.y), said: describe(point), point });
    if (!grouped) return points.map(markOf);
    const { squares, alone } = heaps(points.map((point) => ({ x: x(point.x), y: innerHeight - y(point.y) })), SIDE);
    // One that matters is drawn over its square as well.
    const kept = new Set<string | null>([...(JSON.parse(namedKey) as string[]), selectedId]);
    const [wide, tall] = [Math.abs(x.invert(SIDE) - x.invert(0)), Math.abs(y.invert(SIDE) - y.invert(0))];
    return [
      ...squares.map(({ members, ...at }): Mark => {
        // They are cut from the corner where the axes meet, so none is over an axis.
        const heap = { x: at.x, y: innerHeight - at.y - SIDE, members };
        const across = [heap.x, heap.x + SIDE].map((at) => formatX(roundTo(x.invert(at), wide))) as [string, string];
        const up = [heap.y + SIDE, heap.y].map((at) => formatY(roundTo(y.invert(at), tall))) as [string, string];
        return { id: `${id} ${heap.x} ${heap.y}`, cx: heap.x + SIDE / 2, cy: heap.y + SIDE / 2, heap, said: messages.square({ count: messages.count({ count: heap.members.length, noun }), xLabel, x: across, yLabel, y: up }) };
      }),
      ...[...new Set([...alone, ...squares.flatMap((heap) => heap.members.filter((i) => kept.has(points[i]!.id)))])].map((i) => markOf(points[i]!)),
    ].sort((a, b) => a.cx - b.cx || a.cy - b.cy);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `describe` is made from the last ones, and `noun` is read by its words
  }, [id, points, grouped, namedKey, grouped ? selectedId : null, x, y, innerHeight, nounKey, xLabel, yLabel, formatX, formatY, messages]);
  // The lightest shade would be fainter than one point.
  const starts = useMemo(() => [...new Set(intensityThresholds(marks.flatMap(({ heap }) => heap?.members.length ?? []), 3).map((start) => Math.max(HEAP, start)))], [marks]);
  // Kept while the pointer moves, because there can be thousands. The one it is at is drawn over them.
  const drawn = useMemo(
    () => marks
      .map((mark, index) => ({ mark, index }))
      // Painted last, so nothing covers the one that matters.
      .sort((a, b) => Number(b.mark.heap !== undefined) - Number(a.mark.heap !== undefined) || Number(a.mark.point !== undefined && a.mark.point === selected) - Number(b.mark.point !== undefined && b.mark.point === selected))
      .map(({ mark: { id: key, cx, cy, said, point, heap }, index }) => {
        const chosen = point !== undefined && point === selected;
        const named = { id: `${id}-p${index}`, role: 'gridcell', 'aria-label': said, 'aria-selected': chosen };
        return heap ? (
          <rect key={key} {...named} data-count={heap.members.length} x={heap.x} y={heap.y} width={SIDE - 1} height={SIDE - 1} className={SHADE_FILLS[shadeOf(heap.members.length, starts)]} />
        ) : (
          // Seen through, so that several in one place are darker than one.
          <rect key={key} {...named} data-id={key} {...square(cx, cy, chosen, grouped)} fillOpacity={chosen ? 1 : 0.55} className={chosen ? 'fill-accent-primary' : 'fill-content-secondary'} />
        );
      }),
    [marks, selected, id, starts, grouped],
  );

  if (!points.length) {
    return (
      <div ref={ref} data-slot="scatter-chart" data-empty="" {...props} dir="ltr" className={styles.root({ className })}>
        <p dir="auto" className={styles.empty()}>{messages.empty({ noun })}</p>
      </div>
    );
  }

  const find = (markId: string | null) => marks.find((mark) => mark.id === markId);
  const chosen = find(selectedId);
  // A point that is no longer drawn by itself is in a square.
  const active = find(activeId) ?? marks.find(({ heap }) => heap?.members.some((i) => points[i]!.id === activeId)) ?? chosen ?? marks[marks.length - 1]!;
  const shown = find(hoverId) ?? (focused ? active : chosen);
  const many = messages.count({ count: points.length, noun });

  const nearest = (event: MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = box.width > 0 ? width / box.width : 1;
    const px = (event.clientX - box.left) * ratio - left;
    const py = (event.clientY - box.top) * ratio - MARGIN.top;
    let best: Mark | undefined;
    let least = REACH;
    for (const mark of marks) {
      const away = Math.hypot(mark.cx - px, mark.cy - py);
      if (away <= least) { best = mark; least = away; }
    }
    return best;
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const index = marks.indexOf(active);
    const go = (to: number) => { setHoverId(null); setActiveId(marks[Math.max(0, Math.min(marks.length - 1, to))]!.id); };
    switch (event.key) {
      case 'ArrowRight': go(index + 1); break;
      case 'ArrowLeft': go(index - 1); break;
      case 'Home': go(0); break;
      case 'End': go(marks.length - 1); break;
      case 'Enter':
      case ' ': if (active.point) setSelectedId(active.id); break;
      case 'Escape':
        if (!selected) return;
        // The keyboard stays where it is.
        setActiveId(active.id);
        setSelectedId(null);
        break;
      default: return;
    }
    event.preventDefault();
  };

  // The selected one first, then in the order they were given.
  const labelled = [selected, ...named.map((name) => points.find((point) => point.id === name))].filter((point, i, all): point is ScatterPoint => point !== undefined && all.indexOf(point) === i);
  // Names keep off the line as they do off the points.
  const onLine = line ? Array.from({ length: 101 }, (_, i) => ({ x: line.x1 + ((line.x2 - line.x1) * i) / 100, y: line.y1 + ((line.y2 - line.y1) * i) / 100 })) : [];
  const spots = placeNames(measure, labelled.map((point) => ({ text: point.label ?? point.id, x: x(point.x), y: y(point.y) })), [...marks.map(({ cx, cy }) => ({ x: cx, y: cy })), ...onLine], innerWidth, innerHeight);

  return (
    <div ref={ref} data-slot="scatter-chart" {...props} dir="ltr" className={styles.root({ className })}>
      <p id={`${id}-summary`} className="sr-only">{messages.summary({ count: many, xLabel, yLabel, selected: selected ? describe(selected) : undefined, trend: direct })}</p>
      <div ref={measureRef} className={styles.frame()}>
        <svg
          role="grid"
          tabIndex={0}
          aria-label={title}
          aria-describedby={`${id}-summary`}
          aria-activedescendant={focused ? `${id}-p${marks.indexOf(active)}` : undefined}
          {...chartFrame(zoom, width, height)}
          className={styles.chart({ class: CHART_TEXT })}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onMouseMove={(event) => setHoverId(nearest(event)?.id ?? null)}
          onMouseLeave={() => setHoverId(null)}
          onClick={(event) => {
            const mark = nearest(event);
            if (!mark) return;
            setActiveId(mark.id);
            if (mark.point) setSelectedId(mark.id);
          }}
        >
          <g aria-hidden="true" transform={`translate(${left},${MARGIN.top})`}>
            <text x={-left} y={-14} className="fill-content-secondary">{yLabel}</text>
            <text x={innerWidth} y={innerHeight + 36} textAnchor="end" className="fill-content-secondary">{xLabel}</text>
            {yTicks.map((tick) => (
              <g key={tick.value}>
                <line x1={0} x2={innerWidth} y1={y(tick.value)} y2={y(tick.value)} className="stroke-edge-subtle" />
                <text x={-8} y={y(tick.value)} textAnchor="end" dominantBaseline="central" className="fill-content-muted">{tick.label}</text>
              </g>
            ))}
            {xTicks.map((tick) => (
              <g key={tick.value} transform={`translate(${x(tick.value)},${innerHeight})`}>
                <line y2={4} className="stroke-edge-default" />
                <text y={18} textAnchor="middle" className="fill-content-muted">{tick.label}</text>
              </g>
            ))}
            <path d={`M0 0V${innerHeight}H${innerWidth}`} fill="none" className="stroke-edge-default" />
          </g>
          <g role="row" transform={`translate(${left},${MARGIN.top})`}>
            {drawn}
          </g>
          {line ? (
            <g aria-hidden="true" data-part="trend" transform={`translate(${left},${MARGIN.top})`}>
              {/* An edge of its own, so that it is seen over squares of any shade. It would cut a point in two. */}
              {grouped ? <line {...line} strokeWidth={5} className="stroke-surface-base" /> : null}
              <line {...line} strokeWidth={2} className="stroke-content-primary" />
            </g>
          ) : null}
          {shown ? (
            <rect
              aria-hidden="true"
              data-part="active"
              transform={`translate(${left},${MARGIN.top})`}
              {...(shown.heap ? { x: shown.heap.x, y: shown.heap.y, width: SIDE - 1, height: SIDE - 1 } : square(shown.cx, shown.cy, true))}
              strokeWidth={1.5}
              className={cn('stroke-content-primary', shown.heap ? 'fill-none' : shown === chosen ? 'fill-accent-primary' : 'fill-content-secondary')}
            />
          ) : null}
          <g aria-hidden="true" data-part="names" transform={`translate(${left},${MARGIN.top})`}>
            {labelled.map((point, index) => {
              const spot = spots[index];
              if (!spot) return null;
              return (
                <g key={point.id}>
                  {/* A name that had to move is joined to its point. */}
                  {spot.y === y(point.y) && Math.abs(spot.x - x(point.x)) < 11 ? null : <line x1={x(point.x)} y1={y(point.y)} x2={spot.x + (spot.anchor === 'end' ? 3 : -3)} y2={spot.y} className="stroke-content-secondary" />}
                  <text x={spot.x} y={spot.y} dominantBaseline="central" textAnchor={spot.anchor} className={cn('fill-content-primary', HALO, point === selected && 'type-strong')}>{spot.text}</text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      <div className={styles.footer()}>
        <p dir="auto" aria-hidden="true" data-part="readout" className={styles.readout()}><Isolated text={shown ? shown.said : many} names={shown?.point ? [shown.point.label ?? shown.point.id] : []} /></p>
        {direct ? (
          <p aria-hidden="true" data-part="trend-key" className={styles.trend()}>
            {line ? <svg width={16} height={8} className="shrink-0"><line x2={16} y1={4} y2={4} strokeWidth={2} className="stroke-content-primary" /></svg> : null}
            <span dir="auto">{direct}</span>
          </p>
        ) : null}
        {starts.length > 0 ? <ShadeKey starts={starts} written={starts.map((start) => formatNumber(start, locale))} range={messages.range} over={messages.over} /> : null}
      </div>
    </div>
  );
}
