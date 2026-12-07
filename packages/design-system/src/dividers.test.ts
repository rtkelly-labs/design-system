import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * DECISION (owner, 2026-12): `border.default` is the outline of a control and
 * the rule under a table header. A plain divider, one that only separates two
 * regions, is drawn in `border.subtle`. One tone was doing both jobs, so lists
 * looked ruled like forms.
 *
 * A one-sided `border-edge-default` is therefore a segment inside a control,
 * a table rule, or part of a full outline, and each file that has one says
 * which.
 */
const ONE_SIDED: Record<string, 'segment of a control' | 'table header rule' | 'full outline, one side thicker'> = {
  'FilterBar.tsx': 'segment of a control',
  'IdChip.tsx': 'segment of a control',
  'TimeRange.tsx': 'segment of a control',
  'TraceViewer.tsx': 'segment of a control',
  'docs/figures/FileChangeTree.tsx': 'segment of a control',
  'review/DiffView.tsx': 'full outline, one side thicker',
  'LogViewer.tsx': 'table header rule',
  'review/KeyedDiff.tsx': 'table header rule',
  'review/ReviewReportPage.tsx': 'table header rule',
};

const COMPONENTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'components');

function sources(dir = COMPONENTS): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return sources(full);
    return entry.endsWith('.tsx') && !entry.includes('.test.') ? [full] : [];
  });
}

describe('dividers', () => {
  it('draws a plain divider in border.subtle, not border.default', () => {
    const oneSided = /(?:^|[\s'"`:])border-[tblrxy](?:-2)?\s+border-edge-default\b/;
    const found = sources()
      .filter((file) => oneSided.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(COMPONENTS, file).split(path.sep).join('/'))
      .sort();
    expect(found).toEqual(Object.keys(ONE_SIDED).sort());
  });
});
