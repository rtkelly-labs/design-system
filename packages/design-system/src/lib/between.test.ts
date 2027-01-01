import { describe, expect, it } from 'vitest';

import { barsBetween, seriesBetween } from './between';

const values = (bars: readonly { value: number }[]) => bars.map((bar) => bar.value);

describe('barsBetween', () => {
  const from = [{ label: 'b', value: 0.1 }, { label: 'a', value: -4 }, { label: 'gone', value: 9 }];
  const to = [{ label: 'a', value: 8, accent: 'danger' as const }, { label: 'b', value: 0.7 }, { label: 'new', value: 6 }];

  it('matches bars by label, and is exact at both ends', () => {
    expect(values(barsBetween(from, to, 0))).toEqual([-4, 0.1, 0]);
    expect(barsBetween(from, to, 1)).toEqual(to);
    expect(values(barsBetween(from, to, 0.5))).toEqual([2, expect.closeTo(0.4), 3]);
  });

  it('matches a bar that has a series by both', () => {
    const bar = (series: string, value: number) => ({ label: 'a', series, value });
    expect(values(barsBetween([bar('low', 2), bar('high', 8)], [bar('high', 10), bar('low', 4)], 0.5))).toEqual([9, 3]);
  });

  it('grows every bar from zero when there is nothing to start from', () => {
    expect(values(barsBetween([], to, 0.25))).toEqual([2, expect.closeTo(0.175), 1.5]);
  });

  it('goes past the end when an easing does', () => {
    expect(values(barsBetween([], [{ label: 'a', value: 10 }], 1.1))).toEqual([expect.closeTo(11)]);
  });
});

describe('seriesBetween', () => {
  const line = (id: string, points: [number, number | null][]) => ({ id, label: id, points });
  const to = [line('p50', [[1, 10], [2, null], [3, 30], [4, 40]])];

  it('matches samples by time, and is exact at both ends', () => {
    const from = [line('p50', [[3, 10], [1, 0]])];
    expect(seriesBetween(from, to, 1)).toEqual(to);
    expect(seriesBetween(from, to, 0.5)[0]!.points).toEqual([[1, 5], [2, null], [3, 20], [4, 40]]);
  });

  it.each([null, NaN, Infinity])('starts a line at its end value where the start has a gap: %s', (gap) => {
    const from = [line('p50', [[1, gap]])];
    expect(seriesBetween(from, to, 0)[0]!.points[0]).toEqual([1, 10]);
    expect(seriesBetween(from, to, 1)[0]!.points[0]).toEqual([1, 10]);
  });

  it('grows a series the start does not have from zero', () => {
    expect(seriesBetween([], to, 0.5)[0]!.points).toEqual([[1, 5], [2, null], [3, 15], [4, 20]]);
  });
});
