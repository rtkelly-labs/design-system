import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Cut, DEGREES, ringPath, stepTowards } from '../src/apps/one-day/rings.ts';

const pieces = (path: string) => path.split('Z').length - 1;
const cut = (angle: number): Cut => ({ angle, reach: 100, from: 1, to: 5 });

test('the long hand goes the shortest way round to the pointer', () => {
  for (let at = -100; at <= 100; at++) {
    for (let degrees = -180; degrees <= 180; degrees++) {
      const to = stepTowards(at, degrees);
      assert.ok(Math.abs(to - at) <= 180 / DEGREES);
      assert.equal(Math.abs((to * DEGREES - Math.round(degrees / DEGREES) * DEGREES) % 360), 0);
    }
  }
});

test('a ring has one piece for each cut, and cuts that touch are one', () => {
  assert.equal(pieces(ringPath(40, 50, [cut(-60), cut(60)])), 2);
  assert.equal(pieces(ringPath(40, 50, [cut(60), cut(4), cut(0)])), 2);
  assert.equal(pieces(ringPath(40, 50, [cut(0)])), 1);
  assert.equal(pieces(ringPath(40, 50, [cut(358), cut(2)])), 1, 'either side of twelve');
});

test('a ring that no hand reaches is whole', () => {
  assert.equal(ringPath(40, 50, []).match(/A/g)?.length, 4);
});

test('an arc of about half a circle keeps its middle where the wheel has it', () => {
  // Two cuts nearly opposite each other. Every arc ends on its circle, and none is more than half way round.
  for (let angle = 170; angle <= 190; angle++) {
    const path = ringPath(40, 50, [cut(0), cut(angle)]);
    for (const [, size, long, x, y] of path.matchAll(/A(\S+) \S+ 0 (\d) \d (\S+) ([-\d.]+)/g)) {
      assert.equal(long, '0');
      assert.ok(Math.abs(Math.hypot(Number(x), Number(y)) - Number(size)) < 0.02);
    }
    assert.equal(path.match(/A/g)?.length, 8);
  }
});
