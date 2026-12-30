import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ScatterChart, type ScatterPoint } from './ScatterChart';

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
    expect([...container.querySelectorAll('[data-part="names"] text')].map((name) => [name.textContent, name.getAttribute('text-anchor')])).toEqual([['Alpha', 'start'], ['c', 'end']]);
  });

  it('draws one point, or points that are all the same', () => {
    render(<ScatterChart points={[{ id: 'only', x: 0, y: 0 }]} {...axes} />);
    expect(screen.getByRole('gridcell').getAttribute('x')).toBe('-4');
  });

  it('says when there are none, and leaves out what is not a number', () => {
    render(<ScatterChart points={[{ id: 'a', x: Number.NaN, y: 1 }]} {...axes} noun={['file', 'files']} />);
    expect(screen.getByText('No files to draw.')).toBeTruthy();
  });
});
