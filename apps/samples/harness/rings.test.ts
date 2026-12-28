import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Cut, ringPath, shut, spread, turnHands } from '../src/apps/one-day/rings.ts';

const pieces = (path: string) => path.split('Z').length - 1;
const cut = (angle: number): Cut => ({ angle, reach: 100, from: 1, to: 5 });

test('the hands reach the pointer wherever it is, and spread out again', () => {
  const rest = spread(9);
  for (let towards = -18; towards <= 18; towards++) {
    let at: readonly number[] = rest;
    const goals = shut(9, towards);
    for (let step = 0; step < 40; step++) at = turnHands(at, goals);
    assert.deepEqual(at, goals);
    assert.ok(goals.every((step) => Math.abs(step) < 18), 'a hand of the shut fan is below the base');
    for (let step = 0; step < 40; step++) at = turnHands(at, rest);
    assert.deepEqual(at, rest);
  }
});

test('a ring has one piece for each cut, and cuts that touch are one', () => {
  assert.equal(pieces(ringPath(40, 50, [cut(-60), cut(0), cut(60)])), 3);
  assert.equal(pieces(ringPath(40, 50, [cut(60), cut(4), cut(0)])), 2);
  assert.equal(pieces(ringPath(40, 50, [cut(0)])), 1);
});
