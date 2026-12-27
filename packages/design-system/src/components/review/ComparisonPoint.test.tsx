import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ComparisonPoint, type ComparisonPointProps } from './ComparisonPoint';

const commit = { id: 'c', subject: 'Change' };
const base = { id: 'b', subject: 'Base' };

function draw(props: Omit<ComparisonPointProps, 'commit'>) {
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

  it('says so when the commit was compared with itself', () => {
    expect(draw({ kind: 'given', base: { id: 'c' } })).toEqual({ text: ['ChangecThis change, compared with itself'], states: ['current'], lines: 0 });
  });

  it('says that nothing was compared, and gives a reason only when it has one', () => {
    expect(draw({ kind: 'none', reason: 'First run.' })).toMatchObject({ states: ['current'], text: [expect.stringContaining('Not compared. First run.')] });
    expect(draw({ kind: 'none', base }).text).toEqual(['ChangecFollows an earlier commit.Not compared.']);
  });
});
