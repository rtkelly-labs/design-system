/**
 * The way points go together: a line through them, or nothing where they have no direction. A few points far from the
 * rest hardly move it, because the line has the middle one of all the slopes from one point to another (Theil and Sen).
 * Pure, so it is tested on points nobody picked.
 */
import { percentile } from './latency';

/** Through `start` where x is zero. */
export interface Trend { slope: number; start: number }
interface At { x: number; y: number }

/** Fewer than this can line up by chance. */
const FEWEST_FOR_TREND = 8;
/** Each is compared with every other, so of more than this one is taken from each of as many equal parts, left to right. */
const MOST = 400;
/** How many more pairs have to go one way than the other, as a part of all of them. Any less says too little about one point. */
const CLEAR = 0.2;
/** How far from chance that has to be, in standard deviations. Of 80 sets of points with no direction, about one goes as far. */
const SURE = 2.5;

export function trendOf(points: readonly At[]): Trend | undefined {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  // Another place in each part: every tenth point could be one of a kind.
  const some = sorted.length <= MOST ? sorted : Array.from({ length: MOST }, (_, i) => sorted[Math.floor(((i + ((i * 0.618034) % 1)) * sorted.length) / MOST)]!);
  const n = some.length;
  const slopes: number[] = [];
  let balance = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const [a, b] = [some[i]!, some[j]!];
      if (a.x === b.x) continue;
      slopes.push((b.y - a.y) / (b.x - a.x));
      balance += Math.sign(b.y - a.y);
    }
  }
  const chance = Math.sqrt((n * (n - 1) * (2 * n + 5)) / 18);
  if (n < FEWEST_FOR_TREND || Math.abs(balance) < CLEAR * slopes.length || Math.abs(balance) < SURE * chance) return undefined;
  const slope = percentile(slopes, 50);
  const start = percentile(some.map((point) => point.y - slope * point.x), 50);
  return slope !== 0 && Number.isFinite(slope) && Number.isFinite(start) ? { slope, start } : undefined;
}

/** The two ends of a trend from one x to another, cut where it leaves `low` to `high`. */
export function acrossTrend({ slope, start }: Trend, [from, to]: readonly [number, number], [low, high]: readonly [number, number]): readonly [At, At] | undefined {
  const edges = [low, high].map((y) => (y - start) / slope).sort((a, b) => a - b) as [number, number];
  const [left, right] = [Math.max(from, edges[0]), Math.min(to, edges[1])];
  const at = (x: number) => ({ x, y: Math.min(high, Math.max(low, start + slope * x)) });
  return left < right ? [at(left), at(right)] : undefined;
}
