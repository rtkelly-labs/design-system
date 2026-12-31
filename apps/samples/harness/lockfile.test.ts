import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { withoutPackage } from '../scripts/lockfile.ts';

const NAME = '@rtkelly-labs/design-system';
const lockfile = readFileSync(new URL('../pnpm-lock.yaml', import.meta.url), 'utf8');

test('an install drops only the design-system entries from the lockfile', () => {
  const kept = withoutPackage(lockfile, NAME);
  assert.ok(lockfile.includes(`'${NAME}@file:`), 'the lockfile names the package');
  assert.ok(!kept.includes(NAME), 'no entry of the package is left');

  // Every other package keeps its version, and its checksum with it.
  const pins = (text: string) => text.match(/^ {2}'?\S+@.*:\n {4}resolution: .*$/gm) ?? [];
  assert.deepEqual(pins(kept), pins(lockfile).filter((pin) => !pin.includes(NAME)));
  assert.equal(pins(lockfile).length - pins(kept).length, 1);
});

test('a lockfile without the package is left as it is', () => {
  const kept = withoutPackage(lockfile, NAME);
  assert.equal(withoutPackage(kept, NAME), kept);
});

test('the samples name the pnpm the repository names, which is the one CI installs', () => {
  const pnpm = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')).packageManager;
  assert.equal(pnpm('../package.json'), pnpm('../../../package.json'));
});
