import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type Reason =
  | 'segment of a control'
  | 'table rule'
  | 'heading rule'
  | 'frame of the page'
  | 'full outline, one side thicker'
  | 'joins two marks';

/**
 * DECISION (owner, 2026-12): `border.default` outlines a frame or a control and
 * rules a table or a heading. A plain divider, one that only separates two
 * regions, is drawn in `border.subtle`. One tone was doing both jobs, so lists
 * looked ruled like forms.
 *
 * Each file with a one-sided `border-edge-default` says which of those it is.
 */
const ONE_SIDED: Readonly<Record<string, Reason>> = {
  'FilterBar.tsx': 'segment of a control',
  'IdChip.tsx': 'segment of a control',
  'IndexShell.tsx': 'heading rule',
  'LogViewer.tsx': 'table rule',
  'Pagination.tsx': 'segment of a control',
  'ReportDocument.tsx': 'heading rule',
  'TablePagination.tsx': 'table rule',
  'Tabs.tsx': 'segment of a control',
  'TickerTape.tsx': 'frame of the page',
  'TimeRange.tsx': 'segment of a control',
  'TraceViewer.tsx': 'segment of a control',
  'docs/figures/DrawingSheet.tsx': 'table rule',
  'docs/figures/FileChangeTree.tsx': 'segment of a control',
  'docs/figures/Steps.tsx': 'joins two marks',
  'docs/figures/Timeline.tsx': 'joins two marks',
  'review/DiffView.tsx': 'full outline, one side thicker',
  'review/KeyedDiff.tsx': 'table rule',
  'review/PullRequestPage.tsx': 'heading rule',
  'review/ReviewReportPage.tsx': 'table rule',
};

const COMPONENTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'components');

/** A side, then the tone, with only a `strong:` width allowed between them. */
const ONE_SIDED_DEFAULT = /(?:^|[\s'"`:])border-[tblrxy](?:-2)?\s+(?:strong:border-[tblrxy]-\d\s+)?border-edge-default\b/;

function sources(dir = COMPONENTS): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return sources(full);
    return entry.endsWith('.tsx') && !entry.includes('.test.') ? [full] : [];
  });
}

describe('dividers', () => {
  it('draws a plain divider in border.subtle, not border.default', () => {
    const found = sources()
      .filter((file) => ONE_SIDED_DEFAULT.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(COMPONENTS, file).split(path.sep).join('/'))
      .sort();
    expect(found).toEqual(Object.keys(ONE_SIDED).sort());
  });
});
