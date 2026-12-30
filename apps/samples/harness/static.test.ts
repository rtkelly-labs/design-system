import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import { serveStatic } from './static.ts';

const root = mkdtempSync(path.join(tmpdir(), 'static-'));
mkdirSync(path.join(root, 'kanban'));
writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>home</title>home');
writeFileSync(path.join(root, 'kanban', 'index.html'), '<!doctype html><title>board</title>board');
writeFileSync(path.join(root, '404.html'), '<!doctype html><title>missing</title>missing');
writeFileSync(path.join(root, 'build-info.json'), '{"ok":true}');

// 8139 is the block's spare port (AGENTS.md rule 8): the harness tests' own server.
const PORT = 8139;
let server: Server;
const nodeEnv = process.env.NODE_ENV;
before(async () => {
  server = await serveStatic(root, PORT);
});
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

/** One raw GET, without following redirects or normalising the path. */
function get(urlPath: string): Promise<{ status: number; body: string; location?: string; cache?: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: PORT, path: urlPath }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () =>
        resolve({ status: res.statusCode ?? 0, body, location: res.headers.location, cache: res.headers['cache-control'] }),
      );
    });
    req.on('error', reject);
    req.end();
  });
}

test('serving leaves NODE_ENV as it was: the next variant installs in this process', () => {
  assert.equal(process.env.NODE_ENV, nodeEnv);
});

test('a server that cannot start leaves NODE_ENV as it was too', async () => {
  await assert.rejects(serveStatic(root, PORT), /8139/);
  assert.equal(process.env.NODE_ENV, nodeEnv);
});

test('a directory path serves its index.html, query and all', async () => {
  assert.match((await get('/kanban/?level=sketch&embed=1')).body, /board/);
  assert.match((await get('/')).body, /home/);
  assert.equal((await get('/build-info.json')).body, '{"ok":true}');
});

test('a bare page path redirects to its trailing slash, keeping the query', async () => {
  const res = await get('/kanban?level=sketch');
  assert.equal(res.status, 308);
  assert.equal(res.location, '/kanban/?level=sketch');
});

test("an unknown path is the export's 404 page, with status 404", async () => {
  const res = await get('/inbox/');
  assert.equal(res.status, 404);
  assert.match(res.body, /missing/);
});

test('nothing outside the root is reachable', async () => {
  for (const p of ['/../../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd']) {
    const res = await get(p);
    assert.doesNotMatch(res.body, /root:/, p);
  }
});

test('nothing is cached', async () => {
  assert.equal((await get('/kanban/')).cache, 'no-store');
});
