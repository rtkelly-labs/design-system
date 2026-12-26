import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/** DESIGN.md §6: a quiet frame is 1px. `border-2` in the quiet edge's colour is a strong width on a quiet line. */
const ALLOWED: Record<string, string> = {
  'AlertList.tsx': 'the filter chips are buttons, which are 2px at every weight',
  'docs/figures/FileChangeTree.tsx': 'the view switch is a row of buttons',
  'docs/figures/SwatchCompare.tsx': 'the dashed box stands for a colour that is missing; it frames nothing',
};

const DIR = path.join(import.meta.dirname, 'components');
/** All four sides, and unprefixed only: a rule under a heading is not a frame, and `strong:border-2` is the rule kept. */
const wide = /(?<![\w:-])border-2(?![\w-])/;
const quiet = /(?<![\w:-])border-edge-(?:default|subtle)(?![\w-])/;

const offenders = globSync('**/*.tsx', { cwd: DIR })
  .filter((f) => !f.endsWith('.test.tsx'))
  .flatMap((f) =>
    (readFileSync(path.join(DIR, f), 'utf8').match(/(['"`])(?:(?!\1)[^\n])*\1/g) ?? [])
      .filter((s) => wide.test(s) && quiet.test(s))
      .map((s) => ({ file: f.split(path.sep).join('/'), classes: s })),
  );

describe('quiet frames', () => {
  it('are 1px', () => {
    expect(offenders.filter((o) => !(o.file in ALLOWED))).toEqual([]);
  });

  it('are not drawn 2px in an inline style, which `strong:` cannot reach', () => {
    const inline = globSync('**/*.tsx', { cwd: DIR }).filter((f) => !f.endsWith('.test.tsx') && /\bborder: ?['"`]2px/.test(readFileSync(path.join(DIR, f), 'utf8')));
    expect(inline).toEqual([]);
  });

  it('has no stale exception', () => {
    expect(Object.keys(ALLOWED).filter((f) => !offenders.some((o) => o.file === f))).toEqual([]);
  });
});
