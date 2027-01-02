import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SlopeChart } from './SlopeChart';

const ends = { label: 'Services', fromLabel: '2025', toLabel: '2026' };
const readout = (container: HTMLElement) => container.querySelector('[data-part=readout]')!.textContent;

describe('SlopeChart', () => {
  it('reads out both numbers, and picks the one that changed the most', () => {
    const { container } = render(<SlopeChart {...ends} rows={[{ label: 'Go', from: 9, to: 14 }, { label: 'Ruby', from: 26, to: 11 }]} />);
    screen.getByRole('grid', { name: 'Services', description: '2 rows. Changed the most: Ruby: 2025 26, 2026 11 (−15)' });
    screen.getByRole('gridcell', { name: 'Go: 2025 9, 2026 14 (+5)' });
    expect(container.querySelector('[data-emphasis]')!.textContent).toContain('Ruby');
  });
  it('goes through the rows as they are on the right', () => {
    const { container } = render(<SlopeChart {...ends} rows={[{ label: 'Low', from: 9, to: 1 }, { label: 'High', from: 1, to: 9 }, { label: 'Middle', from: 5, to: 5 }]} />);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    const read = ['Home', 'ArrowDown', 'ArrowDown', 'ArrowDown'].map((key) => { fireEvent.keyDown(grid, { key }); return readout(container)!.split(':')[0]; });
    expect(read).toEqual(['High', 'Middle', 'Low', 'Low']);
  });
  it('draws the one end that is known, and leaves out a row with neither', () => {
    const { container } = render(<SlopeChart {...ends} rows={[{ label: 'Rust', from: null, to: 5 }, { label: 'None', from: null, to: null }]} />);
    expect(container.querySelectorAll('[data-part=end]')).toHaveLength(1);
    expect(screen.getAllByRole('gridcell')).toHaveLength(1);
  });
  it('draws one number on its own, however large', () => {
    const { container } = render(<SlopeChart {...ends} rows={[{ label: 'Bytes', from: 4e18, to: 4e18 }]} />);
    expect(container.innerHTML).not.toContain('NaN');
  });
  it('says when there is nothing to show', () => {
    render(<SlopeChart {...ends} rows={[]} />);
    screen.getByText('No data to show.');
  });
  it('gives every number a line of its own, inside the chart, whatever they are', async () => {
    const value = fc.oneof(fc.integer({ min: 0, max: 20 }), fc.double({ min: -1e6, max: 1e6, noNaN: true }));
    await fc.assert(fc.property(fc.array(fc.record({ from: value, to: value }), { minLength: 1, maxLength: 20 }), (rows) => {
      const { container, unmount } = render(<SlopeChart {...ends} rows={rows.map((row, i) => ({ label: `row ${i}`, ...row }))} />);
      const height = Number(container.querySelector('svg')!.getAttribute('viewBox')!.split(' ')[3]);
      for (const anchor of ['end', 'start']) {
        const at = [...container.querySelectorAll(`[role=row] text[text-anchor=${anchor}]`)].map((text) => Number(text.getAttribute('y'))).sort((a, b) => a - b);
        expect(at).toHaveLength(rows.length);
        at.slice(1).forEach((y, i) => expect(y - at[i]!).toBeGreaterThan(14.99));
        expect(at[0]!).toBeGreaterThanOrEqual(0);
        expect(at.at(-1)!).toBeLessThan(height);
      }
      unmount();
    }), { numRuns: 60 });
  });
});
