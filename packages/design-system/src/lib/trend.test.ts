import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { acrossTrend, trendOf } from './trend';

const whole = (most: number) => fc.integer({ min: -most, max: most });
const slope = whole(50).filter((value) => value !== 0);
/** Points on a line, and some put anywhere. */
const mostlyOnALine = fc.record({ slope, start: whole(1000), count: fc.integer({ min: 20, max: 60 }) })
  .chain((line) => fc.record({ line: fc.constant(line), odd: fc.dictionary(fc.integer({ min: 0, max: line.count - 1 }).map(String), whole(1e6), { maxKeys: Math.floor(line.count / 10) }) }))
  .map(({ line, odd }) => ({ line, points: Array.from({ length: line.count }, (_, x) => ({ x, y: odd[x] ?? line.start + line.slope * x })) }));
/** Points that lean one way, more or less. */
const leaning = fc.tuple(whole(3), fc.array(fc.record({ x: whole(100), off: whole(100) }), { maxLength: 40 })).map(([lean, points]) => points.map(({ x, off }) => ({ x, y: lean * x + off })));

describe('trendOf', () => {
  it('finds the line that most points are on, wherever one in ten of them is', async () => {
    await fc.assert(fc.property(mostlyOnALine, ({ line, points }) => {
      expect(trendOf(points)).toEqual({ slope: line.slope, start: line.start });
    }));
  });

  it('is the same in any order, and turns over with the points', async () => {
    await fc.assert(fc.property(leaning.chain((points) => fc.tuple(fc.constant(points), fc.shuffledSubarray(points, { minLength: points.length }))), ([points, mixed]) => {
      const found = trendOf(points);
      expect(trendOf(mixed)).toEqual(found);
      const over = trendOf(points.map(({ x, y }) => ({ x, y: -y })));
      expect(over === undefined).toBe(found === undefined);
      if (found) expect(over!.slope).toBeCloseTo(-found.slope);
    }));
  });

  it('finds none in points with no direction', () => {
    // The same numbers each time, spread so that neither tells anything about the other.
    const spread = (step: number, from: number, count: number) => Array.from({ length: count }, (_, i) => ((from + 1) * 0.37 + step * (i + 1)) % 1);
    const sets = Array.from({ length: 200 }, (_, from) => { const count = 8 + (from % 60); const y = spread(0.569840291, from, count); return spread(0.754877666, from, count).map((x, i) => ({ x, y: y[i]! })); });
    expect(sets.filter((points) => trendOf(points)).length).toBeLessThan(10);
    const ring = Array.from({ length: 60 }, (_, i) => ({ x: Math.cos(i), y: Math.sin(i) }));
    expect(trendOf(ring)).toBeUndefined();
  });

  it('finds none in too few, in one place, or on a level line', () => {
    const line = (count: number, y: (i: number) => number) => Array.from({ length: count }, (_, i) => ({ x: i, y: y(i) }));
    expect(trendOf([])).toBeUndefined();
    expect(trendOf(line(7, (i) => i))).toBeUndefined();
    expect(trendOf(line(8, (i) => i))).toEqual({ slope: 1, start: 0 });
    expect(trendOf(line(40, () => 5))).toBeUndefined();
    expect(trendOf(line(40, (i) => i).map(({ y }) => ({ x: 3, y })))).toBeUndefined();
  });

  it('is not led by a pattern in which points come', () => {
    for (const every of [5, 10, 17]) for (const count of [3991, 4000, 9000]) {
      const points = Array.from({ length: count }, (_, x) => ({ x, y: x % every === 0 ? 2 * count - x : x }));
      expect(trendOf(points)?.slope, `${every} ${count}`).toBeCloseTo(1, 1);
    }
  });

  it('says the same of thousands of points', () => {
    const points = Array.from({ length: 20_000 }, (_, i) => ({ x: i, y: 3 * i + 7 + (i % 11 === 0 ? 1e6 : 0) }));
    expect(trendOf(points)).toEqual({ slope: 3, start: 7 });
  });
});

describe('acrossTrend', () => {
  it('stays on the line and inside the chart', async () => {
    await fc.assert(fc.property(slope, whole(1000), fc.tuple(whole(100), whole(100)).filter(([a, b]) => a < b), fc.tuple(whole(2000), whole(2000)).filter(([a, b]) => a < b), (steep, start, xs, ys) => {
      const ends = acrossTrend({ slope: steep, start }, xs, ys);
      const inside = Array.from({ length: 101 }, (_, i) => xs[0] + ((xs[1] - xs[0]) * i) / 100).filter((x) => start + steep * x > ys[0] && start + steep * x < ys[1]);
      if (!ends) { expect(inside).toEqual([]); return; }
      for (const { x, y } of ends) {
        expect(y).toBeCloseTo(start + steep * x);
        expect(x >= xs[0] && x <= xs[1] && y >= ys[0] && y <= ys[1]).toBe(true);
      }
      // It is not cut where it need not be.
      for (const x of inside) expect(x >= ends[0].x - 1e-9 && x <= ends[1].x + 1e-9).toBe(true);
    }));
  });
});
