/**
 * A grid that names its columns only from a breakpoint up (`grid xl:grid-cols-[5fr_3fr]`) has one
 * automatic column below it, and an automatic column grows to its content's narrowest width. Put a
 * table in it and the page is as wide as the table: the atomic ladder was 538px on a 390px phone.
 * `grid-cols-1` is `minmax(0, 1fr)`, so the table scrolls in its own box instead.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = path.join(import.meta.dirname, '..');

/** The class list of the grid that holds the key lists, which are tables. */
function gridAround(source: string, child: string): string[] {
  const before = source.slice(0, source.indexOf(child));
  return /className="([^"]*)"[^"]*$/.exec(before)?.[1]?.split(/\s+/) ?? [];
}

test('the grid around the ladder\'s tables names a column at a phone\'s width', () => {
  const source = readFileSync(path.join(ROOT, 'src/tiers/AtomicLadder.tsx'), 'utf8');
  const classes = gridAround(source, '<KeyList keys={KEYS} />');
  assert.ok(classes.includes('grid'), `expected the grid around KeyList, found "${classes.join(' ')}"`);
  assert.ok(classes.includes('grid-cols-1'), `no column below the first breakpoint: "${classes.join(' ')}"`);
});
