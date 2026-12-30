import { seeded } from '../../data/fixtures.ts';
import { draw, GENES, HALF, LAND, PLACES_FOR_TALLEST, SIDES } from './peaks.ts';
import type { Landscape, Peak, Wish } from './peaks.ts';

/** How the picture is framed beside the words, and under them on a phone, where only the right of it shows. `Picture` sets the same numbers. */
const FRAMES = [
  { width: 1440, height: 844, land: 1, half: HALF.across },
  { width: 390, height: 335, land: 2.3, half: 0.3 },
] as const;

/** 1 from `least` to `most`, falling to 0 over `soft` on either side. */
const within = (value: number, least: number, most: number, soft: number) =>
  Math.max(0, 1 - Math.max(least - value, value - most, 0) / soft);

/** Points spread evenly over a disc of radius 1. */
const DISC = Array.from({ length: 15 * 15 }, (_, i) => [((i % 15) - 7) / 7.5, (Math.floor(i / 15) - 7) / 7.5] as const)
  .filter(([x, y]) => x * x + y * y <= 1);

/** What is judged in a picture, each from 0 to 1. The numbers were set by looking at many of them. */
export function judge({ far, near, sun }: Landscape): Record<string, number>[] {
  const all = [...far, ...near];
  const byHeight = [...far].sort((a, b) => b.high - a.high) as [Peak, Peak, Peak];
  return FRAMES.map(({ width, height, land, half }) => {
    const x = (at: number) => width - (1 - at / LAND.width) * land * width;
    const up = (high: number) => (high / LAND.height) * height;
    const shapes = all.map((peak) => ({ x: x(peak.at), up: up(peak.high), left: (peak.left / LAND.width) * land * width, right: (peak.right / LAND.width) * land * width }));
    const over = (at: number, but?: number) =>
      shapes.reduce((most, one, i) => (i === but ? most : Math.max(most, one.up * (1 - (at < one.x ? (one.x - at) / one.left : (at - one.x) / one.right)))), 0);
    const r = half * sun.size * width;
    const [cx, cy] = [x(sun.x * LAND.width), (1 - sun.y) * height];

    const shows = DISC.map(([dx, dy]) => cx + dx * r < width && over(cx + dx * r) < cy - dy * r);
    const share = (of: (y: number) => boolean) => {
      const points = shows.filter((_, i) => of(DISC[i]![1]));
      return points.filter(Boolean).length / points.length;
    };
    /** How far a mountain's top is from the middle of the sun, in radiuses. */
    const reach = shapes.slice(0, far.length).map((one) => Math.hypot(one.x - cx, one.up - cy) / r);
    const lead = shapes[far.indexOf(byHeight[0])]!;

    return {
      // Most of the sun shows, some of its bars with it, and yet something stands in front.
      seen: within(share(() => true), 0.58, 0.78, 0.25),
      bars: within(share((y) => y > 0), 0.35, 0.7, 0.3),
      // A top is well inside the sun but not in the middle of it, and none only touches its edge.
      meets: Math.max(...reach.map((d) => within(d, 0.25, 0.7, 0.35))),
      clear: Math.min(...reach.map((d, i) => Math.min(1, Math.abs(d - 1) / (shapes[i] === lead ? 0.3 : 0.16)))),
      // It is not cut by the side of the page.
      round: within((cx - r) / width, 0, 1, 0.08) * within((cx + r) / width, 0, 1, 0.08),
      // The sun is about as large as the mountain is tall, neither a coin nor a wall.
      scale: within((2 * r) / lead.up, 0.8, 1.1, 0.2),
      // One mountain leads, and the other two are not a pair.
      leads: within(byHeight[0].high / byHeight[1].high, 1.2, 1.6, 0.18),
      apart: Math.min(1, (byHeight[1].high - byHeight[2].high) / 45),
      // Nor is that one cut by the side of the page.
      whole: within(lead.x / width, 0, 0.93, 0.06),
      // No top is only just hidden or only just shows.
      tops: Math.min(...shapes.map((one, i) => (one.x < 0 || one.x > width ? 1 : Math.min(1, Math.abs(one.up - over(one.x, i)) / (height * 0.03))))),
    };
  });
}

/** How well a picture holds together, from 0 to 1. One bad fault counts for more than several good points. */
export function appeal(landscape: Landscape): number {
  const marks = judge(landscape).flatMap((frame) => Object.values(frame));
  return Math.exp(marks.reduce((sum, mark) => sum + Math.log(0.1 + 0.9 * mark), 0) / marks.length);
}

/** Enough steps that a longer walk is hardly better. */
export const STEPS = 240;

/**
 * One landscape for each seed: the same one every time, on the server and in the browser.
 *
 * The seed draws one at random and then goes for a walk: it nudges a few things at a time and keeps
 * what looks no worse. Each seed starts somewhere else, so they end in different places. What `wish` asks for is never
 * walked away from, and the rest is arranged round it.
 */
export function landscape(seed: number, wish: Wish = {}, steps = STEPS): Landscape {
  const { next, pick } = seeded(seed);
  // Both are always drawn, so asking for one leaves the rest of the seed's numbers as they were.
  const [tallest, light] = [pick(PLACES_FOR_TALLEST), pick(SIDES)];
  const asked = { sun: wish.sun, tallest: wish.tallest ?? tallest, light: wish.light ?? light };
  let genes = Array.from({ length: GENES }, next);
  let best = draw(genes, asked);
  let mark = appeal(best);
  for (let step = 0; step < steps; step++) {
    // Long strides first, then short ones.
    const stride = 0.5 * (1 - step / steps) + 0.05;
    const tried = genes.map((gene) => (next() < 0.12 ? Math.min(1, Math.max(0, gene + (next() * 2 - 1) * stride)) : gene));
    const other = draw(tried, asked);
    const worth = appeal(other);
    if (worth >= mark) [genes, best, mark] = [tried, other, worth];
  }
  return best;
}
