import { describe, expect, it } from 'vitest';
import { axisOf, group, inOrder, middle, quantile, tally } from './measure';
import { reach } from './Plot';
import { valueText } from './Strips';
import { fold } from './ShareBar';
import { DAY } from '../../constants/time';

let seed = 11;
const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const long = Array.from({ length: 500 }, () => 1 + 4000 * next() ** 4);

describe('an axis', () => {
  it.each([
    ['numbers', long, {}], ['a log scale', long, { scale: 'log' as const }], ['round steps', long, { steps: [60, 120, 300] }], ['one value', [7, 7, 7], {}], ['one value on a log scale', [7, 7], { scale: 'log' as const }],
    ['numbers below zero', [-12, -3, 0, 4, 30], {}], ['dates', [0, 3 * DAY, 9.5 * DAY], { type: 'date' as const }], ['fractions', [0.01, 0.02, 0.055], {}],
  ])('%s: every value falls in one bar, and inside its ends', (_, values, scale) => {
    const axis = axisOf(values, scale);
    const groups = group(values, (v) => v, axis);
    expect(groups.flat()).toHaveLength(values.length);
    expect(axis.bins.length).toBeLessThanOrEqual(40);
    groups.forEach((g, i) => g.forEach((v) => {
      const { low, high } = axis.bins[i]!;
      const loose = (high - low) * 1e-6;
      expect(v).toBeGreaterThanOrEqual(low - loose);
      expect(v).toBeLessThanOrEqual(high + loose);
    }));
  });
  it('has nothing to draw for nothing', () => expect(axisOf([]).bins).toEqual([]));
  it('puts nothing in a log bar that is not above zero', () => {
    const values = [-1, 0, 1, 10, 100];
    expect(group(values, (v) => v, axisOf(values, { scale: 'log' })).flat()).toEqual([1, 10, 100]);
  });
  it('leaves out what a log scale cannot place', () => expect(axisOf([0, -1], { scale: 'log' }).bins).toEqual([]));
});

it('takes quantiles between values', () => {
  expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
  expect(middle([5])).toEqual({ low: 5, mid: 5, high: 5 });
  expect(middle([])).toBeUndefined();
  expect(inOrder(new Set([3, 1, 10]))).toEqual([1, 3, 10]);
});

it('counts, the most common first', () => expect(tally(['b', 'a', 'b', 'c'], (x) => x).map((t) => t.key)).toEqual(['b', 'a', 'c']));

it('folds the smallest parts together and loses none of them', () => {
  const parts = [5, 1, 9, 2, 4, 3].map((value, i) => ({ key: String(i), label: String(i), value }));
  const folded = fold(parts, 4);
  expect(folded.map((p) => p.key)).toEqual(['0', '2', '4', 'other']);
  expect(folded.reduce((a, p) => a + p.value, 0)).toBe(24);
  expect(fold(parts, 6)).toHaveLength(6);
});

it('reaches both ends of a range', () => {
  expect(reach({ kind: 'range', values: [{ low: -10, mid: -5, high: 5 }, undefined] })).toEqual([-10, 5]);
  expect(reach({ kind: 'range', values: [{ low: 10, mid: 20, high: 30 }] })).toEqual([0, 30]);
});

it('puts any kind of row into words', () => {
  const bin = { x0: 0.5, x1: 1, name: '' };
  expect(valueText({ key: 'a', kind: 'bars', values: [1, 0.25], say: (v) => `${v * 100}%` }, bin, 1)).toBe('25%');
  expect(valueText({ key: 'a', kind: 'bars', values: [1, 24], against: [2, 8] }, bin, 1)).toBe('24 against 8');
  expect(valueText({ key: 'a', kind: 'bars', values: [1, 24], against: [2, undefined] }, bin, 1)).toBe('24');
  expect(valueText({ key: 'a', kind: 'range', values: [undefined, { low: 10, mid: 20, high: 30 }], say: (v) => `${v}s` }, bin, 1)).toBe('20s, 10s to 30s');
  expect(valueText({ key: 'a', kind: 'line', values: [1, undefined] }, bin, 1)).toBe('–');
  expect(valueText({ key: 'a', kind: 'events', marks: [{ x: 0.2, label: 'Early' }, { x: 0.6, label: 'Late' }] }, bin, 1)).toBe('Late');
  expect(valueText({ key: 'a', kind: 'spans', spans: [{ x0: 0, x1: 0.4, label: 'A' }, { x0: 0.4, x1: 1, label: 'B' }] }, bin, 1)).toBe('B');
});
