import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExperimentsView } from './ExperimentsView';
import type { ExperimentItem } from './ExperimentsView';
import { accentVar } from '../../lib/theme';

/**
 * Status used to be coloured by `status === 'active' ? 'cyan' : 'yellow'`,
 * which rendered `archived` and `experimental` identically and reached for
 * emphasis roles to express meaning (#96).
 *
 * `Badge` sets its accent as an inline `color`, so the assertion reads the
 * resolved variable rather than a class string — every accent produces the
 * same classes there, which means a class assertion could not tell a working
 * mapping from a broken one.
 */
const CATALOGUE: ExperimentItem[] = [
  { id: 'a', name: 'Alpha', description: 'Live', status: 'active', componentCount: 1 },
  { id: 'b', name: 'Beta', description: 'In progress', status: 'experimental', componentCount: 2 },
  { id: 'c', name: 'Gamma', description: 'Shelved', status: 'archived', componentCount: 3 },
];

function badgeColour(label: string) {
  return (screen.getByText(label) as HTMLElement).style.color;
}

describe('ExperimentsView selection', () => {
  it('has a button in each card that chooses it, once', () => {
    const onSelectExperiment = vi.fn();
    render(<ExperimentsView experiments={CATALOGUE} onSelectExperiment={onSelectExperiment} />);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Alpha', 'Beta', 'Gamma']);
    fireEvent.click(screen.getByRole('button', { name: 'Beta' }));
    expect(onSelectExperiment.mock.calls).toEqual([['b']]);
  });

  it('has nothing to press without a handler', () => {
    render(<ExperimentsView experiments={CATALOGUE} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Alpha' })).toBeTruthy();
  });
});

describe('ExperimentsView status badges', () => {
  it('maps each status to its own role', () => {
    render(<ExperimentsView experiments={CATALOGUE} />);
    expect(badgeColour('Active')).toBe(accentVar('success'));
    expect(badgeColour('Experimental')).toBe(accentVar('info'));
    expect(badgeColour('Archived')).toBe(accentVar('quiet'));
  });

  it('gives the three states three distinct colours', () => {
    render(<ExperimentsView experiments={CATALOGUE} />);
    const colours = ['Active', 'Experimental', 'Archived'].map(badgeColour);
    expect(new Set(colours).size).toBe(3);
  });

  it('no longer renders a live experiment through an emphasis role', () => {
    render(<ExperimentsView experiments={CATALOGUE} />);
    expect(badgeColour('Active')).not.toBe(accentVar('primary'));
  });
});
