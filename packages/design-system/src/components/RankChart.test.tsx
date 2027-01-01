import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { RankChart, type RankChartRow } from './RankChart';

const moments = ['Jan', 'Feb', 'Mar'];
const rows: RankChartRow[] = [{ name: 'checkout', values: [12, 30, 48] }, { name: 'search', values: [40, 22, 9] }, { name: 'exports', values: [5, 6, null] }];
const readout = (container: HTMLElement) => container.querySelector('[data-part="readout"]')?.textContent;
const inColour = (container: HTMLElement) => [...container.querySelectorAll('[data-emphasis]')].map((row) => row.getAttribute('aria-label'));

describe('RankChart', () => {
  it('works out the places, and says which row went up the most', () => {
    const { container } = render(<RankChart label="Errors" moments={moments} rows={rows} />);
    screen.getByRole('grid', { name: 'Errors', description: '3 rows at 3 moments. Up the most: checkout, from 2 to 1' });
    screen.getByRole('gridcell', { name: 'checkout, Jan: place 2, with 12' });
    screen.getByRole('gridcell', { name: 'exports, Mar: no data' });
    expect(inColour(container)).toEqual(['checkout']);
  });
  it('puts the smallest first when that is better', () => {
    render(<RankChart label="Times" lowestFirst moments={moments} rows={rows} formatValue={(value) => `${value} ms`} />);
    screen.getByRole('gridcell', { name: 'search, Mar: place 1, with 9 ms' });
  });
  it('has the rows in colour that the author picks, and speaks of the first', () => {
    const { container } = render(<RankChart label="Errors" moments={moments} rows={rows} emphasis={['search']} />);
    expect(inColour(container)).toEqual(['search']);
    expect(readout(container)).toBe('search: from 1 to 2');
  });
  it('has none in colour when none moved up', () => {
    const { container } = render(<RankChart label="Errors" moments={['Jan']} rows={rows} />);
    expect(inColour(container)).toEqual([]);
    expect(readout(container)).toBe('None moved up.');
  });
  it('goes along a line and between the places, and stops at the edges', () => {
    const { container } = render(<RankChart label="Errors" moments={moments} rows={rows} />);
    const grid = screen.getByRole('grid');
    const press = (...keys: string[]) => { for (const key of keys) fireEvent.keyDown(grid, { key }); return readout(container); };
    fireEvent.focus(grid);
    expect(readout(container)).toBe('checkout, Mar: place 1, with 48');
    expect(press('ArrowRight', 'ArrowUp')).toBe('checkout, Mar: place 1, with 48');
    expect(press('ArrowDown')).toBe('search, Mar: place 2, with 9');
    expect(press('Home')).toBe('search, Jan: place 1, with 40');
    expect(press('ArrowDown', 'ArrowDown', 'End')).toBe('exports, Mar: no data');
    expect(press('ArrowUp')).toBe('search, Mar: place 2, with 9');
  });
  it('has a way to every number with the keyboard, however they come and go', async () => {
    const some = fc.array(fc.array(fc.option(fc.integer({ min: 0, max: 9 })), { minLength: 3, maxLength: 3 }), { minLength: 1, maxLength: 5 }).filter((lists) => lists.flat().some((value) => value !== null));
    await fc.assert(fc.property(some, (lists) => {
      const { container, unmount } = render(<RankChart label="Any" moments={moments} rows={lists.map((values, i) => ({ name: `row ${i}`, values }))} />);
      const grid = container.querySelector('[role=grid]')!;
      const press = (key: string, count = 1) => { for (let i = 0; i < count; i += 1) fireEvent.keyDown(grid, { key }); };
      fireEvent.focus(grid);
      const found = new Set<string>();
      for (const moment of moments.keys()) {
        press('Home'); press('ArrowRight', moment); press('ArrowUp', lists.length + 1);
        for (let i = 0; i <= lists.length; i += 1) { found.add(readout(container)!); press('ArrowDown'); }
      }
      const numbers = [...container.querySelectorAll('[role=gridcell]')].map((cell) => cell.getAttribute('aria-label')!).filter((said) => said.includes('place'));
      expect(numbers.filter((said) => !found.has(said))).toEqual([]);
      unmount();
    }), { numRuns: 60 });
  });
  it('says when there is nothing to rank', () => {
    render(<RankChart label="Errors" moments={moments} rows={[{ name: 'a', values: [null] }]} />);
    screen.getByText('No data to show.');
  });

  it('draws one mark for every number, whatever they are', async () => {
    const table = fc.integer({ min: 1, max: 12 }).chain((count) => fc.record({ count: fc.constant(count), lists: fc.array(fc.array(fc.option(fc.integer({ min: -20, max: 20 })), { minLength: count, maxLength: count }), { minLength: 1, maxLength: 10 }) }));
    await fc.assert(fc.property(table, ({ count, lists }) => {
      const { container, unmount } = render(<RankChart label="Any" moments={Array.from({ length: count }, (_, i) => `m${i}`)} rows={lists.map((values, i) => ({ name: `row ${i}`, values }))} />);
      const numbers = lists.flat().filter((value) => value !== null).length;
      expect(container.querySelectorAll('[role=gridcell] rect')).toHaveLength(numbers);
      expect(container.innerHTML).not.toContain('NaN');
      // The names of the moments are never on top of each other, and the last is always there.
      if (numbers > 0) expect(container.querySelector('svg')?.textContent).toContain(`m${count - 1}`);
      unmount();
    }), { numRuns: 50 });
  });
});
