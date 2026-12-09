import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Experiment } from './experiment.ts';
import { judge, judgeStylesheet, readVerdict } from './server.ts';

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

/* ------------------------------------------------ the session, end to end */


/** A stand-in live variant: answers build-info.json after `delay` ms, with whatever `id` holds now. */
async function fakeLive(state: { id: string; delay: number }) {
  const server = createServer((_req, res) => {
    setTimeout(() => {
      res.writeHead(200, { 'content-type': 'application/json' }).end(
        JSON.stringify({ id: state.id, root: '/nonexistent', sha: 'abc', dirty: false, designSystem: {} }),
      );
    }, state.delay);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

async function session(state: { id: string; delay: number }) {
  const a = await fakeLive(state);
  const b = await fakeLive(state);
  const repo = mkdtempSync(path.join(tmpdir(), 'judge-'));
  const experiment: Experiment = {
    id: 'race',
    question: 'q',
    samples: ['kanban'],
    levels: ['midnight'],
    widths: [1280],
    criteria: [],
    repeats: 3,
    controls: 0,
    variants: [
      { id: 'a', url: a.origin },
      { id: 'b', url: b.origin },
    ],
  };
  const quiet = console.log;
  console.log = () => {};
  const judged = await judge(experiment, repo, 0, 'git:origin/main').finally(() => (console.log = quiet));
  const base = `http://127.0.0.1:${(judged.address() as AddressInfo).port}`;
  const post = async (route: string, body?: unknown) => {
    const res = await fetch(base + route, { method: 'POST', body: JSON.stringify(body ?? {}) });
    return { status: res.status, json: (await res.json()) as Record<string, unknown> };
  };
  const lines = () => {
    const file = path.join(repo, 'results', 'race.jsonl');
    return existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean) : [];
  };
  const close = () =>
    [judged, a.server, b.server].forEach((s) => {
      s.closeAllConnections();
      s.close();
    });
  return { post, lines, close };
}

const vote = (trial: unknown) => ({ trial, choice: 'left', criteria: {}, reason: '', ms: 10 });

test('two verdicts for one trial record it once and do not skip the next', async () => {
  const state = { id: 'run-1', delay: 50 };
  const s = await session(state);
  try {
    const first = await s.post('/api/next');
    const [one, two, skip] = await Promise.all([
      s.post('/api/verdict', vote(first.json.trial)),
      s.post('/api/verdict', vote(first.json.trial)),
      s.post('/api/skip'),
    ]);
    assert.deepEqual([one.status, two.status, skip.status].sort(), [200, 409, 409]);
    assert.equal(s.lines().length, 1);
    const after = await s.post('/api/next');
    assert.equal(after.json.index, 2);
  } finally {
    s.close();
  }
});

test('a live server that restarted since the trial loaded is refused, and the trial is served again', async () => {
  const state = { id: 'run-1', delay: 0 };
  const s = await session(state);
  try {
    const first = await s.post('/api/next');
    state.id = 'run-2';
    const refused = await s.post('/api/verdict', vote(first.json.trial));
    assert.equal(refused.status, 409);
    assert.match(String(refused.json.error), /restarted since this trial loaded/);
    assert.equal(s.lines().length, 0);
    const again = await s.post('/api/next');
    assert.equal(again.json.trial, first.json.trial);
    const accepted = await s.post('/api/verdict', vote(again.json.trial));
    assert.equal(accepted.status, 200);
    const record = JSON.parse(s.lines()[0]!);
    assert.equal(record.left.build.id, 'run-2');
  } finally {
    s.close();
  }
});

test('a build-info answer that never finishes cannot hold a verdict open', async () => {
  const state = { id: 'run-1', delay: 0 };
  const s = await session(state);
  try {
    const first = await s.post('/api/next');
    state.delay = 5_000; // past the 3 s deadline
    const started = performance.now();
    const res = await s.post('/api/verdict', vote(first.json.trial));
    assert.ok(performance.now() - started < 10_000);
    // A server that stops answering cannot vouch for the build on screen, so the vote is refused, promptly.
    assert.equal(res.status, 409);
    assert.equal(s.lines().length, 0);
  } finally {
    s.close();
  }
});

test('a next answer that lands while a verdict is recorded cannot replace the build that verdict is checked against', async () => {
  const state = { id: 'run-1', delay: 0 };
  const s = await session(state);
  try {
    const first = await s.post('/api/next');
    // The live server restarts; a second next for the same trial starts first,
    // then the verdict. The next answers while the verdict is being recorded.
    state.id = 'run-2';
    state.delay = 100;
    const again = s.post('/api/next');
    await new Promise((resolve) => setTimeout(resolve, 20));
    const verdict = s.post('/api/verdict', vote(first.json.trial));
    const [late, refused] = await Promise.all([again, verdict]);
    assert.equal(late.status, 409);
    assert.equal(refused.status, 409);
    assert.match(String(refused.json.error), /restarted since this trial loaded/);
    assert.equal(s.lines().length, 0);
  } finally {
    s.close();
  }
});

test('the judging page is styled by Tailwind compiled from its own markup, on the design system roles', async () => {
  const css = await judgeStylesheet();
  // A role utility from judge.html, the ready-state variant judge.js sets, and the level tokens behind them.
  assert.match(css, /\.bg-surface-raised\s*\{\s*background-color:\s*var\(--color-surface-raised\)/);
  assert.match(css, /\.group-\\\[\\\.ready\\\]\\:visible/);
  assert.match(css, /\[data-theme="midnight"\]/);
});
