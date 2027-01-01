import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { gained, neighbour, ranks } from './ranks';

const value = fc.oneof({ weight: 1, arbitrary: fc.constant(null) }, { weight: 6, arbitrary: fc.integer({ min: -5, max: 5 }) }, { weight: 2, arbitrary: fc.integer() });
const table = fc.integer({ min: 1, max: 8 }).chain((moments) => fc.record({ moments: fc.constant(moments), rows: fc.array(fc.array(value, { minLength: moments, maxLength: moments }), { minLength: 1, maxLength: 12 }) }));

describe('ranks', () => {
  it('puts the largest first, or the smallest when that is better', () => {
    expect(ranks([[3, 9], [5, 1], [4, 4]], 2)).toEqual([[3, 1], [1, 3], [2, 2]]);
    expect(ranks([[3, 9], [5, 1], [4, 4]], 2, true)).toEqual([[1, 3], [3, 1], [2, 2]]);
  });
  it('leaves out one that has no number, and has a place for it when it is back', () => {
    expect(ranks([[3, null, 3], [2, 2, 2]], 3)).toEqual([[1, null, 1], [2, 1, 2]]);
  });
  it('gives each its own place, with none ahead of one that has more', async () => {
    await fc.assert(fc.property(table, fc.boolean(), ({ rows, moments }, lowest) => {
      const places = ranks(rows, moments, lowest);
      for (let at = 0; at < moments; at += 1) {
        const known = places.flatMap((row, i) => (row[at] === null ? [] : [{ place: row[at]!, value: rows[i]![at]! }])).sort((a, b) => a.place - b.place);
        expect(known.map((each) => each.place)).toEqual(known.map((_, i) => i + 1));
        expect(known).toHaveLength(rows.filter((row) => row[at] !== null).length);
        for (const [i, each] of known.slice(1).entries()) expect(lowest ? each.value >= known[i]!.value : each.value <= known[i]!.value).toBe(true);
      }
    }));
  });
  it('lets nobody overtake one that has as much', async () => {
    await fc.assert(fc.property(table, ({ rows, moments }) => {
      const places = ranks(rows, moments);
      for (let at = 1; at < moments; at += 1) for (const [a, x] of places.entries()) for (const [b, y] of places.entries()) {
        if (rows[a]![at] === null || rows[a]![at] !== rows[b]![at] || x[at - 1] === null || y[at - 1] === null) continue;
        expect(x[at]! < y[at]!).toBe(x[at - 1]! < y[at - 1]!);
      }
    }));
  });
  it('finds the next row with the same place, either way', () => {
    const places = ranks([[1, null, null], [null, null, 1], [null, 2, 0]], 3);
    expect(neighbour(places, 0, 0, 1)).toEqual({ row: 2, moment: 1 });
    expect(neighbour(places, 1, 2, -1)).toEqual({ row: 2, moment: 1 });
    expect(neighbour(places, 2, 2, 1)).toBeUndefined();
    expect(neighbour(places, 2, 1, 1)).toEqual({ row: 1, moment: 2 });
  });
  it('counts the places gained between the first and the last it has', () => {
    expect(gained([null, 5, 2, null])).toBe(3);
    expect(gained([1, 4])).toBe(-3);
    expect(gained([null])).toBe(0);
  });
});
