import { describe, expect, it } from 'vitest';
import { decide } from './since-last-run.mjs';

const now = Date.parse('2026-12-30T05:00:00Z');
const run = (head_sha, event = 'schedule', head_branch = 'main', conclusion = 'success') => ({ head_sha, event, head_branch, conclusion });
const failed = (head_sha) => run(head_sha, 'schedule', 'main', 'failure');
const base = { event: 'schedule', sha: 'b', committed: '2026-12-29T19:00:00Z', now };

describe('since-last-run', () => {
  it('runs when main has moved since the last passing run', () => {
    expect(decide({ ...base, runs: [run('a')] })).toMatchObject({ run: true, last: 'a' });
  });

  it('skips when it has not', () => {
    expect(decide({ ...base, runs: [run('b'), run('a')] })).toMatchObject({ run: false, last: 'b' });
  });

  it('runs a random workflow on the same commit again, until main has been quiet for a month', () => {
    expect(decide({ ...base, sameCommit: true, runs: [run('b')] }).run).toBe(true);
    expect(decide({ ...base, sameCommit: true, committed: '2026-11-20T00:00:00Z', runs: [run('b')] }).run).toBe(false);
  });

  it('skips when main has been quiet for a month', () => {
    expect(decide({ ...base, committed: '2026-11-20T00:00:00Z', runs: [] }).run).toBe(false);
  });

  it('tries a failed commit again, and after a quiet month keeps it red instead', () => {
    expect(decide({ ...base, runs: [failed('b'), run('a')] })).toMatchObject({ run: true, last: 'a' });
    const quiet = { ...base, committed: '2026-11-20T00:00:00Z' };
    // The run asking is in the list too, with no conclusion yet.
    expect(decide({ ...quiet, runs: [run('b', 'schedule', 'main', null), failed('b'), run('a')] })).toMatchObject({ run: false, failing: true });
    expect(decide({ ...quiet, runs: [failed('a')] })).toMatchObject({ run: false, failing: false });
  });

  it('runs with no earlier run, and whenever it is dispatched', () => {
    expect(decide({ ...base, runs: [] })).toMatchObject({ run: true, last: null });
    expect(decide({ ...base, event: 'workflow_dispatch', runs: [run('b')] }).run).toBe(true);
  });

  it('does not count a dispatch or another branch as the last run', () => {
    expect(decide({ ...base, runs: [run('b', 'workflow_dispatch'), run('b', 'pull_request', 'x'), run('a', 'push')] })).toMatchObject({ run: true, last: 'a' });
  });
});
