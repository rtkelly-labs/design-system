/**
 * What a box stands for: where the middle half of some numbers is, how far the rest usually go, and the ones that are
 * further out. Pure, so it is tested on numbers nobody picked.
 */
import { percentiles } from './latency';

/** Fewer than this have no quarters worth drawing, so each is drawn instead. */
export const FEWEST_FOR_BOX = 8;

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

/** A summary from somewhere else, or `undefined` when one of its five is not a number, as where a database had none to count. */
export function numbersOf(summary: BoxSummary): BoxSummary | undefined {
  const { low, q1, median, q3, high, outside } = summary;
  return [low, q1, median, q3, high].every(Number.isFinite) ? { ...summary, outside: outside?.filter(Number.isFinite) } : undefined;
}

/** How much of the axis the boxes and their whiskers have to have. With less, the ones furthest out are counted and not drawn. */
const SHARE = 0.4;

/**
 * What the axis runs between. It starts at zero where the numbers start near it. One number far from the rest would leave
 * every box too small to compare, so then the axis ends a little past the last that is not far out. The side that goes
 * further is cut first, and the other only when that is not enough.
 */
export function boxDomain(boxes: readonly BoxSummary[]): [low: number, high: number] {
  const ends = (values: readonly number[]) => values.reduce(([least, most], value) => [Math.min(least, value), Math.max(most, value)] as const, [Infinity, -Infinity] as const);
  const [from, to] = ends(boxes.flatMap((box) => [box.low, box.high]));
  const [least, most] = ends([from, to, ...boxes.flatMap((box) => box.outside ?? [])]);
  const start = least > 0 && least < to / 3 ? 0 : least;
  if (most === start) return [start - 1, start + 1];
  const length = to - from;
  const [low, high] = [from - 0.15 * length, to + 0.15 * length];
  const choices: [number, number][] = [[start, most], most - to >= from - least ? [start, high] : [low, most], [low, high]];
  return choices.find((each) => length === 0 || length >= SHARE * (each[1] - each[0])) ?? [low, high];
}
