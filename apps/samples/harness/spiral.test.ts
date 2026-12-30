import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARMS } from '../src/apps/spiral/arms.ts';

const pointsOf = (path: string) => path.slice(1, -1).split('L');
/** An arm goes out along one line, and back to the middle along the next. */
const linesOf = (path: string) => {
  const points = pointsOf(path);
  const turn = points.findIndex((point, at) => at > 0 && Math.hypot(...far(point)) < Math.hypot(...far(points[at - 1]!)));
  return [points.slice(0, turn), points.slice(turn).reverse()] as const;
};
const far = (point: string) => point.split(' ').map(Number) as [number, number];

test('each arm begins and ends in the middle', () => {
  for (const arm of ARMS) {
    assert.ok(!/NaN|Infinity/.test(arm));
    for (const end of [pointsOf(arm)[0]!, pointsOf(arm).at(-1)!]) assert.equal(Math.hypot(...far(end)), 0);
  }
});

test('an arm lies against the next one all the way out', () => {
  assert.deepEqual(linesOf(ARMS[0]!)[1], linesOf(ARMS[1]!)[0]);
  assert.deepEqual(linesOf(ARMS[1]!)[1], linesOf(ARMS[2]!)[0]);
});
