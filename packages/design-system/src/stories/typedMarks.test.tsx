import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import * as DataTableStories from './DataTable.stories';
import * as EmptyStateStories from './EmptyState.stories';

/**
 * Components no longer draw terminal marks around their words, so a story that types them shows
 * a reader a look the package does not have. The table and empty-state examples are copied from,
 * and are held to it here: no `[ ]` and no leading `>` in the text they render.
 *
 * A button's own label is left out: `bracketed` is a prop that draws them, not a typed mark.
 */
function typedMarks(container: HTMLElement): string[] {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const found: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    if (node.parentElement?.closest('button')) continue;
    if (/[[\]]/.test(text) || /^\s*>/.test(text)) found.push(text.trim());
  }
  return found;
}

/** The stories that write their own markup. The rest pass args, and render the component's words. */
const written = Object.entries({ ...DataTableStories, ...EmptyStateStories }).flatMap(([name, story]) => {
  const draw = (story as { render?: unknown }).render;
  return name !== 'default' && typeof draw === 'function' ? [[name, draw as () => ReactElement] as const] : [];
});

describe('table and empty-state stories', () => {
  it('finds the stories it checks', () => {
    expect(written.map(([name]) => name)).toEqual(
      expect.arrayContaining(['CompoundTable', 'EmptySearchResult', 'FirstRun', 'InATable']),
    );
  });

  it.each(written)('%s types no terminal marks', (_name, Draw) => {
    const { container } = render(<Draw />);
    expect(container.textContent).not.toBe('');
    expect(typedMarks(container)).toEqual([]);
  });
});
