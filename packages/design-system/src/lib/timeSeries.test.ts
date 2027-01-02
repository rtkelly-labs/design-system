import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clearOfLines } from './chartText';
import {
  areaPath,
  cleanPoints,
  clipPoints,
  fittedDomain,
  formatMetric,
  linePath,
  logDomain,
  nearestIndex,
  nearestTimeIndex,
  nudgeLabels,
  pointsAlong,
  pointsInRange,
  resolveTimeDomain,
  splitRuns,
  stackSeries,
  summarisePoints,
  valueDomain,
  withUnit,
  type TimeSeriesPoint,
} from './timeSeries';

const pts: TimeSeriesPoint[] = [[0, 1], [10, 2], [20, null], [30, 4], [40, 5]];

describe('timeSeries', () => {
  it('cleans points: sorts, drops bad times, turns bad values into gaps', () => {
    expect(cleanPoints(pts)).toBe(pts);
    expect(cleanPoints([[20, 2], [Number.NaN, 1], [10, Number.POSITIVE_INFINITY]])).toEqual([[10, null], [20, 2]]);
  });

  it('resolves the domain: explicit, shared, extent, widened when zero-width', () => {
    const series = [{ points: pts }];
    expect(resolveTimeDomain({ from: 5, to: 1 }, { from: 0, to: 100 }, series)).toEqual({ from: 1, to: 5 });
    expect(resolveTimeDomain(undefined, { from: 0, to: 100 }, series)).toEqual({ from: 0, to: 100 });
    expect(resolveTimeDomain(undefined, null, series)).toEqual({ from: 0, to: 40 });
    expect(resolveTimeDomain(undefined, null, [{ points: [[1000, 1]] }])).toEqual({ from: -29_000, to: 31_000 });
    expect(resolveTimeDomain(undefined, null, [])).toBeNull();
  });

  it('clips with one neighbour either side, and filters strictly in range', () => {
    expect(pointsInRange(pts, { from: 10, to: 30 }).map(([time]) => time)).toEqual([10, 20, 30]);
    expect(clipPoints(pts, { from: 15, to: 25 }).map(([time]) => time)).toEqual([10, 20, 30]);
  });

  it('finds the nearest point, earlier on a tie', () => {
    expect(nearestIndex(pts, 14)).toBe(1);
    expect(nearestIndex(pts, 15)).toBe(1);
    expect(nearestIndex(pts, 16)).toBe(2);
    expect(nearestIndex(pts, -100)).toBe(0);
    expect(nearestIndex(pts, 1000)).toBe(4);
    expect(nearestIndex([], 1)).toBe(-1);
    expect(nearestTimeIndex([0, 10, 20], 6)).toBe(1);
    expect(nearestTimeIndex([], 6)).toBe(-1);
  });

  it('stacks on the union of times, a gap adding nothing', () => {
    const { times, layers } = stackSeries([[[0, 1], [10, 2]], [[0, 3], [10, null], [20, 1]]]);
    expect(times).toEqual([0, 10, 20]);
    expect(layers[1]!.map((point) => [point.y0, point.y1, point.value])).toEqual([[1, 4, 3], [2, 2, null], [0, 1, 1]]);
  });

  it('summarises non-null values', () => {
    expect(summarisePoints(pts)).toEqual({ min: 1, max: 5, latest: 5, latestTime: 40, count: 4 });
    expect(summarisePoints([[0, null]])).toBeNull();
  });

  it('computes value domains', () => {
    expect(valueDomain([3, 7], [10])).toEqual([0, 10]);
    expect(valueDomain([-2, 4])).toEqual([-2, 4]);
    expect(valueDomain([])).toEqual([0, 1]);
    expect(fittedDomain([10, 20])).toEqual([9.5, 20.5]);
    expect(fittedDomain([5, 5])).toEqual([4, 6]);
    expect(logDomain([0, -1, 10, 1000])).toEqual([10, 1000]);
    expect(logDomain([0])).toEqual([1, 10]);
  });

  it('formats values compactly', () => {
    expect(formatMetric(0)).toBe('0');
    expect(formatMetric(950)).toBe('950');
    expect(formatMetric(1234)).toBe('1.23k');
    expect(formatMetric(3_400_000)).toBe('3.4M');
    expect(formatMetric(0.04213)).toBe('0.0421');
    expect(formatMetric(Number.NaN)).toBe('—');
    expect(withUnit('42', '%')).toBe('42%');
    expect(withUnit('42', 'ms')).toBe('42 ms');
    expect(withUnit('42', undefined)).toBe('42');
  });

  it('moves a value to the next unit when it rounds up to 1000', () => {
    expect([999.4, 999.5, 999_499, 999_500, -999_500, 999.6e6].map(formatMetric)).toEqual(['999', '1k', '999k', '1M', '-1M', '1G']);
  });

  it('builds paths per run and curve', () => {
    const run = [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }];
    expect(linePath([run])).toBe('M0,0L10,10L20,0');
    expect(linePath([run], 'step')).toBe('M0,0L5,0L5,10L15,10L15,0L20,0');
    const monotone = linePath([run], 'monotone');
    expect(monotone.startsWith('M0,0C')).toBe(true);
    // A peak gets a flat tangent: no overshoot above y=10.
    expect(monotone).toContain(',10,10');
    // Closed, so that a reading between two gaps is a dot and not nothing.
    expect(linePath([[{ x: 0, y: 0 }], [{ x: 5, y: 5 }, { x: 6, y: 6 }]])).toBe('M0,0ZM5,5L6,6');
    expect(areaPath([[{ x: 0, y0: 10, y1: 2 }, { x: 10, y0: 10, y1: 4 }]])).toBe('M0,2L10,4L10,10L0,10Z');
  });

  it('splits runs on undefined items', () => {
    expect(splitRuns([1, 0, 2, 3, 0, 0, 4], (n) => n > 0)).toEqual([[1], [2, 3], [4]]);
  });

  it('nudges labels apart within bounds, keeping input order', () => {
    expect(nudgeLabels([50, 52, 10], 12, 0, 100)).toEqual([50, 62, 10]);
    expect(nudgeLabels([99, 98], 12, 0, 100)).toEqual([100, 88]);
  });
});

