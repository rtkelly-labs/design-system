import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hourAngle, minuteAngle, ringAngle, scrollAt, timeAt } from '../src/apps/one-day/dial.ts';

const STOPS = [0, 640, 1200, 1790, 2400, 2980, 3500, 4100, 4720, 5300, 5900];
const TALKS = [9, 10, 11, 12, 13, 14, 15, 16, 17];

test('the clock is on the hour exactly where that hour begins on the page', () => {
  STOPS.forEach((stop, hour) => assert.equal(timeAt(stop, STOPS), (8 + hour) * 60));
  assert.equal(timeAt(-50, STOPS), 8 * 60);
  assert.equal(timeAt(9000, STOPS), 18 * 60);
});

test('turning the hands to a time scrolls to where the clock shows it', () => {
  for (let minutes = 8 * 60; minutes <= 18 * 60; minutes++) assert.equal(timeAt(scrollAt(minutes, STOPS), STOPS), minutes);
});

test('each ring waits at its own hour, then goes with the hour hand', () => {
  for (const now of TALKS) {
    const withHand = TALKS.filter((hour) => ringAngle(hour, now * 60 + 20) === hourAngle(now * 60 + 20));
    assert.deepEqual(withHand, TALKS.filter((hour) => hour <= now));
    assert.equal(minuteAngle(now * 60) % 360, 0);
  }
});
