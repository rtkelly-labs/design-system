import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { boxDomain, numbersOf, summarise } from './boxes';

const number = fc.oneof(
  fc.integer({ min: -1000, max: 1000 }),
  fc.integer({ min: 0, max: 5_000_000 }),
  fc.integer({ min: -5_000_000, max: 0 }),
  // A zero with a minus is a zero.
  fc.double({ min: -1, max: 1, noNaN: true }).map((value) => value + 0));
const list = fc.array(number, { minLength: 1, maxLength: 80 });

describe('summarise', () => {
  it('has the quarters, and what is far out on its own', () => {
    expect(summarise([1, 2, 3, 4, 5, 6, 7, 8, 9, 40])).toEqual({ low: 1, q1: 3.25, median: 5.5, q3: 7.75, high: 9, outside: [40], count: 10 });
    expect(summarise([])).toBeUndefined();
    expect(summarise([Number.NaN, 4])).toEqual({ low: 4, q1: 4, median: 4, q3: 4, high: 4, outside: [], count: 1 });
  });
  it('is in order, and loses nothing', async () => {
    await fc.assert(fc.property(list, (values) => {
      const box = summarise(values)!;
      const order = [box.low, box.q1, box.median, box.q3, box.high];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      // Each one is between the whiskers, or is one of those outside.
      expect(values.filter((value) => value >= box.low && value <= box.high).length + box.outside!.length).toBe(values.length);
      expect(Math.min(...values)).toBe(Math.min(box.low, ...box.outside!));
      expect(Math.max(...values)).toBe(Math.max(box.high, ...box.outside!));
    }));
  });
});

describe('numbersOf', () => {
  it('is nothing when one of the five is not a number, and leaves out what is not one of those outside', () => {
    const box = { low: 1, q1: 2, median: 3, q3: 4, high: 5 };
    expect(numbersOf(box)).toEqual(box);
    expect(numbersOf({ ...box, outside: [9, Number.NaN] })).toEqual({ ...box, outside: [9] });
    for (const part of ['low', 'q1', 'median', 'q3', 'high']) expect(numbersOf({ ...box, [part]: Number.NaN })).toBeUndefined();
  });
});

describe('boxDomain', () => {
  it('holds every box, however far out one number is', async () => {
    await fc.assert(fc.property(fc.array(list, { minLength: 1, maxLength: 8 }), (lists) => {
      const boxes = lists.map((values) => summarise(values)!);
      const [low, high] = boxDomain(boxes);
      expect(high).toBeGreaterThan(low);
      const near = Math.max(...boxes.map((box) => box.high)) - Math.min(...boxes.map((box) => box.low));
      for (const box of boxes) {
        expect(box.low).toBeGreaterThanOrEqual(low);
        expect(box.high).toBeLessThanOrEqual(high);
      }
      // They have at least two fifths of it, where they are not all one number.
      if (near > 0) expect(near / (high - low)).toBeGreaterThanOrEqual(0.4 - 1e-9);
    }));
  });
  it('ends past the last near one when a number is far out', () => {
    expect(boxDomain([summarise([1, 2, 3, 4, 5, 6, 7, 8, 9, 9000])!])[1]).toBeCloseTo(10.2);
    expect(boxDomain([summarise([-9000, 1, 2, 3, 4, 5, 6, 7, 8, 9])!])[0]).toBeCloseTo(-0.2);
    expect(boxDomain([summarise([-9000, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9000])!]).map((end) => Number(end.toFixed(6)))).toEqual([-0.2, 10.2]);
    expect(boxDomain([summarise([1, 2, 3, 4, 5, 6, 7, 8, 9, 16])!])).toEqual([0, 16]);
    expect(boxDomain([summarise([96, 97, 98, 99])!])).toEqual([96, 99]);
    expect(boxDomain([summarise([5, 5, 5])!])).toEqual([4, 6]);
  });
});
