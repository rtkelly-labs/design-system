import { render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FunnelChart } from './FunnelChart';

describe('FunnelChart', () => {
  it('stays left to right, and keeps each name and signed number apart from the words of the sentence', () => {
    const { container } = render(<div dir="rtl"><FunnelChart label="Sign-up" steps={[{ label: 'Visited', value: 100 }, { label: 'Signed up', value: 20 }]} /></div>);
    expect(container.querySelector<HTMLElement>('[data-slot]')!.dir).toBe('ltr');
    const readout = container.querySelector<HTMLElement>('[data-part=readout]')!;
    expect(readout.dir).toBe('auto');
    expect([...readout.querySelectorAll('bdi')].map((each) => each.textContent)).toEqual(['Visited', 'Signed up']);
  });
  it('reads out what is left of the step before and of the first', () => {
    render(<FunnelChart label="Sign-ups" steps={[{ label: 'Visited', value: 1000 }, { label: 'Signed up', value: 200 }, { label: 'Paid', value: 50 }]} />);
    screen.getByRole('grid', { name: 'Sign-ups', description: '3 steps. Most are lost from Visited to Signed up: 80%' });
    for (const name of ['Visited: 1,000', 'Signed up: 200, which is 20% of the first', 'Paid: 50, which is 25% of the step before and 5% of the first']) screen.getByRole('gridcell', { name });
  });
  it('does not call two in a hundred thousand none', () => {
    render(<FunnelChart label="Sign-ups" steps={[{ label: 'Saw it', value: 100_000 }, { label: 'Bought it', value: 2 }]} />);
    screen.getByText('2 · 0.002%');
  });
  it('gives no share of a step that nobody got to', () => {
    render(<FunnelChart label="Sign-ups" steps={[{ label: 'Visited', value: 100 }, { label: 'Signed up', value: 0 }, { label: 'Paid', value: 5 }]} />);
    screen.getByRole('gridcell', { name: 'Paid: 5, which is 5% of the first' });
  });
  it('says when nobody is at the first step', () => {
    render(<FunnelChart label="Sign-ups" steps={[{ label: 'Visited', value: 0 }]} />);
    screen.getByText('No data to show.');
  });
  it('draws a longer bar for more, and what is lost beside it, whatever they are', async () => {
    await fc.assert(fc.property(fc.array(fc.nat(100_000), { minLength: 1, maxLength: 8 }), (values) => {
      const { container, unmount } = render(<FunnelChart label="Any" steps={values.map((value, i) => ({ label: `step ${i}`, value }))} />);
      if (values[0]! > 0) {
        const widths = [...container.querySelectorAll('[data-part=left]')].map((bar) => Number(bar.getAttribute('width')));
        values.forEach((value, i) => values.forEach((other, j) => { if (value > other) expect(widths[i]!).toBeGreaterThanOrEqual(widths[j]!); }));
        expect(container.querySelectorAll('[data-part=lost]')).toHaveLength(values.slice(1).filter((value, i) => value < values[i]!).length);
      }
      expect(container.innerHTML).not.toContain('NaN');
      unmount();
    }), { numRuns: 60 });
  });
});
