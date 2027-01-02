/**
 * Pure geometry and arithmetic behind `TimeSeriesChart`: cleaning points,
 * resolving the x domain, clipping to it, finding the point nearest a cursor,
 * stacking, summarising and formatting values.
 *
 * Nothing here reads the clock or the DOM, so every function is a pure
 * function of its arguments and can be tested without a browser.
 */
import { bisectLeft, bisector, extent, range } from 'd3-array';
import { area, curveLinear, curveMonotoneX, curveStep, line } from 'd3-shape';
import { normaliseRange, type TimeRange } from './timeRange';

/** One sample: epoch milliseconds and a value, or `null` for a gap. */
export type TimeSeriesPoint = readonly [time: number, value: number | null];
/** What is usual at one moment: epoch milliseconds, and the lowest and the highest usual value. `null` for both where it is not known. */
export type TimeSeriesUsual = readonly [time: number, low: number | null, high: number | null];
/** Anything that starts with its time. */
type Timed = readonly [time: number, ...rest: unknown[]];

/** A named line on a time-series chart. */
export interface TimeSeries {
  /** Stable id — keys the legend and `hiddenSeries`. */
  id: string;
  /** What the legend and the readout call it. */
  label: string;
  /** Samples in epoch milliseconds. A `null` value is a gap: the line breaks there. */
  points: ReadonlyArray<TimeSeriesPoint>;
  /**
   * What is usual for it, drawn as a band behind its line. `usualRange` works one out from earlier samples. Not drawn on
   * `stacked` areas, where a line is not at its own value.
   */
  usual?: ReadonlyArray<TimeSeriesUsual>;
  /** Unit for this series' values; falls back to the chart's `unit`. */
  unit?: string;
  /**
   * Pin the series to a role when its colour carries a meaning — a 5xx series
   * is `danger`, a 4xx one `warning`. Omitted, series take the neutral cycle.
   */
  tone?: 'primary' | 'secondary' | 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}

/**
 * Points with a finite time, sorted ascending; a non-finite value becomes a
 * gap. Returns the input when it is already clean, so memoised callers keep
 * their identity.
 */
export function cleanPoints(points: ReadonlyArray<TimeSeriesPoint>): ReadonlyArray<TimeSeriesPoint> {
  let clean = true;
  for (let index = 0; index < points.length; index += 1) {
    const [time, value] = points[index]!;
    if (!Number.isFinite(time) || (value !== null && !Number.isFinite(value)) || (index > 0 && time < points[index - 1]![0])) {
      clean = false;
      break;
    }
  }
  if (clean) return points;
  return points
    .filter(([time]) => Number.isFinite(time))
    .map(([time, value]): TimeSeriesPoint => [time, value !== null && Number.isFinite(value) ? value : null])
    .sort((a, b) => a[0] - b[0]);
}

/** The least and the most of what is finite, or `undefined` when nothing is. */
function finiteExtent(values: Iterable<number>): [least: number, most: number] | undefined {
  const [least, most] = extent(values, (value) => (Number.isFinite(value) ? value : undefined));
  return least === undefined ? undefined : [least, most];
}

/** Half the width given to a domain that would otherwise be a single instant. */
const MIN_HALF_SPAN = 30_000;

/**
 * The x domain: an explicit range, else the shared one, else the data's
 * extent. A zero-width domain is widened a little so it can be drawn.
 */
export function resolveTimeDomain(
  explicit: TimeRange | null | undefined,
  shared: TimeRange | null | undefined,
  series: ReadonlyArray<{ points: ReadonlyArray<TimeSeriesPoint> }>,
): TimeRange | null {
  const given = normaliseRange(explicit) ?? normaliseRange(shared);
  const [from, to] = given ? [given.from, given.to] : (finiteExtent(series.flatMap(({ points }) => points.map(([time]) => time))) ?? []);
  if (from === undefined || to === undefined) return null;
  return to > from ? { from, to } : { from: from - MIN_HALF_SPAN, to: to + MIN_HALF_SPAN };
}

/** Index of the first point with `time >= target`, or `points.length`. */
export const lowerBound = bisector<Timed, number>(([time]) => time).left;

/** The points inside `range`. */
export function pointsInRange<Point extends Timed>(points: ReadonlyArray<Point>, range: TimeRange): ReadonlyArray<Point> {
  const start = lowerBound(points, range.from);
  let end = lowerBound(points, range.to);
  while (end < points.length && points[end]![0] === range.to) end += 1;
  return points.slice(start, end);
}

/**
 * The points inside `range` plus one neighbour either side, so a line that
 * leaves the window runs to its edge instead of stopping short. The chart
 * clips what lands outside.
 */
export function clipPoints(points: ReadonlyArray<TimeSeriesPoint>, range: TimeRange): ReadonlyArray<TimeSeriesPoint> {
  const start = Math.max(0, lowerBound(points, range.from) - 1);
  let end = lowerBound(points, range.to);
  while (end < points.length && points[end]![0] === range.to) end += 1;
  return points.slice(start, Math.min(points.length, end + 1));
}

