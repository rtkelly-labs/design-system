import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { placeBars, placeKey, SWATCH } from './bars';
import { aboutWidth } from './chartText';

const rows = fc.uniqueArray(fc.record({ label: fc.constantFrom('a', 'b', 'c'), series: fc.constantFrom('x', 'y', 'z'), value: fc.integer({ min: -1000, max: 1000 }) }), { selector: (row) => `${row.label} ${row.series}`, minLength: 1 });

describe('placeBars', () => {
  it('stacks end to end from zero, each side reaching its total', async () => {
    await fc.assert(fc.property(rows, (data) => {
      const { categories, series, places, ends } = placeBars(data, true);
      for (const [category, label] of categories.entries()) for (const sign of [1, -1]) {
        const side = data.map((row, i) => ({ ...row, ...places[i]! })).filter((row) => row.label === label && (sign > 0 ? row.value >= 0 : row.value < 0))
          .sort((a, b) => series.indexOf(a.series) - series.indexOf(b.series));
        side.forEach((bar, i) => { expect(bar.from).toBe(i === 0 ? 0 : side[i - 1]!.to); expect(bar.to - bar.from).toBe(bar.value); });
        const total = side.reduce((sum, bar) => sum + bar.value, 0);
        if (total !== 0) expect(ends).toContainEqual({ category, slot: 0, value: total });
      }
      // Every name has something printed, one of only zeros too.
      expect(new Set(ends.map((end) => end.category)).size).toBe(categories.length);
    }));
  });

  it('keeps the series in the order it is given, whichever the first label has', async () => {
    await fc.assert(fc.property(rows, fc.shuffledSubarray(['x', 'y', 'z', 'nobody']), (data, order) => {
      const { series, categories } = placeBars(data, false, order);
      expect(series.filter((name) => order.includes(name))).toEqual(order.filter((name) => series.includes(name)));
      expect([...series].sort()).toEqual([...new Set(data.map((row) => row.series))].sort());
      expect(categories).toEqual([...new Set(data.map((row) => row.label))]);
    }));
  });

  it('never puts two bars side by side in one place', async () => {
    await fc.assert(fc.property(rows, (data) => {
      const { places, slots } = placeBars(data, false);
      expect(new Set(places.map((place) => `${place.category} ${place.slot}`)).size).toBe(data.length);
      for (const place of places) { expect(place.from).toBe(0); expect(place.slot).toBeLessThan(slots); }
    }));
  });
});

it('keeps the names of a key apart, and inside its width where one fits', async () => {
  await fc.assert(fc.property(fc.array(fc.string({ maxLength: 20 }), { minLength: 1, maxLength: 12 }), fc.integer({ min: 100, max: 700 }), (names, width) => {
    const at = placeKey(aboutWidth, names, width);
    at.forEach(({ x, row }, i) => {
      const end = x + SWATCH + 6 + aboutWidth(names[i]!);
      if (x > 0) expect(end).toBeLessThanOrEqual(width);
      const next = at[i + 1];
      if (next?.row === row) expect(next.x).toBeGreaterThan(end);
    });
  }));
});
