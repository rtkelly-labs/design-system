import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ceilingAt, faces, HALF, LAND, landscape, SKY } from '../src/apps/peaks/peaks.ts';

/** A year of days, and some numbers that are not days. */
const SEEDS = [0, 1, 999_999_999, ...Array.from({ length: 366 }, (_, day) => 20260101 + day)];

test('a seed always draws the same landscape, and the next one draws another', () => {
  assert.deepEqual(landscape(20260914), landscape(20260914));
  assert.equal(new Set(SEEDS.map((seed) => JSON.stringify(landscape(seed).peaks.map(faces)))).size, SEEDS.length);
});

test('no seed draws a mountain where the title is', () => {
  for (const seed of SEEDS) {
    for (const { at, high, left, right } of landscape(seed).peaks) {
      for (let x = 0; x <= LAND.width; x += 10) {
        const height = high * (1 - (x < at ? (at - x) / left : (x - at) / right));
        assert.ok(height <= ceilingAt(x) + 1e-6, `seed ${seed} is ${height} high at ${x}`);
      }
    }
  }
});

test('the edge between two faces stays inside its mountain', () => {
  for (const seed of SEEDS) {
    for (const { at, high, left, right, ridge } of landscape(seed).peaks) {
      for (const [x, up] of ridge) {
        const slope = high * (1 - (x < at ? (at - x) / left : (x - at) / right));
        assert.ok(up <= slope + 1e-6, `seed ${seed}: the ridge leaves the peak at ${at}`);
      }
    }
  }
});

test('the sun is whole, and clear of the title', () => {
  for (const seed of SEEDS) {
    const { sun: { x, y, size } } = landscape(seed);
    assert.ok(x - HALF.across * size >= SKY.from - 1e-9 && x + HALF.across * size <= SKY.to + 1e-9, `seed ${seed}`);
    assert.ok(y > HALF.down * size, `seed ${seed}`);
  }
});
