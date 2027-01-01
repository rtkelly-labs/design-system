import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BoxPlot, type BoxPlotRow } from './BoxPlot';

const nine = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const parts = (container: HTMLElement, part: string) => container.querySelectorAll(`[data-part="${part}"]`);
const readout = (container: HTMLElement) => parts(container, 'readout')[0]?.textContent;

describe('BoxPlot', () => {
  it('reads out the middle, the half around it and how many are far out', () => {
    render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: [...nine, 20] }]} />);
    screen.getByRole('grid', { name: 'Waits', description: '1 row.' });
    screen.getByRole('gridcell', { name: 'Web: median 5.5. Half are from 3.25 to 7.75. 1 of 10 is far out.' });
  });
  it('draws each number, and no box, when there are fewer than eight', () => {
    const { container } = render(<BoxPlot label="Waits" rows={[{ label: 'Docs', values: [5, 1, 3] }]} />);
    expect(parts(container, 'box')).toHaveLength(0);
    expect(container.querySelectorAll('circle')).toHaveLength(3);
    screen.getByRole('gridcell', { name: 'Docs: median 3, of 1, 3, 5.' });
    expect(readout(container)).toBe('A dot is one of them, and the line is the median.');
  });
  it('counts a number that is too far out to draw', () => {
    const { container } = render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: [...nine, 9000, 12_000] }]} />);
    expect(container.querySelectorAll('circle')).toHaveLength(0);
    screen.getByText('+2, to 12,000');
  });
  it('says what a dot is when only some rows have a box', () => {
    const few = { label: 'Docs', values: [1, 3] };
    const { container, rerender } = render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: nine }, few]} />);
    expect(readout(container)).toBe('The line is the median and the box holds half of them. Where there is no box, a dot is each of them.');
    rerender(<BoxPlot label="Waits" rows={[{ label: 'Web', values: [...nine, 20] }, few]} />);
    expect(readout(container)).toBe('The line is the median and the box holds half of them. A dot is one far out or, where there is no box, each of them.');
  });
  it('draws nothing past the ends it is given', () => {
    const { container } = render(<BoxPlot label="Waits" valueDomain={[0, 10]} rows={[{ label: 'Web', summary: { low: 1, q1: 3, median: 5, q3: 7, high: 100 } }, { label: 'App', summary: { low: 20, q1: 30, median: 50, q3: 70, high: 100 } }]} />);
    const clip = container.querySelector('clipPath')!;
    for (const part of ['box', 'whiskers']) for (const node of parts(container, part)) expect(node.parentElement!.getAttribute('clip-path')).toBe(`url(#${clip.id})`);
    expect(parts(container, 'median')).toHaveLength(1);
  });
  it('takes five numbers that were counted somewhere else', () => {
    const { container } = render(<BoxPlot label="Waits" formatValue={(value) => `${value} ms`} rows={[{ label: 'Dublin', summary: { low: 1, q1: 3, median: 5, q3: 7, high: 9 } }]} />);
    expect(parts(container, 'box')).toHaveLength(1);
    screen.getByRole('gridcell', { name: 'Dublin: median 5 ms. Half are from 3 ms to 7 ms.' });
  });
  it('says how to read it until a row is pointed at, and goes through the rows with the keyboard', () => {
    const { container } = render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: nine }, { label: 'None', values: [] }]} />);
    expect(readout(container)).toBe('The line is the median and the box holds half of them.');
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    expect(readout(container)).toBe('None: no data');
    fireEvent.keyDown(grid, { key: 'Home' });
    expect(readout(container)).toMatch(/^Web: median 5/);
  });
  it('says when there is nothing to show', () => {
    render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: [Number.NaN] }]} />);
    screen.getByText('No data to show.');
    expect(screen.queryByRole('grid')).toBeNull();
  });

  it('draws or counts every number that is far out, whatever they are', async () => {
    const number = fc.oneof(fc.integer({ min: -100, max: 100 }), fc.integer({ min: 0, max: 50_000_000 }));
    await fc.assert(fc.property(fc.array(fc.array(number, { maxLength: 40 }), { minLength: 1, maxLength: 5 }), (lists) => {
      const rows: BoxPlotRow[] = lists.map((values, i) => ({ label: `row ${i}`, values }));
      const { container, unmount } = render(<BoxPlot label="Any" rows={rows} />);
      for (const [i, row] of [...container.querySelectorAll('[role=row]')].entries()) {
        const values = lists[i]!;
        const said = / ([\d,]+) of [\d,]+ (?:is|are) far out/.exec(row.querySelector('[role=gridcell]')!.getAttribute('aria-label')!)?.[1];
        const far = values.length === 0 ? 0 : values.length < 8 ? values.length : Number((said ?? '0').replaceAll(',', ''));
        const counted = Number(/\+([\d,]+), to/.exec(row.textContent)?.[1]?.replaceAll(',', '') ?? 0);
        expect(row.querySelectorAll('circle').length + counted).toBe(far);
        expect(row.innerHTML).not.toContain('NaN');
      }
      unmount();
    }), { numRuns: 60 });
  });
});
