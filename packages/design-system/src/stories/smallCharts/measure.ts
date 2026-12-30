/** How a column of numbers is laid along an axis. */
export interface Scale {
  type?: 'number' | 'date';
  /** `log` gives each bar the same ratio instead of the same width, for numbers above zero that span several sizes. */
  scale?: 'linear' | 'log';
  /** Round steps for the axis, smallest first, when they are not tens: 60 on a duration in seconds. */
  steps?: readonly number[];
  /** The most bars to cut it into. */
  most?: number;
  format?: (value: number) => string;
}

/** A piece of an axis: where it sits, from 0 to 1, and what it is called. */
export interface Bin { x0: number; x1: number; name: string }
export interface ValueBin extends Bin { low: number; high: number }
export interface Tick { x: number; label: string }
export interface ValueAxis {
  bins: readonly ValueBin[]; ticks: readonly Tick[]; step: number;
  /** Where a value goes, from 0 to 1. Past either end is that end. */
  place: (value: number) => number;
  /** False for a value that has no place at all: zero or less on a log scale. */
  takes: (value: number) => boolean;
}

const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
const DATE_STEPS = [HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 7 * DAY, 28 * DAY, 91 * DAY, 364 * DAY];
const shortDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayAndTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export const sayDay = (time: number) => shortDay.format(time);
export const sayTime = (time: number) => dayAndTime.format(time);
export const percent = (share: number) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);
export const plain = (value: number) => (Math.round(value * 100) / 100).toLocaleString('en-GB');

/** A round step that cuts `span` into at most `most` pieces. */
export function stepFor(span: number, most: number, { type, steps = [] }: Pick<Scale, 'steps'> & { type?: string }): number {
  for (const step of type === 'date' ? DATE_STEPS : steps) if (span / step <= most) return step;
  const size = 10 ** Math.floor(Math.log10(span / most || 1));
  return [1, 2, 5, 10].map((m) => m * size).find((step) => span / step <= most) ?? size * 10;
}

/** The value a share `p` of a sorted list is under. */
export function quantile(sorted: readonly number[], p: number): number {
  const at = (sorted.length - 1) * p;
  const low = Math.floor(at);
  const next = sorted[low + 1];
  return next === undefined ? sorted[low]! : sorted[low]! + (next - sorted[low]!) * (at - low);
}
export const inOrder = (values: Iterable<number>) => [...values].sort((a, b) => a - b);
export const median = (values: Iterable<number>) => quantile(inOrder(values), 0.5);

/** Cuts the span of some values into bars of a round size. */
export function axisOf(values: readonly number[], { type = 'number', scale = 'linear', steps, most = 40, format }: Scale = {}): ValueAxis {
  const log = scale === 'log' && type === 'number';
  const takes = (value: number) => !log || value > 0;
  const used = values.filter(takes);
  if (used.length === 0) return { bins: [], ticks: [], step: 0, place: () => 0, takes };
  let [low, high] = [Infinity, -Infinity];
  for (const v of used) { low = Math.min(low, v); high = Math.max(high, v); }
  const say = format ?? (type === 'date' ? sayDay : plain);
  let edges: number[];
  let step = 0;
  if (log) {
    const top = high > low ? high : low * 2;
    edges = Array.from({ length: most + 1 }, (_, i) => low * (top / low) ** (i / most));
  } else {
    step = stepFor(high - low || 1, most - 1, { type, steps });
    const start = Math.floor(low / step) * step;
    edges = Array.from({ length: Math.floor((high - start) / step) + 2 }, (_, i) => start + i * step);
  }
  const count = edges.length - 1;
  const first = edges[0]!;
  const last = edges[count]!;
  const name = (i: number) => (type === 'date' ? (step < DAY ? sayTime : say)(edges[i]!) : `${say(edges[i]!)} to ${say(edges[i + 1]!)}`);
  const each = Math.ceil(count / 5);
  return {
    step, takes,
    place: (value) => Math.min(1, Math.max(0, log ? Math.log(Math.max(value, first) / first) / Math.log(last / first) : (value - first) / (last - first))),
    bins: Array.from({ length: count }, (_, i) => ({ x0: i / count, x1: (i + 1) / count, low: edges[i]!, high: edges[i + 1]!, name: name(i) })),
    ticks: Array.from({ length: count }, (_, i) => i).filter((i) => i % each === 0 && i / count <= 0.9).map((i) => ({ x: i / count, label: (type === 'date' && step < DAY ? sayTime : say)(edges[i]!) })),
  };
}

/** Sorts items into the bars their value falls in. The last bar takes its own upper edge. What the axis does not take is left out. */
export function group<T>(items: readonly T[], value: (item: T) => number, { bins, place, takes }: ValueAxis): T[][] {
  const out: T[][] = bins.map(() => []);
  for (const item of items) if (takes(value(item))) out[Math.min(bins.length - 1, Math.floor(place(value(item)) * bins.length + 1e-9))]?.push(item);
  return out;
}

/** The middle half of some values, and the one in the middle. */
export interface Middle { low: number; mid: number; high: number }
export function middle(values: Iterable<number>): Middle | undefined {
  const list = inOrder(values);
  return list.length === 0 ? undefined : { low: quantile(list, 0.25), mid: quantile(list, 0.5), high: quantile(list, 0.75) };
}

/** Each value and how often it occurs, the most common first. */
export function tally<T>(items: readonly T[], of: (item: T) => string): Array<{ key: string; value: number }> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(of(item), (counts.get(of(item)) ?? 0) + 1);
  return [...counts].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
}

/** Ranks from 1, with ties sharing their mean. */
export function ranks(values: readonly number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(values.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j < order.length && order[j]![0] === order[i]![0]) j++;
    for (let k = i; k < j; k++) out[order[k]![1]] = (i + 1 + j) / 2;
    i = j;
  }
  return out;
}

/** The stretch of rows that is least like the rest, and by how many standard deviations. */
export interface Drift { z: number; from: number; to: number }

/** Tries every window of up to 24 equal parts, so it finds a short burst as well as a long drift. Shares are 1 and 0, and numbers are compared by rank. */
export function drift(hits: readonly number[], kind: 'share' | 'number'): Drift {
  const total = hits.length;
  const groups = Math.min(24, Math.floor(total / 10));
  const best: Drift = { z: 0, from: 0, to: total };
  if (groups < 3) return best;
  const list = kind === 'number' ? ranks(hits) : hits;
  const sums = [0];
  for (const value of list) sums.push(sums.at(-1)! + value);
  const mean = sums[total]! / total;
  // A handful of hits always sits in some window. Ten is the fewest that can be said to gather.
  if (kind === 'share' && Math.min(sums[total]!, total - sums[total]!) < 10) return best;
  const spread = kind === 'number' ? (total * (total + 1)) / 12 : mean * (1 - mean);
  if (spread <= 0) return best;
  const cut = (g: number) => Math.floor((g * total) / groups);
  for (let a = 0; a < groups; a++) {
    for (let b = a + 1; b <= groups; b++) {
      const [from, to] = [cut(a), cut(b)];
      if (to - from > total / 2) break;
      const z = Math.abs((sums[to]! - sums[from]!) / (to - from) - mean) / Math.sqrt(spread * (1 / (to - from) - 1 / total));
      if (z > best.z) Object.assign(best, { z, from, to });
    }
  }
  return best;
}
