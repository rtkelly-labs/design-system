#!/usr/bin/env node
/**
 * Does every document that is pointed at exist?
 *
 * Documents hold decisions, and code points at them for the reason behind a line. Three things are checked: a relative
 * link in a Markdown file, the heading it names, and a `docs/….md` path or an ADR number written in code, a workflow or
 * another document.
 *
 * And a document named in the root `.ls-lint.yml`, which refuses every other Markdown file: an entry for one that was
 * deleted would let it come back unseen.
 *
 * Not read: the changelog's past, which may name what is gone; other people's skills; and tests, whose paths are often
 * made up.
 *
 *   node scripts/check-docs.mjs           fail on a reference to nothing
 *   node scripts/check-docs.mjs --list    print every one that was checked
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { REPO_ROOT } from './repo-root.mjs';

const PACKAGE = 'packages/design-system';
const SKIPPED = /^(\.claude\/skills\/|\.agents\/|packages\/design-system\/(CHANGELOG\.md|api\/))|\.test\.[a-z]+$|\.stories\.tsx$/;
const READ = /\.(md|mdx|mjs|mts|ts|tsx|css|yml|yaml|py)$|(^|\/)\.gitignore$/;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: REPO_ROOT, encoding: 'utf8' })
  .split('\n')
  .filter((file) => READ.test(file) && !SKIPPED.test(file) && existsSync(path.join(REPO_ROOT, file)));

const adrs = new Set(readdirSync(path.join(REPO_ROOT, PACKAGE, 'docs/adr')).map((name) => name.slice(0, 4)));

/** Headings as GitHub links to them. */
const anchorsOf = (file) =>
  new Set(
    [...readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').matchAll(/^#{1,6} (.+)$/gm)].map((heading) =>
      heading[1].toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/ /g, '-'),
    ),
  );

const checked = [];
const problems = [];

for (const file of files) {
  const text = readFileSync(path.join(REPO_ROOT, file), 'utf8');
  const report = (index, reference, ok) => {
    const line = `${file}:${text.slice(0, index).split('\n').length}  ${reference}`;
    checked.push(line);
    if (!ok) problems.push(line);
  };

  if (/\.md$/.test(file)) {
    for (const link of text.matchAll(/\]\((?![a-z]+:|\/)([^)\s]+)\)/g)) {
      const [target, anchor] = link[1].split('#');
      const to = target ? path.resolve(REPO_ROOT, path.dirname(file), target) : path.join(REPO_ROOT, file);
      report(link.index, link[1], existsSync(to) && (!anchor || !to.endsWith('.md') || anchorsOf(to).has(anchor)));
    }
  }

  // A path in prose or a comment may be written from the package, from the root, or from beside the file.
  for (const cited of text.matchAll(/(?<![\w/:.-]|\]\()((?:packages\/[\w-]+\/)?docs\/[\w/-]+\.md)\b/g)) {
    const from = [REPO_ROOT, path.join(REPO_ROOT, PACKAGE), path.join(REPO_ROOT, path.dirname(file))];
    report(cited.index, cited[1], from.some((root) => existsSync(path.join(root, cited[1]))));
  }

  for (const cited of text.matchAll(/\bADR[ -]?(\d{4})\b/g)) report(cited.index, cited[0], adrs.has(cited[1]));
}

// `TODO.md` is allowed and never committed.
const allowed = readFileSync(path.join(REPO_ROOT, '.ls-lint.yml'), 'utf8').matchAll(/^ {2}- "?([^"\s]+\.md)"?$/gm);
for (const [, file] of allowed) {
  if (file === 'TODO.md') continue;
  checked.push(`.ls-lint.yml  ${file}`);
  if (!existsSync(path.join(REPO_ROOT, file))) problems.push(`.ls-lint.yml  ${file}`);
}

if (process.argv.includes('--list')) for (const line of checked) console.log(`  ${line}`);

if (problems.length > 0) {
  console.error(`References to a document that is not there (${problems.length}):\n`);
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error('\nPoint at the document that holds the decision now, or say the reason where the reference is.');
  process.exit(1);
}

console.log(`Documents OK: ${checked.length} references in ${files.length} files resolve.`);
