import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseCompendiumArgs, parseVariantArg, resolveLevels, staleExport } from './run.ts';

const sources = [
  { id: 'head', levels: ['slate', 'sketch', 'paper'] },
  { id: 'compare', levels: ['slate', 'paper'] },
];

test('with no levels requested, the compendium captures the levels every source installs, light first', () => {
  assert.deepEqual(resolveLevels(null, sources), ['slate', 'paper']);
  assert.deepEqual(resolveLevels(null, [sources[0]!]), ['sketch', 'slate', 'paper']);
});

test('a requested level that one source lacks is refused, naming that source', () => {
  assert.throws(() => resolveLevels(['sketch'], sources), /"sketch" is not installed in source "compare"/);
  assert.deepEqual(resolveLevels(['paper', 'slate'], sources), ['paper', 'slate']);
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

test('@<ref> names a commit: its own samples on its own package', () => {
  assert.deepEqual(parseVariantArg('before=@abc123', 0), { id: 'v1-before', label: 'before', designSystem: 'local', ref: 'abc123' });
  assert.equal(parseVariantArg('git:origin/main', 1).ref, undefined);
});

test('--base compares the merge base with the current commit, and cannot be mixed with --variant', () => {
  const opts = parseCompendiumArgs(['--edition', 'review', '--base', 'HEAD'], process.cwd());
  assert.deepEqual(opts.variants.map((v) => [v.label, v.designSystem, Boolean(v.ref)]), [['base', 'local', true], ['head', 'local', true]]);
  assert.throws(() => parseCompendiumArgs(['--base', 'HEAD', '--variant', 'local'], process.cwd()), /cannot be combined/);
});

test('one page is captured at a time unless --workers or COMPENDIUM_WORKERS says otherwise', (t) => {
  const inherited = process.env.COMPENDIUM_WORKERS;
  t.after(() => {
    if (inherited === undefined) delete process.env.COMPENDIUM_WORKERS;
    else process.env.COMPENDIUM_WORKERS = inherited;
  });
  delete process.env.COMPENDIUM_WORKERS;
  assert.equal(parseCompendiumArgs([], process.cwd()).workers, 1);
  assert.equal(parseCompendiumArgs(['--workers', '4'], process.cwd()).workers, 4);
  for (const bad of ['0', '-1', '1.5', 'many']) {
    assert.throws(() => parseCompendiumArgs(['--workers', bad], process.cwd()), /--workers/);
  }
  process.env.COMPENDIUM_WORKERS = '3';
  assert.equal(parseCompendiumArgs([], process.cwd()).workers, 3);
  assert.equal(parseCompendiumArgs(['--workers', '2'], process.cwd()).workers, 2);
});
