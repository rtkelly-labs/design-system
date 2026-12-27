import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Capitals are a statement or a stamp, and everything else is in sentence case
 * (`docs/adr/0015-capitals-are-a-statement-or-a-stamp.md`).
 *
 * Every use in a component is listed with which of the two it is. A new one
 * fails here until someone decides, which is the point: the ninety there were
 * before had each been added without the question being asked.
 */
type Use = 'statement' | 'stamp';

const ALLOWED: Record<string, readonly [count: number, use: Use, what: string]> = {
  'IndexShell.tsx': [1, 'statement', 'the page title, where it is large'],
  'PageHeader.tsx': [1, 'statement', 'the page title'],
  'PageTitle.tsx': [1, 'statement', 'the page title'],
  'ReportDocument.tsx': [1, 'statement', 'the report title'],
  'StatusPage.tsx': [1, 'statement', 'the page title'],
  'slides/Slide.tsx': [1, 'statement', 'the slide title'],

  'AlertList.tsx': [2, 'stamp', 'the label over the list, and a severity'],
  'AppShell.tsx': [1, 'stamp', 'the label over a navigation group'],
  'Avatar.tsx': [1, 'stamp', 'initials'],
  'Card.tsx': [1, 'stamp', 'the badge'],
  'docs/figures/TypeSpecimen.tsx': [2, 'stamp', 'samples of the two roles that have capitals: this one and the title'],
  'Fieldset.tsx': [1, 'stamp', 'the label over a group of fields'],
  'FilterBar.tsx': [1, 'stamp', 'the label over a filter group'],
  'IdChip.tsx': [1, 'stamp', 'what kind of id it is'],
  'IncidentTimeline.tsx': [1, 'stamp', 'the kind of event'],
  'LogViewer.tsx': [1, 'stamp', 'the column headings'],
  'ServiceMap.tsx': [2, 'stamp', 'a node kind, and the label over a group'],
  'SiteHeader.tsx': [1, 'stamp', 'the wordmark'],
  'Swatch.tsx': [1, 'stamp', 'the label over a group'],
  'TLDR.tsx': [1, 'stamp', 'TL;DR'],
  'Tabs.tsx': [2, 'stamp', 'the caption on the strip, in both faces'],
  'Tag.tsx': [1, 'stamp', 'a tag'],
  'TelemetryGauge.tsx': [1, 'stamp', 'a state'],
  'TimeRange.tsx': [1, 'stamp', 'the custom marker'],
  'TraceWaterfall.tsx': [1, 'stamp', 'a mark on a span'],
  'TrackCard.tsx': [2, 'stamp', 'the scale, and a state'],
  'floatingSurface.ts': [1, 'stamp', 'the label over a menu group'],
  'marketing/PricingGrid.tsx': [1, 'stamp', 'the badge on a tier'],
  'saas/ObservabilityConsole.tsx': [3, 'stamp', 'panel labels, the wordmark, and its one page title'],
  'slides/SlideDeck.tsx': [1, 'stamp', 'the label over the notes'],
  'docs/figures/ChangeSummary.tsx': [1, 'stamp', 'the tally of states'],
  'docs/figures/Decision.tsx': [1, 'stamp', 'the recommended mark'],
  'docs/figures/FigureFrame.tsx': [1, 'stamp', 'the caption on the frame'],
  'docs/figures/SwatchCompare.tsx': [3, 'stamp', 'column and row headings, and a verdict'],
  'docs/figures/TokenTable.tsx': [1, 'stamp', 'a column heading'],
  'docs/Prose.tsx': [2, 'statement', 'the article title; its table headings are stamps'],
  'review/ChangeIndex.tsx': [1, 'stamp', 'the label over a group'],
  'review/DeltaValue.tsx': [2, 'stamp', 'new and gone'],
  'review/KeyedDiff.tsx': [3, 'stamp', 'column headings, the caption, and a state'],
  'review/PullRequestPage.tsx': [4, 'stamp', 'the line over the title, and states'],
  'review/ReviewReportPage.tsx': [3, 'stamp', 'column headings and a table caption'],
  'review/StatusMark.tsx': [1, 'stamp', 'a status'],
  'review/VerdictBand.tsx': [1, 'stamp', 'the verdict'],
};

const ROOT = path.join(import.meta.dirname, 'components');
/** The same for the one stylesheet that styles bare markup: selector to reason. */
const ALLOWED_CSS: Record<string, string> = {
  '.docs-codeblock-lang': 'stamp: the language',
  '.docs-header-brand': 'stamp: the wordmark',
  '.docs-sidebar-label': 'stamp: the label over the list',
  '.docs-toc-label': 'stamp: the label over the list',
  '.docs-sidebar-group-label': 'stamp: the label over a group',
};

const COMMENT = /^\s*(\*|\/\/|\/\*)/;

function usesIn(file: string): number {
  return readFileSync(path.join(ROOT, file), 'utf8')
    .split('\n')
    .filter((line) => !COMMENT.test(line))
    .reduce((sum, line) => sum + (line.match(/(?<![\w-])(?:uppercase|type-title|type-stamp)(?![\w-])/g)?.length ?? 0), 0);
}

describe('capitals', () => {
  it('are used only where they are a statement or a stamp', () => {
    const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
      .map((file) => file.split(path.sep).join('/'));
    const found = Object.fromEntries(files.map((file) => [file, usesIn(file)] as const).filter(([, count]) => count > 0));
    const allowed = Object.fromEntries(Object.entries(ALLOWED).map(([file, [count]]) => [file, count]));
    expect(found, 'say which it is in ALLOWED, or use sentence case').toEqual(allowed);
  });

  it('are used in prose.css only where they are a stamp', () => {
    const css = readFileSync(path.join(import.meta.dirname, 'prose.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => body?.includes('text-transform: uppercase'))
      .flatMap(([, selector]) => (selector ?? '').split(',').map((one) => one.trim()));
    expect(found.sort()).toEqual(Object.keys(ALLOWED_CSS).sort());
  });
});
