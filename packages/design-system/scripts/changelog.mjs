#!/usr/bin/env node
/**
 * The changelog, made from the pull requests that were merged. There is no file of it to keep.
 *
 *   pnpm changelog                    since the last release
 *   pnpm changelog v0.20.0            what was in that release
 *   pnpm changelog HEAD v0.19.0       up to one commit, since another
 *   pnpm changelog --pr 751           one pull request's entry, before it is merged
 *
 * An entry is the pull request's title and its first paragraph. A breaking one, with `!` in its title, says what to do
 * in a `**Breaking:**` paragraph or under a heading with that word, and that is its entry. `--pr` fails when it is not
 * there, and CI runs it: after the merge there is nobody left to ask.
 *
 * Only what reaches a consumer is listed: a `feat`, a `fix`, a `perf` or anything breaking, that touched what the
 * package ships.
 */

import { execFile, execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { REPO_ROOT } from './repo-root.mjs';

const REPO = process.env.GITHUB_REPOSITORY ?? 'umbound/design-system';
const PACKAGE = 'packages/design-system';
const SHIPPED = [
  ...['src', 'tokens', 'terminal', 'skills', 'package.json'].map((name) => `${PACKAGE}/${name}`),
  `:!${PACKAGE}/src/stories`,
  ':!*.test.*',
];
/** Until December 2026 a pull request wrote its entry here, so the older ones say what to do in their own diff. */
const OLD_FILE = `${PACKAGE}/CHANGELOG.md`;

const GROUPS = [
  ['Breaking', (change) => change.breaking],
  ['New', (change) => change.type === 'feat'],
  ['Fixed', () => true],
];

/** `feat(scope)!: what it does (#12)`, or `null` for a subject that is not one. */
export function parseTitle(subject) {
  const match = /^(\w+)(?:\(([^)]*)\))?(!)?: (.+?)(?: \(#(\d+)\))?$/.exec(subject);
  if (!match) return null;
  const [, type, scope, bang, text, number] = match;
  return { type, scope, breaking: Boolean(bang), text, number: number && Number(number) };
}

/** A body as blocks, without what tools add to it. */
const blocksOf = (body) =>
  (body ?? '')
    .replace(/\r/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .split(/\n---\n|\n## Summary by CodeRabbit/)[0]
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

const isHeading = (block) => /^#{1,6} /.test(block);

/** What a consumer has to do, as the pull request says it. Empty when it does not. */
export function breakingNote(body) {
  const blocks = blocksOf(body);
  const note = [];
  for (let i = 0; i < blocks.length; i += 1) {
    if (/^#{1,6} .*\bbreaking\b/i.test(blocks[i])) {
      // A heading may have its text on the next line, in the same block.
      const [, ...rest] = blocks[i].split('\n');
      if (rest.join('').trim()) note.push(rest.join('\n').trim());
      while (i + 1 < blocks.length && !isHeading(blocks[i + 1])) note.push(blocks[(i += 1)]);
    } else {
      const lines = blocks[i].split('\n');
      const start = lines.findIndex((line) => /^(?:[-*] )?(?:\*\*Breaking\b|BREAKING CHANGE:)/i.test(line));
      if (start === -1) continue;
      const bullet = /^[-*] /.test(lines[start]);
      const end = bullet ? lines.findIndex((line, at) => at > start && /^[-*] /.test(line)) : -1;
      note.push(lines.slice(start, end === -1 ? undefined : end).join('\n').replace(/^[-*] /, ''));
      // "**Breaking:** what to do:" and then the list of it.
      if (/:\**$/.test(blocks[i]) && blocks[i + 1] && !isHeading(blocks[i + 1])) note.push(blocks[(i += 1)]);
    }
  }
  return note.join('\n\n').replace(/^(?:\*\*Breaking[^*]*\*\*:?|BREAKING CHANGE:)\s*/i, '').trim();
}

/** Where a pull request sits among others, which is nothing to a consumer. */
const PLACE = /^(?:stacked on|part (?:of|\d+)|(?:the )?(?:first|second|third|last) of|follows|closes|fixes|depends on|replaces) .{0,120}$/i;

/** The first paragraph that is one: not a heading, a table, a picture or a link on its own. */
export const summary = (body) =>
  blocksOf(body).find((block) => !isHeading(block) && !PLACE.test(block) && !/^(\||!\[|https?:\/\/\S+$|>)/.test(block)) ?? '';

/** Links that were relative to the package, for a page that is not in the repository. */
const absolute = (text) =>
  text.replace(/\]\((\.\.?\/[^)\s]+)\)/g, (_, to) => `](https://github.com/${REPO}/blob/main/${path.posix.join(PACKAGE, to)})`);

export function entry({ title, body, written = '' }) {
  const note = written || (title.breaking && breakingNote(body)) || summary(body);
  const link = title.number ? ` ([#${title.number}](https://github.com/${REPO}/pull/${title.number}))` : '';
  const head = `- **${title.text[0].toUpperCase()}${title.text.slice(1)}**${link}`;
  return note ? `${head}\n\n${absolute(note).replace(/^(?=.)/gm, '  ')}` : head;
}

export function render(changes) {
  const left = [...changes];
  const sections = GROUPS.map(([name, belongs]) => {
    const mine = left.filter(({ title }) => belongs(title));
    for (const change of mine) left.splice(left.indexOf(change), 1);
    return mine.length ? `## ${name}\n\n${mine.map(entry).join('\n\n')}` : '';
  });
  return sections.filter(Boolean).join('\n\n') || 'Nothing a consumer would notice.';
}

/* ------------------------------------------------------------------ */

const git = (...args) => execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const quietly = (...args) => {
  try {
    return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

async function pull(number) {
  const { stdout } = await promisify(execFile)('gh', ['api', `repos/${REPO}/pulls/${number}`], { maxBuffer: 16 * 1024 * 1024 });
  return JSON.parse(stdout);
}

/** A line without its links, whose targets were edited later. */
const key = (line) => line.replace(/\[[^\]]*\]\([^)]*\)/g, '');

/**
 * The paragraphs of the old file, as it was last, by the commit that wrote each one's first line. Oldest first, so a
 * paragraph that was moved or edited stays with the pull request it is about.
 */
function writtenIn(commits, to) {
  const last = quietly('rev-list', '-1', to, '--', OLD_FILE);
  const text = quietly('show', `${to}:${OLD_FILE}`) || quietly('show', `${last}^:${OLD_FILE}`);
  const paragraphs = new Map(text.split(/\n\s*\n/).filter((one) => !one.startsWith('#')).map((one) => [key(one.trim().split('\n')[0]), one.trim()]));
  const written = new Map();
  for (const { sha } of [...commits].reverse()) {
    const mine = [];
    for (const line of quietly('show', '--format=', '--unified=0', sha, '--', OLD_FILE).split('\n')) {
      const found = line.startsWith('+') && paragraphs.get(key(line.slice(1)));
      if (!found) continue;
      mine.push(found);
      paragraphs.delete(key(line.slice(1)));
    }
    written.set(sha, mine.join('\n\n'));
  }
  return written;
}

async function between(to, from) {
  const wanted = git('log', '--no-merges', '--format=%H %s', `${from}..${to}`, '--', ...SHIPPED)
    .split('\n')
    .filter(Boolean)
    .map((line) => ({ sha: line.slice(0, 40), title: parseTitle(line.slice(41)) }))
    .filter(({ title }) => title && (title.breaking || ['feat', 'fix', 'perf'].includes(title.type)));

  const old = writtenIn(wanted, to);
  const changes = [];
  for (let i = 0; i < wanted.length; i += 8) {
    changes.push(
      ...(await Promise.all(
        wanted.slice(i, i + 8).map(async ({ sha, title }) => {
          const written = old.get(sha);
          return { title, written, body: written || !title.number ? '' : (await pull(title.number)).body };
        }),
      )),
    );
  }
  for (const { title, written, body } of changes) {
    if (title.breaking && !written && !breakingNote(body)) console.error(`#${title.number} is breaking and does not say what to do.`);
  }
  return render(changes);
}

/**
 * What a release is tagged. The ones from before the packages moved to `@umbound` are kept under `archive/`, because the
 * new ones count from 0.0.1 again and would want the same names. The first new release is described since the last of them.
 */
const RELEASE_TAGS = ['v*', 'archive/rtkelly-labs/v*'];

/** The nearest release before a commit, not counting one the commit itself is. */
export function releaseBefore(to, cwd = REPO_ROOT) {
  try {
    return execFileSync('git', ['describe', '--tags', '--abbrev=0', ...RELEASE_TAGS.flatMap((tag) => ['--match', tag]), `${to}^`], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    if (execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd, encoding: 'utf8' }).trim() === 'true') {
      throw new Error('No release tag found in shallow clone; run `git fetch --unshallow --tags` first.');
    }
    return execFileSync('git', ['rev-list', '--max-parents=0', to], { cwd, encoding: 'utf8' }).trim().split('\n')[0];
  }
}

async function main(args) {
  if (args[0] === '--pr') {
    const { title: subject, body, number } = await pull(args[1]);
    const title = parseTitle(subject);
    if (!title) throw new Error(`"${subject}" is not a conventional title.`);
    console.log(entry({ title: { ...title, number }, body }));
    if (title.breaking && !breakingNote(body)) {
      throw new Error(`#${number} is breaking. Say what a consumer has to do in a paragraph that starts with "**Breaking:**".`);
    }
    return;
  }
  const [to = 'HEAD', from = releaseBefore(to)] = args;
  console.log(await between(to, from));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.stderr || error.message);
    process.exit(1);
  });
}
