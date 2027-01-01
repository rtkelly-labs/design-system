import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { breakingNote, entry, parseTitle, releaseBefore, render, summary } from './changelog.mjs';

describe('a title', () => {
  it('is read as a conventional commit', () => {
    expect(parseTitle('feat(card)!: a card has a weight (#12)')).toEqual({ type: 'feat', scope: 'card', breaking: true, text: 'a card has a weight', number: 12 });
    expect(parseTitle('fix: it no longer jumps')).toMatchObject({ type: 'fix', breaking: false, number: undefined });
    expect(parseTitle('Merge branch main')).toBeNull();
  });
});

describe('what a consumer has to do', () => {
  it.each([
    ['a paragraph', 'What it is.\n\n**Breaking:** rename `a` to `b`.\n\nChecked.', 'rename `a` to `b`.'],
    ['a paragraph and its list', 'What it is.\n\n**Breaking:** what to do:\n\n- Rename `a`.\n- Delete `c`.\n\nChecked.', 'what to do:\n\n- Rename `a`.\n- Delete `c`.'],
    ['one bullet of a list', '- Faster.\n- **Breaking:** rename `a`.\n- Smaller.', 'rename `a`.'],
    ['a heading', '## Breaking changes\n\nRename `a`.\n\nDelete `c`.\n\n## Checks\n\nAll pass.', 'Rename `a`.\n\nDelete `c`.'],
    ['a footer', 'What it is.\n\nBREAKING CHANGE: rename `a`.', 'rename `a`.'],
  ])('is read from %s', (_name, body, note) => expect(breakingNote(body)).toBe(note));

  it('is empty when the pull request does not say', () => {
    expect(breakingNote('What it is.\n\nNothing is breaking here.')).toBe('');
    expect(breakingNote(null)).toBe('');
  });
});

describe('a summary', () => {
  it('is the first paragraph that is about the change', () => {
    expect(summary('<!-- a template -->\n## What changes\n\nStacked on #12.\n\n| a | b |\n|---|---|\n\nA card has a weight.\n\nMore.')).toBe('A card has a weight.');
  });

  it('leaves out what a review tool appended', () => {
    expect(summary('\n\n---\n_Generated_\n\n## Summary by CodeRabbit\n\nLong.')).toBe('');
  });
});

describe('an entry', () => {
  const title = parseTitle('feat(card): a card has a weight (#12)');

  it('is the title and the summary, with links that work from anywhere', () => {
    const text = entry({ title, body: 'See [the rule](../../DESIGN.md) and\n[why](./docs/adr/0001.md).' });
    expect(text).toMatch(/^- \*\*A card has a weight\*\* \(\[#12\]\(\S+\/pull\/12\)\)\n\n {2}See /);
    expect(text).toContain('/blob/main/DESIGN.md) and\n  [why](');
    expect(text).toContain('/blob/main/packages/design-system/docs/adr/0001.md)');
  });

  it('is under one heading, the breaking ones first', () => {
    const breaking = { title: parseTitle('fix(card)!: smaller (#13)'), body: '**Breaking:** pass `size`.' };
    const text = render([{ title, body: '' }, { title: parseTitle('fix: it stays (#14)'), body: '' }, breaking]);
    expect(text.match(/^## .*|#\d+/gm)).toEqual(['## Breaking', '#13', '## New', '#12', '## Fixed', '#14']);
  });
});

describe('the release before', () => {
  let repo;
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, stdio: 'pipe' });
  beforeAll(() => {
    repo = mkdtempSync(path.join(tmpdir(), 'changelog-'));
    git('init', '-q');
    for (const tag of ['archive/rtkelly-labs/v0.19.0', 'archive/rtkelly-labs/v0.20.0', 'archive/samples/main', 'v0.0.1', 'v0.0.2']) {
      git('commit', '-q', '--allow-empty', '-m', tag);
      git('tag', tag);
    }
  });
  afterAll(() => rmSync(repo, { recursive: true, force: true }));

  it('is the last one under the old name, for the first under the new', () => expect(releaseBefore('v0.0.1', repo)).toBe('archive/rtkelly-labs/v0.20.0'));
  it('is the last one under the new name after that', () => expect(releaseBefore('v0.0.2', repo)).toBe('v0.0.1'));
});
