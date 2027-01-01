#!/usr/bin/env node
/**
 * Opens an issue for each new finding of a nightly exploration, so it can be taken up like any other work.
 *
 *   node scripts/exploration-issues.mjs temp/exploration/findings.json            say what it would do
 *   node scripts/exploration-issues.mjs temp/exploration/findings.json --write    do it
 *
 * What to do about each is decided in `exploration-report.mjs`. Closing an issue as not planned
 * accepts the finding. Closing it as completed says it is fixed, so it is reopened if it is met again.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { file, issueBody, title } from './exploration-report.mjs';

const LABEL = 'exploration';
const { values, positionals } = parseArgs({ allowPositionals: true, options: { write: { type: 'boolean', default: false } } });
const { findings, commit, run } = JSON.parse(readFileSync(positionals[0], 'utf8'));
const known = JSON.parse(readFileSync(path.join(import.meta.dirname, '../tests/exploration/known.json'), 'utf8'));
const repo = process.env.GITHUB_REPOSITORY;
const api = (route, body) => JSON.parse(execFileSync('gh', ['api', `repos/${repo}/${route}`, ...(body ? ['--method', body.method, '--input', '-'] : [])], { encoding: 'utf8', input: body ? JSON.stringify(body.fields) : undefined, maxBuffer: 64 * 1024 * 1024 }));

const issues = [];
for (let page = 1, got; page === 1 || got.length === 100; page += 1) {
  got = api(`issues?labels=${LABEL}&state=all&per_page=100&page=${page}`);
  issues.push(...got);
}

const { steps, held } = file({ findings, known, issues });
for (const step of steps) {
  console.log(`${step.do}  ${step.number ? `#${step.number}  ` : ''}${title(step.finding)}`);
  if (!values.write) continue;
  // An issue's first use of a label creates it.
  if (step.do === 'open') api('issues', { method: 'POST', fields: { title: title(step.finding), labels: [LABEL], body: issueBody(step.finding, { commit, run }) } });
  else {
    api(`issues/${step.number}`, { method: 'PATCH', fields: { state: 'open' } });
    api(`issues/${step.number}/comments`, { method: 'POST', fields: { body: `Met again at ${commit}${run ? `, in ${run}` : ''}.` } });
  }
}
console.log(`${steps.length} to do${held ? `, and ${held} more new ones for another night` : ''}${values.write ? '' : ' (nothing written)'}`);
