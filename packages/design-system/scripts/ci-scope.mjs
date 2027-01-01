#!/usr/bin/env node
/**
 * Which suites a pull request leaves to the merge queue.
 *
 *   node scripts/ci-scope.mjs [--base HEAD^1]   the answer for this checkout
 *
 * The browser suites after `test:visual`, the applied site and the samples are
 * most of a run's cost and almost never fail: in the 30 days to 29 December
 * 2026, 833 finished pull-request runs failed on them 12 times. The queue runs
 * all of them on the commit that becomes `main`, so nothing merges without
 * them. A pull request runs one early only when it edits what that suite is
 * about, because that is when it fails: see `RULES`.
 *
 * It only ever defers. No diff, an empty diff or a throw leaves the outputs
 * unset, and `ci.yml` runs everything.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from './repo-root.mjs';

const PKG = 'packages/design-system/';
/** What writes the `dist/` the site and the samples are built on. */
const BUILD = /^packages\/packaging\/src\/(?!.*\.test\.mjs$)/;

/** Paths that change how every suite runs. */
const EVERY = [/^\.github\/workflows\/ci\.yml$/, /^\.github\/actions\//, /^packages\/design-system\/scripts\/ci-scope\.mjs$/];

/** The paths each deferred suite is about. A change to one of them runs the suite on the pull request. */
export const RULES = {
  // `test:a11y`, `test:edges` and `test:backgrounds`. The tokens and the
  // stylesheets reach every story, and the specs and what they import are the
  // suites themselves. `tests/visual.spec.ts` is left out on purpose: every new
  // component adds a row there, and while it counted, 20 of the first 27 runs
  // under these rules ran all three suites and only 4 of them had another reason to.
  browser: [
    new RegExp(`^${PKG}tests/(a11y|edges|backgrounds)\\.spec\\.ts$`),
    new RegExp(`^${PKG}tests/((story-ready|edges)\\.ts|edges\\.baseline\\.json)$`),
    new RegExp(`^${PKG}playwright\\.config\\.ts$`),
    new RegExp(`^${PKG}src/theme/`),
    new RegExp(`^${PKG}src/[^/]+\\.css$`),
    new RegExp(`^${PKG}src/lib/backgrounds/`),
  ],
  // The previews are the site's catalogue and nothing else. The site shows five of
  // the samples' pages from their own source (ADR 0023), so their source is its too.
  site: [/^apps\/site\//, /^apps\/samples\/src\//, new RegExp(`^${PKG}src/(.*\\.preview|lib/preview)\\.ts$`), BUILD],
  samples: [/^apps\/samples\//, /^\.github\/workflows\/samples\.yml$/, BUILD],
};

/** `{ browser, site, samples }`, true where the suite waits for the queue. */
export function deferred(files) {
  if (!files.length) return Object.fromEntries(Object.keys(RULES).map((suite) => [suite, false]));
  const hits = (rules) => files.some((file) => rules.some((rule) => rule.test(file)));
  const all = hits(EVERY);
  return Object.fromEntries(Object.entries(RULES).map(([suite, rules]) => [suite, !all && !hits(rules)]));
}

function main() {
  const at = process.argv.indexOf('--base');
  const base = at > 0 ? process.argv[at + 1] : 'HEAD^1';
  // Both sides of a rename: a file moved out of `apps/site` changes the site.
  const files = execFileSync('git', ['diff', '--name-only', '--no-renames', base, 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const answer = deferred(files);
  const lines = Object.entries(answer).map(([suite, wait]) => `- \`${suite}\`: ${wait ? 'left to the merge queue' : 'runs here'}`);
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Suites this run leaves to the merge queue\n\n${lines.join('\n')}\n`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(answer).map(([suite, wait]) => `defer-${suite}=${wait}\n`).join(''));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
