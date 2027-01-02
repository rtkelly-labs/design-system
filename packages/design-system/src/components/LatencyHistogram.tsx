'use client';

import { scaleLinear, scaleLog } from '@visx/scale';
import { useCallback, useEffect, useId, useMemo, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type RefAttributes } from 'react';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { useMeasuredWidth } from '../hooks/useMeasuredWidth';
import { useTextWidth } from '../hooks/useTextWidth';
import { clearTicks, fitTicks } from '../lib/chartText';
import { cn, recipe } from '../lib/recipe';
import type { Density } from '../lib/theme';
import {
  bucketPercentile,
  formatCount,
  formatLatencyRange,
  formatRequests,
  formatShare,
  histogram,
  latencyBuckets,
  latencyExtent,
  linearBuckets,
  logTicks,
  percentiles as samplePercentiles,
  shareAbove,
  type LatencyBucket,
} from '../lib/latency';
import { formatTraceDuration } from '../lib/trace';
import { latencyHistogram as latencyHistogramMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useMessages } from './LocaleProvider';

/** Width used before (or without) a measurement — jsdom, a server render. */
const FALLBACK_WIDTH = 640;
/** A module constant, so omitting `percentiles` keeps the markers memo stable across renders. */
const DEFAULT_PERCENTILES: readonly number[] = [50, 90, 99];
const LAYOUT = {
  comfortable: { margin: { top: 51, right: 22, bottom: 26, left: 52 }, line: 15, height: 189, tickGap: 18 },
  compact: { margin: { top: 47, right: 22, bottom: 21, left: 46 }, line: 15, height: 138, tickGap: 16 },
} as const;

/** Every value each enumerable prop accepts, first the default — for stories and evaluation grids to iterate. */
export const LATENCY_HISTOGRAM_VARIANTS = {
  scale: ['log', 'linear'],
  binning: ['log', 'linear'],
  bar: ['bars', 'steps', 'outline'],
  markers: ['lines', 'labels', 'none'],
  density: ['comfortable', 'compact'],
  cumulative: [false, true],
} as const satisfies Record<string, readonly unknown[]>;

/** How many rows of labels each layout's top margin has room for. */
const LABEL_ROWS = 3;
/** The least height the bars are drawn in, in pixels. */
const MIN_PLOT = 10;

/** The CDF overlay: a step-free line through each bucket's upper edge at its running share. */
function cumulativePath(buckets: readonly LatencyBucket[], total: number, x: (value: number) => number, innerHeight: number): string {
  if (!buckets.length || !total) return '';
  const parts = [`M${x(buckets[0]!.from).toFixed(1)},${innerHeight}`];
  let seen = 0;
  for (const bucket of buckets) {
    seen += bucket.count;
    parts.push(`L${x(bucket.to).toFixed(1)},${(innerHeight * (1 - seen / total)).toFixed(1)}`);
  }
  return parts.join('');
}

const latencyHistogram = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1 type-note tabular-nums text-content-primary',
    title: 'type-label text-content-secondary',
    frame: 'w-full min-w-0',
    chart: 'block max-w-full cursor-crosshair overflow-visible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    readout: 'min-h-[1.5em] tabular-nums text-content-secondary',
    empty: 'border border-dashed border-edge-default px-3 py-6 text-center text-content-muted',
  },
});

/** A service-level objective line. */
export interface LatencySlo {
  /** The threshold, in milliseconds. */
  value: number;
  /** The line's label. Default: the `slo` message, `SLO <value>`. */
  label?: string;
}

