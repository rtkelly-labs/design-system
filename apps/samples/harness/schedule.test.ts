import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Experiment } from './experiment.ts';
import { schedule } from './schedule.ts';

const experiment = (over: Partial<Experiment> = {}): Experiment => ({
  id: 'x',
  question: 'q',
  samples: ['kanban', 'inbox'],
  levels: ['midnight', 'sketch'],
  widths: [1440],
  criteria: [],
  repeats: 3,
  controls: 0,
  variants: [{ id: 'a', ref: 'r' }, { id: 'b', ref: 'r' }, { id: 'c', ref: 'r' }],
  ...over,
});

/** A deterministic stand-in for crypto: a linear congruential sequence. */
const lcg = (seed: number) => (n: number) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  // The high bits: an LCG's low bits cycle, and seed % 2 would simply alternate.
  return Math.floor((seed / 2147483648) * n);
};

test('every pair is shown for every view, repeats times', () => {
  const trials = schedule(experiment(), lcg(1));
  // 3 pairs × 2 samples × 2 levels × 1 width × 3 repeats
  assert.equal(trials.length, 36);
  const pair = (t: { left: string; right: string }) => [t.left, t.right].sort().join('');
  assert.deepEqual(
    Object.fromEntries(['ab', 'ac', 'bc'].map((p) => [p, trials.filter((t) => pair(t) === p).length])),
    { ab: 12, ac: 12, bc: 12 },
  );
  assert.deepEqual(trials.map((t) => t.id), trials.map((_, i) => i));
});

test('sides are drawn per trial, not fixed per pair', () => {
  const trials = schedule(experiment({ repeats: 10 }), lcg(7));
  const aLeft = trials.filter((t) => t.left === 'a' && t.right === 'b').length;
  const bLeft = trials.filter((t) => t.left === 'b' && t.right === 'a').length;
  assert.ok(aLeft > 0 && bLeft > 0);
});

test('controls show one variant on both sides, as a fraction of the paired trials', () => {
  const trials = schedule(experiment({ controls: 0.25 }), lcg(3));
  const controls = trials.filter((t) => t.control);
  assert.equal(controls.length, 9);
  assert.ok(controls.every((t) => t.left === t.right));
  assert.ok(trials.filter((t) => !t.control).every((t) => t.left !== t.right));
});
