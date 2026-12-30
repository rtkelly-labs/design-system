import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as ds from './index';

/** The readiness list is read by people deciding whether to use this package, so what it can be held to is held here. */
const root = path.resolve(import.meta.dirname, '..');
const doc = readFileSync(path.join(root, 'docs/capability-readiness.md'), 'utf8');

/** The rows of the first table after a heading, each as its cells. */
function table(heading: string): string[][] {
  const after = doc.split(`\n${heading}\n`)[1];
  if (after === undefined) throw new Error(`docs/capability-readiness.md has no "${heading}"`);
  const lines = after.split('\n');
  const start = lines.findIndex((line) => line.startsWith('|'));
  const length = lines.slice(start).findIndex((line) => !line.startsWith('|'));
  return lines.slice(start + 2, start + length).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
}

const matrix = table('## The matrix');
const rows = [...matrix, ...table('### Review a change'), ...table('### Inspect code')].map(([capability, answer, status, usedBy, issue]) => ({ capability, answer, status, usedBy, issue }));
const names = (wrong: typeof rows) => wrong.map((row) => row.capability);

describe('capability-readiness.md', () => {
  it('gives every row one of the three statuses', () => {
    expect(names(rows.filter((row) => !['`ready`', '`partial`', '`absent`'].includes(row.status!)))).toEqual([]);
  });

  it('says what a partial row is missing, and where that is tracked', () => {
    const partial = matrix.map(([capability, answer, status, , issue]) => ({ capability, answer, status, issue })).filter((row) => row.status === '`partial`');
    expect(partial.filter((row) => !row.answer!.includes('**Missing:**')).map((row) => row.capability)).toEqual([]);
    expect(names(rows.filter((row) => row.status === '`partial`' && !/^(#\d+|none filed)$/.test(row.issue!)))).toEqual([]);
    expect(names(rows.filter((row) => row.status === '`absent`' && !/^#\d+$/.test(row.issue!)))).toEqual([]);
  });

  it('says of every built row who uses it, or that no one does', () => {
    const says = /^(no one yet|(`(blog|rig|docs)`|a private app)( \([^)]+\))?(, |$))/;
    expect(names(rows.filter((row) => row.status !== '`absent`' && !says.test(row.usedBy!)))).toEqual([]);
  });

  it('counts its own rows at the top', () => {
    const count = (status: string) => rows.filter((row) => row.status === `\`${status}\``).length;
    const used = rows.filter((row) => row.usedBy !== 'no one yet' && row.usedBy !== '—').length;
    expect(doc).toContain(
      `**${rows.length} capabilities: ${count('ready')} \`ready\`, ${count('partial')} \`partial\`, ${count('absent')} \`absent\`. `
        + `An app outside this repository uses ${used} of them.**`,
    );
  });

  it('names only components the package exports', () => {
    const cells = [...rows.map((row) => row.answer!), ...table('### ARIA patterns').map((row) => row[1]!), ...table('### Base UI components').map((row) => row[1]!)];
    const named = cells.flatMap((cell) => Array.from(cell.matchAll(/`([A-Z][A-Za-z]+)`/g), (match) => match[1]!));
    // A type, and a story.
    const notComponents = ['BlogAuthor', 'SaasLandingPage'];
    expect([...new Set(named)].filter((name) => !(name in ds) && !notComponents.includes(name))).toEqual([]);
  });

  it('has an answer for every component Base UI has, so one it adds is not left out unsaid', () => {
    const { exports } = JSON.parse(readFileSync(path.join(root, 'node_modules/@base-ui/react/package.json'), 'utf8')) as { exports: Record<string, unknown> };
    const helpers = ['csp-provider', 'direction-provider', 'floating-ui-react', 'merge-props', 'types', 'unstable-use-media-query', 'use-render', 'package.json'];
    const theirs = Object.keys(exports).filter((key) => /^\.\/[a-z.-]+$/.test(key)).map((key) => key.slice(2)).filter((name) => !helpers.includes(name));
    expect(theirs.length).toBeGreaterThan(30);
    const listed = table('### Base UI components').flatMap((row) => row[0]!.split(', '));
    expect(theirs.filter((name) => !listed.includes(name))).toEqual([]);
  });
});
