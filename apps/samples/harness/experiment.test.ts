import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { ManifestError, loadExperiment, parseExperiment } from './experiment.ts';

const LEVELS = ['midnight', 'sketch'];
const base = () => ({
  id: 'density',
  question: 'Which reads faster?',
  samples: ['kanban'],
  levels: ['midnight'],
  widths: [1440],
  variants: [
    { id: 'a', ref: 'main' },
    { id: 'b', url: 'http://localhost:8131' },
  ],
});

const fails = (json: unknown, message: RegExp) =>
  assert.throws(() => parseExperiment(json, 'x.json', LEVELS), (e: unknown) => e instanceof ManifestError && message.test(e.message));

test('a minimal manifest takes the defaults', () => {
  const e = parseExperiment(base(), 'x.json', LEVELS);
  assert.deepEqual([e.repeats, e.controls, e.criteria], [1, 0, []]);
});

test('errors name the file, the path, the expectation and what was found', () => {
  fails({ ...base(), samples: ['kanbam'] }, /^x\.json: \$\.samples\[0\]: expected one of kanban, .* found "kanbam"$/);
  fails({ ...base(), levels: ['dim'] }, /\$\.levels\[0\]: expected one of midnight, sketch, found "dim"/);
  fails({ ...base(), widths: ['1440'] }, /\$\.widths\[0\]: expected an integer from 320 to 2560, found "1440"/);
});

test('nothing is coerced and unknown keys are refused', () => {
  fails({ ...base(), repeats: 2.5 }, /\$\.repeats: expected an integer/);
  fails({ ...base(), colour: 'red' }, /\$\.colour: expected one of/);
});

test('a variant is exactly one of ref or url', () => {
  fails({ ...base(), variants: [{ id: 'a' }, { id: 'b', ref: 'x' }] }, /\$\.variants\[0\]: expected exactly one of ref or url/);
  fails({ ...base(), variants: [{ id: 'a', ref: 'x', url: 'http://localhost:1' }, { id: 'b', ref: 'y' }] }, /exactly one of ref or url/);
});

test('a design-system source is npm or git, and only on a ref variant', () => {
  fails({ ...base(), variants: [{ id: 'a', ref: 'x', designSystem: 'path:../ds' }, { id: 'b', ref: 'y' }] }, /npm:<version> or git:<ref>/);
  fails({ ...base(), variants: [{ id: 'a', ref: 'x' }, { id: 'b', url: 'http://localhost:1', designSystem: 'npm:1.0.0' }] }, /no designSystem on a url variant/);
  const e = parseExperiment({ ...base(), variants: [{ id: 'a', ref: 'x', designSystem: 'npm:0.20.0' }, { id: 'b', ref: 'x', designSystem: 'local' }] }, 'x.json', LEVELS);
  assert.equal(e.variants[0]?.designSystem, 'npm:0.20.0');
  assert.equal(e.variants[1]?.designSystem, 'local');
});

test('variant ids are unique and there are two to six of them', () => {
  fails({ ...base(), variants: [{ id: 'a', ref: 'x' }, { id: 'a', ref: 'y' }] }, /\$\.variants\[1\]\.id: expected an id not already used/);
  fails({ ...base(), variants: [{ id: 'a', ref: 'x' }] }, /expected an array of 2 to 6 items/);
});

test('every committed manifest parses', () => {
  const dir = path.join(import.meta.dirname, '..', 'experiments');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length > 0);
  for (const file of files) assert.doesNotThrow(() => loadExperiment(path.join(dir, file), LEVELS), file);
});
