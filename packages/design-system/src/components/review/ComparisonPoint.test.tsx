import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ComparisonPoint, type ComparisonCommit, type ComparisonKind } from './ComparisonPoint';

const commit = { id: 'c', subject: 'Change' };
const base = { id: 'b', subject: 'Base' };

type Case = { kind: Exclude<ComparisonKind, 'none'>; base: ComparisonCommit; distance?: number } | { kind: 'none'; reason?: string };

function draw(props: Case) {
  const { container, unmount } = render(<ComparisonPoint commit={commit} {...props} />);
  const rows = screen.getAllByRole('listitem');
  const drawn = { text: rows.map((row) => row.textContent), states: rows.map((row) => row.dataset.state), lines: container.querySelectorAll('line').length };
  unmount();
  return drawn;
}

describe('ComparisonPoint', () => {
  it('names the change, the commit it was compared with, and why that one', () => {
    expect(draw({ kind: 'merge-base', base })).toMatchObject({
      text: ['ChangecThis change', 'BasebCompared with this, where the branch left its target'],
      states: ['current', 'base'],
    });
    expect(draw({ kind: 'parent', base }).text[1]).toContain('the commit before');
  });

  it('draws the commits that were passed over as one row', () => {
    const drawn = draw({ kind: 'ancestor', base, distance: 3 });
    expect(drawn.states).toEqual(['current', 'missing', 'base']);
    expect(drawn.text[1]).toBe('3 commits with no record');
    expect(draw({ kind: 'ancestor', base, distance: 1 }).text[1]).toBe('1 commit with no record');
    expect(draw({ kind: 'ancestor', base }).states).toEqual(['current', 'base']);
  });

  it('joins the two only when the result says one was built on the other', () => {
    const joined = (['target', 'merge-base', 'parent', 'ancestor', 'given'] as const).filter((kind) => draw({ kind, base }).lines > 0);
    expect(joined).toEqual(['merge-base', 'parent', 'ancestor']);
  });

  it('says so when the commit was compared with itself, and still says why', () => {
    expect(draw({ kind: 'given', base: { id: 'c' } })).toEqual({ text: ['ChangecThis change, compared with itself, as asked'], states: ['current'], lines: 0 });
    expect(draw({ kind: 'target', base: { id: 'c' } }).text).toEqual(["ChangecThis change, compared with itself, the target branch's newest commit"]);
  });

  it('says that nothing was compared, and gives a reason only when it has one', () => {
    expect(draw({ kind: 'none', reason: 'First run.' }).text).toEqual(['ChangecNot compared. First run.']);
    // No line either: it could be the first commit there is.
    expect(draw({ kind: 'none' })).toEqual({ text: ['ChangecNot compared.'], states: ['current'], lines: 0 });
  });

  it('does not compile when it says why a commit was chosen but not which', () => {
    // @ts-expect-error -- every kind but `none` needs a base
    render(<ComparisonPoint kind="parent" commit={commit} />);
    expect(screen.getByRole('listitem').textContent).toBe('ChangecNot compared.');
  });

  it('keeps the row of passed-over commits when its message is empty', () => {
    render(<ComparisonPoint commit={commit} base={base} kind="ancestor" distance={3} labels={{ skipped: () => '' }} />);
    expect(screen.getAllByRole('listitem').map((row) => row.dataset.state)).toEqual(['current', 'missing', 'base']);
    // Each parent is the next row, so none has to be read out.
    expect(screen.queryByText(/Follows/)).toBeNull();
  });

  it('hands its words to the graph it draws', () => {
    render(<ComparisonPoint commit={commit} base={base} kind="given" labels={{ noParent: 'Kein Vorgänger.' }} />);
    expect(screen.getByText('Kein Vorgänger.')).toBeTruthy();
  });
});
