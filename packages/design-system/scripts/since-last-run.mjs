#!/usr/bin/env node
/**
 * Whether a daily workflow has anything new to look at.
 *
 *   node scripts/since-last-run.mjs --workflow a11y-daily.yml
 *
 * Writes `run` and `last` (the commit its last passing run looked at) to
 * `GITHUB_OUTPUT`. A scheduled run is skipped when `main` has not moved since
 * the workflow last passed, or when `main` has had no commit for a month. A run
 * that failed is not one to skip on: the next day tries the same commit again.
 * After a quiet month it stops trying, and exits 1 instead, so a red result is
 * never replaced by a skipped green one.
 *
 * `--same-commit` is for a random run, which looks at something else each time: only a
 * quiet month stops it.
 *
 * It only skips on an answer. A dispatch, no earlier run or a failed lookup runs.
 */

import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const DAY = 24 * 60 * 60 * 1000;
export const QUIET_DAYS = 30;

/** `{ run, last, why, failing }` for the commit `sha`, committed at `committed`, given the workflow's runs on `main`, newest first. */
export function decide({ event, sha, committed, runs, sameCommit = false, now = Date.now() }) {
  // A dispatch publishes nothing and may be of any branch, so it is not a run to skip on.
  const own = (runs ?? []).filter((run) => ['schedule', 'push'].includes(run.event) && run.head_branch === 'main');
  const last = own.find((run) => run.conclusion === 'success')?.head_sha ?? null;
  if (event !== 'schedule') return { run: true, last, why: `asked for by ${event}` };
  const age = (now - Date.parse(committed ?? '')) / DAY;
  if (last === sha && !sameCommit) return { run: false, last, why: 'no commit since the last passing run' };
  if (age > QUIET_DAYS) {
    const failing = own.find((run) => run.head_sha === sha && run.conclusion)?.conclusion === 'failure';
    return { run: false, last, failing, why: `no commit for ${Math.floor(age)} days${failing ? ', and this one still fails' : ''}` };
  }
  return { run: true, last, why: last === sha ? 'the same commit, at random again' : last ? `new commits since ${last.slice(0, 7)}` : 'no earlier passing run' };
}

async function github(path) {
  const { GITHUB_API_URL = 'https://api.github.com', GITHUB_REPOSITORY, GH_TOKEN } = process.env;
  const response = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}${path}`, {
    headers: { accept: 'application/vnd.github+json', ...(GH_TOKEN ? { authorization: `Bearer ${GH_TOKEN}` } : {}) },
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function main() {
  const { values } = parseArgs({ options: { workflow: { type: 'string' }, 'same-commit': { type: 'boolean' } } });
  if (!values.workflow) throw new Error('--workflow is required');
  const { GITHUB_SHA: sha, GITHUB_EVENT_NAME: event, GITHUB_OUTPUT } = process.env;
  let answer = { run: true, last: null, why: 'could not look up the last run' };
  try {
    const [commit, listed] = await Promise.all([
      github(`/commits/${sha}`),
      github(`/actions/workflows/${values.workflow}/runs?branch=main&per_page=100`),
    ]);
    answer = decide({ event, sha, committed: commit.commit.committer.date, runs: listed.workflow_runs, sameCommit: values['same-commit'] });
  } catch (error) {
    console.log(`::warning::since-last-run: ${error.message}`);
  }
  console.log(`${answer.run ? 'Running' : 'Skipping'}: ${answer.why}.`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `run=${answer.run}\nlast=${answer.last ?? ''}\n`);
  if (answer.failing) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
