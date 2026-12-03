import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bradleyTerry, summarise, wilson } from './stats.ts';
import type { Verdict } from './stats.ts';

const v = (left: string, right: string, choice: 'left' | 'right', control = false): Verdict => ({
  sample: 'kanban',
  level: 'midnight',
  width: 1440,
  control,
  left: { variant: left },
  right: { variant: right },
  choice,
});

test('wilson matches the textbook interval and stays inside [0, 1]', () => {
  const i = wilson(8, 10);
  assert.equal(i.rate, 0.8);
  assert.ok(Math.abs(i.low - 0.4902) < 1e-3 && Math.abs(i.high - 0.9433) < 1e-3);
  const none = wilson(0, 5);
  assert.equal(none.low, 0);
  assert.deepEqual(wilson(0, 0), { rate: 0, low: 0, high: 1, n: 0 });
});

test('bradley–terry orders a consistent ranking and stays finite for a clean sweep', () => {
  const verdicts = [
    ...Array.from({ length: 6 }, () => v('a', 'b', 'left')),
    ...Array.from({ length: 6 }, () => v('b', 'c', 'left')),
    ...Array.from({ length: 6 }, () => v('c', 'a', 'right')),
  ];
  const s = bradleyTerry(verdicts, ['a', 'b', 'c']);
  assert.ok(s.a! > s.b! && s.b! > s.c!);
  assert.ok(Object.values(s).every((x) => Number.isFinite(x) && x > 0));
  assert.ok(Math.abs(s.a! + s.b! + s.c! - 3) < 1e-9);
});

test('summarise keeps controls out of win rates and reports position separately', () => {
  const verdicts = [v('a', 'b', 'left'), v('b', 'a', 'right'), v('a', 'b', 'right'), v('a', 'a', 'left', true), v('b', 'b', 'left', true)];
  const s = summarise(verdicts, ['a', 'b']);
  assert.deepEqual([s.trials, s.paired, s.controls], [5, 3, 2]);
  assert.equal(s.winRate.a!.rate, 2 / 3);
  assert.equal(s.winRate.a!.n, 3);
  assert.equal(s.leftPaired.rate, 1 / 3);
  assert.equal(s.leftControls.rate, 1);
  assert.equal(s.pairwise[0]!.aWins.rate, 2 / 3);
});
