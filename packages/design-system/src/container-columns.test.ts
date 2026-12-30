import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type Reason = 'fills the window' | 'measures its own room';

/**
 * DESIGN.md §10: columns fit what they are in, not the window. A window's breakpoint says nothing
 * about a pane or a card, so a component asks its container (`@container`, `@xl:grid-cols-2`).
 *
 * Each file that still asks the window says why that is right for it.
 */
const ASKS_THE_WINDOW: Readonly<Record<string, Reason>> = {
  'AlertList.tsx': 'measures its own room',
  'IncidentTimeline.tsx': 'measures its own room',
  'IndexShell.tsx': 'fills the window',
  'SiteFooter.tsx': 'fills the window',
  'experiments/DesignSandbox.tsx': 'fills the window',
  'marketing/SectionGrid.tsx': 'fills the window',
  'review/PullRequestPage.tsx': 'fills the window',
  'saas/ObservabilityConsole.tsx': 'fills the window',
};

const COMPONENTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'components');

/** `sm:grid-cols-2` or `md:flex-row`, but not `@sm:grid-cols-2`. */
const WINDOW_COLUMNS = /(?<![@\w-])(?:sm|md|lg|xl|2xl):(?:grid-cols-|grid-flow-col|flex-row)/;

function sources(dir = COMPONENTS): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return sources(full);
    return entry.endsWith('.tsx') && !entry.includes('.test.') ? [full] : [];
  });
}

describe('columns', () => {
  it('are taken from the container, unless the component fills the window', () => {
    const found = sources()
      .filter((file) => WINDOW_COLUMNS.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(COMPONENTS, file).split(path.sep).join('/'))
      .sort();
    expect(found).toEqual(Object.keys(ASKS_THE_WINDOW).sort());
  });
});
