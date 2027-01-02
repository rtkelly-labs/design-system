import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageState } from './PageState';

describe('PageState', () => {
  it('says the state in words, beside an icon that is not read out', () => {
    const { container } = render(<PageState intent="danger" headline="2 of 11 jobs are failing">9 passed.</PageState>);
    expect(screen.getByText('2 of 11 jobs are failing')).toBeTruthy();
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('9 passed.')).toBeTruthy();
  });

  it('has no icon with no intent, and no line under the headline with nothing to say', () => {
    const { container } = render(<PageState headline="No job has run yet" />);
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('[data-slot="page-state-detail"]')).toBeNull();
  });

  it('is announced only when asked to be', () => {
    const { rerender } = render(<PageState headline="All well" />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<PageState role="status" headline="All well" />);
    expect(screen.getByRole('status').textContent).toBe('All well');
  });
});
