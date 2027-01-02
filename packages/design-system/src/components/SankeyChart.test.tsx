import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SankeyChart } from './SankeyChart';

const flows = [{ from: 'Search', to: 'Docs', value: 420 }, { from: 'Search', to: 'Pricing', value: 80 }, { from: 'Docs', to: 'Left', value: 400 }, { from: 'Docs', to: 'Pricing', value: 20 }];
const readout = (container: HTMLElement) => container.querySelector('[data-part=readout]')!.textContent;

describe('SankeyChart', () => {
  it('stays left to right, and keeps each name apart from the words of the sentence', () => {
    const { container } = render(<div dir="rtl"><SankeyChart label="Visits" flows={flows} /></div>);
    expect(container.querySelector<HTMLElement>('[data-slot]')!.dir).toBe('ltr');
    const line = container.querySelector<HTMLElement>('[data-part=readout]')!;
    expect(line.dir).toBe('auto');
    expect([...line.querySelectorAll('bdi')].map((each) => each.textContent)).toEqual(['Search', 'Docs', 'Search']);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    expect(readout(container)).toMatch(/^Docs/);
    expect([...line.querySelectorAll('bdi')].map((each) => each.textContent)).toEqual(['Docs', 'Search', 'Left', 'Pricing']);
  });
  it('reads out each name with what comes in and what goes out', () => {
    render(<SankeyChart label="Visits" flows={flows} />);
    screen.getByRole('grid', { name: 'Visits', description: '4 names and 4 flows. The largest: Search to Docs: 420, which is 84% of Search' });
    for (const name of ['Search: 500. To Docs 420, Pricing 80.', 'Docs: 420. From Search 420. To Left 400, Pricing 20.', 'Pricing: 100. From Search 80, Docs 20.']) screen.getByRole('gridcell', { name });
  });
  it('goes along the largest flow with the keyboard, and stays where there is none', () => {
    const { container } = render(<SankeyChart label="Visits" flows={flows} />);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    expect(readout(container)).toMatch(/^Search/);
    for (const starts of ['Docs', 'Left', 'Left']) {
      fireEvent.keyDown(grid, { key: 'ArrowRight' });
      expect(readout(container)).toMatch(new RegExp(`^${starts}`));
    }
    fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    expect(readout(container)).toMatch(/^Docs/);
  });
  it('gets to every name with the keyboard, whatever they are', async () => {
    const name = fc.constantFrom('a', 'b', 'c', 'd', 'e', 'f');
    await fc.assert(fc.property(fc.array(fc.record({ from: name, to: name, value: fc.integer({ min: 1, max: 100 }) }), { maxLength: 10 }).filter((each) => each.some(({ from, to }) => from !== to)), (given) => {
      const { unmount } = render(<SankeyChart label="Any" flows={given} />);
      const grid = screen.getByRole('grid');
      const cells = screen.getAllByRole('gridcell');
      const read = new Set<string | null>();
      const press = (key: string) => {
        fireEvent.keyDown(grid, { key });
        read.add(grid.getAttribute('aria-activedescendant'));
      };
      fireEvent.focus(grid);
      for (const _ of cells) press('ArrowLeft');
      for (const _ of screen.getAllByRole('row')) {
        press('Home');
        for (const _each of cells) press('ArrowDown');
        press('ArrowRight');
      }
      expect([...read].sort()).toEqual(cells.map(({ id }) => id).sort());
      unmount();
    }), { numRuns: 40 });
  });
  it('reads out a band that is pointed at', () => {
    const { container } = render(<SankeyChart label="Visits" flows={flows} />);
    fireEvent.mouseEnter([...container.querySelectorAll('[data-part=band]')].at(-1)!);
    expect(readout(container)).toBe('Docs to Pricing: 20, which is 4.8% of Docs');
  });
  it('says how many go back to an earlier step', () => {
    const { container } = render(<SankeyChart label="Visits" flows={[...flows, { from: 'Left', to: 'Search', value: 3 }]} />);
    expect(readout(container)).toContain('1 goes back to an earlier step and is not drawn.');
  });
  it('says why there is nothing when all of it goes back', () => {
    render(<SankeyChart label="Visits" flows={[{ from: 'Search', to: 'Search', value: 10 }]} />);
    screen.getByText('No data to show. 1 goes back to an earlier step and is not drawn.');
  });
  it('says when nothing flows', () => {
    render(<SankeyChart label="Visits" flows={[{ from: 'Search', to: 'Docs', value: 0 }]} />);
    screen.getByText('No data to show.');
  });
});