export interface LatencyHistogramProps extends HTMLAttributes<HTMLDivElement> {
  /** Raw latencies, in milliseconds. Bucketed here; ignored when `buckets` is given. */
  samples?: readonly number[];
  /** Pre-bucketed counts, for when only a histogram is stored. Percentiles are then estimated. */
  buckets?: readonly LatencyBucket[];
  /** Percentiles drawn as labelled markers. Default `[50, 90, 99]`; `[]` draws none. */
  percentiles?: readonly number[];
  /** A latency objective: a dashed danger line, labelled above the plot, and the bars wholly past it tinted danger. */
  slo?: LatencySlo;
  /** The x axis. Default `log` — latency spans orders of magnitude. Falls back to linear for buckets that start at 0. */
  scale?: 'log' | 'linear';
  /** How `samples` are cut into buckets: equal ratios (`log`) or equal widths (`linear`). Default follows `scale`. */
  binning?: 'log' | 'linear';
  /** How many buckets to cut `samples` into. Default 40. */
  bins?: number;
  /** Lower latency bound for the buckets, in milliseconds. Default the fastest sample. */
  min?: number;
  /** Upper latency bound for the buckets, in milliseconds. Default the slowest sample. */
  max?: number;
  /** Height of the chart in pixels. Default 189, or 138 when `compact`, and a line more for each label past three. */
  height?: number;
  /** The chart's accessible name, also shown above it. Default: the `label` message, `Latency distribution` (not shown). */
  title?: string;
  /** Format a latency for labels. Default `formatTraceDuration` (`412ms`, `1.24s`). */
  formatValue?: (ms: number) => string;
  /** How buckets are drawn: filled `bars` (default), a `steps` outline along their tops, or `outline` boxes with a faint fill. */
  bar?: 'bars' | 'steps' | 'outline';
  /** Overlay the cumulative share (a CDF, 0–100% on the right). Default false. */
  cumulative?: boolean;
  /** Percentile markers: full-height `lines` with labels (default), `labels` with a short tick only, or `none`. The summary still says them. */
  markers?: 'lines' | 'labels' | 'none';
  /** `compact` tightens margins and type and lowers the default height to 120. Default `comfortable`. */
  density?: Density;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'latencyHistogram'>;
}

/**
 * A latency histogram: how many requests took how long, on a log axis by
 * default, with p50 / p90 / p99 markers and an optional SLO line past which the
 * bars turn to the danger role.
 *
 * The bars are one tab stop — a one-row grid whose active cell Left and Right
 * move (Home and End jump to the ends) — and hovering a bar reads it out:
 * `120–180ms · 342 requests`. A screen reader gets the count, the percentiles
 * and the share over the SLO as a summary. Geometry is SVG attributes only.
 */
