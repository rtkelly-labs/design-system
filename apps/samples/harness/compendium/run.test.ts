import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseVariantArg, resolveLevels, staleExport } from './run.ts';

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

test('a variant id stays short enough to name a file, whatever its label', () => {
  const v = parseVariantArg(`path:${'/deep/checkout'.repeat(30)}`, 0);
  assert.ok(v.id.length <= 35, v.id);
  assert.equal(v.label, v.designSystem);
});

test('--no-build reuses out/ only when it was built against the installed design system', () => {
  const repo = mkdtempSync(path.join(tmpdir(), 'stale-'));
  const out = path.join(repo, 'out');
  mkdirSync(path.join(repo, 'temp'));
  mkdirSync(out);
  const ds = { source: 'local', version: '0.20.0', sha: 'abc', dirty: false };
  writeFileSync(path.join(repo, 'temp', 'design-system.json'), JSON.stringify(ds));
  writeFileSync(path.join(out, 'build-info.json'), JSON.stringify({ designSystem: ds }));
  assert.equal(staleExport(repo, out), null);
  writeFileSync(path.join(repo, 'temp', 'design-system.json'), JSON.stringify({ ...ds, source: 'path:/elsewhere', sha: 'def' }));
  assert.match(String(staleExport(repo, out)), /built against local 0\.20\.0 abc, but path:\/elsewhere 0\.20\.0 def is installed/);
});
