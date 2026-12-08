import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveLevels } from './run.ts';

const sources = [
  { id: 'head', levels: ['midnight', 'sketch', 'paper'] },
  { id: 'compare', levels: ['midnight', 'paper'] },
];

test('with no levels requested, the compendium captures the levels every source installs, light first', () => {
  assert.deepEqual(resolveLevels(null, sources), ['midnight', 'paper']);
  assert.deepEqual(resolveLevels(null, [sources[0]!]), ['sketch', 'midnight', 'paper']);
});

test('a requested level that one source lacks is refused, naming that source', () => {
  assert.throws(() => resolveLevels(['sketch'], sources), /"sketch" is not installed in source "compare"/);
  assert.deepEqual(resolveLevels(['paper', 'midnight'], sources), ['paper', 'midnight']);
});