/** Of the place where `time` would go among `count` in order and the one before it, the nearer. Earlier wins a tie, and -1 is for none. */
const nearer = (after: number, count: number, at: (index: number) => number, time: number) =>
  after === count || (after > 0 && time - at(after - 1) <= at(after) - time) ? after - 1 : after;

/** Index of the point nearest `time` (earlier wins a tie), or -1 with no points. */
export const nearestIndex = (points: ReadonlyArray<TimeSeriesPoint>, time: number): number =>
  nearer(lowerBound(points, time), points.length, (index) => points[index]![0], time);

/** Index of the value in sorted `times` nearest `time` (earlier wins a tie), or -1 when empty. */
export const nearestTimeIndex = (times: readonly number[], time: number): number =>
  nearer(bisectLeft(times, time), times.length, (index) => times[index]!, time);

/** Every distinct sample time across `series`, sorted. */
export function unionTimes(series: ReadonlyArray<ReadonlyArray<TimeSeriesPoint>>): number[] {
  const times = new Set<number>();
  for (const points of series) for (const [time] of points) times.add(time);
  return [...times].sort((a, b) => a - b);
}

/** One stacked sample: the band from `y0` to `y1`, or a gap when `value` is null. */
export interface StackedPoint {
  time: number;
  value: number | null;
  y0: number;
  y1: number;
}

/**
 * Stack series on their union of times, in order — the first series sits on
 * zero. A series with no value at a time (missing or `null`) is a gap there
 * and adds nothing to the bands above it.
 */
export function stackSeries(series: ReadonlyArray<ReadonlyArray<TimeSeriesPoint>>): { times: number[]; layers: StackedPoint[][] } {
  const times = unionTimes(series);
  const lookups = series.map((points) => new Map(points.map(([time, value]) => [time, value] as const)));
  const layers: StackedPoint[][] = series.map(() => []);
  for (const time of times) {
    let base = 0;
    lookups.forEach((lookup, index) => {
      const value = lookup.get(time) ?? null;
      const top = value === null ? base : base + value;
      layers[index]!.push({ time, value, y0: base, y1: top });
      base = top;
    });
  }
  return { times, layers };
}

/** Min, max and latest of a series' non-null values. */
export interface SeriesSummary {
  min: number;
  max: number;
  latest: number;
  latestTime: number;
  count: number;
}

/** Summarise the non-null values of `points`, or null when there are none. */
export function summarisePoints(points: ReadonlyArray<TimeSeriesPoint>): SeriesSummary | null {
  let summary: SeriesSummary | null = null;
  for (const [time, value] of points) {
    if (value === null) continue;
    if (!summary) summary = { min: value, max: value, latest: value, latestTime: time, count: 1 };
    else {
      summary.min = Math.min(summary.min, value);
      summary.max = Math.max(summary.max, value);
      summary.latest = value;
      summary.latestTime = time;
      summary.count += 1;
    }
  }
  return summary;
}

/**
 * The y domain before rounding: from zero, or from the minimum when values go
 * negative, to the largest value or threshold. Never zero-height.
 */
export function valueDomain(values: readonly number[], thresholds: readonly number[] = []): [number, number] {
  const [min] = finiteExtent([0, ...values])!;
  const [, max] = finiteExtent([...values, ...thresholds]) ?? [0, min];
  return [min, max > min ? max : min + 1];
}

/** `950`, `1.25k`, `3.4M`, `0.042`: a compact value label, three significant digits. */
export function formatMetric(value: number): string {
  if (!Number.isFinite(value)) return '—';
  // Rounded before its unit is chosen, so 999,500 is `1M` and never `1000k`.
  const rounded = Number(value.toPrecision(3));
  const abs = Math.abs(rounded);
  if (abs >= 1e9) return `${rounded / 1e9}G`;
  if (abs >= 1e6) return `${rounded / 1e6}M`;
  if (abs >= 1e3) return `${rounded / 1e3}k`;
  return String(rounded);
}

/** A value with its unit: `120 ms`, `42%` — no space before `%`. */
export function withUnit(text: string, unit: string | undefined): string {
  if (!unit) return text;
  return unit === '%' ? `${text}%` : `${text} ${unit}`;
}

// ── Paths ───────────────────────────────────────────────────────────────────

/** How a line joins its samples: straight, a monotone cubic, or a mid-point step. */
export type TimeSeriesCurve = 'linear' | 'monotone' | 'step';

/** A point already in pixel space. */
export interface PlotPoint {
  x: number;
  y: number;
}

/** A band sample in pixel space: the top `y1` and the bottom `y0` at `x`. */
export interface PlotBand {
  x: number;
  y0: number;
  y1: number;
}

/** d3's monotone cubic never goes past a sample. */
const CURVES = { linear: curveLinear, monotone: curveMonotoneX, step: curveStep } as const satisfies Record<TimeSeriesCurve, unknown>;

