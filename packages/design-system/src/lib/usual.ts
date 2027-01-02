/**
 * What is usual for a series at each moment, from its own samples at the same time on earlier days. Busy mornings are
 * then usual in the morning, and only there. Pure, so it is tested on samples nobody picked.
 */
import { percentiles } from './latency';
import type { TimeRange } from './timeRange';
import { cleanPoints, lowerBound, pointsInRange, type TimeSeriesPoint, type TimeSeriesUsual } from './timeSeries';
import { DAY } from '../constants/time';

/** Fewer earlier days than this do not say what is usual. */
const FEWEST_DAYS = 5;
/** A few days never show all that is usual, so the fewer there are, the wider the range. At 8, about one ordinary sample in 20 is outside it after five days, and one in 50 after ten. */
const FEW = 8;
/** What was usual long ago may not be now. */
const MOST = 10;
/** How far from the same time a sample may be, as a part of a day: a quarter of an hour, for a day. */
const NEAR = 1 / 96;

/**
 * The range that a series is usually in at each of its samples, for its `usual`. It is worked out from one sample for each
 * of the ten days before: the nearest to the same time, within a quarter of an hour. It goes by the middle half of them, so
 * a bad day does not make the next one usual. The fewer days there are, the wider it is, and it is not known until there are five.
 *
 * @param every After how long it repeats, in milliseconds. Default a day. Give a week where weekends differ, or for one
 * sample a day.
 *
 * @example
 * ```tsx
 * const points = lastTwoWeeks;
 * <TimeSeriesChart range={today} series={[{ id: 'p95', label: 'p95', points, usual: usualRange(points) }]} />
 * ```
 */
export function usualRange(points: readonly TimeSeriesPoint[], { every = DAY }: { every?: number } = {}): TimeSeriesUsual[] {
  const known = cleanPoints(points).filter((point): point is readonly [number, number] => point[1] !== null);
  // The lowest there has been, up to each.
  let lowest = Infinity;
  const least = known.map(([, value]) => (lowest = Math.min(lowest, value)));
  return cleanPoints(points).map(([time]) => {
    const earlier = Array.from({ length: every > 0 ? MOST : 0 }, (_, i) => time - (i + 1) * every).flatMap((at) => {
      const next = lowerBound(known, at);
      const [before, after] = [known[next - 1], known[next]];
      const nearest = before && (!after || at - before[0] <= after[0] - at) ? before : after;
      return nearest && Math.abs(nearest[0] - at) <= every * NEAR ? [nearest[1]] : [];
    });
    if (earlier.length < FEWEST_DAYS) return [time, null, null];
    const [q1, q3] = percentiles(earlier, [25, 75]) as [number, number];
    const reach = 1.5 * (1 + FEW / earlier.length) * (q3 - q1);
    // What was never below zero is not usually below zero.
    return [time, least[lowerBound(known, time) - 1]! >= 0 ? Math.max(0, q1 - reach) : q1 - reach, q3 + reach];
  });
}

/** In order, with the lower one first, and not known where either is not a number. */
export function cleanUsual(usual: readonly TimeSeriesUsual[]): TimeSeriesUsual[] {
  return usual
    .filter(([time]) => Number.isFinite(time))
    .map(([time, low, high]): TimeSeriesUsual => (Number.isFinite(low) && Number.isFinite(high) ? [time, Math.min(low!, high!), Math.max(low!, high!)] : [time, null, null]))
    .sort((a, b) => a[0] - b[0]);
}

/** What is usual at any moment, on the straight lines between the ones that are given. Takes what `cleanUsual` returns. */
export function usualAt(usual: readonly TimeSeriesUsual[], time: number): readonly [low: number, high: number] | undefined {
  const next = lowerBound(usual, time);
  const [before, after] = [usual[usual[next]?.[0] === time ? next : next - 1], usual[next]];
  if (!before || !after || before[1] === null || after[1] === null) return undefined;
  const part = after[0] === before[0] ? 0 : (time - before[0]) / (after[0] - before[0]);
  const between = (i: 1 | 2) => before[i]! + (after[i]! - before[i]!) * part;
  return [between(1), between(2)];
}

/**
 * What is usual from one moment to another, for a band. It is given at each of `times` as well, so that the band is drawn
 * where `usualAt` says it is, also on an axis where a straight line is not one.
 */
export function usualAlong(usual: readonly TimeSeriesUsual[], range: TimeRange, times: readonly number[]): TimeSeriesUsual[] {
  if (usual.length === 0) return [];
  const given = pointsInRange(usual, range);
  const there = new Set(given.map(([time]) => time));
  const more = [...new Set([range.from, ...times, range.to])].filter((time) => !there.has(time));
  return [...given, ...more.map((time): TimeSeriesUsual => [time, ...(usualAt(usual, time) ?? [null, null] as const)])].sort((a, b) => a[0] - b[0]);
}

/** Where a value is beside what is usual at that moment. Nothing where that is not known. */
export function besideUsual(usual: readonly TimeSeriesUsual[], time: number, value: number) {
  const range = usualAt(usual, time);
  if (!range) return undefined;
  const [low, high] = range;
  return { low, high, where: value < low ? 'below' : value > high ? 'above' : 'inside' } as const;
}