describe('for any points', () => {
  const time = fc.integer({ min: 0, max: 60 });
  const value = fc.option(fc.integer({ min: -100, max: 100 }));
  const points = fc.array(fc.tuple(time, value), { maxLength: 20 }).map((all): ReadonlyArray<TimeSeriesPoint> => cleanPoints(all));

  it('cleans to points in time order, and has nothing left to clean', async () => {
    const raw = fc.array(fc.tuple(fc.oneof(time, fc.constant(NaN)), fc.oneof(value, fc.constant(Infinity))), { maxLength: 20 });
    await fc.assert(fc.property(raw, (all) => {
      const clean = cleanPoints(all);
      expect(clean).toHaveLength(all.filter(([at]) => Number.isFinite(at)).length);
      expect(clean.every(([at], index) => index === 0 || at >= clean[index - 1]![0])).toBe(true);
      expect(cleanPoints(clean)).toBe(clean);
    }));
  });

  it('takes what a plain filter takes, and at most one neighbour more on each side', async () => {
    await fc.assert(fc.property(points, time, time, (all, one, other) => {
      const range = { from: Math.min(one, other), to: Math.max(one, other) };
      const inside = all.filter(([at]) => at >= range.from && at <= range.to);
      const before = all.filter(([at]) => at < range.from).slice(-1);
      const after = all.filter(([at]) => at > range.to).slice(0, 1);
      expect(pointsInRange(all, range)).toEqual(inside);
      expect(clipPoints(all, range)).toEqual([...before, ...inside, ...after]);
    }));
  });

  it('finds a point as near as any', async () => {
    await fc.assert(fc.property(points, time, (all, at) => {
      const gaps = all.map(([each]) => Math.abs(each - at));
      const nearest = all.length ? Math.min(...gaps) : undefined;
      expect(gaps[nearestIndex(all, at)]).toBe(nearest);
      expect(gaps[nearestTimeIndex(all.map(([each]) => each), at)]).toBe(nearest);
    }));
  });

  it('stacks each band on the one below, up to the total', async () => {
    await fc.assert(fc.property(fc.array(fc.uniqueArray(fc.tuple(time, value), { selector: ([at]) => at, maxLength: 12 }), { minLength: 1, maxLength: 5 }), (series) => {
      const { times, layers } = stackSeries(series);
      times.forEach((at, column) => {
        const total = series.reduce((sum, each) => sum + (each.find(([when]) => when === at)?.[1] ?? 0), 0);
        expect(layers.map((layer) => layer[column]!.y0)).toEqual([0, ...layers.slice(0, -1).map((layer) => layer[column]!.y1)]);
        expect(layers.at(-1)![column]!.y1).toBe(total);
      });
    }));
  });

  it('spreads labels apart inside the space, in the order they were wanted', async () => {
    const wanted = fc.array(fc.integer({ min: -50, max: 250 }), { maxLength: 10 });
    await fc.assert(fc.property(wanted, (all) => {
      const placed = nudgeLabels(all, 12, 0, 200);
      const down = all.map((y, index) => ({ y, index })).sort((a, b) => a.y - b.y || a.index - b.index).map(({ index }) => placed[index]!);
      expect(down.every((y, index) => y >= 0 && y <= 200 && (index === 0 || y - down[index - 1]! >= 12))).toBe(true);
    }));
  });
});

