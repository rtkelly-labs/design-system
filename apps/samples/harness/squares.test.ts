import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NARROW, planSquares, swell, WIDE } from '../src/apps/docs-home/squares.ts';

for (const [name, grid] of Object.entries({ WIDE, NARROW })) {
  const squares = planSquares(grid);

  test(`${name}: every block fits in the grid, and no two share a cell`, () => {
    const taken = new Set<string>();
    for (const { x, y, width, height } of grid.blocks) {
      assert.ok(x >= 0 && y >= 0 && x + width <= grid.columns && y + height <= grid.rows);
      for (let row = y; row < y + height; row++) {
        for (let column = x; column < x + width; column++) {
          const cell = `${column} ${row}`;
          assert.ok(!taken.has(cell), `two blocks at ${cell}`);
          taken.add(cell);
        }
      }
    }
    assert.ok(squares.every(({ x, y }) => !taken.has(`${x} ${y}`)), 'a square under a block');
  });

  test(`${name}: a square never outgrows its cell or disappears`, () => {
    for (const chosen of [null, 0, 1, 2]) {
      for (const square of squares) {
        const { size } = swell(square, chosen);
        assert.ok(size >= 0.1 && size <= 0.94, `${size}`);
      }
    }
  });

  test(`${name}: pointing at a block spreads its colour`, () => {
    const area = (place: number, chosen: number | null) =>
      squares.map((square) => swell(square, chosen)).reduce((sum, s) => sum + (s.place === place ? s.size ** 2 : 0), 0);
    for (const place of [0, 1, 2]) assert.ok(area(place, place) > 1.5 * area(place, null), `place ${place}`);
  });
}

test('no square stands in the room kept for the title', () => {
  const { columns, rows } = WIDE.bare!;
  assert.ok(planSquares(WIDE).every(({ x, y }) => x >= columns || y >= rows));
});
