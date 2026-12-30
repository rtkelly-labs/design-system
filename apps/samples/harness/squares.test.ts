import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NARROW, swell, WIDE } from '../src/apps/docs-home/squares.ts';

for (const [name, { columns, rows, areas, squares }] of Object.entries({ WIDE, NARROW })) {
  test(`${name}: every row of the map is as long as the first, and each link is a rectangle`, () => {
    const map = areas.slice(1, -1).split('" "').map((row) => row.split(' '));
    assert.equal(map.length, rows);
    assert.ok(map.every((row) => row.length === columns));
    for (const letter of ['d', 'c', 'e']) {
      const held = map.flatMap((row, y) => row.flatMap((mark, x) => (mark === letter ? [{ x, y }] : [])));
      const side = (along: 'x' | 'y') => Math.max(...held.map((cell) => cell[along])) - Math.min(...held.map((cell) => cell[along])) + 1;
      assert.ok(held.length > 0 && held.length === side('x') * side('y'), letter);
    }
  });

  test(`${name}: a square never outgrows its cell or disappears`, () => {
    for (const chosen of [null, 0, 1, 2]) {
      for (const { far } of squares) {
        const { size } = swell(far, chosen);
        assert.ok(size >= 0.1 && size <= 0.94, `${size}`);
      }
    }
  });

  test(`${name}: pointing at a link spreads its colour`, () => {
    const area = (place: number, chosen: number | null) =>
      squares.map(({ far }) => swell(far, chosen)).reduce((sum, s) => sum + (s.place === place ? s.size ** 2 : 0), 0);
    for (const place of [0, 1, 2]) assert.ok(area(place, place) > 1.5 * area(place, null), `place ${place}`);
  });
}
