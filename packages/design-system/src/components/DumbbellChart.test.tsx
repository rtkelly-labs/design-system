import { render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DumbbellChart } from './DumbbellChart';

const ends = { label: 'Load time', fromLabel: 'Before', toLabel: 'After' };

describe('DumbbellChart', () => {
  it('stays left to right, and keeps each name and signed number apart from the words of the sentence', () => {
    const { container } = render(<div dir="rtl"><DumbbellChart {...ends} rows={[{ label: 'Search', from: 3.1, to: 1.4 }, { label: 'Home', from: 1, to: 1 }]} /></div>);
    expect(container.querySelector<HTMLElement>('[data-slot]')!.dir).toBe('ltr');
    const readout = container.querySelector<HTMLElement>('[data-part=readout]')!;
    expect(readout.dir).toBe('auto');
    expect([...readout.querySelectorAll('bdi')].map((each) => each.textContent)).toEqual(['Search', 'Before', 'After', '−1.7']);
  });
  it('reads out both numbers and how far apart they are', () => {
    render(<DumbbellChart {...ends} rows={[{ label: 'Search', from: 3.1, to: 1.4 }, { label: 'Home', from: 1, to: 1 }]} />);
    screen.getByRole('grid', { name: 'Load time', description: '2 rows. Changed the most: Search: Before 3.1, After 1.4 (−1.7)' });
    screen.getByRole('gridcell', { name: 'Search: Before 3.1, After 1.4 (−1.7)' });
    screen.getByRole('gridcell', { name: 'Home: Before 1, After 1 (0)' });
  });
  it('draws the one number that is known', () => {
    const { container } = render(<DumbbellChart {...ends} rows={[{ label: 'New', from: null, to: 2 }, { label: 'Gone', from: 3, to: null }, { label: 'Trash', from: null, to: null }]} />);
    for (const name of ['New: After 2, and no other', 'Gone: Before 3, and no other', 'Trash: no data']) screen.getByRole('gridcell', { name });
    expect(container.querySelectorAll('[data-part=from], [data-part=to]')).toHaveLength(2);
    expect(container.querySelector('[data-part=readout]')!.textContent).toBe('No row has both numbers.');
  });
  it('draws nothing past the ends it is given', () => {
    const { container } = render(<DumbbellChart {...ends} valueDomain={[0, 10]} rows={[{ label: 'Search', from: 4, to: 40 }]} />);
    expect(container.querySelector('[data-part=to]')).toBeNull();
    screen.getByRole('gridcell', { name: 'Search: Before 4, After 40 (+36)' });
  });
  it('draws a number that is a last digit past the round end of the axis', () => {
    const { container } = render(<DumbbellChart {...ends} rows={[{ label: 'Search', from: 24_000, to: null }, { label: 'Home', from: -5e-324, to: null }]} />);
    expect(container.querySelectorAll('[data-part=from]')).toHaveLength(2);
  });
  it('says when there is nothing to show', () => {
    render(<DumbbellChart {...ends} rows={[{ label: 'Search', from: null, to: Number.NaN }]} />);
    screen.getByText('No data to show.');
  });
  it('draws every number there is, whatever they are', async () => {
    const value = fc.option(fc.double({ min: -1e9, max: 1e9, noNaN: true }));
    await fc.assert(fc.property(fc.array(fc.record({ from: value, to: value }), { minLength: 1, maxLength: 6 }), (rows) => {
      const { container, unmount } = render(<DumbbellChart {...ends} rows={rows.map((row, i) => ({ label: `row ${i}`, ...row }))} />);
      expect(container.querySelectorAll('[data-part=from], [data-part=to]')).toHaveLength(rows.flatMap(({ from, to }) => [from, to]).filter((each) => each !== null).length);
      expect(container.innerHTML).not.toContain('NaN');
      unmount();
    }), { numRuns: 60 });
  });
});
