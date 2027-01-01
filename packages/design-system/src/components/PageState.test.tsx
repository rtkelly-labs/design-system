import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageState } from './PageState';

describe('PageState', () => {
  it('says the state in words, in its colour, beside an icon that is not read out', () => {
    const { container } = render(<PageState intent="danger" headline="2 of 11 jobs are failing">9 passed.</PageState>);
    expect(screen.getByText('2 of 11 jobs are failing').parentElement?.className).toContain('text-intent-danger');
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('9 passed.')).toBeTruthy();
  });

  it('has no icon and no colour with no intent, and no line under the headline with nothing to say', () => {
    const { container } = render(<PageState headline="No job has run yet" />);
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByText('No job has run yet').parentElement?.className).toContain('text-content-primary');
    expect(container.querySelector('[data-slot="page-state-detail"]')).toBeNull();
  });

  it('is announced only when asked to be, and takes a ref, a class and any attribute', () => {
    const ref = { current: null as HTMLDivElement | null };
    const { rerender } = render(<PageState ref={ref} className="mb-8" id="state" headline="All well" />);
    expect(screen.queryByRole('status')).toBeNull();
    expect(ref.current?.id).toBe('state');
    expect(ref.current?.className).toContain('mb-8');
    rerender(<PageState role="status" headline="All well" />);
    expect(screen.getByRole('status').textContent).toBe('All well');
  });
});
