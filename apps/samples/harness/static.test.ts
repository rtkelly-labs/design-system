import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { resolveFile } from './static.ts';

const root = mkdtempSync(path.join(tmpdir(), 'static-'));
mkdirSync(path.join(root, 'kanban'));
writeFileSync(path.join(root, 'index.html'), 'home');
writeFileSync(path.join(root, 'kanban', 'index.html'), 'board');
writeFileSync(path.join(root, 'build-info.json'), '{}');

test('a directory path serves its index.html', () => {
  assert.equal(resolveFile(root, '/kanban/?level=sketch&embed=1'), path.join(root, 'kanban', 'index.html'));
  assert.equal(resolveFile(root, '/'), path.join(root, 'index.html'));
  assert.equal(resolveFile(root, '/build-info.json'), path.join(root, 'build-info.json'));
});

test('nothing outside the root is reachable', () => {
  assert.equal(resolveFile(root, '/../../etc/passwd'), undefined);
  assert.equal(resolveFile(root, '/%2e%2e/%2e%2e/etc/passwd'), undefined);
  assert.equal(resolveFile(root, '/%E0%A4%A'), undefined);
});

test('an unknown path names nothing', () => {
  assert.equal(resolveFile(root, '/inbox/'), undefined);
});
