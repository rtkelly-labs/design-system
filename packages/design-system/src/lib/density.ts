/** The shape of some numbers, and room for a dot for each. Pure, so both are tested on numbers nobody picked. */
import { percentiles } from './latency';

/**
 * How many of the values are near each place, from 0 to 1, where the most are. How near is near comes from how spread out
 * they are, by Silverman's rule. `least` is the smallest it can be, for values that are all the same.
 */
export function densityOf(values: readonly number[], places: readonly number[], least: number): number[] {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const spread = Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
  const [q1, q3] = percentiles([...values].sort((a, b) => a - b), [25, 75]) as [number, number];
  // Where half of them are the same, the quarters say nothing of the rest.
  const near = Math.max(least, 0.9 * Math.min(spread, (q3 - q1) / 1.34 || spread) * values.length ** -0.2);
  const heights = places.map((place) => values.reduce((sum, value) => sum + Math.exp(-(((place - value) / near) ** 2) / 2), 0));
  const most = heights.reduce((a, b) => Math.max(a, b), 0);
  return heights.map((height) => (most > 0 ? height / most : 0));
}

/**
 * Which line each dot is on, so that none covers another: 0 is the middle one, 1 and -1 are beside it. `at` is in order.
 * Where all of `lines` are taken, a dot goes where it covers the least of one.
 */
export function swarm(at: readonly number[], size: number, lines: number): number[] {
  // The middle first, then out from it to both sides in turn.
  const order = Array.from({ length: lines }, (_, i) => (i % 2 === 0 ? -i / 2 : (i + 1) / 2));
  const ends = order.map(() => -Infinity);
  return at.map((x) => {
    const free = ends.findIndex((end) => end <= x);
    const line = free >= 0 ? free : ends.indexOf(Math.min(...ends));
    ends[line] = x + size;
    return order[line]! + 0;
  });
}
