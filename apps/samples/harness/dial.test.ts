import assert from 'node:assert/strict';
import { test } from 'node:test';
import { settled, STEPS_PER_HOUR, turnRings } from '../src/apps/one-day/dial.ts';

const HOURS = [9, 10, 11, 0, 1, 2, 3, 4, 5];
const RESTING = HOURS.map((hour) => hour * STEPS_PER_HOUR);

function stepsTo(from: readonly number[], goals: readonly number[]) {
  let at = from;
  for (let steps = 0; steps <= 24; steps++) {
    if (settled(at, goals)) return { at, steps };
    const next = turnRings(at, goals);
    assert.ok(next.every((step, ring) => Math.abs(step - at[ring]!) <= 1), 'a ring moved more than one step');
    at = next;
  }
  return assert.fail(`the rings never reached ${goals.join()}`);
}

test('the rings reach every hour on the face, and find their way back', () => {
  for (let mark = 0; mark < 12; mark++) {
    const there = stepsTo(RESTING, RESTING.map(() => mark * STEPS_PER_HOUR));
    stepsTo(there.at, RESTING);
  }
});

test('a goal that changes halfway is still reached', () => {
  let at: readonly number[] = RESTING;
  for (const mark of [3, 9, 6, 0]) for (let step = 0; step < 4; step++) at = turnRings(at, RESTING.map(() => mark * STEPS_PER_HOUR));
  stepsTo(at, RESTING);
});
