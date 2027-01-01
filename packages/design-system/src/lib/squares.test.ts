import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { heaps } from './squares';

const point = fc.record({ x: fc.double({ min: 0, max: 200, noNaN: true }), y: fc.double({ min: 0, max: 100, noNaN: true }) });

describe('heaps', () => {
  it('makes a square of three together, and leaves two as they are', () => {
    expect(heaps([{ x: 13, y: 1 }, { x: 23, y: 11 }, { x: 15, y: 5 }, { x: 40, y: 1 }, { x: 41, y: 1 }], 12)).toEqual({ squares: [{ x: 12, y: 0, members: [0, 1, 2] }], alone: [3, 4] });
  });
  it('has every point once, and only those inside a square in it', async () => {
    await fc.assert(fc.property(fc.array(point, { maxLength: 300 }), fc.integer({ min: 4, max: 40 }), (points, size) => {
      const { squares, alone } = heaps(points, size);
      expect([...squares.flatMap((square) => square.members), ...alone].sort((a, b) => a - b)).toEqual(points.map((_, i) => i));
      for (const { x, y, members } of squares) {
        expect(members.length).toBeGreaterThanOrEqual(3);
        for (const i of members) {
          expect(points[i]!.x >= x && points[i]!.x <= x + size).toBe(true);
          expect(points[i]!.y >= y && points[i]!.y <= y + size).toBe(true);
        }
      }
    }));
  });
});
