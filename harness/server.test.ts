import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readVerdict } from './server.ts';

const ok = { trial: 3, choice: 'left', criteria: { density: 'same' }, reason: '', ms: 1200 };

test('a well-formed verdict is accepted', () => {
  assert.deepEqual(readVerdict(ok, ['density']), ok);
});

test('a malformed verdict is refused with the field it got wrong', () => {
  assert.equal(readVerdict({ ...ok, choice: 'both' }, ['density']), 'choice: expected "left" or "right"');
  assert.equal(readVerdict({ ...ok, criteria: { colour: 'left' } }, ['density']), 'criteria.colour: not a criterion of this experiment');
  assert.equal(readVerdict({ ...ok, criteria: { density: 'up' } }, ['density']), 'criteria.density: expected "left", "right" or "same"');
  assert.equal(readVerdict({ ...ok, trial: '3' }, ['density']), 'trial: expected an integer');
  assert.equal(readVerdict(null, []), 'expected a JSON object');
});
