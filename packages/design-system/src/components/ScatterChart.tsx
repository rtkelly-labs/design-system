'use client';

import { scaleLinear } from '@visx/scale';
import { useId, useMemo, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type RefAttributes , forwardRef, useCallback} from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { useMeasuredWidth } from '../hooks/useMeasuredWidth';
import { cn, recipe } from '../lib/recipe';
import { scatterChart as scatterChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { formatNumber } from '../lib/format';
import { useLocale, useMessages } from './LocaleProvider';

/** Width used before (or without) a measurement: jsdom, a server render. */
const FALLBACK_WIDTH = 640;
/** The least there is around the plot. Long numbers on an axis take more at its sides. */
const MARGIN = { top: 26, right: 20, bottom: 42, left: 52 };
const POINT = 8;
/** How near the pointer has to be to a point, in pixels. */
const REACH = 20;
/** About how wide a character of a label is. */
const CHAR = 7;

const scatterChart = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1 type-note tabular-nums text-content-primary',
    frame: 'w-full min-w-0',
    chart: 'block max-w-full cursor-crosshair overflow-visible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    readout: 'm-0 min-h-[1.5em] text-content-secondary',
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
  /** The id of the selected point, or `null` for none. Pass it to control the selection. */
  selectedId?: string | null;
  /** The id selected at first, for uncontrolled use. */
  defaultSelectedId?: string | null;
  /** Called with the id that a click, Enter or Space selects, or `null` when Escape clears it. */
  onSelectedChange?: (id: string | null) => void;
  /** What a point is, one and several. Default: the `nounOne` and `nounSeveral` messages, `point` and `points`. */
  noun?: readonly [one: string, several: string];
  /** Format a horizontal value. Default: with thousands separators. */
  formatX?: (value: number) => string;
  /** Format a vertical value. Default: with thousands separators. */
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

/** About how wide the widest of some labels is. */
const widest = (labels: readonly string[]) => Math.max(0, ...labels.map((label) => label.length)) * CHAR;

/** A point's square, larger for one that stands out. */
const square = (cx: number, cy: number, large: boolean) => {
  const size = large ? POINT + 3 : POINT;
  return { x: cx - size / 2, y: cy - size / 2, width: size, height: size };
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
    selectedId: selectedProp,
    defaultSelectedId = null,
    onSelectedChange,
    noun: nounProp,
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
  const written = useCallback((value: number) => format(value, locale), [locale]);
  const formatX = givenFormatX ?? written;
  const formatY = givenFormatY ?? written;
  const noun = nounProp ?? [messages.nounOne, messages.nounSeveral];
  const title = titleProp ?? messages.title(yLabel, xLabel);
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
    // The scales end on a tick, so a line or a number is always at the far end.
    const axis = (domain: [number, number], count: number, write: (value: number) => string) => {
      const scale = scaleLinear<number>({ domain, nice: count });
      const ticks = scale.ticks(count).map((value) => ({ value, label: write(value) }));
      return { scale, ticks, widest: widest(ticks.map((tick) => tick.label)) };
    };
    const up = axis(domains.y, Math.max(2, Math.floor(innerHeight / 50)), formatY);
    const leftSide = Math.max(MARGIN.left, up.widest + 12);
    // As many numbers across as there is room to write.
    const room = (label: number) => Math.max(10, width - leftSide - Math.max(MARGIN.right, label / 2));
    let count = Math.max(2, Math.floor(room(0) / 70));
    let across = axis(domains.x, count, formatX);
    while (count > 1 && across.ticks.length > 1 && (across.widest + CHAR) * (across.ticks.length - 1) > room(across.widest)) {
      count -= 1;
      across = axis(domains.x, count, formatX);
    }
    const inner = room(across.widest);
    return { x: across.scale.range([0, inner]), y: up.scale.range([innerHeight, 0]), xTicks: across.ticks, yTicks: up.ticks, left: leftSide, innerWidth: inner };
  }, [domains, width, innerHeight, formatX, formatY]);

  const describe = (point: ScatterPoint) => messages.point(point.label ?? point.id, xLabel, formatX(point.x), yLabel, formatY(point.y));
  const selected = points.find((point) => point.id === selectedId);
  // Kept while the pointer moves, because there can be thousands. The one it is at is drawn over them.
  const marks = useMemo(
    () => points
      .map((point, index) => ({ point, index }))
      // Painted last, so nothing covers the one that matters.
      .sort((a, b) => Number(a.point === selected) - Number(b.point === selected))
      .map(({ point, index }) => (
        <rect
          key={point.id}
          id={`${id}-p${index}`}
          role="gridcell"
          aria-label={describe(point)}
          aria-selected={point === selected}
          data-id={point.id}
          {...square(x(point.x), y(point.y), point === selected)}
          // Seen through, so that several in one place are darker than one.
          fillOpacity={point === selected ? 1 : 0.55}
          className={point === selected ? 'fill-accent-primary' : 'fill-content-secondary'}
        />
      )),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `describe` is made from the last five
    [points, selected, x, y, id, xLabel, yLabel, formatX, formatY, messages],
  );

  if (!points.length) {
    return (
      <div ref={ref} data-slot="scatter-chart" data-empty="" {...props} dir="ltr" className={styles.root({ className })}>
        <p dir="auto" className={styles.empty()}>{messages.empty(noun[1])}</p>
      </div>
    );
  }

  const indexOf = (pointId: string | null) => points.findIndex((point) => point.id === pointId);
  const active = points[indexOf(activeId)] ?? selected ?? points[points.length - 1]!;
  const shown = points[indexOf(hoverId)] ?? (focused ? active : selected);
  const many = messages.count(points.length, noun[0], noun[1]);

  const nearest = (event: MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = box.width > 0 ? width / box.width : 1;
    const px = (event.clientX - box.left) * ratio - left;
    const py = (event.clientY - box.top) * ratio - MARGIN.top;
    let best: ScatterPoint | undefined;
    let least = REACH;
    for (const point of points) {
      const away = Math.hypot(x(point.x) - px, y(point.y) - py);
      if (away <= least) { best = point; least = away; }
    }
    return best;
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const index = points.indexOf(active);
    const go = (to: number) => { setHoverId(null); setActiveId(points[Math.max(0, Math.min(points.length - 1, to))]!.id); };
    switch (event.key) {
      case 'ArrowRight': go(index + 1); break;
      case 'ArrowLeft': go(index - 1); break;
      case 'Home': go(0); break;
      case 'End': go(points.length - 1); break;
      case 'Enter':
      case ' ': setSelectedId(active.id); break;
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

  const labelled = points.filter((point) => point === selected || named.includes(point.id));

  return (
    <div ref={ref} data-slot="scatter-chart" {...props} dir="ltr" className={styles.root({ className })}>
      <p id={`${id}-summary`} className="sr-only">{messages.summary(many, xLabel, yLabel, selected ? describe(selected) : undefined)}</p>
      <div ref={measureRef} className={styles.frame()}>
        <svg
          role="grid"
          tabIndex={0}
          aria-label={title}
          aria-describedby={`${id}-summary`}
          aria-activedescendant={focused ? `${id}-p${points.indexOf(active)}` : undefined}
          {...chartFrame(zoom, width, height)}
          className={styles.chart({ class: CHART_TEXT })}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onMouseMove={(event) => setHoverId(nearest(event)?.id ?? null)}
          onMouseLeave={() => setHoverId(null)}
          onClick={(event) => {
            const point = nearest(event);
            if (!point) return;
            setActiveId(point.id);
            setSelectedId(point.id);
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
            {marks}
          </g>
          {shown ? (
            <rect
              aria-hidden="true"
              data-part="active"
              transform={`translate(${left},${MARGIN.top})`}
              {...square(x(shown.x), y(shown.y), true)}
              strokeWidth={1.5}
              className={cn('stroke-content-primary', shown === selected ? 'fill-accent-primary' : 'fill-content-secondary')}
            />
          ) : null}
          <g aria-hidden="true" data-part="names" transform={`translate(${left},${MARGIN.top})`}>
            {labelled.map((point) => {
              const text = point.label ?? point.id;
              // To the left of a point that has no room for its name on the right.
              const flip = x(point.x) + 10 + text.length * CHAR > innerWidth;
              return (
                <text key={point.id} x={x(point.x) + (flip ? -10 : 10)} y={y(point.y) - 3} textAnchor={flip ? 'end' : 'start'} className={point === selected ? 'fill-content-primary type-strong' : 'fill-content-primary'}>
                  {text}
                </text>
              );
            })}
          </g>
        </svg>
      </div>
      <p dir="auto" aria-hidden="true" data-part="readout" className={styles.readout()}>{shown ? describe(shown) : many}</p>
    </div>
  );
}