export function LatencyHistogram(
  {
    ref,
    samples,
    buckets: bucketsProp,
    percentiles: ps = DEFAULT_PERCENTILES,
    slo,
    scale = 'log',
    binning,
    bins = 40,
    min,
    max,
    height: heightProp,
    title,
    formatValue = formatTraceDuration,
    bar = 'bars',
    cumulative = false,
    markers: markerStyle = 'lines',
    density = 'comfortable',
    labels: words,
    className,
    ...props
  }: LatencyHistogramProps & RefAttributes<HTMLDivElement>,
) {
  const id = useId();
  const zoom = useChartZoom();
  const messages = useMessages('latencyHistogram', latencyHistogramMessages, words);
  const layout = LAYOUT[density] ?? LAYOUT.comfortable;
  const bucketing = binning ?? scale;
  const styles = latencyHistogram();
  const [measureRef, measured] = useMeasuredWidth(FALLBACK_WIDTH);
  const measure = useTextWidth();
  const width = Math.floor(measured / zoom);

  const buckets = useMemo<LatencyBucket[]>(() => {
    if (bucketsProp) return bucketsProp.filter((bucket) => Number.isFinite(bucket.from) && Number.isFinite(bucket.to) && bucket.to > bucket.from).map((bucket) => ({ ...bucket }));
    const values = (samples ?? []).filter((value) => Number.isFinite(value));
    if (!values.length) return [];
    if (bucketing === 'linear') {
      // A linear axis starts at zero; a log axis cannot, so linear bins on it start at the fastest sample.
      // A loop, not Math.min(...values): a day of raw samples overruns the argument limit.
      let low = Infinity;
      let high = -Infinity;
      for (const value of values) { if (value < low) low = value; if (value > high) high = value; }
      const lo = min ?? (scale === 'linear' ? Math.min(0, low) : low);
      const hi = max ?? high;
      return histogram(values, linearBuckets(lo, hi, bins));
    }
    const extent = latencyExtent(values);
    return histogram(values, latencyBuckets(min ?? extent?.min ?? 1, max ?? extent?.max ?? 1000, bins));
  }, [bucketsProp, samples, bucketing, scale, bins, min, max]);

  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const markers = useMemo(() => {
    const values = bucketsProp || !samples ? ps.map((p) => bucketPercentile(buckets, p)) : samplePercentiles(samples, ps);
    return ps.map((p, index) => ({ p, value: values[index]! })).filter((marker) => Number.isFinite(marker.value));
  }, [bucketsProp, samples, buckets, ps]);
  const lo = buckets[0]?.from ?? 0;
  const hi = buckets[buckets.length - 1]?.to ?? 1;
  const sloShown = slo && slo.value >= lo && slo.value <= hi ? slo : null;
  // Every label has a row of its own above the plot, so it is clear of the bars whatever the data is.
  // The bars keep half the height. What gives way is the lowest percentiles, which are also in the line below.
  const asked = markerStyle === 'none' ? [] : markers;
  const fits = Math.max(0, Math.floor(((heightProp ?? 1000) / zoom / 2 - 8) / layout.line) - (sloShown ? 1 : 0));
  const highest = [...asked].sort((a, b) => b.p - a.p).slice(0, fits);
  const drawnMarkers = asked.filter((marker) => highest.includes(marker));
  const closeUp = heightProp === undefined ? 0 : Math.max(0, LABEL_ROWS - drawnMarkers.length - (sloShown ? 1 : 0)) * layout.line;
  const labelRows = drawnMarkers.length + (sloShown ? 1 : 0);
  const wantedTop = Math.max(0, labelRows - LABEL_ROWS) * layout.line;
  const height = (heightProp ?? layout.height + wantedTop) / zoom;
  // A `height` too small for every row keeps the axis inside the chart, and the rows close up instead.
  const extraTop = Math.max(0, Math.min(wantedTop, height - layout.margin.top - layout.margin.bottom - MIN_PLOT));
  const rowStep = extraTop < wantedTop ? (layout.margin.top + extraTop - 4) / labelRows : layout.line;
  const MARGIN = useMemo(
    () => ({ ...layout.margin, top: layout.margin.top + extraTop - closeUp, right: layout.margin.right + (cumulative ? 34 : 0) }),
    [cumulative, layout, extraTop, closeUp],
  );
  const overSlo = useMemo(() => {
    if (!slo || !total) return null;
    if (samples && !bucketsProp) return shareAbove(samples, slo.value);
    return buckets.reduce((sum, bucket) => sum + (bucket.from >= slo.value ? bucket.count : 0), 0) / total;
  }, [slo, total, samples, bucketsProp, buckets]);

  const [active, setActive] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const busiest = useMemo(() => buckets.reduce((best, bucket, index) => (bucket.count > (buckets[best]?.count ?? -1) ? index : best), 0), [buckets]);
  const activeIndex = active !== null && active < buckets.length ? active : null;
  const shown = hover ?? (focused ? activeIndex : null);

  const innerWidth = Math.max(10, width - MARGIN.left - MARGIN.right);
  const innerHeight = Math.max(MIN_PLOT, height - MARGIN.top - MARGIN.bottom);
  const useLog = scale === 'log' && lo > 0;
  const xScale = useMemo(
    () => (useLog ? scaleLog<number>({ domain: [lo, hi], range: [0, innerWidth] }) : scaleLinear<number>({ domain: [lo, hi], range: [0, innerWidth] })),
    [useLog, lo, hi, innerWidth],
  );
  const maxCount = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const { scale: yScale, ticks: yTicks } = useMemo(() => fitTicks(measure, () => scaleLinear<number>({ domain: [0, maxCount], range: [innerHeight, 0] }), () => formatCount, 'y', innerHeight, { whole: true }), [maxCount, innerHeight, measure]);
  const xTicks = clearTicks(measure, (count) => (useLog ? logTicks(lo, hi, count) : xScale.ticks(count)), xScale, formatValue, 10);

  const bucketAt = useCallback((event: MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = box.width > 0 ? width / box.width : 1;
    const x = (event.clientX - box.left) * ratio - MARGIN.left;
    if (x < 0 || x > innerWidth) return null;
    const value = xScale.invert(x);
    const index = buckets.findIndex((bucket, i) => value >= bucket.from && (value < bucket.to || i === buckets.length - 1));
    return index < 0 ? null : index;
  }, [width, innerWidth, xScale, buckets, MARGIN]);

  const describe = (bucket: LatencyBucket) => `${formatLatencyRange(bucket.from, bucket.to, formatValue)} · ${formatRequests(bucket.count, messages.requestCount)}`;

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const current = activeIndex ?? busiest;
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = Math.min(buckets.length - 1, current + 1); break;
      case 'ArrowLeft': next = Math.max(0, current - 1); break;
      case 'Home': next = 0; break;
      case 'End': next = buckets.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setHover(null);
    setActive(next);
  };

  if (!total) {
    return (
      <div ref={ref} data-slot="latency-histogram" data-empty="" {...props} dir="ltr" className={styles.root({ className })}>
        {title ? <p dir="auto" className={styles.title()}>{title}</p> : null}
        <p dir="auto" className={styles.empty()}>{messages.empty}</p>
      </div>
    );
  }

  const markerText = (marker: { p: number; value: number }) => messages.marker({ percentile: marker.p, latency: formatValue(marker.value) });
  const summary = [
    messages.summaryTotal({ requests: formatRequests(total, messages.requestCount) }),
    markers.length ? messages.summaryMarkers({ markers: markers.map(markerText) }) : '',
    slo && overSlo !== null ? messages.summaryOverSlo({ share: formatShare(overSlo), objective: formatValue(slo.value) }) : '',
  ].filter(Boolean).join(' ');
  const cdfPath = cumulativePath(buckets, total, (value) => xScale(value), innerHeight);
  const sloX = sloShown ? xScale(sloShown.value) : null;
  const sloText = sloShown ? (sloShown.label ?? messages.slo({ latency: formatValue(sloShown.value) })) : '';
  const labels = [
    ...drawnMarkers.map((marker, index) => ({ key: index, text: markerText(marker), x: xScale(Math.max(lo, Math.min(hi, marker.value))) })),
    ...(sloX === null ? [] : [{ key: -1, text: sloText, x: sloX }]),
  ].map((entry) => ({ ...entry, flip: false })).sort((a, b) => b.x - a.x);
  // From the right-hand edge inwards: a label opens to the left when it would run off the plot, or into a
  // line whose own label opens to the left. It never does so where it would leave the chart on that side.
  labels.forEach((entry, index) => {
    const room = measure(entry.text) + 8;
    const next = labels[index - 1];
    const roomLeft = entry.x + MARGIN.left >= room;
    entry.flip = roomLeft && (entry.x > innerWidth - room || Boolean(next?.flip && next.x - entry.x < room));
  });
  // A line starts at its label's row. Labels that open to the left take the top rows, from the edge
  // inwards, and the rest go lowest value first: so no line runs through another's label.
  labels.sort((a, b) => (a.flip === b.flip ? (a.flip ? b.x - a.x : a.x - b.x) : a.flip ? -1 : 1));
  const flips = (key: number) => labels.some((entry) => entry.key === key && entry.flip);
  const labelTop = (key: number) => 4 + labels.findIndex((entry) => entry.key === key) * rowStep;
  const label = title ?? messages.label;

  return (
    <div ref={ref} data-slot="latency-histogram" {...props} dir="ltr" className={styles.root({ className })}>
      {title ? <p dir="auto" aria-hidden="true" className={styles.title()}>{title}</p> : null}
      <p id={`${id}-summary`} className="sr-only">{summary}</p>
      <div ref={measureRef} className={styles.frame()}>
        <svg
          role="grid"
          tabIndex={0}
          aria-label={label}
          aria-describedby={`${id}-summary`}
          aria-activedescendant={focused && activeIndex !== null ? `${id}-b${activeIndex}` : undefined}
          {...chartFrame(zoom, width, height)}
          className={styles.chart({ class: CHART_TEXT })}
          onKeyDown={onKeyDown}
          onFocus={() => { setFocused(true); if (activeIndex === null) setActive(busiest); }}
          onBlur={() => setFocused(false)}
          onMouseMove={(event) => setHover(bucketAt(event))}
          onMouseLeave={() => setHover(null)}
        >
          <g aria-hidden="true" transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {yTicks.map((tick) => (
              <g key={tick}>
                <line x1={0} x2={innerWidth} y1={yScale(tick)} y2={yScale(tick)} className="stroke-edge-subtle" strokeDasharray={tick === 0 ? undefined : '2 3'} />
                <text x={-6} y={yScale(tick)} textAnchor="end" dominantBaseline="central" className="fill-content-muted">{formatCount(tick)}</text>
              </g>
            ))}
            {xTicks.map((tick) => (
              <g key={tick} transform={`translate(${xScale(tick)},${innerHeight})`}>
                <line y1={0} y2={4} className="stroke-edge-default" />
                <text y={layout.tickGap} textAnchor="middle" className="fill-content-muted">{formatValue(tick)}</text>
              </g>
            ))}
          </g>
          <g role="row" transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {buckets.map((bucket, index) => {
              const x0 = xScale(bucket.from);
              const x1 = xScale(bucket.to);
              const barWidth = Math.max(1, x1 - x0 - (x1 - x0 > 4 ? 1 : 0));
              const y = yScale(bucket.count);
              const over = slo ? bucket.from >= slo.value : false;
              const lit = index === shown;
              return (
                <rect
                  key={index}
                  id={`${id}-b${index}`}
                  role="gridcell"
                  aria-label={describe(bucket)}
                  aria-selected={focused && index === activeIndex}
                  data-over-slo={over || undefined}
                  data-active={lit || undefined}
                  x={x0}
                  y={y}
                  width={barWidth}
                  height={Math.max(0, innerHeight - y)}
                  fillOpacity={bar === 'steps' ? (lit ? 0.15 : 0) : bar === 'outline' ? (lit ? 0.35 : 0.15) : shown === null || lit ? 1 : 0.7}
                  strokeWidth={lit ? 1.5 : bar === 'outline' ? 1 : 0}
                  className={cn(
                    over ? 'fill-intent-danger' : 'fill-accent-primary',
                    bar === 'outline' && (over ? 'stroke-intent-danger' : 'stroke-accent-primary'),
                    lit && 'stroke-content-primary',
                  )}
                />
              );
            })}
          </g>
          {bar === 'steps' ? (
            <g aria-hidden="true" data-part="steps" transform={`translate(${MARGIN.left},${MARGIN.top})`} fill="none" strokeWidth={1.5}>
              {buckets.map((bucket, index) => {
                const previous = index ? yScale(buckets[index - 1]!.count) : innerHeight;
                const y = yScale(bucket.count);
                const x1 = xScale(bucket.to);
                const closing = index === buckets.length - 1 ? `V${innerHeight}` : '';
                return (
                  <path key={index} d={`M${xScale(bucket.from)},${previous}V${y}H${x1}${closing}`} className={slo && bucket.from >= slo.value ? 'stroke-intent-danger' : 'stroke-accent-primary'} />
                );
              })}
            </g>
          ) : null}
          {cumulative ? (
            <g aria-hidden="true" data-part="cumulative" transform={`translate(${MARGIN.left},${MARGIN.top})`}>
              <path d={cdfPath} fill="none" strokeWidth={1.5} strokeLinejoin="round" className="stroke-accent-secondary" />
              {[0, 0.5, 1].map((share) => (
                <text key={share} x={innerWidth + 6} y={innerHeight * (1 - share)} dominantBaseline="central" className="fill-accent-secondary">{`${share * 100}%`}</text>
              ))}
            </g>
          ) : null}
          <g aria-hidden="true" transform={`translate(${MARGIN.left},0)`}>
            {drawnMarkers.map((marker, index) => {
              const x = xScale(Math.max(lo, Math.min(hi, marker.value)));
              const flip = flips(index);
              const top = labelTop(index);
              return (
                <g key={marker.p} data-part="percentile" data-percentile={marker.p}>
                  <line x1={x} x2={x} y1={top} y2={markerStyle === 'labels' ? MARGIN.top : MARGIN.top + innerHeight} className="stroke-content-primary" strokeWidth={1} />
                  <text x={flip ? x - 4 : x + 4} y={top} dominantBaseline="hanging" textAnchor={flip ? 'end' : 'start'} className="fill-content-primary">
                    {markerText(marker)}
                  </text>
                </g>
              );
            })}
            {slo && sloX !== null ? (
              <g data-part="slo">
                <line x1={sloX} x2={sloX} y1={labelTop(-1)} y2={MARGIN.top + innerHeight} className="stroke-intent-danger" strokeWidth={1.5} strokeDasharray="4 3" />
                <text x={flips(-1) ? sloX - 4 : sloX + 4} y={labelTop(-1)} dominantBaseline="hanging" textAnchor={flips(-1) ? 'end' : 'start'} className="fill-intent-danger">
                  {sloText}
                </text>
              </g>
            ) : null}
          </g>
        </svg>
      </div>
      <p dir="auto" aria-hidden="true" data-part="readout" className={styles.readout()}>
        {shown !== null && buckets[shown] ? <>{formatLatencyRange(buckets[shown].from, buckets[shown].to, formatValue)} · <bdi>{formatRequests(buckets[shown].count, messages.requestCount)}</bdi></> : messages.readout({ requests: formatRequests(total, messages.requestCount), markers: markers.map(markerText), overSlo: slo && overSlo !== null ? formatShare(overSlo) : null })}
      </p>
    </div>
  );
}
