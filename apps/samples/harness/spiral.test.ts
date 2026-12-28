import assert from 'node:assert/strict';
import { test } from 'node:test';
import { armPath, lineAt } from '../src/apps/spiral/spiral.ts';

test('each arm is one even width, and is the next one turned by a third', () => {
  const width = lineAt(0, 270) - lineAt(1, 270);
  for (let angle = 150; angle <= 510; angle += 10) {
    for (const line of [0, 1, 2]) assert.ok(Math.abs(lineAt(line, angle) - lineAt(line + 1, angle) - width) < 1e-9);
    assert.ok(Math.abs(lineAt(0, angle) - lineAt(1, angle + 120)) < 1e-9);
  }
  assert.ok(Math.abs(lineAt(0, 270) - 100) < 1e-9);
});

test('each arm begins in the middle', () => {
  for (const arm of [0, 1, 2]) {
    const [x, y] = [...armPath(arm).matchAll(/-?\d+\.\d+/g)].map(Number) as [number, number];
    assert.ok(Math.hypot(x, y) < 0.01);
    assert.ok(!/NaN|Infinity/.test(armPath(arm)));
  }
});
