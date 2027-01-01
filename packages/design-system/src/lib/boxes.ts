/**
 * What a box stands for: where the middle half of some numbers is, how far the rest usually go, and the ones that are
 * further out. Pure, so it is tested on numbers nobody picked.
 */
import { percentiles } from './latency';

/** Fewer than this have no quarters worth drawing, so each is drawn instead. */
export const FEWEST = 8;

export interface BoxSummary {
  /** The smallest that is not far out. */
  low: number;
  /** A quarter of them are smaller. */
  q1: number;
  median: number;
  /** A quarter of them are larger. */
  q3: number;
  /** The largest that is not far out. */
  high: number;
  /** The ones past `low` and `high`, where they are known. */
  outside?: readonly number[];
  /** How many there are of all of them. */
  count?: number;
}

/** Far out is past the box by more than one and a half times its length, which is Tukey's rule. `undefined` when there is no number. */
export function summarise(values: readonly number[]): BoxSummary | undefined {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0) return undefined;
  const [q1, median, q3] = percentiles(sorted, [25, 50, 75]) as [number, number, number];
  const reach = 1.5 * (q3 - q1);
  const near = sorted.filter((value) => value >= q1 - reach && value <= q3 + reach);
  return {
    low: Math.min(q1, near[0]!),
    q1,
    median,
    q3,
    high: Math.max(q3, near[near.length - 1]!),
    outside: sorted.filter((value) => value < q1 - reach || value > q3 + reach),
    count: sorted.length,
  };
}

/** How much of the axis the boxes have to have. With less, the largest that are far out are counted and not drawn. */
const SHARE = 0.4;

/**
 * What the axis runs between. It starts at zero where the numbers start near it. One number far larger than the rest
 * would leave every box too small to compare, so then it ends a little past the last that is not far out.
 */
export function boxDomain(boxes: readonly BoxSummary[]): [low: number, high: number] {
  const outside = boxes.flatMap((box) => box.outside ?? []);
  const smallest = [...outside, ...boxes.map((box) => box.low)].reduce((a, b) => Math.min(a, b));
  const near = boxes.map((box) => box.high).reduce((a, b) => Math.max(a, b));
  const far = outside.reduce((a, b) => Math.max(a, b), near);
  const low = smallest > 0 && smallest < near / 3 ? 0 : smallest;
  if (far === low) return [low - 1, low + 1];
  return [low, near > low && near - low < SHARE * (far - low) ? near + 0.15 * (near - low) : far];
}
