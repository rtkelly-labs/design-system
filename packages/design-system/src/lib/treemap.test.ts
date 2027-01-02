import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { besideOf, squarify } from './treemap';

const space = { x: 0, y: 0, width: 640, height: 360 };
const values = fc.array(fc.integer({ min: 1, max: 10_000 }), { minLength: 1, maxLength: 40 }).map((some) => some.sort((a, b) => b - a));

describe('squarify', () => {
  it('fills the space, with each box as large as its value and over no other', async () => {
    await fc.assert(fc.property(values, (some) => {
      const boxes = squarify(some, space);
      const each = (640 * 360) / some.reduce((a, b) => a + b, 0);
      boxes.forEach((box, i) => {
        expect(box.width * box.height).toBeCloseTo(some[i]! * each, 3);
        expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(640.001);
        expect(box.y + box.height).toBeLessThanOrEqual(360.001);
        for (const other of boxes.slice(i + 1)) {
          const over = Math.min(Math.min(box.x + box.width, other.x + other.width) - Math.max(box.x, other.x), Math.min(box.y + box.height, other.y + other.height) - Math.max(box.y, other.y));
          expect(over).toBeLessThan(0.001);
        }
      });
    }));
  });
  it('has room for very large values', () => {
    expect(squarify([4e307, 4e307], space)).toEqual([{ x: 0, y: 0, width: 320, height: 360 }, { x: 320, y: 0, width: 320, height: 360 }]);
  });
  it('makes boxes that are near to square', () => {
    for (const { width, height } of squarify([6, 6, 4, 3, 2, 2, 1], { ...space, width: 600, height: 400 })) expect(Math.max(width / height, height / width)).toBeLessThan(3);
  });
});

describe('besideOf', () => {
  it('goes to one that is on that side, and stays only at an edge', async () => {
    await fc.assert(fc.property(values, (some) => {
      const boxes = squarify(some, space);
      boxes.forEach((box, i) => {
        const right = besideOf('ArrowRight', boxes, i);
        if (right === undefined) expect(box.x + box.width).toBeCloseTo(640, 3);
        else expect(boxes[right]!.x).toBeGreaterThanOrEqual(box.x + box.width - 0.02);
        const up = besideOf('ArrowUp', boxes, i);
        if (up === undefined) expect(box.y).toBeCloseTo(0, 3);
        else expect(boxes[up]!.y + boxes[up]!.height).toBeLessThanOrEqual(box.y + 0.02);
      });
    }));
  });
  it('has no use for any other key', () => {
    expect(besideOf('Home', squarify([2, 1], space), 0)).toBeUndefined();
  });
});
