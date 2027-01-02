import { diffAnchor } from './diff';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DiffView } from './DiffView';
import { parseUnifiedDiff } from './diff';

const HUNKS = parseUnifiedDiff('@@ -7,3 +7,3 @@\n context\n-old total\n+new total\n tail\n');

describe('DiffView', () => {
  it('folds behind a summary with the path, counts and an anchor', () => {
    const { container } = render(<DiffView path="metrics/duplication.txt" hunks={HUNKS} />);
    const details = container.querySelector('details')!;
    expect(details.id).toBe(diffAnchor('metrics/duplication.txt'));
    expect(details.open).toBe(false);
    expect(screen.getByText('metrics/').className).toContain('text-content-muted');
    expect(screen.getByText('1 line added, 1 line removed')).toBeTruthy();
  });

  it('draws each line with both gutters, a sign and the delta ground', () => {
    const { container } = render(<DiffView path="a.txt" hunks={HUNKS} defaultOpen />);
    const removed = container.querySelector('tr[data-kind="removed"]')!;
    expect(removed.className).toContain('bg-delta-ground-removed');
    expect([...removed.querySelectorAll('td')].map((td) => td.textContent)).toEqual(['baseline line 8', '', '−removed', 'old total']);
    const added = container.querySelector('tr[data-kind="added"]')!;
    expect(added.querySelector('td:nth-child(3)')!.className).toContain('text-delta-added');
  });

  it('says which side each line number is from', () => {
    const { container } = render(<DiffView path="a.txt" hunks={HUNKS} defaultOpen />);
    const context = container.querySelector('tr[data-kind="context"]')!;
    expect([...context.querySelectorAll('td')].slice(0, 2).map((td) => td.textContent)).toEqual(['baseline line 7', 'candidate line 7']);
  });

  it('makes the hunk header a header, with no hidden cell or column name to misplace it', () => {
    const { container } = render(<DiffView path="a.txt" hunks={HUNKS} defaultOpen />);
    const header = screen.getByRole('rowheader', { name: '@@ -7,3 +7,3 @@' });
    expect(header.getAttribute('scope')).toBe('rowgroup');
    expect(header.previousElementSibling!.textContent).toBe('hunk');
    expect(container.querySelector('td[aria-hidden], th[aria-hidden]')).toBeNull();
    expect(screen.queryAllByRole('columnheader')).toEqual([]);
    for (const row of container.querySelectorAll('tr')) expect([...row.cells].reduce((n, cell) => n + cell.colSpan, 0)).toBe(4);
  });

  it('renders as a plain section when not collapsible', () => {
    const { container } = render(<DiffView path="a.txt" hunks={HUNKS} collapsible={false} />);
    expect(container.querySelector('details')).toBeNull();
    expect(screen.getByRole('region', { name: 'a.txt' })).toBeTruthy();
  });

  it('wraps long lines on request', () => {
    const { container } = render(<DiffView path="a.txt" hunks={HUNKS} wrap defaultOpen />);
    expect(container.querySelector('tr[data-kind="added"] td:last-child')!.className).toContain('whitespace-pre-wrap');
  });

  it('pins review comments under their line', () => {
    const hunks = parseUnifiedDiff('@@ -1 +1 @@\n-a\n+b\n');
    hunks[0]!.lines[1]!.comments = [{ author: 'diffra', meta: 'policy', body: 'Complexity rose by 3.' }];
    const { container } = render(<DiffView path="a.txt" hunks={hunks} defaultOpen />);
    const rows = [...container.querySelectorAll('tbody tr')];
    const comment = container.querySelector('[data-slot="diff-view-comment"]')!;
    expect(rows.indexOf(comment)).toBe(rows.indexOf(container.querySelector('tr[data-kind="added"]')!) + 1);
    expect(comment.textContent).toContain('diffra');
    expect(comment.textContent).toContain('Complexity rose by 3.');
  });

  it('designs the zero case', () => {
    render(<DiffView path="a.txt" hunks={[]} defaultOpen />);
    expect(screen.getByText('No line changes.')).toBeTruthy();
  });

  it('reads out its count in other words', () => {
    render(<DiffView path="a.txt" hunks={HUNKS} labels={{ lines: ({ added, removed }) => `${added} neu, ${removed} weg` }} />);
    expect(screen.getByText('1 neu, 1 weg')).toBeTruthy();
    expect(screen.queryByText(/line added/)).toBeNull();
  });
});
