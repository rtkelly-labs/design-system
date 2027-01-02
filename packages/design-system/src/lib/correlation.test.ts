import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { correlations } from './correlation';

const between = (a: readonly (number | null)[], b: readonly (number | null)[]) => correlations([{ name: 'a', values: a }, { name: 'b', values: b }])[0]!.values[1];

describe('correlations', () => {
  it('is 1 where both go up, and -1 where one goes down, whatever the curve', () => {
    expect(between([1, 2, 3, 4], [1, 4, 9, 10_000])).toBe(1);
    expect(between([1, 2, 3, 4], [9, 7, 1, -50])).toBe(-1);
  });
  it('says nothing of a measure and itself, of one that is always the same, or of too few', () => {
    expect(correlations([{ name: 'a', values: [1, 2, 3] }])[0]!.values).toEqual([null]);
    expect(between([1, 2, 3], [5, 5, 5])).toBeNull();
    expect(between([1, 2, null, 4], [5, null, 7, 8])).toBeNull();
  });
  it('rounds the same for both signs', () => {
    // 0.875 of the way.
    expect([between([2, 1, 0, 0, 0], [1, 2, 0, 0, 0]), between([2, 1, 0, 0, 0], [-1, -2, 0, 0, 0])]).toEqual([0.88, -0.88]);
  });
  it('is the same both ways round and in any order, never past 1, and the other way for the other sign', async () => {
    const pair = fc.tuple(fc.integer({ min: -20, max: 20 }), fc.integer({ min: -20, max: 20 }));
    await fc.assert(fc.property(fc.array(pair, { minLength: 3, maxLength: 30 }), (pairs) => {
      const [a, b] = [pairs.map(([x]) => x), pairs.map(([, y]) => y)];
      const one = between(a, b)!;
      expect(between(b, a)).toBe(one);
      expect(between([...a].reverse(), [...b].reverse())).toBe(one);
      if (one === null) return;
      expect(Math.abs(one)).toBeLessThanOrEqual(1);
      expect(between(a, b.map((value) => -value))).toBeCloseTo(-one, 10);
    }));
  });
});
