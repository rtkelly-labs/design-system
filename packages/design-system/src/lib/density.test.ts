import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { densityOf, swarm } from './density';

const places = Array.from({ length: 101 }, (_, i) => i);

describe('densityOf', () => {
  it('has a hill for each of two middles', () => {
    const shape = densityOf([18, 19, 20, 20, 21, 22, 78, 79, 80, 80, 81, 82], places, 1);
    expect(shape[50]!).toBeLessThan(Math.min(shape[20]!, shape[80]!) / 2);
  });
  it('is highest at 1, and has a height everywhere, whatever the numbers are', async () => {
    await fc.assert(fc.property(fc.array(fc.double({ min: 0, max: 100, noNaN: true }), { minLength: 1, maxLength: 60 }), (values) => {
      const shape = densityOf(values, places, 1);
      expect(Math.max(...shape)).toBe(1);
      expect(shape.every((height) => height >= 0 && height <= 1)).toBe(true);
    }));
  });
});

describe('swarm', () => {
  it('keeps to the middle line where there is room', () => {
    expect(swarm([0, 10, 20], 6, 5)).toEqual([0, 0, 0]);
    expect(swarm([0, 1, 2], 6, 5)).toEqual([0, 1, -1]);
  });
  it('never covers a dot while a line is free, and never leaves the row', async () => {
    await fc.assert(fc.property(fc.array(fc.double({ min: 0, max: 200, noNaN: true }), { maxLength: 60 }), fc.integer({ min: 1, max: 7 }), (values, lines) => {
      const at = values.sort((a, b) => a - b);
      const on = swarm(at, 6, lines);
      on.forEach((line, i) => {
        expect(Math.abs(line)).toBeLessThanOrEqual(lines / 2);
        const near = at.slice(0, i).flatMap((x, j) => (at[i]! - x < 6 ? [on[j]!] : []));
        if (new Set(near).size < lines) expect(near).not.toContain(line);
      });
    }));
  });
});
