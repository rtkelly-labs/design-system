/**
 * The record-list archetype's shape, held as text.
 *
 * `record-list.shape.txt` is the outline of the page — every slot and placeholder, with runs of
 * identical siblings counted — committed beside the page so that a change to its structure is a
 * reviewable diff, and so an agent can read what the page is without rendering it. Both content
 * sets must produce it: if they do not, the structure depends on the content, which is the thing
 * an application shape exists to rule out.
 *
 * `UPDATE_SHAPES=1 pnpm vitest run src/stories/shapes` rewrites the file after an intended change.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { captureShape, formatShape } from '../../lib/shape';
import { LONG, RecordList, TYPICAL } from './RecordList';

const SPEC = path.resolve(__dirname, 'record-list.shape.txt');

const outline = (content: typeof TYPICAL) => {
  const { container, unmount } = render(<RecordList content={content} render="shape" />);
  const text = formatShape(captureShape(container.firstElementChild!, { geometry: false }));
  unmount();
  return `${text}\n`;
};

describe('RecordList archetype', () => {
  it('has one outline, whatever its content', () => {
    expect(outline(LONG)).toBe(outline(TYPICAL));
  });

  it('matches its committed shape', () => {
    const actual = outline(TYPICAL);
    if (process.env.UPDATE_SHAPES) writeFileSync(SPEC, actual);
    expect(actual).toBe(readFileSync(SPEC, 'utf8'));
  });
});
