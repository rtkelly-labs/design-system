import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SlopeChart } from './SlopeChart';

const ends = { label: 'Services', fromLabel: '2025', toLabel: '2026' };
const readout = (container: HTMLElement) => container.querySelector('[data-part=readout]')!.textContent;

describe('SlopeChart', () => {
  it('stays left to right, and keeps each name and signed number apart from the words of the sentence', () => {
    const { container } = render(<div dir="rtl"><SlopeChart {...ends} rows={[{ label: 'Go', from: 9, to: 14 }, { label: 'Ruby', from: 26, to: 11 }]} /></div>);
    expect(container.querySelector<HTMLElement>('[data-slot]')!.dir).toBe('ltr');
    const line = container.querySelector<HTMLElement>('[data-part=readout]')!;
    expect(line.dir).toBe('auto');
    expect([...line.querySelectorAll('bdi')].map((each) => each.textContent)).toEqual(['Ruby', '2025', '2026', '−15']);
    // An Arabic name in the same text as its number would put the number on its far side.
    expect(container.querySelector('[data-emphasis] tspan[class*="unicode-bidi:isolate"]')?.textContent).toBe('Ruby');
  });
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
  it('stays with a row when the rows change places', () => {
    const rows = [{ label: 'Go', from: 9, to: 14 }, { label: 'Ruby', from: 26, to: 11 }];
    const { container, rerender } = render(<SlopeChart {...ends} rows={rows} />);
    fireEvent.focus(screen.getByRole('grid'));
    rerender(<SlopeChart {...ends} rows={[...rows].reverse()} />);
    expect(readout(container)).toMatch(/^Ruby/);
  });
  it('names a row that is only at the left, though there is no room there for every name', () => {
    const long = 'A name that is much too long to be written twice beside the lines';
    render(<SlopeChart {...ends} rows={[{ label: long, from: 1, to: 2 }, { label: 'Gone', from: 5, to: null }]} />);
    expect(screen.getByText('5').parentElement!.textContent).toBe('Gone  5');
    expect(screen.getByText('1').parentElement!.textContent).toBe('1');
  });
  it('takes digits from the numbers before the names lose their place', () => {
    const rows = [{ label: 'Requests to the service', from: 123_456_789_012, to: 234_567_890_123 }];
    render(<SlopeChart {...ends} rows={rows} />);
    expect(screen.getAllByText(/G$/).map((number) => number.parentElement!.textContent)).toEqual(['Requests to the service  123G', '235G  Requests to the service']);
    screen.getByRole('gridcell', { name: /2025 123,456,789,012/ });
  });
  it('keeps the digits that tell the two ends of a line apart', () => {
    const number = (text: string) => screen.getByText(text, { selector: 'tspan' });
    // The names and all the digits do not fit, so the other line has fewer.
    const { rerender } = render(<SlopeChart {...ends} rows={[{ label: 'Requests to the service', from: 123_456_789_012, to: 234_567_890_123 }, { label: 'Ratio', from: 1.00001, to: 1.00002 }]} />);
    for (const text of ['123G', '235G', '1.00001', '1.00002']) number(text);
    rerender(<SlopeChart {...ends} rows={[{ label: 'Rate', from: 1234.001, to: 1234.002 }]} />);
    for (const text of ['1,234.001', '1,234.002']) number(text);
    screen.getByRole('gridcell', { name: 'Rate: 2025 1,234.001, 2026 1,234.002 (+0.001)' });
    // As the sentence has it, so that its sign stays with it among words that run the other way.
    screen.getByText('+0.001', { selector: 'bdi' });
    // Digits that a computer made up tell nothing apart.
    rerender(<SlopeChart {...ends} rows={[{ label: 'Same', from: 0.3, to: 0.1 + 0.2 }]} />);
    expect(screen.getAllByText('0.3')).toHaveLength(2);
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
