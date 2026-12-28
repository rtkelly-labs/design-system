import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CommitGraph } from './CommitGraph';

const HASH = '44426e7523'.repeat(4);

describe('CommitGraph', () => {
  it('lists every commit in order, with its subject, refs, short id and note', () => {
    render(<CommitGraph label="History" commits={[
      { id: HASH, parents: ['b'], subject: 'Second', refs: ['main', 'v2'], note: 'Shipped on Tuesday' },
      { id: 'b', subject: 'First' },
    ]} />);
    const rows = within(screen.getByRole('list', { name: 'History' })).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual(['Secondmainv244426e7Shipped on Tuesday', 'Firstb']);
  });

  it('says in words what only the lines show, and nothing where the order already says it', () => {
    render(<CommitGraph commits={[
      { id: 'm', parents: ['b', 'f'], subject: 'Merge' },
      { id: 'b', parents: ['a'], subject: 'Main' },
      { id: 'f', parents: ['a'], subject: 'Feature' },
      { id: 'a', subject: 'Root' },
    ]} />);
    const rows = screen.getAllByRole('listitem').map((row) => row.textContent);
    expect(rows[0]).toContain('Merges b and f.');
    expect(rows[1]).toContain('Follows a.');
    expect(rows[2]).toBe('Featuref');
    expect(rows[3]).toBe('Roota');
  });

  it('tells a commit with nothing before it from one that follows on', () => {
    const texts = (parents: string[]) => {
      const { unmount } = render(<CommitGraph commits={[{ id: 'b', parents }, { id: 'a' }]} />);
      const rows = screen.getAllByRole('listitem').map((row) => row.textContent);
      unmount();
      return rows;
    };
    expect(texts(['a'])).toEqual(['b', 'a']);
    expect(texts([])).toEqual(['bNo parent shown.', 'a']);
  });

  it('names only the parents it draws a line to', () => {
    render(<CommitGraph commits={[
      { id: 'c', parents: ['c', 'a'] },
      { id: 'b', parents: ['b'] },
      { id: 'a' },
    ]} />);
    // A commit cannot be its own parent, and the layout draws no line for one that says it is.
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['cFollows a.', 'bNo parent shown.', 'a']);
  });

  it('draws a dot for each commit and dashes only the line that leaves the list', () => {
    const { container } = render(<CommitGraph commits={[{ id: 'b', parents: ['a'] }, { id: 'a', parents: ['gone'] }]} />);
    const drawings = [...container.querySelectorAll('[data-slot="commit-graph-lines"]')];
    expect(drawings.map((svg) => svg.querySelectorAll('circle').length)).toEqual([1, 1]);
    expect(drawings.map((svg) => svg.querySelectorAll('line[stroke-dasharray]').length)).toEqual([0, 2]);
    expect(drawings.every((svg) => svg.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('widens every row alike, so the text lines up', () => {
    const { container } = render(<CommitGraph commits={[{ id: 'c', parents: ['b', 'x', 'y'] }, { id: 'b' }]} />);
    const widths = [...container.querySelectorAll('[data-slot="commit-graph-lines"]')].map((svg) => svg.getAttribute('width'));
    expect(new Set(widths)).toEqual(new Set(['48']));
  });

  it('links a subject, uses the id when there is none, and says when there is nothing', () => {
    const { rerender } = render(<CommitGraph commits={[{ id: '#12', subject: 'Sort rows', href: '/pull/12' }, { id: 'main', href: '/tree/main' }, { id: 'c1', subject: '', href: '/commit/c1' }]} />);
    expect(screen.getByRole('link', { name: 'Sort rows' }).getAttribute('href')).toBe('/pull/12');
    expect(screen.getByRole('link', { name: 'main' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'c1' }).getAttribute('href')).toBe('/commit/c1');
    rerender(<CommitGraph commits={[]} />);
    expect(screen.getByText('No commits to show.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
