import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { ScatterChart, type ScatterPoint } from './ScatterChart';
import { aboutWidth } from '../lib/chartText';

const points: ScatterPoint[] = [{ id: 'b', x: 500, y: 2 }, { id: 'a', label: 'Alpha', x: 10, y: 8 }, { id: 'c', x: 1000, y: 10 }];
const axes = { xLabel: 'Lines', yLabel: 'Commits' };
const chart = () => screen.getByRole('grid', { name: 'Commits by Lines' });
const active = () => document.getElementById(chart().getAttribute('aria-activedescendant')!)!.getAttribute('aria-label');
const readout = (container: HTMLElement) => container.querySelector('[data-part="readout"]')!.textContent;

describe('ScatterChart', () => {
  it('names every point with both its values, and sums up', () => {
    const { container } = render(<ScatterChart points={points} {...axes} />);
    expect(screen.getAllByRole('gridcell').map((cell) => cell.getAttribute('aria-label'))).toEqual(['Alpha. Lines: 10. Commits: 8', 'b. Lines: 500. Commits: 2', 'c. Lines: 1,000. Commits: 10']);
    expect(screen.getByText('3 points. Lines across, Commits up.')).toBeTruthy();
    expect(readout(container)).toBe('3 points');
  });

  it('goes through the points from left to right, selects and clears', () => {
    const onSelectedChange = vi.fn();
    const { container } = render(<ScatterChart points={points} {...axes} onSelectedChange={onSelectedChange} />);
    fireEvent.focus(chart());
    fireEvent.keyDown(chart(), { key: 'Home' });
    expect(active()).toBe('Alpha. Lines: 10. Commits: 8');
    fireEvent.keyDown(chart(), { key: 'ArrowRight' });
    expect(readout(container)).toBe('b. Lines: 500. Commits: 2');
    fireEvent.keyDown(chart(), { key: 'Enter' });
    expect(screen.getByRole('gridcell', { selected: true }).getAttribute('data-id')).toBe('b');
    fireEvent.keyDown(chart(), { key: 'Escape' });
    expect(onSelectedChange.mock.calls).toEqual([['b'], [null]]);
  });

  it('selects the point nearest a click, and nothing when none is near', () => {
    const onSelectedChange = vi.fn();
    render(<ScatterChart points={points} {...axes} onSelectedChange={onSelectedChange} />);
    // jsdom measures nothing, so the chart is 640 wide: `c` is at the end of both axes.
    fireEvent.click(chart(), { clientX: 618, clientY: 28 });
    fireEvent.click(chart(), { clientX: 300, clientY: 60 });
    expect(onSelectedChange.mock.calls).toEqual([['c']]);
  });

  it('writes the names it is asked to and the selected one', () => {
    const { container } = render(<ScatterChart points={points} {...axes} named={['a']} selectedId="c" />);
    expect([...container.querySelectorAll('[data-part="names"] text')].map((name) => [name.textContent, name.getAttribute('text-anchor')])).toEqual([['c', 'end'], ['Alpha', 'start']]);
  });

  it('draws one point, or points that are all the same', () => {
    render(<ScatterChart points={[{ id: 'only', x: 0, y: 0 }]} {...axes} />);
    expect(screen.getByRole('gridcell').getAttribute('x')).toBe('-4');
  });

  it('says when there are none, and leaves out what is not a number', () => {
    render(<ScatterChart points={[{ id: 'a', x: Number.NaN, y: 1 }]} {...axes} noun={['file', 'files']} />);
    expect(screen.getByText('No files to draw.')).toBeTruthy();
  });

  it('makes room for long numbers, and writes only as many across as fit', () => {
    const { container } = render(<ScatterChart points={[{ id: 'a', x: 9e6, y: 5e7 }]} {...axes} />);
    const numbers = (anchor: string) => [...container.querySelectorAll(`g[aria-hidden] g text[text-anchor="${anchor}"]`)].map((text) => text.textContent);
    expect(numbers('middle')).toEqual(['0', '5M', '10M']);
    expect(numbers('end')).toContain('40M');
    // A format of the caller's is used as it is, with the room it needs.
    const full = render(<ScatterChart points={[{ id: 'a', x: 9e6, y: 5e7 }]} {...axes} formatY={(value) => value.toLocaleString('en')} />).container;
    expect(full.querySelector('[role="row"]')!.getAttribute('transform')).toBe(`translate(${aboutWidth('40,000,000') + 12},26)`);
    expect(screen.getAllByRole('gridcell')[0]!.getAttribute('aria-label')).toBe('a. Lines: 9,000,000. Commits: 50,000,000');
  });

  it('writes small values as more than 0', () => {
    const { container } = render(<ScatterChart points={[{ id: 'a', x: 0.0001234, y: 0.00005 }]} {...axes} />);
    expect(screen.getByRole('gridcell').getAttribute('aria-label')).toBe('a. Lines: 0.000123. Commits: 0.00005');
    const numbers = [...container.querySelectorAll('g[aria-hidden] g text[text-anchor="middle"]')].map((text) => text.textContent);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it('goes on from the point that the parent selects, and stays there when the selection is cleared', () => {
    const { rerender } = render(<ScatterChart points={points} {...axes} selectedId="a" />);
    fireEvent.focus(chart());
    fireEvent.keyDown(chart(), { key: 'Home' });
    rerender(<ScatterChart points={points} {...axes} selectedId="b" />);
    expect(active()).toMatch(/^b\./);
    fireEvent.keyDown(chart(), { key: 'Escape' });
    rerender(<ScatterChart points={points} {...axes} selectedId={null} />);
    expect(active()).toMatch(/^b\./);
  });

  it('draws the points once however the pointer moves', () => {
    const formatY = vi.fn(String);
    render(<ScatterChart points={points} {...axes} formatY={formatY} />);
    formatY.mockClear();
    fireEvent.mouseMove(chart(), { clientX: 618, clientY: 28 });
    // What is read out below was written when it was drawn.
    expect(formatY).not.toHaveBeenCalled();
  });

  describe('grouped', () => {
    const heap = Array.from({ length: 9 }, (_, i) => ({ id: `h${i}`, x: 500 + i / 10, y: 5 }));
    const cells = (container: HTMLElement) => [...container.querySelectorAll('[role=gridcell]')];

    it('makes one square of a heap, and leaves the rest as they are', () => {
      const { container } = render(<ScatterChart points={[...points, ...heap]} {...axes} grouped />);
      expect(cells(container).map((cell) => cell.getAttribute('data-id') ?? cell.getAttribute('data-count'))).toEqual(['9', 'a', 'b', 'c']);
      expect(cells(container)[0]!.getAttribute('aria-label')).toMatch(/^9 points\. Lines: 4\d\d to 5\d\d\. Commits: 4\.\d+ to 5\.\d+$/);
      expect(container.querySelector('[data-part="key"]')?.textContent).toBe('3 to 55 and over');
    });
    it('draws one that is named or selected over its square, and never selects a square', () => {
      const onSelectedChange = vi.fn();
      const { container } = render(<ScatterChart points={[...points, ...heap]} {...axes} grouped named={['h3']} defaultSelectedId="h4" onSelectedChange={onSelectedChange} />);
      expect(cells(container).flatMap((cell) => cell.getAttribute('data-id') ?? []).sort()).toEqual(['a', 'b', 'c', 'h3', 'h4']);
      fireEvent.focus(chart());
      fireEvent.keyDown(chart(), { key: 'End' });
      for (const _ of cells(container)) if (!active()!.startsWith('9 points')) fireEvent.keyDown(chart(), { key: 'ArrowLeft' });
      expect(active()).toMatch(/^9 points/);
      fireEvent.keyDown(chart(), { key: 'Enter' });
      expect(onSelectedChange).not.toHaveBeenCalled();
    });
    it('goes on from the square of a point that is no longer selected', () => {
      render(<ScatterChart points={[...points, ...heap, { id: 'far', x: 5000, y: 9 }]} {...axes} grouped defaultSelectedId="h4" />);
      fireEvent.focus(chart());
      fireEvent.keyDown(chart(), { key: 'Escape' });
      expect(active()).toMatch(/^9 points/);
    });
    it('takes any id, and the smallest numbers there are', () => {
      const three = ['a', 'b', 'line\nbreak'].map((id) => ({ id, x: 0, y: 0 }));
      const { container, rerender } = render(<ScatterChart points={[...three, { id: 'square 0 200', x: 100, y: 10 }]} {...axes} grouped named={['line\nbreak']} />);
      expect(cells(container).flatMap((cell) => cell.getAttribute('data-id') ?? [])).toEqual(['line\nbreak', 'square 0 200']);
      fireEvent.focus(chart());
      fireEvent.keyDown(chart(), { key: 'End' });
      expect(active()).toMatch(/^square 0 200/);
      rerender(<ScatterChart points={[...three, { id: 'c', x: Number.MIN_VALUE, y: Number.MIN_VALUE }]} {...axes} grouped />);
      expect(container.innerHTML).not.toContain('NaN');
    });
    it('draws or counts every point, whatever they are', async () => {
      const value = fc.oneof(fc.integer({ min: 0, max: 50 }), fc.double({ min: -1000, max: 1000, noNaN: true }));
      await fc.assert(fc.property(fc.array(fc.record({ x: value, y: value }), { minLength: 1, maxLength: 200 }), (list) => {
        const { container, unmount } = render(<ScatterChart points={list.map((each, i) => ({ id: `${i}`, ...each }))} {...axes} grouped />);
        expect(cells(container).reduce((sum, cell) => sum + Number(cell.getAttribute('data-count') ?? 1), 0)).toBe(list.length);
        expect(container.innerHTML).not.toContain('NaN');
        unmount();
      }), { numRuns: 40 });
    });
  });
});
