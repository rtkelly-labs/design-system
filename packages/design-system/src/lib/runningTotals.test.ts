import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { runningTotals } from './runningTotals';

const last = (changes: number[]) => runningTotals(changes).at(-1);

describe('runningTotals', () => {
  it('comes to zero where only rounding is left', () => {
    expect(last([0.1, 0.2, -0.3])).toBe(0);
    expect(last([100, 0.1, 0.2, -100, -0.3])).toBe(0);
  });

  it('keeps a small total that is real', () => {
    expect(last([1e-20])).toBe(1e-20);
    expect(last([1e13, -9_999_999_999_999])).toBe(1);
    expect(last([1e15, 1, -1e15, -0.5])).toBe(0.5);
  });

  it('is zero after hundredths exactly when they add up to nothing', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: -1e9, max: 1e9 }), { maxLength: 20 }), fc.boolean(), (cents, closed) => {
      const all = closed ? [...cents, -cents.reduce((a, b) => a + b, 0)] : cents;
      let exact = 0;
      const zeros = all.map((each) => (exact += each) === 0);
      expect(runningTotals(all.map((each) => each / 100)).map((total) => total === 0)).toEqual(zeros);
    }));
  });

  it('adds whole numbers and halves as they are', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: -1e14, max: 1e14 }), { maxLength: 20 }), (halves) => {
      let exact = 0;
      expect(runningTotals(halves.map((each) => each / 2)).map((total) => total * 2 + 0)).toEqual(halves.map((each) => (exact += each) + 0));
    }));
  });
});
