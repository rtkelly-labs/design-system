import { fireEvent, render, screen, within } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { HeatGrid, type HeatGridRow } from './HeatGrid';

const columns = ['Mon', 'Tue', 'Wed'];
const rows: HeatGridRow[] = [{ name: 'checkout', values: [3, 18, 4] }, { name: 'search', values: [0, 2, null] }];
const readout = (container: HTMLElement) => container.querySelector('[data-part="readout"]')?.textContent;

describe('HeatGrid', () => {
  it('has a row and a column to every cell, and says so', () => {
    render(<HeatGrid label="Errors" columns={columns} rows={rows} />);
    const grid = screen.getByRole('grid', { name: 'Errors', description: '2 rows by 3 columns. Highest: checkout, Tue: 18.' });
    expect(within(grid).getAllByRole('columnheader').map((head) => head.getAttribute('aria-label'))).toEqual(columns);
    expect(within(grid).getByRole('gridcell', { name: 'checkout, Tue: 18' }).querySelector('[aria-hidden]')?.textContent).toBe('18');
  });
  it('has no number, no fill and its own words where there is no data', () => {
    render(<HeatGrid label="Errors" columns={columns} rows={rows} />);
    const missing = screen.getByRole('gridcell', { name: 'search, Wed: no data' });
    expect(missing.querySelector('[aria-hidden]')).toBeNull();
    expect(missing.className).not.toContain('bg-');
    expect(screen.getByRole('gridcell', { name: 'search, Mon: 0' }).className).toContain('bg-accent-primary/10');
  });
  it('goes the way an arrow points where the page is right to left', () => {
    const { container } = render(<div style={{ direction: 'rtl' }}><HeatGrid label="Errors" columns={columns} rows={rows} /></div>);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    expect(readout(container)).toBe('checkout, Wed: 4');
  });
  it('goes through the cells from the highest, and stops at the edges', () => {
    const onCellSelect = vi.fn();
    const { container } = render(<HeatGrid label="Errors" columns={columns} rows={rows} onCellSelect={onCellSelect} />);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    expect(readout(container)).toBe('checkout, Tue: 18');
    for (const key of ['ArrowUp', 'ArrowDown', 'End', 'ArrowRight']) fireEvent.keyDown(grid, { key });
    expect(readout(container)).toBe('search, Wed: no data');
    expect(grid.getAttribute('aria-activedescendant')).toBe(screen.getByRole('gridcell', { name: 'search, Wed: no data' }).id);
    fireEvent.keyDown(grid, { key: 'Enter' });
    expect(onCellSelect).toHaveBeenLastCalledWith({ row: 'search', column: 'Wed', value: null });
    fireEvent.click(screen.getByRole('gridcell', { name: 'checkout, Mon: 3' }));
    expect(onCellSelect).toHaveBeenLastCalledWith({ row: 'checkout', column: 'Mon', value: 3 });
  });
  it('reads out the cell under the pointer, and the highest again when it leaves', () => {
    const { container } = render(<HeatGrid label="Errors" columns={columns} rows={rows} />);
    fireEvent.mouseOver(screen.getByRole('gridcell', { name: 'search, Tue: 2' }));
    expect(readout(container)).toBe('search, Tue: 2');
    fireEvent.mouseLeave(screen.getByRole('grid'));
    expect(readout(container)).toBe('Highest: checkout, Tue: 18');
  });
  it('has the same shades for the same numbers as another grid with the same ends', () => {
    const fill = (values: number[]) => {
      const { unmount } = render(<HeatGrid label="Errors" columns={['a', 'b']} rows={[{ name: 'x', values }]} valueDomain={[0, 100]} />);
      const color = screen.getByRole('gridcell', { name: 'x, a: 30' }).className;
      unmount();
      return color;
    };
    expect(fill([30, 31])).toBe(fill([30, 99]));
  });
  it('fills the width it has, and is wider only when its cells can be no narrower', () => {
    const { container, rerender } = render(<HeatGrid label="Errors" columns={columns} rows={rows} />);
    expect(container.querySelector('table')?.getAttribute('width')).toBe('100%');
    rerender(<HeatGrid label="Errors" columns={Array.from({ length: 80 }, (_, i) => `Team ${i}`)} rows={rows} />);
    expect(Number(container.querySelector('table')?.getAttribute('width'))).toBeGreaterThan(640);
  });
  it('keeps a name over its own cells when names come twice and then go', () => {
    const wide = (names: string[]) => <HeatGrid label="Errors" columns={names} rows={[{ name: 'x', values: [1, 2, 3].slice(-names.length) }, { name: 'x', values: [4, 5, 6].slice(-names.length) }]} />;
    const { rerender } = render(wide(['A', 'A', 'B']));
    rerender(wide(['B']));
    expect(screen.getAllByRole('columnheader').map((head) => head.getAttribute('aria-label'))).toEqual(['B']);
    expect(screen.getAllByRole('gridcell').map((cell) => cell.textContent)).toEqual([expect.stringContaining('x, B: 3'), expect.stringContaining('x, B: 6')]);
  });
  it('leaves names out only where they are times, and not where they start as a date does', () => {
    const shown = (names: string[]) => {
      const { container, unmount } = render(<HeatGrid label="Errors" columns={names} rows={[{ name: 'x', values: names.map((_, i) => i) }]} />);
      const count = [...container.querySelectorAll('thead th')].filter((head) => head.textContent !== '').length;
      unmount();
      return count;
    };
    const named = (word: string) => Array.from({ length: 28 }, (_, i) => `${i + 1} ${word}`);
    expect(shown(named('January'))).toBeLessThan(28);
    expect(['Janitor', 'Marching'].map((word) => shown(named(word)))).toEqual([28, 28]);
  });
  it('leaves out a time at the end that would not end inside the grid', () => {
    const columns = Array.from({ length: 61 }, (_, i) => `${i % 24}:00`);
    const { container } = render(<HeatGrid label="Calls" columns={columns} rows={[{ name: 'web', values: columns.map((_, i) => i) }]} />);
    const written = [...container.querySelectorAll('thead th')].map((head) => head.textContent !== '');
    expect(written[0]).toBe(true);
    expect(written.at(-1)).toBe(false);
  });
  it('goes both ways from zero, and has a minus on every cell under it, with room for its number or not', () => {
    const { rerender } = render(<HeatGrid label="Change" scale="diverging" columns={columns} rows={[{ name: 'checkout', values: [-0.9, 0.9, 0.2] }]} />);
    const classes = () => screen.getAllByRole('gridcell').map((cell) => cell.className);
    // As far from zero, and not the same.
    expect(classes()[0]).not.toBe(classes()[1]);
    screen.getByRole('grid', { description: /Furthest from zero: checkout, .*: 0.9/ });
    screen.getByText('Below zero');
    const hours = Array.from({ length: 90 }, (_, i) => `${i}:00`);
    rerender(<HeatGrid label="Change" scale="diverging" columns={hours} rows={[{ name: 'checkout', values: hours.map((_, i) => (i % 2 ? 1 : -1) * (i + 0.5)) }]} />);
    expect(screen.getAllByRole('gridcell').map((cell) => cell.querySelector('[aria-hidden]')?.textContent)).toEqual(hours.map((_, i) => (i % 2 ? undefined : '−')));
  });
  it('says when there is nothing to show', () => {
    render(<HeatGrid label="Errors" columns={columns} rows={[{ name: 'checkout', values: [null, null, Number.NaN] }]} />);
    screen.getByText('No data to show.');
    expect(screen.queryByRole('grid')).toBeNull();
  });

  it('draws any numbers, leaves out a name only among numbers or times, and never the cells of a row', async () => {
    const value = fc.oneof(fc.constant(null), fc.integer({ min: -1_000_000, max: 1_000_000_000 }), fc.double({ noNaN: true, min: -10, max: 10 }));
    await fc.assert(fc.property(fc.integer({ min: 1, max: 60 }), fc.array(fc.array(value, { maxLength: 60 }), { minLength: 1, maxLength: 6 }), fc.constantFrom<[boolean, (i: number) => string]>([true, (i) => `${i}:00`], [true, (i) => `${(i % 28) + 1} ${i < 28 ? 'Jan' : 'Feb'}`], [false, (i) => `Team ${i}`], [false, (i) => `${i}th attempt`], [false, (i) => `${i}-step sign-in`]), (count, lists, [times, nameOf]) => {
      const names = Array.from({ length: count }, (_, i) => nameOf(i));
      const { container, unmount } = render(<HeatGrid label="Any" columns={names} rows={lists.map((values, i) => ({ name: `row ${i}`, values }))} />);
      const grid = container.querySelector('table');
      const some = lists.some((list) => list.slice(0, count).some((each) => each !== null));
      expect(grid !== null).toBe(some);
      if (grid) {
        expect(grid.querySelectorAll('[role=gridcell]')).toHaveLength(count * lists.length);
        const written = [...grid.querySelectorAll('thead th')].filter((head) => head.textContent).length;
        if (times) expect(written).toBeGreaterThan(0);
        else expect(written).toBe(count);
      }
      unmount();
    }), { numRuns: 40 });
  });
});
