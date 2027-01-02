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
  it('counts what is past either end, a dot of a row with no box too', () => {
    const { rerender } = render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: [-9000, ...nine, 12_000] }]} />);
    screen.getByText('+1, to 12,000 · +1, down to −9,000');
    rerender(<BoxPlot label="Waits" valueDomain={[2, 4]} rows={[{ label: 'Docs', values: [1, 2, 3, 5] }]} />);
    screen.getByText('+1, to 5 · +1, down to 1');
  });
  it('reads out a large number in full', () => {
    render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: [1_234_567, 1_234_568, 1_234_569] }]} />);
    screen.getByRole('gridcell', { name: 'Web: median 1,234,568, of 1,234,567, 1,234,568, 1,234,569.' });
  });
  it('has no data for a summary with no numbers, and draws the others', () => {
    const { container } = render(<BoxPlot label="Waits" rows={[{ label: 'Web', values: nine }, { label: 'None', summary: { low: NaN, q1: NaN, median: NaN, q3: NaN, high: NaN } }]} />);
    screen.getByRole('gridcell', { name: 'None: no data' });
    expect(parts(container, 'box')).toHaveLength(1);
    expect(container.innerHTML).not.toContain('NaN');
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

  it('draws every number as a dot, and the shape of them, and reads out the same', () => {
    const rows = [{ label: 'Web', values: [...nine, 20] }, { label: 'Docs', values: [1, 3] }, { label: 'Dublin', summary: { low: 1, q1: 3, median: 5, q3: 7, high: 9 } }];
    const { container, rerender } = render(<BoxPlot label="Waits" shape="dots" rows={rows} />);
    expect(container.querySelectorAll('circle')).toHaveLength(12);
    for (const shape of ['violin', 'ridge'] as const) {
      rerender(<BoxPlot label="Waits" shape={shape} rows={rows} />);
      // Too few numbers have no shape, and a summary has no numbers.
      expect(parts(container, shape)).toHaveLength(1);
      expect(parts(container, 'box')).toHaveLength(1);
      expect(readout(container)).toMatch(/^The line is the median. The shape is (wide|high) where many of them are.$/);
      screen.getByRole('gridcell', { name: 'Web: median 5.5. Half are from 3.25 to 7.75. 1 of 10 is far out.' });
    }
  });

  it('draws or counts every number that is far out, whatever they are', async () => {
    const number = fc.oneof(fc.integer({ min: -100, max: 100 }), fc.integer({ min: -50_000_000, max: 0 }), fc.integer({ min: 0, max: 50_000_000 }));
    await fc.assert(fc.property(fc.array(fc.array(number, { maxLength: 40 }), { minLength: 1, maxLength: 5 }), (lists) => {
      const rows: BoxPlotRow[] = lists.map((values, i) => ({ label: `row ${i}`, values }));
      const { container, unmount } = render(<BoxPlot label="Any" rows={rows} />);
      for (const [i, row] of [...container.querySelectorAll('[role=row]')].entries()) {
        const values = lists[i]!;
        const said = / ([\d,]+) of [\d,]+ (?:is|are) far out/.exec(row.querySelector('[role=gridcell]')!.getAttribute('aria-label')!)?.[1];
        const far = values.length === 0 ? 0 : values.length < 8 ? values.length : Number((said ?? '0').replaceAll(',', ''));
        const counted = [...row.textContent.matchAll(/\+([\d,]+), (?:down )?to/g)].reduce((sum, [, count]) => sum + Number(count!.replaceAll(',', '')), 0);
        expect(row.querySelectorAll('circle').length + counted).toBe(far);
        expect(row.innerHTML).not.toContain('NaN');
      }
      unmount();
    }), { numRuns: 60 });
  });
});
