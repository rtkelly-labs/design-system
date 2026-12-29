#!/usr/bin/env node
/**
 * Whether a daily workflow has anything new to look at.
 *
 *   node scripts/since-last-run.mjs --workflow a11y-daily.yml
 *
 * Writes `run` and `last` (the commit its last passing run looked at) to
 * `GITHUB_OUTPUT`. A scheduled run is skipped when `main` has not moved since
 * the workflow last passed, or when `main` has had no commit for a month. A run
 * that failed is not one to skip on: the next day tries the same commit again,
 * so a red result is never replaced by a skipped green one.
 *
 * It only skips on an answer. A dispatch, no earlier run or a failed lookup runs.
 */

import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const DAY = 24 * 60 * 60 * 1000;
export const QUIET_DAYS = 30;

/** `{ run, last, why }` for the commit `sha`, committed at `committed`, given the workflow's passing runs, newest first. */
export function decide({ event, sha, committed, runs, now = Date.now() }) {
  // A dispatch publishes nothing and may be of any branch, so it is not a run to skip on.
  const last = (runs ?? []).find((run) => ['schedule', 'push'].includes(run.event) && run.head_branch === 'main')?.head_sha ?? null;
  if (event !== 'schedule') return { run: true, last, why: `asked for by ${event}` };
  const age = (now - Date.parse(committed ?? '')) / DAY;
  if (age > QUIET_DAYS) return { run: false, last, why: `no commit for ${Math.floor(age)} days` };
  if (last === sha) return { run: false, last, why: 'no commit since the last passing run' };
  return { run: true, last, why: last ? `new commits since ${last.slice(0, 7)}` : 'no earlier passing run' };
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
  const { values } = parseArgs({ options: { workflow: { type: 'string' } } });
  if (!values.workflow) throw new Error('--workflow is required');
  const { GITHUB_SHA: sha, GITHUB_EVENT_NAME: event, GITHUB_OUTPUT } = process.env;
  let answer = { run: true, last: null, why: 'could not look up the last run' };
  try {
    const [commit, passed] = await Promise.all([
      github(`/commits/${sha}`),
      github(`/actions/workflows/${values.workflow}/runs?branch=main&status=success&per_page=50`),
    ]);
    answer = decide({ event, sha, committed: commit.commit.committer.date, runs: passed.workflow_runs });
  } catch (error) {
    console.log(`::warning::since-last-run: ${error.message}`);
  }
  console.log(`${answer.run ? 'Running' : 'Skipping'}: ${answer.why}.`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `run=${answer.run}\nlast=${answer.last ?? ''}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
