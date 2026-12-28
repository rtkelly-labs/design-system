import assert from 'node:assert/strict';
import { test } from 'node:test';
import { armPath, DEGREES, handPath, innerLine, lineAt, nearestLine, stepTowards } from '../src/apps/spiral/spiral.ts';

const numbers = (path: string) => [...path.matchAll(/-?\d+\.\d+/g)].map(Number);

test('each arm lies outside the next, and joins it a third of a turn on', () => {
  for (let angle = 100; angle <= 460; angle += 10) {
    for (let line = 0; line < 4; line++) assert.ok(lineAt(line, angle) >= lineAt(line + 1, angle));
    assert.ok(Math.abs(lineAt(0, angle) - lineAt(1, angle + 120)) < 1e-9);
  }
  for (const arm of [0, 1, 2]) assert.ok(!/NaN|Infinity/.test(armPath(arm)));
  // Where an arm begins it is too thin to see, so nothing round is left in the middle.
  for (let angle = 271; angle <= 390; angle++) assert.ok(lineAt(12, angle) < 0.05 && lineAt(13, angle) < 1e-9);
});

test('a hand begins and ends on a line of the spiral at every angle, near the lengths asked for', () => {
  for (let angle = -400; angle <= 800; angle += 5) {
    const turned = ((((angle - 100) % 360) + 360) % 360) + 100;
    const [from, to] = [lineAt(innerLine(turned), turned), lineAt(nearestLine(turned, 48), turned)];
    assert.ok(from >= 1.6 && from < 6 && Math.abs(to - 48) < 11, `${angle}: ${from} to ${to}`);
    assert.ok(to - from > 14, `${angle}: too short`);
    // The path has five points along its tip and five along its base. The third of each is the middle.
    const path = numbers(handPath({ angle, to: 48, tip: 12 }));
    assert.equal(path.length, 20);
    assert.ok(Math.abs(Math.hypot(path[4]!, path[5]!) - to) < 0.02);
    assert.ok(Math.abs(Math.hypot(path[14]!, path[15]!) - from) < 0.02);
  }
});

test('the long hand goes the shortest way round to the pointer', () => {
  for (let at = -100; at <= 100; at++) {
    for (let degrees = -180; degrees <= 180; degrees++) {
      const to = stepTowards(at, degrees);
      assert.ok(Math.abs(to - at) <= 180 / DEGREES);
      assert.equal(Math.abs((to * DEGREES - Math.round(degrees / DEGREES) * DEGREES) % 360), 0);
    }
  }
});
