import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hillAt, WIDTH } from '../src/apps/ridgeline/ridges.ts';

test('a hill ends as high as it starts, so it can be drawn end to end', () => {
  for (const hill of [0, 1, 2]) assert.ok(Math.abs(hillAt(hill, 0) - hillAt(hill, WIDTH)) < 1e-9);
});

test('the hills never cross, and stay above the words under them', () => {
  for (let x = 0; x < WIDTH; x += 12) {
    // Each goes by at its own speed, so any part of one can meet any part of the next.
    for (let along = 0; along < WIDTH; along += 48) {
      for (const hill of [0, 1]) assert.ok(hillAt(hill + 1, x + along) - hillAt(hill, x) > 2);
    }
    assert.ok(hillAt(2, x) < 106);
  }
});