const lineThrough = (curve: TimeSeriesCurve) => line<PlotPoint>(({ x }) => x, ({ y }) => y).curve(CURVES[curve]);
const bandThrough = (curve: TimeSeriesCurve) => area<PlotBand>(({ x }) => x, ({ y0 }) => y0, ({ y1 }) => y1).curve(CURVES[curve]);

/** From one place of a curve to the next, in pixels. */
const STRIDE = 4;
const stridesInView = (from: number, to: number, width: number) => range(Math.max(from, 0), Math.min(to, width + STRIDE), STRIDE);
const cubicAt = (t: number, [start, first, second, end]: readonly [number, number, number, number]) =>
  (1 - t) ** 3 * start + 3 * (1 - t) ** 2 * t * first + 3 * (1 - t) * t ** 2 * second + t ** 3 * end;

/** Stands in for the canvas that d3 draws on, and keeps the places a line goes through. */
function placeRecorder(width: number) {
  const places: PlotPoint[] = [];
  const goTo = (x: number, y: number) => { places.push({ x, y }); };
  const bezierCurveTo = (_x1: number, y1: number, _x2: number, y2: number, x: number, y: number) => {
    const start = places.at(-1)!;
    // d3 puts the handles a third of the way along, so x keeps pace with t.
    for (const at of stridesInView(start.x, x, width)) goTo(at, cubicAt((at - start.x) / (x - start.x), [start.y, y1, y2, y]));
    goTo(x, y);
  };
  const context = { moveTo: goTo, lineTo: goTo, closePath() {}, bezierCurveTo } as unknown as CanvasRenderingContext2D;
  return { places, context };
}

/** Places along each run as `linePath` draws it, close enough together to join with straight lines. */
export function pointsAlong(segments: ReadonlyArray<readonly PlotPoint[]>, curve: TimeSeriesCurve, width: number): PlotPoint[][] {
  return segments.map((points) => {
    const { places, context } = placeRecorder(width);
    lineThrough(curve).context(context)([...points]);
    return places;
  });
}

/** An SVG path through each unbroken run; runs are separate sub-paths, so gaps stay gaps. A run of one is a dot. */
export function linePath(segments: ReadonlyArray<readonly PlotPoint[]>, curve: TimeSeriesCurve = 'linear'): string {
  const path = lineThrough(curve).digits(2);
  return segments.map((points) => path([...points]) ?? '').join('');
}

/** A closed band per unbroken run: along the tops, back along the bottoms. */
export function areaPath(segments: ReadonlyArray<readonly PlotBand[]>, curve: TimeSeriesCurve = 'linear'): string {
  const path = bandThrough(curve).digits(2);
  return segments.map((bands) => path([...bands]) ?? '').join('');
}

/** Split `items` into runs where `defined` holds; an undefined item ends a run. */
export function splitRuns<T>(items: readonly T[], defined: (item: T) => boolean): T[][] {
  const runs: T[][] = [];
  let run: T[] = [];
  for (const item of items) {
    if (defined(item)) run.push(item);
    else if (run.length) { runs.push(run); run = []; }
  }
  if (run.length) runs.push(run);
  return runs;
}

/**
 * Spread label positions so no two sit closer than `gap`, keeping them inside
 * `[min, max]` and as near their wanted positions as that allows. Returns the
 * positions in the input order.
 */
export function nudgeLabels(wanted: readonly number[], gap: number, min: number, max: number): number[] {
  const order = wanted.map((y, index) => ({ y, index })).sort((a, b) => a.y - b.y || a.index - b.index);
  const placed = order.map((entry) => Math.max(min, Math.min(max, entry.y)));
  for (let k = 1; k < placed.length; k += 1) placed[k] = Math.max(placed[k]!, placed[k - 1]! + gap);
  const overflow = placed.length ? placed[placed.length - 1]! - max : 0;
  if (overflow > 0) {
    placed[placed.length - 1] = max;
    for (let k = placed.length - 2; k >= 0; k -= 1) placed[k] = Math.min(placed[k]!, placed[k + 1]! - gap);
  }
  const result: number[] = new Array<number>(wanted.length);
  order.forEach((entry, k) => { result[entry.index] = placed[k]!; });
  return result;
}

/** The y domain fitted to the values alone, padded 5% each way. Never zero-height. */
export function fittedDomain(values: readonly number[]): [number, number] {
  const ends = finiteExtent(values);
  if (!ends) return [0, 1];
  const [min, max] = ends;
  if (min === max) return [min - 1, max + 1];
  const pad = (max - min) * 0.05;
  return [min - pad, max + pad];
}

/** The y domain of a log scale: positive values (and thresholds) only. Never zero-height. */
export function logDomain(values: readonly number[], thresholds: readonly number[] = []): [number, number] {
  const [min, max] = finiteExtent([...values, ...thresholds].filter((value) => value > 0)) ?? [1, 10];
  return min === max ? [min / 10, max * 10] : [min, max];
}
