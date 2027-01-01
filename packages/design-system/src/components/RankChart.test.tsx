import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { aboutWidth } from '../lib/chartText';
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
  it('speaks of the first picked that is there, and otherwise of who went up the most', () => {
    const { container, rerender } = render(<RankChart label="Errors" moments={moments} rows={rows} emphasis={['gone', 'search']} />);
    expect(readout(container)).toBe('search: from 1 to 2');
    for (const emphasis of [[], ['gone']]) {
      rerender(<RankChart label="Errors" moments={moments} rows={rows} emphasis={emphasis} />);
      expect(inColour(container)).toEqual([]);
      expect(readout(container)).toBe('Up the most: checkout, from 2 to 1');
    }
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
  it('stays on the same name when the rows come in another order', () => {
    const { container, rerender } = render(<RankChart label="Errors" moments={moments} rows={rows} />);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    fireEvent.keyDown(grid, { key: 'Home' });
    expect(readout(container)).toBe('checkout, Jan: place 2, with 12');
    rerender(<RankChart label="Errors" moments={moments} rows={[...rows].reverse()} />);
    expect(readout(container)).toBe('checkout, Jan: place 2, with 12');
    rerender(<RankChart label="Errors" moments={moments} rows={rows.slice(1)} />);
    expect(readout(container)).toBe('search, Mar: place 1, with 9');
  });
  it('has a way to every number with the keyboard, however they come and go', async () => {
    const some = fc.array(fc.array(fc.option(fc.integer({ min: 0, max: 9 })), { minLength: 3, maxLength: 3 }), { minLength: 1, maxLength: 4 }).filter((lists) => lists.flat().some((value) => value !== null));
    await fc.assert(fc.property(some, (lists) => {
      const { container, unmount } = render(<RankChart label="Any" moments={moments} rows={lists.map((values, i) => ({ name: `row ${i}`, values }))} />);
      const grid = container.querySelector('[role=grid]')!;
      const press = (key: string, count = 1) => { for (let i = 0; i < count; i += 1) fireEvent.keyDown(grid, { key }); };
      fireEvent.focus(grid);
      const found = new Set<string>();
      for (const moment of moments.keys()) {
        press('Home'); press('ArrowRight', moment); press('ArrowUp', lists.length);
        for (let i = 0; i <= lists.length; i += 1) { found.add(readout(container)!); press('ArrowDown'); }
      }
      const numbers = [...container.querySelectorAll('[role=gridcell]')].map((cell) => cell.getAttribute('aria-label')!).filter((said) => said.includes('place'));
      expect(numbers.filter((said) => !found.has(said))).toEqual([]);
      unmount();
    }), { numRuns: 20 });
  });
  it('says when there is nothing to rank', () => {
    render(<RankChart label="Errors" moments={moments} rows={[{ name: 'a', values: [null] }]} />);
    screen.getByText('No data to show.');
  });

  it('keeps every name clear of the others and of the marks, and inside the chart', async () => {
    const long = fc.constantFrom<string>('api', 'search', 'notifications-service', 'a-very-long-name-of-a-service-in-eu-west-2');
    const table = fc.integer({ min: 1, max: 12 }).chain((count) => fc.record({
      moments: fc.uniqueArray(fc.constantFrom('Jan', 'September 2026', 'Week 41, 2026', 'Q3').chain((name) => fc.nat(99).map((i) => `${name} ${i}`)), { minLength: count, maxLength: count }),
      rows: fc.array(fc.record({ name: long, values: fc.array(fc.option(fc.nat(9), { freq: 2 }), { minLength: count, maxLength: count }) }), { minLength: 1, maxLength: 6 }),
      picked: fc.nat(5),
    })).filter((given) => given.rows.some((row) => row.values.some((value) => value !== null)));
    await fc.assert(fc.property(table, (given) => {
      const rows = given.rows.map((row, i) => ({ ...row, name: `${row.name} ${i}` }));
      const { container, unmount } = render(<RankChart label="Any" moments={given.moments} rows={rows} emphasis={rows.slice(given.picked, given.picked + 1).map((row) => row.name)} />);
      const at = (element: Element, name: string) => Number(element.getAttribute(name));
      const moved = (element: Element) => Number(/translate\(([-\d.]+)/.exec(element.closest('[transform]')!.getAttribute('transform')!)![1]);
      const written = (text: Element): [from: number, to: number] => {
        const wide = aboutWidth(text.textContent!, text.classList.contains('type-strong'));
        const from = at(text, 'x') - ({ end: wide, middle: wide / 2 }[text.getAttribute('text-anchor') ?? ''] ?? 0);
        return [from, from + wide];
      };
      const clear = (spans: [number, number][]) => spans.sort((a, b) => a[0] - b[0]).every((span, i, all) => i === 0 || span[0] >= all[i - 1]![1]);
      const lines = new Map<number, [number, number][]>();
      const add = (y: number, span: [number, number]) => lines.set(y, [...(lines.get(y) ?? []), span]);
      for (const mark of container.querySelectorAll('[role=gridcell] rect')) add(at(mark, 'y') + at(mark, 'height') / 2, [at(mark, 'x'), at(mark, 'x') + at(mark, 'width')]);
      for (const name of container.querySelectorAll('[role=row] > text, svg > [aria-hidden] > text')) add(at(name, 'y'), written(name));
      for (const spans of lines.values()) expect(clear(spans)).toBe(true);
      const plot = container.querySelector('svg > g')!;
      const under = [...plot.querySelectorAll('g > g > text')].map((text): [number, number] => {
        const [from, to] = written(text);
        return [moved(text) + from, moved(text) + to];
      });
      expect(clear(under)).toBe(true);
      const left = moved(plot);
      expect(left + under[0]![0]).toBeGreaterThanOrEqual(0);
      expect(left + under.at(-1)![1]).toBeLessThanOrEqual(640);
      unmount();
    }), { numRuns: 60, examples: [[{ moments: ['a', 'b', 'c', 'd'], picked: 5, rows: [0, 1, 2, 3].map((i) => ({ name: 'notifications-service', values: [0, 1, 2, 3].map((at) => (at === i ? 1 : null)) })) }]] });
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
