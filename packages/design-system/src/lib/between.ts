/**
 * Data part of the way from one state to another, for a chart that moves.
 *
 * A chart draws the data it is given and has no clock. What moves it is a
 * caller that knows how far along it is: a video frame, a scroll position, a
 * timer. `moment` is that, 0 at the start and 1 at the end, with any easing
 * already in it. Both ends are exact, so a chart at rest is given its own data.
 *
 * Hold the chart's axis while it moves, or the axis follows the data:
 * `valueDomain` on `BarChart`, a `[min, max]` `yDomain` on `TimeSeriesChart`.
 */
import type { BarChartDatum } from '../components/BarChart';
import type { TimeSeries } from './timeSeries';

/** A chart draws a value that is not finite as a gap, so it is nowhere to start from. */
const isValue = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);

const between = (from: number, to: number, moment: number): number => from * (1 - moment) + to * moment;

const nameOf = (bar: BarChartDatum) => JSON.stringify([bar.label, bar.series]);

/**
 * Bars on their way to `to`, matched by label and series. One that `from` does not have grows from zero, so `[]`
 * grows them all; one that only `from` has is not drawn.
 */
export function barsBetween(from: readonly BarChartDatum[], to: readonly BarChartDatum[], moment: number): BarChartDatum[] {
  const start = new Map(from.map((bar) => [nameOf(bar), bar.value]));
  return to.map((bar) => ({ ...bar, value: between(start.get(nameOf(bar)) ?? 0, bar.value, moment) }));
}

/**
 * Lines on their way to `to`, series matched by id and samples by time. A series that `from` does not have
 * grows from zero. A sample it does not have, or has as a gap, is at its end value throughout, and a gap in `to` is one.
 */
export function seriesBetween(from: readonly TimeSeries[], to: readonly TimeSeries[], moment: number): TimeSeries[] {
  const starts = new Map(from.map((entry) => [entry.id, new Map(entry.points)]));
  return to.map((entry) => {
    const start = starts.get(entry.id);
    return {
      ...entry,
      points: entry.points.map(([time, value]) => {
        if (value === null) return [time, null] as const;
        const first = start ? start.get(time) : 0;
        return [time, between(isValue(first) ? first : value, value, moment)] as const;
      }),
    };
  });
}
