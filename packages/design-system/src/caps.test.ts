import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Capitals are signposts (`DESIGN.md` §1): a page's title, a status, and a group label on a page you
 * work in. Everything else is as its author typed it.
 *
 * Every use in a component is listed with which of the three it is (§7 says how to tell). There is no
 * fourth: a new one fails here, and if it is none of these the answer is size, weight, colour or
 * spacing, never case.
 */
type Use = 'title' | 'status' | 'group';

/** One entry for each use, in the order they are written in the file. */
const ALLOWED: Record<string, readonly Use[]> = {
  'AlertList.tsx': ['group'],
  'Badge.tsx': ['status'],
  'CommandPalette.tsx': ['group'],
  'Fieldset.tsx': ['group'],
  'FilterBar.tsx': ['group'],
  'AppShell.tsx': ['group', 'title'],
  'ItemList.tsx': ['group'],
  'PageHeader.tsx': ['title'],
  'PageTitle.tsx': ['title'],
  'ReportDocument.tsx': ['title'],
  'ServiceMap.tsx': ['group'],
  'StatusPage.tsx': ['title'],
  'Swatch.tsx': ['group'],
  'TelemetryGauge.tsx': ['status'],
  'TraceWaterfall.tsx': ['status'],
  'TrackCard.tsx': ['status'],
  'docs/DocsSidebar.tsx': ['group'],
  'docs/Prose.tsx': ['title'],
  'docs/TableOfContents.tsx': ['group'],
  'docs/figures/Decision.tsx': ['status'],
  'docs/figures/SwatchCompare.tsx': ['status'],
  'floatingSurface.ts': ['group'],
  'marketing/PricingGrid.tsx': ['status'],
  'review/ChangeIndex.tsx': ['group'],
  'review/DeltaValue.tsx': ['status', 'status'],
  'review/KeyedDiff.tsx': ['status'],
  'review/PullRequestPage.tsx': ['status', 'status'],
  'review/StatusMark.tsx': ['status'],
  'review/VerdictBand.tsx': ['status'],
  'saas/ObservabilityConsole.tsx': ['group'],
  'slides/Slide.tsx': ['title'],
};

const ROOT = path.join(import.meta.dirname, 'components');
const COMMENT = /^\s*(\*|\/\/|\/\*)/;

function usesIn(file: string): number {
  return readFileSync(path.join(ROOT, file), 'utf8')
    .split('\n')
    .filter((line) => !COMMENT.test(line))
    .reduce((sum, line) => sum + (line.match(/(?<![\w-])(?:uppercase|type-(?:heading-1|status|group))(?![\w-])/g)?.length ?? 0), 0);
}

describe('capitals', () => {
  it('are used only for a title, a status or a group label', () => {
    const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.') && !file.endsWith('figures/TypeSpecimen.tsx'))
      .map((file) => file.split(path.sep).join('/'));
    const found = Object.fromEntries(files.map((file) => [file, usesIn(file)] as const).filter(([, count]) => count > 0));
    const allowed = Object.fromEntries(Object.entries(ALLOWED).map(([file, uses]) => [file, uses.length]));
    expect(found, 'say which of the three it is in ALLOWED, or leave the text as typed').toEqual(allowed);
  });

  it('are never set in prose.css, which styles pages that are read', () => {
    const css = readFileSync(path.join(import.meta.dirname, 'prose.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toContain('text-transform: uppercase');
  });
});