describe('pointsAlong', () => {
  const run = fc.array(fc.tuple(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 0, max: 200 })), { minLength: 1, maxLength: 20 }).map((steps) => {
    let x = 0;
    return steps.map(([by, y]) => ({ x: (x += by), y }));
  });
  it('turns the corners of steps, and leaves straight lines alone', () => {
    const line = [{ x: 0, y: 90 }, { x: 400, y: 10 }];
    expect(pointsAlong([line], 'step', 400)).toEqual([[line[0], { x: 200, y: 90 }, { x: 200, y: 10 }, line[1]]]);
    expect(pointsAlong([line], 'linear', 400)).toEqual([line]);
  });
  it('keeps words off a curve as it is drawn, however steep it is', async () => {
    const tall = fc.array(fc.tuple(fc.integer({ min: 1, max: 400 }), fc.integer({ min: -2000, max: 2000 })), { minLength: 3, maxLength: 8 }).map((steps) => {
      let x = 0;
      return steps.map(([by, y]) => ({ x: (x += by), y }));
    });
    await fc.assert(fc.property(tall, fc.integer({ min: 20, max: 200 }), fc.integer({ min: 12, max: 200 }), (points, wide, y) => {
      const right = clearOfLines(pointsAlong([points], 'monotone', 504), wide, y, 500);
      if (right === 500) return;
      let from = points[0]!;
      for (const [, ...handles] of linePath([points], 'monotone').matchAll(/C([^,]+),([^,]+),([^,]+),([^,]+),([^,]+),([^,MC]+)/g)) {
        const [, y1, , y2, x, end] = handles.map(Number) as [number, number, number, number, number, number];
        for (let t = 0; t <= 1; t += 0.005) {
          const s = 1 - t;
          const at = s ** 3 * from.y + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t ** 3 * end;
          const along = from.x + t * (x - from.x);
          expect(along > right - wide && along < right && at > y - 12 && at < y + 4).toBe(false);
        }
        from = { x, y: end };
      }
    }), { numRuns: 300, examples: [[[{ x: 0, y: 2000 }, { x: 400, y: 100 }, { x: 500, y: 2000 }], 80, 110]] });
  });
  it('has no more places than the chart has room for, however far its readings are', () => {
    const day = 1e12;
    const [along] = pointsAlong([[{ x: -day, y: 10 }, { x: 250, y: 90 }, { x: day, y: 40 }]], 'monotone', 500);
    expect(along!.length).toBeLessThan(140);
  });
  it('goes where the line is drawn, whatever its curve', async () => {
    await fc.assert(fc.property(run, fc.constantFrom('linear' as const, 'step' as const, 'monotone' as const), (points, curve) => {
      const along = pointsAlong([points], curve, 800)[0]!;
      // Every corner and end that is in the path, without the handles of its curves.
      const drawn = [...linePath([points], curve).matchAll(/(?:[ML]|C(?:[^,]+,){4})([^,MLCZ]+),([^,MLCZ]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const);
      for (const [x, y] of drawn) expect(Math.min(...along.map((point) => Math.hypot(point.x - x, point.y - y)))).toBeLessThan(0.02);
      for (const [k, to] of points.slice(1).entries()) {
        const from = points[k]!;
        for (const point of along.filter(({ x }) => x > from.x && x < to.x)) {
          expect(point.y).toBeGreaterThanOrEqual(Math.min(from.y, to.y) - 1e-6);
          expect(point.y).toBeLessThanOrEqual(Math.max(from.y, to.y) + 1e-6);
        }
      }
    }), { numRuns: 500 });
  });
});
