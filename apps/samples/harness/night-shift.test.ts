import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gone, hillAt, HILLS } from '../src/apps/night-shift/ridges.ts';

const HILL = [0, 1, 2];

test('a hill ends as high as it starts, so it can be drawn end to end', () => {
  for (const hill of HILL) assert.ok(Math.abs(hillAt(hill, 0) - hillAt(hill, HILLS.width)) < 1e-9);
});

test('the hills never cross, and stay above the words under them', () => {
  for (let x = 0; x < HILLS.width; x += 12) {
    // Each goes by at its own speed, so any part of one can meet any part of the next.
    for (let along = 0; along < HILLS.width; along += 48) {
      for (const hill of [0, 1]) assert.ok(hillAt(hill + 1, x + along) - hillAt(hill, x) > 2);
    }
    assert.ok(hillAt(2, x) < HILLS.height * 0.53);
  }
});

test('nearer hills go by faster, and each comes round again', () => {
  assert.deepEqual(HILL.map((hill) => gone(hill, 10)), [20, 40, 60]);
  assert.equal(gone(0, HILLS.width / 2), 0);
});
