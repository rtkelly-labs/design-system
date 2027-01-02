import { render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { WaterfallChart } from './WaterfallChart';

const bars = (container: HTMLElement) => [...container.querySelectorAll<SVGRectElement>('[data-part=more], [data-part=less], [data-part=total]')].map((bar) => ({
  kind: bar.dataset.part, start: Number(bar.getAttribute('x')), end: Number(bar.getAttribute('x')) + Number(bar.getAttribute('width')),
}));

describe('WaterfallChart', () => {
  it('stays left to right, and keeps each name and signed number apart from the words of the sentence', () => {
    const { container } = render(<div dir="rtl"><WaterfallChart label="Revenue" steps={[{ label: 'January', change: 100, total: true }, { label: 'Cancelled', change: -50 }]} /></div>);
    expect(container.querySelector<HTMLElement>('[data-slot]')!.dir).toBe('ltr');
    const readout = container.querySelector<HTMLElement>('[data-part=readout]')!;
    expect(readout.dir).toBe('auto');
    expect([...readout.querySelectorAll('bdi')].map((each) => each.textContent)).toEqual(['Cancelled', '−50']);
  });
  it('adds the totals up from the steps, and reads each out', () => {
    render(<WaterfallChart label="Revenue" steps={[{ label: 'January', change: 100, total: true }, { label: 'New', change: 30 }, { label: 'Cancelled', change: -50 }, { label: 'February', total: true }]} />);
    screen.getByRole('grid', { name: 'Revenue', description: '4 steps. Moved it the most: Cancelled, −50' });
    for (const name of ['January: 100', 'New: +30, which makes 130', 'Cancelled: −50, which makes 80', 'February: 80']) screen.getByRole('gridcell', { name });
  });
  it('goes under zero, and a step of nothing is still seen', () => {
    const { container } = render(<WaterfallChart label="Profit" steps={[{ label: 'Sales', change: 10 }, { label: 'Costs', change: -30 }, { label: 'Tax', change: 0 }]} />);
    screen.getByRole('gridcell', { name: 'Costs: −30, which makes −20' });
    expect(bars(container)).toHaveLength(3);
    for (const { start, end } of bars(container)) expect(end - start).toBeGreaterThanOrEqual(1);
  });
  it('comes to nothing where decimals do, and keeps a total that is only small', () => {
    const { rerender } = render(<WaterfallChart label="Any" steps={[{ label: 'a', change: 0.1 }, { label: 'b', change: 0.2 }, { label: 'c', change: -0.3 }, { label: 'Total', total: true }]} />);
    screen.getByRole('gridcell', { name: 'Total: 0' });
    rerender(<WaterfallChart label="Any" steps={[{ label: 'a', change: 1e-20 }, { label: 'Total', total: true }]} formatValue={String} />);
    screen.getByRole('gridcell', { name: 'Total: 1e-20' });
    rerender(<WaterfallChart label="Any" steps={[{ label: 'a', change: 1e13 }, { label: 'b', change: -9_999_999_999_999 }, { label: 'Total', total: true }]} />);
    screen.getByRole('gridcell', { name: 'Total: 1' });
  });
  it('writes one sign where the format has one too', () => {
    render(<WaterfallChart label="Any" steps={[{ label: 'a', change: 5 }, { label: 'b', change: -8 }]} formatValue={new Intl.NumberFormat('en-US', { signDisplay: 'always' }).format} />);
    screen.getByRole('gridcell', { name: 'a: +5, which makes +5' });
    screen.getByRole('gridcell', { name: 'b: −8, which makes −3' });
  });
  it('has a key for what is drawn and no more', () => {
    const { container } = render(<WaterfallChart label="Revenue" steps={[{ label: 'New', change: 30 }]} />);
    expect(container.querySelector('[data-part=key]')!.textContent).toBe('More');
  });
  it('says when there are no steps', () => {
    render(<WaterfallChart label="Revenue" steps={[]} />);
    screen.getByText('No data to show.');
  });
  it('starts each step where the one before it ended, whatever they are', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: -1000, max: 1000 }).filter((change) => Math.abs(change) > 20), { minLength: 2, maxLength: 8 }), (changes) => {
      const { container, unmount } = render(<WaterfallChart label="Any" steps={changes.map((change, i) => ({ label: `step ${i}`, change }))} />);
      const drawn = bars(container).map(({ kind, start, end }) => (kind === 'less' ? [end, start] : [start, end]));
      expect(drawn).toHaveLength(changes.length);
      drawn.slice(1).forEach(([from], i) => expect(from).toBeCloseTo(drawn[i]![1]!, 1));
      unmount();
    }), { numRuns: 60 });
  });
});
